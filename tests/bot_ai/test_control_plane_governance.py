"""Uji tata kelola kendali terpandu agent-orchestra melalui kanal WhatsApp (/api/v1/bot/whatsapp/incoming)."""

from __future__ import annotations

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


def _build_local_env(tmp_path: Path, monkeypatch: Any) -> dict[str, Any]:
    dsn = (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip()
    if not dsn:
        pytest.skip("VERIFAT_PG_TEST_DSN/VERIFAT_PG_DSN belum diatur.")
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                admin_audit_logs,
                llm_provider_profiles,
                company_profiles,
                alert_dispatch_logs,
                llm_provider_configs,
                wa_conversation_state,
                web_notifications,
                alert_rule_configs,
                user_wa_bindings,
                close_checklist_items,
                actuals_import_batches,
                actuals_data_sources,
                erp_oauth_tokens,
                erp_oauth_states,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )
        create_user(
            conn,
            username="admin_uji_cp",
            full_name="Admin Kendali Uji",
            company_id=COMPANY_ID,
            password="SandiAdminCp2026!",
            entities=list(UNIT_IDS),
            permissions=["read", "edit", "approve", "run", "publish"],
            allow_group=True,
        )
        create_user(
            conn,
            username="analis_fnb_cp",
            full_name="Analis Kuliner Kendali",
            company_id=COMPANY_ID,
            password="SandiAnalisCp2026!",
            entities=["bu_01_fnb"],
            permissions=["read", "edit", "run"],
            allow_group=False,
        )
        create_user(
            conn,
            username="pembaca_fnb_cp",
            full_name="Pembaca Unit Kuliner",
            company_id=COMPANY_ID,
            password="SandiPembacaCp2026!",
            entities=["bu_01_fnb"],
            permissions=["read"],
            allow_group=False,
        )
        for uname, phone, perms, is_group, eids in (
            ("admin_uji_cp", "+6281200011221", frozenset({"read", "edit", "approve", "run", "publish"}), True, list(UNIT_IDS)),
            ("analis_fnb_cp", "+6281200011223", frozenset({"read", "edit", "run"}), False, ["bu_01_fnb"]),
            ("pembaca_fnb_cp", "+6281200011224", frozenset({"read"}), False, ["bu_01_fnb"]),
        ):
            u_row = conn.execute(
                "SELECT id, username, full_name, company_id FROM app_users WHERE username = %s",
                (uname,),
            ).fetchone()
            scopes = tuple(
                OperatorScope(
                    company_id=COMPANY_ID,
                    entity_id=eid,
                    is_group_scope=False,
                    permissions=perms,
                )
                for eid in eids
            )
            if is_group:
                scopes = (
                    *scopes,
                    OperatorScope(
                        company_id=COMPANY_ID,
                        entity_id=COMPANY_ID,
                        is_group_scope=True,
                        permissions=perms,
                    ),
                )
            op = Operator(
                user_id=str(u_row["id"]),
                username=str(u_row["username"]),
                full_name=str(u_row["full_name"]),
                company_id=str(u_row["company_id"]),
                scopes=scopes,
            )
            bind_user_whatsapp(conn, ROOT, op, phone)

    cache_db = ROOT / ".pytest_cache" / "verifat_seed_2026-12-18" / "verifat_history.duckdb"
    db_path = tmp_path / "verifat_cp.duckdb"
    if cache_db.is_file():
        copyfile(cache_db, db_path)
    else:
        seed_verifat_2026(root=ROOT, db_path=db_path, export_companion_artifacts=False)

    app = create_app(root=ROOT, db_path=db_path, pg_dsn=dsn)
    return {"app": app}


def test_control_plane_whatsapp_only_rbac_and_web_command_removed(tmp_path: Path, monkeypatch: Any) -> None:
    env = _build_local_env(tmp_path, monkeypatch)
    with TestClient(env["app"]) as client:
        def _hdr(username: str, password: str) -> dict[str, str]:
            r = client.post("/api/v1/auth/login", json={"username": username, "password": password})
            assert r.status_code == 200, r.text
            return {"Authorization": f"Bearer {r.json()['access_token']}"}

        admin_hdr = _hdr("admin_uji_cp", "SandiAdminCp2026!")
        analis_hdr = _hdr("analis_fnb_cp", "SandiAnalisCp2026!")
        viewer_hdr = _hdr("pembaca_fnb_cp", "SandiPembacaCp2026!")

        admin_phone = "+6281200011221"
        analis_phone = "+6281200011223"
        viewer_phone = "+6281200011224"

        # 0. Endpoint perintah bot Web (/api/v1/bot/command) sudah dihapus dari router FastAPI.
        mounted_paths = {getattr(r, "path", "") for r in env["app"].routes}
        assert "/api/v1/bot/command" not in mounted_paths
        removed_res = client.post(
            "/api/v1/bot/command",
            json={"message": "status sumber data", "entity_id": "bu_01_fnb"},
            headers=admin_hdr,
        )
        assert removed_res.status_code in (404, 405)

        # 1. Pembaca boleh memeriksa status sumber data dan progres tutup buku lewat WhatsApp.
        st_res = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": viewer_phone, "message": "status sumber data", "entity_id": "bu_01_fnb"},
            headers=viewer_hdr,
        )
        assert st_res.status_code == 200, st_res.text
        st_body = st_res.json()
        assert st_body["canonical_intent"]["intent"] == "source_status"
        assert "Status Sumber Data" in st_body["reply_text"]
        assert "|" not in st_body["reply_text"]
        assert "\u2014" not in st_body["reply_text"]

        cl_res = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": viewer_phone, "message": "progres tutup buku 2026-09", "entity_id": "bu_01_fnb", "period_id": "2026-09"},
            headers=viewer_hdr,
        )
        assert cl_res.status_code == 200
        assert cl_res.json()["canonical_intent"]["intent"] == "close_status"
        assert "Tahap selesai:" in cl_res.json()["reply_text"]

        # 2. Pembaca (tanpa izin edit) ditolak saat memicu sinkronisasi data via WhatsApp.
        deny_sync = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": viewer_phone, "message": "tarik data sekarang", "entity_id": "bu_01_fnb"},
            headers=viewer_hdr,
        )
        assert deny_sync.status_code == 200
        assert "Akses ditolak" in deny_sync.json()["reply_text"]
        assert deny_sync.json()["metrics"]["allowed"] is False

        # 3. Analis berizin edit boleh memicu sinkronisasi (memberi tahu jujur jika mode manual).
        ok_sync = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": analis_phone, "message": "sinkronisasi data", "entity_id": "bu_01_fnb"},
            headers=analis_hdr,
        )
        assert ok_sync.status_code == 200
        assert ok_sync.json()["canonical_intent"]["intent"] == "trigger_sync"

        # 4. Mutasi permanen wajib diblokir deterministik via WhatsApp.
        for msg in ("terbitkan laporan resmi sekarang", "hapus operator analis_fnb", "commit neraca saldo"):
            g_res = client.post(
                "/api/v1/bot/whatsapp/incoming",
                json={"sender_phone": admin_phone, "message": msg, "entity_id": "bu_01_fnb"},
                headers=admin_hdr,
            )
            assert g_res.status_code == 200, g_res.text
            assert g_res.json()["canonical_intent"]["intent"] == "guarded_mutation_notice"
            assert "Konfirmasi Web Diperlukan" in g_res.json()["reply_text"]

        # 5. Pembacaan JSON bersarang active_source untuk ERP OAuth (mode sandbox) & pemicu sinkronisasi via WA.
        mode_res = client.put(
            f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb/mode",
            json={"source_type": "accurate_online"},
            headers=admin_hdr,
        )
        assert mode_res.status_code == 200, mode_res.text
        sbx_start = client.post(
            f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb/oauth/accurate_online/start",
            json={"mode": "sandbox"},
            headers=admin_hdr,
        )
        assert sbx_start.status_code == 200, sbx_start.text
        sbx_done = client.post(
            f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb/oauth/accurate_online/complete",
            json={"state": sbx_start.json()["state"], "code": "sandbox-code"},
            headers=admin_hdr,
        )
        assert sbx_done.status_code == 200, sbx_done.text

        erp_st = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": analis_phone, "message": "status sumber data", "entity_id": "bu_01_fnb"},
            headers=analis_hdr,
        )
        assert erp_st.status_code == 200, erp_st.text
        erp_st_body = erp_st.json()
        assert erp_st_body["metrics"]["active_source_type"] == "accurate_online"
        assert erp_st_body["metrics"]["connection_status"] == "pending_oauth"
        assert "Accurate Online (OAuth 2.0)" in erp_st_body["reply_text"]
        assert "unknown" not in erp_st_body["reply_text"].lower()

        erp_sync = client.post(
            "/api/v1/bot/whatsapp/incoming",
            json={"sender_phone": analis_phone, "message": "sinkronisasi data 2026-09", "entity_id": "bu_01_fnb", "period_id": "2026-09"},
            headers=analis_hdr,
        )
        assert erp_sync.status_code == 200, erp_sync.text
        erp_sync_body = erp_sync.json()
        assert erp_sync_body["metrics"]["source_type"] == "accurate_online"
        assert erp_sync_body["metrics"]["status"] == "preview_created"
        assert "mode unggah manual" not in erp_sync_body["reply_text"].lower()
        assert "pratinjau" in erp_sync_body["reply_text"].lower()
