"""Pengujian autentikasi sesi PostgreSQL, RBAC lintas unit/peran, header keamanan, dan OpenAPI."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from web.backend.tools.seed_2026_jan_sep import COMPANY_ID

ROOT = Path(__file__).resolve().parents[3]
OPENAPI_PATH = ROOT / "web" / "contracts" / "openapi.yaml"


def test_openapi_contract_matches_mounted_v1_routes(api_env: dict[str, Any]):
    spec = yaml.safe_load(OPENAPI_PATH.read_text(encoding="utf-8"))
    assert spec["openapi"] == "3.1.0"
    assert spec["servers"][0]["url"] == "/api/v1"

    app = api_env["app"]
    mounted: set[tuple[str, str]] = set()
    for path, ops in app.openapi()["paths"].items():
        if path.startswith("/api/v1/"):
            rel = path.removeprefix("/api/v1")
            for method in ops:
                if method.upper() in {"GET", "POST", "PUT", "DELETE", "PATCH"}:
                    mounted.add((method.upper(), rel))

    contracted: set[tuple[str, str]] = set()
    for path, ops in spec["paths"].items():
        for method in ops:
            if method.upper() in {"GET", "POST", "PUT", "DELETE", "PATCH"}:
                contracted.add((method.upper(), path))

    assert contracted == mounted


def test_login_session_logout_and_security_headers(api_env: dict[str, Any]):
    anon = api_env["anon"]

    bad_login = anon.post("/api/v1/auth/login", json={"username": "admin_keuangan", "password": "SalahPassword!"})
    assert bad_login.status_code == 401

    no_auth = anon.get("/api/v1/session")
    assert no_auth.status_code == 401
    assert no_auth.headers["cache-control"] == "no-store"
    assert no_auth.headers["x-content-type-options"] == "nosniff"
    assert no_auth.headers["referrer-policy"] == "no-referrer"
    assert no_auth.headers["x-frame-options"] == "DENY"

    ok_login = anon.post("/api/v1/auth/login", json={"username": "admin_keuangan", "password": "SandiAdmin2026!"})
    assert ok_login.status_code == 200
    payload = ok_login.json()
    assert payload["token_type"] == "bearer"
    assert "password_hash" not in str(payload)
    token = payload["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    sess = anon.get("/api/v1/session", headers=headers)
    assert sess.status_code == 200
    scopes = sess.json()["scopes"]
    assert {s["entity_id"] for s in scopes} == {
        "bu_01_fnb",
        "bu_02_retail",
        "bu_03_services",
        "bu_04_coffee",
        "bu_04_coffee_pusat",
        "bu_04_coffee_selatan",
        COMPANY_ID,
    }

    logout = anon.post("/api/v1/auth/logout", headers=headers)
    assert logout.status_code == 200 and logout.json()["revoked"] is True

    after_logout = anon.get("/api/v1/session", headers=headers)
    assert after_logout.status_code == 401


def test_rbac_blocks_cross_unit_and_viewer_mutations(api_env: dict[str, Any]):
    analyst_fnb = api_env["analyst_fnb"]
    viewer = api_env["viewer"]

    # Analis F&B boleh membaca unitnya sendiri, ditolak 403 pada unit lain & grup.
    assert analyst_fnb.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/overview").status_code == 200
    assert analyst_fnb.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_02_retail/overview").status_code == 403
    assert analyst_fnb.get(f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview").status_code == 403
    assert analyst_fnb.get(f"/api/v1/work/{COMPANY_ID}/bu_02_retail/monthly/2026-09").status_code == 403
    assert analyst_fnb.get(f"/api/v1/work/{COMPANY_ID}/{COMPANY_ID}/quarterly/2026-09").status_code == 403

    # Analis F&B tidak punya hak approve/publish.
    base_fnb = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"
    assert (
        analyst_fnb.post(
            base_fnb + "/approve",
            headers={"Idempotency-Key": "rbac-app-1"},
            json={"expected_revision": 0},
        ).status_code
        == 403
    )
    assert (
        analyst_fnb.post(
            base_fnb + "/publish",
            headers={"Idempotency-Key": "rbac-pub-1"},
            json={"expected_revision": 0, "run_id": "tidak-ada"},
        ).status_code
        == 403
    )

    # Viewer bisa baca monitoring dan workspace, tetapi ditolak 403 untuk semua mutasi.
    assert viewer.get(f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview").status_code == 200
    assert viewer.get(base_fnb).status_code == 200
    assert (
        viewer.put(
            base_fnb + "/draft",
            json={"expected_revision": 0, "draft": {"notes": "uji"}},
        ).status_code
        == 403
    )
    assert (
        viewer.post(
            base_fnb + "/runs",
            headers={"Idempotency-Key": "rbac-run-1"},
            json={"expected_revision": 0, "pdf": False},
        ).status_code
        == 403
    )
