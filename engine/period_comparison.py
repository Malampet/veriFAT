"""Modul deterministik komparasi periode 3 siklus (Bulanan, Triwulanan, Tahunan) berbasis DuckDB.

Menyediakan pembacaan data aktual lintas tahun (year-2, year-1, year) tanpa kebocoran
data masa depan (period_id <= cutoff_period) serta penyusunan pembanding periode lalu
(MoM, QoQ, YoY FY), Neraca 3 titik siklus, dan deret grafik tren aktual tanpa faktor
perkiraan statis (fallback 'n.a.' apabila histori pembanding belum lengkap).
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Mapping, Sequence

import duckdb

MONTHS_SHORT_ID: tuple[str, ...] = (
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
)

LR_ACCOUNT_ORDER: tuple[str, ...] = (
    "GRP-4100",
    "GRP-5100",
    "GRP-5900",
    "GRP-5000",
    "GRP-GP",
    "GRP-6100",
    "GRP-EBITDA",
    "GRP-EBIT",
    "GRP-7100",
    "GRP-NI",
    "GRP-GM",
    "GRP-EBITDAM",
    "GRP-NM",
)

NR_ACCOUNT_ORDER: tuple[str, ...] = (
    "GRP-1110",
    "GRP-1120",
    "GRP-1130",
    "GRP-1100",
    "GRP-1200",
    "GRP-1000",
    "GRP-2110",
    "GRP-2120",
    "GRP-2100",
    "GRP-2200",
    "GRP-2000",
    "GRP-3000",
    "GRP-2300",
)

_S12_NR_KEYS: tuple[str, ...] = (
    "bs_cash",
    "bs_ar",
    "bs_inv",
    "bs_ca",
    "bs_fa",
    "bs_ta",
    "bs_ap",
    "bs_tax",
    "bs_cl",
    "bs_ltd",
    "bs_tl",
    "bs_eq",
    "bs_tle",
)


def _shift_ym(year: int, month: int, delta_months: int) -> tuple[int, int]:
    total = year * 12 + (month - 1) + delta_months
    return total // 12, (total % 12) + 1


def _fmt_ym(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def _quarter_num(month: int) -> int:
    return (month - 1) // 3 + 1


def _quarter_end_months(year: int, q_num: int) -> list[str]:
    start_m = (q_num - 1) * 3 + 1
    return [_fmt_ym(year, start_m + i) for i in range(3)]


def _shift_quarter(year: int, q_num: int, delta_q: int) -> tuple[int, int]:
    total = year * 4 + (q_num - 1) + delta_q
    return total // 4, (total % 4) + 1


def load_duckdb_multi_year_history(
    db_path: Path,
    entity_id: str,
    cutoff_period: str,
) -> dict[str, dict[str, float]]:
    """Membaca deret aktual lintas tahun (year-2 s.d. cutoff_period) dari DuckDB tanpa look-ahead."""
    if not db_path.exists():
        return {}
    from engine.unit_financial_sources import read_period_sources
    with duckdb.connect(str(db_path), read_only=True) as conn:
        periods, _ = read_period_sources(conn,entity_id,cutoff_period)
    return {pid:{k:float(v) for k,v in data.items()} for pid,data in periods.get("actual",{}).items()}


def _derive_month_metrics(rec: Mapping[str, float]) -> dict[str, float]:
    from engine.unit_financial_sources import amounts
    if "rev" not in rec:
        return dict(rec)
    aliases = {"rev":"GRP-4100","cogs_ext":"GRP-5100","cogs_ic":"GRP-5900",
               "opex":"GRP-6100","tax":"GRP-7100","cash_end":"GRP-1100"}
    from decimal import Decimal
    raw = {acc:Decimal(str(rec[key])) for key,acc in aliases.items() if isinstance(rec.get(key),(int,float,Decimal))}
    return {k:float(v) for k,v in amounts(raw,"history").items()}


def _aggregate_flow_window(month_ids, multi_year_history):
    ratios = {"GRP-GM":("GRP-GP","GRP-4100"), "GRP-EBITDAM":("GRP-EBITDA","GRP-4100"),
              "GRP-NM":("GRP-NI","GRP-4100"),"CF-CONV":("CF-CFO","GRP-NI"),"TX-ETR":("TX-PPH","TX-EBT")}
    rows = [_derive_month_metrics(multi_year_history.get(pid,{})) for pid in month_ids]
    keys = set(LR_ACCOUNT_ORDER) | {"CF-CFO","CF-CONV"} | set().union(*(r.keys() for r in rows))
    result = {}
    for key in keys:
        values = [r.get(key) for r in rows]
        if values and all(isinstance(v,(int,float)) for v in values):
            result[key] = values[0] if key == "CF-BEGIN" else values[-1] if key == "CF-END" else round(sum(values),2)
        else:
            result[key] = "n.a."
    for key,(numerator,denominator) in ratios.items():
        a,b = result.get(numerator),result.get(denominator)
        result[key] = round(a/b,4) if isinstance(a,(int,float)) and isinstance(b,(int,float)) and b else "n.a."
    return result


def _neraca_snapshot_for_period(pid, cutoff_year, cutoff_month, multi_year_history, s12_current_year):
    m = _derive_month_metrics(multi_year_history.get(pid,{}))
    codes = ("BS-CASH","BS-AR","BS-INV","BS-CA","BS-FA","BS-TA","BS-AP","BS-TAX","BS-CL",
             "BS-LTD","BS-TL","BS-EQ","BS-TLE")
    return {acc:m.get(key,"n.a.") for acc,key in zip(NR_ACCOUNT_ORDER,codes)}


def build_cycle_comparison_payload(
    *,
    statements: Mapping[str, Any],
    multi_year_history: Mapping[str, Mapping[str, float]],
    s12_current_year: Mapping[str, Sequence[float]],
    effective_cycle: str = "monthly",
) -> dict[str, Any]:
    """Menyusun paket komparasi 3 siklus lengkap (Bulanan/Triwulanan/Tahunan) berbasis data aktual."""
    cyc = effective_cycle.strip().lower()
    if cyc in ("tahunan", "annual", "yearly", "fy"):
        cyc = "annual"
    elif cyc in ("triwulanan", "kuartalan", "quarterly", "q"):
        cyc = "quarterly"
    else:
        cyc = "monthly"

    cutoff_period = str(statements["period_id"])
    c_year, c_month = int(cutoff_period.split("-")[0]), int(cutoff_period.split("-")[1])
    q_cur = _quarter_num(c_month)
    yy = f"{c_year % 100:02d}"

    # 1. YTD Prior Year (Jan..cutoff_month tahun sebelumnya, wajib lengkap seluruh bulan!)
    ytd_py_months = [_fmt_ym(c_year - 1, m) for m in range(1, c_month + 1)]
    ytd_py_flow = _aggregate_flow_window(ytd_py_months, multi_year_history)
    ytd_py_nr = _neraca_snapshot_for_period(
        _fmt_ym(c_year - 1, c_month), c_year, c_month, multi_year_history, s12_current_year
    )
    ytd_py_by_acc: dict[str, float | str] = {**ytd_py_flow, **ytd_py_nr}

    # 2. Pembanding Arus Periode Sebelumnya (MoM / QoQ / YoY FY) & Periode Sama Tahun Lalu
    if cyc == "annual":
        prior_months = [_fmt_ym(c_year - 1, m) for m in range(1, 13)]
        py_same_months = prior_months
        flow_prior_label = "vs Tahun Lalu"
        flow_prior_short = f"FY{(c_year - 1) % 100:02d}"
    elif cyc == "quarterly":
        pq_y, pq_n = _shift_quarter(c_year, q_cur, -1)
        prior_months = _quarter_end_months(pq_y, pq_n)
        py_same_months = _quarter_end_months(c_year - 1, q_cur)
        flow_prior_label = "vs Kuartal Lalu"
        flow_prior_short = f"Q{pq_n}/{pq_y % 100:02d}"
    else:
        pm_y, pm_m = _shift_ym(c_year, c_month, -1)
        prior_months = [_fmt_ym(pm_y, pm_m)]
        py_same_months = [_fmt_ym(c_year - 1, c_month)]
        flow_prior_label = "vs Bulan Lalu"
        flow_prior_short = f"{MONTHS_SHORT_ID[pm_m - 1]} {pm_y}"

    flow_prior_by_acc = _aggregate_flow_window(prior_months, multi_year_history)
    flow_py_by_acc = _aggregate_flow_window(py_same_months, multi_year_history)

    # 3. Neraca Komparatif 3 Titik Berbasis Siklus
    if cyc == "annual":
        nr_pids = [f"{c_year - 2:04d}-12", f"{c_year - 1:04d}-12", cutoff_period]
        nr_labels = [
            f"FY{(c_year - 2) % 100:02d} ({nr_pids[0]})",
            f"FY{(c_year - 1) % 100:02d} ({nr_pids[1]})",
            f"FY{yy} ({nr_pids[2]})",
        ]
        nr_shorts = [f"FY{(c_year - 2) % 100:02d}", f"FY{(c_year - 1) % 100:02d}", f"FY{yy}"]
        nr_prev_label = nr_shorts[1]
    elif cyc == "quarterly":
        q_pts = [_shift_quarter(c_year, q_cur, d) for d in (-2, -1, 0)]
        nr_pids = [_fmt_ym(y, q * 3) for y, q in q_pts]
        nr_pids[-1] = cutoff_period
        nr_shorts = [f"Q{q}/{y % 100:02d}" for y, q in q_pts]
        nr_labels = [f"{sh} ({pid})" for sh, pid in zip(nr_shorts, nr_pids)]
        nr_prev_label = nr_shorts[1]
    else:
        m_pts = [_shift_ym(c_year, c_month, d) for d in (-2, -1, 0)]
        nr_pids = [_fmt_ym(y, m) for y, m in m_pts]
        nr_labels = list(nr_pids)
        nr_shorts = [f"{MONTHS_SHORT_ID[m - 1].upper()} {y % 100:02d}" if y != c_year else MONTHS_SHORT_ID[m - 1].upper() for y, m in m_pts]
        nr_prev_label = f"{MONTHS_SHORT_ID[m_pts[1][1] - 1]} {m_pts[1][0]}"

    snaps = [
        _neraca_snapshot_for_period(pid, c_year, c_month, multi_year_history, s12_current_year)
        for pid in nr_pids
    ]
    nr_rows: dict[str, list[float | str]] = {
        acc: [snaps[0][acc], snaps[1][acc], snaps[2][acc]]
        for acc in NR_ACCOUNT_ORDER
    }

    # 4. Deret Grafik Tren Berbasis Siklus (6 Bulan Aktual Lintas Tahun vs 4 Kuartal Aktual)
    t_labels: list[str] = []
    t_rev_jt: list[float | str] = []
    t_ni_jt: list[float | str] = []
    t_ebm: list[float | str] = []
    t_cfo_jt: list[float | str] = []
    t_conv: list[float | str] = []

    if cyc == "monthly":
        title_suffix = "6 Bulan Aktual"
        windows = [(_fmt_ym(y,m), [_fmt_ym(y,m)]) for y,m in (_shift_ym(c_year,c_month,d) for d in range(-5,1))]
    else:
        title_suffix = "4 Kuartal"
        quarters = [(c_year,q) for q in range(1,5)] if cyc == "annual" else [_shift_quarter(c_year,q_cur,d) for d in range(-3,1)]
        windows = [(f"Q{q}/{y%100:02d}", _quarter_end_months(y,q)) for y,q in quarters]
    for label, months in windows:
        t_labels.append(label)
        values = _aggregate_flow_window(months,multi_year_history)
        for dest,key,scale in ((t_rev_jt,"GRP-4100",1e6),(t_ni_jt,"GRP-NI",1e6),(t_ebm,"GRP-EBITDAM",1),
                               (t_cfo_jt,"CF-CFO",1e6),(t_conv,"CF-CONV",1)):
            v = values.get(key)
            dest.append(round(v/scale,4) if isinstance(v,(int,float)) else "n.a.")
    return {
        "cycle": cyc,
        "cutoff_period": cutoff_period,
        "flow_prior_label": flow_prior_label,
        "flow_prior_short": flow_prior_short,
        "ytd_py_by_acc": ytd_py_by_acc,
        "flow_prior_by_acc": flow_prior_by_acc,
        "flow_py_by_acc": flow_py_by_acc,
        "neraca_3p": {
            "period_ids": nr_pids,
            "labels": nr_labels,
            "short_labels": nr_shorts,
            "prev_label": nr_prev_label,
            "rows": nr_rows,
        },
        "trend_series": {
            "title_suffix": title_suffix,
            "count": len(t_labels),
            "labels": t_labels,
            "rev_jt": t_rev_jt,
            "ni_jt": t_ni_jt,
            "ebitda_margin": t_ebm,
            "cfo_jt": t_cfo_jt,
            "conv_pct": t_conv,
        },
    }
