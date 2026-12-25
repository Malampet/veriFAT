"""Pengujian layanan 5 FAT, metadata is_versus, null vs nol, blocked_mismatch, dan simulasi."""

from __future__ import annotations

import time
from decimal import Decimal
from pathlib import Path

import duckdb

from engine.unit_financial_sources import _populate_direct_operating_cash_flows
from web.backend.api.schemas import GroupMatrixRow, Neraca3P, ProfitFlowStep, ReportRow
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import (
    NERACA_ROW_LABELS,
    build_publication_visuals,
    calculate,
    enrich_report_presentation,
    invalidate_report_cache,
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
    assert [sec["key"] for sec in unit_report["sections"]] == [
        "Laba_Rugi",
        "Arus_Kas",
        "Neraca",
        "Pajak",
        "Proyeksi_Kas",
    ]
    assert unit_report["group_matrix"] is None
    neraca_unit = Neraca3P.model_validate(unit_report["comparison"]["neraca_3p"])
    assert neraca_unit.row_labels == NERACA_ROW_LABELS
    assert len(neraca_unit.row_labels) == 13
    assert set(neraca_unit.row_labels) == set(neraca_unit.rows)

    group_report = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "quarterly", "2026-09")
    matrix = group_report["group_matrix"]
    assert matrix is not None and len(matrix) == 6
    parsed = [GroupMatrixRow.model_validate(item) for item in matrix]
    assert [row.row_type for row in parsed] == ["unit", "unit", "unit", "unit", "elimination", "total"]
    assert parsed[4].row_key == "eliminations"
    assert parsed[4].label == "Eliminasi Antarunit"
    assert parsed[4].revenue_share_pct is None and parsed[4].net_margin_pct is None
    assert parsed[5].row_key == "total_consolidated"
    assert parsed[5].label == "Total Konsolidasi"
    assert parsed[5].revenue_share_pct == "100.0"

    unit_rev_sum = sum(Decimal(row.revenue_idr or "0.00") for row in parsed[:4])
    elim_rev = Decimal(parsed[4].revenue_idr or "0.00")
    total_rev = Decimal(parsed[5].revenue_idr or "0.00")
    assert elim_rev < Decimal("0.00")
    assert unit_rev_sum + elim_rev == total_rev

    unit_ni_sum = sum(Decimal(row.net_income_idr or "0.00") for row in parsed[:4])
    elim_ni = Decimal(parsed[4].net_income_idr or "0.00")
    total_ni = Decimal(parsed[5].net_income_idr or "0.00")
    assert unit_ni_sum + elim_ni == total_ni

    unit_cash_sum = sum(Decimal(row.ending_cash_idr or "0.00") for row in parsed[:4])
    elim_cash = Decimal(parsed[4].ending_cash_idr or "0.00")
    total_cash = Decimal(parsed[5].ending_cash_idr or "0.00")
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


def test_direct_cash_flow_derivation_zero_na_and_explicit_override(isolated_db: Path):
    for ent, period in (
        ("bu_01_fnb", "2026-11"),
        ("bu_04_coffee", "2026-11"),
        ("bu_04_coffee_selatan", "2026-11"),
        (COMPANY_ID, "2026-11"),
        (COMPANY_ID, "2026-12"),
    ):
        rep = calculate(ROOT, isolated_db, COMPANY_ID, ent, "monthly", period)
        ak = next(s for s in rep["sections"] if s["key"] == "Arus_Kas")
        rows = {r["key"]: r["value"] for r in ak["rows"]}
        for k in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-TAXWC", "CF-CFO"):
            assert rows[k] is not None and rows[k] != "n.a.", f"{ent} {period} {k} kosong"
        lhs = sum(Decimal(rows[k]) for k in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-TAXWC"))
        assert lhs == Decimal(rows["CF-CFO"]), f"{ent} {period} selisih arus kas {lhs} vs {rows['CF-CFO']}"

    # Jika buku sumber sudah mencatat CF-HPP & CF-OPEX eksplisit, nilai sumber wajib dipertahankan.
    metrics = {
        "GRP-5000": Decimal("500.00"),
        "GRP-6100": Decimal("200.00"),
        "CF-IN": Decimal("900.00"),
        "CF-HPP": Decimal("-420.00"),
        "CF-OPEX": Decimal("-180.00"),
        "CF-TAXWC": Decimal("-50.00"),
        "CF-CFO": Decimal("250.00"),
    }
    raw_ledger = {"CF-HPP": Decimal("-420.00"), "CF-OPEX": Decimal("-180.00")}
    _populate_direct_operating_cash_flows(metrics, raw_ledger)
    assert metrics["CF-HPP"] == Decimal("-420.00")
    assert metrics["CF-OPEX"] == Decimal("-180.00")
    assert metrics["CF-TAXWC"] == Decimal("-50.00")


def test_branch_parent_group_matrix_and_report_cache_speed(isolated_db: Path):
    invalidate_report_cache()
    t0 = time.perf_counter()
    group_cold = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "monthly", "2026-11")
    cold_ms = (time.perf_counter() - t0) * 1000.0

    t1 = time.perf_counter()
    group_warm = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "monthly", "2026-11")
    warm_ms = (time.perf_counter() - t1) * 1000.0

    assert group_warm == group_cold
    assert cold_ms < 2500.0, f"Konsolidasi cold terlalu lambat: {cold_ms:.1f} ms"
    assert warm_ms < 100.0, f"Cache warm terlalu lambat: {warm_ms:.1f} ms"

    coffee = calculate(ROOT, isolated_db, COMPANY_ID, "bu_04_coffee", "monthly", "2026-11")
    assert coffee["group_matrix"] is not None
    parsed = [GroupMatrixRow.model_validate(item) for item in coffee["group_matrix"]]
    assert all(r.revenue_idr is not None and r.net_income_idr is not None and r.ending_cash_idr is not None for r in parsed)
    lr = {r["key"]: r["value"] for r in next(s for s in coffee["sections"] if s["key"] == "Laba_Rugi")["rows"]}
    ak = {r["key"]: r["value"] for r in next(s for s in coffee["sections"] if s["key"] == "Arus_Kas")["rows"]}
    total_row = parsed[-1]
    assert total_row.row_type == "total"
    assert total_row.revenue_idr == lr["GRP-4100"]
    assert total_row.net_income_idr == lr["GRP-NI"]
    assert total_row.ending_cash_idr == ak["CF-END"]

    # Mutasi pada salinan yang dikembalikan tidak boleh mencemari cache.
    group_warm["status"] = "corrupted"
    recheck = calculate(ROOT, isolated_db, COMPANY_ID, COMPANY_ID, "monthly", "2026-11")
    assert recheck["status"] == "ready"
    invalidate_report_cache()


def test_analyst_tables_working_capital_capex_and_branch_cleanliness(isolated_db: Path):
    from engine.unit_financial_sources import amounts

    for ent, cyc, per in (
        ("bu_01_fnb", "monthly", "2026-11"),
        ("bu_04_coffee", "monthly", "2026-11"),
        (COMPANY_ID, "monthly", "2026-11"),
        (COMPANY_ID, "quarterly", "2026-09"),
    ):
        rep = calculate(ROOT, isolated_db, COMPANY_ID, ent, cyc, per)
        tables = {t["title"]: t for t in rep["analyst_tables"]}
        assert "Atribusi harga, volume, dan bauran" not in tables
        assert all(len(t["rows"]) > 0 for t in tables.values())

        wc = tables["Modal kerja dan belanja modal"]
        assert wc["columns"] == ["Unit", "Pos", "Satuan", "Aktual", "Anggaran", "Prakiraan"]
        wc_pos = {r[1] for r in wc["rows"]}
        assert "Days Sales Outstanding" in wc_pos
        assert "Days Inventory Outstanding" in wc_pos
        assert "Days Payable Outstanding" in wc_pos
        assert "Total Belanja Modal (CapEx)" in wc_pos
        for r in wc["rows"]:
            assert r[3] is not None and r[4] is not None and r[5] is not None, f"Nilai kosong pada {ent} {cyc} {per}: {r}"

        acc = tables["Akurasi prakiraan"]
        assert acc["columns"] == ["Unit", "Metode", "Bulan histori", "R2", "MAPE uji balik (%)"]
        assert all(cell is not None for r in acc["rows"] for cell in r)

    # Cabang pnl_cash_only tetap menampilkan Realisasi terhadap anggaran & nol tabel kosong.
    selatan = calculate(ROOT, isolated_db, COMPANY_ID, "bu_04_coffee_selatan", "monthly", "2026-11")
    sel_tables = {t["title"]: t for t in selatan["analyst_tables"]}
    assert all(len(t["rows"]) > 0 for t in sel_tables.values())
    assert "Realisasi terhadap anggaran" in sel_tables
    assert all(cell is not None for r in sel_tables["Realisasi terhadap anggaran"]["rows"] for cell in r)

    # Nilai eksplisit WC-DSO di buku sumber tetap diprioritaskan.
    override_m = amounts(
        {
            "GRP-1120": Decimal("100.00"),
            "GRP-4100": Decimal("300.00"),
            "WC-DSO": Decimal("12.50"),
        },
        "actual",
    )
    assert override_m["WC-DSO"] == Decimal("12.50")


def test_resolve_as_of_date_uses_wib_today_without_demo_csv(tmp_path: Path):
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from web.backend.services.financial_reports import _resolve_as_of_date

    expected = datetime.now(ZoneInfo("Asia/Jakarta")).date()
    got = _resolve_as_of_date(tmp_path, tmp_path / "production.duckdb")
    assert got == expected


def test_sub_consolidate_dec_2026_mtd_25_31_keeps_to1_and_to4_balanced(
    isolated_db: Path,
    monkeypatch,
):
    from datetime import date

    import web.backend.services.financial_reports as fr

    monkeypatch.setattr(fr, "_resolve_as_of_date", lambda root, db_path: date(2026, 12, 25))
    invalidate_report_cache()

    for entity_id in ("bu_04_coffee", COMPANY_ID):
        rep = calculate(ROOT, isolated_db, COMPANY_ID, entity_id, "monthly", "2026-12")
        assert rep["status"] == "ready", (entity_id, rep["status"], rep["checks"])
        assert rep["ready"] is True
        to_checks = [c for c in rep["checks"] if str(c.get("code", "")).startswith("TO-")]
        for chk in to_checks:
            assert chk["passed"] is True, (entity_id, chk)
            assert chk["diff_idr"] == "0.00", (entity_id, chk)
        assert all(c["passed"] is True and c["diff_idr"] == "0.00" for c in rep["checks"])

    # Pastikan fungsi _sub_consolidate_month menyerap delta_ni tanpa merusak TO-4.
    non_full = fr._sub_consolidate_month(
        {
            "GRP-4100": Decimal("100.00"),
            "GRP-5000": Decimal("40.00"),
            "GRP-GP": Decimal("60.00"),
            "GRP-6100": Decimal("20.00"),
            "GRP-EBIT": Decimal("40.00"),
            "GRP-7100": Decimal("8.80"),
            "GRP-NI": Decimal("31.21"),
            "CF-END": Decimal("50.00"),
            "BS-CASH": Decimal("50.00"),
            "BS-CA": Decimal("80.00"),
            "BS-TA": Decimal("100.00"),
            "BS-TL": Decimal("30.00"),
            "BS-EQ": Decimal("70.00"),
            "GRP-3100": Decimal("20.00"),
            "GRP-3200": Decimal("18.80"),
            "BS-RE": Decimal("18.80"),
            "GRP-3300": Decimal("31.20"),
            "BS-TLE": Decimal("100.00"),
        },
        [
            {"GRP-NI": Decimal("31.21"), "CF-END": Decimal("50.00")},
        ],
        all_children_full_5_fat=False,
    )
    assert non_full["GRP-NI"] == non_full["GRP-3300"]
    assert non_full["BS-TA"] == non_full["BS-TL"] + non_full["BS-EQ"]
    assert non_full["BS-TA"] == non_full["BS-TLE"]
    assert non_full["GRP-3100"] + non_full["GRP-3200"] + non_full["GRP-3300"] == non_full["BS-EQ"]
