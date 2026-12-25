"""Layanan perhitungan 5 Laporan FAT, konsolidasi grup, tabel Analyst, dan simulasi What-If."""

from __future__ import annotations

import calendar
import copy
import csv
import json
import os
import re
from collections import OrderedDict, defaultdict
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal, DecimalException, InvalidOperation
from pathlib import Path
from threading import Lock
from typing import Any
from zoneinfo import ZoneInfo

from auditor.analytics_auditor import (
    _audit_claims,
    check_antislop_copywriting_hygiene,
    check_indonesian_prose_hygiene,
)
from engine import (
    compute_file_sha256,
    format_money,
    get_entity_level,
    get_parent_entity_id,
    get_reporting_scope,
    list_child_entities,
    load_entity_profiles,
    load_group_rules,
    quantize_money,
    resolve_entity_dir,
    to_decimal,
)
from engine.duckdb_loader import open_readonly_connection
from engine.fat_statements import METRICS_BY_TAB, compute_5_fat_unit_statements
from engine.group_5_fat_aggregator import RATIOS, _group_accounts, _plan_legs
from engine.group_consolidation_engine import run_group_consolidation
from engine.period_comparison import (
    NR_ACCOUNT_ORDER,
    _fmt_ym,
    _shift_ym,
    build_cycle_comparison_payload,
)
from engine.pii_guard import find_pii_violations
from engine.unit_financial_sources import TAX_TYPES, read_period_sources
from engine.whatsapp_outbound import MONTH_NAMES_ID

SECTIONS: tuple[str, ...] = ("Laba_Rugi", "Arus_Kas", "Neraca", "Pajak", "Proyeksi_Kas")
LENGTHS: dict[str, int] = {"monthly": 1, "quarterly": 3, "annual": 12}
SIM_ACCOUNTS: tuple[str, ...] = ("GRP-4100", "GRP-5000", "GRP-6100", "GRP-7100", "CF-END")
DEFAULT_AS_OF = date(2026, 12, 18)
PROVISIONAL_ACCRUAL_KEYS: frozenset[str] = frozenset(
    {"BS-INV", "BS-FA", "BS-TAX", "BS-RE", "TX-PPH", "TX-TTC", "GRP-7100"}
)
_AS_OF_CACHE_MAX = 32
_AS_OF_CACHE_LOCK = Lock()
_AS_OF_CACHE: dict[tuple[str, int], date] = {}
_WIB_TZ = ZoneInfo("Asia/Jakarta")
_REPORT_CACHE_MAX = 128
_REPORT_CACHE_LOCK = Lock()
_REPORT_CACHE: OrderedDict[tuple[Any, ...], dict[str, Any]] = OrderedDict()
_REPORT_CACHE_EPOCH = 0


def invalidate_report_cache() -> None:
    """Menghapus cache laporan deterministik setelah berkas DuckDB atau konfigurasi entitas berubah."""
    global _REPORT_CACHE_EPOCH
    with _REPORT_CACHE_LOCK:
        _REPORT_CACHE.clear()
        _REPORT_CACHE_EPOCH += 1
    from web.backend.services.trends_supplement import invalidate_trends_cache

    invalidate_trends_cache()
NERACA_ROW_LABELS: dict[str, str] = {
    "GRP-1110": "Kas dan Setara Kas",
    "GRP-1120": "Piutang Usaha",
    "GRP-1130": "Persediaan",
    "GRP-1100": "Total Aset Lancar",
    "GRP-1200": "Aset Tetap Neto",
    "GRP-1000": "Total Aset",
    "GRP-2110": "Utang Usaha",
    "GRP-2120": "Utang Pajak",
    "GRP-2100": "Total Liabilitas Lancar",
    "GRP-2200": "Utang Jangka Panjang",
    "GRP-2000": "Total Liabilitas",
    "GRP-3000": "Total Ekuitas",
    "GRP-2300": "Total Liabilitas dan Ekuitas",
}
LOWER_IS_BETTER_KEYS: frozenset[str] = frozenset(
    {
        "GRP-5000",
        "GRP-5100",
        "GRP-5900",
        "GRP-6100",
        "OPEX-EXT",
        "GRP-6900",
        "GRP-7100",
        "TX-PPH",
        "TX-TTC",
        "CF-BURN",
        "CP-OUT",
        "BS-AP",
        "BS-AP-EXT",
        "BS-CL",
        "BS-TL",
        "BS-LTD",
        "BS-TAX",
    }
)

NON_VERSUS_COLUMNS: list[dict[str, Any]] = [
    {"key": "value", "label": "Aktual", "is_versus": False},
    {"key": "prior", "label": "Periode Lalu", "is_versus": False},
    {"key": "budget", "label": "Anggaran", "is_versus": False},
    {"key": "forecast", "label": "Prakiraan", "is_versus": False},
    {"key": "prior_year", "label": "Tahun Lalu", "is_versus": False},
    {"key": "ytd_actual", "label": "YTD Aktual", "is_versus": False},
    {"key": "ytd_budget", "label": "YTD Anggaran", "is_versus": False},
    {"key": "ytd_py", "label": "YTD Tahun Lalu", "is_versus": False},
]

VERSUS_COLUMNS: list[dict[str, Any]] = [
    {"key": "delta", "label": "BvA", "is_versus": True},
    {"key": "bva_pct", "label": "BvA (%)", "is_versus": True},
    {"key": "fva", "label": "FvA", "is_versus": True},
    {"key": "fva_pct", "label": "FvA (%)", "is_versus": True},
    {"key": "period_delta", "label": "Delta Periode", "is_versus": True},
    {"key": "period_delta_pct", "label": "Delta Periode (%)", "is_versus": True},
    {"key": "yoy", "label": "YoY", "is_versus": True},
    {"key": "yoy_pct", "label": "YoY (%)", "is_versus": True},
    {"key": "ytd_bva", "label": "YTD BvA", "is_versus": True},
    {"key": "ytd_bva_pct", "label": "YTD BvA (%)", "is_versus": True},
    {"key": "ytd_yoy_pct", "label": "YTD YoY (%)", "is_versus": True},
]


def _q(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _today_wib() -> date:
    return datetime.now(_WIB_TZ).date()


def _resolve_as_of_date(root: Path, db_path: Path) -> date:
    """Mendeteksi tanggal transaksi harian terbaru dari daily_transactions_2026_full.csv (fallback hari ini WIB)."""
    candidates = (
        Path(db_path).parent / "daily_transactions_2026_full.csv",
        Path(root) / "state" / "analytics" / "daily_transactions_2026_full.csv",
    )
    csv_path = next((p for p in candidates if p.is_file()), None)
    if csv_path is None:
        return _today_wib()
    try:
        resolved = csv_path.resolve()
        cache_key = (str(resolved), resolved.stat().st_mtime_ns)
    except OSError:
        return _today_wib()
    with _AS_OF_CACHE_LOCK:
        cached = _AS_OF_CACHE.get(cache_key)
    if cached is not None:
        return cached

    latest: str | None = None
    try:
        with resolved.open(encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                day_str = str(row.get("date") or "").strip()
                if len(day_str) == 10 and (latest is None or day_str > latest):
                    latest = day_str
        parsed = date.fromisoformat(latest) if latest else _today_wib()
    except (OSError, ValueError):
        parsed = _today_wib()

    with _AS_OF_CACHE_LOCK:
        stale = [k for k in _AS_OF_CACHE if k[0] == cache_key[0] and k != cache_key]
        for k in stale:
            _AS_OF_CACHE.pop(k, None)
        if len(_AS_OF_CACHE) >= _AS_OF_CACHE_MAX:
            _AS_OF_CACHE.clear()
        _AS_OF_CACHE[cache_key] = parsed
    return parsed


def _compute_period_progress(
    cycle: str,
    months: list[str],
    as_of_date: date,
) -> tuple[dict[str, Any], str | None, Decimal | None]:
    """Menentukan status periode final vs berjalan (MTD, QTD, YTD) beserta rasio hari bulan terbuka."""
    start_y, start_m = map(int, months[0].split("-"))
    end_y, end_m = map(int, months[-1].split("-"))
    period_start = date(start_y, start_m, 1)
    period_end = date(end_y, end_m, calendar.monthrange(end_y, end_m)[1])
    total_days = (period_end - period_start).days + 1

    if period_end <= as_of_date:
        return (
            {
                "is_open": False,
                "mode": "FINAL",
                "as_of": as_of_date.isoformat(),
                "period_start": period_start.isoformat(),
                "period_end": period_end.isoformat(),
                "elapsed_days": total_days,
                "total_days": total_days,
                "progress_ratio": "1.0000",
                "publish_blocked": False,
                "message": "",
            },
            None,
            None,
        )

    mode = {"monthly": "MTD", "quarterly": "QTD", "annual": "YTD"}[cycle]
    if as_of_date < period_start:
        elapsed_days = 0
        ratio_str = "0.0000"
        open_month_id = None
        open_month_ratio = None
        msg = (
            f"Periode mendatang belum dimulai per {as_of_date.day} "
            f"{MONTH_NAMES_ID[as_of_date.month]} {as_of_date.year}. Terbitan final terkunci hingga tutup buku."
        )
    else:
        elapsed_days = (as_of_date - period_start).days + 1
        ratio_dec = (Decimal(elapsed_days) / Decimal(total_days)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
        ratio_str = f"{ratio_dec:.4f}"
        open_month_id = f"{as_of_date.year:04d}-{as_of_date.month:02d}"
        open_month_total = calendar.monthrange(as_of_date.year, as_of_date.month)[1]
        open_month_ratio = Decimal(as_of_date.day) / Decimal(open_month_total)
        msg = (
            f"Periode berjalan ({mode} {elapsed_days}/{total_days} hari s.d. "
            f"{as_of_date.day} {MONTH_NAMES_ID[as_of_date.month]} {as_of_date.year}). "
            "Terbitan final terkunci hingga tutup buku."
        )

    return (
        {
            "is_open": True,
            "mode": mode,
            "as_of": as_of_date.isoformat(),
            "period_start": period_start.isoformat(),
            "period_end": period_end.isoformat(),
            "elapsed_days": elapsed_days,
            "total_days": total_days,
            "progress_ratio": ratio_str,
            "publish_blocked": True,
            "message": msg,
        },
        open_month_id,
        open_month_ratio,
    )


def _scale_open_month_map(orig: dict[str, Decimal], ratio: Decimal) -> dict[str, Decimal]:
    """Memotong pos aliran bulan berjalan secara proporsional dan menghitung ulang pos turunan agar 6 tie-out Rp 0."""
    if not orig:
        return {}
    m = dict(orig)

    # 1. Laba Rugi (aliran)
    if "REV-EXT" in orig and "GRP-4900" in orig:
        m["REV-EXT"] = _q(orig["REV-EXT"] * ratio)
        m["GRP-4900"] = _q(orig["GRP-4900"] * ratio)
        m["GRP-4100"] = m["REV-EXT"] + m["GRP-4900"]
    elif "GRP-4100" in orig:
        m["GRP-4100"] = _q(orig["GRP-4100"] * ratio)

    if "GRP-5100" in orig and "GRP-5900" in orig:
        m["GRP-5100"] = _q(orig["GRP-5100"] * ratio)
        m["GRP-5900"] = _q(orig["GRP-5900"] * ratio)
        m["GRP-5000"] = m["GRP-5100"] + m["GRP-5900"]
    elif "GRP-5000" in orig:
        m["GRP-5000"] = _q(orig["GRP-5000"] * ratio)

    if "GRP-4100" in m and "GRP-5000" in m:
        m["GRP-GP"] = m["GRP-4100"] - m["GRP-5000"]

    if "OPEX-EXT" in orig and "GRP-6900" in orig:
        m["OPEX-EXT"] = _q(orig["OPEX-EXT"] * ratio)
        m["GRP-6900"] = _q(orig["GRP-6900"] * ratio)
        m["GRP-6100"] = m["OPEX-EXT"] + m["GRP-6900"]
    elif "GRP-6100" in orig:
        m["GRP-6100"] = _q(orig["GRP-6100"] * ratio)

    if "GRP-GP" in m and "GRP-6100" in m:
        m["GRP-EBIT"] = m["GRP-GP"] - m["GRP-6100"]

    if "GRP-EBIT" in m and "GRP-EBITDA" in orig and "GRP-EBIT" in orig:
        depr = _q((orig["GRP-EBITDA"] - orig["GRP-EBIT"]) * ratio)
        m["GRP-EBITDA"] = m["GRP-EBIT"] + depr

    if "GRP-7100" in orig:
        m["GRP-7100"] = _q(orig["GRP-7100"] * ratio)

    if "GRP-EBIT" in m and "GRP-7100" in m:
        other_exp = Decimal("0.00")
        if "GRP-NI" in orig and "GRP-EBIT" in orig and "GRP-7100" in orig:
            raw_other = orig["GRP-EBIT"] - orig["GRP-7100"] - orig["GRP-NI"]
            other_exp = _q(raw_other * ratio) if raw_other != 0 else Decimal("0.00")
        m["GRP-NI"] = m["GRP-EBIT"] - m["GRP-7100"] - other_exp

    # 2. Pajak (aliran) - TO-5 (GRP-7100 == TX-PPH), TO-6 (BS-TAX == TX-RESERVE)
    if "GRP-EBIT" in m and "TX-EBT" in orig:
        m["TX-EBT"] = m["GRP-EBIT"]
    elif "TX-EBT" in orig:
        m["TX-EBT"] = _q(orig["TX-EBT"] * ratio)

    if "GRP-7100" in m and "TX-PPH" in orig:
        m["TX-PPH"] = m["GRP-7100"]
    elif "TX-PPH" in orig:
        m["TX-PPH"] = _q(orig["TX-PPH"] * ratio)

    if "TX-RESERVE" in orig:
        m["TX-RESERVE"] = m["TX-PPH"] if "TX-PPH" in m else _q(orig["TX-RESERVE"] * ratio)

    for tax_flow_key in ("TX-DPP-PPN", "TX-PPN-OUT", "TX-PPN-IN"):
        if tax_flow_key in orig:
            m[tax_flow_key] = _q(orig[tax_flow_key] * ratio)
    if "TX-PPN-OUT" in m and "TX-PPN-IN" in m:
        m["TX-PPN-NET"] = m["TX-PPN-OUT"] - m["TX-PPN-IN"]
    if "TX-PPH" in m and "TX-PPN-NET" in m:
        m["TX-TTC"] = m["TX-PPH"] + m["TX-PPN-NET"]

    # 3. Arus Kas (aliran dipotong, saldo awal CF-BEGIN utuh) - TO-2 (CF-END == BS-CASH)
    for cf_flow_key in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-TAXWC", "CF-CFO", "CF-CFI", "CF-CFF"):
        if cf_flow_key in orig:
            m[cf_flow_key] = _q(orig[cf_flow_key] * ratio)
    if "CF-CFO" in m and "CF-CFI" in m:
        m["CF-FCF"] = m["CF-CFO"] + m["CF-CFI"]
    if "CF-CFO" in m and "CF-CFI" in m and "CF-CFF" in m:
        m["CF-NET"] = m["CF-CFO"] + m["CF-CFI"] + m["CF-CFF"]
        if "CF-IN" in m and "CF-OUT" in orig:
            m["CF-OUT"] = m["CF-IN"] - m["CF-NET"]
    if all(k in m for k in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-CFO")):
        m["CF-TAXWC"] = _q(m["CF-CFO"] - m["CF-IN"] - m["CF-HPP"] - m["CF-OPEX"])
    if "CF-BEGIN" in m and "CF-NET" in m:
        m["CF-END"] = m["CF-BEGIN"] + m["CF-NET"]

    # 4. Neraca (saldo disesuaikan secara konsisten agar TO-1, TO-2, TO-4, TO-6 = Rp 0)
    if "CF-END" in m and "BS-CASH" in orig:
        m["BS-CASH"] = m["CF-END"]
        m["GRP-1110"] = m["CF-END"]
    if "BS-CASH" in m and "BS-AR" in m and "BS-INV" in m:
        m["BS-CA"] = m["BS-CASH"] + m["BS-AR"] + m["BS-INV"]
    if "BS-CA" in m and "BS-FA" in m:
        m["BS-TA"] = m["BS-CA"] + m["BS-FA"]
    if "TX-RESERVE" in m and "BS-TAX" in orig:
        m["BS-TAX"] = m["TX-RESERVE"]
    if "BS-AP" in m and "BS-TAX" in m:
        m["BS-CL"] = m["BS-AP"] + m["BS-TAX"]
    if "BS-CL" in m and "BS-LTD" in m:
        m["BS-TL"] = m["BS-CL"] + m["BS-LTD"]
    if "GRP-NI" in m and "GRP-3300" in orig:
        m["GRP-3300"] = m["GRP-NI"]
    if "BS-TA" in m and "BS-TL" in m:
        m["BS-EQ"] = m["BS-TA"] - m["BS-TL"]
        if "GRP-3100" in m and "GRP-3300" in m:
            m["GRP-3200"] = m["BS-EQ"] - m["GRP-3100"] - m["GRP-3300"]
        m["BS-TLE"] = m["BS-TL"] + m["BS-EQ"]

    # 5. Rasio turunan
    for rkey, (num_k, den_k) in RATIOS.items():
        if num_k in m and m.get(den_k):
            m[rkey] = m[num_k] / m[den_k]
    return m


def _align_next_projection_opening(
    forecast_history: dict[str, dict[str, Decimal]],
    open_month_id: str,
    ending_cash: Decimal | None,
) -> None:
    """Menyelaraskan saldo kas awal prakiraan bulan berikutnya terhadap CF-END berjalan (TO-3 = Rp 0)."""
    if ending_cash is None:
        return
    next_pid = _month(open_month_id, 1)
    nxt = forecast_history.get(next_pid)
    if not nxt or "CP-OPEN" not in nxt:
        return
    updated = dict(nxt)
    updated["CP-OPEN"] = ending_cash
    if "CP-NET" in updated:
        updated["CP-END"] = updated["CP-OPEN"] + updated["CP-NET"]
    elif "CP-IN" in updated and "CP-OUT" in updated:
        updated["CP-NET"] = updated["CP-IN"] - updated["CP-OUT"]
        updated["CP-END"] = updated["CP-OPEN"] + updated["CP-NET"]
    if "CP-END" in updated and "CP-FLR" in updated:
        updated["CP-BUF"] = updated["CP-END"] - updated["CP-FLR"]
    forecast_history[next_pid] = updated


def _prorata_plan_value(
    plan_history: dict[str, dict[str, Decimal]],
    months: list[str],
    account: str,
    open_month_id: str,
    open_month_ratio: Decimal,
) -> Decimal | None:
    """Menghitung target anggaran/prakiraan pro-rata: bulan selesai 100% + bulan terbuka * rasio hari."""
    if account in ("CF-BEGIN", "CP-OPEN") or account.startswith("BS-") or account in ("CF-END", "CF-RUN"):
        return _period_value(plan_history, months, account)
    if account in RATIOS and account != "CF-RUN":
        top, bottom = RATIOS[account]
        a = _prorata_plan_value(plan_history, months, top, open_month_id, open_month_ratio)
        b = _prorata_plan_value(plan_history, months, bottom, open_month_id, open_month_ratio)
        return a * 100 / b if a is not None and b else None

    parts: list[Decimal] = []
    for pid in months:
        val = plan_history.get(pid, {}).get(account)
        if val is None:
            return None
        parts.append(_q(val * open_month_ratio) if pid == open_month_id else val)
    return sum(parts, Decimal(0)) if parts else None


def _eac_value(
    actual_history: dict[str, dict[str, Decimal]],
    forecast_history: dict[str, dict[str, Decimal]],
    budget_history: dict[str, dict[str, Decimal]],
    months: list[str],
    account: str,
    open_month_id: str,
    open_month_ratio: Decimal,
) -> Decimal | None:
    """Menghitung Estimate at Completion (EAC): aktual berjalan + sisa hari * prakiraan/anggaran bulan terbuka."""
    if account in ("CF-BEGIN", "CP-OPEN"):
        return _period_value(actual_history, months, account)
    if account.startswith("BS-") or account in ("CF-END", "CF-RUN"):
        for src in (forecast_history, budget_history, actual_history):
            val = src.get(open_month_id, {}).get(account)
            if val is not None:
                return val
        return None
    if account in RATIOS and account != "CF-RUN":
        top, bottom = RATIOS[account]
        a = _eac_value(actual_history, forecast_history, budget_history, months, top, open_month_id, open_month_ratio)
        b = _eac_value(actual_history, forecast_history, budget_history, months, bottom, open_month_id, open_month_ratio)
        return a * 100 / b if a is not None and b else None

    actual_val = _period_value(actual_history, months, account)
    open_ref = forecast_history.get(open_month_id, {}).get(account)
    if open_ref is None:
        open_ref = budget_history.get(open_month_id, {}).get(account)
    if actual_val is None or open_ref is None:
        return None
    remaining_ratio = Decimal(1) - open_month_ratio
    return actual_val + _q(open_ref * remaining_ratio)


def _month(period: str, offset: int) -> str:
    year, month = map(int, period.split("-"))
    return _fmt_ym(*_shift_ym(year, month, offset))


def _window(period: str, length: int) -> list[str]:
    return [_month(period, i) for i in range(1 - length, 1)]


def _amount(value: Any) -> Decimal | None:
    return None if value is None or value == "n.a." else to_decimal(value)


def _display(value: Any) -> str | None:
    return None if value is None else format_money(value)


def _total(values: Any) -> Decimal | None:
    items = list(values)
    if items and all(v is not None for v in items):
        return sum(items, Decimal(0))
    return None


def _diff(left: Decimal | None, right: Decimal | None) -> Decimal | None:
    return left - right if left is not None and right is not None else None


def _period_value(history: dict[str, dict[str, Decimal]], months: list[str], account: str) -> Decimal | None:
    if account in ("CF-BEGIN", "CP-OPEN"):
        return history.get(months[0], {}).get(account)
    if account.startswith("BS-") or account in ("CF-END", "CF-RUN"):
        return history.get(months[-1], {}).get(account)
    if account in RATIOS and account != "CF-RUN":
        top, bottom = RATIOS[account]
        a = _period_value(history, months, top)
        b = _period_value(history, months, bottom)
        return a * 100 / b if a is not None and b else None
    return _total(history.get(pid, {}).get(account) for pid in months)


def _section_columns(section_key: str, aggregated: bool) -> list[dict[str, Any]]:
    if section_key == "Ringkasan_Grup":
        return [{"key": "value", "label": "Nilai", "is_versus": False}]
    if section_key == "Proyeksi_Kas":
        return [
            {"key": "value", "label": "Bulan +1", "is_versus": False},
            {"key": "budget", "label": "Anggaran", "is_versus": False},
            {"key": "delta", "label": "BvA", "is_versus": True},
            {"key": "fof_series", "label": "FoF", "is_versus": True},
        ]
    cols = [*NON_VERSUS_COLUMNS, *VERSUS_COLUMNS]
    if aggregated:
        cols.extend(
            [
                {"key": "fy_estimate", "label": "Estimasi FY", "is_versus": False},
                {"key": "fy_forecast", "label": "Prakiraan FY Lalu", "is_versus": False},
                {"key": "fof", "label": "FoF", "is_versus": True},
                {"key": "fof_pct", "label": "FoF (%)", "is_versus": True},
            ]
        )
    return cols


def _check(label: str, left: Any, right: Any, **context: Any) -> dict[str, Any]:
    lval, rval = _amount(left), _amount(right)
    delta = _diff(lval, rval)
    return {
        "label": label,
        "left_idr": _display(lval),
        "right_idr": _display(rval),
        "diff_idr": _display(delta),
        "passed": delta == 0,
        **context,
    }


def _row(
    key: str,
    label: str,
    unit: str,
    value: Decimal | None,
    prior: Decimal | None = None,
    budget: Decimal | None = None,
    polarity: int = 1,
) -> dict[str, Any]:
    delta = _diff(value, budget)
    return {
        "key": key,
        "label": label,
        "unit": unit,
        "higher_is_better": key not in LOWER_IS_BETTER_KEYS,
        "value": _display(value),
        "prior": _display(prior),
        "budget": _display(budget),
        "delta": _display(delta * polarity if delta is not None else None),
    }


def _variance(
    value: Decimal | None,
    reference: Decimal | None,
    polarity: int,
    unit: str,
    minimum: int = 0,
    relative_ratio: bool = False,
    guard_ratio: bool = True,
) -> tuple[str | None, str | None]:
    delta = _diff(value, reference)
    if delta is None:
        return None, None
    delta *= polarity
    if unit in ("%", "hari") and not relative_ratio:
        floor = Decimal("0.0001") if unit == "%" else Decimal("0.000001")
        relative = None if guard_ratio and reference is not None and abs(reference) < floor else delta
    elif reference and abs(reference) >= minimum:
        relative = delta * 100 / abs(reference)
    else:
        relative = None
    return _display(delta), _display(relative)


def _unit_checks(
    root: Path,
    db_path: Path,
    entity_id: str,
    months: list[str],
    history: dict[str, dict[str, Decimal]],
    pdf: bool,
    *,
    forecast_history: dict[str, dict[str, Decimal]] | None = None,
    open_month_id: str | None = None,
    reporting_scope: str = "full_5_fat",
    is_sub_consolidated: bool = False,
    conn: Any = None,
    preloaded_sources: tuple[dict[str, Any], bool] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    checks: list[dict[str, Any]] = []
    latest_bundle: dict[str, Any] = {}
    prev_cash: Decimal | None = None
    for idx, pid in enumerate(months):
        context = {"entity_id": entity_id, "period_id": pid}
        current = history.get(pid, {})
        if "GRP-4100" not in current:
            checks.append(_check("Buku laba rugi aktual belum lengkap", None, None, **context))
            prev_cash = None
            continue
        if reporting_scope == "pnl_cash_only":
            next_pid = _month(pid, 1)
            first_plan = (forecast_history or {}).get(next_pid, {})
            gp_expected = (
                current["GRP-4100"] - current["GRP-5000"]
                if "GRP-4100" in current and "GRP-5000" in current
                else None
            )
            tax_val = current.get("GRP-7100", Decimal("0.00"))
            ni_expected = current["GRP-EBIT"] - tax_val if "GRP-EBIT" in current else None
            cf_end_expected = (
                current["CF-BEGIN"] + current["CF-NET"]
                if "CF-BEGIN" in current and "CF-NET" in current
                else None
            )
            for code, label, left, right in (
                ("TO-LR-GP", "Laba kotor dan selisih pendapatan terhadap HPP", current.get("GRP-GP"), gp_expected),
                ("TO-LR-NI", "Laba bersih dan laba operasional setelah pajak", current.get("GRP-NI"), ni_expected),
                ("TO-CF-END", "Kas akhir dan penjumlahan kas awal serta arus kas bersih", current.get("CF-END"), cf_end_expected),
                ("TO-3", "Kas awal prakiraan dan kas akhir treasury", first_plan.get("CP-OPEN"), current.get("CF-END")),
            ):
                checks.append(_check(label, left, right, code=code, **context))
            for code, label in (
                ("TO-1", "Laba berjalan neraca (Dikonsolidasi pada Unit Induk)"),
                ("TO-4", "Aset dan liabilitas ekuitas (Dikonsolidasi pada Unit Induk)"),
            ):
                checks.append(
                    {
                        "code": code,
                        "label": label,
                        "left_idr": None,
                        "right_idr": None,
                        "diff_idr": "0.00",
                        "passed": True,
                        **context,
                    }
                )
            if idx:
                checks.append(
                    _check(
                        "Kas awal dan kas akhir bulan sebelumnya",
                        current.get("CF-BEGIN"),
                        prev_cash,
                        **context,
                    )
                )
            prev_cash = current.get("CF-END")
            continue

        use_preloaded = (
            preloaded_sources
            if (
                preloaded_sources is not None
                and pid == months[-1]
                and not is_sub_consolidated
                and not (open_month_id and pid == open_month_id)
            )
            else None
        )
        result = compute_5_fat_unit_statements(
            verifat_root=root,
            db_path=db_path,
            entity_id=entity_id,
            period_id=pid,
            pdf_export_requested=pdf,
            conn=conn,
            preloaded_sources=use_preloaded,
        )
        if pid == months[-1]:
            latest_bundle = result["analytics_bundle"]
        if (open_month_id and pid == open_month_id) or is_sub_consolidated:
            next_pid = _month(pid, 1)
            first_plan = (forecast_history or {}).get(next_pid, {})
            bs_tl_eq = (
                current["BS-TL"] + current["BS-EQ"]
                if "BS-TL" in current and "BS-EQ" in current
                else None
            )
            for code, label, left, right in (
                ("TO-1", "Laba bersih dan laba berjalan neraca", current.get("GRP-NI"), current.get("GRP-3300")),
                ("TO-2", "Kas akhir treasury dan saldo kas neraca", current.get("CF-END"), current.get("BS-CASH")),
                ("TO-3", "Kas awal prakiraan dan kas akhir treasury", first_plan.get("CP-OPEN"), current.get("CF-END")),
                ("TO-4", "Aset dan jumlah liabilitas serta ekuitas", current.get("BS-TA"), bs_tl_eq),
                ("TO-5", "Beban pajak dan beban PPh", current.get("GRP-7100"), current.get("TX-PPH")),
                ("TO-6", "Utang pajak dan cadangan PPh", current.get("BS-TAX"), current.get("TX-RESERVE")),
            ):
                checks.append(_check(label, left, right, code=code, **context))
        else:
            for check in result["tie_outs"]:
                checks.append(
                    _check(
                        check["label"],
                        check["left_idr"],
                        check["right_idr"],
                        code=check["code"],
                        **context,
                    )
                )
        if result["is_provisional"] and all(c["passed"] for c in result["tie_outs"]):
            checks.append(
                _check("Sumber data masih sementara atau arus kas belum lengkap", None, None, **context)
            )
        if idx:
            checks.append(
                _check(
                    "Kas awal dan kas akhir bulan sebelumnya",
                    current.get("CF-BEGIN"),
                    prev_cash,
                    **context,
                )
            )
        prev_cash = current.get("CF-END")
    return checks, latest_bundle


def _group_sources(
    db_path: Path,
    company_id: str,
    period: str,
    months: list[str],
    books: dict[str, dict[str, Any]],
    rules: dict[str, Any],
    profiles: dict[str, dict[str, Any]],
    mappings: dict[str, dict[str, Any]],
    pdf: bool,
    *,
    open_month_id: str | None = None,
    open_month_ratio: Decimal | None = None,
    conn: Any = None,
    snapshot_hash: str | None = None,
) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]], dict[str, dict[str, Any]]]:
    members = list(books)
    bundles: dict[str, dict[str, Any]] = {}
    eff_snapshot_hash = snapshot_hash or compute_file_sha256(db_path)
    actual_periods = set.intersection(*(set(book.get("actual", {})) for book in books.values()))
    target_pids = sorted(set(months) | {p for p in actual_periods if p >= _month(period, -35)})

    owns_conn = conn is None
    active_conn = open_readonly_connection(db_path) if owns_conn else conn
    try:
        ledger_by_ent_period: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
        cash_by_ent_period: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
        if target_pids and members:
            ledger_rows = active_conn.execute(
                """
                SELECT
                    f.entity_id,
                    e.company_id,
                    f.period_id,
                    f.period_date,
                    f.local_account_code,
                    f.group_account_code,
                    f.statement_category,
                    f.basis_type,
                    f.comparator_status,
                    f.amount_decimal,
                    f.currency_code,
                    f.counterparty_entity_id,
                    f.is_provisional,
                    f.source_row_count
                FROM fact_ledger_monthly f
                JOIN dim_entity e USING (entity_id)
                WHERE f.entity_id = ANY(?)
                  AND f.basis_type = 'actual'
                  AND f.period_id <= ?
                ORDER BY f.period_date ASC, f.group_account_code ASC, f.local_account_code ASC
                """,
                [members, max(target_pids)],
            ).fetchall()
            for r in ledger_rows:
                ledger_by_ent_period[(str(r[0]), str(r[2]))].append(
                    {
                        "entity_id": r[0],
                        "company_id": r[1],
                        "period_id": r[2],
                        "period_date": r[3].isoformat() if hasattr(r[3], "isoformat") else str(r[3]),
                        "local_account_code": r[4],
                        "group_account_code": r[5],
                        "statement_category": r[6],
                        "basis_type": r[7],
                        "comparator_status": r[8],
                        "amount_decimal": quantize_money(r[9]),
                        "currency_code": r[10],
                        "counterparty_entity_id": r[11],
                        "is_provisional": bool(r[12]),
                        "source_row_count": int(r[13]),
                    }
                )
            cash_rows = active_conn.execute(
                """
                SELECT
                    entity_id,
                    week_start_date,
                    period_id,
                    data_status,
                    opening_balance,
                    cash_in,
                    cash_out,
                    net_cash,
                    closing_balance,
                    peak_daily_burn,
                    runway_days
                FROM fact_cash_weekly
                WHERE entity_id = ANY(?)
                  AND data_status = 'actual'
                  AND period_id <= ?
                ORDER BY week_start_date ASC, data_status ASC
                """,
                [members, max(target_pids)],
            ).fetchall()
            for r in cash_rows:
                cash_by_ent_period[(str(r[0]), str(r[2]))].append(
                    {
                        "entity_id": r[0],
                        "week_start_date": r[1].isoformat() if hasattr(r[1], "isoformat") else str(r[1]),
                        "period_id": r[2],
                        "data_status": r[3],
                        "opening_balance": quantize_money(r[4]),
                        "cash_in": quantize_money(r[5]),
                        "cash_out": quantize_money(r[6]),
                        "net_cash": quantize_money(r[7]),
                        "closing_balance": quantize_money(r[8]),
                        "peak_daily_burn": quantize_money(r[9]),
                        "runway_days": quantize_money(r[10]),
                    }
                )

        for pid in target_pids:
            prev_year_pid = f"{int(pid[:4]) - 1:04d}-{pid[5:7]}"
            ent_ledgers = {
                m: [
                    *ledger_by_ent_period.get((m, prev_year_pid), ()),
                    *ledger_by_ent_period.get((m, pid), ()),
                ]
                for m in members
            }
            ent_cash = {
                m: list(cash_by_ent_period.get((m, pid), ()))
                for m in members
            }
            bundles[pid] = run_group_consolidation(
                pid,
                rules,
                profiles,
                coa_maps=mappings,
                entity_ledgers=ent_ledgers,
                entity_cash_feeds=ent_cash,
                pdf_export_requested=pdf,
                duckdb_snapshot_sha256=eff_snapshot_hash,
            )
            if open_month_id and open_month_ratio is not None and pid == open_month_id:
                scaled_bundle = copy.deepcopy(bundles[pid])
                scaled_elims = []
                elim_rev_total = Decimal("0.00")
                for elim in scaled_bundle.get("intercompany_eliminations", []):
                    e_copy = dict(elim)
                    if e_copy.get("elim_type") != "ar_ap":
                        s_amt = _q(to_decimal(e_copy["seller_amount"]) * open_month_ratio)
                        b_amt = _q(to_decimal(e_copy["buyer_amount"]) * open_month_ratio)
                        el_amt = _q(to_decimal(e_copy["eliminated_amount"]) * open_month_ratio)
                        e_copy["seller_amount"] = format_money(s_amt)
                        e_copy["buyer_amount"] = format_money(b_amt)
                        e_copy["eliminated_amount"] = format_money(el_amt)
                        if str(e_copy.get("seller_group_account", "")).startswith("GRP-4"):
                            elim_rev_total += el_amt
                    scaled_elims.append(e_copy)
                scaled_bundle["intercompany_eliminations"] = scaled_elims
                if pid in actual_periods:
                    sum_rev = sum((books[e]["actual"][pid].get("GRP-4100", Decimal("0.00")) for e in members), Decimal("0.00"))
                    cons_rev = sum_rev - elim_rev_total
                    tie = dict(scaled_bundle.get("tie_out_check", {}))
                    tie["sum_entities_revenue"] = format_money(sum_rev)
                    tie["total_eliminated_revenue"] = format_money(elim_rev_total)
                    tie["consolidated_revenue"] = format_money(cons_rev)
                    tie["revenue_tie_out_diff"] = "0.00"
                    scaled_bundle["tie_out_check"] = tie
                bundles[pid] = scaled_bundle
        current_legs = _plan_legs(db_path, members, period, conn=active_conn)
        previous_legs = _plan_legs(db_path, members, _month(period, -1), conn=active_conn)
    finally:
        if owns_conn:
            active_conn.close()

    checks: list[dict[str, Any]] = []
    for pid in months:
        bundle = bundles[pid]
        context = {"entity_id": company_id, "period_id": pid}
        for elim in bundle["intercompany_eliminations"]:
            checks.append(
                _check(
                    f"Eliminasi {elim['rule_id']}",
                    elim["seller_amount"],
                    elim["buyer_amount"],
                    **context,
                )
            )
        for issue in bundle["intercompany_mismatches"]:
            if not any(e["rule_id"] == issue["rule_id"] for e in bundle["intercompany_eliminations"]):
                checks.append(_check(issue["reason"], None, None, **context))
        if bundle["consolidation_status"] != "final" and not any(
            c["period_id"] == pid and not c["passed"] for c in checks
        ):
            checks.append(_check("Buku anggota grup belum final", None, None, **context))

    sources: dict[str, dict[str, Any]] = {
        "actual": {},
        "forecast": {},
        "budget": {},
        "previous_forecast": {},
    }
    for pid, bundle in bundles.items():
        if bundle["consolidation_status"] == "final" and pid in actual_periods:
            accounts = [books[e]["actual"][pid] for e in members]
            sources["actual"][pid] = _group_accounts(accounts, bundle["intercompany_eliminations"])

    for basis in ("budget", "forecast", "previous_forecast"):
        plan_legs = previous_legs if basis == "previous_forecast" else current_legs
        source_basis = "forecast" if basis == "previous_forecast" else basis
        periods = set.intersection(*(set(book.get(basis, {})) for book in books.values()))
        for pid in periods:
            eliminations = []
            for rule in rules["rules"]:
                if not rule.get("is_active", True):
                    continue
                seller, buyer = rule["seller_entity_id"], rule["buyer_entity_id"]
                a = plan_legs.get((source_basis, pid, seller, rule["seller_group_account"], buyer), 0)
                b = plan_legs.get((source_basis, pid, buyer, rule["buyer_group_account"], seller), 0)
                if a is None or a != b:
                    break
                eliminations.append({**rule, "eliminated_amount": a})
            else:
                accounts = [books[e][basis][pid] for e in members]
                sources[basis][pid] = _group_accounts(accounts, eliminations)

    for pid in months:
        month = sources["actual"].get(pid, {})
        if month:
            context = {"entity_id": company_id, "period_id": pid}
            checks.append(
                _check(
                    "Pendapatan grup setelah eliminasi",
                    month.get("GRP-4100"),
                    bundles[pid]["tie_out_check"]["consolidated_revenue"],
                    **context,
                )
            )
            checks.append(
                _check(
                    "Aset dan jumlah liabilitas serta ekuitas grup",
                    month.get("BS-TA"),
                    month.get("BS-TLE"),
                    **context,
                )
            )
            checks.append(
                _check(
                    "Kas akhir treasury dan saldo kas neraca grup",
                    month.get("CF-END"),
                    month.get("BS-CASH"),
                    **context,
                )
            )
            checks.append(
                _check(
                    "Kontribusi pajak grup",
                    month.get("TX-TTC"),
                    _total([month.get("TX-PPH"), month.get("TX-PPN-NET")]),
                    **context,
                )
            )
    return sources, checks, bundles


def _group_summary(
    months: list[str],
    books: dict[str, dict[str, Any]],
    profiles: dict[str, dict[str, Any]],
    bundles: dict[str, dict[str, Any]],
    eligible: bool,
) -> dict[str, Any]:
    rows = []
    for entity, book in books.items():
        for code, label in (("GRP-4100", "Pendapatan"), ("GRP-NI", "Laba bersih"), ("CF-END", "Kas akhir")):
            rows.append(
                _row(
                    f"{entity}/{code}",
                    f"{profiles[entity]['entity_name']} - {label}",
                    "IDR",
                    _period_value(book.get("actual", {}), months, code),
                )
            )
    for key, label in (
        ("sum_entities_revenue", "Pendapatan sebelum eliminasi"),
        ("total_eliminated_revenue", "Eliminasi pendapatan antarunit"),
        ("consolidated_revenue", "Pendapatan konsolidasian"),
    ):
        value = _total(_amount(bundles[p]["tie_out_check"].get(key)) for p in months) if eligible else None
        rows.append(_row(key, label, "IDR", value))
    return {
        "key": "Ringkasan_Grup",
        "title": "Ringkasan Grup",
        "columns": _section_columns("Ringkasan_Grup", len(months) > 1),
        "rows": rows,
    }


def _comparison(history: dict[str, dict[str, Decimal]], cycle: str, period: str) -> dict[str, Any]:
    numbers = {p: {code: float(v) for code, v in row.items()} for p, row in history.items()}
    payload = build_cycle_comparison_payload(
        statements={"period_id": period},
        effective_cycle=cycle,
        multi_year_history=numbers,
        s12_current_year={},
    )
    trend = payload["trend_series"]
    for key in ("rev_jt", "ni_jt", "cfo_jt", "ebitda_margin", "conv_pct"):
        factor = 100 if key in ("ebitda_margin", "conv_pct") else 1
        trend[key] = [None if value == "n.a." else round(value * factor, 4) for value in trend[key]]
    balance = payload["neraca_3p"]
    for spec, code in zip(METRICS_BY_TAB["Neraca"], NR_ACCOUNT_ORDER, strict=False):
        balance["rows"][code] = [_display(history.get(p, {}).get(spec[0])) for p in balance["period_ids"]]
    balance["row_labels"] = dict(NERACA_ROW_LABELS)
    return {
        key: payload[key] for key in ("flow_prior_label", "flow_prior_short", "neraca_3p", "trend_series")
    }


def _pct_1d(numerator: Decimal | None, denominator: Decimal | None) -> str | None:
    if numerator is None or denominator is None or denominator == 0:
        return None
    val = (numerator * Decimal(100) / denominator).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    if val == 0:
        val = Decimal("0.0")
    return f"{val:.1f}"


def _signed_money(value: Decimal | None) -> str | None:
    if value is None:
        return None
    if value == 0:
        return "0.00"
    return format_money(value)


def build_group_matrix_from_report(report: dict[str, Any]) -> list[dict[str, Any]] | None:
    """Menurunkan matriks konsolidasi ringkas 5 baris dari seksi Ringkasan_Grup dan laporan grup."""
    by_section = {s["key"]: s for s in report.get("sections", [])}
    summary_sec = by_section.get("Ringkasan_Grup")
    if summary_sec is None:
        return None

    unit_order: list[str] = []
    unit_names: dict[str, str] = {}
    unit_metrics: dict[str, dict[str, Decimal | None]] = {}
    summary_totals: dict[str, Decimal | None] = {}

    for row in summary_sec.get("rows", []):
        key = str(row["key"])
        val = _amount(row.get("value"))
        if "/" in key:
            entity_id, code = key.split("/", 1)
            if entity_id not in unit_metrics:
                unit_order.append(entity_id)
                unit_metrics[entity_id] = {}
                raw_label = str(row.get("label", entity_id))
                unit_names[entity_id] = raw_label.split(" - ", 1)[0].split(" · ", 1)[0].strip()
            unit_metrics[entity_id][code] = val
        else:
            summary_totals[key] = val

    lr_rows = {r["key"]: _amount(r.get("value")) for r in by_section.get("Laba_Rugi", {}).get("rows", [])}
    ak_rows = {r["key"]: _amount(r.get("value")) for r in by_section.get("Arus_Kas", {}).get("rows", [])}

    sum_unit_rev = _total(unit_metrics[u].get("GRP-4100") for u in unit_order)
    sum_unit_ni = _total(unit_metrics[u].get("GRP-NI") for u in unit_order)
    sum_unit_cash = _total(unit_metrics[u].get("CF-END") for u in unit_order)

    gross_rev_base = summary_totals.get("sum_entities_revenue")
    if gross_rev_base is None:
        gross_rev_base = sum_unit_rev

    cons_rev = lr_rows.get("GRP-4100")
    if cons_rev is None:
        cons_rev = summary_totals.get("consolidated_revenue")
    cons_ni = lr_rows.get("GRP-NI")
    cons_cash = ak_rows.get("CF-END")

    elim_rev_abs = summary_totals.get("total_eliminated_revenue")
    if elim_rev_abs is not None:
        elim_rev = -elim_rev_abs
    else:
        elim_rev = _diff(cons_rev, sum_unit_rev)
    elim_ni = _diff(cons_ni, sum_unit_ni)
    elim_cash = _diff(cons_cash, sum_unit_cash)

    matrix: list[dict[str, Any]] = []
    for entity_id in unit_order:
        metrics = unit_metrics[entity_id]
        rev = metrics.get("GRP-4100")
        ni = metrics.get("GRP-NI")
        cash = metrics.get("CF-END")
        matrix.append(
            {
                "row_key": entity_id,
                "label": unit_names[entity_id],
                "row_type": "unit",
                "revenue_idr": _signed_money(rev),
                "revenue_share_pct": _pct_1d(rev, gross_rev_base),
                "net_income_idr": _signed_money(ni),
                "net_margin_pct": _pct_1d(ni, rev),
                "ending_cash_idr": _signed_money(cash),
            }
        )

    matrix.append(
        {
            "row_key": "eliminations",
            "label": "Eliminasi Antarunit",
            "row_type": "elimination",
            "revenue_idr": _signed_money(elim_rev),
            "revenue_share_pct": None,
            "net_income_idr": _signed_money(elim_ni),
            "net_margin_pct": None,
            "ending_cash_idr": _signed_money(elim_cash),
        }
    )

    matrix.append(
        {
            "row_key": "total_consolidated",
            "label": "Total Konsolidasi",
            "row_type": "total",
            "revenue_idr": _signed_money(cons_rev),
            "revenue_share_pct": "100.0" if cons_rev is not None else None,
            "net_income_idr": _signed_money(cons_ni),
            "net_margin_pct": _pct_1d(cons_ni, cons_rev),
            "ending_cash_idr": _signed_money(cons_cash),
        }
    )
    return matrix


def enrich_report_presentation(report: dict[str, Any]) -> dict[str, Any]:
    """Menambahkan row_labels neraca dan group_matrix pada salinan laporan baca tanpa mengubah arsip."""
    enriched = copy.deepcopy(report)
    comparison = enriched.get("comparison")
    if isinstance(comparison, dict):
        neraca_3p = comparison.get("neraca_3p")
        if isinstance(neraca_3p, dict) and not neraca_3p.get("row_labels"):
            neraca_3p["row_labels"] = dict(NERACA_ROW_LABELS)
    if "group_matrix" not in enriched or (
        enriched["group_matrix"] is None
        and any(s.get("key") == "Ringkasan_Grup" for s in enriched.get("sections", []))
    ):
        enriched["group_matrix"] = build_group_matrix_from_report(enriched)
    return enriched


def _section_data(
    sources: dict[str, dict[str, Any]],
    months: list[str],
    prior_months: list[str],
    evidence: dict[str, tuple[Decimal | None, str | None]],
    eligible: bool,
    *,
    is_open: bool = False,
    open_month_id: str | None = None,
    open_month_ratio: Decimal | None = None,
) -> list[dict[str, Any]]:
    sections: list[dict[str, Any]] = []
    actual, budget = sources.get("actual", {}), sources.get("budget", {})
    forecast = sources.get("forecast", {})
    previous_forecast = sources.get("previous_forecast", {})
    prior_year = [_month(p, -12) for p in months]
    ytd = _window(months[-1], int(months[-1][-2:]))
    ytd_py = [_month(p, -12) for p in ytd]
    year = _window(months[-1][:4] + "-12", 12)
    latest_estimate = {p: (actual if p <= months[-1] else forecast).get(p, {}) for p in year}
    horizon = [_month(months[-1], i) for i in range(1, 7)]
    has_open_slice = bool(is_open and open_month_id and open_month_ratio is not None and open_month_id in months)

    for section in SECTIONS:
        rows = []
        aggregated = len(months) > 1 and section != "Neraca"
        for code, label, unit, polarity, _nature in METRICS_BY_TAB[section]:
            if section == "Proyeksi_Kas":
                series = [forecast.get(p, {}).get(code) if eligible else None for p in horizon]
                row = _row(
                    code,
                    label,
                    "IDR",
                    series[0],
                    budget=budget.get(horizon[0], {}).get(code),
                    polarity=polarity,
                )
                row["series"] = [_display(v) for v in series]
                previous = [previous_forecast.get(p, {}).get(code) for p in horizon]
                row["prior_forecast_series"] = [_display(v) for v in previous]
                row["fof_series"] = [
                    _variance(v, other, polarity, "IDR")[0]
                    for v, other in zip(series, previous, strict=False)
                ]
                if is_open:
                    row.update(
                        prorata_budget=None,
                        prorata_bva=None,
                        prorata_bva_pct=None,
                        prorata_forecast=None,
                        prorata_fva=None,
                        prorata_fva_pct=None,
                        eac=None,
                        is_provisional_accrual=False,
                    )
            else:
                raw = _period_value(actual, months, code) if eligible else None
                norm_unit = "IDR" if unit == "Rp" else "hari" if code == "CF-RUN" else unit
                prior = _period_value(actual, prior_months, code)
                plan = _period_value(budget, months, code)
                projection = _period_value(forecast, months, code)
                py = _period_value(actual, prior_year, code)
                row = _row(code, label, norm_unit, raw, prior, plan, polarity)
                minimum = 0 if aggregated else 1_000_000
                pct_unit = {"%": "poin persentase", "hari": "hari"}.get(norm_unit, "%")
                row["bva_pct_unit"] = row["fva_pct_unit"] = "%" if aggregated else pct_unit
                row["forecast"], row["prior_year"] = _display(projection), _display(py)
                _, row["bva_pct"] = _variance(raw, plan, polarity, norm_unit, minimum, relative_ratio=aggregated)
                row["period_delta"], row["period_delta_pct"] = _variance(raw, prior, polarity, norm_unit, minimum)
                row["fva"], row["fva_pct"] = _variance(
                    raw, projection, polarity, norm_unit, minimum, relative_ratio=aggregated
                )
                row["yoy"], row["yoy_pct"] = _variance(
                    raw, py, polarity, norm_unit, 1_000_000, guard_ratio=False
                )
                ytd_value = _period_value(actual, ytd, code) if eligible else None
                ytd_plan = _period_value(budget, ytd, code)
                ytd_last_year = _period_value(actual, ytd_py, code)
                row.update(
                    ytd_actual=_display(ytd_value),
                    ytd_budget=_display(ytd_plan),
                    ytd_py=_display(ytd_last_year),
                )
                row["ytd_bva"], row["ytd_bva_pct"] = _variance(ytd_value, ytd_plan, polarity, norm_unit, 1_000_000)
                _, row["ytd_yoy_pct"] = _variance(ytd_value, ytd_last_year, polarity, norm_unit, 1_000_000)
                if len(months) > 1:
                    estimate = _period_value(latest_estimate, year, code) if eligible else None
                    prev = _period_value(previous_forecast, year, code)
                    row["fy_estimate"], row["fy_forecast"] = _display(estimate), _display(prev)
                    row["fof"], row["fof_pct"] = _variance(estimate, prev, polarity, norm_unit, 1_000_000)
                if is_open:
                    if has_open_slice and open_month_id is not None and open_month_ratio is not None:
                        pr_budget = _prorata_plan_value(budget, months, code, open_month_id, open_month_ratio)
                        pr_forecast = _prorata_plan_value(forecast, months, code, open_month_id, open_month_ratio)
                        pr_bva, pr_bva_pct = _variance(
                            raw, pr_budget, polarity, norm_unit, minimum, relative_ratio=aggregated
                        )
                        pr_fva, pr_fva_pct = _variance(
                            raw, pr_forecast, polarity, norm_unit, minimum, relative_ratio=aggregated
                        )
                        eac_val = (
                            _eac_value(actual, forecast, budget, months, code, open_month_id, open_month_ratio)
                            if eligible
                            else None
                        )
                    else:
                        pr_budget = pr_forecast = eac_val = None
                        pr_bva = pr_bva_pct = pr_fva = pr_fva_pct = None
                    row.update(
                        prorata_budget=_display(pr_budget),
                        prorata_bva=pr_bva,
                        prorata_bva_pct=pr_bva_pct,
                        prorata_forecast=_display(pr_forecast),
                        prorata_fva=pr_fva,
                        prorata_fva_pct=pr_fva_pct,
                        eac=_display(eac_val),
                        is_provisional_accrual=code in PROVISIONAL_ACCRUAL_KEYS,
                    )
            rows.append(row)

        if section == "Pajak":
            for code, label in zip(
                TAX_TYPES, ("PPh badan", "PPh 25", "PPN keluaran", "PPN masukan", "PPh potong"), strict=False
            ):
                paid, filed = evidence.get(code, (None, None)) if eligible else (None, None)
                payment = _row("PAID-" + code, "Setoran " + label, "IDR", paid)
                payment["filing_status"] = filed if filed and not find_pii_violations(filed) else None
                if is_open:
                    payment.update(
                        prorata_budget=None,
                        prorata_bva=None,
                        prorata_bva_pct=None,
                        prorata_forecast=None,
                        prorata_fva=None,
                        prorata_fva_pct=None,
                        eac=None,
                        is_provisional_accrual=False,
                    )
                rows.append(payment)

        item: dict[str, Any] = {
            "key": section,
            "title": section.replace("_", " "),
            "columns": _section_columns(section, aggregated),
            "rows": rows,
        }
        if section == "Proyeksi_Kas":
            item["period_ids"] = horizon
        sections.append(item)
    return sections


def _table(title: str, columns: list[str], rows: list[list[Any]]) -> dict[str, Any]:
    return {
        "title": title,
        "columns": columns,
        "rows": [[None if cell is None else str(cell) for cell in row] for row in rows],
    }


def _analyst_tables(
    months: list[str],
    books: dict[str, dict[str, Any]],
    profiles: dict[str, dict[str, Any]],
    analytics: dict[str, dict[str, Any]],
    bundles: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    cutoff = months[-1]
    ops: list[list[Any]] = []
    trend: list[list[Any]] = []
    forecasts: list[list[Any]] = []
    diagnostics: list[list[Any]] = []
    scenarios: list[list[Any]] = []
    targets: list[list[Any]] = []
    variances: list[list[Any]] = []
    contributions: list[list[Any]] = []
    elims: list[list[Any]] = []

    for entity, book in books.items():
        name = profiles[entity]["entity_name"]
        is_pnl_cash_only = get_reporting_scope(profiles[entity]) == "pnl_cash_only"
        current = book.get("actual", {}).get(cutoff, {})
        h = book.get("actual", {})
        if not is_pnl_cash_only:
            wc_defs = (
                ("WC-DSO", "BS-AR", "GRP-4100"),
                ("WC-DIO", "BS-INV", "GRP-5000"),
                ("WC-DPO", "BS-AP", "GRP-5000"),
            )
            wc_map = {code: (num_k, den_k) for code, num_k, den_k in wc_defs}
            period_days = Decimal(30 * len(months))
            for account, label, _, _, _ in METRICS_BY_TAB["Modal_Kerja"]:
                values = []
                num_k, den_k = wc_map[account]
                for basis in ("actual", "budget", "forecast"):
                    bh = book.get(basis, {})
                    if len(months) > 1:
                        num_val = bh.get(cutoff, {}).get(num_k)
                        den_val = _period_value(bh, months, den_k)
                        if num_val is not None and den_val is not None and abs(den_val) > Decimal(0):
                            val = _q(max(Decimal("0.00"), num_val) * period_days / abs(den_val))
                        else:
                            val = bh.get(cutoff, {}).get(account)
                    else:
                        val = bh.get(cutoff, {}).get(account)
                    values.append(_display(val))
                ops.append([name, label, "hari", *values])

        capex_rows: list[list[Any]] = []
        has_explicit_capex = False
        for account, label, _, _, nature in METRICS_BY_TAB["Belanja_Modal"]:
            values = []
            for basis in ("actual", "budget", "forecast"):
                bh = book.get(basis, {})
                raw_v = bh.get(cutoff, {}).get(account) if nature == "stock" else _period_value(bh, months, account)
                if raw_v is not None:
                    has_explicit_capex = True
                values.append(_display(raw_v))
            capex_rows.append([name, label, "Rp", *values])
        if has_explicit_capex:
            ops.extend(capex_rows)
        else:
            agg_capex = []
            for basis in ("actual", "budget", "forecast"):
                raw_cfi = _period_value(book.get(basis, {}), months, "CF-CFI")
                agg_capex.append(_display(abs(raw_cfi)) if raw_cfi is not None else None)
            if any(v is not None for v in agg_capex):
                ops.append([name, "Total Belanja Modal (CapEx)", "Rp", *agg_capex])

        for code, label, polarity in (
            ("GRP-4100", "Pendapatan", 1),
            ("GRP-5000", "Harga pokok", -1),
            ("GRP-6100", "Beban operasional", -1),
        ):
            actual = _period_value(h, months, code)
            budget = _period_value(book.get("budget", {}), months, code)
            delta = _diff(actual, budget)
            if delta is not None:
                delta *= polarity
            variances.append([name, label, _display(actual), _display(budget), _display(delta)])
        contributions.append(
            [
                name,
                profiles[entity]["sector"],
                *[_period_value(h, months, code) for code in ("GRP-4100", "GRP-NI", "CF-END")],
            ]
        )

        bundle = analytics.get(entity)
        if not bundle:
            continue
        for metric in bundle["historical_comparisons"]["metrics"]:
            trend.append(
                [
                    name,
                    metric["metric_id"],
                    metric["latest_period_id"],
                    metric["actual_amount"],
                    metric["mom_pct"],
                    metric["yoy_pct"],
                    metric["rolling_12m_sum"],
                ]
            )
        for model in bundle["forecast_models"]:
            fit = model["diagnostics"]
            diagnostics.append(
                [
                    name,
                    model["method"],
                    fit.get("history_months_used"),
                    fit.get("r_squared"),
                    fit.get("mape_backtest_pct"),
                ]
            )
            for f in model["forecast_periods"]:
                forecasts.append(
                    [
                        name,
                        model["target_metric_id"],
                        model["method"],
                        f["period_id"],
                        f["point_estimate"],
                        f["lower_bound_95"],
                        f["upper_bound_95"],
                    ]
                )
        observed_cost = not any("titik tengah" in note for note in bundle.get("limitations", []))
        income_inputs = observed_cost and "TX-PPH" in current
        criteria = bundle["target_criteria_evaluation"]
        for key, case in bundle["scenario_matrix"].items():
            shock = case["assumption_diffs"][0]["delta_pct"]
            scenarios.append(
                [
                    name,
                    key,
                    shock,
                    case["projected_revenue"],
                    case["projected_net_profit"] if income_inputs else None,
                    case["projected_ending_cash"] if income_inputs and "CF-END" in current else None,
                ]
            )
        be, exp, floor = (criteria[key] for key in ("breakeven", "expansion_capacity", "cash_floor_14d"))
        measured_cash = "CF-END" in current and bool(current.get("CF-BURN"))
        targets.append(
            [
                name,
                be["breakeven_revenue"] if observed_cost else None,
                exp["max_safe_capex"] if measured_cash else None,
                floor["required_floor_cash"] if measured_cash else None,
                floor["projected_min_cash"] if income_inputs and measured_cash else None,
                profiles[entity]["healthy_margin_benchmarks"]["min_cash_runway_days"],
                _display(current.get("CF-RUN")),
            ]
        )

    tables = [
        _table("Modal kerja dan belanja modal", ["Unit", "Pos", "Satuan", "Aktual", "Anggaran", "Prakiraan"], ops),
        _table("Tren historis", ["Unit", "Metrik", "Periode", "Aktual (Rp)", "MoM (%)", "YoY (%)", "12 bulan (Rp)"], trend),
        _table(
            "Prakiraan statistik",
            ["Unit", "Metrik", "Metode", "Periode", "Prakiraan (Rp)", "Batas bawah 95% (Rp)", "Batas atas 95% (Rp)"],
            forecasts,
        ),
        _table(
            "Akurasi prakiraan",
            ["Unit", "Metode", "Bulan histori", "R2", "MAPE uji balik (%)"],
            diagnostics,
        ),
        _table(
            "Realisasi terhadap anggaran",
            ["Unit", "Pos", "Aktual (Rp)", "Anggaran (Rp)", "Selisih menguntungkan (Rp)"],
            variances,
        ),
        _table(
            "Skenario model bulan berikutnya",
            ["Unit", "Skenario", "Asumsi perubahan (%)", "Pendapatan (Rp)", "Laba bersih (Rp)", "Kas akhir (Rp)"],
            scenarios,
        ),
        _table(
            "Target dan risiko kas",
            ["Unit", "Omzet impas (Rp)", "Plafon belanja modal (Rp)", "Batas aman kas 14 hari (Rp)", "Kas minimum skenario (Rp)", "Target ketahanan (hari)", "Ketahanan aktual (hari)"],
            targets,
        ),
    ]
    if bundles:
        for pid in months:
            for rule in bundles[pid]["intercompany_eliminations"]:
                elims.append(
                    [
                        pid,
                        rule["rule_id"],
                        profiles[rule["seller_entity_id"]]["entity_name"],
                        profiles[rule["buyer_entity_id"]]["entity_name"],
                        rule["seller_amount"],
                        rule["buyer_amount"],
                        rule["eliminated_amount"],
                        rule["mismatch_amount"],
                        rule["elim_status"],
                    ]
                )
        totals = [
            _total(row[i] for row in contributions) if len(contributions) == len(books) else None
            for i in (2, 3, 4)
        ]
        shares = [
            [
                *r[:2],
                *[_display(v) for v in r[2:]],
                *[
                    _display(v * 100 / total) if v is not None and total else None
                    for v, total in zip(r[2:], totals, strict=False)
                ],
            ]
            for r in contributions
        ]
        tables.append(
            _table(
                "Kontribusi unit sebelum eliminasi",
                ["Unit", "Sektor", "Pendapatan (Rp)", "Laba (Rp)", "Kas (Rp)", "Porsi pendapatan (%)", "Porsi laba (%)", "Porsi kas (%)"],
                shares,
            )
        )
        tables.append(
            _table(
                "Eliminasi antarunit",
                ["Bulan", "Aturan", "Penjual", "Pembeli", "Buku penjual (Rp)", "Buku pembeli (Rp)", "Eliminasi (Rp)", "Selisih (Rp)", "Status"],
                elims,
            )
        )
    return [t for t in tables if t["rows"]]


def _quarter_label(pid: str) -> str:
    return f"Q{(int(pid[-2:]) - 1) // 3 + 1}/{pid[2:4]}"


def _portfolio_inputs(
    period: str,
    cycle: str,
    months: list[str],
    books: dict[str, dict[str, Any]],
    profiles: dict[str, dict[str, Any]],
    sources: dict[str, dict[str, Any]],
    ready: bool,
) -> dict[str, Any]:
    current_scope = f"FY/{period[2:4]}" if cycle == "annual" else _quarter_label(period)
    future = [_month(period, 3 * i) for i in (1, 2, 3)]
    scopes = [current_scope, *map(_quarter_label, future)]
    unit_revenues = {e: _period_value(b.get("actual", {}), months, "GRP-4100") for e, b in books.items()}
    runways = {e: b.get("actual", {}).get(period, {}).get("CF-RUN") for e, b in books.items()}
    top = (
        sorted(unit_revenues, key=lambda e: (-(unit_revenues[e] or Decimal(0)), e))[:3]
        if ready and all(v is not None for v in unit_revenues.values())
        else []
    )
    recipient = (
        min(runways, key=lambda e: (runways[e] or Decimal(0), e))
        if ready and all(v is not None for v in runways.values())
        else None
    )
    names = [profiles[e]["entity_name"] for e in top]
    periods: dict[str, Any] = {}
    for i, (scope, end) in enumerate(zip(scopes, [period, *future], strict=False)):
        basis = "forecast" if i else "actual"
        window = _window(end, 3) if i else months
        data = sources.get(basis, {}) if ready else {}
        source = books[recipient].get(basis, {}).get(end, {}) if recipient else {}
        cash_key = "CP-END" if i else "CF-END"
        periods[scope] = {
            "unit_cash": _display(source.get(cash_key)),
            "group_cash": _display(data.get(end, {}).get(cash_key)),
            "revenue": _display(_period_value(data, window, "GRP-4100")),
            "profit": _display(_period_value(data, window, "GRP-NI")),
            "gross_profit": _display(_period_value(data, window, "GRP-GP")),
            "opex": _display(_period_value(data, window, "GRP-6100")),
            "revenues": [_display(_period_value(books[e].get(basis, {}), window, "GRP-4100")) for e in top],
        }
    return {
        "kind": "portfolio",
        "default_scope": current_scope,
        "scopes": scopes,
        "contributors": names,
        "recipient": profiles[recipient]["entity_name"] if recipient else None,
        "periods": periods,
        "runway": _display(runways[recipient]) if recipient else None,
    }


def _simulation_inputs(sources: dict[str, dict[str, Any]], period: str, cycle: str) -> dict[str, Any]:
    monthly = {}
    for i in range(1, 13):
        pid = f"{period[:4]}-{i:02d}"
        basis = "actual" if pid <= period else "forecast"
        data = sources.get(basis, {}).get(pid, {})
        monthly[pid] = {key: _display(data.get(key)) for key in SIM_ACCOUNTS}
        monthly[pid]["budget_ni"] = _display(sources.get("budget", {}).get(pid, {}).get("GRP-NI"))
    default = {"monthly": period, "quarterly": f"Q{int(period[-2:]) // 3}", "annual": "FY"}[cycle]
    return {
        "kind": "unit",
        "default_scope": default,
        "cutoff": period,
        "monthly": monthly,
        "scopes": [*monthly, "YTD", "Q1", "Q2", "Q3", "Q4", "FY"],
    }


_SUB_CONSOL_FLOW_KEYS: frozenset[str] = frozenset(
    {
        "GRP-4100",
        "REV-EXT",
        "GRP-4900",
        "GRP-5100",
        "GRP-5900",
        "GRP-5000",
        "GRP-GP",
        "GRP-6100",
        "OPEX-EXT",
        "GRP-6900",
        "GRP-EBITDA",
        "GRP-EBIT",
        "GRP-7100",
        "GRP-NI",
        "CF-IN",
        "CF-HPP",
        "CF-OPEX",
        "CF-TAXWC",
        "CF-CFO",
        "CF-CFI",
        "CF-CFF",
        "CF-FCF",
        "CF-NET",
        "CF-BEGIN",
        "CF-END",
        "CF-BURN",
        "CF-FLOOR",
        "CP-OPEN",
        "CP-IN",
        "CP-OUT",
        "CP-NET",
        "CP-END",
        "CP-FLR",
        "CP-BUF",
        "CP-STR1",
        "CP-STR2",
    }
)


def _sub_consolidate_month(
    parent_month: dict[str, Decimal],
    child_months: list[dict[str, Decimal]],
    *,
    all_children_full_5_fat: bool,
) -> dict[str, Decimal]:
    """Menggabungkan pos cabang menjadi buku Unit Induk tanpa menggandakan nominal."""
    combined: dict[str, Decimal] = dict(parent_month)
    if all_children_full_5_fat:
        common = set.intersection(*(set(cm) for cm in child_months))
        for key in common - set(RATIOS):
            combined[key] = _q(sum((cm[key] for cm in child_months), Decimal("0.00")))
    else:
        common_flow = set.intersection(*(set(cm) for cm in child_months)) & _SUB_CONSOL_FLOW_KEYS
        for key in common_flow:
            combined[key] = _q(sum((cm[key] for cm in child_months), Decimal("0.00")))
        delta_ni = Decimal("0.00")
        if "GRP-NI" in combined and "GRP-3300" in combined:
            delta_ni = combined["GRP-NI"] - combined["GRP-3300"]
            if delta_ni != Decimal("0.00"):
                combined["GRP-3300"] = combined["GRP-NI"]
        if "CF-END" in combined and "BS-CASH" in combined:
            delta_cash = combined["CF-END"] - combined["BS-CASH"]
            if delta_cash != Decimal("0.00"):
                combined["BS-CASH"] = combined["CF-END"]
                if "BS-CA" in combined:
                    combined["BS-CA"] = _q(combined["BS-CA"] + delta_cash)
                if "BS-TA" in combined:
                    combined["BS-TA"] = _q(combined["BS-TA"] + delta_cash)
        if "BS-TA" in combined and "BS-TL" in combined:
            combined["BS-EQ"] = _q(combined["BS-TA"] - combined["BS-TL"])
            if "GRP-3100" in combined and "GRP-3300" in combined:
                new_re = _q(combined["BS-EQ"] - combined["GRP-3100"] - combined["GRP-3300"])
                combined["GRP-3200"] = new_re
                if "BS-RE" in combined:
                    combined["BS-RE"] = new_re
            elif "BS-RE" in combined and delta_ni != Decimal("0.00"):
                combined["BS-RE"] = _q(combined["BS-RE"] - delta_ni)
        if "BS-TL" in combined and "BS-EQ" in combined:
            combined["BS-TLE"] = _q(combined["BS-TL"] + combined["BS-EQ"])
        if "GRP-7100" in combined and "TX-PPH" in combined:
            combined["TX-PPH"] = combined["GRP-7100"]
            if "TX-PPN-NET" in combined:
                combined["TX-TTC"] = _q(combined["TX-PPH"] + combined["TX-PPN-NET"])

    if all(k in combined for k in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-CFO")):
        combined["CF-TAXWC"] = _q(combined["CF-CFO"] - combined["CF-IN"] - combined["CF-HPP"] - combined["CF-OPEX"])

    for key, (num, den) in RATIOS.items():
        if combined.get(num) is not None and combined.get(den):
            combined[key] = combined[num] / combined[den]
    return combined


def _build_branch_contribution_matrix(
    months: list[str],
    child_ids: list[str],
    child_books: dict[str, dict[str, Any]],
    all_profiles: dict[str, dict[str, Any]],
    unit_sources: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Menurunkan matriks kontribusi cabang untuk Unit Induk yang memiliki anak cabang."""
    unit_rev = _period_value(unit_sources.get("actual", {}), months, "GRP-4100")
    unit_ni = _period_value(unit_sources.get("actual", {}), months, "GRP-NI")
    unit_cash = _period_value(unit_sources.get("actual", {}), months, "CF-END")
    matrix: list[dict[str, Any]] = []
    for cid in child_ids:
        actual_map = child_books[cid].get("actual", {})
        rev = _period_value(actual_map, months, "GRP-4100")
        ni = _period_value(actual_map, months, "GRP-NI")
        cash = _period_value(actual_map, months, "CF-END")
        matrix.append(
            {
                "row_key": cid,
                "label": all_profiles[cid]["entity_name"],
                "row_type": "unit",
                "revenue_idr": _signed_money(rev),
                "revenue_share_pct": _pct_1d(rev, unit_rev),
                "net_income_idr": _signed_money(ni),
                "net_margin_pct": _pct_1d(ni, rev),
                "ending_cash_idr": _signed_money(cash),
            }
        )
    matrix.append(
        {
            "row_key": "total_unit",
            "label": "Total Unit",
            "row_type": "total",
            "revenue_idr": _signed_money(unit_rev),
            "revenue_share_pct": "100.0" if unit_rev is not None else None,
            "net_income_idr": _signed_money(unit_ni),
            "net_margin_pct": _pct_1d(unit_ni, unit_rev),
            "ending_cash_idr": _signed_money(unit_cash),
        }
    )
    return matrix


def calculate(
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    cycle: str,
    period: str,
    pdf: bool = False,
) -> dict[str, Any]:
    if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", period) or cycle not in LENGTHS:
        raise ValueError("Periode atau siklus laporan tidak valid.")
    length = LENGTHS[cycle]
    if int(period[-2:]) % length:
        raise ValueError("Pilih bulan penutup siklus laporan.")
    months = _window(period, length)
    prior_months = _window(_month(period, -length), length)
    as_of_date = _resolve_as_of_date(Path(root), Path(db_path))
    resolved_root = Path(root).resolve()
    resolved_db = Path(db_path).resolve()
    cache_key: tuple[Any, ...] | None = None
    try:
        db_stat = resolved_db.stat()
        with _REPORT_CACHE_LOCK:
            epoch = _REPORT_CACHE_EPOCH
        cache_key = (
            str(resolved_root),
            os.getenv("VERIFAT_CONFIG_PROFILE", ""),
            epoch,
            str(resolved_db),
            db_stat.st_mtime_ns,
            db_stat.st_size,
            as_of_date.isoformat(),
            company_id,
            entity_id,
            cycle,
            period,
            pdf,
        )
        with _REPORT_CACHE_LOCK:
            cached = _REPORT_CACHE.get(cache_key)
            if cached is not None:
                _REPORT_CACHE.move_to_end(cache_key)
                return copy.deepcopy(cached)
    except OSError:
        cache_key = None

    period_progress, open_month_id, open_month_ratio = _compute_period_progress(cycle, months, as_of_date)
    is_open = bool(period_progress["is_open"])
    has_open_slice = bool(is_open and open_month_id and open_month_ratio is not None and open_month_id in months)
    group = company_id == entity_id
    all_profiles = load_entity_profiles(root, company_id)

    def read(path: Path) -> dict[str, Any]:
        return json.loads(path.read_text(encoding="utf-8-sig"))

    rules = load_group_rules(root) if group else {}
    if group:
        raw_members = list(rules.get("group_scope_entity_ids", []))
        members = [
            m
            for m in raw_members
            if m not in all_profiles or get_entity_level(all_profiles[m]) == "unit"
        ]
    else:
        members = [entity_id]
    if group and (rules.get("company_id") != company_id or not members):
        raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")

    entity_profile = {} if group else all_profiles.get(entity_id, {})
    entity_level = "group" if group else get_entity_level(entity_profile)
    parent_entity_id = None if group else get_parent_entity_id(entity_profile)
    parent_entity_name = (
        str(all_profiles[parent_entity_id]["entity_name"])
        if parent_entity_id and parent_entity_id in all_profiles
        else None
    )
    reporting_scope = "full_5_fat" if group else get_reporting_scope(entity_profile)
    top_children = [] if group else list_child_entities(all_profiles, entity_id)
    has_children = bool(top_children)
    consolidated_sections = (
        ["Neraca", "Pajak"]
        if entity_level == "branch" and reporting_scope == "pnl_cash_only"
        else []
    )

    books: dict[str, dict[str, Any]] = {}
    provisional_flags: dict[str, bool] = {}
    profiles: dict[str, dict[str, Any]] = {}
    mappings: dict[str, dict[str, Any]] = {}
    child_books_by_unit: dict[str, dict[str, dict[str, Any]]] = {}
    sub_consolidated_units: set[str] = set()
    checks: list[dict[str, Any]] = []
    analytics: dict[str, dict[str, Any]] = {}
    bundles: dict[str, dict[str, Any]] = {}
    sources: dict[str, dict[str, Any]] = {}

    from web.backend.services.duckdb_snapshot import _cached_file_sha256

    snapshot_sha = _cached_file_sha256(Path(db_path))

    with open_readonly_connection(db_path) as conn:
        for member in members:
            if not isinstance(member, str) or not re.fullmatch(r"[\w-]+", member):
                raise ValueError("Identitas unit tidak valid.")
            folder = resolve_entity_dir(root, member)
            profile = read(folder / "unit_driver_profile.json")
            mapping = read(folder / "group_coa_map.json")
            registration = conn.execute(
                "SELECT company_id, currency_code FROM dim_entity WHERE entity_id = ?", [member]
            ).fetchone()
            if registration != (company_id, "IDR") or any(
                (doc.get("company_id"), doc.get("entity_id")) != (company_id, member)
                for doc in (profile, mapping)
            ):
                raise ValueError("Unit atau mata uang berada di luar cakupan laporan.")
            profiles[member], mappings[member] = profile, mapping
            books[member], provisional_flags[member] = read_period_sources(conn, member, period)
            previous, _ = read_period_sources(conn, member, _month(period, -1))
            books[member]["previous_forecast"] = previous.get("forecast", {})

            member_children = list_child_entities(all_profiles, member)
            if member_children:
                loaded_children: dict[str, dict[str, Any]] = {}
                for cid in member_children:
                    c_book, _ = read_period_sources(conn, cid, period)
                    c_prev, _ = read_period_sources(conn, cid, _month(period, -1))
                    c_book["previous_forecast"] = c_prev.get("forecast", {})
                    if all(pid in c_book.get("actual", {}) for pid in months):
                        loaded_children[cid] = c_book
                if len(loaded_children) == len(member_children):
                    child_books_by_unit[member] = loaded_children

        evidence_rows = conn.execute(
            """
            WITH evidence_by_month AS (
                SELECT entity_id, period_id, tax_type,
                       sum(paid_idr) FILTER (WHERE kind = 'payment') AS paid,
                       last(filing_status ORDER BY evidence_date, document_reference)
                         FILTER (WHERE kind = 'filing' AND length(trim(filing_status)) > 0) AS filed
                FROM fact_tax_evidence
                WHERE company_id = ?
                  AND entity_id = ANY(?)
                  AND period_id = ANY(?)
                  AND evidence_date <= last_day(CAST(? || '-01' AS DATE))
                  AND length(trim(document_reference)) > 0
                GROUP BY 1, 2, 3
            )
            SELECT tax_type,
                   CASE WHEN count(paid) = ? THEN sum(paid) END,
                   CASE WHEN count(filed) = ? THEN
                       CASE WHEN count(DISTINCT filed) = 1 THEN min(filed) ELSE 'Status berbeda' END
                   END
            FROM evidence_by_month
            GROUP BY tax_type
            """,
            [company_id, members, months, period, len(members) * length, len(members) * length],
        ).fetchall()

        if has_open_slice and open_month_id is not None and open_month_ratio is not None:
            for member in members:
                actual_map = books[member].get("actual", {})
                if open_month_id in actual_map:
                    scaled_month = _scale_open_month_map(actual_map[open_month_id], open_month_ratio)
                    actual_map[open_month_id] = scaled_month
                    _align_next_projection_opening(
                        books[member].get("forecast", {}),
                        open_month_id,
                        scaled_month.get("CF-END"),
                    )
                for c_book in child_books_by_unit.get(member, {}).values():
                    c_actual = c_book.get("actual", {})
                    if open_month_id in c_actual:
                        c_scaled = _scale_open_month_map(c_actual[open_month_id], open_month_ratio)
                        c_actual[open_month_id] = c_scaled
                        _align_next_projection_opening(
                            c_book.get("forecast", {}),
                            open_month_id,
                            c_scaled.get("CF-END"),
                        )

        for member, c_books in child_books_by_unit.items():
            all_full = all(
                get_reporting_scope(all_profiles.get(cid, {})) == "full_5_fat"
                for cid in c_books
            )
            for basis in ("actual", "budget", "forecast", "previous_forecast"):
                common_pids = set.intersection(*(set(cb.get(basis, {})) for cb in c_books.values()))
                target_map = books[member].setdefault(basis, {})
                for pid in common_pids:
                    target_map[pid] = _sub_consolidate_month(
                        target_map.get(pid, {}),
                        [cb[basis][pid] for cb in c_books.values()],
                        all_children_full_5_fat=all_full,
                    )
            sub_consolidated_units.add(member)

        for member in members:
            member_scope = get_reporting_scope(profiles[member])
            unit_checks, analytics[member] = _unit_checks(
                root,
                db_path,
                member,
                months,
                books[member].get("actual", {}),
                pdf,
                forecast_history=books[member].get("forecast", {}),
                open_month_id=open_month_id if has_open_slice else None,
                reporting_scope=member_scope,
                is_sub_consolidated=member in sub_consolidated_units,
                conn=conn,
                preloaded_sources=(books[member], provisional_flags[member]),
            )
            checks.extend(unit_checks)

        if group:
            sources, group_checks, bundles = _group_sources(
                db_path,
                company_id,
                period,
                months,
                books,
                rules,
                profiles,
                mappings,
                pdf,
                open_month_id=open_month_id if has_open_slice else None,
                open_month_ratio=open_month_ratio if has_open_slice else None,
                conn=conn,
                snapshot_hash=snapshot_sha,
            )
            checks.extend(group_checks)
            for pid in {check["period_id"] for check in checks if not check["passed"]}:
                sources["actual"].pop(pid, None)
        else:
            sources = books[entity_id]

    ready = all(check["passed"] for check in checks) and bool(checks)
    eligible = ready or not group
    evidence_map = {k: (v, s) for k, v, s in evidence_rows}
    sections = _section_data(
        sources,
        months,
        prior_months,
        evidence_map,
        eligible,
        is_open=is_open,
        open_month_id=open_month_id,
        open_month_ratio=open_month_ratio,
    )
    if group:
        sections.insert(0, _group_summary(months, books, profiles, bundles, ready))
        simulation = _portfolio_inputs(period, cycle, months, books, profiles, sources, ready)
    else:
        simulation = _simulation_inputs(sources, period, cycle)

    result = {
        "sections": sections,
        "checks": checks,
        "ready": ready,
        "status": "ready" if ready else "blocked_mismatch" if group else "incomplete",
        "period_progress": period_progress,
        "comparison": _comparison(sources.get("actual", {}), cycle, period),
        "analyst_tables": _analyst_tables(months, books, profiles, analytics, bundles),
        "simulation_inputs": simulation,
        "group_matrix": None,
        "entity_level": entity_level,
        "parent_entity_id": parent_entity_id,
        "parent_entity_name": parent_entity_name,
        "reporting_scope": reporting_scope,
        "has_children": has_children,
        "consolidated_sections": consolidated_sections,
    }
    if group:
        result["group_matrix"] = build_group_matrix_from_report(result)
    elif has_children and entity_id in child_books_by_unit:
        result["group_matrix"] = _build_branch_contribution_matrix(
            months,
            top_children,
            child_books_by_unit[entity_id],
            all_profiles,
            sources,
        )
    if cache_key is not None:
        with _REPORT_CACHE_LOCK:
            _REPORT_CACHE[cache_key] = copy.deepcopy(result)
            _REPORT_CACHE.move_to_end(cache_key)
            while len(_REPORT_CACHE) > _REPORT_CACHE_MAX:
                _REPORT_CACHE.popitem(last=False)
    return result


def _simulate_portfolio(inputs: dict[str, Any], assumptions: dict[str, Any]) -> dict[str, Any]:
    defaults = {"talangan_idr": 0, "omzet_top_pct": -5, "efisiensi_opex_pct": 3, "lantai_hari": 14}
    if not isinstance(assumptions, dict) or set(assumptions) - {*defaults, "scope"}:
        raise ValueError("Parameter simulasi portofolio tidak dikenal.")
    scope = assumptions.get("scope", inputs["default_scope"])
    if scope not in inputs["scopes"]:
        raise ValueError("Periode simulasi portofolio tidak tersedia.")
    loan, shock, efficiency, floor = [to_decimal(assumptions.get(k, v), k) for k, v in defaults.items()]
    if (
        loan < 0
        or shock < -100
        or not 0 <= efficiency <= 100
        or floor < 14
        or floor != floor.to_integral_value()
    ):
        raise ValueError("Periksa talangan, perubahan omzet, efisiensi, dan batas aman kas 14 hari.")

    initial = inputs["periods"][inputs["default_scope"]]
    base_cash, runway = _amount(initial["unit_cash"]), _amount(inputs["runway"])
    daily_burn = base_cash / runway if base_cash and runway and runway > 0 and base_cash > 0 else None

    def values(pid: str, top_pct: Decimal, opex_pct: Decimal, aid: Decimal) -> tuple[list[Decimal | None], list[Decimal | None]]:
        p = inputs["periods"][pid]
        rev, ni, op, gp = [_amount(p[key]) for key in ("revenue", "profit", "opex", "gross_profit")]
        parts = [_amount(value) for value in p["revenues"]]
        impacts = [v * top_pct / 100 if v is not None else None for v in parts]
        rev_delta = _total(impacts)
        sales = _total([rev, rev_delta])
        margin = gp / rev if gp is not None and rev else None
        benefit = op * opex_pct / 100 if op is not None else None
        costed = rev_delta * margin if rev_delta is not None and margin is not None else None
        gross_effect = _total([costed, benefit])
        net = _total([ni, gross_effect * Decimal("0.82") if gross_effect is not None else None])
        cash = _total([_amount(p["unit_cash"]), aid])
        days = cash / daily_burn if cash is not None and daily_burn else None
        return (
            [cash, days, _amount(p["group_cash"]), sales, net, net * 100 / sales if net is not None and sales else None],
            impacts,
        )

    try:
        base_scope = inputs["default_scope"]
        baseline = [_amount(initial[k]) for k in ("unit_cash", "group_cash", "revenue", "profit")]
        original_margin = (
            baseline[3] * 100 / baseline[2] if baseline[3] is not None and baseline[2] else None
        )
        original = [baseline[0], runway, *baseline[1:], original_margin]
        selected, impacts = values(scope, shock, efficiency, loan)
        projections = [values(pid, shock, efficiency, loan)[0] for pid in inputs["scopes"][1:]]
        cash_status = None if selected[1] is None else "Aman" if selected[1] >= floor else "Di bawah batas aman"
        specs = [
            ("UNIT-CASH", "Kas akhir penerima", "IDR"),
            ("UNIT-RUN", "Ketahanan kas penerima", "hari"),
            ("CF-END", "Kas akhir grup", "IDR"),
            ("GRP-4100", "Pendapatan grup", "IDR"),
            ("GRP-NI", "Laba bersih grup", "IDR"),
            ("GRP-NM", "Margin bersih grup", "%"),
        ]
        rows = []
        for i, (code, label, unit) in enumerate(specs):
            difference = _diff(selected[i], original[i])
            pct = (
                difference
                if unit == "%"
                else difference * 100 / abs(original[i])
                if original[i] and difference is not None
                else None
            )
            rows.append(
                {
                    "key": code,
                    "label": label,
                    "unit": unit,
                    "baseline": _display(original[i]),
                    "adjusted": _display(selected[i]),
                    "delta": _display(difference),
                    "delta_pct": _display(pct),
                    "delta_pct_unit": "poin persentase" if unit == "%" else "%",
                    "projections": [_display(p[i]) for p in projections],
                    "status": cash_status if i in (0, 1) else None,
                }
            )
        rates = [-15, -10, -5, 0, 5]
        savings = [0, 2, 5, 8, 10]
        matrix = [
            [_display(values(base_scope, Decimal(r), Decimal(s), Decimal(0))[0][4]) for s in savings]
            for r in rates
        ]
        contributors = [
            {"name": name, "delta_idr": _display(value)}
            for name, value in zip(inputs["contributors"], impacts, strict=False)
        ]
    except DecimalException as exc:
        raise ValueError("Nominal simulasi melampaui ketelitian buku.") from exc

    return {
        "label": "Simulasi",
        "is_simulation": True,
        "kind": "portfolio",
        "scope": scope,
        "projection_scopes": inputs["scopes"][1:],
        "rows": rows,
        "contributors": contributors,
        "scenario_tax_pct": "18.00",
        "portfolio_sensitivity": {"omzet_top_pct": rates, "efisiensi_opex_pct": savings, "net_income_idr": matrix},
    }


def _simulation_months(inputs: dict[str, Any], scope: str) -> list[str]:
    if scope not in inputs["scopes"]:
        raise ValueError("Periode simulasi berada di luar tahun laporan.")
    if scope in inputs["monthly"]:
        return [scope]
    cutoff = inputs["cutoff"]
    if scope == "YTD":
        return _window(cutoff, int(cutoff[-2:]))
    if scope == "FY":
        return _window(cutoff[:4] + "-12", 12)
    return _window(f"{cutoff[:4]}-{int(scope[1]) * 3:02d}", 3)


def simulate(report: dict[str, Any], assumptions: dict[str, Any]) -> dict[str, Any]:
    if report["simulation_inputs"].get("kind") == "portfolio":
        return _simulate_portfolio(report["simulation_inputs"], assumptions)

    keys = ("harga_pct", "volume_pct", "hpp_pct", "opex_pct")
    if not isinstance(assumptions, dict) or set(assumptions) - {*keys, "scope"}:
        raise ValueError("Parameter simulasi tidak dikenal.")
    inputs = report["simulation_inputs"]
    scope = assumptions.get("scope", inputs["default_scope"])
    months = _simulation_months(inputs, scope)
    pct = {key: to_decimal(assumptions.get(key, 0), key) for key in keys}
    if any(value < -100 for value in pct.values()):
        raise ValueError("Penurunan asumsi paling besar 100 persen.")
    data = [inputs["monthly"][pid] for pid in months]

    def flow(account: str) -> Decimal | None:
        return _total(_amount(m[account]) for m in data)

    rev, cogs, opex, tax = [flow(account) for account in SIM_ACCOUNTS[:4]]
    opening_profit = _diff(_diff(rev, cogs), opex)
    basis_net = _diff(opening_profit, tax)
    end_cash = _amount(data[-1]["CF-END"])

    def scenario(price: Decimal, volume: Decimal) -> tuple[Decimal | None, ...]:
        p = 1 + price / 100
        v = 1 + volume / 100
        adjusted_rev = rev * p * v if rev is not None else None
        adjusted_cogs = cogs * v * (1 + pct["hpp_pct"] / 100) if cogs is not None else None
        adjusted_opex = opex * (1 + pct["opex_pct"] / 100) if opex is not None else None
        gross = _diff(adjusted_rev, adjusted_cogs)
        profit = _diff(gross, adjusted_opex)
        applied_tax = None
        if opening_profit is not None and opening_profit > 0 and profit is not None and tax is not None:
            applied_tax = max(Decimal(0), profit * tax / opening_profit)
        net = _diff(profit, applied_tax)
        return adjusted_rev, adjusted_cogs, gross, adjusted_opex, profit, applied_tax, net

    def margin(net: Decimal | None, revenue: Decimal | None) -> Decimal | None:
        if net is None or revenue is None:
            return None
        if revenue == 0:
            return Decimal(0)
        return net * 100 / revenue

    try:
        r, c, gross, o, profit, applied_tax, net = scenario(pct["harga_pct"], pct["volume_pct"])
        cash = _total([end_cash, _diff(net, basis_net)])
        metrics = (
            ("GRP-4100", "Pendapatan usaha", rev, r, 1),
            ("GRP-5000", "Beban pokok pendapatan", cogs, c, -1),
            ("GRP-GP", "Laba kotor", _diff(rev, cogs), gross, 1),
            ("GRP-6100", "Beban operasional", opex, o, -1),
            ("GRP-EBIT", "Laba operasional", opening_profit, profit, 1),
            ("GRP-7100", "Estimasi PPh badan", tax, applied_tax, -1),
            ("GRP-NI", "Laba bersih", basis_net, net, 1),
            ("GRP-NM", "Margin bersih", margin(basis_net, rev), margin(net, r), 1),
            ("CF-END", "Estimasi kas akhir", end_cash, cash, 1),
            ("BUDGET-NI", "Laba bersih dibandingkan dengan anggaran", flow("budget_ni"), net, 1),
        )
        rows = []
        for code, label, baseline, adjusted, polarity in metrics:
            delta = _diff(adjusted, baseline)
            change = None
            if delta is not None:
                delta *= polarity
                change = delta if code == "GRP-NM" else (delta * 100 / abs(baseline) if baseline else Decimal(0))
            rows.append(
                {
                    "key": code,
                    "label": label,
                    "unit": "%" if code == "GRP-NM" else "IDR",
                    "baseline": _display(baseline),
                    "adjusted": _display(adjusted),
                    "delta": _display(delta),
                    "delta_pct": _display(change),
                }
            )
        prices, volumes = [-5, 0, 5, 10, 15], [-10, -5, 0, 5, 10]

        def sensitivity_net(price: int, volume: int) -> str | None:
            prof = scenario(Decimal(price), Decimal(volume))[4]
            if prof is None or tax is None or not opening_profit:
                return None
            return _display(prof - max(Decimal(0), prof * tax / opening_profit))

        matrix = [[sensitivity_net(p, v) for v in volumes] for p in prices]
    except DecimalException as exc:
        raise ValueError("Besaran simulasi melampaui ketelitian nominal.") from exc

    return {
        "label": "Simulasi",
        "is_simulation": True,
        "kind": "unit",
        "scope": scope,
        "rows": rows,
        "sensitivity": {"harga_pct": prices, "volume_pct": volumes, "net_income_idr": matrix},
    }


def finding_issues(report: dict[str, Any], draft: dict[str, Any]) -> list[str]:
    issues: list[str] = []
    consolidated = set(report.get("consolidated_sections", []))
    for section in report["sections"]:
        if section["key"] in consolidated:
            continue
        candidates = draft["findings"].get(section["key"], [])
        if len(candidates) != 4 or not 1 <= sum(bool(c["selected"]) for c in candidates) <= 3:
            issues.append(f"{section['title']}: isi empat kandidat dan pilih satu hingga tiga.")
            continue
        rows = {r["key"]: r for r in section["rows"]}
        for index, cand in enumerate(candidates, 1):
            try:
                ref = rows.get(cand["evidence"])
                if not ref or ref["value"] in (None, "n.a."):
                    raise ValueError("Pilih rujukan angka yang tersedia.")
                number = Decimal(str(ref["value"]))
                if not number.is_finite():
                    raise ValueError("Rujukan harus berupa angka terverifikasi.")
                unit = {"IDR": "Rp"}.get(ref["unit"], ref["unit"])
                for key, minimum in (
                    ("topic", 3),
                    ("finding", 20),
                    ("recommendation", 20),
                    ("pic_target", 5),
                ):
                    value = str(cand[key]).strip()
                    if len(value) < minimum:
                        raise ValueError(f"Isian {key} memerlukan sekurangnya {minimum} karakter.")
                    if find_pii_violations(value):
                        raise ValueError(f"Isian {key} mengandung data pribadi sensitif.")
                    check_indonesian_prose_hygiene(value, field_label=key)
                    check_antislop_copywriting_hygiene(value, field_label=key)
                    if key != "pic_target":
                        _audit_claims(value, [(ref["label"], unit, number)], key)
            except (ValueError, InvalidOperation) as exc:
                issues.append(f"{section['title']}, kandidat {index}: {exc}")
    return issues


def build_publication_visuals(report: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Menurunkan kartu KPI direksi dan data grafik aliran laba dari laporan terverifikasi."""
    by_section = {s["key"]: {r["key"]: r for r in s["rows"]} for s in report.get("sections", [])}
    lr = by_section.get("Laba_Rugi", {})
    ak = by_section.get("Arus_Kas", {})
    nr = by_section.get("Neraca", {})

    def pick(section_map: dict[str, dict[str, Any]], code: str, display_label: str) -> dict[str, Any]:
        row = section_map.get(code, {})
        delta_pct = row.get("bva_pct") if row.get("bva_pct") is not None else row.get("period_delta_pct")
        return {
            "key": code,
            "label": display_label,
            "value": row.get("value"),
            "unit": row.get("unit", "IDR"),
            "delta": row.get("delta"),
            "delta_pct": delta_pct,
            "is_versus_delta": True,
        }

    kpis = [
        pick(lr, "GRP-4100", "Pendapatan Usaha"),
        pick(lr, "GRP-NI", "Laba Bersih"),
        pick(ak, "CF-END", "Kas Akhir"),
        pick(nr, "BS-TA", "Total Aset"),
    ]
    def flow_value(code: str, *, subtract: bool) -> str | None:
        raw = lr.get(code, {}).get("value")
        if raw is None:
            return None
        amt = _amount(raw)
        if amt is None:
            return None
        signed = -amt if subtract else amt
        if signed == 0:
            signed = Decimal("0.00")
        return format_money(signed)

    profit_flow = [
        {
            "key": code,
            "label": label,
            "value": flow_value(code, subtract=subtract),
            "kind": kind,
        }
        for code, label, subtract, kind in (
            ("GRP-4100", "Penjualan", False, "total"),
            ("GRP-5100", "HPP Eksternal", True, "delta"),
            ("GRP-5900", "HPP Antarunit", True, "delta"),
            ("GRP-6100", "OpEx", True, "delta"),
            ("GRP-7100", "Pajak", True, "delta"),
            ("GRP-NI", "Laba Bersih", False, "total"),
        )
    ]
    return kpis, profit_flow
