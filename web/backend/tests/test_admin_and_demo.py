"""Pengujian Fase 2: Mode Demo Baca-Saja (HTTP 403 rute tulis) dan Admin Web (operator/RBAC & entitas)."""

from __future__ import annotations

import shutil
from typing import Any

from fastapi.testclient import TestClient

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


def test_admin_users_rbac_and_entity_management(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    analyst: TestClient = api_env["analyst_fnb"]

    # Non-admin ditolak 403
    assert analyst.get("/api/v1/admin/users").status_code == 403

    # Admin melihat daftar operator awal
    list_res = admin.get("/api/v1/admin/users")
    assert list_res.status_code == 200
    assert len(list_res.json()["users"]) >= 4

    # Admin membuat operator baru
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

    # Admin mengubah nama & menonaktifkan operator baru
    upd_res = admin.patch(
        f"/api/v1/admin/users/{new_user['user_id']}",
        json={"full_name": "Manajer Ritel Senior", "is_active": False},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["user"]["full_name"] == "Manajer Ritel Senior"
    assert upd_res.json()["user"]["is_active"] is False

    # Admin membuat entitas baru (dan dibersihkan setelah uji agar repo tetap bersih)
    test_ent_dir = ROOT / "config" / "entities" / "bu_99_uji"
    try:
        ent_res = admin.post(
            "/api/v1/admin/entities",
            json={
                "entity_id": "bu_99_uji",
                "entity_name": "Unit Uji Logistik",
                "sector": "logistik",
                "min_cash_floor_days": 21,
                "is_active": True,
            },
        )
        assert ent_res.status_code == 200, ent_res.text
        assert ent_res.json()["entity"]["entity_id"] == "bu_99_uji"
        assert (test_ent_dir / "unit_driver_profile.json").is_file()

        ent_list = admin.get("/api/v1/admin/entities").json()["entities"]
        assert any(e["entity_id"] == "bu_99_uji" for e in ent_list)
    finally:
        if test_ent_dir.exists():
            shutil.rmtree(test_ent_dir)
