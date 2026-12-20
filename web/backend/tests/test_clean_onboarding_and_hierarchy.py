"""Pengujian Fase 1: paket produksi bersih, onboarding mandiri, hierarki 3 tingkat, RBAC turunan, dan branch_code."""

from __future__ import annotations

import os
import shutil
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb
import pytest
from fastapi.testclient import TestClient

from web.backend.app import create_app
from web.backend.db import apply_migrations, transaction
from web.backend.services.auth import create_user
from web.backend.services.automation_scheduler import WibAutomationScheduler
from web.backend.services.financial_reports import calculate
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID

ROOT = Path(__file__).resolve().parents[3]


def _row_val(report: dict[str, Any], section_key: str, row_key: str) -> Decimal:
    sec = next(s for s in report["sections"] if s["key"] == section_key)
    row = next(r for r in sec["rows"] if r["key"] == row_key)
    assert row["value"] is not None, f"Nilai {section_key}/{row_key} kosong."
    return Decimal(row["value"])


def test_clean_production_onboarding_bootstrap_and_409_conflict(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip()
    if not dsn:
        pytest.skip("VERIFAT_PG_TEST_DSN belum diatur.")

    # Siapkan root produksi bersih: hanya config/templates/ dan db/schema_verifat_history.sql (tanpa fixtures/demo).
    clean_root = tmp_path / "prod_clean"
    (clean_root / "config" / "entities").mkdir(parents=True)
    (clean_root / "config" / "group").mkdir(parents=True)
    shutil.copytree(ROOT / "config" / "templates", clean_root / "config" / "templates")
    (clean_root / "db").mkdir(parents=True)
    shutil.copyfile(ROOT / "db" / "schema_verifat_history.sql", clean_root / "db" / "schema_verifat_history.sql")
    clean_db = clean_root / "state" / "analytics" / "verifat_history.duckdb"

    monkeypatch.delenv("VERIFAT_DEMO_MODE", raising=False)
    monkeypatch.delenv("VERIFAT_CONFIG_PROFILE", raising=False)

    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                admin_audit_logs,
                llm_provider_profiles,
                company_profiles,
                live_source_credentials,
                automation_run_logs,
                automation_scheduler_settings,
                alert_dispatch_logs,
                llm_provider_configs,
                wa_conversation_state,
                web_notifications,
                alert_rule_configs,
                user_wa_bindings,
                entity_registry,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )

    app = create_app(root=clean_root, db_path=clean_db, pg_dsn=dsn)
    with TestClient(app) as client:
        st_before = client.get("/api/v1/onboarding/status")
        assert st_before.status_code == 200
        body_before = st_before.json()
        assert body_before["initialized"] is False
        assert body_before["demo_enabled"] is False
        assert body_before["has_admin_user"] is False
        assert body_before["company_id"] is None

        # Scheduler tidak melempar galat saat perusahaan belum diinisialisasi.
        sched = WibAutomationScheduler(app.state.ctx.pool, clean_root, clean_db)
        tick_res = sched.tick_once()
        assert tick_res["status"] == "skipped"

        bootstrap_payload = {
            "company_id": "pt_klinik_nusantara",
            "company_name": "PT Klinik Nusantara Sehat",
            "currency_code": "IDR",
            "fiscal_year_start_month": 1,
            "admin_username": "admin_klinik",
            "admin_full_name": "Kepala Keuangan Klinik",
            "admin_password": "SandiKlinik2026!Aman",
            "entities": [
                {
                    "entity_id": "unit_klinik_utama",
                    "entity_name": "Unit Klinik Utama",
                    "sector": "healthcare_clinic",
                    "entity_level": "unit",
                    "reporting_scope": "full_5_fat",
                    "wa_aliases": ["klinik utama", "utama"],
                },
                {
                    "entity_id": "cabang_klinik_barat",
                    "entity_name": "Klinik Cabang Barat",
                    "sector": "healthcare_clinic",
                    "entity_level": "branch",
                    "parent_entity_id": "unit_klinik_utama",
                    "reporting_scope": "full_5_fat",
                    "wa_aliases": ["klinik barat", "cabang barat"],
                    "erp_branch_code": "KLN-BRT",
                },
                {
                    "entity_id": "cabang_klinik_timur",
                    "entity_name": "Klinik Cabang Timur",
                    "sector": "healthcare_clinic",
                    "entity_level": "branch",
                    "parent_entity_id": "unit_klinik_utama",
                    "reporting_scope": "pnl_cash_only",
                    "wa_aliases": ["klinik timur", "cabang timur"],
                    "erp_branch_code": "KLN-TMR",
                },
            ],
        }
        res_boot = client.post("/api/v1/onboarding/bootstrap", json=bootstrap_payload)
        assert res_boot.status_code == 200, res_boot.text
        boot_data = res_boot.json()
        assert boot_data["company_id"] == "pt_klinik_nusantara"
        assert [e["entity_id"] for e in boot_data["entities"]] == [
            "unit_klinik_utama",
            "cabang_klinik_barat",
            "cabang_klinik_timur",
        ]
        assert boot_data["access_token"]
        assert boot_data["session"]["is_admin"] is True

        # Pastikan intercompany_rules.json hanya memuat tingkat unit (anti double-count cabang).
        import json

        ic_doc = json.loads((clean_root / "config" / "group" / "intercompany_rules.json").read_text(encoding="utf-8"))
        assert ic_doc["group_scope_entity_ids"] == ["unit_klinik_utama"]

        # Pastikan kontrak JSON hasil onboarding perusahaan baru bersih lulus validasi penuh.
        shutil.copytree(ROOT / "contracts", clean_root / "contracts")
        from tools.validate_phase1_contracts import validate_package

        assert validate_package(clean_root) == []

        st_after = client.get("/api/v1/onboarding/status")
        assert st_after.status_code == 200
        assert st_after.json()["initialized"] is True
        assert st_after.json()["company_id"] == "pt_klinik_nusantara"

        # Bootstrap ulang ditolak dengan 409 Conflict.
        res_dup = client.post("/api/v1/onboarding/bootstrap", json=bootstrap_payload)
        assert res_dup.status_code == 409

        # Pastikan nol data demo AR bocor ke perusahaan produksi baru.
        headers = {"Authorization": f"Bearer {boot_data['access_token']}"}
        ar_res = client.get("/api/v1/monitoring/pt_klinik_nusantara/unit_klinik_utama/ar", headers=headers)
        assert ar_res.status_code == 200
        assert ar_res.json()["invoices"] == []

        # Pastikan daftar entitas Admin mengembalikan hierarki 3 tingkat yang sah.
        ent_res = client.get("/api/v1/admin/entities", headers=headers)
        assert ent_res.status_code == 200
        by_id = {e["entity_id"]: e for e in ent_res.json()["entities"]}
        assert by_id["unit_klinik_utama"]["entity_level"] == "unit"
        assert by_id["unit_klinik_utama"]["has_children"] is True
        assert by_id["unit_klinik_utama"]["children_count"] == 2
        assert by_id["cabang_klinik_barat"]["parent_entity_id"] == "unit_klinik_utama"
        assert by_id["cabang_klinik_timur"]["reporting_scope"] == "pnl_cash_only"
        assert by_id["cabang_klinik_timur"]["erp_branch_code"] == "KLN-TMR"


def test_three_tier_sub_consolidation_pnl_cash_only_and_no_double_count(
    api_env: dict[str, Any],
) -> None:
    db_path: Path = api_env["db"]

    rep_pusat = calculate(ROOT, db_path, COMPANY_ID, "bu_04_coffee_pusat", "monthly", "2026-09")
    assert rep_pusat["entity_level"] == "branch"
    assert rep_pusat["parent_entity_id"] == "bu_04_coffee"
    assert rep_pusat["reporting_scope"] == "full_5_fat"
    assert rep_pusat["consolidated_sections"] == []
    assert rep_pusat["ready"] is True
    assert all(c["passed"] and c["diff_idr"] == "0.00" for c in rep_pusat["checks"])

    rep_selatan = calculate(ROOT, db_path, COMPANY_ID, "bu_04_coffee_selatan", "monthly", "2026-09")
    assert rep_selatan["entity_level"] == "branch"
    assert rep_selatan["parent_entity_id"] == "bu_04_coffee"
    assert rep_selatan["reporting_scope"] == "pnl_cash_only"
    assert rep_selatan["consolidated_sections"] == ["Neraca", "Pajak"]
    assert rep_selatan["ready"] is True
    assert all(c["passed"] and c["diff_idr"] == "0.00" for c in rep_selatan["checks"])

    rep_unit = calculate(ROOT, db_path, COMPANY_ID, "bu_04_coffee", "monthly", "2026-09")
    assert rep_unit["entity_level"] == "unit"
    assert rep_unit["has_children"] is True
    assert rep_unit["ready"] is True
    assert all(c["passed"] and c["diff_idr"] == "0.00" for c in rep_unit["checks"])

    # Sub-konsolidasi Pusat + Selatan == Unit Kedai Kopi tepat Rp 0.00.
    assert _row_val(rep_pusat, "Laba_Rugi", "GRP-4100") + _row_val(rep_selatan, "Laba_Rugi", "GRP-4100") == _row_val(
        rep_unit, "Laba_Rugi", "GRP-4100"
    )
    assert _row_val(rep_pusat, "Laba_Rugi", "GRP-NI") + _row_val(rep_selatan, "Laba_Rugi", "GRP-NI") == _row_val(
        rep_unit, "Laba_Rugi", "GRP-NI"
    )
    assert _row_val(rep_pusat, "Arus_Kas", "CF-END") + _row_val(rep_selatan, "Arus_Kas", "CF-END") == _row_val(
        rep_unit, "Arus_Kas", "CF-END"
    )
    assert rep_unit["group_matrix"] is not None
    matrix_keys = [row["row_key"] for row in rep_unit["group_matrix"]]
    assert matrix_keys == ["bu_04_coffee_pusat", "bu_04_coffee_selatan", "total_unit"]

    # Konsolidasi Grup tetap 4 unit induk saja (anti double-count cabang).
    rep_group = calculate(ROOT, db_path, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    assert rep_group["ready"] is True
    unit_rows = [r for r in rep_group["group_matrix"] if r["row_type"] == "unit"]
    assert [r["row_key"] for r in unit_rows] == [
        "bu_01_fnb",
        "bu_02_retail",
        "bu_03_services",
        "bu_04_coffee",
    ]


def test_three_tier_rbac_inheritance_and_branch_isolation(api_env: dict[str, Any]) -> None:
    dsn = api_env["pg_dsn"]
    app = api_env["app"]

    with transaction(dsn) as conn:
        create_user(
            conn,
            username="manajer_kopi",
            full_name="Manajer Unit Kedai Kopi",
            company_id=COMPANY_ID,
            password="SandiKopiUnit2026!",
            entities=["bu_04_coffee"],
            permissions=["read", "edit", "approve"],
            allow_group=False,
        )
        create_user(
            conn,
            username="manajer_selatan",
            full_name="Manajer Cabang Selatan",
            company_id=COMPANY_ID,
            password="SandiSelatan2026!",
            entities=["bu_04_coffee_selatan"],
            permissions=["read", "edit"],
            allow_group=False,
        )

    def _login(username: str, password: str) -> dict[str, str]:
        with TestClient(app) as cli:
            res = cli.post("/api/v1/auth/login", json={"username": username, "password": password})
            assert res.status_code == 200
            return {"Authorization": f"Bearer {res.json()['access_token']}"}

    hdr_unit = _login("manajer_kopi", "SandiKopiUnit2026!")
    hdr_branch = _login("manajer_selatan", "SandiSelatan2026!")

    with TestClient(app) as cli:
        # Manajer Unit Kedai Kopi mewarisi akses ke kedua cabang di bawahnya.
        sess_unit = cli.get("/api/v1/session", headers=hdr_unit)
        assert sess_unit.status_code == 200
        unit_scope_ids = {s["entity_id"] for s in sess_unit.json()["scopes"]}
        assert unit_scope_ids == {"bu_04_coffee", "bu_04_coffee_pusat", "bu_04_coffee_selatan"}

        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_04_coffee_selatan/overview", headers=hdr_unit).status_code == 200
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_04_coffee_pusat/overview", headers=hdr_unit).status_code == 200
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/overview", headers=hdr_unit).status_code == 403
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview", headers=hdr_unit).status_code == 403

        # Manajer Cabang Selatan hanya boleh mengakses cabangnya sendiri (nol kebocoran ke saudara/induk/grup).
        sess_branch = cli.get("/api/v1/session", headers=hdr_branch)
        assert sess_branch.status_code == 200
        assert {s["entity_id"] for s in sess_branch.json()["scopes"]} == {"bu_04_coffee_selatan"}

        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_04_coffee_selatan/overview", headers=hdr_branch).status_code == 200
        assert cli.get(f"/api/v1/work/{COMPANY_ID}/bu_04_coffee_selatan/monthly/2026-09", headers=hdr_branch).status_code == 200
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_04_coffee_pusat/overview", headers=hdr_branch).status_code == 403
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_04_coffee/overview", headers=hdr_branch).status_code == 403
        assert cli.get(f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview", headers=hdr_branch).status_code == 403


def test_branch_code_upload_mapping_and_rbac_enforcement(api_env: dict[str, Any]) -> None:
    dsn = api_env["pg_dsn"]
    app = api_env["app"]
    db_path: Path = api_env["db"]

    with transaction(dsn) as conn:
        create_user(
            conn,
            username="manajer_kopi_upload",
            full_name="Manajer Unggah Kopi",
            company_id=COMPANY_ID,
            password="SandiUploadKopi2026!",
            entities=["bu_04_coffee"],
            permissions=["read", "edit", "approve"],
            allow_group=False,
        )
        create_user(
            conn,
            username="staf_selatan_upload",
            full_name="Staf Cabang Selatan",
            company_id=COMPANY_ID,
            password="SandiUploadSlt2026!",
            entities=["bu_04_coffee_selatan"],
            permissions=["read", "edit"],
            allow_group=False,
        )

    csv_multi_branch = (
        "period_id,branch_code,local_account_code,local_account_name,amount\n"
        "2026-10,KOPI-PST,GRP-4100,Pendapatan Cabang Pusat,325000000.00\n"
        "2026-10,KOPI-SLT,GRP-4100,Pendapatan Cabang Selatan,218000000.00\n"
    )

    with TestClient(app) as cli:
        tok_mgr = cli.post(
            "/api/v1/auth/login",
            json={"username": "manajer_kopi_upload", "password": "SandiUploadKopi2026!"},
        ).json()["access_token"]
        hdr_mgr = {"Authorization": f"Bearer {tok_mgr}"}

        prev_res = cli.post(
            f"/api/v1/sources/{COMPANY_ID}/bu_04_coffee/upload-preview",
            headers=hdr_mgr,
            json={"filename": "neraca_cabang_kopi.csv", "content_text": csv_multi_branch},
        )
        assert prev_res.status_code == 200, prev_res.text
        prev_data = prev_res.json()
        assert prev_data["valid_row_count"] == 2
        assert prev_data["error_row_count"] == 0
        targets = {r["target_entity_id"] for r in prev_data["valid_preview"]}
        assert targets == {"bu_04_coffee_pusat", "bu_04_coffee_selatan"}

        commit_res = cli.post(
            f"/api/v1/sources/{COMPANY_ID}/bu_04_coffee/upload-commit/{prev_data['batch_id']}",
            headers={**hdr_mgr, "Idempotency-Key": "idem-branch-upload-1"},
            json={"allow_partial": False},
        )
        assert commit_res.status_code == 200, commit_res.text
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            pst_val = dconn.execute(
                """
                SELECT amount_decimal FROM fact_ledger_monthly
                WHERE entity_id = 'bu_04_coffee_pusat' AND period_id = '2026-10'
                  AND local_account_code = 'GRP-4100' AND basis_type = 'actual'
                """
            ).fetchone()
            slt_val = dconn.execute(
                """
                SELECT amount_decimal FROM fact_ledger_monthly
                WHERE entity_id = 'bu_04_coffee_selatan' AND period_id = '2026-10'
                  AND local_account_code = 'GRP-4100' AND basis_type = 'actual'
                """
            ).fetchone()
            assert pst_val is not None and Decimal(pst_val[0]) == Decimal("325000000.00")
            assert slt_val is not None and Decimal(slt_val[0]) == Decimal("218000000.00")

        # Staf cabang selatan mencoba mengunggah baris KOPI-PST -> ditolak di error_rows (RBAC).
        tok_slt = cli.post(
            "/api/v1/auth/login",
            json={"username": "staf_selatan_upload", "password": "SandiUploadSlt2026!"},
        ).json()["access_token"]
        hdr_slt = {"Authorization": f"Bearer {tok_slt}"}
        prev_slt = cli.post(
            f"/api/v1/sources/{COMPANY_ID}/bu_04_coffee_selatan/upload-preview",
            headers=hdr_slt,
            json={"filename": "neraca_cabang_kopi.csv", "content_text": csv_multi_branch},
        )
        assert prev_slt.status_code == 200
        slt_data = prev_slt.json()
        assert slt_data["valid_row_count"] == 1
        assert slt_data["error_row_count"] == 1
        assert "tidak memiliki izin" in slt_data["error_rows"][0]["reason"].lower()
