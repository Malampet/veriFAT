"""Fixture bersama untuk pengujian API v1, PostgreSQL operasional, dan DuckDB 2026."""

from __future__ import annotations

import os
from pathlib import Path
from shutil import copyfile
from typing import Any

import pytest
from fastapi.testclient import TestClient

from web.backend.app import create_app
from web.backend.db import apply_migrations, transaction
from web.backend.services.auth import create_user
from web.backend.tools.seed_2026_jan_sep import (
    COMPANY_ID,
    TARGET_AS_OF,
    UNIT_IDS,
    seed_verifat_2026,
)

ROOT = Path(__file__).resolve().parents[3]


def live_pg_dsn() -> str | None:
    return (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip() or None


@pytest.fixture(autouse=True)
def _default_demo_config_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """Mengaktifkan profil demo secara bawaan untuk uji regresi eksisting (uji produksi bersih menghapusnya)."""
    if "VERIFAT_CONFIG_PROFILE" not in os.environ:
        monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")


@pytest.fixture(scope="session")
def seeded_source_db() -> Path:
    seed_dir = ROOT / ".pytest_cache" / f"verifat_seed_{TARGET_AS_OF.isoformat()}"
    seed_db = seed_dir / "verifat_history.duckdb"
    seed_csv = seed_dir / "daily_transactions_2026_full.csv"
    ready_flag = seed_dir / ".ready"
    if ready_flag.is_file() and seed_db.is_file() and seed_csv.is_file():
        return seed_db
    seed_dir.mkdir(parents=True, exist_ok=True)
    if ready_flag.exists():
        ready_flag.unlink()
    prev_profile = os.environ.get("VERIFAT_CONFIG_PROFILE")
    os.environ["VERIFAT_CONFIG_PROFILE"] = "demo"
    try:
        seed_verifat_2026(root=ROOT, db_path=seed_db, target_as_of=TARGET_AS_OF)
    finally:
        if prev_profile is None:
            os.environ.pop("VERIFAT_CONFIG_PROFILE", None)
        else:
            os.environ["VERIFAT_CONFIG_PROFILE"] = prev_profile
    ready_flag.write_text(TARGET_AS_OF.isoformat(), encoding="utf-8")
    return seed_db


@pytest.fixture
def isolated_db(seeded_source_db: Path, tmp_path: Path) -> Path:
    copy_path = tmp_path / "verifat_history.duckdb"
    copyfile(seeded_source_db, copy_path)
    for companion in ("daily_transactions_2026_full.csv", "duckdb_snapshot_2026_full.json"):
        src = seeded_source_db.parent / companion
        if src.is_file():
            copyfile(src, tmp_path / companion)
    return copy_path


@pytest.fixture
def pg_dsn() -> str:
    dsn = live_pg_dsn()
    if not dsn:
        pytest.skip("VERIFAT_PG_TEST_DSN/VERIFAT_PG_DSN belum diatur.")
    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                company_knowledge_chunks,
                company_knowledge_docs,
                wa_webhook_dedup_events,
                approval_workflow_tickets,
                llm_trace_logs,
                entity_context_notes,
                company_context_entries,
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
                close_checklist_items,
                journal_entry_lines,
                bank_recon_matches,
                bank_statement_lines,
                monitoring_ar_invoices,
                erp_oauth_tokens,
                erp_oauth_states,
                entity_registry,
                publication_wa_dispatches,
                monitoring_invoice_drafts,
                planning_versions,
                planning_scenarios,
                actuals_import_batches,
                coa_mapping_overrides,
                actuals_data_sources,
                publications,
                verification_runs,
                correction_audits,
                approved_corrections,
                workspace_drafts,
                idempotency_keys,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )
    return dsn


@pytest.fixture
def api_env(pg_dsn: str, isolated_db: Path) -> dict[str, Any]:
    with transaction(pg_dsn) as conn:
        create_user(
            conn,
            username="admin_keuangan",
            full_name="Direktur Keuangan Uji",
            company_id=COMPANY_ID,
            password="SandiAdmin2026!",
            entities=list(UNIT_IDS),
            permissions=["read", "edit", "approve", "run", "publish"],
            allow_group=True,
        )
        create_user(
            conn,
            username="analis_fnb",
            full_name="Analis Unit Kuliner",
            company_id=COMPANY_ID,
            password="SandiAnalis2026!",
            entities=["bu_01_fnb"],
            permissions=["read", "edit", "run"],
            allow_group=False,
        )
        create_user(
            conn,
            username="peninjau_fnb",
            full_name="Peninjau Unit Kuliner",
            company_id=COMPANY_ID,
            password="SandiPeninjau2026!",
            entities=["bu_01_fnb"],
            permissions=["read", "approve", "publish"],
            allow_group=False,
        )
        create_user(
            conn,
            username="pemantau_direksi",
            full_name="Pemantau Direksi",
            company_id=COMPANY_ID,
            password="SandiPemantau2026!",
            entities=list(UNIT_IDS),
            permissions=["read"],
            allow_group=True,
        )

    app = create_app(root=ROOT, db_path=isolated_db, pg_dsn=pg_dsn, run_migrations=False)

    def login_client(username: str, password: str) -> TestClient:
        raw_client = TestClient(app)
        resp = raw_client.post("/api/v1/auth/login", json={"username": username, "password": password})
        assert resp.status_code == 200, resp.text
        token = resp.json()["access_token"]
        return TestClient(app, headers={"Authorization": f"Bearer {token}"})

    with (
        TestClient(app) as anon,
        login_client("admin_keuangan", "SandiAdmin2026!") as admin,
        login_client("analis_fnb", "SandiAnalis2026!") as analyst_fnb,
        login_client("peninjau_fnb", "SandiPeninjau2026!") as approver_fnb,
        login_client("pemantau_direksi", "SandiPemantau2026!") as viewer,
    ):
        yield {
            "app": app,
            "db": isolated_db,
            "pg_dsn": pg_dsn,
            "anon": anon,
            "admin": admin,
            "analyst_fnb": analyst_fnb,
            "approver_fnb": approver_fnb,
            "viewer": viewer,
        }


def fill_valid_findings(work: dict[str, Any]) -> dict[str, Any]:
    """Mengisi 4 kandidat temuan formal yang lolos auditor dan memilih 1 kandidat per seksi."""
    draft = {
        "notes": work["draft"].get("notes", ""),
        "row_notes": dict(work["draft"].get("row_notes", {})),
        "findings": {},
        "corrections": list(work["draft"].get("corrections", [])),
        "simulation": dict(work["draft"].get("simulation", {})),
    }
    for section in work["report"]["sections"]:
        evidence = next(
            (r["key"] for r in section["rows"] if r["value"] is not None),
            section["rows"][0]["key"],
        )
        draft["findings"][section["key"]] = [
            {
                "selected": idx == 0,
                "priority": "Pantau",
                "topic": "Penutupan buku",
                "finding": "Saldo pos utama telah diperiksa terhadap buku periode berjalan.",
                "recommendation": "Cocokkan kembali saldo utama pada penutupan periode berikutnya.",
                "pic_target": "Tim keuangan",
                "evidence": evidence,
            }
            for idx in range(4)
        ]
    return draft
