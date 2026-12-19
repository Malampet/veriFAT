"""Pengujian Anggaran dan Prakiraan (3 metode, 3 skenario, commit ke 5 FAT) serta Sumber Data Aktual."""

from __future__ import annotations

import base64
import io
import zipfile
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb
import httpx
import psycopg
import pytest

from web.backend.db import DEFAULT_MIGRATIONS_DIR, list_migration_files, transaction
from web.backend.services.actuals_ingestion import (
    AccurateOnlineConnector,
    MekariJurnalConnector,
    run_erp_sync,
)
from web.backend.tests.conftest import fill_valid_findings
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID

ROOT = Path(__file__).resolve().parents[3]


def _make_minimal_xlsx_base64(rows: list[list[str]]) -> str:
    """Membuat berkas XLSX minimal valid dalam memori untuk menguji parser tanpa openpyxl."""
    sheet_rows: list[str] = []
    for r_idx, row in enumerate(rows, start=1):
        cells = []
        for c_idx, val in enumerate(row, start=1):
            col_letter = chr(ord("A") + c_idx - 1)
            safe = val.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            cells.append(f'<c r="{col_letter}{r_idx}" t="inlineStr"><is><t>{safe}</t></is></c>')
        sheet_rows.append(f'<row r="{r_idx}">{"".join(cells)}</row>')
    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData>{"".join(sheet_rows)}</sheetData>'
        "</worksheet>"
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("xl/worksheets/sheet1.xml", sheet_xml)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def test_migration_002_tables_and_planning_versions_immutability(pg_dsn: str):
    files = [p.name for p in list_migration_files(DEFAULT_MIGRATIONS_DIR)]
    assert "001_init.sql" in files
    assert "002_budgeting_forecasting.sql" in files

    required = {
        "planning_scenarios",
        "planning_versions",
        "actuals_data_sources",
        "actuals_import_batches",
        "coa_mapping_overrides",
    }
    with transaction(pg_dsn) as conn:
        existing = {
            r["table_name"]
            for r in conn.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
            ).fetchall()
        }
        assert required <= existing
        migrations = {r["version"] for r in conn.execute("SELECT version FROM schema_migrations").fetchall()}
        assert "002_budgeting_forecasting" in migrations


def test_planning_workspace_hybrid_three_scenarios_autofill_and_rbac(api_env: dict[str, Any]):
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    viewer = api_env["viewer"]

    # RBAC: analis F&B hanya boleh mengakses unitnya sendiri, viewer hanya boleh baca.
    assert analyst.get(f"/api/v1/planning/{COMPANY_ID}/bu_02_retail").status_code == 403
    assert viewer.get(f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb").status_code == 200
    assert (
        viewer.put(
            f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/base",
            json={"fiscal_year": 2026, "cutoff_period": "2026-09", "method": "hybrid"},
        ).status_code
        == 403
    )

    resp = admin.get(f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb?fiscal_year=2026&cutoff_period=2026-09")
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["entity_id"] == "bu_01_fnb"
    assert data["cutoff_period"] == "2026-09"
    assert [s["scenario_key"] for s in data["scenarios"][:3]] == ["base", "upside", "downside"]

    by_key = {s["scenario_key"]: s for s in data["scenarios"]}
    assert len(by_key["base"]["months"]) == 12
    assert sum(1 for m in by_key["base"]["months"] if m["is_locked_actual"]) == 9
    assert sum(1 for m in by_key["base"]["months"] if not m["is_locked_actual"]) == 3

    rev_up = Decimal(by_key["upside"]["summary"]["annual_revenue_idr"])
    rev_base = Decimal(by_key["base"]["summary"]["annual_revenue_idr"])
    rev_down = Decimal(by_key["downside"]["summary"]["annual_revenue_idr"])
    assert rev_up > rev_base > rev_down

    # Simpan draf skenario dengan penyesuaian manual di bulan prakiraan.
    save_resp = analyst.put(
        f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/base",
        json={
            "fiscal_year": 2026,
            "cutoff_period": "2026-09",
            "scenario_name": "Skenario Dasar Q4",
            "method": "hybrid",
            "drivers": {
                "volume_growth_pct": "4.50",
                "price_growth_pct": "1.50",
                "fixed_cost_growth_pct": "1.00",
                "seasonal_uplift_pct": "8.00",
            },
            "overrides": {
                "2026-10": {
                    "revenue_idr": "950000000.00",
                    "cogs_idr": "360000000.00",
                    "opex_idr": "210000000.00",
                }
            },
        },
    )
    assert save_resp.status_code == 200, save_resp.text
    saved_scen = save_resp.json()["scenario"]
    oct_row = next(m for m in saved_scen["months"] if m["period_id"] == "2026-10")
    assert oct_row["row_origin"] == "manual_override"
    assert oct_row["revenue_idr"] == "950000000.00"
    assert oct_row["gross_profit_idr"] == "590000000.00"

    # Auto-fill untuk seluruh strategi harus deterministik dan tidak merusak bulan aktual terkunci.
    for strategy in ("historical_trend", "holt_winters", "target_growth", "driver_based"):
        af = analyst.post(
            f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/base/auto-fill",
            json={
                "fiscal_year": 2026,
                "cutoff_period": "2026-09",
                "strategy": strategy,
                "growth_pct": "6.00",
                "opex_growth_pct": "2.00",
            },
        )
        assert af.status_code == 200, af.text
        af_months = af.json()["scenario"]["months"]
        assert len(af_months) == 12
        assert all(m["is_locked_actual"] for m in af_months[:9])
        assert all(not m["is_locked_actual"] for m in af_months[9:])

    # Tampilan konsolidasi grup menggabungkan 3 unit bisnis secara utuh.
    grp_resp = admin.get(f"/api/v1/planning/{COMPANY_ID}/{COMPANY_ID}?fiscal_year=2026&cutoff_period=2026-09")
    assert grp_resp.status_code == 200, grp_resp.text
    grp_data = grp_resp.json()
    assert grp_data["is_group"] is True
    assert len(grp_data["scenarios"]) == 3
    assert len(grp_data["scenarios"][0]["months"]) == 12


def test_commit_planning_version_updates_5_fat_bva_and_keeps_publications_immutable(api_env: dict[str, Any]):
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    pg_dsn = api_env["pg_dsn"]
    work_url = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    # 1. Terbitkan edisi v1 sebelum penetapan anggaran baru agar imutabilitas arsip teruji.
    w0 = admin.get(work_url).json()
    rev1 = admin.put(
        work_url + "/draft",
        json={"expected_revision": w0["revision"], "draft": fill_valid_findings(w0)},
    ).json()["revision"]
    run1 = admin.post(
        work_url + "/runs",
        headers={"Idempotency-Key": "plan-pub-run-1"},
        json={"expected_revision": rev1, "pdf": False, "source_stamp": w0["source_stamp"]},
    ).json()
    assert run1["ready"] is True
    pub1 = admin.post(
        work_url + "/publish",
        headers={"Idempotency-Key": "plan-pub-1"},
        json={"expected_revision": rev1, "run_id": run1["id"]},
    ).json()
    old_budget_sep = next(
        r["budget"]
        for s in w0["report"]["sections"]
        if s["key"] == "Laba_Rugi"
        for r in s["rows"]
        if r["key"] == "GRP-4100"
    )

    # 2. Analis tanpa hak approve ditolak 403 saat commit versi resmi.
    assert (
        analyst.post(
            f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside/commit",
            headers={"Idempotency-Key": "commit-forbid-1"},
            json={"fiscal_year": 2026, "cutoff_period": "2026-09", "basis_type": "budget"},
        ).status_code
        == 403
    )

    # 3. Simpan target anggaran khusus di bulan 2026-09 lalu commit sebagai Anggaran Resmi (budget).
    target_rev = "1111000000.00"
    save_r = admin.put(
        f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside",
        json={
            "fiscal_year": 2026,
            "cutoff_period": "2026-09",
            "method": "driver_based",
            "overrides": {
                "2026-09": {
                    "revenue_idr": target_rev,
                    "cogs_idr": "420000000.00",
                    "opex_idr": "250000000.00",
                }
            },
        },
    )
    assert save_r.status_code == 200, save_r.text

    commit_body = {
        "fiscal_year": 2026,
        "cutoff_period": "2026-09",
        "basis_type": "budget",
        "note": "Anggaran revisi kuartal ketiga",
    }
    commit_headers = {"Idempotency-Key": "commit-budget-v1"}
    c1 = admin.post(
        f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside/commit",
        headers=commit_headers,
        json=commit_body,
    )
    assert c1.status_code == 200, c1.text
    v1 = c1.json()
    assert v1["basis_type"] == "budget"
    assert v1["version_no"] == 1
    assert v1["rows_written"] > 0

    # Idempotency replay identik -> respons sama; beda payload -> 409.
    assert (
        admin.post(
            f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside/commit",
            headers=commit_headers,
            json=commit_body,
        ).json()
        == v1
    )
    assert (
        admin.post(
            f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside/commit",
            headers=commit_headers,
            json={**commit_body, "note": "Catatan berbeda"},
        ).status_code
        == 409
    )

    # Trigger imutabilitas planning_versions menolak UPDATE/DELETE.
    with pytest.raises(psycopg.errors.RaiseException), transaction(pg_dsn) as conn:
        conn.execute("UPDATE planning_versions SET version_no = 99 WHERE id = %s", (v1["id"],))
    with pytest.raises(psycopg.errors.RaiseException), transaction(pg_dsn) as conn:
        conn.execute("DELETE FROM planning_versions WHERE id = %s", (v1["id"],))

    # 4. Verifikasi Ruang Analis (BvA 2026-09) otomatis membaca Anggaran Resmi baru.
    w1 = admin.get(work_url).json()
    new_budget_sep = next(
        r["budget"]
        for s in w1["report"]["sections"]
        if s["key"] == "Laba_Rugi"
        for r in s["rows"]
        if r["key"] == "GRP-4100"
    )
    assert new_budget_sep == target_rev
    assert new_budget_sep != old_budget_sep

    # 5. Commit juga sebagai Prakiraan Resmi (forecast) dan pastikan arsip pub1 lama tetap utuh.
    c_fcst = admin.post(
        f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb/scenarios/upside/commit",
        headers={"Idempotency-Key": "commit-forecast-v1"},
        json={"fiscal_year": 2026, "cutoff_period": "2026-09", "basis_type": "forecast", "note": "Prakiraan Q4"},
    )
    assert c_fcst.status_code == 200, c_fcst.text
    assert c_fcst.json()["basis_type"] == "forecast"

    pub_detail = admin.get(f"{work_url}/publications/{pub1['id']}").json()
    pub_budget_sep = next(
        r["budget"]
        for s in pub_detail["report"]["sections"]
        if s["key"] == "Laba_Rugi"
        for r in s["rows"]
        if r["key"] == "GRP-4100"
    )
    assert pub_budget_sep == old_budget_sep


def test_actuals_sources_csv_xlsx_coa_mapping_and_commit(api_env: dict[str, Any]):
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    isolated_db = api_env["db"]
    base = f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb"

    # 1. Status awal dummy_seeded aktif dan memuat 6 konektor (termasuk Opsi 1 & Opsi 4).
    s0 = admin.get(base)
    assert s0.status_code == 200, s0.text
    body0 = s0.json()
    assert body0["active_source"]["source_type"] == "dummy_seeded"
    assert {c["source_type"] for c in body0["available_connectors"]} == {
        "dummy_seeded",
        "spreadsheet_upload",
        "google_sheets_live",
        "local_folder_sync",
        "accurate_online",
        "mekari_jurnal",
    }

    # 2. Metadata sensitif (token/password) disaring dan tidak pernah disimpan atau dikembalikan.
    mode_resp = analyst.put(
        base + "/mode",
        json={
            "source_type": "spreadsheet_upload",
            "profile_name": "Ekspor Accurate Bulanan",
            "metadata": {"database_name": "FNB_2026", "access_token": "RAHASIA_JANGAN_SIMPAN", "password": "abc"},
            "coa_overrides": [],
        },
    )
    assert mode_resp.status_code == 200, mode_resp.text
    mode_json = mode_resp.json()
    assert mode_json["active_source"]["source_type"] == "spreadsheet_upload"
    assert "RAHASIA_JANGAN_SIMPAN" not in str(mode_json)
    assert mode_json["active_source"]["metadata"]["database_name"] == "FNB_2026"

    # 3. Unggah CSV format Accurate (format angka Indonesia + 1 akun belum terpetakan).
    csv_text = (
        "Periode;No. Akun;Nama Akun;Saldo Akhir\n"
        "2026-09;FNB-4100;Pendapatan Usaha;875.000.000,00\n"
        "2026-09;4100-ACC;Pendapatan Katering Accurate;25.000.000,00"
    )
    prev = analyst.post(
        base + "/upload-preview",
        json={"filename": "neraca_saldo_accurate_sep2026.csv", "source_format": "auto", "content_text": csv_text},
    )
    assert prev.status_code == 200, prev.text
    prev_data = prev.json()
    assert prev_data["source_format"] == "accurate"
    assert prev_data["valid_row_count"] == 1
    assert prev_data["unmapped_row_count"] == 1
    assert prev_data["ready_to_commit"] is False
    assert prev_data["unmapped_accounts"][0]["local_account_code"] == "4100-ACC"
    assert prev_data["unmapped_accounts"][0]["suggested_group_account_code"] == "GRP-4100"
    batch_id = prev_data["batch_id"]

    # Commit sebelum pemetaan akun selesai wajib diblokir 422 (quarantine_and_block).
    blocked = admin.post(
        f"{base}/upload-commit/{batch_id}",
        headers={"Idempotency-Key": "upload-commit-blocked"},
        json={"allow_partial": False},
    )
    assert blocked.status_code == 422

    # 4. Lengkapi pemetaan COA via PUT /mode lalu commit ulang batch yang sama.
    map_resp = analyst.put(
        base + "/mode",
        json={
            "source_type": "spreadsheet_upload",
            "coa_overrides": [
                {
                    "local_account_code": "4100-ACC",
                    "local_account_name": "Pendapatan Katering Accurate",
                    "group_account_code": "GRP-4100",
                    "statement_category": "laba_rugi",
                    "normal_sign": "credit",
                }
            ],
        },
    )
    assert map_resp.status_code == 200, map_resp.text

    committed = admin.post(
        f"{base}/upload-commit/{batch_id}",
        headers={"Idempotency-Key": "upload-commit-ok-1"},
        json={"allow_partial": False},
    )
    assert committed.status_code == 200, committed.text
    cdata = committed.json()
    assert cdata["status"] == "committed"
    assert cdata["rows_written"] == 2

    # Replay idempoten mengembalikan hasil yang identik.
    assert (
        admin.post(
            f"{base}/upload-commit/{batch_id}",
            headers={"Idempotency-Key": "upload-commit-ok-1"},
            json={"allow_partial": False},
        ).json()
        == cdata
    )

    # Pastikan baris baru tertulis ke DuckDB uji terisolasi.
    with duckdb.connect(str(isolated_db), read_only=True) as dconn:
        found = dconn.execute(
            """
            SELECT amount_decimal
            FROM fact_ledger_monthly
            WHERE entity_id = 'bu_01_fnb' AND period_id = '2026-09'
              AND local_account_code = '4100-ACC' AND basis_type = 'actual'
            """
        ).fetchone()
    assert found is not None and Decimal(str(found[0])) == Decimal("25000000.00")

    # 5. Uji parser XLSX (base64, fallback standar Python tanpa openpyxl).
    xlsx_b64 = _make_minimal_xlsx_base64(
        [
            ["Account Code", "Account Name", "Period", "Ending Balance"],
            ["FNB-4100", "Pendapatan Usaha", "2026-09", "880000000.00"],
        ]
    )
    xlsx_prev = analyst.post(
        base + "/upload-preview",
        json={"filename": "jurnal_tb_sep2026.xlsx", "source_format": "auto", "content_base64": xlsx_b64},
    )
    assert xlsx_prev.status_code == 200, xlsx_prev.text
    assert xlsx_prev.json()["source_format"] == "jurnal"
    assert xlsx_prev.json()["valid_row_count"] == 1
    assert xlsx_prev.json()["ready_to_commit"] is True


def test_erp_connectors_pending_oauth_and_mocked_sync(api_env: dict[str, Any], monkeypatch: pytest.MonkeyPatch):
    admin = api_env["admin"]
    pg_dsn = api_env["pg_dsn"]
    base = f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb"

    # Pastikan variabel OAuth kosong -> status jujur pending_oauth tanpa data palsu.
    for var in (
        "VERIFAT_ACCURATE_CLIENT_ID",
        "VERIFAT_ACCURATE_CLIENT_SECRET",
        "VERIFAT_ACCURATE_ACCESS_TOKEN",
        "VERIFAT_JURNAL_CLIENT_ID",
        "VERIFAT_JURNAL_CLIENT_SECRET",
        "VERIFAT_JURNAL_ACCESS_TOKEN",
    ):
        monkeypatch.delenv(var, raising=False)

    for provider in ("accurate_online", "mekari_jurnal"):
        resp = admin.post(
            base + "/erp-sync",
            json={"source_type": provider, "period_id": "2026-09", "action": "fetch_trial_balance"},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["connection_status"] == "pending_oauth"
        assert data["synced"] is False
        assert data["rows"] == []
        assert len(data["required_env_vars"]) == 3

    # Simulasikan respons OAuth nyata dengan httpx.MockTransport untuk Accurate Online & Mekari Jurnal.
    monkeypatch.setenv("VERIFAT_ACCURATE_CLIENT_ID", "cid")
    monkeypatch.setenv("VERIFAT_ACCURATE_CLIENT_SECRET", "csec")
    monkeypatch.setenv("VERIFAT_ACCURATE_ACCESS_TOKEN", "tok")
    monkeypatch.setenv("VERIFAT_JURNAL_CLIENT_ID", "jcid")
    monkeypatch.setenv("VERIFAT_JURNAL_CLIENT_SECRET", "jcsec")
    monkeypatch.setenv("VERIFAT_JURNAL_ACCESS_TOKEN", "jtok")

    def handler(request: httpx.Request) -> httpx.Response:
        if "trial-balance.do" in str(request.url):
            return httpx.Response(
                200,
                json={"d": [{"no": "FNB-4100", "name": "Pendapatan Usaha", "balance": "900000000.00"}]},
            )
        if "reports/trial_balance" in str(request.url):
            return httpx.Response(
                200,
                json={"accounts": [{"number": "FNB-4100", "name": "Pendapatan Usaha", "ending_balance": "905000000.00"}]},
            )
        return httpx.Response(200, json={"ok": True})

    mock_client = httpx.Client(transport=httpx.MockTransport(handler))
    try:
        assert AccurateOnlineConnector(http_client=mock_client).check_connection()["connection_status"] == "active"
        assert MekariJurnalConnector(http_client=mock_client).check_connection()["connection_status"] == "active"

        with transaction(pg_dsn) as conn:
            acc_sync = run_erp_sync(
                conn,
                ROOT,
                COMPANY_ID,
                "bu_01_fnb",
                {"source_type": "accurate_online", "period_id": "2026-09", "action": "fetch_trial_balance"},
                "admin_keuangan",
                http_client=mock_client,
            )
            jur_sync = run_erp_sync(
                conn,
                ROOT,
                COMPANY_ID,
                "bu_01_fnb",
                {"source_type": "mekari_jurnal", "period_id": "2026-09", "action": "fetch_trial_balance"},
                "admin_keuangan",
                http_client=mock_client,
            )
        assert acc_sync["synced"] is True and acc_sync["valid_row_count"] == 1 and acc_sync["batch_id"]
        assert jur_sync["synced"] is True and jur_sync["valid_row_count"] == 1 and jur_sync["batch_id"]
    finally:
        mock_client.close()


def test_planning_plan_mode_budget_2027_quarterly_cadence_and_four_scored_drivers(api_env: dict[str, Any]):
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    base_url = f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb"

    # 1. Mode budget untuk tahun mendatang 2027: seluruh 12 bulan dapat disunting & memakai basis aktual terakhir 2026.
    b2027 = admin.get(f"{base_url}?fiscal_year=2027&plan_mode=budget&cadence=monthly")
    assert b2027.status_code == 200, b2027.text
    d2027 = b2027.json()
    assert d2027["plan_mode"] == "budget"
    assert d2027["cadence"] == "monthly"
    assert d2027["fiscal_year"] == 2027
    assert d2027["available_fiscal_years"] == [2025, 2026, 2027, 2028]
    assert d2027["driver_profile"]["reference_actual_year"] == 2026

    # Tepat 4 indikator pendorong berskor dengan total skor = 100.
    scored = d2027["scored_drivers"]
    assert len(scored) == 4
    assert [item["key"] for item in scored] == [
        "revenue_growth_pct",
        "cogs_ratio_pct",
        "opex_change_pct",
        "working_capital_days",
    ]
    assert sum(int(item["impact_score"]) for item in scored) == 100

    base_2027 = next(s for s in d2027["scenarios"] if s["scenario_key"] == "base")
    assert len(base_2027["months"]) == 12
    assert all(m["is_locked_actual"] is False for m in base_2027["months"])
    assert all(Decimal(m["revenue_idr"]) > Decimal(0) for m in base_2027["months"])
    assert len(d2027["quarters"]) == 4
    assert [q["quarter_label"] for q in d2027["quarters"]] == ["Q1", "Q2", "Q3", "Q4"]
    assert d2027["fvb_summary"]["budget_revenue_idr"] is None

    # 2. Simpan 4 pendorong berskor langsung pada 2027 (mode budget) -> hitung ulang 12 bulan & 4 kuartal.
    upd = analyst.put(
        f"{base_url}/scenarios/base",
        json={
            "fiscal_year": 2027,
            "plan_mode": "budget",
            "cadence": "quarterly",
            "method": "driver_based",
            "drivers": {
                "revenue_growth_pct": "12.50",
                "cogs_ratio_pct": "38.00",
                "opex_change_pct": "4.00",
                "working_capital_days": "15",
            },
        },
    )
    assert upd.status_code == 200, upd.text
    upd_scen = upd.json()["scenario"]
    assert upd_scen["drivers"]["revenue_growth_pct"] == "12.50"
    assert upd_scen["drivers"]["cogs_ratio_pct"] == "38.00"
    assert upd_scen["drivers"]["opex_change_pct"] == "4.00"
    assert upd_scen["drivers"]["working_capital_days"] == "15.00"
    assert Decimal(upd_scen["summary"]["annual_revenue_idr"]) > Decimal(base_2027["summary"]["annual_revenue_idr"])
    assert len(upd_scen["quarters"]) == 4

    # 3. Mode forecast + cadence quarterly untuk 2026: Q1-Q3 terkunci aktual, Q4 prakiraan aktif, fvb_summary terisi.
    f2026 = admin.get(f"{base_url}?fiscal_year=2026&cutoff_period=2026-09&plan_mode=forecast&cadence=quarterly")
    assert f2026.status_code == 200, f2026.text
    df = f2026.json()
    assert df["plan_mode"] == "forecast"
    assert df["cadence"] == "quarterly"
    assert [q["is_locked_actual"] for q in df["quarters"]] == [True, True, True, False]
    assert df["fvb_summary"]["budget_revenue_idr"] is not None
    assert df["fvb_summary"]["fvb_revenue_pct"] is not None
    assert df["fvb_summary"]["fvb_net_income_pct"] is not None
    for q in df["quarters"]:
        assert q["budget_revenue_idr"] is not None
        assert q["fvb_revenue_pct"] is not None


def test_planning_methodologies_isolation_zbb_flexible_and_forecasting(api_env: dict[str, Any]):
    admin = api_env["admin"]
    analyst = api_env["analyst_fnb"]
    base_url = f"/api/v1/planning/{COMPANY_ID}/bu_01_fnb"

    # 1. Katalog metode kontekstual: 4 metode untuk Anggaran dan 5 metode untuk Prakiraan.
    b_ws = admin.get(f"{base_url}?fiscal_year=2027&plan_mode=budget&cadence=monthly")
    assert b_ws.status_code == 200, b_ws.text
    b_methods = [m["key"] for m in b_ws.json()["available_methods"]]
    assert b_methods == ["driver_based", "incremental", "zero_based", "flexible"]

    f_ws = admin.get(f"{base_url}?fiscal_year=2027&plan_mode=forecast&cadence=monthly")
    assert f_ws.status_code == 200, f_ws.text
    f_methods = [m["key"] for m in f_ws.json()["available_methods"]]
    assert f_methods == ["driver_based", "holt_winters", "hybrid", "linear_trend", "moving_average_3m"]

    # 2. Zero-Based Budgeting (ZBB): mulai tepat dari Rp 0, lalu 4 paket pos biaya + alasan mengisi matriks.
    zbb_zero = analyst.put(
        f"{base_url}/scenarios/base",
        json={
            "fiscal_year": 2027,
            "plan_mode": "budget",
            "method": "zero_based",
            "drivers": {"revenue_growth_pct": "5.00", "cogs_ratio_pct": "40.00"},
        },
    )
    assert zbb_zero.status_code == 200, zbb_zero.text
    zbb_zero_scen = zbb_zero.json()["scenario"]
    assert zbb_zero_scen["active_method"] == "zero_based"
    assert zbb_zero_scen["method_config"]["zbb_total_monthly_idr"] == "0.00"
    assert all(m["opex_idr"] == "0.00" for m in zbb_zero_scen["months"])

    zbb_filled = analyst.put(
        f"{base_url}/scenarios/base",
        json={
            "fiscal_year": 2027,
            "plan_mode": "budget",
            "method": "zero_based",
            "method_config": {
                "zbb_packages": [
                    {"key": "sdm_gaji", "monthly_idr": "80000000.00", "justification": "Gaji tim inti gerai"},
                    {"key": "pemasaran", "monthly_idr": "20000000.00", "justification": "Kampanye lokal terukur"},
                    {"key": "sewa_operasional", "monthly_idr": "35000000.00", "justification": "Sewa outlet utama"},
                    {"key": "umum_lainnya", "monthly_idr": "15000000.00", "justification": "Utilitas dan kebersihan"},
                ]
            },
        },
    )
    assert zbb_filled.status_code == 200, zbb_filled.text
    zbb_scen = zbb_filled.json()["scenario"]
    assert zbb_scen["method_config"]["zbb_total_monthly_idr"] == "150000000.00"
    assert all(m["opex_idr"] == "150000000.00" for m in zbb_scen["months"])

    # 3. Isolasi metode: set Prakiraan 2027 ke holt_winters, pastikan Anggaran 2027 tetap zero_based.
    hw_res = analyst.post(
        f"{base_url}/scenarios/base/auto-fill",
        json={"fiscal_year": 2027, "plan_mode": "forecast", "strategy": "holt_winters"},
    )
    assert hw_res.status_code == 200, hw_res.text
    assert hw_res.json()["scenario"]["active_method"] == "holt_winters"

    b_check = admin.get(f"{base_url}?fiscal_year=2027&plan_mode=budget&cadence=monthly")
    b_base = next(s for s in b_check.json()["scenarios"] if s["scenario_key"] == "base")
    assert b_base["active_method"] == "zero_based"
    assert b_base["method_config"]["zbb_total_monthly_idr"] == "150000000.00"

    # 4. Flexible Budgeting: biaya tetap konstan, biaya variabel proporsional terhadap pendapatan.
    flex_1 = analyst.put(
        f"{base_url}/scenarios/upside",
        json={
            "fiscal_year": 2027,
            "plan_mode": "budget",
            "method": "flexible",
            "drivers": {"revenue_growth_pct": "0.00", "cogs_ratio_pct": "40.00"},
            "method_config": {
                "flexible": {"fixed_opex_monthly_idr": "50000000.00", "variable_opex_pct": "10.00"}
            },
            "overrides": {"2027-01": {"revenue_idr": "1000000000.00"}},
        },
    )
    assert flex_1.status_code == 200, flex_1.text
    m1 = flex_1.json()["scenario"]["months"][0]
    assert m1["opex_idr"] == "150000000.00"  # 50 jt tetap + 10% x 1.000 jt

    flex_2 = analyst.put(
        f"{base_url}/scenarios/upside",
        json={
            "fiscal_year": 2027,
            "plan_mode": "budget",
            "method": "flexible",
            "drivers": {"revenue_growth_pct": "0.00", "cogs_ratio_pct": "40.00"},
            "method_config": {
                "flexible": {"fixed_opex_monthly_idr": "50000000.00", "variable_opex_pct": "10.00"}
            },
            "overrides": {"2027-01": {"revenue_idr": "1200000000.00"}},
        },
    )
    assert flex_2.status_code == 200, flex_2.text
    m1_up = flex_2.json()["scenario"]["months"][0]
    assert m1_up["opex_idr"] == "170000000.00"  # 50 jt tetap + 10% x 1.200 jt

    # 5. Metode Forecasting statistik tambahan (linear_trend dan moving_average_3m) berjalan bersih.
    for strat in ("linear_trend", "moving_average_3m"):
        res_f = analyst.post(
            f"{base_url}/scenarios/downside/auto-fill",
            json={"fiscal_year": 2027, "plan_mode": "forecast", "strategy": strat},
        )
        assert res_f.status_code == 200, res_f.text
        sc = res_f.json()["scenario"]
        assert sc["active_method"] == strat
        assert all(Decimal(m["revenue_idr"]) > Decimal("0.00") for m in sc["months"])

