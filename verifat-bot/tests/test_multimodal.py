"""Uji multimodal menyeluruh: media streaming/EXIF, suara lokal, OCR faktur, RBAC, dan konkurensi."""
import base64
from contextlib import closing
import hashlib
import hmac
import io
import json
from pathlib import Path
import sqlite3
import threading
from types import SimpleNamespace

from fastapi.testclient import TestClient
import httpx
from PIL import Image
import pytest

from wa_preview import backend
from wa_preview.chat_words import confirmation, spoken_index, unit_choice
from wa_preview.dialogue import Session, advance
from wa_preview.gateway import Gateway, Sender, create_app
from wa_preview.intake import authorized_turn
from wa_preview.invoice_ocr import (
    GeminiVisionInvoiceExtractor,
    InvoiceDraft,
    InvoiceOcrError,
    apply_draft_edit,
    parse_and_validate_invoice_json,
    parse_invoice_date,
    parse_money_id,
)
from wa_preview.invoice_store import DuplicateInvoiceError, PendingInvoiceStore
from wa_preview.llm.client import DailyQuotaStore
from wa_preview.media import (
    DownloadedMedia,
    GoWAMediaFetcher,
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    MediaError,
    media_feature_enabled,
    normalize_image_bytes,
)
from wa_preview.metrics import RoutingMetricsStore
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.voice import FasterWhisperTranscriber, TranscriptResult, VoiceError


def _make_sample_jpeg(width: int = 320, height: int = 240, *, orientation: int | None = None) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=(240, 240, 240))
    if orientation is not None:
        exif = img.getexif()
        exif[0x0112] = orientation
        img.save(buf, format="JPEG", exif=exif)
    else:
        img.save(buf, format="JPEG")
    return buf.getvalue()


class FakeFetcher:
    def __init__(self, media: DownloadedMedia | None = None, *, error: Exception | None = None):
        self.media = media
        self.error = error
        self.calls: list[tuple[str, str, str]] = []

    def fetch(self, message_id: str, *, phone: str, expected_kind: str) -> DownloadedMedia:
        self.calls.append((message_id, phone, expected_kind))
        if self.error is not None:
            raise self.error
        assert self.media is not None
        return self.media


class FakeTranscriber:
    def __init__(self, text: str = "kas ritel hari ini", *, error: Exception | None = None):
        self.text = text
        self.error = error

    def transcribe(self, media: DownloadedMedia) -> TranscriptResult:
        if self.error is not None:
            raise self.error
        return TranscriptResult(text=self.text, language="id", duration_sec=4.2)


class FakeInvoiceExtractor:
    def __init__(self, draft: InvoiceDraft | None = None, *, error: Exception | None = None):
        self.draft = draft
        self.error = error

    def extract(self, media, *, company_id, entity_id, entity_name, today) -> InvoiceDraft:
        if self.error is not None:
            raise self.error
        if self.draft is not None:
            return self.draft
        return InvoiceDraft(
            company_id=company_id,
            entity_id=entity_id,
            entity_name=entity_name,
            invoice_number="INV-20261206-001",
            supplier_name="CV Sumber Makmur",
            item_name="Bahan Baku Kemasan",
            purchase_date=today.isoformat(),
            term_days=14,
            due_date="2026-12-20",
            amount="4500000.00",
            confidence=0.91,
        )


def test_normalize_image_bytes_applies_exif_transpose_and_caps_dimensions():
    # Landscape 600x300 dengan EXIF orientation 6 (90 derajat) harus menjadi potret 300x600.
    rotated = _make_sample_jpeg(600, 300, orientation=6)
    norm, mime = normalize_image_bytes(rotated, max_dim=800)
    assert mime == "image/jpeg"
    with Image.open(io.BytesIO(norm)) as img:
        assert img.size == (300, 600)

    large = _make_sample_jpeg(2000, 1000)
    small, _ = normalize_image_bytes(large, max_dim=800)
    with Image.open(io.BytesIO(small)) as img:
        assert max(img.size) <= 800

    with pytest.raises(MediaError):
        normalize_image_bytes(b"not-an-image")
    with pytest.raises(MediaError):
        normalize_image_bytes(b"0" * (MAX_IMAGE_BYTES + 1))


def test_media_fetcher_streaming_limits_base64_and_path_traversal(monkeypatch):
    jpeg = _make_sample_jpeg()
    b64_ok = base64.b64encode(b"OggS-b64").decode("ascii")

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path.endswith("/message/m-img/download"):
            return httpx.Response(200, content=jpeg, headers={"content-type": "image/jpeg"})
        if path.endswith("/message/m-big/download"):
            return httpx.Response(200, content=b"x" * (MAX_AUDIO_BYTES + 1), headers={"content-type": "audio/ogg"})
        if path.endswith("/message/m-bad-mime/download"):
            return httpx.Response(200, content=b"abc", headers={"content-type": "application/pdf"})
        if path.endswith("/message/m-404/download"):
            return httpx.Response(404)
        if path.endswith("/message/m-b64/download"):
            return httpx.Response(200, json={"results": {"mime_type": "audio/ogg", "data": f"data:audio/ogg;base64,{b64_ok}"}})
        if path.endswith("/message/m-bad-b64/download"):
            return httpx.Response(200, json={"results": {"mime_type": "audio/ogg", "data": "%%%not-base64%%%"}})
        if path.endswith("/message/m-str-size/download"):
            return httpx.Response(200, json={"results": {"file_size": str(MAX_AUDIO_BYTES + 5), "file_path": "statics/a.oga"}})
        if path.endswith("/message/m-file/download"):
            return httpx.Response(
                200,
                json={"results": {"file_path": "statics/media/628/2026-12-08/clip.oga", "file_size": 12, "media_type": "audio"}},
            )
        if path.endswith("/statics/media/628/2026-12-08/clip.oga"):
            return httpx.Response(200, content=b"OggS-test-12", headers={"content-type": "application/octet-stream"})
        if path.endswith("/message/m-encoded-trav/download"):
            return httpx.Response(200, json={"results": {"file_path": "statics/%2e%2e/%2e%2e/etc/passwd"}})
        if path.endswith("/message/m-timeout/download"):
            raise httpx.ReadTimeout("timeout")
        return httpx.Response(404)

    with httpx.Client(transport=httpx.MockTransport(handler)) as http_client:
        with GoWAMediaFetcher("http://127.0.0.1:13011", "pilot", "pw", device_id="slot", http_client=http_client) as fetcher:
            assert fetcher.fetch("m-img", phone="628@s.whatsapp.net", expected_kind="image").mime_type == "image/jpeg"
            assert fetcher.fetch("m-b64", phone="628@s.whatsapp.net", expected_kind="audio").data == b"OggS-b64"
            res_file = fetcher.fetch("m-file", phone="628@s.whatsapp.net", expected_kind="audio")
            assert res_file.mime_type == "audio/ogg"
            assert res_file.data == b"OggS-test-12"

            for msg_id, kind in (
                ("m-big", "audio"),
                ("m-bad-mime", "image"),
                ("m-404", "audio"),
                ("m-bad-b64", "audio"),
                ("m-str-size", "audio"),
                ("m-encoded-trav", "audio"),
                ("m-timeout", "audio"),
            ):
                with pytest.raises(MediaError):
                    fetcher.fetch(msg_id, phone="628@s.whatsapp.net", expected_kind=kind)

    monkeypatch.setenv("VERIFAT_BOT_VOICE_ENABLED", "1")
    assert media_feature_enabled("VERIFAT_BOT_VOICE_ENABLED") is True
    monkeypatch.setenv("VERIFAT_BOT_VOICE_ENABLED", "0")
    assert media_feature_enabled("VERIFAT_BOT_VOICE_ENABLED", default=True) is False


def test_intake_supports_string_media_caption_and_null_media_info():
    case = read_case(EXAMPLES / "percakapan.json")
    p = case["directory"][0]
    directory = {(p["device_id"], p["chat_id"], p["from"]): p["profile"]}

    # Pesan teks biasa dengan media_info: null harus tetap diterima.
    ev_null = json.loads(case["events"][0]["raw"])
    ev_null["payload"].update(body="menu", id="txt-null", media_info=None)
    t_null = authorized_turn(ev_null, directory, allow_media=True)
    assert t_null is not None and t_null.body == "menu" and t_null.media_kind is None

    # Payload image berbentuk string (bukan dict) harus diterima saat allow_media=True.
    ev_str = json.loads(case["events"][0]["raw"])
    ev_str["payload"].update(body="", id="img-str", image="statics/media/x/faktur.jpg", caption="faktur kuliner")
    t_str = authorized_turn(ev_str, directory, allow_media=True)
    assert t_str is not None and t_str.media_kind == "image" and t_str.body == "faktur kuliner"

    # Payload image dict kosong {} tetap ditolak.
    ev_empty = json.loads(case["events"][0]["raw"])
    ev_empty["payload"].update(body="", id="img-empty", image={})
    assert authorized_turn(ev_empty, directory, allow_media=True) is None


def test_voice_transcriber_sanitizes_symbols_recovers_cuda_and_retries_short_clip(monkeypatch):
    tr = FasterWhisperTranscriber()
    assert tr.device == "cpu"

    class DirtyModel:
        def transcribe(self, buf, **kwargs):
            return [SimpleNamespace(text="cek kas | ritel — hari ini \U0001F600")], SimpleNamespace(duration=3.0, language="id")

    audio = DownloadedMedia(kind="audio", mime_type="audio/ogg", data=b"OggS")
    cleaned = FasterWhisperTranscriber(model=DirtyModel()).transcribe(audio)
    assert "|" not in cleaned.text and "\u2014" not in cleaned.text and "\U0001F600" not in cleaned.text

    # Duration > 60s and PII rejected.
    class LongModel:
        def transcribe(self, buf, **kwargs):
            return [SimpleNamespace(text="panjang")], SimpleNamespace(duration=65.0, language="id")

    with pytest.raises(VoiceError, match="60 detik"):
        FasterWhisperTranscriber(model=LongModel()).transcribe(audio)

    class PiiModel:
        def transcribe(self, buf, **kwargs):
            return [SimpleNamespace(text="hubungi 081234567890")], SimpleNamespace(duration=3.0, language="id")

    with pytest.raises(VoiceError, match="data pribadi"):
        FasterWhisperTranscriber(model=PiiModel()).transcribe(audio)

    # CUDA cublas error auto-recovers to CPU.
    class BrokenCudaModel:
        def transcribe(self, buf, **kwargs):
            raise RuntimeError("Library cublas64_12.dll is not found or cannot be loaded")

    class WorkingCpuModel:
        def transcribe(self, buf, **kwargs):
            return [SimpleNamespace(text="cek kas ritel")], SimpleNamespace(duration=2.5, language="id")

    monkeypatch.setattr(FasterWhisperTranscriber, "_load_cpu_model", lambda self: WorkingCpuModel())
    assert FasterWhisperTranscriber(device="auto", model=BrokenCudaModel()).transcribe(audio).text == "cek kas ritel"

    # Short clip empty VAD retries with vad_filter=False.
    calls: list[bool] = []

    class ShortClipModel:
        def transcribe(self, buf, **kwargs):
            vad = bool(kwargs.get("vad_filter", True))
            calls.append(vad)
            if vad:
                return [], SimpleNamespace(duration=3.0, language="id")
            return [SimpleNamespace(text="tagihan pekan ini")], SimpleNamespace(duration=3.0, language="id")

    assert FasterWhisperTranscriber(model=ShortClipModel()).transcribe(audio).text == "tagihan pekan ini"
    assert calls == [True, False]


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("4500000", "4500000.00"),
        ("Rp 4.500.000", "4500000.00"),
        ("Rp 4.500.000,-", "4500000.00"),
        ("IDR 4.500.000/-", "4500000.00"),
        ("4,5 jt", "4500000.00"),
        ("4,5jt", "4500000.00"),
        ("4.5 jt", "4500000.00"),
        ("450 rb", "450000.00"),
        ("450rb", "450000.00"),
        ("450k", "450000.00"),
    ],
)
def test_parse_money_id_handles_all_indonesian_formats(raw, expected):
    assert f"{parse_money_id(raw):.2f}" == expected


@pytest.mark.parametrize("bad_raw", ["NaN", "Infinity", "-5000", "0", "", True, "abc"])
def test_parse_money_id_rejects_invalid_and_non_finite_values(bad_raw):
    with pytest.raises(InvoiceOcrError):
        parse_money_id(bad_raw)


@pytest.mark.parametrize(
    "raw_date,expected_iso",
    [
        ("2026-12-06", "2026-12-06"),
        ("06/12/2026", "2026-12-06"),
        ("06-12-2026", "2026-12-06"),
        ("6 Desember 2026", "2026-12-06"),
        ("6 Des 26", "2026-12-06"),
        ("null", "2026-12-06"),
    ],
)
def test_parse_invoice_date_formats(raw_date, expected_iso, pilot_today):
    assert parse_invoice_date(raw_date, pilot_today).isoformat() == expected_iso


def test_gemini_vision_extractor_with_real_daily_quota_store_thinking_parts_and_errors(tmp_path: Path, pilot_today):
    quota = DailyQuotaStore(tmp_path / "llm_usage.sqlite3")
    good_json = json.dumps(
        [
            {
                "invoice_number": "INV-20261206001",
                "supplier_name": "PT Distribusi Pangan ★",
                "item_name": "Minyak Goreng ✓",
                "purchase_date": "06/12/2026",
                "term_days": "NET 30",
                "amount": "Rp 3.250.000,-",
                "confidence": 0.94,
            }
        ]
    )

    mode = {"state": "ok"}

    def handler(request: httpx.Request) -> httpx.Response:
        if mode["state"] == "429":
            return httpx.Response(429)
        if mode["state"] == "500":
            return httpx.Response(500)
        if mode["state"] == "safety":
            return httpx.Response(200, json={"candidates": [{"finishReason": "SAFETY"}]})
        if mode["state"] == "timeout":
            raise httpx.ReadTimeout("timeout")
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {"text": "Thinking with {braces}", "thought": True},
                                {"text": f"```json\n{good_json}\n```"},
                            ]
                        }
                    }
                ]
            },
        )

    img = DownloadedMedia(kind="image", mime_type="image/jpeg", data=_make_sample_jpeg())
    with httpx.Client(transport=httpx.MockTransport(handler)) as http_client:
        with GeminiVisionInvoiceExtractor(
            api_key="test-key",
            max_daily_calls=2,
            http_client=http_client,
            quota=quota,
        ) as extractor:
            draft = extractor.extract(
                img,
                company_id="induk_group_01",
                entity_id="bu_02_retail",
                entity_name="Unit 02 Perdagangan Ritel Modern",
                today=pilot_today,
            )
            assert draft.invoice_number == "INV-20261206-001"
            assert "★" not in draft.supplier_name and "✓" not in draft.item_name
            assert draft.term_days == 30
            assert draft.due_date == "2027-01-05"
            assert draft.amount == "3250000.00"

            mode["state"] = "429"
            with pytest.raises(InvoiceOcrError, match="padat"):
                extractor.extract(img, company_id="induk_group_01", entity_id="bu_02_retail", entity_name="Unit 02", today=pilot_today)

            # Kuota 2 panggilan kini habis -> panggilan ke-3 ditolak sebelum HTTP.
            mode["state"] = "ok"
            with pytest.raises(InvoiceOcrError, match="Kuota harian"):
                extractor.extract(img, company_id="induk_group_01", entity_id="bu_02_retail", entity_name="Unit 02", today=pilot_today)

        with GeminiVisionInvoiceExtractor(api_key="test-key", http_client=http_client) as ex_no_quota:
            mode["state"] = "safety"
            with pytest.raises(InvoiceOcrError, match="penyaring keamanan"):
                ex_no_quota.extract(img, company_id="induk_group_01", entity_id="bu_02_retail", entity_name="Unit 02", today=pilot_today)
            mode["state"] = "timeout"
            with pytest.raises(InvoiceOcrError, match="gangguan"):
                ex_no_quota.extract(img, company_id="induk_group_01", entity_id="bu_02_retail", entity_name="Unit 02", today=pilot_today)


def test_parse_invoice_rejects_bool_term_and_pii(pilot_today):
    with pytest.raises(InvoiceOcrError):
        parse_and_validate_invoice_json(
            json.dumps({"supplier_name": "PT Uji", "amount": "100000", "term_days": True}),
            company_id="c1",
            entity_id="e1",
            entity_name="Unit 1",
            today=pilot_today,
        )
    with pytest.raises(InvoiceOcrError, match="data pribadi"):
        parse_and_validate_invoice_json(
            json.dumps({"supplier_name": "PT user@mail.com", "amount": "100000"}),
            company_id="c1",
            entity_id="e1",
            entity_name="Unit 1",
            today=pilot_today,
        )


@pytest.mark.parametrize(
    "cmd,field_name,expected",
    [
        ("ubah nominal jadi 150000000", "amount", "150000000.00"),
        ("ubah nominal: 4.500.000,-", "amount", "4500000.00"),
        ("ubah termin 30 hari", "term_days", 30),
        ("ubah tanggal beli 05/12/2026", "purchase_date", "2026-12-05"),
        ("ubah no faktur INV-20261206009", "invoice_number", "INV-20261206-009"),
        ("ganti pemasok menjadi CV Maju Jaya", "supplier_name", "CV Maju Jaya"),
        ("koreksi barang: Tepung Terigu", "item_name", "Tepung Terigu"),
        ("ubah unit kuliner", "entity_id", "bu_01_fnb"),
    ],
)
def test_apply_draft_edit_natural_indonesian_commands(cmd, field_name, expected, pilot_today):
    entities = {
        "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
        "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
    }
    draft = {
        "entity_id": "bu_02_retail",
        "entity_name": "Unit 02 Perdagangan Ritel Modern",
        "invoice_number": "INV-1",
        "supplier_name": "PT Lama",
        "item_name": "Item Lama",
        "purchase_date": "2026-12-06",
        "term_days": 14,
        "due_date": "2026-12-20",
        "amount": "1000000.00",
    }
    res = apply_draft_edit(draft, cmd, entities=entities, today=pilot_today)
    assert res is not None
    updated, _note = res
    assert updated[field_name] == expected

    with pytest.raises(InvoiceOcrError):
        apply_draft_edit(draft, "ubah termin -14", entities=entities, today=pilot_today)


def test_invoice_store_rbac_isolation_and_duplicate_guard(tmp_path: Path):
    store = PendingInvoiceStore(tmp_path / "pending_invoices.sqlite3")
    d1 = {
        "company_id": "comp_a",
        "entity_id": "bu_01_fnb",
        "entity_name": "Unit 01",
        "invoice_number": "INV-1",
        "supplier_name": "PT A",
        "item_name": "Beras",
        "purchase_date": "2026-12-06",
        "term_days": 14,
        "due_date": "2026-12-20",
        "amount": "1000000.00",
    }
    d2 = {**d1, "entity_id": "bu_02_retail", "entity_name": "Unit 02", "invoice_number": "INV-2"}
    store.add_draft(d1)
    store.add_draft(d2)

    with pytest.raises(DuplicateInvoiceError):
        store.add_draft(d1)

    # Operator yang hanya punya akses bu_02_retail tidak boleh melihat atau menghapus draf bu_01_fnb.
    only_retail = store.list_drafts("comp_a", entity_ids=("bu_02_retail",))
    assert len(only_retail) == 1 and only_retail[0]["invoice_number"] == "INV-2"
    removed = store.delete_draft_by_index("comp_a", 1, entity_ids=("bu_02_retail",))
    assert removed is not None and removed["invoice_number"] == "INV-2"
    assert len(store.list_drafts("comp_a", entity_ids=("bu_01_fnb",))) == 1


def test_invoice_photo_e2e_via_gateway_caption_edit_confirm_and_second_photo_guard(tmp_path: Path):
    case = read_case(EXAMPLES / "percakapan.json")
    secret = case["fixture_secret"].encode()
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    sent_texts: list[str] = []

    class StubClient:
        def send_text_message(self, recipient, message):
            sent_texts.append(message)
            return {"code": "SUCCESS", "results": {"message_id": f"m-{len(sent_texts)}"}}

    metrics = RoutingMetricsStore(tmp_path / "metrics.sqlite3")
    store = PendingInvoiceStore(tmp_path / "pending_invoices.sqlite3")
    fetcher = FakeFetcher(DownloadedMedia(kind="image", mime_type="image/jpeg", data=_make_sample_jpeg()))
    extractor = FakeInvoiceExtractor()
    gw = Gateway(
        tmp_path / "journal.sqlite3",
        secret,
        lambda: directory,
        case["sources"],
        Sender(StubClient(), tmp_path / "receipts.json", interactive_mode="text", metrics=metrics),
        metrics=metrics,
        media_fetcher=fetcher,
        invoice_extractor=extractor,
        invoice_store=store,
    )

    def post_ev(client: TestClient, ev_id: str, **payload_updates):
        ev = json.loads(case["events"][0]["raw"])
        ev["payload"].update(id=ev_id, **payload_updates)
        raw = json.dumps(ev).encode()
        sig = "sha256=" + hmac.new(secret, raw, hashlib.sha256).hexdigest()
        resp = client.post("/webhooks/gowa", content=raw, headers={"X-Hub-Signature-256": sig})
        assert resp.status_code == 202
        gw.drain()

    with TestClient(create_app(gw, worker=False)) as client:
        # 1. Kirim foto faktur dengan caption "faktur kuliner" -> unit langsung dipilih ke bu_01_fnb.
        post_ev(client, "img-1", body="faktur kuliner", media_info={"mime_type": "image/jpeg", "file_length": 5000})
        assert "Unit 01 Kuliner dan Restoran" in sent_texts[-1]

        # 2. Kirim foto kedua saat draf masih aktif -> ditahan agar tidak kehilangan draf lama.
        post_ev(client, "img-2", body="", media_info={"mime_type": "image/jpeg", "file_length": 5000})
        assert "Masih ada draf faktur yang belum dikonfirmasi" in sent_texts[-1]

        # 3. Koreksi nominal besar (9 digit, Rp 150 juta) tidak boleh kena false-positive PII!
        post_ev(client, "ed-1", body="ubah nominal 150000000")
        assert "Rp 150.000.000" in sent_texts[-1]

        # 4. Konfirmasi dengan tanda titik dari suara ("Ya.") -> tersimpan!
        post_ev(client, "ok-1", body="Ya.")
        assert "PENDING_FINANCE_REVIEW" in sent_texts[-1]
        assert metrics.snapshot()["invoice_extracted"] == 1
        assert metrics.snapshot()["invoice_confirmed"] == 1
        assert len(store.list_drafts("induk_group_01", entity_ids=("bu_01_fnb",))) == 1

        # 5. Lihat & hapus draf faktur.
        post_ev(client, "ls-1", body="lihat draf faktur")
        assert "INV-20261206-001" in sent_texts[-1]
        post_ev(client, "rm-1", body="hapus draf faktur 1")
        assert "berhasil dihapus" in sent_texts[-1]


def test_deliver_next_does_not_block_concurrent_enqueue_during_slow_transcription(tmp_path: Path, pilot_catalog, pilot_today):
    db_path = tmp_path / "concurrent.sqlite3"
    case = read_case(EXAMPLES / "percakapan.json")
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    rk = backend.route_key(route)

    with closing(sqlite3.connect(db_path, timeout=0.5)) as init_db:
        backend.initialize(init_db)
        turn1 = backend.Turn(
            **p["profile"],
            event_id="aud-slow",
            body="",
            timestamp="2026-12-06T09:00:00+07:00",
            reply_to=None,
            media_kind="audio",
            media_mime="audio/ogg",
            media_message_id="aud-slow",
        )
        assert backend.enqueue(init_db, turn1, pilot_today, route_key=rk) is True

    started = threading.Event()
    release = threading.Event()

    class BlockingTranscriber:
        def transcribe(self, media):
            started.set()
            assert release.wait(5.0)
            return TranscriptResult(text="menu", language="id", duration_sec=2.0)

    sent: list[str] = []
    worker_err: list[Exception] = []

    def worker():
        with closing(sqlite3.connect(db_path, timeout=0.5)) as wdb:
            try:
                backend.deliver_next(
                    wdb,
                    directory=lambda: directory,
                    catalog=pilot_catalog,
                    send=lambda r, txt, k: (sent.append(txt), "out-1")[1],
                    media_fetcher=FakeFetcher(DownloadedMedia(kind="audio", mime_type="audio/ogg", data=b"OggS")),
                    transcriber=BlockingTranscriber(),
                )
            except Exception as exc:
                worker_err.append(exc)

    t = threading.Thread(target=worker)
    t.start()
    assert started.wait(3.0)

    try:
        with closing(sqlite3.connect(db_path, timeout=0.5)) as req_db:
            turn2 = backend.Turn(
                **p["profile"],
                event_id="txt-concurrent",
                body="menu",
                timestamp="2026-12-06T09:00:01+07:00",
                reply_to=None,
            )
            assert backend.enqueue(req_db, turn2, pilot_today, route_key=rk) is True
    finally:
        release.set()
        t.join(timeout=5.0)

    assert not worker_err
    assert len(sent) == 1
    assert sent[0].startswith("Pertanyaan terbaca: menu")


@pytest.mark.parametrize(
    "spoken_or_typed,expected_entity",
    [
        ("2", "bu_02_retail"),
        ("02", "bu_02_retail"),
        ("dua", "bu_02_retail"),
        ("unit 2", "bu_02_retail"),
        ("unit 02", "bu_02_retail"),
        ("unit dua", "bu_02_retail"),
        ("nomor 2", "bu_02_retail"),
        ("nomor dua", "bu_02_retail"),
        ("pilih unit 2", "bu_02_retail"),
        ("yang nomor 2", "bu_02_retail"),
        ("unit ritel", "bu_02_retail"),
        ("unit 1", "bu_01_fnb"),
        ("unit tiga", "bu_03_services"),
    ],
)
def test_unit_choice_handles_spoken_and_prefixed_numbers(spoken_or_typed, expected_entity):
    entities = {
        "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
        "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
        "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
    }
    assert unit_choice(spoken_or_typed, entities) == expected_entity


def test_spoken_numbers_and_confirmations_work_on_main_menu_and_cycle_menu(make_turn, pilot_today):
    assert spoken_index("pilih menu tiga", 5) == 3
    assert confirmation("Ya mau.") == "ya"
    assert confirmation("Tanpa PDF.") == "tidak"
    assert confirmation("Tidak perlu pdf") == "tidak"

    sess = Session(pdf="tidak", entity="bu_02_retail")
    dec_menu = advance(make_turn("pilih menu tiga"), sess, today=pilot_today)
    assert dec_menu.session.waiting == "cycle"
    dec_cycle = advance(make_turn("nomor tiga"), dec_menu.session, today=pilot_today)
    assert dec_cycle.session.topic == "bulanan"
