"""Layanan deterministik Decimal untuk Halaman Tren Perubahan (Opsi 3: Earnings Supplement)."""

from __future__ import annotations

import copy
import json
import os
import threading
from collections import OrderedDict, defaultdict
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

from engine import (
    ZERO_DECIMAL,
    format_money,
    quantize_money,
)
from engine.duckdb_loader import open_readonly_connection
from engine.group_5_fat_aggregator import _group_accounts
from engine.group_consolidation_engine import run_group_consolidation
from engine.period_comparison import NR_ACCOUNT_ORDER
from engine.unit_financial_sources import read_period_sources
from web.backend.services.common import (
    IDENTIFIER_RE,
    PERIOD_RE,
    digest,
    get_entity_level,
    get_parent_entity_id,
    get_reporting_scope,
    list_child_entities,
    load_entity_profiles,
    load_group_rules,
    resolve_entity_dir,
)
from web.backend.services.duckdb_snapshot import _cached_file_sha256, adjusted_book
from web.backend.services.financial_reports import (
    LENGTHS,
    _compute_period_progress,
    _month,
    _period_value,
    _prorata_plan_value,
    _resolve_as_of_date,
    _scale_open_month_map,
    _sub_consolidate_month,
    _window,
    calculate,
)

# (label, metric_group, section_key, report_code, drilldown_account_key, higher_better)
VALID_METRICS: dict[str, tuple[str, str, str, str, str, bool]] = {
    "revenue": ("Pendapatan Bersih", "laba_rugi", "Laba_Rugi", "GRP-4100", "GRP-4100", True),
    "gross_profit": ("Laba Kotor", "laba_rugi", "Laba_Rugi", "GRP-GP", "GRP-4100", True),
    "cogs": ("Harga Pokok Penjualan", "laba_rugi", "Laba_Rugi", "GRP-5000", "cogs", False),
    "opex": ("Beban Operasional", "laba_rugi", "Laba_Rugi", "GRP-6100", "opex", False),
    "ebitda": ("EBITDA", "laba_rugi", "Laba_Rugi", "GRP-EBITDA", "GRP-4100", True),
    "ebit": ("Laba Usaha (EBIT)", "laba_rugi", "Laba_Rugi", "GRP-EBIT", "GRP-4100", True),
    "net_income": ("Laba Bersih", "laba_rugi", "Laba_Rugi", "GRP-NI", "GRP-4100", True),
    "ocf": ("Arus Kas Operasi (OCF)", "arus_kas", "Arus_Kas", "CF-CFO", "CF-CFO", True),
    "fcf": ("Arus Kas Bebas", "arus_kas", "Arus_Kas", "CF-FCF", "CF-CFO", True),
    "cash": ("Kas & Setara Kas", "arus_kas", "Arus_Kas", "CF-END", "cash", True),
    "total_assets": ("Total Aset", "neraca", "Neraca", "BS-TA", "cash", True),
    "ar": ("Piutang Usaha (AR)", "neraca", "Neraca", "BS-AR", "GRP-1120", True),
    "inventory": ("Persediaan", "neraca", "Neraca", "BS-INV", "GRP-1130", True),
    "ap": ("Utang Usaha (AP)", "neraca", "Neraca", "BS-AP", "GRP-2110", False),
    "total_liabilities": ("Total Liabilitas", "neraca", "Neraca", "BS-TL", "GRP-2110", False),
    "total_equity": ("Total Ekuitas", "neraca", "Neraca", "BS-EQ", "GRP-3100", True),
}
BALANCE_METRICS: frozenset[str] = frozenset(
    key for key, meta in VALID_METRICS.items() if meta[1] == "neraca"
)
VALID_RANGES: frozenset[int] = frozenset({3, 6, 12})
VALID_BRIDGE_MODES: frozenset[str] = frozenset({"span", "mom", "budget"})
OPEX_SUB_LABELS: tuple[tuple[str, str, str, str], ...] = (
    ("GRP-6100", "Beban Operasional dan SDM", "SDM & Ops", "GRP-6100"),
    ("GRP-6200", "Beban Pemasaran dan Penjualan", "Pemasaran", "GRP-6200"),
    ("GRP-6300", "Beban Penyusutan dan Amortisasi", "Penyusutan", "GRP-6300"),
    ("GRP-6400", "Beban Umum dan Administrasi", "Umum", "GRP-6400"),
    ("GRP-6900", "Beban Operasional Antarunit", "Antarunit", "GRP-6900"),
)
MONTH_SHORT_ID: dict[int, str] = {
    1: "Jan",
    2: "Feb",
    3: "Mar",
    4: "Apr",
    5: "Mei",
    6: "Jun",
    7: "Jul",
    8: "Agu",
    9: "Sep",
    10: "Okt",
    11: "Nov",
    12: "Des",
}
LIABILITY_CODES: frozenset[str] = frozenset({"GRP-2110", "GRP-2120", "GRP-2100", "GRP-2200", "GRP-2000"})
BALANCE_TOTAL_CODES: frozenset[str] = frozenset(
    {"GRP-1100", "GRP-1000", "GRP-2100", "GRP-2000", "GRP-3000", "GRP-2300"}
)
SECTOR_LABELS: dict[str, str] = {
    "fnb_restaurant": "Kuliner",
    "retail_general": "Ritel",
    "b2b_services": "Jasa",
    "coffee_beverage": "Kedai Kopi",
    "logistics_freight": "Logistik",
    "property_leasing": "Properti",
    "manufacturing_light": "Manufaktur",
    "agriculture_processing": "Agro",
    "digital_commerce": "Digital",
    "healthcare_clinic": "Klinik",
    "other_sector": "Usaha",
}

_TRENDS_CACHE_MAX = 128
_TRENDS_CACHE_LOCK = threading.Lock()
_TRENDS_CACHE: OrderedDict[tuple[Any, ...], dict[str, Any]] = OrderedDict()


def invalidate_trends_cache() -> None:
    """Menghapus seluruh entri cache LRU suplemen tren."""
    with _TRENDS_CACHE_LOCK:
        _TRENDS_CACHE.clear()


def _dec(raw: Any) -> Decimal | None:
    if raw is None or raw == "" or raw == "n.a.":
        return None
    try:
        val = Decimal(str(raw))
    except Exception:  # noqa: BLE001 - kembalikan None untuk nilai non-desimal
        return None
    return quantize_money(val) if val.is_finite() else None


def _fmt(val: Decimal | None) -> str | None:
    if val is None:
        return None
    q = quantize_money(val)
    if q == ZERO_DECIMAL:
        return "0.00"
    return format_money(q)


def _pct_change(curr: Decimal | None, prev: Decimal | None) -> str | None:
    if curr is None or prev is None or prev == ZERO_DECIMAL:
        return None
    pct = ((curr - prev) * Decimal(100) / abs(prev)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if pct == ZERO_DECIMAL:
        return "0.00"
    return f"{pct:.2f}"


def _pct_ratio(num: Decimal | None, den: Decimal | None, *, places: str = "0.01") -> str | None:
    if num is None or den is None or den <= ZERO_DECIMAL:
        return None
    val = (num * Decimal(100) / den).quantize(Decimal(places), rounding=ROUND_HALF_UP)
    if val == Decimal(0):
        return "0.00" if places == "0.01" else "0.0"
    return f"{val}"


def _period_label(cycle: str, period_id: str) -> str:
    year_short = period_id[2:4]
    month = int(period_id[-2:])
    if cycle == "quarterly":
        return f"Q{month // 3}/{year_short}"
    if cycle == "annual":
        return f"FY/{year_short}"
    return f"{MONTH_SHORT_ID[month]} {year_short}"


def _section_rows(report: dict[str, Any], section_key: str) -> dict[str, dict[str, Any]]:
    for sec in report.get("sections", []):
        if sec.get("key") == section_key:
            return {str(r["key"]): r for r in sec.get("rows", [])}
    return {}


def _corrections_watermark(conn: Any, company_id: str, up_to_period: str | None) -> str:
    if conn is None:
        return "none"
    if up_to_period:
        row = conn.execute(
            """
            SELECT COUNT(*) AS cnt, COALESCE(MAX(id)::text, '') AS max_id
            FROM approved_corrections
            WHERE company_id = %s AND period_id <= %s
            """,
            (company_id, up_to_period),
        ).fetchone()
    else:
        row = conn.execute(
            """
            SELECT COUNT(*) AS cnt, COALESCE(MAX(id)::text, '') AS max_id
            FROM approved_corrections
            WHERE company_id = %s
            """,
            (company_id,),
        ).fetchone()
    if not row:
        return "0:"
    if isinstance(row, dict):
        return f"{row.get('cnt', 0)}:{row.get('max_id', '')}"
    return f"{row[0]}:{row[1]}"


def _load_company_approved_corrections(conn: Any, company_id: str, up_to_period: str | None) -> list[dict[str, Any]]:
    if conn is None:
        return []
    if up_to_period:
        rows = conn.execute(
            """
            SELECT ac.id, ac.company_id, ac.entity_id, ac.period_id,
                   ac.local_account_code, ac.counterparty_entity_id,
                   ac.source_amount, ac.effective_amount, ac.corrected_amount,
                   ac.reason, ac.evidence_ref, ac.proposer, ac.approver, ac.approved_at
            FROM approved_corrections ac
            WHERE ac.company_id = %s AND ac.period_id <= %s
            ORDER BY ac.id ASC
            """,
            (company_id, up_to_period),
        ).fetchall()
    else:
        rows = conn.execute(
            """
            SELECT ac.id, ac.company_id, ac.entity_id, ac.period_id,
                   ac.local_account_code, ac.counterparty_entity_id,
                   ac.source_amount, ac.effective_amount, ac.corrected_amount,
                   ac.reason, ac.evidence_ref, ac.proposer, ac.approver, ac.approved_at
            FROM approved_corrections ac
            WHERE ac.company_id = %s
            ORDER BY ac.id ASC
            """,
            (company_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def _available_actual_periods(dconn: Any, entity_ids: list[str]) -> list[str]:
    if not entity_ids:
        return []
    rows = dconn.execute(
        """
        SELECT entity_id, period_id
        FROM fact_ledger_monthly
        WHERE entity_id = ANY(?)
          AND basis_type = 'actual'
          AND currency_code = 'IDR'
          AND regexp_full_match(period_id, '[0-9]{4}-[0-9]{2}')
        GROUP BY 1, 2
        """,
        [entity_ids],
    ).fetchall()
    by_ent: dict[str, set[str]] = {}
    for eid, pid in rows:
        by_ent.setdefault(str(eid), set()).add(str(pid))
    if not by_ent:
        return []
    common = set.intersection(*(by_ent.get(eid, set()) for eid in entity_ids))
    return sorted(common)


def load_trends_pg_state(
    conn: Any,
    company_id: str,
    up_to_period: str | None,
) -> tuple[str, list[dict[str, Any]]]:
    """Membaca watermark dan koreksi disetujui dalam satu transaksi PostgreSQL singkat."""
    return (
        _corrections_watermark(conn, company_id, up_to_period),
        _load_company_approved_corrections(conn, company_id, up_to_period),
    )


def _total_row_label(is_group: bool, child_ids: list[str], metric_label: str) -> str:
    if is_group:
        return "Total Konsolidasi"
    if child_ids:
        return "Total Unit"
    return metric_label if metric_label.startswith("Total ") else f"Total {metric_label}"


def _is_group_month_balanced(book_m: dict[str, Decimal]) -> bool:
    if "BS-TA" in book_m and "BS-TL" in book_m and "BS-EQ" in book_m and quantize_money(book_m["BS-TA"]) != quantize_money(book_m["BS-TL"] + book_m["BS-EQ"]):
        return False
    return not (
        "GRP-NI" in book_m
        and "GRP-3300" in book_m
        and quantize_money(book_m["GRP-NI"]) != quantize_money(book_m["GRP-3300"])
    )


def _select_period_window(
    available: list[str],
    *,
    cycle: str,
    period_id: str | None,
    range_months: int,
) -> tuple[str, list[str]]:
    step = LENGTHS[cycle]
    valid_for_cycle = [pid for pid in available if int(pid[-2:]) % step == 0]
    if period_id is None:
        if not valid_for_cycle:
            raise ValueError("Belum ada periode aktual yang sesuai untuk siklus yang dipilih.")
        end_period = valid_for_cycle[-1]
    else:
        if not PERIOD_RE.fullmatch(period_id):
            raise ValueError("Format periode tidak sah. Gunakan YYYY-MM.")
        month = int(period_id[-2:])
        if month % step != 0:
            raise ValueError("Pilih periode penutup yang sesuai dengan siklus.")
        end_period = period_id

    max_points = range_months if cycle == "monthly" else (4 if cycle == "quarterly" else 3)
    candidates = [_month(end_period, -step * i) for i in range(max_points - 1, -1, -1)]
    avail_set = set(valid_for_cycle)
    if period_id is not None and end_period not in avail_set:
        raise ValueError("Data aktual untuk periode yang diminta belum tersedia.")
    selected = [pid for pid in candidates if pid in avail_set]
    if not selected:
        selected = [end_period]
    elif selected[-1] != end_period:
        selected.append(end_period)
    return end_period, selected


def _extract_metric_value(report: dict[str, Any], section_key: str, code: str, *, field: str = "value") -> Decimal | None:
    rows = _section_rows(report, section_key)
    row = rows.get(code)
    if not row:
        return None
    return _dec(row.get(field))


def _load_raw_ledger_map(
    dconn: Any,
    entity_id: str,
    max_period: str,
) -> dict[str, dict[str, dict[str, Decimal]]]:
    rows = dconn.execute(
        """
        WITH plans AS (
            SELECT * FROM fact_ledger_plan_versions
            WHERE entity_id = ? AND effective_from <= last_day(CAST(? || '-01' AS DATE))
            QUALIFY row_number() OVER (
                PARTITION BY period_id, local_account_code, basis_type, counterparty_entity_id
                ORDER BY effective_from DESC
            ) = 1
        ), available AS (
            SELECT * EXCLUDE(effective_from) FROM plans
            UNION ALL
            SELECT * FROM fact_ledger_monthly
            WHERE entity_id = ? AND period_id <= ? AND basis_type = 'actual'
        )
        SELECT basis_type, period_id, group_account_code, SUM(amount_decimal)
        FROM available
        WHERE currency_code = 'IDR'
          AND comparator_status = 'present'
          AND regexp_full_match(period_id, '[0-9]{4}-[0-9]{2}')
        GROUP BY 1, 2, 3
        """,
        [entity_id, max_period, entity_id, max_period],
    ).fetchall()
    out: dict[str, dict[str, dict[str, Decimal]]] = {
        "actual": defaultdict(dict),
        "budget": defaultdict(dict),
    }
    for basis, pid, code, val in rows:
        bkey = str(basis)
        if bkey in out:
            out[bkey][str(pid)][str(code)] = quantize_money(val)
    return out


def _scaled_history_for_window(
    base_actual: dict[str, dict[str, Decimal]],
    months: list[str],
    cycle: str,
    as_of_date: Any,
) -> tuple[dict[str, dict[str, Decimal]], str | None, Decimal | None, bool]:
    progress, open_month_id, open_month_ratio = _compute_period_progress(cycle, months, as_of_date)
    is_open = bool(progress["is_open"])
    if is_open and open_month_id and open_month_ratio is not None and open_month_id in base_actual and open_month_id in months:
        copied = dict(base_actual)
        copied[open_month_id] = _scale_open_month_map(base_actual[open_month_id], open_month_ratio)
        return copied, open_month_id, open_month_ratio, True
    return base_actual, open_month_id if is_open else None, open_month_ratio if is_open else None, is_open


def _eval_book_metric(
    book: dict[str, dict[str, Decimal]],
    months: list[str],
    code: str,
    *,
    is_budget: bool = False,
    open_month_id: str | None = None,
    open_month_ratio: Decimal | None = None,
) -> Decimal | None:
    if is_budget and open_month_id and open_month_ratio is not None and open_month_id in months:
        raw = _prorata_plan_value(book, months, code, open_month_id, open_month_ratio)
    else:
        raw = _period_value(book, months, code)
    return quantize_money(raw) if raw is not None else None


def _compute_group_series_fast(
    *,
    dconn: Any,
    root: Path,
    snap_path: Path,
    company_id: str,
    rules: dict[str, Any],
    all_profiles: dict[str, dict[str, Any]],
    unit_members: list[str],
    target_pids: list[str],
    cycle: str,
    end_period: str,
    as_of_date: Any,
    metric_code: str,
) -> tuple[
    dict[str, dict[str, Decimal]],
    dict[str, dict[str, dict[str, Decimal]]],
    dict[str, dict[str, dict[str, Decimal]]],
    dict[str, Decimal | None],
    dict[str, dict[str, Decimal | None]],
    dict[str, Decimal | None],
]:
    """Menghitung seri konsolidasi grup dan anggota secara cepat pada satu koneksi DuckDB."""
    step = LENGTHS[cycle]
    max_pid = max(target_pids)
    months_by_pid = {pid: _window(pid, step) for pid in target_pids}
    all_needed_months = sorted({m for win in months_by_pid.values() for m in win})
    min_prev_year = _month(min(all_needed_months), -12)

    profiles_map: dict[str, dict[str, Any]] = {}
    coa_maps: dict[str, dict[str, Any]] = {}
    member_actual_base: dict[str, dict[str, dict[str, Decimal]]] = {}
    member_budget_base: dict[str, dict[str, dict[str, Decimal]]] = {}
    children_by_member: dict[str, list[str]] = {}
    child_actual_base: dict[str, dict[str, dict[str, dict[str, Decimal]]]] = {}
    child_budget_base: dict[str, dict[str, dict[str, dict[str, Decimal]]]] = {}

    for m in unit_members:
        folder = resolve_entity_dir(root, m)
        profiles_map[m] = json.loads((folder / "unit_driver_profile.json").read_text(encoding="utf-8-sig"))
        coa_maps[m] = json.loads((folder / "group_coa_map.json").read_text(encoding="utf-8-sig"))
        m_hist, _ = read_period_sources(dconn, m, max_pid)
        member_actual_base[m] = dict(m_hist.get("actual", {}))
        member_budget_base[m] = dict(m_hist.get("budget", {}))
        cids = list_child_entities(all_profiles, m)
        if cids:
            children_by_member[m] = cids
            child_actual_base[m] = {}
            child_budget_base[m] = {}
            for cid in cids:
                c_hist, _ = read_period_sources(dconn, cid, max_pid)
                child_actual_base[m][cid] = dict(c_hist.get("actual", {}))
                child_budget_base[m][cid] = dict(c_hist.get("budget", {}))

    # Muat seluruh baris ledger dan kas aktual sekali untuk konsolidasi in-memory.
    ledger_by_ent_period: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    cash_by_ent_period: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    ledger_rows = dconn.execute(
        """
        SELECT
            f.entity_id, e.company_id, f.period_id, f.period_date,
            f.local_account_code, f.group_account_code, f.statement_category,
            f.basis_type, f.comparator_status, f.amount_decimal,
            f.currency_code, f.counterparty_entity_id, f.is_provisional, f.source_row_count
        FROM fact_ledger_monthly f
        JOIN dim_entity e USING (entity_id)
        WHERE f.entity_id = ANY(?)
          AND f.basis_type = 'actual'
          AND f.period_id >= ?
          AND f.period_id <= ?
        ORDER BY f.period_date ASC, f.group_account_code ASC, f.local_account_code ASC
        """,
        [unit_members, min_prev_year, max_pid],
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
    cash_rows = dconn.execute(
        """
        SELECT
            entity_id, week_start_date, period_id, data_status,
            opening_balance, cash_in, cash_out, net_cash,
            closing_balance, peak_daily_burn, runway_days
        FROM fact_cash_weekly
        WHERE entity_id = ANY(?)
          AND data_status = 'actual'
          AND period_id >= ?
          AND period_id <= ?
        ORDER BY week_start_date ASC, data_status ASC
        """,
        [unit_members, min(all_needed_months), max_pid],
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

    eff_sha = _cached_file_sha256(snap_path)
    month_bundles: dict[str, dict[str, Any]] = {}
    for m_pid in all_needed_months:
        prev_year_pid = _month(m_pid, -12)
        ent_ledgers = {
            m: [*ledger_by_ent_period.get((m, prev_year_pid), ()), *ledger_by_ent_period.get((m, m_pid), ())]
            for m in unit_members
        }
        ent_cash = {m: list(cash_by_ent_period.get((m, m_pid), ())) for m in unit_members}
        month_bundles[m_pid] = run_group_consolidation(
            m_pid,
            rules,
            profiles_map,
            coa_maps=coa_maps,
            entity_ledgers=ent_ledgers,
            entity_cash_feeds=ent_cash,
            pdf_export_requested=False,
            duckdb_snapshot_sha256=eff_sha,
        )

    # Sub-konsolidasi buku anggota bercabang untuk bulan yang lengkap (tanpa skala terbuka dulu).
    def _build_member_actual_for_window(member_id: str, win: list[str]) -> dict[str, dict[str, Decimal]]:
        progress, open_m_id, open_ratio = _compute_period_progress(cycle, win, as_of_date)
        has_open = bool(progress["is_open"] and open_m_id and open_ratio is not None and open_m_id in win)
        base_m = dict(member_actual_base[member_id])
        if has_open and open_m_id in base_m:
            base_m[open_m_id] = _scale_open_month_map(base_m[open_m_id], open_ratio)
        cids = children_by_member.get(member_id, [])
        if cids and all(all(p in child_actual_base[member_id][c] for p in win) for c in cids):
            all_full = all(get_reporting_scope(all_profiles.get(c, {})) == "full_5_fat" for c in cids)
            for p in win:
                c_months = []
                for c in cids:
                    cm = child_actual_base[member_id][c][p]
                    if has_open and p == open_m_id:
                        cm = _scale_open_month_map(cm, open_ratio)
                    c_months.append(cm)
                base_m[p] = _sub_consolidate_month(base_m.get(p, {}), c_months, all_children_full_5_fat=all_full)
        return base_m

    group_actual_by_pid: dict[str, dict[str, Decimal]] = {}
    group_totals: dict[str, Decimal | None] = {}
    member_vals: dict[str, dict[str, Decimal | None]] = {m: {} for m in unit_members}
    member_latest_book: dict[str, dict[str, Decimal]] = {}

    for pid in target_pids:
        win = months_by_pid[pid]
        progress, open_m_id, open_ratio = _compute_period_progress(cycle, win, as_of_date)
        has_open = bool(progress["is_open"] and open_m_id and open_ratio is not None and open_m_id in win)
        m_books_win = {m: _build_member_actual_for_window(m, win) for m in unit_members}
        grp_months: dict[str, dict[str, Decimal]] = {}
        for m_pid in win:
            bundle = month_bundles[m_pid]
            if bundle["consolidation_status"] != "final" or any(m_pid not in m_books_win[m] for m in unit_members):
                continue
            elims = bundle["intercompany_eliminations"]
            if has_open and m_pid == open_m_id:
                scaled_elims = []
                for elim in elims:
                    ec = dict(elim)
                    if ec.get("elim_type") != "ar_ap":
                        ec["eliminated_amount"] = format_money(quantize_money(Decimal(str(ec["eliminated_amount"])) * open_ratio))
                    scaled_elims.append(ec)
                elims = scaled_elims
            grp_months[m_pid] = _group_accounts([m_books_win[m][m_pid] for m in unit_members], elims)

        if all(p in grp_months and _is_group_month_balanced(grp_months[p]) for p in win):
            val = _eval_book_metric(grp_months, win, metric_code)
            group_totals[pid] = val
            if pid == end_period:
                group_actual_by_pid = grp_months
        else:
            rep = calculate(root, snap_path, company_id, company_id, cycle, pid)
            group_totals[pid] = (
                _extract_metric_value(rep, _metric_section(metric_code), metric_code)
                if rep.get("status") == "ready"
                else None
            )

        for m in unit_members:
            if all(p in m_books_win[m] for p in win):
                member_vals[m][pid] = _eval_book_metric(m_books_win[m], win, metric_code)
            else:
                member_vals[m][pid] = None
            if pid == end_period:
                member_latest_book[m] = {
                    "GRP-4100": _eval_book_metric(m_books_win[m], win, "GRP-4100") or ZERO_DECIMAL,
                    "GRP-6100": _eval_book_metric(m_books_win[m], win, "GRP-6100") or ZERO_DECIMAL,
                } if all(p in m_books_win[m] for p in win) else {}

    # Anggaran per anggota pada end_period (untuk jembatan mode budget).
    end_win = months_by_pid[end_period]
    end_prog, end_open_id, end_open_ratio = _compute_period_progress(cycle, end_win, as_of_date)
    end_is_open = bool(end_prog["is_open"])
    member_budgets: dict[str, Decimal | None] = {}
    for m in unit_members:
        b_map = dict(member_budget_base[m])
        cids = children_by_member.get(m, [])
        if cids and all(all(p in child_budget_base[m][c] for p in end_win) for c in cids):
            all_full = all(get_reporting_scope(all_profiles.get(c, {})) == "full_5_fat" for c in cids)
            for p in end_win:
                c_months = [child_budget_base[m][c][p] for c in cids]
                b_map[p] = _sub_consolidate_month(b_map.get(p, {}), c_months, all_children_full_5_fat=all_full)
        member_budgets[m] = (
            _eval_book_metric(
                b_map,
                end_win,
                metric_code,
                is_budget=end_is_open,
                open_month_id=end_open_id,
                open_month_ratio=end_open_ratio,
            )
            if all(p in b_map for p in end_win)
            else None
        )

    return group_actual_by_pid, member_actual_base, member_budget_base, group_totals, member_vals, member_budgets


def _metric_section(report_code: str) -> str:
    for meta in VALID_METRICS.values():
        if meta[3] == report_code:
            return meta[2]
    return "Laba_Rugi"


def _liquidity_ratio_cards(report: dict[str, Any], reporting_scope: str) -> list[dict[str, str]]:
    lr = _section_rows(report, "Laba_Rugi")
    ak = _section_rows(report, "Arus_Kas")
    nr = _section_rows(report, "Neraca")

    runway = _dec((ak.get("CF-RUN") or {}).get("value"))
    if runway is None:
        runway_card = ("n.a.", "Data belum tersedia", "neutral")
    elif runway >= Decimal(30):
        runway_card = (f"{runway:.1f} hari", "Aman", "ok")
    elif runway >= Decimal(14):
        runway_card = (f"{runway:.1f} hari", "Waspada", "warn")
    else:
        runway_card = (f"{runway:.1f} hari", "Kritis", "danger")

    is_limited = reporting_scope == "pnl_cash_only"
    ca = None if is_limited else _dec((nr.get("BS-CA") or {}).get("value"))
    cl = None if is_limited else _dec((nr.get("BS-CL") or {}).get("value"))
    if ca is None or cl is None or cl == ZERO_DECIMAL:
        curr_card = ("n.a.", "Dikonsolidasikan di induk" if is_limited else "Belum tersedia", "neutral")
    else:
        ratio = (ca / cl).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if ratio >= Decimal("1.50"):
            curr_card = (f"{ratio:.2f}x", "Sehat", "ok")
        elif ratio >= Decimal("1.00"):
            curr_card = (f"{ratio:.2f}x", "Cukup", "warn")
        else:
            curr_card = (f"{ratio:.2f}x", "Ketat", "danger")

    cfo = _dec((ak.get("CF-CFO") or {}).get("value"))
    ebitda = _dec((lr.get("GRP-EBITDA") or {}).get("value"))
    if cfo is None or ebitda is None or ebitda <= ZERO_DECIMAL:
        conv_card = ("n.a.", "Belum tersedia", "neutral")
    else:
        conv = (cfo * Decimal(100) / ebitda).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
        if conv >= Decimal(70):
            conv_card = (f"{conv:.1f}%", "Kuat", "ok")
        elif conv >= Decimal(40):
            conv_card = (f"{conv:.1f}%", "Sedang", "warn")
        else:
            conv_card = (f"{conv:.1f}%", "Rendah", "danger")

    tl = None if is_limited else _dec((nr.get("BS-TL") or {}).get("value"))
    eq = None if is_limited else _dec((nr.get("BS-EQ") or {}).get("value"))
    if tl is None or eq is None or eq <= ZERO_DECIMAL:
        dte_card = ("n.a.", "Dikonsolidasikan di induk" if is_limited else "Belum tersedia", "neutral")
    else:
        dte = (tl / eq).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if dte <= Decimal("1.00"):
            dte_card = (f"{dte:.2f}x", "Konservatif", "ok")
        elif dte <= Decimal("2.00"):
            dte_card = (f"{dte:.2f}x", "Moderat", "warn")
        else:
            dte_card = (f"{dte:.2f}x", "Tinggi", "danger")

    return [
        {
            "key": "cash_runway",
            "label": "Ketahanan Kas (Cash Runway)",
            "subtitle": "Saldo kas dibagi rata-rata keluar harian",
            "value_display": runway_card[0],
            "status_label": runway_card[1],
            "status_tone": runway_card[2],
        },
        {
            "key": "current_ratio",
            "label": "Rasio Lancar (Current Ratio)",
            "subtitle": "Aset lancar dibanding liabilitas pendek",
            "value_display": curr_card[0],
            "status_label": curr_card[1],
            "status_tone": curr_card[2],
        },
        {
            "key": "ocf_to_ebitda",
            "label": "Konversi Kas (OCF / EBITDA)",
            "subtitle": "Efektivitas laba operasi menjadi kas",
            "value_display": conv_card[0],
            "status_label": conv_card[1],
            "status_tone": conv_card[2],
        },
        {
            "key": "debt_to_equity",
            "label": "Rasio Utang terhadap Ekuitas",
            "subtitle": "Total liabilitas dibanding total ekuitas",
            "value_display": dte_card[0],
            "status_label": dte_card[1],
            "status_tone": dte_card[2],
        },
    ]


def _build_balance_3p(
    report: dict[str, Any],
    *,
    reporting_scope: str,
    parent_entity_name: str | None,
) -> dict[str, Any]:
    if reporting_scope == "pnl_cash_only":
        induk = parent_entity_name or "Unit Induk"
        return {
            "available": False,
            "unavailable_reason": f"Dikonsolidasikan pada {induk} (cabang berlingkup Laba Rugi dan Arus Kas).",
            "labels": [],
            "period_ids": [],
            "rows": [],
        }
    n3p = (report.get("comparison") or {}).get("neraca_3p") or {}
    pids = list(n3p.get("period_ids") or [])
    labels = list(n3p.get("labels") or pids)
    raw_rows = n3p.get("rows") or {}
    row_labels = n3p.get("row_labels") or {}
    rows_out: list[dict[str, Any]] = []
    has_any_value = False
    for code in NR_ACCOUNT_ORDER:
        vals_raw = list(raw_rows.get(code) or [])
        vals_dec = [_dec(v) for v in vals_raw]
        if any(v is not None for v in vals_dec):
            has_any_value = True
        first_val = next((v for v in vals_dec if v is not None), None)
        last_val = next((v for v in reversed(vals_dec) if v is not None), None)
        delta_pct = _pct_change(last_val, first_val) if len(vals_dec) >= 2 else None
        rows_out.append(
            {
                "code": code,
                "label": str(row_labels.get(code) or code),
                "values_idr": [_fmt(v) for v in vals_dec],
                "delta_3p_pct": delta_pct,
                "higher_better": code not in LIABILITY_CODES,
                "is_total": code in BALANCE_TOTAL_CODES,
            }
        )
    if not has_any_value:
        return {
            "available": False,
            "unavailable_reason": "Data neraca 3 periode belum tersedia pada buku aktual.",
            "labels": [],
            "period_ids": [],
            "rows": [],
        }
    return {
        "available": True,
        "unavailable_reason": None,
        "labels": labels,
        "period_ids": pids,
        "rows": rows_out,
    }


def _sum_raw_account(
    raw_hist: dict[str, dict[str, Decimal]],
    months: list[str],
    code: str,
    *,
    open_month_id: str | None = None,
    open_month_ratio: Decimal | None = None,
) -> Decimal | None:
    found = False
    total = ZERO_DECIMAL
    for p in months:
        val = raw_hist.get(p, {}).get(code)
        if val is None:
            continue
        found = True
        if open_month_id and open_month_ratio is not None and p == open_month_id:
            val = quantize_money(val * open_month_ratio)
        total += val
    return quantize_money(total) if found else None


def _unit_components_from_history(
    book: dict[str, dict[str, Decimal]],
    raw_hist: dict[str, dict[str, Decimal]],
    months: list[str],
    *,
    metric: str,
    entity_id: str,
    metric_code: str,
    metric_dd_key: str,
    is_budget: bool = False,
    open_month_id: str | None = None,
    open_month_ratio: Decimal | None = None,
    target_override: Decimal | None = None,
) -> list[dict[str, Any]]:
    def val(code: str) -> Decimal | None:
        return _eval_book_metric(
            book,
            months,
            code,
            is_budget=is_budget,
            open_month_id=open_month_id,
            open_month_ratio=open_month_ratio,
        )

    def raw_sum(code: str) -> Decimal | None:
        return _sum_raw_account(
            raw_hist,
            months,
            code,
            open_month_id=open_month_id,
            open_month_ratio=open_month_ratio,
        )

    def item(key: str, label: str, tag: str, dd_key: str, value: Decimal | None) -> dict[str, Any]:
        return {
            "key": key,
            "label": label,
            "tag": tag,
            "entity_id": entity_id,
            "drilldown_account_key": dd_key,
            "value": quantize_money(value) if value is not None else None,
            "is_elimination": False,
        }

    target = target_override if target_override is not None else val(metric_code)
    items: list[dict[str, Any]] = []

    if metric == "revenue":
        rev_ic = raw_sum("GRP-4900")
        if rev_ic is not None and rev_ic != ZERO_DECIMAL and target is not None:
            items = [
                item("GRP-4100", "Pendapatan Usaha Pihak Ketiga", "Eksternal", "GRP-4100", target - rev_ic),
                item("GRP-4900", "Pendapatan Antarunit", "Antarunit", "GRP-4900", rev_ic),
            ]
        else:
            items = [item("GRP-4100", "Pendapatan Usaha", "Pendapatan", "GRP-4100", target)]
    elif metric == "gross_profit":
        rev = val("GRP-4100")
        cogs = val("GRP-5000")
        items = [
            item("GRP-4100", "Pendapatan Usaha", "Pendapatan", "GRP-4100", rev),
            item("GRP-5000", "Beban Pokok Pendapatan", "HPP", "cogs", -cogs if cogs is not None else None),
        ]
    elif metric == "cogs":
        cogs_ext = val("GRP-5100")
        cogs_ic = val("GRP-5900")
        if cogs_ext is not None:
            items.append(item("GRP-5100", "HPP Pihak Ketiga", "Eksternal", "GRP-5100", cogs_ext))
        if cogs_ic is not None and cogs_ic != ZERO_DECIMAL:
            items.append(item("GRP-5900", "HPP Antarunit", "Antarunit", "GRP-5900", cogs_ic))
        if not items:
            items = [item("GRP-5000", "Harga Pokok Penjualan", "HPP", "cogs", target)]
    elif metric == "opex":
        for code, label, tag, dd_key in OPEX_SUB_LABELS:
            sub_val = raw_sum(code)
            if sub_val is not None and sub_val != ZERO_DECIMAL:
                items.append(item(code, label, tag, dd_key, sub_val))
        if not items:
            items = [item("GRP-6100", "Beban Operasional", "OpEx", "opex", target)]
    elif metric == "ebit":
        rev = val("GRP-4100")
        cogs = val("GRP-5000")
        opex = val("GRP-6100")
        items = [
            item("GRP-4100", "Pendapatan Usaha", "Pendapatan", "GRP-4100", rev),
            item("GRP-5000", "Beban Pokok Pendapatan", "HPP", "cogs", -cogs if cogs is not None else None),
            item("GRP-6100", "Beban Operasional", "OpEx", "opex", -opex if opex is not None else None),
        ]
    elif metric == "ebitda":
        rev = val("GRP-4100")
        cogs = val("GRP-5000")
        opex = val("GRP-6100")
        ebit = val("GRP-EBIT")
        ebitda = val("GRP-EBITDA")
        opex_non_da: Decimal | None = None
        if opex is not None and ebit is not None and ebitda is not None:
            depr = ebitda - ebit
            opex_non_da = quantize_money(opex - depr)
        items = [
            item("GRP-4100", "Pendapatan Usaha", "Pendapatan", "GRP-4100", rev),
            item("GRP-5000", "Beban Pokok Pendapatan", "HPP", "cogs", -cogs if cogs is not None else None),
            item("OPEX-NON-DA", "Beban Operasional di Luar Penyusutan", "OpEx Tunai", "opex", -opex_non_da if opex_non_da is not None else None),
        ]
    elif metric == "net_income":
        rev = val("GRP-4100")
        cogs = val("GRP-5000")
        opex = val("GRP-6100")
        tax = val("GRP-7100")
        items = [
            item("GRP-4100", "Pendapatan Usaha", "Pendapatan", "GRP-4100", rev),
            item("GRP-5000", "Beban Pokok Pendapatan", "HPP", "cogs", -cogs if cogs is not None else None),
            item("GRP-6100", "Beban Operasional", "OpEx", "opex", -opex if opex is not None else None),
            item("GRP-7100", "Beban Pajak Penghasilan", "Pajak", "GRP-7100", -tax if tax is not None else None),
        ]
    elif metric == "ocf":
        items = [
            item("CF-IN", "Penerimaan dari Pelanggan", "Kas Masuk", "revenue", val("CF-IN")),
            item("CF-HPP", "Pembayaran Bahan Baku dan HPP", "Kas HPP", "cogs", val("CF-HPP")),
            item("CF-OPEX", "Pembayaran Gaji dan Operasional", "Kas OpEx", "opex", val("CF-OPEX")),
            item("CF-TAXWC", "Pajak dan Modal Kerja", "Modal Kerja", "CF-TAXWC", val("CF-TAXWC")),
        ]
    elif metric == "fcf":
        items = [
            item("CF-CFO", "Arus Kas Operasi", "Operasi", "CF-CFO", val("CF-CFO")),
            item("CF-CFI", "Arus Kas Investasi", "Investasi", "CF-CFI", val("CF-CFI")),
        ]
    elif metric == "cash":
        items = [
            item("CF-BEGIN", "Saldo Kas Awal", "Saldo Awal", "cash", val("CF-BEGIN")),
            item("CF-CFO", "Arus Kas Operasi", "Operasi", "CF-CFO", val("CF-CFO")),
            item("CF-CFI", "Arus Kas Investasi", "Investasi", "CF-CFI", val("CF-CFI")),
            item("CF-CFF", "Arus Kas Pendanaan", "Pendanaan", "CF-CFF", val("CF-CFF")),
        ]
    elif metric == "total_assets":
        ar_ext = val("BS-AR-EXT")
        ar_ic = val("GRP-1290")
        items = [
            item("GRP-1100", "Kas dan Setara Kas", "Aset Lancar", "cash", val("BS-CASH")),
            item("GRP-1120", "Piutang Usaha", "Aset Lancar", "GRP-1120", ar_ext),
        ]
        if ar_ic is not None and ar_ic != ZERO_DECIMAL:
            items.append(item("GRP-1290", "Piutang Antarunit", "Antarunit", "GRP-1290", ar_ic))
        items.append(item("GRP-1130", "Persediaan", "Aset Lancar", "GRP-1130", val("BS-INV")))
        items.append(item("GRP-1200", "Aset Tetap Neto", "Aset Tetap", "GRP-1200", val("BS-FA")))
    elif metric == "ar":
        ar_ext = val("BS-AR-EXT")
        ar_ic = val("GRP-1290")
        items = [item("GRP-1120", "Piutang Usaha Pihak Ketiga", "Eksternal", "GRP-1120", ar_ext)]
        if ar_ic is not None and ar_ic != ZERO_DECIMAL:
            items.append(item("GRP-1290", "Piutang Antarunit", "Antarunit", "GRP-1290", ar_ic))
    elif metric == "inventory":
        items = [item("GRP-1130", "Persediaan", "Aset Lancar", "GRP-1130", val("BS-INV"))]
    elif metric == "ap":
        ap_ext = val("BS-AP-EXT")
        ap_ic = val("GRP-2190")
        items = [item("GRP-2110", "Utang Usaha Pihak Ketiga", "Eksternal", "GRP-2110", ap_ext)]
        if ap_ic is not None and ap_ic != ZERO_DECIMAL:
            items.append(item("GRP-2190", "Utang Antarunit", "Antarunit", "GRP-2190", ap_ic))
    elif metric == "total_liabilities":
        ap_ext = val("BS-AP-EXT")
        ap_ic = val("GRP-2190")
        items = [item("GRP-2110", "Utang Usaha", "Lancar", "GRP-2110", ap_ext)]
        if ap_ic is not None and ap_ic != ZERO_DECIMAL:
            items.append(item("GRP-2190", "Utang Antarunit", "Antarunit", "GRP-2190", ap_ic))
        items.append(item("GRP-2120", "Utang Pajak", "Lancar", "GRP-2120", val("BS-TAX")))
        items.append(item("GRP-2200", "Utang Jangka Panjang", "Jangka Panjang", "GRP-2200", val("BS-LTD")))
    else:
        items = [
            item("GRP-3100", "Modal Disetor", "Ekuitas", "GRP-3100", val("GRP-3100")),
            item("GRP-3200", "Saldo Laba Ditahan", "Ekuitas", "GRP-3200", val("GRP-3200")),
            item("GRP-3300", "Laba Tahun Berjalan", "Ekuitas", "GRP-3300", val("GRP-3300")),
        ]

    if target is not None and all(it["value"] is not None for it in items):
        comp_sum = sum((quantize_money(it["value"]) for it in items), ZERO_DECIMAL)
        diff = quantize_money(target - comp_sum)
        if diff != ZERO_DECIMAL:
            items.append(
                item("other_adj", "Penyesuaian Lainnya", "Penyesuaian", metric_dd_key, diff)
            )
    elif target is not None and any(it["value"] is None for it in items):
        valid_items = [it for it in items if it["value"] is not None]
        if valid_items:
            comp_sum = sum((quantize_money(it["value"]) for it in valid_items), ZERO_DECIMAL)
            diff = quantize_money(target - comp_sum)
            items = valid_items
            if diff != ZERO_DECIMAL:
                items.append(item("other_adj", "Penyesuaian Lainnya", "Penyesuaian", metric_dd_key, diff))
        else:
            items = [item(metric_code, VALID_METRICS[metric][0], "Total", metric_dd_key, target)]
    return items


_BLOCKED_BRIDGE_REASON = (
    "Konsolidasi periode ini tertahan karena selisih transaksi antarunit, "
    "sehingga penyebab perubahan belum dapat dihitung."
)


def _blocked_bridge(
    start_label: str,
    end_label: str,
    start_val: Decimal | None,
    end_val: Decimal | None,
) -> dict[str, Any]:
    return {
        "start_label": start_label,
        "end_label": end_label,
        "start_idr": _fmt(start_val),
        "end_idr": _fmt(end_val),
        "net_delta_idr": None,
        "tie_out_diff_idr": "0.00",
        "available": False,
        "unavailable_reason": _BLOCKED_BRIDGE_REASON,
        "factors": [],
    }


def _build_bridge(
    *,
    bridge_mode: str,
    period_labels: list[str],
    totals_dec: list[Decimal | None],
    segments_dec: list[dict[str, Any]],
    entity_id: str,
    metric_drilldown_key: str,
    budget_total: Decimal | None,
    budget_segments: list[dict[str, Any]] | None,
    prior_label: str | None,
    prior_total: Decimal | None,
    prior_segments: list[dict[str, Any]] | None,
) -> dict[str, Any]:
    if bridge_mode == "span":
        if len(totals_dec) < 2:
            if totals_dec[0] is None or totals_dec[-1] is None:
                return _blocked_bridge(period_labels[0], period_labels[-1], totals_dec[0], totals_dec[-1])
            return {
                "start_label": period_labels[0],
                "end_label": period_labels[-1],
                "start_idr": _fmt(totals_dec[0]),
                "end_idr": _fmt(totals_dec[-1]),
                "net_delta_idr": "0.00",
                "tie_out_diff_idr": "0.00",
                "available": False,
                "unavailable_reason": "Rentang hanya memuat satu periode sehingga jembatan perubahan tidak tersedia.",
                "factors": [],
            }
        start_label, end_label = period_labels[0], period_labels[-1]
        start_val, end_val = totals_dec[0], totals_dec[-1]
        if start_val is None or end_val is None:
            return _blocked_bridge(start_label, end_label, start_val, end_val)
        raw_factors = [
            {
                "key": seg["key"],
                "label": seg["label"],
                "delta": quantize_money(seg["values"][-1] - seg["values"][0]),
                "detail": f"Perubahan {start_label} ke {end_label}",
                "entity_id": seg["entity_id"],
                "drilldown_account_key": seg["drilldown_account_key"],
            }
            for seg in segments_dec
            if seg["values"][-1] is not None and seg["values"][0] is not None
        ]
    elif bridge_mode == "mom":
        if len(totals_dec) >= 2:
            start_label, end_label = period_labels[-2], period_labels[-1]
            start_val, end_val = totals_dec[-2], totals_dec[-1]
            if start_val is None or end_val is None:
                return _blocked_bridge(start_label, end_label, start_val, end_val)
            raw_factors = [
                {
                    "key": seg["key"],
                    "label": seg["label"],
                    "delta": quantize_money(seg["values"][-1] - seg["values"][-2]),
                    "detail": f"Perubahan {start_label} ke {end_label}",
                    "entity_id": seg["entity_id"],
                    "drilldown_account_key": seg["drilldown_account_key"],
                }
                for seg in segments_dec
                if seg["values"][-1] is not None and seg["values"][-2] is not None
            ]
        elif prior_total is not None and prior_segments is not None and prior_label:
            start_label, end_label = prior_label, period_labels[-1]
            start_val, end_val = prior_total, totals_dec[-1]
            if start_val is None or end_val is None:
                return _blocked_bridge(start_label, end_label, start_val, end_val)
            prior_map = {s["key"]: s["value"] for s in prior_segments}
            raw_factors = [
                {
                    "key": seg["key"],
                    "label": seg["label"],
                    "delta": quantize_money(seg["values"][-1] - prior_map.get(seg["key"], ZERO_DECIMAL)),
                    "detail": f"Perubahan {start_label} ke {end_label}",
                    "entity_id": seg["entity_id"],
                    "drilldown_account_key": seg["drilldown_account_key"],
                }
                for seg in segments_dec
                if seg["values"][-1] is not None
            ]
        else:
            if totals_dec[-1] is None:
                return _blocked_bridge("Periode Lalu", period_labels[-1], None, None)
            return {
                "start_label": "Periode Lalu",
                "end_label": period_labels[-1],
                "start_idr": None,
                "end_idr": _fmt(totals_dec[-1]),
                "net_delta_idr": None,
                "tie_out_diff_idr": "0.00",
                "available": False,
                "unavailable_reason": "Data periode sebelumnya belum tersedia untuk jembatan MoM.",
                "factors": [],
            }
    else:
        if totals_dec[-1] is None:
            return _blocked_bridge(f"Anggaran {period_labels[-1]}", f"Aktual {period_labels[-1]}", budget_total, None)
        if budget_total is None or budget_segments is None:
            return {
                "start_label": "Anggaran",
                "end_label": period_labels[-1],
                "start_idr": None,
                "end_idr": _fmt(totals_dec[-1]),
                "net_delta_idr": None,
                "tie_out_diff_idr": "0.00",
                "available": False,
                "unavailable_reason": "Data anggaran untuk pos dan cakupan ini belum lengkap.",
                "factors": [],
            }
        start_label, end_label = f"Anggaran {period_labels[-1]}", f"Aktual {period_labels[-1]}"
        start_val, end_val = budget_total, totals_dec[-1]
        b_map = {b["key"]: b["value"] for b in budget_segments}
        raw_factors = []
        seen_keys: set[str] = set()
        for seg in segments_dec:
            seen_keys.add(seg["key"])
            if seg["values"][-1] is None:
                continue
            raw_factors.append(
                {
                    "key": seg["key"],
                    "label": seg["label"],
                    "delta": quantize_money(seg["values"][-1] - b_map.get(seg["key"], ZERO_DECIMAL)),
                    "detail": f"Selisih aktual terhadap anggaran {period_labels[-1]}",
                    "entity_id": seg["entity_id"],
                    "drilldown_account_key": seg["drilldown_account_key"],
                }
            )
        for b in budget_segments:
            if b["key"] not in seen_keys:
                raw_factors.append(
                    {
                        "key": b["key"],
                        "label": b["label"],
                        "delta": quantize_money(ZERO_DECIMAL - b["value"]),
                        "detail": f"Selisih aktual terhadap anggaran {period_labels[-1]}",
                        "entity_id": b["entity_id"],
                        "drilldown_account_key": b["drilldown_account_key"],
                    }
                )

    nonzero = [f for f in raw_factors if f["delta"] != ZERO_DECIMAL]
    nonzero.sort(key=lambda item: (-abs(item["delta"]), str(item["key"])))
    factors_out: list[dict[str, Any]] = []
    if len(nonzero) > 5:
        top = nonzero[:5]
        rest = nonzero[5:]
        other_delta = quantize_money(sum((r["delta"] for r in rest), ZERO_DECIMAL))
        for item in top:
            factors_out.append(
                {
                    "key": item["key"],
                    "label": item["label"],
                    "delta_idr": _fmt(item["delta"]),
                    "detail": item["detail"],
                    "entity_id": item["entity_id"],
                    "drilldown_account_key": item["drilldown_account_key"],
                    "is_other": False,
                }
            )
        factors_out.append(
            {
                "key": "other",
                "label": "Lainnya",
                "delta_idr": _fmt(other_delta),
                "detail": f"Gabungan {len(rest)} faktor lainnya",
                "entity_id": entity_id,
                "drilldown_account_key": metric_drilldown_key,
                "is_other": True,
            }
        )
    else:
        for item in nonzero:
            factors_out.append(
                {
                    "key": item["key"],
                    "label": item["label"],
                    "delta_idr": _fmt(item["delta"]),
                    "detail": item["detail"],
                    "entity_id": item["entity_id"],
                    "drilldown_account_key": item["drilldown_account_key"],
                    "is_other": False,
                }
            )

    net_delta = quantize_money(end_val - start_val)
    sum_deltas = quantize_money(sum((Decimal(f["delta_idr"]) for f in factors_out), ZERO_DECIMAL))
    tie_diff = quantize_money(end_val - (start_val + sum_deltas))
    return {
        "start_label": start_label,
        "end_label": end_label,
        "start_idr": _fmt(start_val),
        "end_idr": _fmt(end_val),
        "net_delta_idr": _fmt(net_delta),
        "tie_out_diff_idr": _fmt(tie_diff),
        "available": True,
        "unavailable_reason": None,
        "factors": factors_out,
    }


def _store_trends_cache(key: tuple[Any, ...], payload: dict[str, Any]) -> None:
    with _TRENDS_CACHE_LOCK:
        _TRENDS_CACHE[key] = copy.deepcopy(payload)
        _TRENDS_CACHE.move_to_end(key)
        while len(_TRENDS_CACHE) > _TRENDS_CACHE_MAX:
            _TRENDS_CACHE.popitem(last=False)


def build_trends_earnings_supplement(
    *,
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    cycle: str = "monthly",
    period_id: str | None = None,
    range_months: int = 6,
    metric: str = "revenue",
    bridge_mode: str = "span",
    include_export_extras: bool = False,
    preloaded_watermark: str | None = None,
    preloaded_changes: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Menghitung suplemen tren kinerja lintas periode (Opsi 3) secara deterministik Decimal."""
    if not IDENTIFIER_RE.fullmatch(company_id) or not IDENTIFIER_RE.fullmatch(entity_id):
        raise ValueError("Identitas perusahaan atau unit tidak sah.")
    if cycle not in LENGTHS:
        raise ValueError("Siklus laporan tidak dikenal.")
    if range_months not in VALID_RANGES:
        raise ValueError("Rentang bulan harus bernilai 3, 6, atau 12.")
    if metric not in VALID_METRICS:
        valid_str = ", ".join(VALID_METRICS)
        raise ValueError(f"Pos tren tidak dikenal. Pilih salah satu dari: {valid_str}.")
    if bridge_mode not in VALID_BRIDGE_MODES:
        raise ValueError("Mode jembatan harus span, mom, atau budget.")

    metric_label, metric_group, metric_section, metric_code, metric_dd_key, higher_better = VALID_METRICS[metric]
    all_profiles = load_entity_profiles(root, company_id)
    is_group = entity_id == company_id
    rules: dict[str, Any] = {}
    if is_group:
        rules = load_group_rules(root)
        if rules.get("company_id") != company_id:
            raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")
        unit_members = [
            m
            for m in rules.get("group_scope_entity_ids", [])
            if m not in all_profiles or get_entity_level(all_profiles[m]) == "unit"
        ]
        if not unit_members:
            raise ValueError("Daftar anggota grup belum dikonfigurasi.")
        entity_name = "Konsolidasi Grup"
        entity_level = "group"
        reporting_scope = "full_5_fat"
        parent_entity_name = None
        child_ids: list[str] = []
        avail_targets = unit_members
        segment_type_label = "Unit Bisnis"
    else:
        if entity_id not in all_profiles:
            raise ValueError("Entitas tidak ditemukan dalam konfigurasi perusahaan.")
        profile = all_profiles[entity_id]
        entity_name = str(profile.get("entity_name") or entity_id)
        entity_level = get_entity_level(profile)
        reporting_scope = get_reporting_scope(profile)
        parent_id = get_parent_entity_id(profile)
        parent_entity_name = (
            str(all_profiles[parent_id]["entity_name"]) if parent_id and parent_id in all_profiles else None
        )
        child_ids = list_child_entities(all_profiles, entity_id)
        unit_members = []
        avail_targets = child_ids if child_ids else [entity_id]
        segment_type_label = "Cabang" if child_ids else "Pos Akun"

    # Periksa cache LRU aman-thread berbasis sidik jari DuckDB dan watermark koreksi PG.
    cache_key: tuple[Any, ...] | None = None
    has_wal = False
    try:
        resolved_root = Path(root).resolve()
        resolved_db = Path(db_path).resolve()
        has_wal = Path(f"{resolved_db}.wal").exists()
        db_stat = resolved_db.stat()
        as_of_date = _resolve_as_of_date(resolved_root, resolved_db)
        watermark = (
            preloaded_watermark
            if preloaded_watermark is not None
            else _corrections_watermark(conn, company_id, period_id)
        )
        cache_key = (
            str(resolved_root),
            os.getenv("VERIFAT_CONFIG_PROFILE", ""),
            str(resolved_db),
            db_stat.st_mtime_ns,
            db_stat.st_size,
            watermark,
            as_of_date.isoformat(),
            company_id,
            entity_id,
            cycle,
            period_id or "__latest__",
            range_months,
            metric,
            bridge_mode,
            include_export_extras,
        )
        if not has_wal:
            with _TRENDS_CACHE_LOCK:
                cached = _TRENDS_CACHE.get(cache_key)
                if cached is not None:
                    _TRENDS_CACHE.move_to_end(cache_key)
                    return copy.deepcopy(cached)
    except OSError:
        cache_key = None

    changes = (
        preloaded_changes
        if preloaded_changes is not None
        else _load_company_approved_corrections(conn, company_id, period_id)
    )
    with adjusted_book(db_path, company_id, changes) as (snap_path, source_sha, _):
        as_of_date = _resolve_as_of_date(root, snap_path)
        with open_readonly_connection(snap_path) as dconn:
            available = _available_actual_periods(dconn, avail_targets)
            end_period, period_ids = _select_period_window(
                available,
                cycle=cycle,
                period_id=period_id,
                range_months=range_months,
            )
            period_labels = [_period_label(cycle, pid) for pid in period_ids]
            step = LENGTHS[cycle]
            yoy_period = _month(end_period, -12)
            prior_period = _month(end_period, -step)
            avail_set = set(available)

            latest_report = calculate(root, snap_path, company_id, entity_id, cycle, end_period)
            if include_export_extras:
                balance_3p = _build_balance_3p(
                    latest_report,
                    reporting_scope=reporting_scope,
                    parent_entity_name=parent_entity_name,
                )
                liquidity_ratios = _liquidity_ratio_cards(latest_report, reporting_scope)
                analyst_tables = list(latest_report.get("analyst_tables", []))
            else:
                balance_3p = {
                    "available": False,
                    "unavailable_reason": None,
                    "labels": [],
                    "period_ids": [],
                    "rows": [],
                }
                liquidity_ratios = []
                analyst_tables = []
            base_checks = list(latest_report.get("checks", []))
            base_passed = sum(1 for c in base_checks if c.get("passed"))

            # Cabang berlingkup Laba Rugi dan Arus Kas mengembalikan status bersih untuk pos Neraca.
            if reporting_scope == "pnl_cash_only" and metric in BALANCE_METRICS:
                induk = parent_entity_name or "Unit Induk"
                unavail_reason = (
                    f"Pos {metric_label} dikonsolidasikan pada {induk} "
                    "(cabang berlingkup Laba Rugi dan Arus Kas)."
                )
                payload_sha = digest(
                    {
                        "source_sha256": source_sha,
                        "company_id": company_id,
                        "entity_id": entity_id,
                        "cycle": cycle,
                        "period_id": end_period,
                        "range_months": range_months,
                        "metric": metric,
                        "bridge_mode": bridge_mode,
                        "metric_available": False,
                    }
                )
                result = {
                    "company_id": company_id,
                    "entity_id": entity_id,
                    "entity_name": entity_name,
                    "entity_level": entity_level,
                    "reporting_scope": reporting_scope,
                    "cycle": cycle,
                    "period_id": end_period,
                    "range_months": range_months,
                    "metric": metric,
                    "metric_label": metric_label,
                    "metric_group": metric_group,
                    "higher_better": higher_better,
                    "metric_available": False,
                    "metric_unavailable_reason": unavail_reason,
                    "bridge_mode": bridge_mode,
                    "source_sha256": payload_sha,
                    "tie_out": {
                        "passed_count": base_passed,
                        "total_count": len(base_checks),
                        "is_balanced": base_passed == len(base_checks),
                        "diff_idr": "0.00",
                    },
                    "period_labels": period_labels,
                    "period_ids": period_ids,
                    "totals_idr": [],
                    "span_change_idr": None,
                    "span_change_pct": None,
                    "segment_type_label": segment_type_label,
                    "segments": [],
                    "totals_row": {
                        "label": _total_row_label(is_group, child_ids, metric_label),
                        "values_idr": [],
                        "overhead_ratio_pct": None,
                        "prior_change_pct": None,
                        "yoy_change_pct": None,
                        "span_change_pct": None,
                    },
                    "bridge": {
                        "start_label": period_labels[0],
                        "end_label": period_labels[-1],
                        "start_idr": None,
                        "end_idr": None,
                        "net_delta_idr": None,
                        "tie_out_diff_idr": "0.00",
                        "available": False,
                        "unavailable_reason": unavail_reason,
                        "factors": [],
                    },
                    "balance_3p": balance_3p,
                    "liquidity_ratios": liquidity_ratios,
                    "analyst_tables": analyst_tables,
                }
                if cache_key is not None and not has_wal:
                    _store_trends_cache(cache_key, result)
                return result

            need_prior = len(period_ids) == 1 and prior_period in avail_set
            need_yoy = yoy_period in avail_set
            target_pids = list(
                dict.fromkeys(
                    [
                        *period_ids,
                        *([prior_period] if need_prior else []),
                        *([yoy_period] if need_yoy else []),
                    ]
                )
            )
            max_pid = max(target_pids)
            budget_total = _extract_metric_value(latest_report, metric_section, metric_code, field="budget")
            end_truth_val_opt = _extract_metric_value(latest_report, metric_section, metric_code)
            end_truth_val = end_truth_val_opt or ZERO_DECIMAL

            segments_dec: list[dict[str, Any]] = []
            budget_segments: list[dict[str, Any]] | None = None
            prior_segments: list[dict[str, Any]] | None = None
            totals_dec: list[Decimal | None] = []
            prior_total: Decimal | None = None
            yoy_total: Decimal | None = None

            if is_group:
                _, member_actual_base, _, grp_totals_map, member_vals_map, member_budgets = (
                    _compute_group_series_fast(
                        dconn=dconn,
                        root=root,
                        snap_path=snap_path,
                        company_id=company_id,
                        rules=rules,
                        all_profiles=all_profiles,
                        unit_members=unit_members,
                        target_pids=target_pids,
                        cycle=cycle,
                        end_period=end_period,
                        as_of_date=as_of_date,
                        metric_code=metric_code,
                    )
                )
                totals_dec = [
                    end_truth_val_opt if pid == end_period else grp_totals_map.get(pid)
                    for pid in period_ids
                ]
                prior_total = totals_dec[-2] if len(totals_dec) >= 2 else (grp_totals_map.get(prior_period) if need_prior else None)
                yoy_total = grp_totals_map.get(yoy_period) if need_yoy else None
                end_win = _window(end_period, step)
                for m in unit_members:
                    m_prof = all_profiles.get(m, {})
                    m_label = str(m_prof.get("entity_name") or m)
                    m_tag = SECTOR_LABELS.get(str(m_prof.get("sector") or ""), "Unit")
                    vals = [member_vals_map[m].get(pid) or ZERO_DECIMAL for pid in period_ids]
                    m_scaled, m_open_id, m_open_ratio, m_is_open = _scaled_history_for_window(
                        member_actual_base[m], end_win, cycle, as_of_date
                    )
                    m_rev = _eval_book_metric(m_scaled, end_win, "GRP-4100", open_month_id=m_open_id if m_is_open else None, open_month_ratio=m_open_ratio if m_is_open else None)
                    m_opex = _eval_book_metric(m_scaled, end_win, "GRP-6100", open_month_id=m_open_id if m_is_open else None, open_month_ratio=m_open_ratio if m_is_open else None)
                    overhead = _pct_ratio(abs(m_opex) if m_opex is not None else None, m_rev, places="0.1")
                    prev_m_val = vals[-2] if len(period_ids) >= 2 else (member_vals_map[m].get(prior_period) if need_prior else None)
                    yoy_m_val = member_vals_map[m].get(yoy_period) if need_yoy else None
                    segments_dec.append(
                        {
                            "key": m,
                            "label": m_label,
                            "tag": m_tag,
                            "entity_id": m,
                            "drilldown_account_key": metric_dd_key,
                            "values": vals,
                            "overhead_ratio_pct": overhead,
                            "prior_val": prev_m_val,
                            "yoy_val": yoy_m_val,
                            "is_elimination": False,
                        }
                    )

                elim_vals: list[Decimal | None] = [
                    None
                    if totals_dec[i] is None
                    else quantize_money(totals_dec[i] - sum((s["values"][i] for s in segments_dec), ZERO_DECIMAL))
                    for i in range(len(period_ids))
                ]
                if any(v is not None and v != ZERO_DECIMAL for v in elim_vals):
                    if len(period_ids) >= 2:
                        elim_prior: Decimal | None = elim_vals[-2]
                    elif need_prior and prior_total is not None:
                        ps = sum((member_vals_map[m].get(prior_period) or ZERO_DECIMAL for m in unit_members), ZERO_DECIMAL)
                        elim_prior = quantize_money(prior_total - ps)
                    else:
                        elim_prior = None
                    segments_dec.append(
                        {
                            "key": "eliminations",
                            "label": "Eliminasi Antarunit",
                            "tag": "Eliminasi",
                            "entity_id": entity_id,
                            "drilldown_account_key": metric_dd_key,
                            "values": elim_vals,
                            "overhead_ratio_pct": None,
                            "prior_val": elim_prior,
                            "yoy_val": None,
                            "is_elimination": True,
                        }
                    )

                if budget_total is not None and all(member_budgets.get(m) is not None for m in unit_members):
                    b_items = [
                        {
                            "key": m,
                            "label": str(all_profiles.get(m, {}).get("entity_name") or m),
                            "value": quantize_money(member_budgets[m] or ZERO_DECIMAL),
                            "entity_id": m,
                            "drilldown_account_key": metric_dd_key,
                        }
                        for m in unit_members
                    ]
                    b_elim = quantize_money(budget_total - sum((b["value"] for b in b_items), ZERO_DECIMAL))
                    if b_elim != ZERO_DECIMAL:
                        b_items.append(
                            {
                                "key": "eliminations",
                                "label": "Eliminasi Antarunit",
                                "value": b_elim,
                                "entity_id": entity_id,
                                "drilldown_account_key": metric_dd_key,
                            }
                        )
                    budget_segments = b_items

                if need_prior:
                    prior_segments = [
                        {"key": seg["key"], "value": seg["prior_val"] if seg["prior_val"] is not None else ZERO_DECIMAL}
                        for seg in segments_dec
                    ]

            elif child_ids:
                parent_hist, _ = read_period_sources(dconn, entity_id, max_pid)
                p_actual_base = dict(parent_hist.get("actual", {}))
                child_hists = {cid: read_period_sources(dconn, cid, max_pid)[0] for cid in child_ids}
                all_full = all(get_reporting_scope(all_profiles.get(c, {})) == "full_5_fat" for c in child_ids)

                def _parent_val_for(pid: str) -> Decimal | None:
                    if pid == end_period:
                        return end_truth_val
                    win = _window(pid, step)
                    p_book, open_m_id, open_ratio, is_open = _scaled_history_for_window(p_actual_base, win, cycle, as_of_date)
                    p_book = dict(p_book)
                    if all(all(p in child_hists[c].get("actual", {}) for p in win) for c in child_ids):
                        for p in win:
                            c_months = []
                            for c in child_ids:
                                cm = child_hists[c]["actual"][p]
                                if is_open and open_m_id == p and open_ratio is not None:
                                    cm = _scale_open_month_map(cm, open_ratio)
                                c_months.append(cm)
                            p_book[p] = _sub_consolidate_month(p_book.get(p, {}), c_months, all_children_full_5_fat=all_full)
                    return _eval_book_metric(p_book, win, metric_code)

                totals_dec = [_parent_val_for(pid) or ZERO_DECIMAL for pid in period_ids]
                prior_total = totals_dec[-2] if len(totals_dec) >= 2 else (_parent_val_for(prior_period) if need_prior else None)
                yoy_total = _parent_val_for(yoy_period) if need_yoy else None

                def _child_val_for(cid: str, pid: str) -> Decimal | None:
                    if metric in BALANCE_METRICS and get_reporting_scope(all_profiles.get(cid, {})) == "pnl_cash_only":
                        return None
                    win = _window(pid, step)
                    c_act = child_hists[cid].get("actual", {})
                    if not all(p in c_act for p in win):
                        return None
                    c_scaled, _, _, _ = _scaled_history_for_window(c_act, win, cycle, as_of_date)
                    return _eval_book_metric(c_scaled, win, metric_code)

                end_win = _window(end_period, step)
                for cid in child_ids:
                    c_prof = all_profiles.get(cid, {})
                    c_label = str(c_prof.get("entity_name") or cid)
                    c_tag = "P&L & Kas" if get_reporting_scope(c_prof) == "pnl_cash_only" else "Cabang"
                    vals = [_child_val_for(cid, pid) or ZERO_DECIMAL for pid in period_ids]
                    c_scaled, _, _, _ = _scaled_history_for_window(child_hists[cid].get("actual", {}), end_win, cycle, as_of_date)
                    c_rev = _eval_book_metric(c_scaled, end_win, "GRP-4100")
                    c_opex = _eval_book_metric(c_scaled, end_win, "GRP-6100")
                    overhead = _pct_ratio(abs(c_opex) if c_opex is not None else None, c_rev, places="0.1")
                    prev_c_val = vals[-2] if len(period_ids) >= 2 else (_child_val_for(cid, prior_period) if need_prior else None)
                    yoy_c_val = _child_val_for(cid, yoy_period) if need_yoy else None
                    segments_dec.append(
                        {
                            "key": cid,
                            "label": c_label,
                            "tag": c_tag,
                            "entity_id": cid,
                            "drilldown_account_key": metric_dd_key,
                            "values": vals,
                            "overhead_ratio_pct": overhead,
                            "prior_val": prev_c_val,
                            "yoy_val": yoy_c_val,
                            "is_elimination": False,
                        }
                    )

                adj_vals = [
                    quantize_money(totals_dec[i] - sum((s["values"][i] for s in segments_dec), ZERO_DECIMAL))
                    for i in range(len(period_ids))
                ]
                if any(v != ZERO_DECIMAL for v in adj_vals):
                    if len(period_ids) >= 2:
                        adj_prior: Decimal | None = adj_vals[-2]
                    elif need_prior and prior_total is not None:
                        ps = sum((_child_val_for(c, prior_period) or ZERO_DECIMAL for c in child_ids), ZERO_DECIMAL)
                        adj_prior = quantize_money(prior_total - ps)
                    else:
                        adj_prior = None
                    segments_dec.append(
                        {
                            "key": "parent_adjustment",
                            "label": "Penyesuaian Induk Unit",
                            "tag": "Konsolidasi" if metric in BALANCE_METRICS else "Penyesuaian",
                            "entity_id": entity_id,
                            "drilldown_account_key": metric_dd_key,
                            "values": adj_vals,
                            "overhead_ratio_pct": None,
                            "prior_val": adj_prior,
                            "yoy_val": None,
                            "is_elimination": True,
                        }
                    )

                if budget_total is not None:
                    end_prog, end_open_id, end_open_ratio = _compute_period_progress(cycle, end_win, as_of_date)
                    end_is_open = bool(end_prog["is_open"])
                    b_items = []
                    all_ok = True
                    for cid in child_ids:
                        if metric in BALANCE_METRICS and get_reporting_scope(all_profiles.get(cid, {})) == "pnl_cash_only":
                            mb: Decimal | None = ZERO_DECIMAL
                        else:
                            cb_map = child_hists[cid].get("budget", {})
                            mb = (
                                _eval_book_metric(
                                    cb_map,
                                    end_win,
                                    metric_code,
                                    is_budget=end_is_open,
                                    open_month_id=end_open_id if end_is_open else None,
                                    open_month_ratio=end_open_ratio if end_is_open else None,
                                )
                                if all(p in cb_map for p in end_win)
                                else None
                            )
                        if mb is None:
                            all_ok = False
                            break
                        b_items.append(
                            {
                                "key": cid,
                                "label": str(all_profiles.get(cid, {}).get("entity_name") or cid),
                                "value": quantize_money(mb),
                                "entity_id": cid,
                                "drilldown_account_key": metric_dd_key,
                            }
                        )
                    if all_ok:
                        b_adj = quantize_money(budget_total - sum((b["value"] for b in b_items), ZERO_DECIMAL))
                        if b_adj != ZERO_DECIMAL:
                            b_items.append(
                                {
                                    "key": "parent_adjustment",
                                    "label": "Penyesuaian Induk Unit",
                                    "value": b_adj,
                                    "entity_id": entity_id,
                                    "drilldown_account_key": metric_dd_key,
                                }
                            )
                        budget_segments = b_items

                if need_prior:
                    prior_segments = [
                        {"key": seg["key"], "value": seg["prior_val"] if seg["prior_val"] is not None else ZERO_DECIMAL}
                        for seg in segments_dec
                    ]

            else:
                unit_hist, _ = read_period_sources(dconn, entity_id, max_pid)
                raw_hist = _load_raw_ledger_map(dconn, entity_id, max_pid)
                actual_base = unit_hist.get("actual", {})
                budget_base = unit_hist.get("budget", {})
                raw_actual = raw_hist.get("actual", {})
                raw_budget = raw_hist.get("budget", {})

                def _unit_val_for(pid: str) -> Decimal | None:
                    if pid == end_period:
                        return end_truth_val
                    win = _window(pid, step)
                    if not all(p in actual_base for p in win):
                        return None
                    scaled, _, _, _ = _scaled_history_for_window(actual_base, win, cycle, as_of_date)
                    return _eval_book_metric(scaled, win, metric_code)

                totals_dec = [_unit_val_for(pid) or ZERO_DECIMAL for pid in period_ids]
                prior_total = totals_dec[-2] if len(totals_dec) >= 2 else (_unit_val_for(prior_period) if need_prior else None)
                yoy_total = _unit_val_for(yoy_period) if need_yoy else None

                by_key: dict[str, dict[str, Any]] = {}
                for i, pid in enumerate(period_ids):
                    win = _window(pid, step)
                    scaled, open_m_id, open_ratio, is_open = _scaled_history_for_window(actual_base, win, cycle, as_of_date)
                    comps = _unit_components_from_history(
                        scaled,
                        raw_actual,
                        win,
                        metric=metric,
                        entity_id=entity_id,
                        metric_code=metric_code,
                        metric_dd_key=metric_dd_key,
                        open_month_id=open_m_id if is_open else None,
                        open_month_ratio=open_ratio if is_open else None,
                        target_override=totals_dec[i],
                    )
                    for c in comps:
                        slot = by_key.setdefault(
                            c["key"],
                            {
                                "key": c["key"],
                                "label": c["label"],
                                "tag": c["tag"],
                                "entity_id": c["entity_id"],
                                "drilldown_account_key": c["drilldown_account_key"],
                                "values": [ZERO_DECIMAL] * len(period_ids),
                                "overhead_ratio_pct": None,
                                "prior_val": None,
                                "yoy_val": None,
                                "is_elimination": False,
                            },
                        )
                        slot["values"][i] = quantize_money(c["value"] or ZERO_DECIMAL)
                segments_dec = list(by_key.values())

                if len(period_ids) >= 2:
                    for seg in segments_dec:
                        seg["prior_val"] = seg["values"][-2]
                elif need_prior:
                    p_win = _window(prior_period, step)
                    p_scaled, p_open_id, p_open_ratio, p_is_open = _scaled_history_for_window(actual_base, p_win, cycle, as_of_date)
                    p_comps = {
                        c["key"]: quantize_money(c["value"] or ZERO_DECIMAL)
                        for c in _unit_components_from_history(
                            p_scaled,
                            raw_actual,
                            p_win,
                            metric=metric,
                            entity_id=entity_id,
                            metric_code=metric_code,
                            metric_dd_key=metric_dd_key,
                            open_month_id=p_open_id if p_is_open else None,
                            open_month_ratio=p_open_ratio if p_is_open else None,
                            target_override=prior_total,
                        )
                    }
                    for seg in segments_dec:
                        seg["prior_val"] = p_comps.get(seg["key"])
                    prior_segments = [{"key": k, "value": v} for k, v in p_comps.items()]

                if need_yoy:
                    y_win = _window(yoy_period, step)
                    y_scaled, y_open_id, y_open_ratio, y_is_open = _scaled_history_for_window(actual_base, y_win, cycle, as_of_date)
                    y_comps = {
                        c["key"]: quantize_money(c["value"] or ZERO_DECIMAL)
                        for c in _unit_components_from_history(
                            y_scaled,
                            raw_actual,
                            y_win,
                            metric=metric,
                            entity_id=entity_id,
                            metric_code=metric_code,
                            metric_dd_key=metric_dd_key,
                            open_month_id=y_open_id if y_is_open else None,
                            open_month_ratio=y_open_ratio if y_is_open else None,
                            target_override=yoy_total,
                        )
                    }
                    for seg in segments_dec:
                        seg["yoy_val"] = y_comps.get(seg["key"])

                if budget_total is not None:
                    end_win = _window(end_period, step)
                    end_prog, end_open_id, end_open_ratio = _compute_period_progress(cycle, end_win, as_of_date)
                    end_is_open = bool(end_prog["is_open"])
                    b_comps = _unit_components_from_history(
                        budget_base,
                        raw_budget,
                        end_win,
                        metric=metric,
                        entity_id=entity_id,
                        metric_code=metric_code,
                        metric_dd_key=metric_dd_key,
                        is_budget=end_is_open,
                        open_month_id=end_open_id if end_is_open else None,
                        open_month_ratio=end_open_ratio if end_is_open else None,
                        target_override=budget_total,
                    )
                    if b_comps and all(c["value"] is not None for c in b_comps):
                        budget_segments = [
                            {
                                "key": c["key"],
                                "label": c["label"],
                                "value": quantize_money(c["value"]),
                                "entity_id": c["entity_id"],
                                "drilldown_account_key": c["drilldown_account_key"],
                            }
                            for c in b_comps
                        ]

    # Serialize segmen dan hitung tie-out Rp 0.
    total_latest = totals_dec[-1]
    seg_max_diff = ZERO_DECIMAL
    for i, expected in enumerate(totals_dec):
        if expected is None:
            continue
        seg_sum = quantize_money(
            sum((s["values"][i] for s in segments_dec if s["values"][i] is not None), ZERO_DECIMAL)
        )
        diff = abs(quantize_money(expected - seg_sum))
        seg_max_diff = max(seg_max_diff, diff)

    segments_out: list[dict[str, Any]] = []
    for s in segments_dec:
        latest_val = s["values"][-1]
        share_pct = (
            None
            if s["is_elimination"] or total_latest is None or total_latest <= ZERO_DECIMAL
            else _pct_ratio(latest_val, total_latest, places="0.1")
        )
        prior_val = s["prior_val"] if len(period_ids) >= 2 or need_prior else None
        span_pct = _pct_change(latest_val, s["values"][0]) if len(period_ids) >= 2 else None
        segments_out.append(
            {
                "key": s["key"],
                "label": s["label"],
                "tag": s["tag"],
                "entity_id": s["entity_id"],
                "drilldown_account_key": s["drilldown_account_key"],
                "values_idr": [_fmt(v) for v in s["values"]],
                "share_latest_pct": share_pct,
                "overhead_ratio_pct": s["overhead_ratio_pct"],
                "prior_change_pct": _pct_change(latest_val, prior_val),
                "yoy_change_pct": _pct_change(latest_val, s["yoy_val"]),
                "span_change_pct": span_pct,
                "is_elimination": bool(s["is_elimination"]),
            }
        )

    tot_rev_latest = _extract_metric_value(latest_report, "Laba_Rugi", "GRP-4100")
    tot_opex_latest = _extract_metric_value(latest_report, "Laba_Rugi", "GRP-6100")
    tot_overhead = _pct_ratio(abs(tot_opex_latest) if tot_opex_latest is not None else None, tot_rev_latest, places="0.1")
    span_change_idr = (
        _fmt(quantize_money(totals_dec[-1] - totals_dec[0]))
        if len(totals_dec) >= 2 and totals_dec[-1] is not None and totals_dec[0] is not None
        else None
    )
    span_change_pct = _pct_change(totals_dec[-1], totals_dec[0]) if len(totals_dec) >= 2 else None

    bridge = _build_bridge(
        bridge_mode=bridge_mode,
        period_labels=period_labels,
        totals_dec=totals_dec,
        segments_dec=segments_dec,
        entity_id=entity_id,
        metric_drilldown_key=metric_dd_key,
        budget_total=budget_total,
        budget_segments=budget_segments,
        prior_label=_period_label(cycle, prior_period) if need_prior else None,
        prior_total=prior_total,
        prior_segments=prior_segments,
    )

    bridge_diff = abs(Decimal(bridge["tie_out_diff_idr"])) if bridge["available"] else ZERO_DECIMAL
    max_diff = max(seg_max_diff, bridge_diff)
    extra_total = 2 if bridge["available"] else 1
    extra_passed = (1 if seg_max_diff == ZERO_DECIMAL else 0) + (
        (1 if bridge_diff == ZERO_DECIMAL else 0) if bridge["available"] else 0
    )
    tie_out = {
        "passed_count": base_passed + extra_passed,
        "total_count": len(base_checks) + extra_total,
        "is_balanced": base_passed == len(base_checks) and seg_max_diff == ZERO_DECIMAL and bridge_diff == ZERO_DECIMAL,
        "diff_idr": _fmt(max_diff),
    }

    totals_idr = [_fmt(v) for v in totals_dec]
    payload_sha = digest(
        {
            "source_sha256": source_sha,
            "company_id": company_id,
            "entity_id": entity_id,
            "cycle": cycle,
            "period_id": end_period,
            "range_months": range_months,
            "metric": metric,
            "bridge_mode": bridge_mode,
            "period_ids": period_ids,
            "totals_idr": totals_idr,
            "segments": segments_out,
            "bridge": bridge,
        }
    )

    result = {
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": entity_name,
        "entity_level": entity_level,
        "reporting_scope": reporting_scope,
        "cycle": cycle,
        "period_id": end_period,
        "range_months": range_months,
        "metric": metric,
        "metric_label": metric_label,
        "metric_group": metric_group,
        "higher_better": higher_better,
        "metric_available": True,
        "metric_unavailable_reason": None,
        "bridge_mode": bridge_mode,
        "source_sha256": payload_sha,
        "tie_out": tie_out,
        "period_labels": period_labels,
        "period_ids": period_ids,
        "totals_idr": totals_idr,
        "span_change_idr": span_change_idr,
        "span_change_pct": span_change_pct,
        "segment_type_label": segment_type_label,
        "segments": segments_out,
        "totals_row": {
            "label": _total_row_label(is_group, child_ids, metric_label),
            "values_idr": totals_idr,
            "overhead_ratio_pct": tot_overhead,
            "prior_change_pct": _pct_change(totals_dec[-1], prior_total),
            "yoy_change_pct": _pct_change(totals_dec[-1], yoy_total),
            "span_change_pct": span_change_pct,
        },
        "bridge": bridge,
        "balance_3p": balance_3p,
        "liquidity_ratios": liquidity_ratios,
        "analyst_tables": analyst_tables,
    }
    if cache_key is not None and not has_wal:
        _store_trends_cache(cache_key, result)
    return result
