"""Pengujian backend Halaman Tren Perubahan (Opsi 3: Earnings Supplement), ekspor Excel, RBAC, dan tie-out Rp 0."""

from __future__ import annotations

import io
import time
from decimal import Decimal
from typing import Any

import pytest
from openpyxl import load_workbook

from engine.duckdb_loader import duckdb
from web.backend.services.financial_reports import invalidate_report_cache
from web.backend.services.trends_supplement import invalidate_trends_cache
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID

BASE_URL = "/api/v1/trends/earnings-supplement"
XLSX_URL = "/api/v1/trends/earnings-supplement.xlsx"
ALL_16_METRICS = [
    "revenue",
    "gross_profit",
    "cogs",
    "opex",
    "ebitda",
    "ebit",
    "net_income",
    "ocf",
    "fcf",
    "cash",
    "total_assets",
    "ar",
    "inventory",
    "ap",
    "total_liabilities",
    "total_equity",
]
BALANCE_METRICS = {"total_assets", "ar", "inventory", "ap", "total_liabilities", "total_equity"}
LOWER_IS_BETTER_METRICS = {"cogs", "opex", "ap", "total_liabilities"}


def _assert_segment_tie_out(payload: dict[str, Any]) -> None:
    totals = [Decimal(v) for v in payload["totals_idr"]]
    assert totals
    segments = payload["segments"]
    assert segments
    for idx, expected in enumerate(totals):
        seg_sum = sum((Decimal(s["values_idr"][idx]) for s in segments), Decimal("0.00"))
        assert seg_sum == expected, (
            payload["entity_id"],
            payload["cycle"],
            payload["metric"],
            payload["period_ids"][idx],
            seg_sum,
            expected,
        )
    assert payload["tie_out"]["is_balanced"] is True
    assert Decimal(payload["tie_out"]["diff_idr"]) == Decimal("0.00")


def _assert_bridge_tie_out(payload: dict[str, Any]) -> None:
    bridge = payload["bridge"]
    if not bridge["available"]:
        assert bridge["unavailable_reason"]
        return
    start = Decimal(bridge["start_idr"])
    end = Decimal(bridge["end_idr"])
    net = Decimal(bridge["net_delta_idr"])
    assert end - start == net
    factors = bridge["factors"]
    non_other = [f for f in factors if not f["is_other"]]
    others = [f for f in factors if f["is_other"]]
    assert len(non_other) <= 5
    assert len(others) <= 1
    delta_sum = sum((Decimal(f["delta_idr"]) for f in factors), Decimal("0.00"))
    assert start + delta_sum == end
    assert Decimal(bridge["tie_out_diff_idr"]) == Decimal("0.00")


@pytest.mark.parametrize("metric", ["revenue", "ebitda", "ebit", "ocf"])
@pytest.mark.parametrize("range_months", [3, 6, 12])
def test_group_monthly_tie_out_all_metrics_and_ranges(
    api_env: dict[str, Any],
    metric: str,
    range_months: int,
) -> None:
    admin = api_env["admin"]
    resp = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": COMPANY_ID,
            "cycle": "monthly",
            "period_id": "2026-09",
            "range_months": range_months,
            "metric": metric,
            "bridge_mode": "span",
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["entity_level"] == "group"
    assert data["segment_type_label"] == "Unit Bisnis"
    assert len(data["period_ids"]) <= range_months
    assert data["period_ids"][-1] == "2026-09"
    assert len(data["liquidity_ratios"]) == 4
    _assert_segment_tie_out(data)
    _assert_bridge_tie_out(data)
    # Pembanding YoY 2025 tidak tersedia pada seed 2026 sehingga wajib null (bukan 0 atau proxy).
    assert data["totals_row"]["yoy_change_pct"] is None
    assert data["balance_3p"]["available"] is True
    assert data["balance_3p"]["rows"]


@pytest.mark.parametrize("cycle,period_id", [("quarterly", "2026-09"), ("annual", "2026-12")])
@pytest.mark.parametrize("metric", ["revenue", "ebitda", "ebit", "ocf"])
def test_group_quarterly_and_annual_cycles(
    api_env: dict[str, Any],
    cycle: str,
    period_id: str,
    metric: str,
) -> None:
    admin = api_env["admin"]
    resp = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": COMPANY_ID,
            "cycle": cycle,
            "period_id": period_id,
            "metric": metric,
            "bridge_mode": "budget",
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["cycle"] == cycle
    assert data["period_id"] == period_id
    _assert_segment_tie_out(data)
    _assert_bridge_tie_out(data)


@pytest.mark.parametrize("bridge_mode", ["span", "mom", "budget"])
def test_unit_branch_and_pnl_cash_only_behavior(
    api_env: dict[str, Any],
    bridge_mode: str,
) -> None:
    admin = api_env["admin"]
    # Unit bercabang (bu_04_coffee)
    coffee = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": "bu_04_coffee",
            "cycle": "monthly",
            "period_id": "2026-09",
            "range_months": 6,
            "metric": "revenue",
            "bridge_mode": bridge_mode,
        },
    )
    assert coffee.status_code == 200, coffee.text
    cdata = coffee.json()
    assert cdata["segment_type_label"] == "Cabang"
    assert {s["entity_id"] for s in cdata["segments"] if not s["is_elimination"]} == {
        "bu_04_coffee_pusat",
        "bu_04_coffee_selatan",
    }
    _assert_segment_tie_out(cdata)
    _assert_bridge_tie_out(cdata)

    # Unit tunggal (bu_01_fnb dan bu_02_retail)
    for eid in ("bu_01_fnb", "bu_02_retail"):
        for metric in ("revenue", "ebitda", "ebit", "ocf"):
            unit_resp = admin.get(
                BASE_URL,
                params={
                    "company_id": COMPANY_ID,
                    "entity_id": eid,
                    "cycle": "monthly",
                    "period_id": "2026-09",
                    "range_months": 6,
                    "metric": metric,
                    "bridge_mode": bridge_mode,
                },
            )
            assert unit_resp.status_code == 200, unit_resp.text
            udata = unit_resp.json()
            assert udata["segment_type_label"] == "Pos Akun"
            _assert_segment_tie_out(udata)
            _assert_bridge_tie_out(udata)

    # Cabang pnl_cash_only (bu_04_coffee_selatan): tanpa 500, Neraca 3P unavailable, rasio neraca n.a.
    sel = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": "bu_04_coffee_selatan",
            "cycle": "monthly",
            "period_id": "2026-09",
            "range_months": 6,
            "metric": "ebitda",
            "bridge_mode": bridge_mode,
        },
    )
    assert sel.status_code == 200, sel.text
    sdata = sel.json()
    assert sdata["reporting_scope"] == "pnl_cash_only"
    assert sdata["balance_3p"]["available"] is False
    assert sdata["balance_3p"]["rows"] == []
    assert sdata["balance_3p"]["unavailable_reason"]
    ratios = {r["key"]: r for r in sdata["liquidity_ratios"]}
    assert ratios["current_ratio"]["value_display"] == "n.a."
    assert ratios["current_ratio"]["status_tone"] == "neutral"
    assert ratios["debt_to_equity"]["value_display"] == "n.a."
    assert ratios["debt_to_equity"]["status_tone"] == "neutral"
    _assert_segment_tie_out(sdata)
    _assert_bridge_tie_out(sdata)


def test_trends_rbac_validation_demo_and_xlsx_export(
    api_env: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    admin = api_env["admin"]
    analyst_fnb = api_env["analyst_fnb"]
    anon = api_env["anon"]

    # RBAC: analis bu_01_fnb boleh baca unitnya, ditolak 403 untuk unit lain/grup.
    assert (
        analyst_fnb.get(
            BASE_URL,
            params={"company_id": COMPANY_ID, "entity_id": "bu_01_fnb", "cycle": "monthly", "period_id": "2026-09"},
        ).status_code
        == 200
    )
    assert (
        analyst_fnb.get(
            BASE_URL,
            params={"company_id": COMPANY_ID, "entity_id": "bu_02_retail", "cycle": "monthly", "period_id": "2026-09"},
        ).status_code
        == 403
    )
    assert (
        analyst_fnb.get(
            XLSX_URL,
            params={"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "period_id": "2026-09"},
        ).status_code
        == 403
    )

    # Validasi siklus vs bulan penutup, range_months, metric, bridge_mode
    for bad_params in (
        {"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "quarterly", "period_id": "2026-08"},
        {"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "annual", "period_id": "2026-09"},
        {"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "range_months": 5},
        {"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "metric": "net_margin"},
        {"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "bridge_mode": "invalid"},
    ):
        assert admin.get(BASE_URL, params=bad_params).status_code == 422, bad_params

    # Mode Demo: GET JSON & XLSX mengembalikan HTTP 200.
    demo_login = anon.post("/api/v1/auth/demo-login", json={"role": "cfo"})
    assert demo_login.status_code == 200, demo_login.text
    demo_hdr = {"Authorization": f"Bearer {demo_login.json()['access_token']}"}
    demo_json = anon.get(
        BASE_URL,
        headers=demo_hdr,
        params={"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "period_id": "2026-09"},
    )
    assert demo_json.status_code == 200, demo_json.text
    demo_xlsx = anon.get(
        XLSX_URL,
        headers=demo_hdr,
        params={"company_id": COMPANY_ID, "entity_id": COMPANY_ID, "cycle": "monthly", "period_id": "2026-09"},
    )
    assert demo_xlsx.status_code == 200, demo_xlsx.text
    assert "spreadsheetml.sheet" in demo_xlsx.headers["content-type"]

    wb = load_workbook(io.BytesIO(demo_xlsx.content))
    assert wb.sheetnames == [
        "1_Ringkasan_Tren",
        "2_Suplemen_Segmen",
        "3_Jembatan_Pendorong",
        "4_Neraca_3P_Pendukung",
    ]
    assert wb["2_Suplemen_Segmen"].max_row >= 5


def test_all_16_metrics_tie_out_group_unit_and_pnl_cash_only(api_env: dict[str, Any]) -> None:
    admin = api_env["admin"]
    for metric in ALL_16_METRICS:
        # 1. Konsolidasi Grup
        g_resp = admin.get(
            BASE_URL,
            params={
                "company_id": COMPANY_ID,
                "entity_id": COMPANY_ID,
                "cycle": "monthly",
                "period_id": "2026-09",
                "range_months": 6,
                "metric": metric,
                "bridge_mode": "span",
            },
        )
        assert g_resp.status_code == 200, (metric, g_resp.text)
        g_data = g_resp.json()
        assert g_data["metric"] == metric
        assert g_data["metric_available"] is True
        assert g_data["metric_unavailable_reason"] is None
        assert g_data["higher_better"] is (metric not in LOWER_IS_BETTER_METRICS)
        assert g_data["metric_group"] in {"laba_rugi", "arus_kas", "neraca"}
        _assert_segment_tie_out(g_data)
        _assert_bridge_tie_out(g_data)

        # 2. Unit tunggal (bu_01_fnb)
        u_resp = admin.get(
            BASE_URL,
            params={
                "company_id": COMPANY_ID,
                "entity_id": "bu_01_fnb",
                "cycle": "monthly",
                "period_id": "2026-09",
                "range_months": 6,
                "metric": metric,
                "bridge_mode": "mom",
            },
        )
        assert u_resp.status_code == 200, (metric, u_resp.text)
        u_data = u_resp.json()
        assert u_data["metric_available"] is True
        _assert_segment_tie_out(u_data)
        _assert_bridge_tie_out(u_data)

        # 3. Cabang pnl_cash_only (bu_04_coffee_selatan)
        c_resp = admin.get(
            BASE_URL,
            params={
                "company_id": COMPANY_ID,
                "entity_id": "bu_04_coffee_selatan",
                "cycle": "monthly",
                "period_id": "2026-09",
                "range_months": 6,
                "metric": metric,
                "bridge_mode": "span",
            },
        )
        assert c_resp.status_code == 200, (metric, c_resp.text)
        c_data = c_resp.json()
        if metric in BALANCE_METRICS:
            assert c_data["metric_available"] is False
            assert c_data["metric_unavailable_reason"]
            assert c_data["segments"] == []
            assert c_data["bridge"]["available"] is False
        else:
            assert c_data["metric_available"] is True
            _assert_segment_tie_out(c_data)
            _assert_bridge_tie_out(c_data)

    # 4. Unit bercabang (bu_04_coffee) dengan pos Neraca (total_assets) tetap seimbang Rp 0.
    coffee_bs = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": "bu_04_coffee",
            "cycle": "monthly",
            "period_id": "2026-09",
            "range_months": 6,
            "metric": "total_assets",
            "bridge_mode": "span",
        },
    )
    assert coffee_bs.status_code == 200, coffee_bs.text
    coffee_data = coffee_bs.json()
    assert coffee_data["metric_available"] is True
    _assert_segment_tie_out(coffee_data)
    _assert_bridge_tie_out(coffee_data)


def test_trends_lru_cache_hit_faster_than_miss(api_env: dict[str, Any]) -> None:
    admin = api_env["admin"]
    params = {
        "company_id": COMPANY_ID,
        "entity_id": COMPANY_ID,
        "cycle": "monthly",
        "period_id": "2026-09",
        "range_months": 6,
        "metric": "total_assets",
        "bridge_mode": "span",
    }
    invalidate_trends_cache()
    t0 = time.perf_counter()
    first = admin.get(BASE_URL, params=params)
    miss_ms = (time.perf_counter() - t0) * 1000.0
    assert first.status_code == 200, first.text

    t1 = time.perf_counter()
    second = admin.get(BASE_URL, params=params)
    hit_ms = (time.perf_counter() - t1) * 1000.0
    assert second.status_code == 200, second.text
    assert first.json() == second.json()
    print(f"TRENDS_CACHE_TIMING miss_ms={miss_ms:.2f} hit_ms={hit_ms:.2f}")
    assert hit_ms < miss_ms


@pytest.mark.parametrize("metric", ["ocf", "revenue"])
@pytest.mark.parametrize("bridge_mode", ["span", "mom", "budget"])
def test_group_blocked_mismatch_dec_returns_null_without_fake_elimination(
    api_env: dict[str, Any],
    metric: str,
    bridge_mode: str,
) -> None:
    db_path = api_env["db"]
    with duckdb.connect(str(db_path)) as conn:
        conn.execute(
            """
            UPDATE fact_ledger_monthly
            SET amount_decimal = amount_decimal + 5000000.00
            WHERE entity_id = 'bu_02_retail'
              AND period_id = '2026-12'
              AND group_account_code = 'GRP-4900'
              AND basis_type = 'actual'
            """
        )
    invalidate_report_cache()
    invalidate_trends_cache()

    admin = api_env["admin"]
    resp = admin.get(
        BASE_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": COMPANY_ID,
            "cycle": "monthly",
            "period_id": "2026-12",
            "range_months": 12,
            "metric": metric,
            "bridge_mode": bridge_mode,
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["period_ids"][-1] == "2026-12"
    assert data["totals_idr"][-1] is None
    assert data["totals_row"]["values_idr"][-1] is None
    assert data["span_change_idr"] is None
    assert data["span_change_pct"] is None
    assert data["totals_row"]["prior_change_pct"] is None
    assert data["totals_row"]["span_change_pct"] is None

    # Pastikan tidak ada baris Eliminasi Antarunit semu pada indeks tertahan.
    elims = [s for s in data["segments"] if s["is_elimination"]]
    for el in elims:
        assert el["values_idr"][-1] is None

    # Pastikan jembatan nonaktif dengan alasan konsolidasi tertahan.
    bridge = data["bridge"]
    assert bridge["available"] is False
    assert bridge["net_delta_idr"] is None
    assert bridge["factors"] == []
    assert "tertahan" in (bridge["unavailable_reason"] or "").lower()

    # Pastikan Jan sampai Nov tetap memiliki angka konsolidasi dan seimbang Rp 0.
    non_elim = [s for s in data["segments"] if not s["is_elimination"]]
    assert non_elim
    for idx, pid in enumerate(data["period_ids"][:-1]):
        expected = data["totals_idr"][idx]
        assert expected is not None, pid
        seg_sum = sum((Decimal(s["values_idr"][idx]) for s in data["segments"]), Decimal("0.00"))
        assert seg_sum == Decimal(expected), (metric, pid, seg_sum, expected)
    assert data["tie_out"]["is_balanced"] is True
    assert Decimal(data["tie_out"]["diff_idr"]) == Decimal("0.00")

    # Ekspor Excel tetap berjalan bersih tanpa crash pada nilai None.
    xlsx_resp = admin.get(
        XLSX_URL,
        params={
            "company_id": COMPANY_ID,
            "entity_id": COMPANY_ID,
            "cycle": "monthly",
            "period_id": "2026-12",
            "range_months": 12,
            "metric": metric,
            "bridge_mode": bridge_mode,
        },
    )
    assert xlsx_resp.status_code == 200, xlsx_resp.text
    wb = load_workbook(io.BytesIO(xlsx_resp.content))
    assert "2_Suplemen_Segmen" in wb.sheetnames
    assert "3_Jembatan_Pendorong" in wb.sheetnames
