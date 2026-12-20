"""Pengujian Fase 2 & Admin CRUD: Mode Demo Baca-Saja, Operator/RBAC, Entitas, LLM Multi-Profil, Pengingat, WA Test, dan Audit."""

from __future__ import annotations

import shutil
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from web.backend.db import transaction as pg_transaction
from web.backend.services.bot_ai.llm_provider import generate_audited_text
from web.backend.tests.conftest import COMPANY_ID, ROOT


def test_demo_mode_read_only_guard_blocks_all_writes(api_env: dict[str, Any], monkeypatch: Any) -> None:
    anon: TestClient = api_env["anon"]

    # 1. Default VERIFAT_DEMO_MODE tidak aktif -> demo_enabled False dan login demo 403
    monkeypatch.delenv("VERIFAT_DEMO_MODE", raising=False)
    st_off = anon.get("/api/v1/auth/demo-status")
    assert st_off.status_code == 200
    assert st_off.json()["demo_enabled"] is False
    denied = anon.post("/api/v1/auth/demo-login", json={"role": "cfo"})
    assert denied.status_code == 403

    # 2. Aktifkan VERIFAT_DEMO_MODE=true -> login CFO demo berhasil dengan is_demo=True & is_admin=False
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    st_on = anon.get("/api/v1/auth/demo-status")
    assert st_on.status_code == 200
    assert st_on.json()["demo_enabled"] is True
    assert len(st_on.json()["roles"]) == 2

    login_cfo = anon.post("/api/v1/auth/demo-login", json={"role": "cfo"})
    assert login_cfo.status_code == 200, login_cfo.text
    cfo_data = login_cfo.json()
    assert cfo_data["session"]["is_demo"] is True
    assert cfo_data["session"]["is_admin"] is False
    cfo_headers = {"Authorization": f"Bearer {cfo_data['access_token']}"}

    # 3. Operasi baca (GET) berjalan normal
    mon_ok = anon.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/overview", headers=cfo_headers)
    assert mon_ok.status_code == 200

    # 4. Seluruh operasi tulis (PUT/POST/PATCH/DELETE) ditolak 403 oleh guard demo
    ws = anon.get(f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09", headers=cfo_headers).json()
    put_blocked = anon.put(
        f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09/draft",
        json={"expected_revision": ws["revision"], "draft": ws["draft"]},
        headers=cfo_headers,
    )
    assert put_blocked.status_code == 403
    assert "izin baca" in put_blocked.json()["detail"].lower()

    admin_blocked = anon.get("/api/v1/admin/users", headers=cfo_headers)
    assert admin_blocked.status_code == 403

    # 5. Logout tetap diperbolehkan untuk sesi demo
    logout_ok = anon.post("/api/v1/auth/logout", headers=cfo_headers)
    assert logout_ok.status_code == 200
    assert logout_ok.json()["revoked"] is True


def test_admin_users_rbac_and_entity_management(api_env: dict[str, Any], monkeypatch: Any) -> None:
    admin: TestClient = api_env["admin"]
    analyst: TestClient = api_env["analyst_fnb"]
    anon: TestClient = api_env["anon"]

    # Non-admin ditolak 403
    assert analyst.get("/api/v1/admin/users").status_code == 403
    assert analyst.get("/api/v1/admin/audit-logs").status_code == 403

    # Pastikan akun demo tersedia lewat login demo
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    assert anon.post("/api/v1/auth/demo-login", json={"role": "cfo"}).status_code == 200

    # Admin melihat daftar operator awal
    list_res = admin.get("/api/v1/admin/users")
    assert list_res.status_code == 200
    initial_users = list_res.json()["users"]
    assert len(initial_users) >= 4
    admin_row = next(u for u in initial_users if u["username"] == "admin_keuangan")
    demo_row = next(u for u in initial_users if u["is_demo"])

    # Guard akun demo: mutasi akun demo wajib HTTP 400
    assert admin.patch(f"/api/v1/admin/users/{demo_row['user_id']}", json={"full_name": "Demo Baru"}).status_code == 400
    assert admin.delete(f"/api/v1/admin/users/{demo_row['user_id']}").status_code == 400

    # Guard anti-self-lockout dan last-admin: HTTP 409
    assert admin.patch(f"/api/v1/admin/users/{admin_row['user_id']}", json={"is_active": False}).status_code == 409
    assert admin.delete(f"/api/v1/admin/users/{admin_row['user_id']}").status_code == 409

    # Admin membuat operator baru & cek filter pencarian
    create_res = admin.post(
        "/api/v1/admin/users",
        json={
            "username": "manajer_ritel",
            "full_name": "Manajer Keuangan Ritel",
            "password": "SandiRitel2026!",
            "scopes": [
                {"entity_id": "bu_02_retail", "is_group_scope": False, "permissions": ["read", "edit", "approve"]}
            ],
        },
    )
    assert create_res.status_code == 200, create_res.text
    new_user = create_res.json()["user"]
    assert new_user["username"] == "manajer_ritel"
    assert new_user["is_active"] is True
    assert new_user["has_audit_history"] is False

    # Duplikat username -> 409
    dup_res = admin.post(
        "/api/v1/admin/users",
        json={
            "username": "manajer_ritel",
            "full_name": "Duplikat Ritel",
            "password": "SandiRitel2026!",
            "scopes": [
                {"entity_id": "bu_02_retail", "is_group_scope": False, "permissions": ["read"]}
            ],
        },
    )
    assert dup_res.status_code == 409

    # Filter q, status, entity_id
    filtered = admin.get("/api/v1/admin/users?q=manajer_ritel&status=active&entity_id=bu_02_retail").json()["users"]
    assert [u["username"] for u in filtered] == ["manajer_ritel"]

    # Admin mengubah nama & menonaktifkan operator baru
    upd_res = admin.patch(
        f"/api/v1/admin/users/{new_user['user_id']}",
        json={"full_name": "Manajer Ritel Senior", "is_active": False},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["user"]["full_name"] == "Manajer Ritel Senior"
    assert upd_res.json()["user"]["is_active"] is False
    assert upd_res.json()["user"]["archived_at"] is not None

    # Hapus operator tanpa riwayat audit berhasil
    del_res = admin.delete(f"/api/v1/admin/users/{new_user['user_id']}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True

    # Operator dengan riwayat audit (admin_keuangan) tidak dapat dihapus -> 409
    assert admin.delete(f"/api/v1/admin/users/{admin_row['user_id']}").status_code == 409

    # Sektor tidak sah ditolak ketat HTTP 422
    bad_sector = admin.post(
        "/api/v1/admin/entities",
        json={
            "entity_id": "bu_98_bad",
            "entity_name": "Unit Uji Sektor Salah",
            "sector": "logistik",
            "min_cash_floor_days": 21,
            "is_active": True,
        },
    )
    assert bad_sector.status_code == 422

    # Admin membuat entitas baru dengan 10 sektor baku, duplikat 409, ubah, arsip, aktifkan, lalu hapus bersih
    test_ent_dir = ROOT / "config" / "entities" / "bu_99_uji"
    try:
        ent_res = admin.post(
            "/api/v1/admin/entities",
            json={
                "entity_id": "bu_99_uji",
                "entity_name": "Unit Uji Logistik",
                "sector": "logistics_distribution",
                "min_cash_floor_days": 21,
                "is_active": True,
            },
        )
        assert ent_res.status_code == 200, ent_res.text
        assert ent_res.json()["entity"]["entity_id"] == "bu_99_uji"
        assert (test_ent_dir / "unit_driver_profile.json").is_file()

        dup_ent = admin.post(
            "/api/v1/admin/entities",
            json={
                "entity_id": "bu_99_uji",
                "entity_name": "Duplikat Logistik",
                "sector": "logistics_distribution",
                "min_cash_floor_days": 21,
                "is_active": True,
            },
        )
        assert dup_ent.status_code == 409

        # Uji PATCH entitas (ubah nama & arsipkan lalu aktifkan)
        upd_ent = admin.patch(
            "/api/v1/admin/entities/bu_99_uji",
            json={"entity_name": "Unit Uji Logistik Barat", "is_active": False},
        )
        assert upd_ent.status_code == 200
        assert upd_ent.json()["entity"]["entity_name"] == "Unit Uji Logistik Barat"
        assert upd_ent.json()["entity"]["is_active"] is False
        assert upd_ent.json()["entity"]["archived_at"] is not None

        # Filter entitas archived
        arch_list = admin.get("/api/v1/admin/entities?status=archived&level=unit&q=bu_99_uji").json()["entities"]
        assert [e["entity_id"] for e in arch_list] == ["bu_99_uji"]

        # Hapus unit tanpa data keuangan berhasil
        del_ent = admin.delete("/api/v1/admin/entities/bu_99_uji")
        assert del_ent.status_code == 200
        assert del_ent.json()["deleted"] is True
        assert not test_ent_dir.exists()

        # Entitas berisi data keuangan (bu_01_fnb) tidak dapat dihapus -> 409
        blocked_del = admin.delete("/api/v1/admin/entities/bu_01_fnb")
        assert blocked_del.status_code == 409
    finally:
        if test_ent_dir.exists():
            shutil.rmtree(test_ent_dir)


def test_admin_entity_concurrent_serialized_writes(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    ids = ["bu_91_ser", "bu_92_ser"]
    dirs = [ROOT / "config" / "entities" / eid for eid in ids]
    try:
        def _create(eid: str) -> int:
            r = admin.post(
                "/api/v1/admin/entities",
                json={
                    "entity_id": eid,
                    "entity_name": f"Unit Serial {eid}",
                    "sector": "services_b2b",
                    "min_cash_floor_days": 14,
                    "is_active": True,
                },
            )
            return r.status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(pool.map(_create, ids))
        assert codes == [200, 200]
        for eid in ids:
            assert admin.delete(f"/api/v1/admin/entities/{eid}").status_code == 200
    finally:
        for d in dirs:
            if d.exists():
                shutil.rmtree(d)


def test_admin_llm_profiles_chain_fallback_and_legacy_sync(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    pg_dsn: str = api_env["pg_dsn"]

    initial = admin.get("/api/v1/admin/llm-profiles")
    assert initial.status_code == 200
    data = initial.json()
    assert len(data["profiles"]) >= 1
    det = next(p for p in data["profiles"] if p["is_system_default"])
    assert admin.delete(f"/api/v1/admin/llm-profiles/{det['profile_id']}").status_code == 409

    # Tambah profil utama Gemini & cadangan Ollama
    p_gem = admin.post(
        "/api/v1/admin/llm-profiles",
        json={
            "profile_name": "Gemini Produksi",
            "provider": "gemini",
            "model_name": "gemini-2.5-flash-lite",
            "api_key": "AIzaSySecretKeyTest1234567890",
            "role": "primary",
            "max_daily_calls": 100,
        },
    )
    assert p_gem.status_code == 200, p_gem.text
    gem = p_gem.json()["profile"]
    assert gem["role"] == "primary"
    assert "AIzaSySecretKeyTest1234567890" not in str(gem)
    assert gem["api_key_masked"].startswith("AIza")

    # Legacy /llm-config tersinkron ke profil utama
    legacy = admin.get("/api/v1/admin/llm-config").json()
    assert legacy["provider"] == "gemini"
    assert legacy["model_name"] == "gemini-2.5-flash-lite"

    p_oll = admin.post(
        "/api/v1/admin/llm-profiles",
        json={
            "profile_name": "Ollama Cadangan",
            "provider": "ollama",
            "model_name": "qwen2.5:7b",
            "base_url": "http://127.0.0.1:11434",
            "role": "fallback",
            "max_daily_calls": 50,
        },
    )
    assert p_oll.status_code == 200, p_oll.text
    oll = p_oll.json()["profile"]

    # Tidak boleh hapus profil utama -> 409
    assert admin.delete(f"/api/v1/admin/llm-profiles/{gem['profile_id']}").status_code == 409

    # Uji fallback chain runtime: primary gagal 500 -> fallback Ollama berhasil
    def _mock_handler(request: httpx.Request) -> httpx.Response:
        if "generativelanguage.googleapis.com" in str(request.url):
            return httpx.Response(500, json={"error": "upstream down"})
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Saldo kas sebesar Rp 100.000.000 dalam kondisi aman."}}]},
        )

    mock_client = httpx.Client(transport=httpx.MockTransport(_mock_handler))
    with pg_transaction(pg_dsn) as conn:
        gen = generate_audited_text(
            conn,
            COMPANY_ID,
            prompt="Ringkas kas Rp 100.000.000",
            deterministic_fallback="Fallback deterministik Rp 100.000.000.",
            allowed_numbers=["100000000"],
            http_client=mock_client,
        )
    assert gen["mode"] == "ollama"
    assert gen["fallback_used"] is True
    assert gen["reason"] == "fallback_provider"

    # Tukar peran Ollama menjadi utama secara atomik
    swapped = admin.patch(f"/api/v1/admin/llm-profiles/{oll['profile_id']}", json={"role": "primary"})
    assert swapped.status_code == 200
    assert swapped.json()["profile"]["role"] == "primary"
    assert admin.get("/api/v1/admin/llm-config").json()["provider"] == "ollama"

    # Reset ke deterministik lalu hapus kedua profil non-default
    reset = admin.post("/api/v1/admin/llm-profiles/reset-deterministic")
    assert reset.status_code == 200
    assert admin.get("/api/v1/admin/llm-config").json()["provider"] == "deterministic"
    assert admin.delete(f"/api/v1/admin/llm-profiles/{gem['profile_id']}").status_code == 200
    assert admin.delete(f"/api/v1/admin/llm-profiles/{oll['profile_id']}").status_code == 200


def test_admin_alert_clone_reset_wa_test_and_audit_immutability(api_env: dict[str, Any], monkeypatch: Any) -> None:
    admin: TestClient = api_env["admin"]
    analyst: TestClient = api_env["analyst_fnb"]
    pg_dsn: str = api_env["pg_dsn"]

    # Awalnya bawaan sistem
    before = admin.get(f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb").json()
    assert before["is_customized"] is False

    # Simpan aturan kustom pada bu_01_fnb
    rules = [
        {
            "rule_key": r["rule_key"],
            "enabled": r["enabled"],
            "schedule_wib": r["schedule_wib"],
            "threshold_days": 10 if i == 0 else r["threshold_days"],
            "threshold_pct": r["threshold_pct"],
            "channels": r["channels"],
        }
        for i, r in enumerate(before["rules"])
    ]
    saved = admin.put(f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb", json={"rules": rules})
    assert saved.status_code == 200
    assert saved.json()["is_customized"] is True

    # Analis tanpa izin approve/publish ditolak 403 saat salin/reset
    assert analyst.post(
        f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb/clone",
        json={"target_entity_ids": ["bu_02_retail"]},
    ).status_code == 403
    assert analyst.delete(f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb").status_code == 403

    # Admin menyalin ke bu_02_retail lalu reset bu_01_fnb ke bawaan
    cloned = admin.post(
        f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb/clone",
        json={"target_entity_ids": ["bu_02_retail"]},
    )
    assert cloned.status_code == 200
    assert cloned.json()["cloned_to"] == ["bu_02_retail"]

    rtl_after = admin.get(f"/api/v1/alerts/rules/{COMPANY_ID}/bu_02_retail").json()
    assert rtl_after["is_customized"] is True
    assert rtl_after["rules"][0]["threshold_days"] == 10

    reset = admin.delete(f"/api/v1/alerts/rules/{COMPANY_ID}/bu_01_fnb")
    assert reset.status_code == 200
    assert reset.json()["is_customized"] is False

    # Uji kirim pesan WA test
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    assert api_env["anon"].post("/api/v1/auth/demo-login", json={"role": "cfo"}).status_code == 200
    users = admin.get("/api/v1/admin/users").json()["users"]
    analis = next(u for u in users if u["username"] == "analis_fnb")
    demo = next(u for u in users if u["is_demo"])
    assert admin.post(f"/api/v1/admin/users/{demo['user_id']}/whatsapp-test").status_code == 400
    assert admin.post(f"/api/v1/admin/users/{analis['user_id']}/whatsapp-test").status_code == 422

    raw_phone = "+6281234567890"
    assert admin.put(
        f"/api/v1/admin/users/{analis['user_id']}/whatsapp-binding",
        json={"whatsapp_e164": raw_phone},
    ).status_code == 200

    class _FakeTransport:
        transport_name = "gowa"

        def send_text(self, recipient: str, msg: str, *, dry_run: bool = False) -> dict[str, Any]:
            assert recipient == raw_phone
            assert "Uji Koneksi veriFAT Bot" in msg
            return {"ok": True}

    monkeypatch.setattr("web.backend.api.routes_admin.get_wa_transport", lambda: _FakeTransport())
    wa_test = admin.post(f"/api/v1/admin/users/{analis['user_id']}/whatsapp-test", json={"note": "Cek jalur"})
    assert wa_test.status_code == 200, wa_test.text
    assert wa_test.json()["ok"] is True
    assert raw_phone not in wa_test.text

    # Verifikasi log audit bebas nomor telepon mentah & rahasia
    logs = admin.get("/api/v1/admin/audit-logs?limit=50").json()["logs"]
    assert len(logs) >= 3
    joined = str(logs)
    assert raw_phone not in joined
    assert "AIzaSySecretKeyTest1234567890" not in joined

    # Verifikasi trigger PostgreSQL mencegah UPDATE/DELETE pada admin_audit_logs
    sample_id = logs[0]["id"]
    with pytest.raises(psycopg.errors.RaiseException), pg_transaction(pg_dsn) as conn:
        conn.execute("UPDATE admin_audit_logs SET summary = 'diubah' WHERE id = %s", (sample_id,))
    with pytest.raises(psycopg.errors.RaiseException), pg_transaction(pg_dsn) as conn:
        conn.execute("DELETE FROM admin_audit_logs WHERE id = %s", (sample_id,))
