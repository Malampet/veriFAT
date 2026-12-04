"""Perlindungan data pribadi (local-pii-guard) untuk operasional keuangan veriFAT.

Menyaring nomor telepon, nomor rekening bank, NPWP, NIK, alamat email, dan pola
pengenal pribadi sebelum data ditulis ke laporan, berkas JSON, log, maupun pesan WhatsApp.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import re
from pathlib import Path
from typing import Any
from urllib.parse import unquote


class PIILeakError(ValueError):
    """Dilempar saat terdeteksi kebocoran PII pada teks keluaran (fail-closed)."""


# Pola nomor telepon Indonesia (08..., +628..., 628...) dengan pemisah opsional.
_PHONE_RE = re.compile(
    r"(?<!\d)(?:\+?62[\s\-]?|0)8\d{1,3}[\s\-]?\d{3,4}[\s\-]?\d{3,5}(?!\d)"
)

# Pola NPWP Indonesia berformat titik/strip (15 atau 16 digit, misal 01.234.567.8-901.000).
_NPWP_RE = re.compile(
    r"(?<!\d)\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}(?!\d)"
)

# Pola NIK Indonesia 16 digit berpemisah spasi/strip/titik (misal 3273-0102-0304-0001).
_NIK_SEP_RE = re.compile(
    r"(?<!\d)\d{4}[\s\-.]\d{4}[\s\-.]\d{4}[\s\-.]\d{4}(?!\d)"
)

# Pola alamat email pribadi/operasional.
_EMAIL_RE = re.compile(
    r"(?<![\w.+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![\w.-])"
)

# Pola nomor rekening eksplisit pada buku bank (contoh: REKENING: 7302230026).
_BANK_LABEL_RE = re.compile(
    r"(?i)\b(REKENING|NO\.?\s*REK(?:ENING)?|PEMINDAHAN\s+KE|TRF\s+TO|TRANSFER\s+KE|VIRTUAL\s+ACCOUNT|VA)\s*[:#\-]?\s*(\d{7,18})\b"
)

# Pola angka rekening telanjang 9-16 digit tanpa pemisah ribuan dan bukan nominal rupiah.
_RAW_ACCT_RE = re.compile(
    r"(?i)(?<!Rp)(?<!Rp\s)(?<!IDR\s)(?<!\d)(?<!\.)(?<!,)(\d{9,16})(?!\d)(?!\.)(?!,)"
)

# Pola khusus 16 digit nol bawaan e-channel bank (contoh: 0000000000000000).
_ZERO_PAD_RE = re.compile(r"\b0{8,20}\b")

# Hanya ID alfanumerik pada jalur dokumen baku yang dikecualikan. Parameter tetap diperiksa.
_GOOGLE_DOCUMENT_ID = re.compile(
    r"(https://(?:docs\.google\.com/(?:document|spreadsheets|presentation)/d/|drive\.google\.com/(?:drive/(?:u/\d+/)?folders/|file/d/)))"
    r"(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]+(?=[/?#\s]|$)", re.IGNORECASE,
)


def _mask_digits(digits: str, keep_last: int = 4) -> str:
    clean = re.sub(r"\D", "", digits)
    if len(clean) <= keep_last:
        return "*" * len(clean)
    return "****" + clean[-keep_last:]


def _resolve_pii_salt() -> bytes:
    salt = os.environ.get("FAT_PII_SALT", "").strip()
    if not salt:
        env_path = Path(__file__).resolve().parent.parent / "whatsapp_gateway" / ".env"
        if env_path.exists():
            try:
                for ln in env_path.read_text(encoding="utf-8").splitlines():
                    s = ln.strip()
                    if s.startswith("FAT_PII_SALT="):
                        salt = s.split("=", 1)[1].strip().strip('"').strip("'")
                        break
            except OSError:
                pass
    if not salt or len(salt) < 16:
        raise ValueError(
            "FAT_PII_SALT wajib disetel (minimal 16 karakter) melalui environment atau whatsapp_gateway/.env."
        )
    return salt.encode("utf-8")


def pseudonymize_id(raw_value: str, namespace: str = "supplier") -> str:
    """Membuat token deterministik berstandar local-pii-guard tanpa membuka nilai asli."""
    secret = _resolve_pii_salt()
    digest = hmac.new(secret, f"{namespace}:{raw_value.strip().upper()}".encode("utf-8"), hashlib.sha256).hexdigest()
    prefix = "REK_ENTITAS" if namespace.lower() in {"bank", "rekening", "account"} else namespace[:6].upper()
    return f"[{prefix}_{digest[:6].upper()}]"


def mask_bank_account(account_number: str) -> str:
    """Menyamarkan nomor rekening menjadi ****<4 digit terakhir>."""
    if not account_number:
        return ""
    return _mask_digits(str(account_number), keep_last=4)


def sanitize_text(text: Any) -> str:
    """Membersihkan nomor telepon, NPWP, NIK, email, dan nomor rekening dari teks transaksi/narasi."""
    if text is None:
        return ""
    value = str(text)

    value = _ZERO_PAD_RE.sub("[REF-BANK]", value)
    value = _NPWP_RE.sub("[NPWP-TERLINDUNGI]", value)
    value = _NIK_SEP_RE.sub("[NIK-TERLINDUNGI]", value)
    value = _EMAIL_RE.sub("[EMAIL-TERLINDUNGI]", value)
    value = _BANK_LABEL_RE.sub(
        lambda m: f"{m.group(1)} {_mask_digits(m.group(2), keep_last=4)}",
        value,
    )
    value = _PHONE_RE.sub("[NO-TELP-TERLINDUNGI]", value)
    value = _RAW_ACCT_RE.sub(lambda m: _mask_digits(m.group(1), keep_last=4), value)
    return value


def find_pii_violations(text: str) -> list[str]:
    """Memeriksa apakah masih ada pola PII mentah yang lolos pada teks."""
    violations: list[str] = []
    if not text:
        return violations

    check_text = _GOOGLE_DOCUMENT_ID.sub(r"\1[ID]", text)
    while "%" in check_text:
        decoded = unquote(check_text)
        if decoded == check_text:
            break
        check_text = decoded

    for _ in _NPWP_RE.finditer(check_text):
        violations.append("NPWP mentah terdeteksi")

    for _ in _NIK_SEP_RE.finditer(check_text):
        violations.append("NIK berpemisah mentah terdeteksi")

    for _ in _EMAIL_RE.finditer(check_text):
        violations.append("Alamat email mentah terdeteksi")

    for match in _PHONE_RE.finditer(check_text):
        violations.append(f"Nomor telepon mentah terdeteksi: {_mask_digits(match.group(0), 2)}")

    for match in _BANK_LABEL_RE.finditer(check_text):
        violations.append(f"Nomor rekening berlabel terdeteksi: {match.group(1)} {_mask_digits(match.group(2), 2)}")

    for match in _RAW_ACCT_RE.finditer(check_text):
        token = match.group(1)
        if set(token) != {"0"}:
            violations.append(f"Deret angka rekening mentah ({len(token)} digit) terdeteksi")

    return violations


def assert_pii_safe(text: str, context: str = "output") -> None:
    """Fail-closed guard: menghentikan proses bila teks masih mengandung PII mentah."""
    violations = find_pii_violations(text)
    if violations:
        detail = "; ".join(violations[:5])
        raise PIILeakError(f"Kebocoran PII dicegah pada {context}: {detail}")
