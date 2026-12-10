"""Pengujian layanan 5 FAT, metadata is_versus, null vs nol, blocked_mismatch, dan simulasi."""

from __future__ import annotations

from decimal import Decimal
from pathlib import Path

import duckdb

from web.backend.api.schemas import GroupMatrixRow, Neraca3P, ProfitFlowStep, ReportRow
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import (
    NERACA_ROW_LABELS,
    build_publication_visuals,
    calculate,
    enrich_report_presentation,
    simulate,
)
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID

ROOT = Path(__file__).resolve().parents[3]


def test_5_fat_reports_include_is_versus_metadata_and_distinguish_null_from_zero(isolated_db: Path):
    monthly = calculate(ROOT, isolated_db, COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
    assert monthly["ready"] is True
    assert monthly["status"] == "ready"
    assert all(c["passed"] and c["diff_idr"] == "0.00" for c in monthly["checks"])

    lr_section = next(s for s in monthly["sections"] if s["key"] == "Laba_Rugi")
    col_map = {c["key"]: c["is_versus"] for c in lr_section["columns"]}
    assert col_map["value"] is False
    assert col_map["budget"] is False
    assert col_map["delta"] is True
    assert col_map["fva"] is True
    assert col_map["yoy"] is True

    rev_row = next(r for r in lr_section["rows"] if r["key"] == "GRP-4100")
    assert isinstance(rev_row["value"], str) and Decimal(rev_row["value"]) > Decimal("0.00")
    # Tahun 2025 tidak ada, sehingga prior_year dan YoY harus None (null), bukan "0.00".
    assert rev_row["prior_year"] is None
    assert rev_row["yoy"] is None
    assert rev_row["yoy_pct"] is None
    # Bulan 2026-08 tersedia, sehingga prior dan MoM (period_delta) berupa string desimal.
    assert isinstance(rev_row["prior"], str)
    assert isinstance(rev_row["period_delta"], str)

    quarterly = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    assert quarterly["ready"] is True and quarterly["status"] == "ready"
    assert quarterly["sections"][0]["key"] == "Ringkasan_Grup"

    annual = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "annual", "2026-12")
    assert annual["ready"] is True and annual["status"] == "ready"


def test_group_consolidation_blocks_on_intercompany_mismatch(isolated_db: Path):
    with duckdb.connect(str(isolated_db)) as conn:
        conn.execute(
            """
            UPDATE fact_ledger_monthly
            SET amount_decimal = amount_decimal + 5000000.00
            WHERE entity_id = 'bu_02_retail'
              AND period_id = '2026-09'
              AND group_account_code = 'GRP-4900'
              AND basis_type = 'actual'
            """
        )

    blocked = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    assert blocked["ready"] is False
    assert blocked["status"] == "blocked_mismatch"
    assert any(not c["passed"] for c in blocked["checks"])


def test_unit_and_portfolio_simulations_are_labeled_and_isolated(isolated_db: Path):
    unit_report = calculate(ROOT, isolated_db, COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
    unit_sim = simulate(
        unit_report,
        {"scope": "2026-09", "harga_pct": 5, "volume_pct": 2, "hpp_pct": 0, "opex_pct": -2},
    )
    assert unit_sim["label"] == "Simulasi"
    assert unit_sim["is_simulation"] is True
    assert unit_sim["kind"] == "unit"
    rev_sim = next(r for r in unit_sim["rows"] if r["key"] == "GRP-4100")
    assert Decimal(rev_sim["adjusted"]) > Decimal(rev_sim["baseline"])

    group_report = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    port_sim = simulate(
        group_report,
        {
            "scope": "Q3/26",
            "talangan_idr": "50000000.00",
            "omzet_top_pct": -5,
            "efisiensi_opex_pct": 4,
            "lantai_hari": 14,
        },
    )
    assert port_sim["label"] == "Simulasi"
    assert port_sim["is_simulation"] is True
    assert port_sim["kind"] == "portfolio"
    assert len(port_sim["contributors"]) == 3
    assert len(port_sim["projection_scopes"]) == 3


def test_profit_flow_waterfall_six_steps_tie_out_to_net_income(isolated_db: Path):
    expected_layout = [
        ("GRP-4100", "Penjualan", "total"),
        ("GRP-5100", "HPP Eksternal", "delta"),
        ("GRP-5900", "HPP Antarunit", "delta"),
        ("GRP-6100", "OpEx", "delta"),
        ("GRP-7100", "Pajak", "delta"),
        ("GRP-NI", "Laba Bersih", "total"),
    ]

    for entity_id, cycle, period_id in (
        ("bu_01_fnb", "monthly", "2026-09"),
        ("bu_02_retail", "monthly", "2026-09"),
        (COMPANY_ID, "quarterly", "2026-09"),
    ):
        report = calculate(ROOT, isolated_db, COMPANY_ID, entity_id, cycle, period_id)
        _, profit_flow = build_publication_visuals(report)

        assert len(profit_flow) == 6
        assert [(s["key"], s["label"], s["kind"]) for s in profit_flow] == expected_layout

        parsed = [ProfitFlowStep.model_validate(step) for step in profit_flow]
        assert all(step.value != "-0.00" for step in parsed)

        sales_to_tax = sum((Decimal(step.value) for step in parsed[:5] if step.value is not None), Decimal("0.00"))
        net_income = Decimal(parsed[5].value or "0.00")
        assert sales_to_tax == net_income
        assert Decimal(parsed[0].value or "0.00") > Decimal("0.00")
        assert Decimal(parsed[1].value or "0.00") < Decimal("0.00")
        assert Decimal(parsed[3].value or "0.00") < Decimal("0.00")
        assert Decimal(parsed[4].value or "0.00") < Decimal("0.00")

    # Nilai None harus tetap None (tidak diubah menjadi "0.00").
    _, empty_flow = build_publication_visuals({"sections": []})
    assert len(empty_flow) == 6
    assert all(step["value"] is None for step in empty_flow)


def test_higher_is_better_direction_and_uniform_four_kpis(isolated_db: Path):
    report = calculate(ROOT, isolated_db, COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
    rows_by_key = {
        row["key"]: row
        for section in report["sections"]
        for row in section["rows"]
    }

    for expense_key in (
        "GRP-5000",
        "GRP-5100",
        "GRP-5900",
        "GRP-6100",
        "GRP-7100",
        "TX-PPH",
        "BS-AP",
        "BS-TL",
        "BS-LTD",
        "BS-TAX",
    ):
        assert expense_key in rows_by_key
        assert rows_by_key[expense_key]["higher_is_better"] is False
        assert ReportRow.model_validate(rows_by_key[expense_key]).higher_is_better is False

    for positive_key in ("GRP-4100", "GRP-GP", "GRP-NI", "CF-END", "BS-TA", "BS-EQ"):
        assert positive_key in rows_by_key
        assert rows_by_key[positive_key]["higher_is_better"] is True
        assert ReportRow.model_validate(rows_by_key[positive_key]).higher_is_better is True

    kpis, _ = build_publication_visuals(report)
    assert [(k["key"], k["label"]) for k in kpis] == [
        ("GRP-4100", "Pendapatan Usaha"),
        ("GRP-NI", "Laba Bersih"),
        ("CF-END", "Kas Akhir"),
        ("BS-TA", "Total Aset"),
    ]
    assert all(isinstance(k["value"], str) for k in kpis)
    assert all(isinstance(k["delta_pct"], str) for k in kpis)


def test_duckdb_snapshot_fast_path_without_corrections_avoids_copy(isolated_db: Path):
    with adjusted_book(isolated_db, COMPANY_ID, []) as (target, sha_a, _):
        assert target == isolated_db
    with adjusted_book(isolated_db, COMPANY_ID, []) as (target2, sha_b, _):
        assert target2 == isolated_db
        assert sha_a == sha_b

    sample_change = [
        {
            "entity_id": "bu_01_fnb",
            "period_id": "2026-09",
            "local_account_code": "FNB-4100",
            "counterparty_entity_id": "EXTERNAL",
            "source_amount": Decimal("847700000.00"),
            "corrected_amount": Decimal("847700000.00"),
        }
    ]
    with adjusted_book(isolated_db, COMPANY_ID, sample_change) as (copied, sha_c, _):
        assert copied != isolated_db
        assert sha_c == sha_a


def test_neraca_row_labels_and_five_row_group_matrix(isolated_db: Path):
    unit_report = calculate(ROOT, isolated_db, COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
    assert unit_report["group_matrix"] is None
    neraca_unit = Neraca3P.model_validate(unit_report["comparison"]["neraca_3p"])
    assert neraca_unit.row_labels == NERACA_ROW_LABELS
    assert len(neraca_unit.row_labels) == 13
    assert set(neraca_unit.row_labels) == set(neraca_unit.rows)

    group_report = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    matrix = group_report["group_matrix"]
    assert matrix is not None and len(matrix) == 5
    parsed = [GroupMatrixRow.model_validate(item) for item in matrix]
    assert [row.row_type for row in parsed] == ["unit", "unit", "unit", "elimination", "total"]
    assert parsed[3].row_key == "eliminations"
    assert parsed[3].label == "Eliminasi Antarunit"
    assert parsed[3].revenue_share_pct is None and parsed[3].net_margin_pct is None
    assert parsed[4].row_key == "total_consolidated"
    assert parsed[4].label == "Total Konsolidasi"
    assert parsed[4].revenue_share_pct == "100.0"

    unit_rev_sum = sum(Decimal(row.revenue_idr or "0.00") for row in parsed[:3])
    elim_rev = Decimal(parsed[3].revenue_idr or "0.00")
    total_rev = Decimal(parsed[4].revenue_idr or "0.00")
    assert elim_rev < Decimal("0.00")
    assert unit_rev_sum + elim_rev == total_rev

    unit_ni_sum = sum(Decimal(row.net_income_idr or "0.00") for row in parsed[:3])
    elim_ni = Decimal(parsed[3].net_income_idr or "0.00")
    total_ni = Decimal(parsed[4].net_income_idr or "0.00")
    assert unit_ni_sum + elim_ni == total_ni

    unit_cash_sum = sum(Decimal(row.ending_cash_idr or "0.00") for row in parsed[:3])
    elim_cash = Decimal(parsed[3].ending_cash_idr or "0.00")
    total_cash = Decimal(parsed[4].ending_cash_idr or "0.00")
    assert unit_cash_sum + elim_cash == total_cash

    # Pengayaan read-side pada salinan publikasi lama yang belum punya row_labels / group_matrix.
    legacy = {
        **group_report,
        "comparison": {
            **group_report["comparison"],
            "neraca_3p": {
                k: v for k, v in group_report["comparison"]["neraca_3p"].items() if k != "row_labels"
            },
        },
    }
    legacy.pop("group_matrix", None)
    enriched = enrich_report_presentation(legacy)
    assert enriched["comparison"]["neraca_3p"]["row_labels"] == NERACA_ROW_LABELS
    assert enriched["group_matrix"] == matrix
