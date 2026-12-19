"""Layanan perencanaan anggaran dan prakiraan bergulir (hibrida 3 metode, 4 pendorong berskor, 3 skenario)."""

from __future__ import annotations

import calendar
import json
import re
import uuid
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

import duckdb

from engine import format_money, resolve_entity_dir
from engine.fpa_analytics_engine import (
    _fit_holt_winters_seasonal,
    _fit_linear_trend,
    _fit_moving_average_3m,
)
from engine.unit_financial_sources import read_period_sources
from web.backend.services.common import (
    digest,
    load_entity_profiles,
    load_group_rules,
    pack,
)
from web.backend.services.duckdb_snapshot import invalidate_file_sha256_cache

SCENARIO_KEY_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,47}$")

AVAILABLE_FISCAL_YEARS_BASE: tuple[int, ...] = (2025, 2026, 2027, 2028)

BUDGET_METHOD_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "key": "driver_based",
        "label": "Driver-Based Budgeting",
        "score": 94,
        "recommended": True,
        "summary": "Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha.",
    },
    {
        "key": "incremental",
        "label": "Incremental Budgeting",
        "score": 86,
        "recommended": False,
        "summary": "Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi.",
    },
    {
        "key": "zero_based",
        "label": "Zero-Based Budgeting (ZBB)",
        "score": 84,
        "recommended": False,
        "summary": "Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi.",
    },
    {
        "key": "flexible",
        "label": "Flexible Budgeting",
        "score": 81,
        "recommended": False,
        "summary": "Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan.",
    },
)

FORECAST_METHOD_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "key": "driver_based",
        "label": "Driver-Based Rolling Forecast",
        "score": 95,
        "recommended": True,
        "summary": "Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor.",
    },
    {
        "key": "holt_winters",
        "label": "Holt-Winters Musiman",
        "score": 87,
        "recommended": False,
        "summary": "Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual.",
    },
    {
        "key": "hybrid",
        "label": "Hibrida (50% Pendorong + 50% Tren)",
        "score": 85,
        "recommended": False,
        "summary": "Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis.",
    },
    {
        "key": "linear_trend",
        "label": "Regresi Tren Linear",
        "score": 82,
        "recommended": False,
        "summary": "Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis.",
    },
    {
        "key": "moving_average_3m",
        "label": "Rata-Rata Bergerak 3 Bulan",
        "score": 79,
        "recommended": False,
        "summary": "Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat.",
    },
)

BUDGET_METHOD_KEYS: frozenset[str] = frozenset(m["key"] for m in BUDGET_METHOD_CATALOG)
FORECAST_METHOD_KEYS: frozenset[str] = frozenset(m["key"] for m in FORECAST_METHOD_CATALOG)

DEFAULT_ZBB_PACKAGES: tuple[dict[str, str], ...] = (
    {"key": "sdm_gaji", "label": "SDM & Gaji", "coa_code": "GRP-6100", "monthly_idr": "0.00", "justification": ""},
    {"key": "pemasaran", "label": "Pemasaran", "coa_code": "GRP-6200", "monthly_idr": "0.00", "justification": ""},
    {
        "key": "sewa_operasional",
        "label": "Sewa & Operasional",
        "coa_code": "GRP-6300",
        "monthly_idr": "0.00",
        "justification": "",
    },
    {"key": "umum_lainnya", "label": "Umum & Lainnya", "coa_code": "GRP-6400", "monthly_idr": "0.00", "justification": ""},
)

SCORED_DRIVER_SPECS: tuple[dict[str, Any], ...] = (
    {
        "key": "revenue_growth_pct",
        "label": "Pertumbuhan Pendapatan",
        "unit": "%",
        "impact_score": 35,
        "min_val": -30,
        "max_val": 50,
        "step": 0.5,
        "rationale": "Menyatukan dampak volume penjualan dan harga jual dalam satu angka pendapatan.",
    },
    {
        "key": "cogs_ratio_pct",
        "label": "Rasio HPP terhadap Pendapatan",
        "unit": "%",
        "impact_score": 25,
        "min_val": 10,
        "max_val": 85,
        "step": 0.5,
        "rationale": "Penentu langsung Laba Kotor dan daya tahan margin usaha.",
    },
    {
        "key": "opex_change_pct",
        "label": "Perubahan Beban Operasional",
        "unit": "%",
        "impact_score": 20,
        "min_val": -20,
        "max_val": 30,
        "step": 0.5,
        "rationale": "Mengendalikan biaya tetap dan semi-variabel penentu EBITDA dan Laba Bersih.",
    },
    {
        "key": "working_capital_days",
        "label": "Siklus Kas Bersih",
        "unit": "hari",
        "impact_score": 20,
        "min_val": -30,
        "max_val": 60,
        "step": 1,
        "rationale": "Penentu Arus Kas Operasi dan kecukupan kas terhadap Batas Aman Kas 14 Hari.",
    },
)

DEFAULT_SCENARIO_PRESETS: dict[str, dict[str, Any]] = {
    "base": {
        "scenario_name": "Skenario Dasar",
        "method": "hybrid",
        "revenue_growth_pct": "0.00",
        "volume_growth_pct": "0.00",
        "price_growth_pct": "0.00",
        "variable_cost_delta": Decimal("0.0000"),
        "fixed_cost_growth_pct": "0.00",
        "working_capital_delta_days": Decimal("0.00"),
    },
    "upside": {
        "scenario_name": "Skenario Optimis",
        "method": "driver_based",
        "revenue_growth_pct": "11.24",
        "volume_growth_pct": "8.00",
        "price_growth_pct": "3.00",
        "variable_cost_delta": Decimal("-0.0150"),
        "fixed_cost_growth_pct": "2.00",
        "working_capital_delta_days": Decimal("-3.00"),
    },
    "downside": {
        "scenario_name": "Skenario Konservatif",
        "method": "driver_based",
        "revenue_growth_pct": "-7.88",
        "volume_growth_pct": "-6.00",
        "price_growth_pct": "-2.00",
        "variable_cost_delta": Decimal("0.0150"),
        "fixed_cost_growth_pct": "-3.00",
        "working_capital_delta_days": Decimal("5.00"),
    },
}

DEFAULT_SECTOR_PRICE: dict[str, Decimal] = {
    "fnb_hospitality": Decimal("125000.00"),
    "retail_trading": Decimal("250000.00"),
    "services_b2b": Decimal("1500000.00"),
}


def _d(value: Any, default: str = "0") -> Decimal:
    if value is None or value == "":
        return Decimal(default)
    return Decimal(str(value))


def _q2(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _q4(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def _clamp(value: Decimal, lower: Decimal, upper: Decimal) -> Decimal:
    return min(max(value, lower), upper)


def _pct(num: Decimal, den: Decimal) -> str:
    if den == 0:
        return "0.00"
    return f"{_q2((num / den) * Decimal(100)):.2f}"


def _fvb_pct(current: Decimal, budget: Decimal | None) -> str | None:
    if budget is None or budget == 0:
        return None
    return f"{_q2(((current - budget) / abs(budget)) * Decimal(100)):.2f}"


def _year_periods(fiscal_year: int) -> list[str]:
    return [f"{fiscal_year}-{month:02d}" for month in range(1, 13)]


def _available_fiscal_years(fiscal_year: int) -> list[int]:
    return sorted({*AVAILABLE_FISCAL_YEARS_BASE, fiscal_year})


def _last_day_of_period(period_id: str) -> date:
    year = int(period_id[:4])
    month = int(period_id[5:7])
    return date(year, month, calendar.monthrange(year, month)[1])


def _load_unit_config(root: Path, entity_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
    folder = resolve_entity_dir(root, entity_id)
    profile = json.loads((folder / "unit_driver_profile.json").read_text(encoding="utf-8-sig"))
    coa_map = json.loads((folder / "group_coa_map.json").read_text(encoding="utf-8-sig"))
    return profile, coa_map


def _validate_scenario_key(scenario_key: str) -> str:
    cleaned = scenario_key.strip().lower()
    if not SCENARIO_KEY_RE.fullmatch(cleaned):
        raise ValueError("Kunci skenario harus huruf kecil, angka, tanda hubung, atau garis bawah.")
    return cleaned


def _resolve_cutoff_period(
    db_path: Path,
    entity_id: str,
    fiscal_year: int,
    requested: str | None,
    plan_mode: str = "forecast",
) -> str:
    if requested and requested.startswith(f"{fiscal_year}-"):
        return requested
    if plan_mode == "budget":
        return f"{fiscal_year}-01"
    with duckdb.connect(str(db_path), read_only=True) as conn:
        row = conn.execute(
            """
            SELECT MAX(period_id)
            FROM fact_ledger_monthly
            WHERE entity_id = ?
              AND basis_type = 'actual'
              AND period_id LIKE ?
            """,
            [entity_id, f"{fiscal_year}-%"],
        ).fetchone()
    if row and row[0]:
        latest = str(row[0])
        if latest == f"{fiscal_year}-12":
            return f"{fiscal_year}-09"
        return latest
    return f"{fiscal_year}-09"


def _load_unit_baselines(
    db_path: Path,
    entity_id: str,
    fiscal_year: int,
    cutoff_period: str,
    profile: dict[str, Any],
) -> dict[str, Any]:
    periods = _year_periods(fiscal_year)
    with duckdb.connect(str(db_path), read_only=True) as conn:
        history, _ = read_period_sources(conn, entity_id, f"{fiscal_year}-12")
        latest_year_row = conn.execute(
            """
            SELECT MAX(CAST(substr(period_id, 1, 4) AS INTEGER))
            FROM fact_ledger_monthly
            WHERE entity_id = ?
              AND basis_type = 'actual'
              AND regexp_full_match(period_id, '[0-9]{4}-[0-9]{2}')
            """,
            [entity_id],
        ).fetchone()
        latest_actual_year = int(latest_year_row[0]) if (latest_year_row and latest_year_row[0]) else fiscal_year

        actuals_target_year = {p: rec for p, rec in history.get("actual", {}).items() if p.startswith(f"{fiscal_year}-")}
        budgets_target_year = {p: rec for p, rec in history.get("budget", {}).items() if p.startswith(f"{fiscal_year}-")}

        if actuals_target_year:
            ref_year = fiscal_year
            ref_actuals = actuals_target_year
            ref_periods = [pid for pid in periods if pid <= cutoff_period and pid in ref_actuals]
            if not ref_periods:
                ref_periods = [pid for pid in periods if pid in ref_actuals]
        else:
            ref_year = latest_actual_year
            ref_history, _ = read_period_sources(conn, entity_id, f"{ref_year}-12")
            ref_actuals = {p: rec for p, rec in ref_history.get("actual", {}).items() if p.startswith(f"{ref_year}-")}
            ref_periods = [pid for pid in _year_periods(ref_year) if pid in ref_actuals]

        opex_rows = conn.execute(
            """
            SELECT period_id, group_account_code, SUM(amount_decimal)
            FROM fact_ledger_monthly
            WHERE entity_id = ?
              AND basis_type = 'actual'
              AND period_id LIKE ?
              AND group_account_code IN ('GRP-6100', 'GRP-6200', 'GRP-6300', 'GRP-6400', 'GRP-6900', 'GRP-4900', 'GRP-5900')
            GROUP BY 1, 2
            """,
            [entity_id, f"{ref_year}-%"],
        ).fetchall()

    locked_months = [pid for pid in periods if pid <= cutoff_period and pid in actuals_target_year]

    sum_rev = sum((_d(ref_actuals[p].get("GRP-4100")) for p in ref_periods), Decimal(0))
    sum_cogs = sum((_d(ref_actuals[p].get("GRP-5000")) for p in ref_periods), Decimal(0))
    sum_opex = sum((_d(ref_actuals[p].get("GRP-6100")) for p in ref_periods), Decimal(0))
    sum_ebit = sum((_d(ref_actuals[p].get("GRP-EBIT")) for p in ref_periods), Decimal(0))
    sum_tax = sum((_d(ref_actuals[p].get("GRP-7100")) for p in ref_periods), Decimal(0))
    sum_depr = Decimal(0)
    opex_parts: dict[str, Decimal] = {
        "GRP-6100": Decimal(0),
        "GRP-6200": Decimal(0),
        "GRP-6300": Decimal(0),
        "GRP-6400": Decimal(0),
    }
    ic_avg: dict[str, Decimal] = {"GRP-4900": Decimal(0), "GRP-5900": Decimal(0), "GRP-6900": Decimal(0)}
    for pid, gcode, amt in opex_rows:
        if pid in ref_periods:
            val = _d(amt)
            if gcode in opex_parts:
                opex_parts[gcode] += val
            if gcode == "GRP-6300":
                sum_depr += val
            if gcode in ic_avg:
                ic_avg[gcode] += val

    n_ref = Decimal(len(ref_periods) or 1)
    avg_rev = _q2(sum_rev / n_ref) if sum_rev > 0 else Decimal("500000000.00")
    avg_opex = _q2(sum_opex / n_ref) if sum_opex > 0 else Decimal("120000000.00")
    avg_depr = _q2(sum_depr / n_ref) if sum_depr > 0 else _q2(avg_opex * Decimal("0.08"))
    avg_ic = {k: _q2(v / n_ref) for k, v in ic_avg.items()}

    cost_cfg = profile.get("cost_structure", {})
    vcr_min = _d(cost_cfg.get("variable_cost_ratio_min"), "0.35")
    vcr_max = _d(cost_cfg.get("variable_cost_ratio_max"), "0.60")
    actual_vcr = _q4(sum_cogs / sum_rev) if sum_rev > 0 else _q4((vcr_min + vcr_max) / Decimal(2))

    tax_rate_pct = _q2((sum_tax / sum_ebit) * Decimal(100)) if sum_ebit > 0 else Decimal("22.00")
    tax_rate_pct = _clamp(tax_rate_pct, Decimal("0.00"), Decimal("35.00"))

    sector = str(profile.get("sector", "services_b2b"))
    default_price = DEFAULT_SECTOR_PRICE.get(sector, Decimal("250000.00"))
    default_volume = _q2(avg_rev / default_price) if default_price > 0 else Decimal("1000.00")

    last_ref = ref_periods[-1] if ref_periods else periods[0]
    last_rec = ref_actuals.get(last_ref, {})
    last_rev = _d(last_rec.get("GRP-4100"), str(avg_rev))
    last_cogs = _d(last_rec.get("GRP-5000"), str(_q2(avg_rev * actual_vcr)))
    last_ar = _d(last_rec.get("BS-AR-EXT"), str(_q2(last_rev * Decimal("0.18"))))
    last_ap = _d(last_rec.get("BS-AP-EXT"), str(_q2(last_cogs * Decimal("0.34"))))
    ar_days = _clamp(_q2((last_ar / last_rev) * Decimal(30)) if last_rev > 0 else Decimal("18.00"), Decimal("0.00"), Decimal("120.00"))
    ap_days = _clamp(_q2((last_ap / last_cogs) * Decimal(30)) if last_cogs > 0 else Decimal("25.00"), Decimal("0.00"), Decimal("120.00"))
    working_capital_days = _clamp(_q2(ar_days - ap_days), Decimal("-30.00"), Decimal("60.00"))

    peak_burn_series = [_d(ref_actuals[p].get("CF-BURN")) for p in ref_periods if ref_actuals[p].get("CF-BURN") is not None]
    recent_peak_burn = max(peak_burn_series) if peak_burn_series else _q2((avg_rev * actual_vcr + avg_opex) / Decimal(25))

    last_cash = _d(last_rec.get("CF-END"), str(_d(last_rec.get("BS-CASH"), "500000000.00")))
    opex_total_parts = sum(opex_parts.values(), Decimal(0))
    opex_shares = (
        {k: (v / opex_total_parts) for k, v in opex_parts.items()}
        if opex_total_parts > 0
        else {
            "GRP-6100": Decimal("0.55"),
            "GRP-6200": Decimal("0.20"),
            "GRP-6300": Decimal("0.08"),
            "GRP-6400": Decimal("0.17"),
        }
    )

    cash_floor_days = int(profile.get("target_criteria_defaults", {}).get("cash_floor_multiplier_peak_daily_burn", 14))
    peak_months = [int(m) for m in profile.get("seasonality_profile", {}).get("peak_months", [12])]

    return {
        "actuals": actuals_target_year,
        "budgets": budgets_target_year,
        "reference_actual_year": ref_year,
        "reference_actuals": ref_actuals,
        "reference_periods": ref_periods,
        "locked_months": locked_months,
        "avg_rev": avg_rev,
        "avg_opex": avg_opex,
        "avg_depr": avg_depr,
        "avg_ic": avg_ic,
        "opex_shares": opex_shares,
        "actual_vcr": actual_vcr,
        "tax_rate_pct": tax_rate_pct,
        "default_price": default_price,
        "default_volume": default_volume,
        "ar_days": ar_days,
        "ap_days": ap_days,
        "working_capital_days": working_capital_days,
        "last_ar": last_ar,
        "last_ap": last_ap,
        "last_cash": last_cash,
        "recent_peak_burn": recent_peak_burn,
        "cash_floor_days": cash_floor_days,
        "peak_months": peak_months,
    }


def _default_drivers(baselines: dict[str, Any], scenario_key: str) -> dict[str, str]:
    preset = DEFAULT_SCENARIO_PRESETS.get(scenario_key, DEFAULT_SCENARIO_PRESETS["base"])
    vcr = _clamp(baselines["actual_vcr"] + preset["variable_cost_delta"], Decimal("0.1000"), Decimal("0.8500"))
    cogs_ratio_pct = _q2(vcr * Decimal(100))
    wc_days = _clamp(
        _q2(baselines["working_capital_days"] + preset["working_capital_delta_days"]),
        Decimal("-30.00"),
        Decimal("60.00"),
    )
    return {
        "revenue_growth_pct": preset["revenue_growth_pct"],
        "cogs_ratio_pct": f"{cogs_ratio_pct:.2f}",
        "opex_change_pct": preset["fixed_cost_growth_pct"],
        "working_capital_days": f"{wc_days:.2f}",
        "volume": format_money(baselines["default_volume"]),
        "price": format_money(baselines["default_price"]),
        "volume_growth_pct": preset["volume_growth_pct"],
        "price_growth_pct": preset["price_growth_pct"],
        "variable_cost_ratio": f"{_q4(vcr):.4f}",
        "fixed_cost_growth_pct": preset["fixed_cost_growth_pct"],
        "tax_rate_pct": f"{_q2(baselines['tax_rate_pct']):.2f}",
        "ar_days": f"{_q2(baselines['ar_days']):.2f}",
        "ap_days": f"{_q2(baselines['ap_days']):.2f}",
        "seasonal_uplift_pct": "6.00",
        "cash_floor_days": str(baselines["cash_floor_days"]),
    }


def _merge_drivers(baselines: dict[str, Any], scenario_key: str, stored: dict[str, Any] | None) -> dict[str, str]:
    defaults = _default_drivers(baselines, scenario_key)
    if not stored:
        return defaults
    merged = dict(defaults)
    for key in defaults:
        if stored.get(key) is not None and str(stored[key]).strip() != "":
            merged[key] = str(stored[key]).strip()

    # Sinkronkan 4 indikator berskor dengan parameter internal (serta kompatibel mundur untuk kunci lama).
    has_rev_g = stored.get("revenue_growth_pct") is not None and str(stored["revenue_growth_pct"]).strip() != ""
    has_legacy_rev = (
        (stored.get("volume_growth_pct") is not None and str(stored["volume_growth_pct"]).strip() != "")
        or (stored.get("price_growth_pct") is not None and str(stored["price_growth_pct"]).strip() != "")
    )
    if has_rev_g:
        rev_g = _clamp(_q2(_d(stored["revenue_growth_pct"])), Decimal("-30.00"), Decimal("50.00"))
        merged["revenue_growth_pct"] = f"{rev_g:.2f}"
        merged["volume_growth_pct"] = f"{rev_g:.2f}"
        merged["price_growth_pct"] = "0.00"
    elif has_legacy_rev:
        vg = _d(merged["volume_growth_pct"]) / Decimal(100)
        pg = _d(merged["price_growth_pct"]) / Decimal(100)
        eff = _q2(((Decimal(1) + vg) * (Decimal(1) + pg) - Decimal(1)) * Decimal(100))
        merged["revenue_growth_pct"] = f"{_clamp(eff, Decimal('-30.00'), Decimal('50.00')):.2f}"

    has_cogs_pct = stored.get("cogs_ratio_pct") is not None and str(stored["cogs_ratio_pct"]).strip() != ""
    has_vcr = stored.get("variable_cost_ratio") is not None and str(stored["variable_cost_ratio"]).strip() != ""
    if has_cogs_pct:
        cogs_pct = _clamp(_q2(_d(stored["cogs_ratio_pct"])), Decimal("10.00"), Decimal("85.00"))
        merged["cogs_ratio_pct"] = f"{cogs_pct:.2f}"
        merged["variable_cost_ratio"] = f"{_q4(cogs_pct / Decimal(100)):.4f}"
    elif has_vcr:
        vcr_val = _clamp(_q4(_d(stored["variable_cost_ratio"])), Decimal("0.1000"), Decimal("0.8500"))
        merged["variable_cost_ratio"] = f"{vcr_val:.4f}"
        merged["cogs_ratio_pct"] = f"{_q2(vcr_val * Decimal(100)):.2f}"

    has_opex_chg = stored.get("opex_change_pct") is not None and str(stored["opex_change_pct"]).strip() != ""
    has_fixed_g = stored.get("fixed_cost_growth_pct") is not None and str(stored["fixed_cost_growth_pct"]).strip() != ""
    if has_opex_chg:
        opex_chg = _clamp(_q2(_d(stored["opex_change_pct"])), Decimal("-20.00"), Decimal("30.00"))
        merged["opex_change_pct"] = f"{opex_chg:.2f}"
        merged["fixed_cost_growth_pct"] = f"{opex_chg:.2f}"
    elif has_fixed_g:
        fixed_g = _clamp(_q2(_d(stored["fixed_cost_growth_pct"])), Decimal("-20.00"), Decimal("30.00"))
        merged["fixed_cost_growth_pct"] = f"{fixed_g:.2f}"
        merged["opex_change_pct"] = f"{fixed_g:.2f}"

    has_wc = stored.get("working_capital_days") is not None and str(stored["working_capital_days"]).strip() != ""
    has_ar_ap = (
        (stored.get("ar_days") is not None and str(stored["ar_days"]).strip() != "")
        or (stored.get("ap_days") is not None and str(stored["ap_days"]).strip() != "")
    )
    if has_wc:
        wc_days = _clamp(_q2(_d(stored["working_capital_days"])), Decimal("-30.00"), Decimal("60.00"))
        merged["working_capital_days"] = f"{wc_days:.2f}"
    elif has_ar_ap:
        wc_days = _clamp(_q2(_d(merged["ar_days"]) - _d(merged["ap_days"])), Decimal("-30.00"), Decimal("60.00"))
        merged["working_capital_days"] = f"{wc_days:.2f}"

    return merged


def _build_scored_drivers(drivers: dict[str, str]) -> list[dict[str, Any]]:
    return [
        {
            **spec,
            "value": str(drivers.get(spec["key"], "0.00")),
        }
        for spec in SCORED_DRIVER_SPECS
    ]


def _method_catalog_for_mode(plan_mode: str) -> list[dict[str, Any]]:
    src = BUDGET_METHOD_CATALOG if plan_mode == "budget" else FORECAST_METHOD_CATALOG
    return [dict(item) for item in src]


def _method_meta(plan_mode: str, method_key: str) -> dict[str, Any]:
    catalog = BUDGET_METHOD_CATALOG if plan_mode == "budget" else FORECAST_METHOD_CATALOG
    for item in catalog:
        if item["key"] == method_key:
            return dict(item)
    return dict(catalog[0])


def _normalize_method_for_mode(raw_method: str | None, plan_mode: str, fallback: str | None = None) -> str:
    raw = (raw_method or "").strip().lower()
    if plan_mode == "budget":
        if raw in BUDGET_METHOD_KEYS:
            return raw
        if raw in ("historical_growth", "historical_trend", "target_growth"):
            return "incremental"
        if fallback in BUDGET_METHOD_KEYS:
            return fallback
        return "driver_based"
    if raw in FORECAST_METHOD_KEYS:
        return raw
    if raw in ("historical_growth", "historical_trend"):
        return "linear_trend"
    if raw == "target_growth":
        return "hybrid"
    if fallback in FORECAST_METHOD_KEYS:
        return fallback
    return "driver_based"


def _default_method_config(baselines: dict[str, Any], scenario_key: str) -> dict[str, Any]:
    preset = DEFAULT_SCENARIO_PRESETS.get(scenario_key, DEFAULT_SCENARIO_PRESETS["base"])
    avg_rev = baselines["avg_rev"]
    avg_opex = baselines["avg_opex"]
    fixed_default = _q2(avg_opex * Decimal("0.65"))
    var_pct_default = (
        _clamp(_q2(((avg_opex * Decimal("0.35")) / avg_rev) * Decimal(100)), Decimal("0.00"), Decimal("50.00"))
        if avg_rev > 0
        else Decimal("8.00")
    )
    forecast_default = _normalize_method_for_mode(preset.get("method"), "forecast", fallback="driver_based")
    return {
        "budget_method": "driver_based",
        "forecast_method": forecast_default,
        "zbb_packages": [dict(pkg) for pkg in DEFAULT_ZBB_PACKAGES],
        "flexible": {
            "fixed_opex_monthly_idr": format_money(fixed_default),
            "variable_opex_pct": f"{var_pct_default:.2f}",
        },
        "incremental": {
            "revenue_uplift_pct": "5.00",
            "opex_inflation_pct": "2.00",
        },
        "zbb_total_monthly_idr": "0.00",
        "zbb_vs_hist_pct": _fvb_pct(Decimal("0.00"), avg_opex),
    }


def _merge_method_config(
    baselines: dict[str, Any],
    scenario_key: str,
    stored_config: dict[str, Any] | None,
    incoming_config: dict[str, Any] | None = None,
    *,
    plan_mode: str | None = None,
    explicit_method: str | None = None,
) -> dict[str, Any]:
    cfg = _default_method_config(baselines, scenario_key)
    for src in (stored_config, incoming_config):
        if not isinstance(src, dict):
            continue
        if src.get("budget_method") in BUDGET_METHOD_KEYS:
            cfg["budget_method"] = str(src["budget_method"])
        if src.get("forecast_method") in FORECAST_METHOD_KEYS:
            cfg["forecast_method"] = str(src["forecast_method"])
        if isinstance(src.get("zbb_packages"), list) and src["zbb_packages"]:
            by_key = {
                str(item.get("key", "")).strip(): item
                for item in src["zbb_packages"]
                if isinstance(item, dict) and str(item.get("key", "")).strip()
            }
            merged_pkgs: list[dict[str, str]] = []
            for base_pkg in DEFAULT_ZBB_PACKAGES:
                inp = by_key.get(base_pkg["key"])
                if inp:
                    amt = max(Decimal("0.00"), _q2(_d(inp.get("monthly_idr"), "0.00")))
                    merged_pkgs.append(
                        {
                            "key": base_pkg["key"],
                            "label": str(inp.get("label") or base_pkg["label"]).strip()[:80],
                            "coa_code": str(inp.get("coa_code") or base_pkg["coa_code"]).strip(),
                            "monthly_idr": format_money(amt),
                            "justification": str(inp.get("justification") or "").strip()[:180],
                        }
                    )
                else:
                    merged_pkgs.append(dict(base_pkg))
            cfg["zbb_packages"] = merged_pkgs
        if isinstance(src.get("flexible"), dict):
            fx = src["flexible"]
            if fx.get("fixed_opex_monthly_idr") is not None:
                fixed_amt = max(Decimal("0.00"), _q2(_d(fx["fixed_opex_monthly_idr"])))
                cfg["flexible"]["fixed_opex_monthly_idr"] = format_money(fixed_amt)
            if fx.get("variable_opex_pct") is not None:
                var_pct = _clamp(_q2(_d(fx["variable_opex_pct"])), Decimal("0.00"), Decimal("75.00"))
                cfg["flexible"]["variable_opex_pct"] = f"{var_pct:.2f}"
        if isinstance(src.get("incremental"), dict):
            inc = src["incremental"]
            if inc.get("revenue_uplift_pct") is not None:
                rev_u = _clamp(_q2(_d(inc["revenue_uplift_pct"])), Decimal("-50.00"), Decimal("100.00"))
                cfg["incremental"]["revenue_uplift_pct"] = f"{rev_u:.2f}"
            if inc.get("opex_inflation_pct") is not None:
                opx_i = _clamp(_q2(_d(inc["opex_inflation_pct"])), Decimal("-50.00"), Decimal("100.00"))
                cfg["incremental"]["opex_inflation_pct"] = f"{opx_i:.2f}"

    if explicit_method and plan_mode:
        if plan_mode == "budget":
            cfg["budget_method"] = _normalize_method_for_mode(explicit_method, "budget", fallback=cfg["budget_method"])
        else:
            cfg["forecast_method"] = _normalize_method_for_mode(
                explicit_method, "forecast", fallback=cfg["forecast_method"]
            )

    zbb_total = sum((_d(pkg["monthly_idr"]) for pkg in cfg["zbb_packages"]), Decimal("0.00"))
    cfg["zbb_total_monthly_idr"] = format_money(_q2(zbb_total))
    cfg["zbb_vs_hist_pct"] = _fvb_pct(_q2(zbb_total), baselines["avg_opex"])
    return cfg


def _build_fvb_summary(rows: list[dict[str, Any]]) -> dict[str, str | None]:
    tot_rev = sum((_d(r["revenue_idr"]) for r in rows), Decimal(0))
    tot_ni = sum((_d(r["net_income_idr"]) for r in rows), Decimal(0))
    b_revs = [_d(r["budget_revenue_idr"]) for r in rows if r.get("budget_revenue_idr") is not None]
    b_nis = [_d(r["budget_net_income_idr"]) for r in rows if r.get("budget_net_income_idr") is not None]
    budget_rev = sum(b_revs, Decimal(0)) if len(b_revs) == len(rows) and rows else None
    budget_ni = sum(b_nis, Decimal(0)) if len(b_nis) == len(rows) and rows else None
    return {
        "budget_revenue_idr": format_money(budget_rev) if budget_rev is not None else None,
        "budget_net_income_idr": format_money(budget_ni) if budget_ni is not None else None,
        "fvb_revenue_pct": _fvb_pct(tot_rev, budget_rev),
        "fvb_net_income_pct": _fvb_pct(tot_ni, budget_ni),
    }


def _build_quarters(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    quarters: list[dict[str, Any]] = []
    for q_idx in range(4):
        chunk = rows[q_idx * 3 : (q_idx + 1) * 3]
        if not chunk:
            continue
        rev = sum((_d(m["revenue_idr"]) for m in chunk), Decimal(0))
        cogs = sum((_d(m["cogs_idr"]) for m in chunk), Decimal(0))
        gp = _q2(rev - cogs)
        opex = sum((_d(m["opex_idr"]) for m in chunk), Decimal(0))
        ebitda = sum((_d(m["ebitda_idr"]) for m in chunk), Decimal(0))
        tax = sum((_d(m["tax_idr"]) for m in chunk), Decimal(0))
        ni = sum((_d(m["net_income_idr"]) for m in chunk), Decimal(0))
        end_cash = _d(chunk[-1]["ending_cash_idr"])
        floor_14d = _d(chunk[-1]["cash_floor_14d_idr"])
        buf = _q2(end_cash - floor_14d)
        q_status = (
            "di_bawah_batas_aman"
            if any(m["cash_status"] == "di_bawah_batas_aman" for m in chunk)
            else "waspada"
            if any(m["cash_status"] == "waspada" for m in chunk)
            else "aman"
        )
        b_revs = [_d(m["budget_revenue_idr"]) for m in chunk if m.get("budget_revenue_idr") is not None]
        b_nis = [_d(m["budget_net_income_idr"]) for m in chunk if m.get("budget_net_income_idr") is not None]
        budget_rev = sum(b_revs, Decimal(0)) if len(b_revs) == len(chunk) else None
        budget_ni = sum(b_nis, Decimal(0)) if len(b_nis) == len(chunk) else None

        quarters.append(
            {
                "quarter_label": f"Q{q_idx + 1}",
                "period_ids": [m["period_id"] for m in chunk],
                "is_locked_actual": all(bool(m["is_locked_actual"]) for m in chunk),
                "revenue_idr": format_money(rev),
                "cogs_idr": format_money(cogs),
                "gross_profit_idr": format_money(gp),
                "opex_idr": format_money(opex),
                "ebitda_idr": format_money(ebitda),
                "tax_idr": format_money(tax),
                "net_income_idr": format_money(ni),
                "net_margin_pct": _pct(ni, rev),
                "ending_cash_idr": format_money(end_cash),
                "cash_floor_14d_idr": format_money(floor_14d),
                "cash_buffer_idr": format_money(buf),
                "cash_status": q_status,
                "budget_revenue_idr": format_money(budget_rev) if budget_rev is not None else None,
                "budget_net_income_idr": format_money(budget_ni) if budget_ni is not None else None,
                "fvb_revenue_pct": _fvb_pct(rev, budget_rev),
                "fvb_net_income_pct": _fvb_pct(ni, budget_ni),
            }
        )
    return quarters


def _historical_revenue_projection(
    actuals: dict[str, dict[str, Decimal]],
    ref_periods: list[str],
    horizon: int,
    *,
    use_holt_winters: bool = False,
    stat_mode: str | None = None,
) -> list[Decimal]:
    if horizon <= 0:
        return []
    series = [float(_d(actuals[p].get("GRP-4100"))) for p in ref_periods]
    if len(series) < 2:
        fallback = Decimal(str(series[0])) if series else Decimal("500000000.00")
        return [_q2(fallback) for _ in range(horizon)]
    effective_mode = stat_mode or ("holt_winters" if use_holt_winters else "linear_trend")
    if effective_mode == "moving_average_3m":
        _, preds, _ = _fit_moving_average_3m(series, horizon)
    elif effective_mode == "holt_winters" and len(series) >= 6:
        _, preds, _ = _fit_holt_winters_seasonal(
            series,
            horizon,
            "holt_winters_additive",
            seasonal_periods=min(4, len(series) // 2),
        )
    elif len(series) >= 3:
        _, preds, _ = _fit_linear_trend(series, horizon)
    else:
        _, preds, _ = _fit_moving_average_3m(series, horizon)
    return [_q2(max(Decimal("0.00"), Decimal(str(val)))) for val in preds]


def _compute_scenario_projection(
    *,
    fiscal_year: int,
    cutoff_period: str,
    plan_mode: str,
    scenario_key: str,
    scenario_name: str,
    method: str,
    drivers: dict[str, str],
    overrides: dict[str, dict[str, Any]],
    baselines: dict[str, Any],
    meta: dict[str, Any],
    method_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    periods = _year_periods(fiscal_year)
    actuals = baselines["actuals"]
    budgets = baselines["budgets"]
    peak_months = set(baselines["peak_months"])
    ref_year = baselines["reference_actual_year"]
    ref_actuals = baselines["reference_actuals"]

    resolved_cfg = (
        method_config
        if method_config is not None
        else _merge_method_config(
            baselines,
            scenario_key,
            meta.get("method_config"),
            plan_mode=plan_mode,
            explicit_method=method,
        )
    )
    active_method = (
        resolved_cfg["budget_method"] if plan_mode == "budget" else resolved_cfg["forecast_method"]
    )
    method_info = _method_meta(plan_mode, active_method)

    rev_growth = _d(drivers["revenue_growth_pct"]) / Decimal(100)
    vcr = _d(drivers["cogs_ratio_pct"]) / Decimal(100)
    opex_chg = _d(drivers["opex_change_pct"]) / Decimal(100)
    wc_days = _d(drivers["working_capital_days"])
    tax_rate = _d(drivers["tax_rate_pct"]) / Decimal(100)
    seasonal_uplift = _d(drivers["seasonal_uplift_pct"]) / Decimal(100)
    cash_floor_days = int(_d(drivers.get("cash_floor_days", baselines["cash_floor_days"])))

    base_monthly_rev = _q2(baselines["avg_rev"] * (Decimal(1) + rev_growth))
    base_monthly_opex = _q2(baselines["avg_opex"] * (Decimal(1) + opex_chg))
    avg_depr = baselines["avg_depr"]

    zbb_monthly_opex = _q2(_d(resolved_cfg["zbb_total_monthly_idr"]))
    flex_fixed_opex = _q2(_d(resolved_cfg["flexible"]["fixed_opex_monthly_idr"]))
    flex_var_opex_ratio = _d(resolved_cfg["flexible"]["variable_opex_pct"]) / Decimal(100)
    inc_rev_ratio = _d(resolved_cfg["incremental"]["revenue_uplift_pct"]) / Decimal(100)
    inc_opex_ratio = _d(resolved_cfg["incremental"]["opex_inflation_pct"]) / Decimal(100)

    editable_periods = (
        periods
        if plan_mode == "budget"
        else [p for p in periods if p > cutoff_period or p not in actuals]
    )
    stat_mode = (
        "holt_winters"
        if active_method == "holt_winters"
        else "moving_average_3m"
        if active_method == "moving_average_3m"
        else "linear_trend"
    )
    hist_preds = _historical_revenue_projection(
        baselines["reference_actuals"],
        baselines["reference_periods"],
        len(editable_periods),
        stat_mode=stat_mode,
    )
    hist_by_period = dict(zip(editable_periods, hist_preds, strict=False))

    running_cash = baselines["last_cash"]
    prev_net_wc = _q2(baselines["last_ar"] - baselines["last_ap"])

    rows: list[dict[str, Any]] = []
    locked_count = 0
    forecast_count = 0

    for idx, pid in enumerate(periods, start=1):
        is_peak = idx in peak_months
        seasonal_factor = Decimal(1) + seasonal_uplift if is_peak else Decimal(1)
        ov = overrides.get(pid) or {}

        if active_method == "incremental":
            ref_pid = f"{ref_year}-{idx:02d}"
            ref_rec = ref_actuals.get(ref_pid, {})
            ref_m_rev = _d(ref_rec.get("GRP-4100"), str(baselines["avg_rev"]))
            ref_m_opex = _d(ref_rec.get("GRP-6100"), str(baselines["avg_opex"]))
            calc_rev = _q2(ref_m_rev * (Decimal(1) + inc_rev_ratio) * (Decimal(1) + rev_growth))
            calc_opex = _q2(ref_m_opex * (Decimal(1) + inc_opex_ratio) * (Decimal(1) + opex_chg))
        elif active_method == "zero_based":
            calc_rev = _q2(base_monthly_rev * seasonal_factor)
            calc_opex = zbb_monthly_opex
        elif active_method == "flexible":
            calc_rev = _q2(base_monthly_rev * seasonal_factor)
            calc_opex = _q2(flex_fixed_opex + (calc_rev * flex_var_opex_ratio))
        elif active_method in ("holt_winters", "linear_trend", "moving_average_3m") and pid in hist_by_period:
            peak_mult = Decimal(1) if active_method == "holt_winters" else seasonal_factor
            calc_rev = _q2(hist_by_period[pid] * (Decimal(1) + rev_growth) * peak_mult)
            calc_opex = _q2(base_monthly_opex)
        elif active_method == "hybrid" and pid in hist_by_period:
            blended = (
                base_monthly_rev * seasonal_factor + hist_by_period[pid] * (Decimal(1) + rev_growth)
            ) / Decimal(2)
            calc_rev = _q2(blended)
            calc_opex = _q2(base_monthly_opex)
        else:
            calc_rev = _q2(base_monthly_rev * seasonal_factor)
            calc_opex = _q2(base_monthly_opex)

        planned_rev = _q2(_d(ov["revenue_idr"])) if ov.get("revenue_idr") is not None else calc_rev
        if active_method == "flexible" and ov.get("revenue_idr") is not None and ov.get("opex_idr") is None:
            calc_opex = _q2(flex_fixed_opex + (planned_rev * flex_var_opex_ratio))
        calc_cogs = _q2(planned_rev * vcr)
        planned_cogs = _q2(_d(ov["cogs_idr"])) if ov.get("cogs_idr") is not None else calc_cogs
        planned_opex = _q2(_d(ov["opex_idr"])) if ov.get("opex_idr") is not None else calc_opex
        planned_ebit = _q2(planned_rev - planned_cogs - planned_opex)
        if ov.get("tax_idr") is not None:
            planned_tax = _q2(_d(ov["tax_idr"]))
        else:
            planned_tax = _q2(max(Decimal("0.00"), planned_ebit * tax_rate))
        planned_ni = _q2(planned_ebit - planned_tax)
        capex = _q2(_d(ov["capex_idr"])) if ov.get("capex_idr") is not None else Decimal("0.00")

        is_locked = plan_mode == "forecast" and pid <= cutoff_period and pid in actuals
        if is_locked:
            locked_count += 1
            rec = actuals[pid]
            rev = _q2(_d(rec.get("GRP-4100")))
            cogs = _q2(_d(rec.get("GRP-5000")))
            gp = _q2(rev - cogs)
            opex = _q2(_d(rec.get("GRP-6100")))
            ebit = _q2(gp - opex)
            ebitda = _q2(_d(rec.get("GRP-EBITDA"), str(ebit + avg_depr)))
            tax = _q2(_d(rec.get("GRP-7100")))
            ni = _q2(ebit - tax)
            open_cash = _q2(_d(rec.get("CF-BEGIN")))
            net_cf = _q2(_d(rec.get("CF-NET")))
            end_cash = _q2(_d(rec.get("CF-END"), str(open_cash + net_cf)))
            burn = _d(rec.get("CF-BURN"), str(baselines["recent_peak_burn"]))
            cash_floor = _q2(burn * Decimal(cash_floor_days))
            cash_buffer = _q2(end_cash - cash_floor)
            running_cash = end_cash
            ar_val = _d(rec.get("BS-AR-EXT"), str(baselines["last_ar"]))
            ap_val = _d(rec.get("BS-AP-EXT"), str(baselines["last_ap"]))
            prev_net_wc = _q2(ar_val - ap_val)
            row_origin = "actual_locked"
        else:
            forecast_count += 1
            rev = planned_rev
            cogs = planned_cogs
            gp = _q2(rev - cogs)
            opex = planned_opex
            ebit = _q2(gp - opex)
            ebitda = _q2(ebit + avg_depr)
            tax = planned_tax
            ni = planned_ni

            open_cash = _q2(running_cash)
            net_wc_end = _q2(rev * wc_days / Decimal(30))
            wc_delta = _q2(net_wc_end - prev_net_wc)
            ocf = _q2(ni + avg_depr - wc_delta)
            net_cf = _q2(ocf - capex)
            end_cash = _q2(open_cash + net_cf)

            monthly_outflow = cogs + opex + tax + capex
            daily_burn = max(baselines["recent_peak_burn"], _q2((monthly_outflow / Decimal(30)) * Decimal("1.15")))
            cash_floor = _q2(daily_burn * Decimal(cash_floor_days))
            cash_buffer = _q2(end_cash - cash_floor)
            running_cash = end_cash
            prev_net_wc = net_wc_end
            row_origin = "manual_override" if ov else "forecast_active"

        if cash_buffer < Decimal("0.00"):
            cash_status = "di_bawah_batas_aman"
        elif cash_floor > Decimal("0.00") and cash_buffer < _q2(cash_floor * Decimal("0.20")):
            cash_status = "waspada"
        else:
            cash_status = "aman"

        b_rec = budgets.get(pid, {})
        budget_rev = _q2(_d(b_rec["GRP-4100"])) if "GRP-4100" in b_rec else None
        budget_ni = _q2(_d(b_rec["GRP-NI"])) if "GRP-NI" in b_rec else None

        rows.append(
            {
                "period_id": pid,
                "month_no": idx,
                "is_peak_month": is_peak,
                "is_locked_actual": is_locked,
                "row_origin": row_origin,
                "revenue_idr": format_money(rev),
                "cogs_idr": format_money(cogs),
                "gross_profit_idr": format_money(gp),
                "opex_idr": format_money(opex),
                "ebitda_idr": format_money(ebitda),
                "ebit_idr": format_money(ebit),
                "tax_idr": format_money(tax),
                "net_income_idr": format_money(ni),
                "net_margin_pct": _pct(ni, rev),
                "opening_cash_idr": format_money(open_cash),
                "net_cash_flow_idr": format_money(net_cf),
                "ending_cash_idr": format_money(end_cash),
                "cash_floor_14d_idr": format_money(cash_floor),
                "cash_buffer_idr": format_money(cash_buffer),
                "cash_status": cash_status,
                "planned_revenue_idr": format_money(planned_rev),
                "planned_cogs_idr": format_money(planned_cogs),
                "planned_opex_idr": format_money(planned_opex),
                "planned_tax_idr": format_money(planned_tax),
                "planned_net_income_idr": format_money(planned_ni),
                "budget_revenue_idr": format_money(budget_rev) if budget_rev is not None else None,
                "budget_net_income_idr": format_money(budget_ni) if budget_ni is not None else None,
                "variance_revenue_idr": format_money(_q2(rev - budget_rev)) if budget_rev is not None else None,
                "variance_net_income_idr": format_money(_q2(ni - budget_ni)) if budget_ni is not None else None,
                "fvb_revenue_pct": _fvb_pct(rev, budget_rev),
                "fvb_net_income_pct": _fvb_pct(ni, budget_ni),
            }
        )

    tot_rev = sum((_d(r["revenue_idr"]) for r in rows), Decimal(0))
    tot_cogs = sum((_d(r["cogs_idr"]) for r in rows), Decimal(0))
    tot_gp = sum((_d(r["gross_profit_idr"]) for r in rows), Decimal(0))
    tot_opex = sum((_d(r["opex_idr"]) for r in rows), Decimal(0))
    tot_ebitda = sum((_d(r["ebitda_idr"]) for r in rows), Decimal(0))
    tot_tax = sum((_d(r["tax_idr"]) for r in rows), Decimal(0))
    tot_ni = sum((_d(r["net_income_idr"]) for r in rows), Decimal(0))
    end_cash = _d(rows[-1]["ending_cash_idr"])
    min_cash = min(_d(r["ending_cash_idr"]) for r in rows)
    last_floor = _d(rows[-1]["cash_floor_14d_idr"])
    last_buffer = _q2(end_cash - last_floor)
    summary_status = (
        "di_bawah_batas_aman"
        if any(r["cash_status"] == "di_bawah_batas_aman" for r in rows)
        else "waspada"
        if any(r["cash_status"] == "waspada" for r in rows)
        else "aman"
    )
    fvb_summary = _build_fvb_summary(rows)
    quarters = _build_quarters(rows)

    return {
        "id": meta.get("id"),
        "scenario_key": scenario_key,
        "scenario_name": scenario_name,
        "method": active_method,
        "active_method": active_method,
        "method_label": method_info["label"],
        "method_score": int(method_info["score"]),
        "method_config": resolved_cfg,
        "status": meta.get("status", "draft"),
        "revision": int(meta.get("revision", 1)),
        "cutoff_period": cutoff_period,
        "updated_by": meta.get("updated_by", "system"),
        "updated_at": meta.get("updated_at"),
        "drivers": drivers,
        "scored_drivers": _build_scored_drivers(drivers),
        "overrides": overrides,
        "summary": {
            "active_method": active_method,
            "method_label": method_info["label"],
            "annual_revenue_idr": format_money(tot_rev),
            "annual_cogs_idr": format_money(tot_cogs),
            "annual_gross_profit_idr": format_money(tot_gp),
            "annual_opex_idr": format_money(tot_opex),
            "annual_ebitda_idr": format_money(tot_ebitda),
            "annual_tax_idr": format_money(tot_tax),
            "annual_net_income_idr": format_money(tot_ni),
            "net_margin_pct": _pct(tot_ni, tot_rev),
            "ending_cash_idr": format_money(end_cash),
            "min_cash_idr": format_money(min_cash),
            "cash_floor_14d_idr": format_money(last_floor),
            "cash_buffer_idr": format_money(last_buffer),
            "cash_status": summary_status,
            "locked_actual_months": locked_count,
            "active_forecast_months": forecast_count,
            "fvb_summary": fvb_summary,
            **fvb_summary,
        },
        "months": rows,
        "quarters": quarters,
    }


def _load_saved_scenarios(conn: Any, company_id: str, entity_id: str, fiscal_year: int) -> dict[str, dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, scenario_key, scenario_name, method, cutoff_period, drivers_json, overrides_json,
               method_config_json, status, revision, updated_by, updated_at
        FROM planning_scenarios
        WHERE company_id = %s AND entity_id = %s AND fiscal_year = %s
        ORDER BY scenario_key
        """,
        (company_id, entity_id, fiscal_year),
    ).fetchall()
    result: dict[str, dict[str, Any]] = {}
    for row in rows:
        drivers = row["drivers_json"] if isinstance(row["drivers_json"], dict) else json.loads(row["drivers_json"])
        overrides = (
            row["overrides_json"] if isinstance(row["overrides_json"], dict) else json.loads(row["overrides_json"])
        )
        raw_mcfg = row.get("method_config_json")
        if isinstance(raw_mcfg, dict):
            method_config = raw_mcfg
        elif isinstance(raw_mcfg, str) and raw_mcfg.strip():
            method_config = json.loads(raw_mcfg)
        else:
            method_config = {}
        result[row["scenario_key"]] = {
            "id": row["id"],
            "scenario_key": row["scenario_key"],
            "scenario_name": row["scenario_name"],
            "method": row["method"],
            "method_config": method_config,
            "cutoff_period": row["cutoff_period"],
            "drivers": drivers,
            "overrides": overrides,
            "status": row["status"],
            "revision": int(row["revision"]),
            "updated_by": row["updated_by"],
            "updated_at": row["updated_at"].isoformat() if hasattr(row["updated_at"], "isoformat") else str(row["updated_at"]),
        }
    return result


def _load_versions(conn: Any, company_id: str, entity_id: str, fiscal_year: int) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, basis_type, version_no, scenario_id, scenario_key, cutoff_period,
               snapshot_sha256, summary_json, note, committed_by, committed_at, duckdb_ingestion_run_id
        FROM planning_versions
        WHERE company_id = %s AND entity_id = %s AND fiscal_year = %s
        ORDER BY committed_at DESC, version_no DESC
        """,
        (company_id, entity_id, fiscal_year),
    ).fetchall()
    out: list[dict[str, Any]] = []
    for row in rows:
        summary = row["summary_json"] if isinstance(row["summary_json"], dict) else json.loads(row["summary_json"])
        out.append(
            {
                "id": row["id"],
                "basis_type": row["basis_type"],
                "version_no": int(row["version_no"]),
                "scenario_id": row["scenario_id"],
                "scenario_key": row["scenario_key"],
                "cutoff_period": row["cutoff_period"],
                "snapshot_sha256": row["snapshot_sha256"],
                "summary": summary,
                "note": row["note"],
                "committed_by": row["committed_by"],
                "committed_at": row["committed_at"].isoformat()
                if hasattr(row["committed_at"], "isoformat")
                else str(row["committed_at"]),
                "duckdb_ingestion_run_id": row["duckdb_ingestion_run_id"],
            }
        )
    return out


def _build_comparison(scenarios: list[dict[str, Any]]) -> list[dict[str, Any]]:
    base = next((s for s in scenarios if s["scenario_key"] == "base"), scenarios[0])
    base_rev = _d(base["summary"]["annual_revenue_idr"])
    base_ni = _d(base["summary"]["annual_net_income_idr"])
    comparison: list[dict[str, Any]] = []
    for s in scenarios:
        sm = s["summary"]
        rev = _d(sm["annual_revenue_idr"])
        ni = _d(sm["annual_net_income_idr"])
        comparison.append(
            {
                "scenario_key": s["scenario_key"],
                "scenario_name": s["scenario_name"],
                "method": s["method"],
                "status": s["status"],
                "annual_revenue_idr": sm["annual_revenue_idr"],
                "annual_net_income_idr": sm["annual_net_income_idr"],
                "net_margin_pct": sm["net_margin_pct"],
                "ending_cash_idr": sm["ending_cash_idr"],
                "cash_floor_14d_idr": sm["cash_floor_14d_idr"],
                "cash_buffer_idr": sm["cash_buffer_idr"],
                "cash_status": sm["cash_status"],
                "delta_revenue_vs_base_idr": format_money(_q2(rev - base_rev)),
                "delta_net_income_vs_base_idr": format_money(_q2(ni - base_ni)),
                "fvb_revenue_pct": sm.get("fvb_revenue_pct"),
                "fvb_net_income_pct": sm.get("fvb_net_income_pct"),
            }
        )
    return comparison


def _aggregate_group_planning(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    fiscal_year: int,
    cutoff_period: str | None,
    plan_mode: str = "forecast",
    cadence: str = "monthly",
) -> dict[str, Any]:
    rules = load_group_rules(root)
    profiles = load_entity_profiles(root, company_id)
    raw_members = list(rules.get("group_scope_entity_ids", []))
    members = [
        m for m in raw_members if m not in profiles or profiles[m].get("entity_level", "unit") == "unit"
    ]
    if not members:
        members = sorted(
            eid for eid, prof in profiles.items() if prof.get("entity_level", "unit") == "unit"
        )
    unit_workspaces = [
        get_planning_workspace(
            conn,
            root,
            db_path,
            company_id,
            member,
            fiscal_year=fiscal_year,
            cutoff_period=cutoff_period,
            plan_mode=plan_mode,
            cadence=cadence,
        )
        for member in members
    ]
    resolved_cutoff = unit_workspaces[0]["cutoff_period"] if unit_workspaces else f"{fiscal_year}-09"
    periods = _year_periods(fiscal_year)

    scenarios: list[dict[str, Any]] = []
    for skey in ("base", "upside", "downside"):
        preset = DEFAULT_SCENARIO_PRESETS[skey]
        unit_scens = [next(s for s in uw["scenarios"] if s["scenario_key"] == skey) for uw in unit_workspaces]
        months: list[dict[str, Any]] = []
        for idx, pid in enumerate(periods, start=1):
            parts = [us["months"][idx - 1] for us in unit_scens]
            rev = sum((_d(p["revenue_idr"]) for p in parts), Decimal(0))
            cogs = sum((_d(p["cogs_idr"]) for p in parts), Decimal(0))
            gp = _q2(rev - cogs)
            opex = sum((_d(p["opex_idr"]) for p in parts), Decimal(0))
            ebitda = sum((_d(p["ebitda_idr"]) for p in parts), Decimal(0))
            ebit = _q2(gp - opex)
            tax = sum((_d(p["tax_idr"]) for p in parts), Decimal(0))
            ni = _q2(ebit - tax)
            open_cash = sum((_d(p["opening_cash_idr"]) for p in parts), Decimal(0))
            net_cf = sum((_d(p["net_cash_flow_idr"]) for p in parts), Decimal(0))
            end_cash = sum((_d(p["ending_cash_idr"]) for p in parts), Decimal(0))
            floor = sum((_d(p["cash_floor_14d_idr"]) for p in parts), Decimal(0))
            buf = _q2(end_cash - floor)
            planned_rev = sum((_d(p["planned_revenue_idr"]) for p in parts), Decimal(0))
            planned_cogs = sum((_d(p["planned_cogs_idr"]) for p in parts), Decimal(0))
            planned_opex = sum((_d(p["planned_opex_idr"]) for p in parts), Decimal(0))
            planned_tax = sum((_d(p["planned_tax_idr"]) for p in parts), Decimal(0))
            planned_ni = sum((_d(p["planned_net_income_idr"]) for p in parts), Decimal(0))
            b_revs = [_d(p["budget_revenue_idr"]) for p in parts if p["budget_revenue_idr"] is not None]
            b_nis = [_d(p["budget_net_income_idr"]) for p in parts if p["budget_net_income_idr"] is not None]
            b_rev = sum(b_revs, Decimal(0)) if len(b_revs) == len(parts) else None
            b_ni = sum(b_nis, Decimal(0)) if len(b_nis) == len(parts) else None
            is_locked = all(p["is_locked_actual"] for p in parts)
            c_status = (
                "di_bawah_batas_aman"
                if buf < Decimal("0.00")
                else "waspada"
                if floor > Decimal("0.00") and buf < _q2(floor * Decimal("0.20"))
                else "aman"
            )
            months.append(
                {
                    "period_id": pid,
                    "month_no": idx,
                    "is_peak_month": any(p["is_peak_month"] for p in parts),
                    "is_locked_actual": is_locked,
                    "row_origin": "actual_locked" if is_locked else "forecast_active",
                    "revenue_idr": format_money(rev),
                    "cogs_idr": format_money(cogs),
                    "gross_profit_idr": format_money(gp),
                    "opex_idr": format_money(opex),
                    "ebitda_idr": format_money(ebitda),
                    "ebit_idr": format_money(ebit),
                    "tax_idr": format_money(tax),
                    "net_income_idr": format_money(ni),
                    "net_margin_pct": _pct(ni, rev),
                    "opening_cash_idr": format_money(open_cash),
                    "net_cash_flow_idr": format_money(net_cf),
                    "ending_cash_idr": format_money(end_cash),
                    "cash_floor_14d_idr": format_money(floor),
                    "cash_buffer_idr": format_money(buf),
                    "cash_status": c_status,
                    "planned_revenue_idr": format_money(planned_rev),
                    "planned_cogs_idr": format_money(planned_cogs),
                    "planned_opex_idr": format_money(planned_opex),
                    "planned_tax_idr": format_money(planned_tax),
                    "planned_net_income_idr": format_money(planned_ni),
                    "budget_revenue_idr": format_money(b_rev) if b_rev is not None else None,
                    "budget_net_income_idr": format_money(b_ni) if b_ni is not None else None,
                    "variance_revenue_idr": format_money(_q2(rev - b_rev)) if b_rev is not None else None,
                    "variance_net_income_idr": format_money(_q2(ni - b_ni)) if b_ni is not None else None,
                    "fvb_revenue_pct": _fvb_pct(rev, b_rev),
                    "fvb_net_income_pct": _fvb_pct(ni, b_ni),
                }
            )
        tot_rev = sum((_d(m["revenue_idr"]) for m in months), Decimal(0))
        tot_cogs = sum((_d(m["cogs_idr"]) for m in months), Decimal(0))
        tot_gp = sum((_d(m["gross_profit_idr"]) for m in months), Decimal(0))
        tot_opex = sum((_d(m["opex_idr"]) for m in months), Decimal(0))
        tot_ebitda = sum((_d(m["ebitda_idr"]) for m in months), Decimal(0))
        tot_tax = sum((_d(m["tax_idr"]) for m in months), Decimal(0))
        tot_ni = sum((_d(m["net_income_idr"]) for m in months), Decimal(0))
        end_cash = _d(months[-1]["ending_cash_idr"])
        min_cash = min(_d(m["ending_cash_idr"]) for m in months)
        last_floor = _d(months[-1]["cash_floor_14d_idr"])
        last_buf = _q2(end_cash - last_floor)
        fvb_summary = _build_fvb_summary(months)
        quarters = _build_quarters(months)
        weighted_cogs_pct = _pct(tot_cogs, tot_rev)
        avg_wc_days = _q2(
            sum((_d(us["drivers"].get("working_capital_days", "0")) for us in unit_scens), Decimal(0))
            / Decimal(len(unit_scens) or 1)
        )
        group_drivers = {
            "revenue_growth_pct": preset["revenue_growth_pct"],
            "cogs_ratio_pct": weighted_cogs_pct,
            "opex_change_pct": preset["fixed_cost_growth_pct"],
            "working_capital_days": f"{avg_wc_days:.2f}",
        }
        grp_method = _normalize_method_for_mode(preset["method"], plan_mode)
        grp_meta = _method_meta(plan_mode, grp_method)
        scenarios.append(
            {
                "id": None,
                "scenario_key": skey,
                "scenario_name": preset["scenario_name"],
                "method": grp_method,
                "active_method": grp_method,
                "method_label": grp_meta["label"],
                "method_score": int(grp_meta["score"]),
                "method_config": {
                    "budget_method": "driver_based",
                    "forecast_method": _normalize_method_for_mode(preset["method"], "forecast"),
                    "zbb_packages": [dict(pkg) for pkg in DEFAULT_ZBB_PACKAGES],
                    "flexible": {"fixed_opex_monthly_idr": "0.00", "variable_opex_pct": "0.00"},
                    "incremental": {"revenue_uplift_pct": "5.00", "opex_inflation_pct": "2.00"},
                    "zbb_total_monthly_idr": "0.00",
                    "zbb_vs_hist_pct": None,
                },
                "status": "draft",
                "revision": 1,
                "cutoff_period": resolved_cutoff,
                "updated_by": "system",
                "updated_at": None,
                "drivers": group_drivers,
                "scored_drivers": _build_scored_drivers(group_drivers),
                "overrides": {},
                "summary": {
                    "annual_revenue_idr": format_money(tot_rev),
                    "annual_cogs_idr": format_money(tot_cogs),
                    "annual_gross_profit_idr": format_money(tot_gp),
                    "annual_opex_idr": format_money(tot_opex),
                    "annual_ebitda_idr": format_money(tot_ebitda),
                    "annual_tax_idr": format_money(tot_tax),
                    "annual_net_income_idr": format_money(tot_ni),
                    "net_margin_pct": _pct(tot_ni, tot_rev),
                    "ending_cash_idr": format_money(end_cash),
                    "min_cash_idr": format_money(min_cash),
                    "cash_floor_14d_idr": format_money(last_floor),
                    "cash_buffer_idr": format_money(last_buf),
                    "cash_status": "di_bawah_batas_aman"
                    if any(m["cash_status"] == "di_bawah_batas_aman" for m in months)
                    else "aman",
                    "locked_actual_months": sum(1 for m in months if m["is_locked_actual"]),
                    "active_forecast_months": sum(1 for m in months if not m["is_locked_actual"]),
                    "fvb_summary": fvb_summary,
                    **fvb_summary,
                },
                "months": months,
                "quarters": quarters,
            }
        )

    all_versions = [
        {**v, "entity_id": uw["entity_id"], "entity_name": uw["entity_name"]}
        for uw in unit_workspaces
        for v in uw["versions"]
    ]
    all_versions.sort(key=lambda item: item["committed_at"], reverse=True)
    active_scen = scenarios[0]
    return {
        "company_id": company_id,
        "entity_id": company_id,
        "entity_name": "Konsolidasi Grup",
        "sector": "group_consolidation",
        "is_group": True,
        "plan_mode": plan_mode,
        "cadence": cadence,
        "fiscal_year": fiscal_year,
        "available_fiscal_years": _available_fiscal_years(fiscal_year),
        "available_methods": _method_catalog_for_mode(plan_mode),
        "cutoff_period": resolved_cutoff,
        "driver_profile": {
            "entity_name": "Konsolidasi Grup",
            "sector": "group_consolidation",
            "revenue_drivers": [],
            "cost_structure": {},
            "healthy_margin_benchmarks": {},
            "peak_months": sorted({m for uw in unit_workspaces for m in uw["driver_profile"]["peak_months"]}),
            "cash_floor_days": 14,
            "members": [uw["entity_id"] for uw in unit_workspaces],
        },
        "scored_drivers": active_scen["scored_drivers"],
        "fvb_summary": active_scen["summary"]["fvb_summary"],
        "quarters": active_scen["quarters"],
        "active_scenario_key": "base",
        "scenarios": scenarios,
        "scenario_comparison": _build_comparison(scenarios),
        "versions": all_versions,
    }


def get_planning_workspace(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    fiscal_year: int = 2026,
    cutoff_period: str | None = None,
    plan_mode: str = "forecast",
    cadence: str = "monthly",
) -> dict[str, Any]:
    if entity_id == company_id:
        return _aggregate_group_planning(
            conn,
            root,
            db_path,
            company_id,
            fiscal_year,
            cutoff_period,
            plan_mode=plan_mode,
            cadence=cadence,
        )

    profile, _ = _load_unit_config(root, entity_id)
    resolved_cutoff = _resolve_cutoff_period(db_path, entity_id, fiscal_year, cutoff_period, plan_mode=plan_mode)
    baselines = _load_unit_baselines(db_path, entity_id, fiscal_year, resolved_cutoff, profile)
    saved = _load_saved_scenarios(conn, company_id, entity_id, fiscal_year)

    ordered_keys = ["base", "upside", "downside"] + sorted(k for k in saved if k not in DEFAULT_SCENARIO_PRESETS)
    scenarios: list[dict[str, Any]] = []
    for skey in ordered_keys:
        existing = saved.get(skey)
        preset = DEFAULT_SCENARIO_PRESETS.get(skey, DEFAULT_SCENARIO_PRESETS["base"])
        scenario_name = existing["scenario_name"] if existing else preset["scenario_name"]
        method = existing["method"] if existing else preset["method"]
        stored_mcfg = existing.get("method_config") if existing else None
        explicit_from_legacy = (
            method
            if (
                not stored_mcfg
                or (plan_mode == "budget" and "budget_method" not in stored_mcfg)
                or (plan_mode == "forecast" and "forecast_method" not in stored_mcfg)
            )
            else None
        )
        method_config = _merge_method_config(
            baselines,
            skey,
            stored_mcfg,
            plan_mode=plan_mode,
            explicit_method=explicit_from_legacy,
        )
        drivers = _merge_drivers(baselines, skey, existing["drivers"] if existing else None)
        overrides = existing["overrides"] if existing else {}
        scenarios.append(
            _compute_scenario_projection(
                fiscal_year=fiscal_year,
                cutoff_period=resolved_cutoff,
                plan_mode=plan_mode,
                scenario_key=skey,
                scenario_name=scenario_name,
                method=method,
                drivers=drivers,
                overrides=overrides,
                baselines=baselines,
                meta=existing or {},
                method_config=method_config,
            )
        )

    versions = _load_versions(conn, company_id, entity_id, fiscal_year)
    active_scen = scenarios[0]
    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": profile["entity_name"],
        "sector": profile["sector"],
        "is_group": False,
        "plan_mode": plan_mode,
        "cadence": cadence,
        "fiscal_year": fiscal_year,
        "available_fiscal_years": _available_fiscal_years(fiscal_year),
        "available_methods": _method_catalog_for_mode(plan_mode),
        "cutoff_period": resolved_cutoff,
        "driver_profile": {
            "entity_name": profile["entity_name"],
            "sector": profile["sector"],
            "revenue_drivers": profile.get("revenue_drivers", []),
            "cost_structure": profile.get("cost_structure", {}),
            "healthy_margin_benchmarks": profile.get("healthy_margin_benchmarks", {}),
            "peak_months": baselines["peak_months"],
            "cash_floor_days": baselines["cash_floor_days"],
            "reference_actual_year": baselines["reference_actual_year"],
        },
        "scored_drivers": active_scen["scored_drivers"],
        "fvb_summary": active_scen["summary"]["fvb_summary"],
        "quarters": active_scen["quarters"],
        "active_scenario_key": "base",
        "scenarios": scenarios,
        "scenario_comparison": _build_comparison(scenarios),
        "versions": versions,
    }


def _upsert_scenario_row(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    fiscal_year: int,
    scenario_key: str,
    scenario_name: str,
    method: str,
    cutoff_period: str,
    drivers: dict[str, str],
    overrides: dict[str, dict[str, Any]],
    actor: str,
    method_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT id, revision
        FROM planning_scenarios
        WHERE company_id = %s AND entity_id = %s AND fiscal_year = %s AND scenario_key = %s
        FOR UPDATE
        """,
        (company_id, entity_id, fiscal_year, scenario_key),
    ).fetchone()
    mcfg_payload = pack(method_config or {})
    if existing:
        row = conn.execute(
            """
            UPDATE planning_scenarios
            SET scenario_name = %s,
                method = %s,
                cutoff_period = %s,
                drivers_json = %s::jsonb,
                overrides_json = %s::jsonb,
                method_config_json = %s::jsonb,
                status = 'draft',
                revision = revision + 1,
                updated_by = %s,
                updated_at = NOW()
            WHERE id = %s
            RETURNING id, status, revision, updated_by, updated_at
            """,
            (scenario_name, method, cutoff_period, pack(drivers), pack(overrides), mcfg_payload, actor, existing["id"]),
        ).fetchone()
    else:
        scen_id = uuid.uuid4().hex
        row = conn.execute(
            """
            INSERT INTO planning_scenarios (
                id, company_id, entity_id, fiscal_year, scenario_key, scenario_name,
                method, cutoff_period, drivers_json, overrides_json, method_config_json, status, revision, updated_by
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, 'draft', 1, %s)
            RETURNING id, status, revision, updated_by, updated_at
            """,
            (
                scen_id,
                company_id,
                entity_id,
                fiscal_year,
                scenario_key,
                scenario_name,
                method,
                cutoff_period,
                pack(drivers),
                pack(overrides),
                mcfg_payload,
                actor,
            ),
        ).fetchone()
    return {
        "id": row["id"],
        "status": row["status"],
        "revision": int(row["revision"]),
        "updated_by": row["updated_by"],
        "updated_at": row["updated_at"].isoformat() if hasattr(row["updated_at"], "isoformat") else str(row["updated_at"]),
    }


def save_planning_scenario(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    scenario_key: str,
    payload: dict[str, Any],
    actor: str,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Penyuntingan skenario dilakukan pada tingkat unit bisnis.")
    skey = _validate_scenario_key(scenario_key)
    fiscal_year = int(payload.get("fiscal_year", 2026))
    plan_mode = str(payload.get("plan_mode") or "forecast")
    cadence = str(payload.get("cadence") or "monthly")
    raw_cutoff = payload.get("cutoff_period")
    cutoff_period = _resolve_cutoff_period(db_path, entity_id, fiscal_year, raw_cutoff, plan_mode=plan_mode)
    if raw_cutoff and not str(raw_cutoff).startswith(f"{fiscal_year}-") and plan_mode != "budget":
        raise ValueError("Periode batas aktual harus berada dalam tahun fiskal yang sama.")

    profile, _ = _load_unit_config(root, entity_id)
    baselines = _load_unit_baselines(db_path, entity_id, fiscal_year, cutoff_period, profile)
    saved = _load_saved_scenarios(conn, company_id, entity_id, fiscal_year).get(skey)
    preset = DEFAULT_SCENARIO_PRESETS.get(skey, DEFAULT_SCENARIO_PRESETS["base"])
    scenario_name = str(payload.get("scenario_name") or (saved["scenario_name"] if saved else preset["scenario_name"])).strip()
    raw_method = str(payload.get("method") or (saved["method"] if saved else preset["method"]))
    method_config = _merge_method_config(
        baselines,
        skey,
        saved.get("method_config") if saved else None,
        payload.get("method_config"),
        plan_mode=plan_mode,
        explicit_method=raw_method,
    )
    active_method = method_config["budget_method"] if plan_mode == "budget" else method_config["forecast_method"]
    drivers = _merge_drivers(baselines, skey, payload.get("drivers"))

    clean_overrides: dict[str, dict[str, str]] = {}
    for pid, values in (payload.get("overrides") or {}).items():
        if not pid.startswith(f"{fiscal_year}-"):
            raise ValueError(f"Periode penyesuaian {pid} berada di luar tahun fiskal {fiscal_year}.")
        row_ov = {k: format_money(_d(v)) for k, v in values.items() if v is not None}
        if row_ov:
            clean_overrides[pid] = row_ov

    meta = _upsert_scenario_row(
        conn,
        company_id=company_id,
        entity_id=entity_id,
        fiscal_year=fiscal_year,
        scenario_key=skey,
        scenario_name=scenario_name,
        method=active_method,
        cutoff_period=cutoff_period,
        drivers=drivers,
        overrides=clean_overrides,
        actor=actor,
        method_config=method_config,
    )
    scenario = _compute_scenario_projection(
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        plan_mode=plan_mode,
        scenario_key=skey,
        scenario_name=scenario_name,
        method=active_method,
        drivers=drivers,
        overrides=clean_overrides,
        baselines=baselines,
        meta=meta,
        method_config=method_config,
    )
    workspace = get_planning_workspace(
        conn,
        root,
        db_path,
        company_id,
        entity_id,
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        plan_mode=plan_mode,
        cadence=cadence,
    )
    return {
        "scenario": scenario,
        "scenario_comparison": workspace["scenario_comparison"],
    }


def autofill_planning_scenario(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    scenario_key: str,
    payload: dict[str, Any],
    actor: str,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Pengisian cepat skenario dilakukan pada tingkat unit bisnis.")
    skey = _validate_scenario_key(scenario_key)
    fiscal_year = int(payload.get("fiscal_year", 2026))
    plan_mode = str(payload.get("plan_mode") or "forecast")
    cadence = str(payload.get("cadence") or "monthly")
    cutoff_period = _resolve_cutoff_period(
        db_path, entity_id, fiscal_year, payload.get("cutoff_period"), plan_mode=plan_mode
    )
    strategy = str(payload.get("strategy", "historical_trend"))
    growth_pct = _d(payload.get("growth_pct", "5.00"))
    opex_growth_pct = _d(payload.get("opex_growth_pct", "2.00"))
    preserve_overrides = bool(payload.get("preserve_overrides", False))

    profile, _ = _load_unit_config(root, entity_id)
    baselines = _load_unit_baselines(db_path, entity_id, fiscal_year, cutoff_period, profile)
    saved = _load_saved_scenarios(conn, company_id, entity_id, fiscal_year).get(skey)
    preset = DEFAULT_SCENARIO_PRESETS.get(skey, DEFAULT_SCENARIO_PRESETS["base"])
    scenario_name = saved["scenario_name"] if saved else preset["scenario_name"]

    merged_input = dict(saved["drivers"]) if saved else {}
    if isinstance(payload.get("drivers"), dict):
        merged_input.update({k: v for k, v in payload["drivers"].items() if v is not None})
    drivers = _merge_drivers(baselines, skey, merged_input or None)

    overrides: dict[str, dict[str, Any]] = dict(saved["overrides"]) if (saved and preserve_overrides) else {}
    periods = _year_periods(fiscal_year)
    target_periods = (
        periods
        if plan_mode == "budget"
        else [p for p in periods if p > cutoff_period or p not in baselines["actuals"]]
    )
    peak_months = set(baselines["peak_months"])
    vcr = _d(drivers["cogs_ratio_pct"]) / Decimal(100)
    seasonal_uplift = _d(drivers["seasonal_uplift_pct"]) / Decimal(100)

    method = _normalize_method_for_mode(strategy, plan_mode)
    incoming_mcfg = dict(payload.get("method_config") or {})
    if strategy == "target_growth":
        inc_cfg = dict(incoming_mcfg.get("incremental") or {})
        inc_cfg.setdefault("revenue_uplift_pct", f"{_q2(growth_pct):.2f}")
        inc_cfg.setdefault("opex_inflation_pct", f"{_q2(opex_growth_pct):.2f}")
        incoming_mcfg["incremental"] = inc_cfg
    method_config = _merge_method_config(
        baselines,
        skey,
        saved.get("method_config") if saved else None,
        incoming_mcfg,
        plan_mode=plan_mode,
        explicit_method=method,
    )

    if strategy == "target_growth":
        clamped_rev = _clamp(_q2(growth_pct), Decimal("-30.00"), Decimal("50.00"))
        clamped_opex = _clamp(_q2(opex_growth_pct), Decimal("-20.00"), Decimal("30.00"))
        drivers["revenue_growth_pct"] = f"{clamped_rev:.2f}"
        drivers["volume_growth_pct"] = f"{clamped_rev:.2f}"
        drivers["price_growth_pct"] = "0.00"
        drivers["opex_change_pct"] = f"{clamped_opex:.2f}"
        drivers["fixed_cost_growth_pct"] = f"{clamped_opex:.2f}"

    if not preserve_overrides:
        overrides = {}

    if strategy in ("historical_trend", "holt_winters", "linear_trend", "moving_average_3m"):
        stat_mode = (
            "holt_winters"
            if strategy == "holt_winters"
            else "moving_average_3m"
            if strategy == "moving_average_3m"
            else "linear_trend"
        )
        preds = _historical_revenue_projection(
            baselines["reference_actuals"],
            baselines["reference_periods"],
            len(target_periods),
            stat_mode=stat_mode,
        )
        for pid, pred_rev in zip(target_periods, preds, strict=False):
            if pid in overrides:
                continue
            month_num = int(pid[5:7])
            peak_mult = (
                Decimal(1)
                if stat_mode == "holt_winters"
                else (Decimal(1) + seasonal_uplift if month_num in peak_months else Decimal(1))
            )
            adj_rev = _q2(pred_rev * peak_mult)
            adj_cogs = _q2(adj_rev * vcr)
            adj_opex = _q2(baselines["avg_opex"] * (Decimal(1) + opex_growth_pct / Decimal(100)))
            overrides[pid] = {
                "revenue_idr": format_money(adj_rev),
                "cogs_idr": format_money(adj_cogs),
                "opex_idr": format_money(adj_opex),
            }

    meta = _upsert_scenario_row(
        conn,
        company_id=company_id,
        entity_id=entity_id,
        fiscal_year=fiscal_year,
        scenario_key=skey,
        scenario_name=scenario_name,
        method=method,
        cutoff_period=cutoff_period,
        drivers=drivers,
        overrides=overrides,
        actor=actor,
        method_config=method_config,
    )
    scenario = _compute_scenario_projection(
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        plan_mode=plan_mode,
        scenario_key=skey,
        scenario_name=scenario_name,
        method=method,
        drivers=drivers,
        overrides=overrides,
        baselines=baselines,
        meta=meta,
        method_config=method_config,
    )
    workspace = get_planning_workspace(
        conn,
        root,
        db_path,
        company_id,
        entity_id,
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        plan_mode=plan_mode,
        cadence=cadence,
    )
    return {
        "strategy": strategy,
        "scenario": scenario,
        "scenario_comparison": workspace["scenario_comparison"],
    }


def _write_plan_to_duckdb(
    *,
    db_path: Path,
    company_id: str,
    entity_id: str,
    fiscal_year: int,
    cutoff_period: str,
    basis_type: str,
    version_no: int,
    ingestion_run_id: str,
    idempotency_key: str,
    snapshot_sha256: str,
    scenario: dict[str, Any],
    coa_map: dict[str, Any],
    baselines: dict[str, Any],
) -> int:
    """Menulis baris anggaran/prakiraan resmi secara atomik dan idempoten ke DuckDB."""
    coa_by_group = {m["group_account_code"]: m for m in coa_map.get("mappings", [])}
    opex_shares = dict(baselines["opex_shares"])
    if scenario.get("active_method") == "zero_based":
        zbb_pkgs = (scenario.get("method_config") or {}).get("zbb_packages") or []
        zbb_by_coa = {
            str(pkg.get("coa_code")): _d(pkg.get("monthly_idr"))
            for pkg in zbb_pkgs
            if pkg.get("coa_code") in ("GRP-6100", "GRP-6200", "GRP-6300", "GRP-6400")
        }
        zbb_sum = sum(zbb_by_coa.values(), Decimal("0.00"))
        if zbb_sum > Decimal("0.00"):
            opex_shares = {
                code: (zbb_by_coa.get(code, Decimal("0.00")) / zbb_sum)
                for code in ("GRP-6100", "GRP-6200", "GRP-6300", "GRP-6400")
            }
    avg_ic = baselines["avg_ic"]

    if basis_type == "budget":
        effective_from = date(fiscal_year, 1, 1) + timedelta(days=min(version_no, 27))
    else:
        c_year = int(cutoff_period[:4])
        c_month = int(cutoff_period[5:7])
        effective_from = date(c_year, c_month, min(28, 1 + version_no))

    with duckdb.connect(str(db_path), read_only=True) as rconn:
        cp_rows = rconn.execute(
            """
            SELECT local_account_code, MAX(counterparty_entity_id)
            FROM fact_ledger_monthly
            WHERE entity_id = ? AND basis_type = ?
            GROUP BY 1
            """,
            [entity_id, basis_type],
        ).fetchall()
    counterparty_by_local = {str(code): str(cp) for code, cp in cp_rows}

    rows_to_insert: list[tuple[Any, ...]] = []
    target_periods = [m["period_id"] for m in scenario["months"]]

    for m in scenario["months"]:
        pid = m["period_id"]
        pdate = _last_day_of_period(pid)
        if basis_type == "budget":
            total_rev = _d(m["planned_revenue_idr"])
            total_cogs = _d(m["planned_cogs_idr"])
            total_opex = _d(m["planned_opex_idr"])
            tax_amt = _d(m["planned_tax_idr"])
        else:
            total_rev = _d(m["revenue_idr"])
            total_cogs = _d(m["cogs_idr"])
            total_opex = _d(m["opex_idr"])
            tax_amt = _d(m["tax_idr"])

        rev_ic = min(avg_ic["GRP-4900"], total_rev)
        rev_ext = _q2(total_rev - rev_ic)
        cogs_ic = min(avg_ic["GRP-5900"], total_cogs)
        cogs_ext = _q2(total_cogs - cogs_ic)
        opex_ic = min(avg_ic["GRP-6900"], total_opex)
        opex_ext = _q2(total_opex - opex_ic)

        opex_62 = _q2(opex_ext * opex_shares["GRP-6200"])
        opex_63 = _q2(opex_ext * opex_shares["GRP-6300"])
        opex_64 = _q2(opex_ext * opex_shares["GRP-6400"])
        opex_61 = _q2(opex_ext - opex_62 - opex_63 - opex_64)

        values_by_group: dict[str, Decimal] = {
            "GRP-4100": rev_ext,
            "GRP-4900": rev_ic,
            "GRP-5100": cogs_ext,
            "GRP-5900": cogs_ic,
            "GRP-6100": opex_61,
            "GRP-6200": opex_62,
            "GRP-6300": opex_63,
            "GRP-6400": opex_64,
            "GRP-6900": opex_ic,
            "GRP-7100": tax_amt,
            "GRP-1100": _d(m["ending_cash_idr"]),
        }
        if basis_type == "forecast":
            open_cash = _d(m["opening_cash_idr"])
            net_cf = _d(m["net_cash_flow_idr"])
            inflow = _q2(max(total_rev, total_rev + max(Decimal("0.00"), net_cf)))
            outflow = _q2(inflow - net_cf)
            if outflow < Decimal("0.00"):
                inflow = _q2(inflow - outflow)
                outflow = Decimal("0.00")
            values_by_group.update(
                {
                    "CP-OPEN": open_cash,
                    "CP-IN": inflow,
                    "CP-OUT": outflow,
                    "CP-FLR": _d(m["cash_floor_14d_idr"]),
                }
            )

        for gcode, amount in values_by_group.items():
            entry = coa_by_group.get(gcode)
            if not entry:
                continue
            local_code = entry["local_account_code"]
            rows_to_insert.append(
                (
                    entity_id,
                    pid,
                    pdate,
                    local_code,
                    gcode,
                    entry["statement_category"],
                    basis_type,
                    "present",
                    _q2(amount),
                    "IDR",
                    counterparty_by_local.get(local_code, "EXTERNAL"),
                    False,
                    1,
                    ingestion_run_id,
                )
            )

    with duckdb.connect(str(db_path)) as conn:
        conn.execute("BEGIN TRANSACTION")
        try:
            conn.execute(
                """
                INSERT INTO meta_ingestion_runs (
                    ingestion_run_id, idempotency_key, company_id, entity_id,
                    source_domain, period_id, source_uri, source_sha256,
                    pandera_status, row_count_loaded, row_count_quarantined, provisional_flag
                )
                VALUES (?, ?, ?, ?, 'fpa_reporting', ?, ?, ?, 'passed', ?, 0, FALSE)
                """,
                [
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    cutoff_period,
                    f"planning://{company_id}/{entity_id}/{fiscal_year}/{basis_type}/v{version_no}",
                    snapshot_sha256,
                    len(rows_to_insert),
                ],
            )
            local_codes = sorted({r[3] for r in rows_to_insert})
            conn.execute(
                """
                DELETE FROM fact_ledger_monthly
                WHERE entity_id = ?
                  AND basis_type = ?
                  AND period_id = ANY(?)
                  AND local_account_code = ANY(?)
                """,
                [entity_id, basis_type, target_periods, local_codes],
            )
            conn.executemany(
                """
                INSERT INTO fact_ledger_monthly (
                    entity_id, period_id, period_date, local_account_code, group_account_code,
                    statement_category, basis_type, comparator_status, amount_decimal,
                    currency_code, counterparty_entity_id, is_provisional, source_row_count,
                    ingestion_run_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows_to_insert,
            )
            conn.execute(
                """
                DELETE FROM fact_ledger_plan_versions
                WHERE entity_id = ?
                  AND basis_type = ?
                  AND period_id = ANY(?)
                  AND local_account_code = ANY(?)
                  AND effective_from = ?
                """,
                [entity_id, basis_type, target_periods, local_codes, effective_from],
            )
            conn.executemany(
                """
                INSERT INTO fact_ledger_plan_versions (
                    entity_id, period_id, period_date, local_account_code, group_account_code,
                    statement_category, basis_type, comparator_status, amount_decimal,
                    currency_code, counterparty_entity_id, is_provisional, source_row_count,
                    ingestion_run_id, effective_from
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [(*row, effective_from) for row in rows_to_insert],
            )
            conn.execute("COMMIT")
            conn.execute("CHECKPOINT")
        except Exception:
            conn.execute("ROLLBACK")
            raise

    invalidate_file_sha256_cache(db_path)
    return len(rows_to_insert)


def commit_planning_version(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    scenario_key: str,
    payload: dict[str, Any],
    actor: str,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Penetapan versi anggaran dan prakiraan dilakukan pada tingkat unit bisnis.")
    skey = _validate_scenario_key(scenario_key)
    fiscal_year = int(payload.get("fiscal_year", 2026))
    basis_type = str(payload["basis_type"])
    plan_mode = "budget" if basis_type == "budget" else "forecast"
    cutoff_period = _resolve_cutoff_period(
        db_path, entity_id, fiscal_year, payload.get("cutoff_period"), plan_mode=plan_mode
    )
    note = str(payload.get("note", "")).strip()

    profile, coa_map = _load_unit_config(root, entity_id)
    baselines = _load_unit_baselines(db_path, entity_id, fiscal_year, cutoff_period, profile)
    saved = _load_saved_scenarios(conn, company_id, entity_id, fiscal_year).get(skey)
    preset = DEFAULT_SCENARIO_PRESETS.get(skey, DEFAULT_SCENARIO_PRESETS["base"])

    if saved is None:
        drivers = _default_drivers(baselines, skey)
        method_config = _merge_method_config(
            baselines,
            skey,
            None,
            plan_mode=plan_mode,
            explicit_method=preset["method"],
        )
        active_method = method_config["budget_method"] if plan_mode == "budget" else method_config["forecast_method"]
        meta = _upsert_scenario_row(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            fiscal_year=fiscal_year,
            scenario_key=skey,
            scenario_name=preset["scenario_name"],
            method=active_method,
            cutoff_period=cutoff_period,
            drivers=drivers,
            overrides={},
            actor=actor,
            method_config=method_config,
        )
        scenario_id = meta["id"]
        scenario_name = preset["scenario_name"]
        method = active_method
        overrides: dict[str, Any] = {}
    else:
        scenario_id = saved["id"]
        scenario_name = saved["scenario_name"]
        method = saved["method"]
        method_config = _merge_method_config(
            baselines,
            skey,
            saved.get("method_config"),
            plan_mode=plan_mode,
            explicit_method=None if saved.get("method_config") else method,
        )
        drivers = _merge_drivers(baselines, skey, saved["drivers"])
        overrides = saved["overrides"]
        meta = saved

    scenario = _compute_scenario_projection(
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        plan_mode=plan_mode,
        scenario_key=skey,
        scenario_name=scenario_name,
        method=method,
        drivers=drivers,
        overrides=overrides,
        baselines=baselines,
        meta=meta,
        method_config=method_config,
    )

    lock_key = f"plan_ver:{company_id}:{entity_id}:{fiscal_year}:{basis_type}"
    conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (lock_key,))
    next_ver_row = conn.execute(
        """
        SELECT COALESCE(MAX(version_no), 0) + 1 AS next_ver
        FROM planning_versions
        WHERE company_id = %s AND entity_id = %s AND fiscal_year = %s AND basis_type = %s
        """,
        (company_id, entity_id, fiscal_year, basis_type),
    ).fetchone()
    version_no = int(next_ver_row["next_ver"])

    snapshot_payload = {
        "company_id": company_id,
        "entity_id": entity_id,
        "fiscal_year": fiscal_year,
        "cutoff_period": cutoff_period,
        "basis_type": basis_type,
        "scenario_key": skey,
        "months": scenario["months"],
    }
    snapshot_sha = digest(snapshot_payload)
    version_id = uuid.uuid4().hex
    ingestion_run_id = f"plan_{entity_id}_{basis_type}_{fiscal_year}_v{version_no}_{version_id[:8]}"
    duckdb_idem_key = f"plan:{company_id}:{entity_id}:{fiscal_year}:{basis_type}:v{version_no}:{snapshot_sha[:12]}"

    row_count_written = _write_plan_to_duckdb(
        db_path=db_path,
        company_id=company_id,
        entity_id=entity_id,
        fiscal_year=fiscal_year,
        cutoff_period=cutoff_period,
        basis_type=basis_type,
        version_no=version_no,
        ingestion_run_id=ingestion_run_id,
        idempotency_key=duckdb_idem_key,
        snapshot_sha256=snapshot_sha,
        scenario=scenario,
        coa_map=coa_map,
        baselines=baselines,
    )

    inserted = conn.execute(
        """
        INSERT INTO planning_versions (
            id, company_id, entity_id, fiscal_year, basis_type, version_no,
            scenario_id, scenario_key, cutoff_period, snapshot_sha256,
            summary_json, note, committed_by, duckdb_ingestion_run_id
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s)
        RETURNING committed_at
        """,
        (
            version_id,
            company_id,
            entity_id,
            fiscal_year,
            basis_type,
            version_no,
            scenario_id,
            skey,
            cutoff_period,
            snapshot_sha,
            pack(scenario["summary"]),
            note,
            actor,
            ingestion_run_id,
        ),
    ).fetchone()

    conn.execute(
        """
        UPDATE planning_scenarios
        SET status = 'committed', updated_by = %s, updated_at = NOW()
        WHERE id = %s
        """,
        (actor, scenario_id),
    )

    committed_at = (
        inserted["committed_at"].isoformat()
        if hasattr(inserted["committed_at"], "isoformat")
        else str(inserted["committed_at"])
    )
    return {
        "id": version_id,
        "company_id": company_id,
        "entity_id": entity_id,
        "fiscal_year": fiscal_year,
        "basis_type": basis_type,
        "version_no": version_no,
        "scenario_id": scenario_id,
        "scenario_key": skey,
        "cutoff_period": cutoff_period,
        "snapshot_sha256": snapshot_sha,
        "duckdb_ingestion_run_id": ingestion_run_id,
        "rows_written": row_count_written,
        "summary": scenario["summary"],
        "note": note,
        "committed_by": actor,
        "committed_at": committed_at,
    }
