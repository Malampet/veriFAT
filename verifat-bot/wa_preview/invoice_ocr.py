"""Ekstraksi foto faktur pembelian tempo (Hibrida Vision) dengan validasi ketat dan koreksi manusia."""
import base64
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import json
import logging
import re
import threading
from typing import Any, Protocol

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None  # type: ignore[assignment]

from . import chat_words
from .llm.client import QuotaExceededError
from .media import DownloadedMedia
from .message_layout import sections
from .verifat import _format_idr, find_pii_violations
from .voice import sanitize_wa_text

LOG = logging.getLogger(__name__)
_MAX_INVOICE_AMOUNT = Decimal("100000000000.00")
_JSON_FENCE_RE = re.compile(r"```(?:json)?\s*([\{\[].*?[\}\]])\s*```", re.DOTALL | re.IGNORECASE)
_PLACEHOLDER_VALUES = frozenset({"null", "none", "n/a", "na", "-", "--", "tidak ada", "kosong", "unknown"})
_ID_MONTHS = {
    "januari": 1, "jan": 1,
    "februari": 2, "feb": 2, "pebruari": 2,
    "maret": 3, "mar": 3,
    "april": 4, "apr": 4,
    "mei": 5, "may": 5,
    "juni": 6, "jun": 6,
    "juli": 7, "jul": 7,
    "agustus": 8, "agu": 8, "ags": 8, "agt": 8, "aug": 8,
    "september": 9, "sep": 9, "sept": 9,
    "oktober": 10, "okt": 10, "oct": 10,
    "november": 11, "nov": 11, "nopember": 11,
    "desember": 12, "des": 12, "dec": 12,
}
_INVOICE_VISION_PROMPT = (
    "Ekstrak data faktur atau nota pembelian tempo dari gambar ini menjadi SATU objek JSON valid saja tanpa teks lain. "
    "Kolom wajib: "
    "invoice_number (string nomor faktur/nota, kosongkan jika tidak terlihat), "
    "supplier_name (string nama pemasok/toko/CV/PT), "
    "item_name (string ringkasan barang/bahan utama maksimal 80 karakter), "
    "purchase_date (format YYYY-MM-DD, kosongkan jika tidak terlihat), "
    "term_days (integer jumlah hari termin kredit misalnya 7, 14, 30; default 14 jika tidak tertulis), "
    "amount (string angka nominal total dalam Rupiah tanpa titik/koma pemisah ribuan, misalnya '4500000'), "
    "confidence (angka 0.0 sampai 1.0). "
    "DILARANG menyertakan nomor telepon, nomor rekening bank, email, NPWP, atau NIK di kolom mana pun."
)


class InvoiceOcrError(RuntimeError):
    """Galat aman ekstraksi atau koreksi draf faktur."""


@dataclass(frozen=True)
class InvoiceDraft:
    company_id: str
    entity_id: str
    entity_name: str
    invoice_number: str
    supplier_name: str
    item_name: str
    purchase_date: str
    term_days: int
    due_date: str
    amount: str
    confidence: float
    status: str = "PENDING_FINANCE_REVIEW"
    notes: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class InvoiceExtractor(Protocol):
    def extract(
        self,
        media: DownloadedMedia,
        *,
        company_id: str,
        entity_id: str,
        entity_name: str,
        today: date,
    ) -> InvoiceDraft:
        """Ekstrak dan validasi foto faktur menjadi InvoiceDraft terverifikasi."""


def parse_money_id(raw: Any) -> Decimal:
    """Parse nominal Rupiah Indonesia (Rp 4.500.000,-, IDR 4.500.000, 4,5jt, 4.5 jt, 450rb) ke Decimal."""
    try:
        if isinstance(raw, Decimal):
            val = raw
        elif isinstance(raw, int) and not isinstance(raw, bool):
            val = Decimal(raw)
        elif isinstance(raw, float):
            val = Decimal(str(raw))
        elif isinstance(raw, bool):
            raise InvoiceOcrError("Nominal faktur tidak valid.")
        else:
            text = str(raw or "").strip().lower()
            text = re.sub(r"^(?:rp\.?|idr)\s*", "", text).strip()
            text = re.sub(r"(?:\s*,\s*-|\s*/-|\s*-)$", "", text).strip()
            if not text:
                raise InvoiceOcrError("Nominal faktur tidak terbaca.")
            mult = Decimal("1")
            if re.search(r"(?<=\d)\s*(?:jt|juta)\b", text):
                mult = Decimal("1000000")
                text = re.sub(r"(?<=\d)\s*(?:jt|juta)\b", "", text).strip()
            elif re.search(r"(?<=\d)\s*(?:rb|ribu|k)\b", text):
                mult = Decimal("1000")
                text = re.sub(r"(?<=\d)\s*(?:rb|ribu|k)\b", "", text).strip()
            text = text.replace(" ", "")
            if mult > 1:
                if re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?", text):
                    normalized = text.replace(".", "").replace(",", ".")
                elif re.fullmatch(r"\d+[.,]\d{1,2}", text):
                    normalized = text.replace(",", ".")
                else:
                    normalized = text.replace(".", "").replace(",", ".")
            else:
                if re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?", text):
                    normalized = text.replace(".", "").replace(",", ".")
                elif re.fullmatch(r"\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?", text):
                    normalized = text.replace(",", "")
                elif re.fullmatch(r"\d+(?:,\d{1,2})", text):
                    normalized = text.replace(",", ".")
                else:
                    normalized = text.replace(",", "")
            val = Decimal(normalized) * mult
        if not val.is_finite():
            raise InvoiceOcrError("Nominal faktur tidak valid.")
        val = val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except InvalidOperation as exc:
        raise InvoiceOcrError("Format nominal belum dikenali. Contoh: 4.500.000 atau 4,5 jt.") from exc

    if val <= 0 or val >= _MAX_INVOICE_AMOUNT:
        raise InvoiceOcrError("Nominal faktur harus lebih dari Rp 0 dan dalam batas wajar.")
    return val


def _has_invoice_pii(text: str, *, allow_long_id_digits: bool = False) -> bool:
    if "@" in text:
        return True
    violations = find_pii_violations(text)
    if not violations:
        return False
    if allow_long_id_digits:
        # Nomor faktur seperti INV-20261206001 mengandung 11 digit berurutan yang bukan nomor rekening.
        non_acct = [v for v in violations if "rekening" not in v.lower() and "akun" not in v.lower()]
        return bool(non_acct)
    return True


def _segment_long_invoice_digits(text: str) -> str:
    """Pisahkan deret >=9 digit pada nomor faktur (misal INV-20261206001 -> INV-20261206-001) agar lolos pii_guard."""
    def _split(m: re.Match[str]) -> str:
        raw = m.group(0)
        return "-".join(raw[i : i + 8] for i in range(0, len(raw), 8))
    return re.sub(r"\d{9,16}", _split, text)


def _clean_text(
    value: Any,
    *,
    field_label: str,
    max_len: int,
    default: str = "",
    allow_long_id_digits: bool = False,
) -> str:
    cleaned = sanitize_wa_text(str(value or ""))
    if not cleaned or cleaned.lower() in _PLACEHOLDER_VALUES:
        cleaned = default
    if cleaned and allow_long_id_digits:
        if _has_invoice_pii(cleaned, allow_long_id_digits=True):
            raise InvoiceOcrError(f"Kolom {field_label} mengandung data pribadi dan ditolak otomatis.")
        cleaned = _segment_long_invoice_digits(cleaned)
    cleaned = cleaned[:max_len].strip()
    if cleaned and _has_invoice_pii(cleaned, allow_long_id_digits=False):
        raise InvoiceOcrError(f"Kolom {field_label} mengandung data pribadi dan ditolak otomatis.")
    return cleaned


def parse_invoice_date(raw: Any, fallback: date) -> date:
    """Parse tanggal ISO (YYYY-MM-DD), DD/MM/YYYY, DD-MM-YYYY, atau DD Bulan YYYY."""
    text = sanitize_wa_text(str(raw or ""))
    if not text or text.lower() in _PLACEHOLDER_VALUES:
        return fallback
    iso_match = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})(?:[tT ].*)?", text)
    if iso_match:
        try:
            return date(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3)))
        except ValueError as exc:
            raise InvoiceOcrError("Tanggal faktur tidak sah.") from exc
    dmy_match = re.fullmatch(r"(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})", text)
    if dmy_match:
        d, m, y = int(dmy_match.group(1)), int(dmy_match.group(2)), int(dmy_match.group(3))
        if y < 100:
            y += 2000
        try:
            return date(y, m, d)
        except ValueError as exc:
            raise InvoiceOcrError("Tanggal faktur tidak sah. Gunakan format DD/MM/YYYY atau YYYY-MM-DD.") from exc
    named_match = re.fullmatch(r"(\d{1,2})\s+([a-zA-Z]+)\s+(\d{2,4})", text)
    if named_match:
        d = int(named_match.group(1))
        m_opt = _ID_MONTHS.get(named_match.group(2).lower())
        y = int(named_match.group(3))
        if y < 100:
            y += 2000
        if m_opt is not None:
            try:
                return date(y, m_opt, d)
            except ValueError as exc:
                raise InvoiceOcrError("Tanggal faktur tidak sah.") from exc
    raise InvoiceOcrError("Format tanggal faktur belum dikenali. Gunakan YYYY-MM-DD atau DD/MM/YYYY.")


def _parse_term_days(raw_term: Any, *, allow_default: bool = True) -> int:
    if isinstance(raw_term, bool):
        raise InvoiceOcrError("Termin kredit tidak valid.")
    if raw_term is None:
        if allow_default:
            return 14
        raise InvoiceOcrError("Masukkan jumlah hari termin, misalnya: ubah termin 14.")
    if isinstance(raw_term, int):
        if raw_term == 0 and allow_default:
            return 14
        if not (1 <= raw_term <= 365):
            raise InvoiceOcrError("Termin kredit harus antara 1 sampai 365 hari.")
        return raw_term
    text = sanitize_wa_text(str(raw_term)).lower()
    if not text or text in _PLACEHOLDER_VALUES:
        if allow_default:
            return 14
        raise InvoiceOcrError("Masukkan jumlah hari termin, misalnya: ubah termin 14.")
    if re.search(r"-\s*\d", text):
        raise InvoiceOcrError("Termin kredit harus bernilai positif (1 sampai 365 hari).")
    m = re.fullmatch(r"(?:(?:net|top|termin|tempo|h\+?)\s*)?(\d{1,4})(?:\s*(?:hari|hr|days?|d))?", text)
    if not m:
        if allow_default:
            return 14
        raise InvoiceOcrError("Masukkan jumlah hari termin yang sah, misalnya: ubah termin 14.")
    days = int(m.group(1))
    if days == 0 and allow_default:
        return 14
    if not (1 <= days <= 365):
        raise InvoiceOcrError("Termin kredit harus antara 1 sampai 365 hari.")
    return days


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = (raw_text or "").strip()
    fenced = _JSON_FENCE_RE.search(text)
    if fenced:
        text = fenced.group(1)
    else:
        obj_start, obj_end = text.find("{"), text.rfind("}")
        arr_start, arr_end = text.find("["), text.rfind("]")
        if arr_start != -1 and (obj_start == -1 or arr_start < obj_start) and arr_end > arr_start:
            text = text[arr_start : arr_end + 1]
        elif obj_start != -1 and obj_end > obj_start:
            text = text[obj_start : obj_end + 1]
    try:
        parsed = json.loads(text)
    except ValueError as exc:
        raise InvoiceOcrError("Foto faktur belum dapat dibaca sebagai data terstruktur. Mohon potret ulang lebih jelas.") from exc
    if isinstance(parsed, list) and len(parsed) == 1 and isinstance(parsed[0], dict):
        parsed = parsed[0]
    if not isinstance(parsed, dict):
        raise InvoiceOcrError("Hasil pembacaan faktur tidak valid.")
    return parsed


def parse_and_validate_invoice_json(
    raw_text: str,
    *,
    company_id: str,
    entity_id: str,
    entity_name: str,
    today: date,
) -> InvoiceDraft:
    data = _extract_json_object(raw_text)
    supplier = _clean_text(data.get("supplier_name"), field_label="pemasok", max_len=160)
    if not supplier:
        raise InvoiceOcrError("Nama pemasok tidak terbaca pada foto faktur. Mohon potret ulang lebih jelas.")
    amount = parse_money_id(data.get("amount"))
    inv_no = _clean_text(
        data.get("invoice_number"),
        field_label="nomor faktur",
        max_len=64,
        default="FAK-DRAFT",
        allow_long_id_digits=True,
    )
    item_name = _clean_text(data.get("item_name"), field_label="barang", max_len=200, default="Pembelian tempo")
    purchase_dt = parse_invoice_date(data.get("purchase_date"), today)
    term_days = _parse_term_days(data.get("term_days"), allow_default=True)
    due_dt = purchase_dt + timedelta(days=term_days)
    try:
        conf = float(data.get("confidence", 0.8))
    except (TypeError, ValueError):
        conf = 0.8
    conf = max(0.0, min(1.0, conf))
    return InvoiceDraft(
        company_id=company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        invoice_number=inv_no,
        supplier_name=supplier,
        item_name=item_name,
        purchase_date=purchase_dt.isoformat(),
        term_days=term_days,
        due_date=due_dt.isoformat(),
        amount=f"{amount:.2f}",
        confidence=conf,
    )


class GeminiVisionInvoiceExtractor:
    """Ekstraktor faktur berbasis Gemini Vision API dengan kuota harian, thread-safe, dan siap tukar ke model lokal."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gemini-3.5-flash-lite",
        timeout_sec: float = 15.0,
        max_daily_calls: int = 200,
        http_client: Any = None,
        quota: Any = None,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout_sec = timeout_sec
        self.max_daily_calls = max(1, int(max_daily_calls))
        self._injected_client = http_client is not None
        self._http_client = http_client
        self._quota = quota
        self._lock = threading.Lock()

    def __enter__(self) -> "GeminiVisionInvoiceExtractor":
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()

    def close(self) -> None:
        with self._lock:
            if not self._injected_client and self._http_client is not None:
                self._http_client.close()
                self._http_client = None

    def _client(self) -> Any:
        with self._lock:
            if self._http_client is None:
                if httpx is None:
                    raise InvoiceOcrError("Pustaka httpx tidak tersedia untuk ekstraksi foto faktur.")
                self._http_client = httpx.Client(timeout=self.timeout_sec)
            return self._http_client

    def _check_quota(self, today: date) -> None:
        if self._quota is None:
            return
        try:
            self._quota.check_available(today, self.max_daily_calls)
        except QuotaExceededError as exc:
            raise InvoiceOcrError("Kuota harian ekstraksi AI telah tercapai.") from exc

    def _consume_quota(self, today: date) -> None:
        if self._quota is None:
            return
        try:
            self._quota.consume(today, self.max_daily_calls)
        except QuotaExceededError as exc:
            raise InvoiceOcrError("Kuota harian ekstraksi AI telah tercapai.") from exc

    def extract(
        self,
        media: DownloadedMedia,
        *,
        company_id: str,
        entity_id: str,
        entity_name: str,
        today: date,
    ) -> InvoiceDraft:
        if media.kind != "image" or not media.data:
            raise InvoiceOcrError("Berkas foto faktur tidak valid.")
        if not self.api_key:
            raise InvoiceOcrError("Layanan pembaca foto faktur belum dikonfigurasi.")
        self._check_quota(today)

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        b64_img = base64.b64encode(media.data).decode("ascii")
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": _INVOICE_VISION_PROMPT},
                        {"inline_data": {"mime_type": media.mime_type, "data": b64_img}},
                    ],
                }
            ],
            "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
        }
        try:
            resp = self._client().post(
                url,
                headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                json=payload,
                timeout=self.timeout_sec,
            )
        except Exception as exc:
            LOG.warning("Panggilan Gemini Vision gagal (%s).", type(exc).__name__)
            raise InvoiceOcrError("Layanan pembaca foto faktur sedang gangguan. Silakan coba lagi.") from exc

        if resp.status_code not in (401, 403, 404):
            self._consume_quota(today)

        if resp.status_code == 429:
            LOG.warning("Gemini Vision terkena batas laju HTTP 429.")
            raise InvoiceOcrError("Layanan pembaca foto faktur sedang padat. Silakan tunggu sebentar lalu kirim ulang.")
        if resp.status_code >= 400:
            LOG.warning("Gemini Vision mengembalikan HTTP %d.", resp.status_code)
            raise InvoiceOcrError("Foto faktur belum dapat diproses saat ini. Silakan coba lagi.")

        try:
            data = resp.json()
        except ValueError as exc:
            raise InvoiceOcrError("Respons pembaca foto faktur tidak terbaca.") from exc

        feedback = data.get("promptFeedback") if isinstance(data, dict) else None
        if isinstance(feedback, dict) and feedback.get("blockReason"):
            raise InvoiceOcrError("Foto tidak dapat diproses oleh penyaring keamanan. Mohon potret bagian faktur saja.")

        candidates = data.get("candidates") if isinstance(data, dict) else None
        if not isinstance(candidates, list) or not candidates or not isinstance(candidates[0], dict):
            raise InvoiceOcrError("Respons pembaca foto faktur kosong. Mohon potret ulang lebih jelas.")

        first = candidates[0]
        finish_reason = str(first.get("finishReason") or "").upper()
        if finish_reason == "SAFETY":
            raise InvoiceOcrError("Foto tidak dapat diproses oleh penyaring keamanan. Mohon potret bagian faktur saja.")

        content = first.get("content")
        parts = content.get("parts") if isinstance(content, dict) else None
        if not isinstance(parts, list):
            raise InvoiceOcrError("Respons pembaca foto faktur tidak lengkap.")

        text_parts = [
            str(p.get("text", ""))
            for p in parts
            if isinstance(p, dict) and p.get("text") and p.get("thought") is not True
        ]
        raw_text = "\n".join(text_parts).strip()
        if not raw_text and finish_reason == "MAX_TOKENS":
            raise InvoiceOcrError("Foto faktur terlalu padat untuk dibaca sekaligus. Mohon potret lebih fokus pada ringkasan total.")

        return parse_and_validate_invoice_json(
            raw_text,
            company_id=company_id,
            entity_id=entity_id,
            entity_name=entity_name,
            today=today,
        )


_EDIT_RE = re.compile(
    r"^(?:ubah|ganti|koreksi)\s+"
    r"(nominal|jumlah|total|unit|termin|pemasok|supplier|tanggal|tgl|nomor|no|barang|item)"
    r"(?:\s+(?:faktur|nota|beli|pembelian|kredit|bisnis))?"
    r"(?:\s*(?::|=|\b(?:jadi|menjadi|ke)\b))?\s+(.+)$",
    re.IGNORECASE,
)


def apply_draft_edit(
    draft: dict[str, Any],
    text: str,
    *,
    entities: dict[str, str],
    today: date | None = None,
) -> tuple[dict[str, Any], str] | None:
    """Terapkan perintah koreksi cepat pada draf faktur sebelum konfirmasi manusia."""
    match = _EDIT_RE.fullmatch(" ".join((text or "").strip().split()))
    if not match:
        return None
    field_key = match.group(1).lower()
    raw_val = match.group(2).strip()
    updated = dict(draft)

    if field_key in ("nominal", "jumlah", "total"):
        amount = parse_money_id(raw_val)
        updated["amount"] = f"{amount:.2f}"
        return updated, f"Nominal diperbarui menjadi {_format_idr(amount)}."

    if field_key == "unit":
        chosen = chat_words.unit_choice(raw_val.lower(), entities)
        if chosen is None or chosen not in entities:
            raise InvoiceOcrError("Unit bisnis tidak ditemukan dalam hak akses Anda.")
        updated["entity_id"] = chosen
        updated["entity_name"] = entities[chosen]
        return updated, f"Unit diperbarui menjadi {entities[chosen]}."

    if field_key == "termin":
        days = _parse_term_days(raw_val, allow_default=False)
        purchase_dt = date.fromisoformat(str(updated["purchase_date"]))
        updated["term_days"] = days
        updated["due_date"] = (purchase_dt + timedelta(days=days)).isoformat()
        return updated, f"Termin diperbarui menjadi {days} hari (jatuh tempo {updated['due_date']})."

    if field_key in ("pemasok", "supplier"):
        supplier = _clean_text(raw_val, field_label="pemasok", max_len=160)
        if not supplier:
            raise InvoiceOcrError("Nama pemasok tidak boleh kosong.")
        updated["supplier_name"] = supplier
        return updated, f"Pemasok diperbarui menjadi {supplier}."

    if field_key in ("tanggal", "tgl"):
        fallback_dt = today or date.fromisoformat(str(updated["purchase_date"]))
        purchase_dt = parse_invoice_date(raw_val, fallback_dt)
        updated["purchase_date"] = purchase_dt.isoformat()
        updated["due_date"] = (purchase_dt + timedelta(days=int(updated["term_days"]))).isoformat()
        return updated, f"Tanggal beli diperbarui menjadi {updated['purchase_date']}."

    if field_key in ("nomor", "no"):
        inv_no = _clean_text(raw_val, field_label="nomor faktur", max_len=64, allow_long_id_digits=True)
        if not inv_no:
            raise InvoiceOcrError("Nomor faktur tidak boleh kosong.")
        updated["invoice_number"] = inv_no
        return updated, f"Nomor faktur diperbarui menjadi {inv_no}."

    if field_key in ("barang", "item"):
        item_name = _clean_text(raw_val, field_label="barang", max_len=200)
        if not item_name:
            raise InvoiceOcrError("Nama barang tidak boleh kosong.")
        updated["item_name"] = item_name
        return updated, f"Barang diperbarui menjadi {item_name}."

    return None


def format_invoice_draft_card(draft: dict[str, Any], *, note: str = "") -> str:
    """Format kartu draf faktur pembelian tempo vertikal murni sesuai tata letak WhatsApp veriFAT."""
    amount_idr = _format_idr(Decimal(str(draft["amount"])))
    header = "*Draf Faktur Pembelian Tempo*"
    if note:
        header = f"{note}\n\n{header}"
    body = "\n".join(
        [
            f"- Unit: {draft['entity_name']}",
            f"- Pemasok: {draft['supplier_name']}",
            f"- Nomor Faktur: {draft['invoice_number']}",
            f"- Barang: {draft['item_name']}",
            f"- Tanggal Beli: {draft['purchase_date']}",
            f"- Termin: {draft['term_days']} hari (Jatuh tempo {draft['due_date']})",
            f"- Nominal: {amount_idr}",
        ]
    )
    footer = (
        'Balas "ya" untuk menyimpan ke antrean verifikasi tim keuangan, '
        '"batal" untuk membuang, atau koreksi cepat (misal: "ubah nominal 4.500.000", "ubah termin 14", "ubah unit ritel").'
    )
    return sections(header, body, footer)
