"""Uji regresi penanganan voice note WhatsApp pada webhook GoWA."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
from pathlib import Path
from shutil import copyfile
from typing import Any

import pytest
from fastapi.testclient import TestClient

from web.backend.app import create_app
from web.backend.db import apply_migrations, transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.bot_ai.orchestra import bind_user_whatsapp
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS, seed_verifat_2026

ROOT = Path(__file__).resolve().parents[2]
WEBHOOK_SECRET = "TestGowaVoiceSecret2026!"
BOUND_PHONE = "+6281299900011"
UNBOUND_PHONE = "+6281299900099"


def _sign_body(raw: bytes) -> str:
    return "sha256=" + hmac.new(WEBHOOK_SECRET.encode("utf-8"), raw, hashlib.sha256).hexdigest()


def _build_env(tmp_path: Path, monkeypatch: Any) -> dict[str, Any]:
    dsn = (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip()
    if not dsn:
        pytest.skip("VERIFAT_PG_TEST_DSN/VERIFAT_PG_DSN belum diatur.")
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    monkeypatch.setenv("GOWA_WEBHOOK_SECRET", WEBHOOK_SECRET)
    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                wa_webhook_dedup_events,
                admin_audit_logs,
                llm_provider_profiles,
                company_profiles,
                alert_dispatch_logs,
                llm_provider_configs,
                wa_conversation_state,
                web_notifications,
                alert_rule_configs,
                user_wa_bindings,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )
        create_user(
            conn,
            username="owner_voice_test",
            full_name="Pemilik Uji Suara",
            company_id=COMPANY_ID,
            password="SandiVoice2026!",
            entities=list(UNIT_IDS),
            permissions=["read", "edit", "approve", "run", "publish"],
            allow_group=True,
        )
        row = conn.execute(
            "SELECT id, username, full_name, company_id FROM app_users WHERE username = 'owner_voice_test'"
        ).fetchone()
        scopes = tuple(
            OperatorScope(company_id=COMPANY_ID, entity_id=eid, is_group_scope=False, permissions=frozenset({"read", "edit", "run"}))
            for eid in UNIT_IDS
        ) + (
            OperatorScope(company_id=COMPANY_ID, entity_id=COMPANY_ID, is_group_scope=True, permissions=frozenset({"read", "edit", "run"})),
        )
        op = Operator(
            user_id=str(row["id"]),
            username=str(row["username"]),
            full_name=str(row["full_name"]),
            company_id=str(row["company_id"]),
            scopes=scopes,
        )
        bind_user_whatsapp(conn, ROOT, op, BOUND_PHONE)

    cache_db = ROOT / ".pytest_cache" / "verifat_seed_2026-12-18" / "verifat_history.duckdb"
    db_path = tmp_path / "verifat_voice.duckdb"
    if cache_db.is_file():
        copyfile(cache_db, db_path)
    else:
        seed_verifat_2026(root=ROOT, db_path=db_path, export_companion_artifacts=False)
    return {"app": create_app(root=ROOT, db_path=db_path, pg_dsn=dsn)}


def test_gowa_voice_webhook_success_failure_and_unbound(tmp_path: Path, monkeypatch: Any) -> None:
    env = _build_env(tmp_path, monkeypatch)
    sent_messages: list[tuple[str, str]] = []
    download_calls: list[tuple[str, str]] = []

    def _fake_download(self: Any, message_id: str, *, phone: str, max_bytes: int = 2_097_152) -> bytes:
        download_calls.append((message_id, phone))
        if message_id == "MSG-FAIL-DL":
            raise ValueError("Catatan suara belum dapat diunduh dari gateway WhatsApp. Silakan kirim ulang.")
        return b"OggS-simulated-audio"

    def _fake_send(self: Any, recipient_phone: str, message: str, *, dry_run: bool = False, buttons: Any = None) -> dict[str, Any]:
        sent_messages.append((recipient_phone, message))
        return {"status_code": 200, "sent": True}

    def _fake_resolve(*, audio_bytes: bytes | None = None, **kwargs: Any) -> tuple[str, dict[str, Any]]:
        if getattr(_fake_resolve, "mode", "ok") == "unclear":
            raise ValueError("Suara belum terdengar jelas. Mohon ulangi lebih dekat ke mikrofon atau kirim pesan teks.")
        return "cek kas hari ini", {"transcript": "cek kas hari ini", "duration_ms": 12, "language": "id", "worker_pool_size": 2}

    monkeypatch.setattr("web.backend.services.wa_transport.GowaTransport.download_audio", _fake_download)
    monkeypatch.setattr("web.backend.services.wa_transport.GowaTransport.send_text", _fake_send)
    monkeypatch.setattr("web.backend.api.routes_bot.resolve_voice_transcript", _fake_resolve)

    with TestClient(env["app"]) as client:
        # 1. Voice note berhasil diunduh, ditranskrip, dan dibalas dengan baris konfirmasi.
        ev_ok = {
            "event": "message",
            "device_id": "verifat-bot",
            "payload": {
                "id": "MSG-VOICE-OK",
                "from": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "chat_id": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "body": "",
                "audio": {"mime_type": "audio/ogg"},
                "is_from_me": False,
            },
        }
        raw_ok = json.dumps(ev_ok).encode("utf-8")
        r_ok = client.post(
            "/api/v1/bot/whatsapp/gowa-webhook",
            content=raw_ok,
            headers={"Content-Type": "application/json", "X-Hub-Signature-256": _sign_body(raw_ok)},
        )
        assert r_ok.status_code == 200, r_ok.text
        assert r_ok.json()["replied"] is True
        assert r_ok.json()["voice_transcribed"] is True
        assert len(download_calls) == 1
        assert len(sent_messages) == 1
        reply_ok = sent_messages[0][1]
        assert reply_ok.startswith("Pertanyaan terbaca: cek kas hari ini")
        assert "|" not in reply_ok
        assert "\u2014" not in reply_ok

        # 2. Gagal transkripsi -> tetap kirim balasan ramah ke pengguna.
        _fake_resolve.mode = "unclear"
        ev_unclear = {
            "event": "message",
            "payload": {
                "id": "MSG-VOICE-UNCLEAR",
                "from": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "chat_id": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "body": "",
                "media_info": {"mime_type": "audio/ogg; codecs=opus"},
                "is_from_me": False,
            },
        }
        raw_unclear = json.dumps(ev_unclear).encode("utf-8")
        r_unclear = client.post(
            "/api/v1/bot/whatsapp/gowa-webhook",
            content=raw_unclear,
            headers={"Content-Type": "application/json", "X-Hub-Signature-256": _sign_body(raw_unclear)},
        )
        assert r_unclear.status_code == 200
        assert r_unclear.json()["replied"] is True
        assert r_unclear.json()["voice_error"] is True
        assert "belum terdengar jelas" in sent_messages[-1][1].lower()
        assert "\u2014" not in sent_messages[-1][1]

        # 3. Gagal unduh media -> tetap kirim balasan ramah ke pengguna.
        _fake_resolve.mode = "ok"
        ev_dl_fail = {
            "event": "message",
            "payload": {
                "id": "MSG-FAIL-DL",
                "from": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "chat_id": f"{BOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "body": "",
                "audio": {"mime_type": "audio/ogg"},
                "is_from_me": False,
            },
        }
        raw_dl_fail = json.dumps(ev_dl_fail).encode("utf-8")
        r_dl_fail = client.post(
            "/api/v1/bot/whatsapp/gowa-webhook",
            content=raw_dl_fail,
            headers={"Content-Type": "application/json", "X-Hub-Signature-256": _sign_body(raw_dl_fail)},
        )
        assert r_dl_fail.status_code == 200
        assert r_dl_fail.json()["voice_error"] is True
        assert "belum dapat diunduh" in sent_messages[-1][1].lower()

        # 4. Nomor belum tertaut -> diabaikan tanpa memicu unduh audio.
        dl_before = len(download_calls)
        ev_unbound = {
            "event": "message",
            "payload": {
                "id": "MSG-VOICE-UNBOUND",
                "from": f"{UNBOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "chat_id": f"{UNBOUND_PHONE.lstrip('+')}@s.whatsapp.net",
                "body": "",
                "audio": {"mime_type": "audio/ogg"},
                "is_from_me": False,
            },
        }
        raw_unbound = json.dumps(ev_unbound).encode("utf-8")
        r_unbound = client.post(
            "/api/v1/bot/whatsapp/gowa-webhook",
            content=raw_unbound,
            headers={"Content-Type": "application/json", "X-Hub-Signature-256": _sign_body(raw_unbound)},
        )
        assert r_unbound.status_code == 200
        assert r_unbound.json()["ignored"] is True
        assert r_unbound.json()["reason"] == "unbound_sender"
        assert len(download_calls) == dl_before
