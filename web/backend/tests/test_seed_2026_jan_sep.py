"""Pengujian pembangkitan deterministik DuckDB 2026 (Januari sampai Desember) dan 6 tie-out."""

from __future__ import annotations

import json
import os
from decimal import Decimal
from pathlib import Path

import duckdb
import pytest

from engine import resolve_entity_dir, resolve_group_dir
from engine.fat_statements import compute_5_fat_unit_statements
from engine.group_consolidation_engine import run_group_consolidation
from web.backend.services.financial_reports import calculate
from web.backend.tools.seed_2026_jan_sep import (
    ALL_ENTITY_IDS,
    COMPANY_ID,
    TARGET_AS_OF,
    UNIT_IDS,
    _build_weekly_and_daily_series,
    _load_snapshot_and_csv,
    seed_verifat_2026,
)

ROOT = Path(__file__).resolve().parents[3]
SNAPSHOT_PATH = ROOT / "verifat-bot" / "examples" / "duckdb_snapshot.json"
JAN_SEP_PERIODS = tuple(f"2026-{m:02d}" for m in range(1, 10))
ALL_2026_PERIODS = tuple(f"2026-{m:02d}" for m in range(1, 13))


@pytest.fixture(scope="module")
def seeded_db() -> Path:
    seed_dir = ROOT / ".pytest_cache" / f"verifat_seed_{TARGET_AS_OF.isoformat()}"
    seed_db_path = seed_dir / "verifat_history.duckdb"
    seed_csv = seed_dir / "daily_transactions_2026_full.csv"
    ready_flag = seed_dir / ".ready"
    if ready_flag.is_file() and seed_db_path.is_file() and seed_csv.is_file():
        return seed_db_path
    seed_dir.mkdir(parents=True, exist_ok=True)
    if ready_flag.exists():
        ready_flag.unlink()
    prev_profile = os.environ.get("VERIFAT_CONFIG_PROFILE")
    os.environ["VERIFAT_CONFIG_PROFILE"] = "demo"
    try:
        seed_verifat_2026(root=ROOT, db_path=seed_db_path, target_as_of=TARGET_AS_OF)
    finally:
        if prev_profile is None:
            os.environ.pop("VERIFAT_CONFIG_PROFILE", None)
        else:
            os.environ["VERIFAT_CONFIG_PROFILE"] = prev_profile
    ready_flag.write_text(TARGET_AS_OF.isoformat(), encoding="utf-8")
    return seed_db_path


def test_seeded_duckdb_has_three_units_and_complete_12_month_tables(seeded_db: Path):
    with duckdb.connect(str(seeded_db), read_only=True) as con:
        entities = [
            row[0]
            for row in con.execute(
                "SELECT entity_id FROM dim_entity WHERE company_id = ? ORDER BY entity_id",
                [COMPANY_ID],
            ).fetchall()
        ]
        assert entities == sorted(ALL_ENTITY_IDS)

        for basis in ("actual", "budget", "forecast"):
            periods = [
                row[0]
                for row in con.execute(
                    """
                    SELECT DISTINCT period_id FROM fact_ledger_monthly
                    WHERE basis_type = ? AND period_id LIKE '2026-%'
                    ORDER BY period_id
                    """,
                    [basis],
                ).fetchall()
            ]
            assert periods == list(ALL_2026_PERIODS), f"Periode {basis} tidak lengkap: {periods}"

        assert con.execute("SELECT COUNT(*) FROM fact_ledger_plan_versions").fetchone()[0] > 0
        # 5 entitas full_5_fat (4 unit + bu_04_coffee_pusat) memiliki bukti pajak; cabang pnl_cash_only tidak.
        assert con.execute("SELECT COUNT(*) FROM fact_tax_evidence").fetchone()[0] == 5 * 12 * 5 * 2
        assert con.execute("SELECT COUNT(*) FROM fact_spend_monthly").fetchone()[0] == len(ALL_ENTITY_IDS) * 12 * 3
        assert con.execute("SELECT COUNT(*) FROM fact_intercompany_elim WHERE elim_status = 'matched'").fetchone()[0] == 36
        assert con.execute("SELECT COUNT(*) FROM vw_intercompany_mismatch_queue").fetchone()[0] == 0

        bad_runs = con.execute(
            "SELECT COUNT(*) FROM meta_ingestion_runs WHERE pandera_status <> 'passed' OR provisional_flag"
        ).fetchone()[0]
        assert bad_runs == 0


def test_cash_continuity_sep27_to_sep28_matches_bot_snapshot_exactly(seeded_db: Path):
    snapshot = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8-sig"))
    sep28_opening = {
        row["entity_id"]: Decimal(row["opening_balance"])
        for row in snapshot["weeks"]
        if row["week_start_date"] == "2026-09-28"
    }

    with duckdb.connect(str(seeded_db), read_only=True) as con:
        for unit_id in UNIT_IDS:
            rows = con.execute(
                """
                SELECT week_start_date, opening_balance, cash_in, cash_out, net_cash, closing_balance
                FROM fact_cash_weekly
                WHERE entity_id = ? AND data_status = 'actual'
                ORDER BY week_start_date
                """,
                [unit_id],
            ).fetchall()
            # Seluruh 4 unit utama memiliki 51 pekan aktual tanpa celah (termasuk 2026-11-30) hingga 2026-12-18.
            assert len(rows) == 51
            assert rows[0][0].isoformat() == "2026-01-01"
            assert rows[-1][0].isoformat() == "2026-12-14"
            assert any(r[0].isoformat() == "2026-11-30" for r in rows)

            for idx in range(1, len(rows)):
                prev_closing = rows[idx - 1][5]
                curr_opening = rows[idx][1]
                assert prev_closing == curr_opening, f"Selisih saldo antarpekan {unit_id} indeks {idx}"

            by_start = {row[0].isoformat(): row for row in rows}
            sep21_closing = by_start["2026-09-21"][5]
            sep28_db_opening = by_start["2026-09-28"][1]
            assert sep21_closing == sep28_db_opening
            if unit_id in sep28_opening:
                assert sep21_closing == sep28_opening[unit_id]
                assert sep28_db_opening == sep28_opening[unit_id]
                assert sep21_closing - sep28_opening[unit_id] == Decimal("0.00")

        # Selaras dengan angka spend November 2026 pada snapshot bot.
        for item in snapshot["spend"]:
            tot_spend, open_ap, overdue_ap = con.execute(
                """
                SELECT SUM(total_spend), SUM(open_ap_amount), SUM(overdue_ap_amount)
                FROM fact_spend_monthly
                WHERE entity_id = ? AND period_id = ?
                """,
                [item["entity_id"], item["period_id"]],
            ).fetchone()
            assert tot_spend == Decimal(item["total_spend"])
            assert open_ap == Decimal(item["open_ap_amount"])
            assert overdue_ap == Decimal(item["overdue_ap_amount"])


def test_all_six_tie_outs_pass_zero_diff_for_jan_to_sep_2026_units(seeded_db: Path):
    for unit_id in UNIT_IDS:
        for period_id in ALL_2026_PERIODS:
            result = compute_5_fat_unit_statements(
                verifat_root=ROOT,
                db_path=seeded_db,
                entity_id=unit_id,
                period_id=period_id,
                pdf_export_requested=False,
            )
            assert result["is_provisional"] is False, f"{unit_id} {period_id} masih provisional"
            assert len(result["tie_outs"]) == 6
            for check in result["tie_outs"]:
                assert check["passed"] is True, f"{unit_id} {period_id} gagal {check}"
                assert check["diff_idr"] == "0.00", f"{unit_id} {period_id} selisih {check}"


def test_group_consolidation_and_web_finance_ready_for_2026(seeded_db: Path):
    rules = json.loads((resolve_group_dir(ROOT) / "intercompany_rules.json").read_text(encoding="utf-8-sig"))
    profiles = {
        uid: json.loads((resolve_entity_dir(ROOT, uid) / "unit_driver_profile.json").read_text(encoding="utf-8-sig"))
        for uid in UNIT_IDS
    }
    coa_maps = {
        uid: json.loads((resolve_entity_dir(ROOT, uid) / "group_coa_map.json").read_text(encoding="utf-8-sig"))
        for uid in UNIT_IDS
    }

    for period_id in JAN_SEP_PERIODS:
        bundle = run_group_consolidation(
            period_id=period_id,
            intercompany_rules=rules,
            unit_driver_profiles=profiles,
            coa_maps=coa_maps,
            db_path=seeded_db,
        )
        assert bundle["consolidation_status"] == "final", f"Grup {period_id}: {bundle['intercompany_mismatches']}"
        assert bundle["intercompany_mismatches"] == []
        assert bundle["tie_out_check"]["passed"] is True
        assert Decimal(bundle["tie_out_check"]["revenue_tie_out_diff"]) == Decimal("0.00")

    for cycle, period_id in (
        ("monthly", "2026-11"),
        ("monthly", "2026-12"),
        ("quarterly", "2026-03"),
        ("quarterly", "2026-06"),
        ("quarterly", "2026-09"),
        ("annual", "2026-12"),
    ):
        report = calculate(ROOT, seeded_db, COMPANY_ID, COMPANY_ID, cycle, period_id)
        assert report["ready"] is True, [c for c in report["checks"] if not c["passed"]]
        assert report["status"] == "ready"
        assert all(c["passed"] and c["diff_idr"] == "0.00" for c in report["checks"])


def test_seed_is_deterministic_across_runs():
    snapshot, daily = _load_snapshot_and_csv(ROOT)
    weeks_a, rows_a, cont_a = _build_weekly_and_daily_series(snapshot, daily)
    weeks_b, rows_b, cont_b = _build_weekly_and_daily_series(snapshot, daily)
    assert cont_a == cont_b
    assert weeks_a == weeks_b
    assert rows_a == rows_b
