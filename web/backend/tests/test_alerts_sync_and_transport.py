"""Pengujian Tahap 3 & 4: identitas angka Web = WA, konkurensi DuckDB serial, GoWA/Meta Cloud API, dan antrean suara CPU."""

from __future__ import annotations

import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any

import httpx
import pytest

from engine.pii_guard import PIILeakError
from web.backend.db import transaction
from web.backend.services.alerts_engine import evaluate_and_dispatch_alerts
from web.backend.services.auth import authenticate_user
from web.backend.services.bot_ai.core_analyzer import _format_rp
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    handle_incoming_message,
)
from web.backend.services.bot_ai.voice_queue import VoiceTranscriptionQueue
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.duckdb_sync_worker import (
    run_serialized_duckdb_write,
    trigger_manual_sync,
)
from web.backend.services.financial_reports import calculate
from web.backend.services.monitoring import get_monitoring_overview
from web.backend.services.wa_transport import (
    GowaTransport,
    MetaCloudApiTransport,
    get_wa_transport,
    validate_wa_message,
)
from web.backend.tools.seed_2026_jan_sep import (
    COMPANY_ID,
    ensure_fact_ar_invoices_seeded,
)

ROOT = Path(__file__).resolve().parents[3]


def test_alerts_engine_web_equals_wa_amounts_and_daily_idempotency(api_env: dict[str, Any]):
    """Angka pengingat AP/AR pada web_notifications harus 100% identik dengan pesan WA dan idempoten per hari."""
    pg_dsn = api_env["pg_dsn"]
    db_path = api_env["db"]
    ensure_fact_ar_invoices_seeded(db_path)

    sent_payloads: list[dict[str, Any]] = []

    def gowa_handler(request: httpx.Request) -> httpx.Response:
        sent_payloads.append(json.loads(request.content.decode("utf-8")))
        return httpx.Response(200, json={"code": "SUCCESS", "message": "sent"})

    with transaction(pg_dsn) as conn:
        op_admin = authenticate_user(conn, "admin_keuangan", "SandiAdmin2026!")[2]
        bind_user_whatsapp(conn, ROOT, op_admin, "+6281234567890")

    with httpx.Client(transport=httpx.MockTransport(gowa_handler)) as mock_client:
        transport = GowaTransport(base_url="http://127.0.0.1:3000", http_client=mock_client)
        with transaction(pg_dsn) as conn:
            res1 = evaluate_and_dispatch_alerts(
                conn,
                ROOT,
                db_path,
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                dispatch_date=date(2026, 12, 6),
                send_whatsapp=True,
                dry_run=False,
                wa_transport=transport,
            )
            notif_rows = conn.execute(
                """
                SELECT category, amount_idr, summary
                FROM web_notifications
                WHERE company_id = %s AND entity_id = 'bu_01_fnb'
                """,
                (COMPANY_ID,),
            ).fetchall()

        assert res1["notifications_created"] >= 2
        assert res1["wa_dispatched_count"] == len(sent_payloads)
        assert len(sent_payloads) >= 2

        by_cat_web = {str(r["category"]): r for r in notif_rows}
        by_cat_alert = {str(a["category"]): a for a in res1["alerts"]}

        for cat in ("ap_due", "ar_due", "daily_digest"):
            if cat not in by_cat_web:
                continue
            web_amt_rp = _format_rp(by_cat_web[cat]["amount_idr"])
            wa_msg = by_cat_alert[cat]["wa_message"]
            assert web_amt_rp in by_cat_web[cat]["summary"]
            assert web_amt_rp in wa_msg
            assert "|" not in wa_msg
            assert "\u2014" not in wa_msg and "\u2013" not in wa_msg
            assert "+6281234567890" not in wa_msg

        # Jalankan evaluasi kedua pada tanggal yang sama -> 0 notifikasi baru dan 0 kiriman WA ganda.
        sent_before = len(sent_payloads)
        with transaction(pg_dsn) as conn:
            res2 = evaluate_and_dispatch_alerts(
                conn,
                ROOT,
                db_path,
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                dispatch_date=date(2026, 12, 6),
                send_whatsapp=True,
                dry_run=False,
                wa_transport=transport,
            )
        assert res2["notifications_created"] == 0
        assert res2["wa_dispatched_count"] == 0
        assert len(sent_payloads) == sent_before


def test_serialized_duckdb_sync_with_five_parallel_readers_no_source_conflict(api_env: dict[str, Any]):
    """5 thread pembaca Web/bot paralel + penulisan sinkronisasi serial DuckDB wajib lulus tanpa SourceConflict."""
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    db_path = api_env["db"]
    ensure_fact_ar_invoices_seeded(db_path)

    # RBAC admin endpoints.
    assert analyst.get("/api/v1/admin/sync-status").status_code == 403
    assert analyst.post("/api/v1/admin/sync-now", json={}).status_code == 403

    errors: list[BaseException] = []
    read_counts = [0] * 5
    stop_flag = threading.Event()

    def reader_worker(idx: int) -> None:
        try:
            while not stop_flag.is_set() and read_counts[idx] < 6:
                if idx % 2 == 0:
                    ov = get_monitoring_overview(
                        root=ROOT,
                        db_path=db_path,
                        company_id=COMPANY_ID,
                        entity_id="bu_01_fnb",
                    )
                    assert ov["summary"]["liquid_cash_idr"]
                else:
                    with adjusted_book(db_path, COMPANY_ID, []) as (snap_path, sha, _):
                        assert len(sha) == 64
                        rep = calculate(ROOT, snap_path, COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
                        assert rep["ready"] is True
                read_counts[idx] += 1
        except BaseException as exc:  # noqa: BLE001
            errors.append(exc)

    def writer_worker() -> None:
        try:
            for step in range(4):
                def _touch(conn: Any, _step: int = step) -> int:
                    conn.execute(
                        """
                        UPDATE fact_ar_invoices
                        SET client_group = client_group
                        WHERE company_id = ? AND entity_id = 'bu_01_fnb'
                        """,
                        [COMPANY_ID],
                    )
                    return _step + 1

                assert run_serialized_duckdb_write(db_path, _touch, label=f"test_sync_{step}") == step + 1
                time.sleep(0.01)
            sync_res = trigger_manual_sync(ROOT, db_path, company_id=COMPANY_ID, entity_id="bu_01_fnb", actor="admin")
            assert sync_res["ok"] is True
        except BaseException as exc:  # noqa: BLE001
            errors.append(exc)

    threads = [threading.Thread(target=reader_worker, args=(i,)) for i in range(5)]
    writer = threading.Thread(target=writer_worker)
    for t in threads:
        t.start()
    writer.start()
    writer.join(timeout=30.0)
    stop_flag.set()
    for t in threads:
        t.join(timeout=30.0)

    assert not errors, f"Galat konkurensi DuckDB terdeteksi: {errors}"
    assert all(c >= 1 for c in read_counts)

    st = admin.get("/api/v1/admin/sync-status")
    assert st.status_code == 200, st.text
    assert st.json()["wal_active"] is False

    now = admin.post("/api/v1/admin/sync-now", json={"entity_id": "bu_01_fnb"})
    assert now.status_code == 200, now.text
    assert now.json()["ok"] is True


def test_gowa_and_meta_cloud_transports_and_pii_fail_closed(monkeypatch: pytest.MonkeyPatch):
    """Kontrak pengiriman GoWA dan Meta Cloud API + penolakan PII & tata letak fail-closed."""
    seen: list[tuple[str, dict[str, str], dict[str, Any]]] = []

    def transport_handler(request: httpx.Request) -> httpx.Response:
        seen.append((str(request.url), dict(request.headers), json.loads(request.content.decode("utf-8"))))
        return httpx.Response(200, json={"messages": [{"id": "wamid.test.001"}]})

    with httpx.Client(transport=httpx.MockTransport(transport_handler)) as mock_client:
        # 1. GoWA transport via env VERIFAT_WA_TRANSPORT=gowa
        monkeypatch.setenv("VERIFAT_WA_TRANSPORT", "gowa")
        monkeypatch.setenv("GOWA_BASE_URL", "http://127.0.0.1:3010")
        gowa = get_wa_transport(http_client=mock_client)
        assert isinstance(gowa, GowaTransport)
        res_gowa = gowa.send_text(
            "+6281234567890",
            "Ringkasan Kas Unit Kuliner\nKas likuid: Rp 1.250.000,00",
            buttons=[{"id": "detail", "title": "Lihat Detail"}],
        )
        assert res_gowa["ok"] is True and res_gowa["transport"] == "gowa"
        assert seen[-1][0] == "http://127.0.0.1:3010/send/message"
        assert seen[-1][2]["phone"] == "6281234567890@s.whatsapp.net"

        # 2. Meta Cloud API transport via env VERIFAT_WA_TRANSPORT=meta_cloud
        monkeypatch.setenv("VERIFAT_WA_TRANSPORT", "meta_cloud")
        monkeypatch.setenv("VERIFAT_META_WA_PHONE_NUMBER_ID", "109988776655")
        monkeypatch.setenv("VERIFAT_META_WA_TOKEN", "EAAG-test-token-meta")
        meta = get_wa_transport(http_client=mock_client)
        assert isinstance(meta, MetaCloudApiTransport)
        res_meta = meta.send_text(
            "+6281234567890",
            "Ringkasan Kas Unit Kuliner\nKas likuid: Rp 1.250.000,00",
        )
        assert res_meta["ok"] is True and res_meta["transport"] == "meta_cloud"
        assert seen[-1][0] == "https://graph.facebook.com/v21.0/109988776655/messages"
        assert seen[-1][1]["authorization"] == "Bearer EAAG-test-token-meta"
        assert seen[-1][2]["messaging_product"] == "whatsapp"
        assert seen[-1][2]["type"] == "text"

        # Interactive button mode pada Meta Cloud API
        res_meta_btn = meta.send_text(
            "+6281234567890",
            "Pengingat Piutang Klien\nTotal mendesak: Rp 44.600.000,00",
            buttons=[{"id": "snooze_24h", "title": "Tunda 24 Jam"}],
        )
        assert res_meta_btn["ok"] is True
        assert seen[-1][2]["type"] == "interactive"
        assert seen[-1][2]["interactive"]["type"] == "button"

        # 3. Fail-closed PII dan tata letak dilarang (sebelum panggilan HTTP).
        calls_before = len(seen)
        with pytest.raises(PIILeakError):
            meta.send_text("+6281234567890", "Hubungi direktur di 0812-9999-8888 atau ceo@contoh.id")
        with pytest.raises(ValueError, match="pipa"):
            validate_wa_message("Kas | Rp 1.000,00")
        with pytest.raises(ValueError, match="em-dash"):
            validate_wa_message("Kas \u2014 Rp 1.000,00")
        with pytest.raises(ValueError, match="emoji"):
            validate_wa_message("Kas aman \U0001F600")
        assert len(seen) == calls_before


def test_voice_transcription_queue_three_concurrent_requests_match_text_decimal(
    api_env: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
):
    """3 permintaan catatan suara bersamaan melalui VoiceTranscriptionQueue menghasilkan Decimal identik dengan teks."""
    pg_dsn = api_env["pg_dsn"]
    db_path = api_env["db"]
    anon = api_env["anon"]
    analyst = api_env["analyst_fnb"]

    def fake_whisper(audio_bytes: bytes, language: str) -> str:
        assert language == "id"
        time.sleep(0.05)
        return audio_bytes.decode("utf-8")

    queue = VoiceTranscriptionQueue(max_workers=2, transcriber=fake_whisper)
    try:
        clips = [
            b"Berapa saldo kas unit kuliner hari ini?",
            b"Cek posisi kas restoran sekarang",
            b"Posisi kas fnb saat ini berapa?",
        ]
        futures = [queue.submit_bytes(clip, language="id") for clip in clips]
        transcripts = [f.result(timeout=10.0) for f in futures]
        assert all(t["worker_pool_size"] == 2 for t in transcripts)

        with transaction(pg_dsn) as conn:
            op_fnb = authenticate_user(conn, "analis_fnb", "SandiAnalis2026!")[2]
            text_baseline = handle_incoming_message(
                conn,
                ROOT,
                db_path,
                operator=op_fnb,
                message="Berapa kas bu_01_fnb hari ini?",
                channel="whatsapp",
            )

        def run_voice_turn(transcript: str) -> dict[str, Any]:
            with transaction(pg_dsn) as conn:
                op = authenticate_user(conn, "analis_fnb", "SandiAnalis2026!")[2]
                return handle_incoming_message(
                    conn,
                    ROOT,
                    db_path,
                    operator=op,
                    message=transcript,
                    channel="whatsapp",
                )

        with ThreadPoolExecutor(max_workers=3) as pool:
            voice_results = list(pool.map(run_voice_turn, [t["transcript"] for t in transcripts]))

        for vr in voice_results:
            assert vr["blocked"] is False
            assert vr["audit_status"] == "verified"
            assert vr["canonical_intent"]["intent"] == text_baseline["canonical_intent"]["intent"]
            assert vr["canonical_intent"]["entity_id"] == "bu_01_fnb"
            assert vr["metrics"] == text_baseline["metrics"]
            assert vr["source_sha256"] == text_baseline["source_sha256"]
    finally:
        queue.shutdown(wait=True)

    # Uji juga jalur endpoint POST /api/v1/bot/whatsapp/incoming dengan audio_transcript_stub.
    raw_phone = "+6281355556666"
    assert analyst.put("/api/v1/auth/me/whatsapp-binding", json={"whatsapp_e164": raw_phone}).status_code == 200
    monkeypatch.setenv("VERIFAT_BOT_BRIDGE_TOKEN", "voice-bridge-2026")
    resp = anon.post(
        "/api/v1/bot/whatsapp/incoming",
        headers={"X-Verifat-Bot-Token": "voice-bridge-2026"},
        json={"sender_phone": raw_phone, "audio_transcript_stub": "Cek saldo kas kuliner sekarang"},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["blocked"] is False
    assert body["voice_transcription"]["transcript"] == "Cek saldo kas kuliner sekarang"
    assert body["metrics"] == text_baseline["metrics"]


def test_fair_rw_lock_reentrant_read_no_deadlock_with_waiting_writer(tmp_path: Path):
    """Kunci baca reentrant pada thread yang sama tidak deadlock walau penulis sedang menunggu."""
    from web.backend.services.duckdb_sync_worker import _lock_for, duckdb_read_guard

    db_file = tmp_path / "rwlock_reentrant.duckdb"
    lock = _lock_for(db_file)
    writer_started = threading.Event()
    writer_done = threading.Event()
    reader_finished = threading.Event()

    def _writer() -> None:
        writer_started.set()
        with lock.write():
            writer_done.set()

    with duckdb_read_guard(db_file):
        wt = threading.Thread(target=_writer, daemon=True)
        wt.start()
        writer_started.wait(timeout=2.0)
        deadline = time.monotonic() + 2.0
        while time.monotonic() < deadline:
            with lock._cond:
                if lock._writers_waiting > 0:
                    break
            time.sleep(0.01)
        assert lock._writers_waiting > 0
        # Pengambilan read guard kedua di thread yang sama wajib langsung masuk tanpa menunggu writer.
        with duckdb_read_guard(db_file):
            reader_finished.set()

    assert reader_finished.is_set()
    assert writer_done.wait(timeout=2.0)
    wt.join(timeout=2.0)
