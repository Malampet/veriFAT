"""Layanan Ruang 1: pemantauan kas harian, batas aman kas 14 hari, runway, dan tagihan belum dibayar."""

from __future__ import annotations

import csv
import json
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from threading import Lock
from typing import Any

import duckdb

from engine import (
    ZERO_DECIMAL,
    format_money,
    get_entity_level,
    get_parent_entity_id,
    list_child_entities,
    quantize_money,
)
from engine.pii_guard import find_pii_violations
from web.backend.services.common import load_entity_profiles, load_group_rules
from web.backend.services.duckdb_sync_worker import duckdb_read_guard

_CSV_FLOWS_CACHE: dict[tuple[str, int], dict[str, dict[str, dict[str, Decimal]]]] = {}
_JSON_FILE_CACHE: dict[tuple[str, int], dict[str, Any]] = {}
_CACHE_LOCK = Lock()
_MONTH_SHORT_ID: dict[str, str] = {
    "01": "Jan",
    "02": "Feb",
    "03": "Mar",
    "04": "Apr",
    "05": "Mei",
    "06": "Jun",
    "07": "Jul",
    "08": "Agu",
    "09": "Sep",
    "10": "Okt",
    "11": "Nov",
    "12": "Des",
}


def _read_cached_json(path: Path) -> dict[str, Any]:
    resolved = path.resolve()
    key = (str(resolved), resolved.stat().st_mtime_ns)
    with _CACHE_LOCK:
        cached = _JSON_FILE_CACHE.get(key)
    if cached is not None:
        return cached
    data = json.loads(resolved.read_text(encoding="utf-8-sig"))
    with _CACHE_LOCK:
        _JSON_FILE_CACHE[key] = data
    return data


def _read_cached_daily_flows(csv_path: Path) -> dict[str, dict[str, dict[str, Decimal]]]:
    resolved = csv_path.resolve()
    key = (str(resolved), resolved.stat().st_mtime_ns)
    with _CACHE_LOCK:
        cached = _CSV_FLOWS_CACHE.get(key)
    if cached is not None:
        return cached
    parsed: dict[str, dict[str, dict[str, Decimal]]] = {}
    with resolved.open(encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            direction = row["direction"]
            if direction not in ("in", "out"):
                continue
            uid = row["entity_id"]
            day_map = parsed.setdefault(uid, {})
            bucket = day_map.setdefault(row["date"], {"in": ZERO_DECIMAL, "out": ZERO_DECIMAL})
            bucket[direction] += _money(row["amount"])
    with _CACHE_LOCK:
        _CSV_FLOWS_CACHE[key] = parsed
    return parsed


def _money(value: Any) -> Decimal:
    return quantize_money(value)


def _cash_band(runway_days: Decimal, min_days: int) -> str:
    if runway_days < Decimal(min_days):
        return "red"
    if runway_days < Decimal(min_days * 2):
        return "amber"
    return "green"


def _resolve_companion_paths(root: Path, db_path: Path) -> tuple[Path | None, Path | None]:
    analytics_dir = db_path.parent
    csv_candidates = (
        analytics_dir / "daily_transactions_2026_full.csv",
        root / "state" / "analytics" / "daily_transactions_2026_full.csv",
        root / "verifat-bot" / "examples" / "daily_transactions.csv",
    )
    snap_candidates = (
        analytics_dir / "duckdb_snapshot_2026_full.json",
        root / "state" / "analytics" / "duckdb_snapshot_2026_full.json",
        root / "verifat-bot" / "examples" / "duckdb_snapshot.json",
    )
    csv_path = next((p for p in csv_candidates if p.is_file()), None)
    snap_path = next((p for p in snap_candidates if p.is_file()), None)
    return csv_path, snap_path


def _resolve_members(
    root: Path, company_id: str, entity_id: str
) -> tuple[list[str], str, bool, dict[str, dict[str, Any]], dict[str, Any]]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id == company_id:
        rules = load_group_rules(root)
        raw_members = list(rules.get("group_scope_entity_ids", []))
        members = [
            m
            for m in raw_members
            if m not in profiles or get_entity_level(profiles[m]) == "unit"
        ]
        if rules.get("company_id") != company_id or not members:
            raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")
        meta = {
            "entity_level": "group",
            "parent_entity_id": None,
            "has_children": True,
            "children": members,
        }
        return members, "Konsolidasi Grup", True, profiles, meta
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")
    prof = profiles[entity_id]
    children = list_child_entities(profiles, entity_id)
    meta = {
        "entity_level": get_entity_level(prof),
        "parent_entity_id": get_parent_entity_id(prof),
        "has_children": bool(children),
        "children": children,
    }
    return [entity_id], prof["entity_name"], False, profiles, meta


def _load_daily_series_by_unit(
    csv_path: Path | None,
    opening_by_unit: dict[str, Decimal],
    members: list[str],
) -> dict[str, list[dict[str, Any]]]:
    if csv_path is None:
        return {m: [] for m in members}

    all_flows = _read_cached_daily_flows(csv_path)
    series: dict[str, list[dict[str, Any]]] = {}
    for uid in members:
        unit_flows = all_flows.get(uid, {})
        bal = opening_by_unit.get(uid, ZERO_DECIMAL)
        unit_days: list[dict[str, Any]] = []
        for day in sorted(unit_flows):
            ci = _money(unit_flows[day]["in"])
            co = _money(unit_flows[day]["out"])
            net = _money(ci - co)
            closing = _money(bal + net)
            unit_days.append(
                {
                    "date": day,
                    "opening_balance": bal,
                    "cash_in": ci,
                    "cash_out": co,
                    "net_cash": net,
                    "closing_balance": closing,
                }
            )
            bal = closing
        series[uid] = unit_days
    return series


def get_monitoring_overview(
    *,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict[str, Any]:
    if start_date and end_date and start_date > end_date:
        raise ValueError("Tanggal awal tidak boleh lebih besar dari tanggal akhir.")

    members, entity_name, is_group, profiles, hierarchy_meta = _resolve_members(root, company_id, entity_id)
    csv_path, _ = _resolve_companion_paths(root, db_path)

    weekly_by_unit: dict[str, list[dict[str, Any]]] = {}
    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as conn:
        if not is_group and hierarchy_meta["children"]:
            child_ids = hierarchy_meta["children"]
            child_counts = conn.execute(
                """
                SELECT COUNT(DISTINCT entity_id)
                FROM fact_cash_weekly
                WHERE entity_id = ANY(?) AND data_status = 'actual'
                """,
                [child_ids],
            ).fetchone()
            if child_counts and int(child_counts[0]) == len(child_ids):
                members = list(child_ids)
        weekly_by_unit = {m: [] for m in members}
        for uid in members:
            rows = conn.execute(
                """
                SELECT week_start_date, period_id, opening_balance, cash_in, cash_out,
                       net_cash, closing_balance, peak_daily_burn, runway_days
                FROM fact_cash_weekly
                WHERE entity_id = ? AND data_status = 'actual'
                ORDER BY week_start_date ASC
                """,
                [uid],
            ).fetchall()
            for r in rows:
                ws = r[0]
                weekly_by_unit[uid].append(
                    {
                        "week_start_date": ws.isoformat(),
                        "week_end_date": (ws + timedelta(days=6)).isoformat(),
                        "period_id": r[1],
                        "opening_balance": _money(r[2]),
                        "cash_in": _money(r[3]),
                        "cash_out": _money(r[4]),
                        "net_cash": _money(r[5]),
                        "closing_balance": _money(r[6]),
                        "peak_daily_burn": _money(r[7]),
                        "runway_days": _money(r[8]),
                    }
                )

    opening_by_unit = {
        uid: weekly_by_unit[uid][0]["opening_balance"] if weekly_by_unit[uid] else ZERO_DECIMAL
        for uid in members
    }
    daily_by_unit = _load_daily_series_by_unit(csv_path, opening_by_unit, members)

    # Sesuaikan week_end_date agar pekan parsial (seperti 2026-01-01..04 atau tengah pekan terbaru) tidak tumpang tindih.
    for uid in members:
        u_weeks = weekly_by_unit[uid]
        last_daily = daily_by_unit[uid][-1]["date"] if daily_by_unit[uid] else None
        for idx, wk in enumerate(u_weeks):
            ws = date.fromisoformat(wk["week_start_date"])
            natural_end = ws + timedelta(days=6)
            if idx + 1 < len(u_weeks):
                next_ws = date.fromisoformat(u_weeks[idx + 1]["week_start_date"])
                wk["week_end_date"] = min(natural_end, next_ws - timedelta(days=1)).isoformat()
            elif last_daily is not None and wk["week_start_date"] <= last_daily < natural_end.isoformat():
                wk["week_end_date"] = last_daily

    all_week_starts = sorted({w["week_start_date"] for uid in members for w in weekly_by_unit[uid]})
    all_days = sorted({d["date"] for uid in members for d in daily_by_unit[uid]})
    default_start = all_days[0] if all_days else (all_week_starts[0] if all_week_starts else "2026-01-01")
    default_end = all_days[-1] if all_days else (all_week_starts[-1] if all_week_starts else "2026-12-17")
    eff_start = start_date.isoformat() if start_date else default_start
    eff_end = end_date.isoformat() if end_date else default_end

    # Ringkasan per unit berdasarkan saldo harian terakhir dalam filter (fallback pekan terakhir).
    unit_cards: list[dict[str, Any]] = []
    total_liquid = ZERO_DECIMAL
    total_floor = ZERO_DECIMAL
    total_peak = ZERO_DECIMAL
    min_runway_threshold = min(
        int(profiles[uid]["healthy_margin_benchmarks"]["min_cash_runway_days"]) for uid in members
    )

    for uid in members:
        unit_weeks = [
            w for w in weekly_by_unit[uid] if w["week_end_date"] >= eff_start and w["week_start_date"] <= eff_end
        ] or weekly_by_unit[uid]
        unit_days = [d for d in daily_by_unit[uid] if eff_start <= d["date"] <= eff_end]
        latest = unit_weeks[-1] if unit_weeks else None
        if unit_days:
            liquid = unit_days[-1]["closing_balance"]
        else:
            liquid = latest["closing_balance"] if latest else ZERO_DECIMAL
        peak = max((w["peak_daily_burn"] for w in unit_weeks), default=ZERO_DECIMAL)
        floor = _money(peak * Decimal(14))
        runway = (
            (liquid / peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if peak > ZERO_DECIMAL
            else ZERO_DECIMAL
        )
        threshold = int(profiles[uid]["healthy_margin_benchmarks"]["min_cash_runway_days"])
        unit_cards.append(
            {
                "entity_id": uid,
                "entity_name": profiles[uid]["entity_name"],
                "liquid_cash_idr": format_money(liquid),
                "cash_floor_14d_idr": format_money(floor),
                "runway_days": format_money(runway),
                "cash_band": _cash_band(runway, threshold),
            }
        )
        total_liquid += liquid
        total_floor += floor
        total_peak += peak

    # Agregasi deret mingguan sesuai filter tanggal.
    weekly_agg: dict[str, dict[str, Any]] = {}
    for uid in members:
        for w in weekly_by_unit[uid]:
            if w["week_end_date"] < eff_start or w["week_start_date"] > eff_end:
                continue
            bucket = weekly_agg.setdefault(
                w["week_start_date"],
                {
                    "week_start_date": w["week_start_date"],
                    "week_end_date": w["week_end_date"],
                    "period_id": w["period_id"],
                    "opening_balance": ZERO_DECIMAL,
                    "cash_in": ZERO_DECIMAL,
                    "cash_out": ZERO_DECIMAL,
                    "net_cash": ZERO_DECIMAL,
                    "closing_balance": ZERO_DECIMAL,
                    "peak_daily_burn": ZERO_DECIMAL,
                },
            )
            bucket["opening_balance"] += w["opening_balance"]
            bucket["cash_in"] += w["cash_in"]
            bucket["cash_out"] += w["cash_out"]
            bucket["net_cash"] += w["net_cash"]
            bucket["closing_balance"] += w["closing_balance"]
            bucket["peak_daily_burn"] += w["peak_daily_burn"]

    weekly_series = []
    for ws in sorted(weekly_agg):
        item = weekly_agg[ws]
        peak = item["peak_daily_burn"]
        runway = (
            (item["closing_balance"] / peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if peak > ZERO_DECIMAL
            else ZERO_DECIMAL
        )
        weekly_series.append(
            {
                "week_start_date": item["week_start_date"],
                "week_end_date": item["week_end_date"],
                "period_id": item["period_id"],
                "opening_balance": format_money(item["opening_balance"]),
                "cash_in": format_money(item["cash_in"]),
                "cash_out": format_money(item["cash_out"]),
                "net_cash": format_money(item["net_cash"]),
                "closing_balance": format_money(item["closing_balance"]),
                "peak_daily_burn": format_money(peak),
                "runway_days": format_money(runway),
            }
        )

    # Agregasi deret harian sesuai filter tanggal.
    daily_agg: dict[str, dict[str, Decimal]] = {}
    for uid in members:
        for d in daily_by_unit[uid]:
            if d["date"] < eff_start or d["date"] > eff_end:
                continue
            bucket = daily_agg.setdefault(
                d["date"],
                {
                    "opening_balance": ZERO_DECIMAL,
                    "cash_in": ZERO_DECIMAL,
                    "cash_out": ZERO_DECIMAL,
                    "net_cash": ZERO_DECIMAL,
                    "closing_balance": ZERO_DECIMAL,
                },
            )
            bucket["opening_balance"] += d["opening_balance"]
            bucket["cash_in"] += d["cash_in"]
            bucket["cash_out"] += d["cash_out"]
            bucket["net_cash"] += d["net_cash"]
            bucket["closing_balance"] += d["closing_balance"]

    daily_series = [
        {
            "date": day,
            "opening_balance": format_money(vals["opening_balance"]),
            "cash_in": format_money(vals["cash_in"]),
            "cash_out": format_money(vals["cash_out"]),
            "net_cash": format_money(vals["net_cash"]),
            "closing_balance": format_money(vals["closing_balance"]),
        }
        for day, vals in sorted(daily_agg.items())
    ]

    monthly_buckets: dict[str, dict[str, Any]] = {}
    if daily_agg:
        for day, vals in sorted(daily_agg.items()):
            pid = day[:7]
            bucket = monthly_buckets.get(pid)
            if bucket is None:
                monthly_buckets[pid] = {
                    "period_id": pid,
                    "opening_balance": vals["opening_balance"],
                    "cash_in": vals["cash_in"],
                    "cash_out": vals["cash_out"],
                    "closing_balance": vals["closing_balance"],
                }
            else:
                bucket["cash_in"] += vals["cash_in"]
                bucket["cash_out"] += vals["cash_out"]
                bucket["closing_balance"] = vals["closing_balance"]
    else:
        for w in weekly_series:
            pid = str(w["period_id"])
            w_open = _money(w["opening_balance"])
            w_in = _money(w["cash_in"])
            w_out = _money(w["cash_out"])
            w_close = _money(w["closing_balance"])
            bucket = monthly_buckets.get(pid)
            if bucket is None:
                monthly_buckets[pid] = {
                    "period_id": pid,
                    "opening_balance": w_open,
                    "cash_in": w_in,
                    "cash_out": w_out,
                    "closing_balance": w_close,
                }
            else:
                bucket["cash_in"] += w_in
                bucket["cash_out"] += w_out
                bucket["closing_balance"] = w_close

    monthly_series = []
    for pid in sorted(monthly_buckets):
        item = monthly_buckets[pid]
        yyyy, mm = pid.split("-", 1) if "-" in pid else (pid, "01")
        month_label = f"{_MONTH_SHORT_ID.get(mm, mm)} {yyyy}"
        cash_in_m = _money(item["cash_in"])
        cash_out_m = _money(item["cash_out"])
        net_m = _money(cash_in_m - cash_out_m)
        close_m = _money(item["closing_balance"])
        month_peaks = [_money(w["peak_daily_burn"]) for w in weekly_series if str(w["period_id"]) == pid]
        peak_m = max(month_peaks, default=total_peak)
        runway_m = (
            (close_m / peak_m).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if peak_m > ZERO_DECIMAL
            else ZERO_DECIMAL
        )
        monthly_series.append(
            {
                "period_id": pid,
                "month_label": month_label,
                "opening_balance": format_money(item["opening_balance"]),
                "cash_in": format_money(cash_in_m),
                "cash_out": format_money(cash_out_m),
                "net_cash": format_money(net_m),
                "closing_balance": format_money(close_m),
                "peak_daily_burn": format_money(peak_m),
                "runway_days": format_money(runway_m),
            }
        )

    if daily_series:
        period_in = sum((_money(d["cash_in"]) for d in daily_series), ZERO_DECIMAL)
        period_out = sum((_money(d["cash_out"]) for d in daily_series), ZERO_DECIMAL)
    else:
        period_in = sum((_money(w["cash_in"]) for w in weekly_series), ZERO_DECIMAL)
        period_out = sum((_money(w["cash_out"]) for w in weekly_series), ZERO_DECIMAL)
    period_net = _money(period_in - period_out)

    agg_runway = (
        (total_liquid / total_peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if total_peak > ZERO_DECIMAL
        else ZERO_DECIMAL
    )
    as_of_date = daily_series[-1]["date"] if daily_series else (weekly_series[-1]["week_end_date"] if weekly_series else eff_end)

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": entity_name,
        "is_group": is_group,
        "entity_level": hierarchy_meta["entity_level"],
        "parent_entity_id": hierarchy_meta["parent_entity_id"],
        "has_children": hierarchy_meta["has_children"],
        "as_of": as_of_date,
        "start_date": eff_start,
        "end_date": eff_end,
        "summary": {
            "liquid_cash_idr": format_money(total_liquid),
            "cash_floor_14d_idr": format_money(total_floor),
            "buffer_above_floor_idr": format_money(total_liquid - total_floor),
            "peak_daily_burn_idr": format_money(total_peak),
            "runway_days": format_money(agg_runway),
            "cash_band": _cash_band(agg_runway, min_runway_threshold),
            "period_cash_in_idr": format_money(period_in),
            "period_cash_out_idr": format_money(period_out),
            "period_net_cash_idr": format_money(period_net),
        },
        "units": unit_cards,
        "monthly_series": monthly_series,
        "weekly_series": weekly_series,
        "daily_series": daily_series,
    }


def get_monitoring_payables(
    *,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    status_filter: str = "all",
    search_query: str = "",
    pg_conn: Any | None = None,
) -> dict[str, Any]:
    if status_filter not in ("all", "open", "overdue", "due_7d", "paid"):
        raise ValueError("Filter status tagihan tidak valid.")

    members, entity_name, is_group, _, hierarchy_meta = _resolve_members(root, company_id, entity_id)
    invoice_members = (
        list(dict.fromkeys([*members, *hierarchy_meta["children"]]))
        if not is_group and hierarchy_meta["children"]
        else members
    )
    csv_path, snap_path = _resolve_companion_paths(root, db_path)

    as_of_str = "2026-12-17"
    raw_invoices: list[dict[str, Any]] = []
    if snap_path is not None:
        snap = _read_cached_json(snap_path)
        raw_invoices = [
            r for r in snap.get("credit_purchases", []) if r.get("entity_id") in invoice_members
        ]
        if snap.get("as_of"):
            as_of_str = str(snap["as_of"])
        else:
            bot_snap_path = root / "verifat-bot" / "examples" / "duckdb_snapshot.json"
            if bot_snap_path.is_file():
                as_of_str = str(_read_cached_json(bot_snap_path).get("as_of", as_of_str))
    if csv_path is not None:
        flows_all = _read_cached_daily_flows(csv_path)
        latest_days = [max(flows_all[u]) for u in invoice_members if flows_all.get(u)]
        if latest_days:
            as_of_str = max(latest_days)
    if pg_conn is not None:
        from web.backend.services.bot_bridge import list_approved_draft_invoices

        existing_ids = {(r.get("entity_id"), r.get("invoice_id")) for r in raw_invoices}
        for approved in list_approved_draft_invoices(pg_conn, company_id, invoice_members):
            if (approved["entity_id"], approved["invoice_id"]) not in existing_ids:
                raw_invoices.append(approved)
    as_of_date = date.fromisoformat(as_of_str)

    enriched: list[dict[str, Any]] = []
    total_open = overdue_amt = due_7d_amt = paid_amt = ZERO_DECIMAL
    total_open_cnt = overdue_cnt = due_7d_cnt = paid_cnt = 0

    for rec in raw_invoices:
        amount = _money(rec["amount"])
        due = date.fromisoformat(rec["due_date"])
        status = rec["status"]
        days_overdue = max(0, (as_of_date - due).days) if status == "open" else 0
        if status == "paid":
            bucket = "paid"
            paid_amt += amount
            paid_cnt += 1
        elif due < as_of_date:
            bucket = "overdue"
            total_open += amount
            total_open_cnt += 1
            overdue_amt += amount
            overdue_cnt += 1
        elif (due - as_of_date).days <= 7:
            bucket = "due_7d"
            total_open += amount
            total_open_cnt += 1
            due_7d_amt += amount
            due_7d_cnt += 1
        else:
            bucket = "due_later"
            total_open += amount
            total_open_cnt += 1

        supplier = str(rec["supplier_name"]).strip()
        item_name = str(rec["item_name"]).strip()
        if find_pii_violations(supplier) or find_pii_violations(item_name):
            raise ValueError("Rincian faktur pemasok mengandung data pribadi sensitif.")

        enriched.append(
            {
                "invoice_id": rec["invoice_id"],
                "entity_id": rec["entity_id"],
                "entity_name": rec["entity_name"],
                "purchase_date": rec["purchase_date"],
                "supplier_name": supplier,
                "item_category": rec["item_category"],
                "item_name": item_name,
                "amount_idr": format_money(amount),
                "term_days": int(rec["term_days"]),
                "due_date": rec["due_date"],
                "status": status,
                "aging_bucket": bucket,
                "days_overdue": days_overdue,
                "paid_date": rec["paid_date"] or None,
            }
        )

    needle = search_query.strip().lower()
    filtered: list[dict[str, Any]] = []
    for inv in sorted(enriched, key=lambda r: (r["status"] != "open", r["due_date"], r["invoice_id"])):
        if status_filter == "open" and inv["status"] != "open":
            continue
        if status_filter == "overdue" and inv["aging_bucket"] != "overdue":
            continue
        if status_filter == "due_7d" and inv["aging_bucket"] != "due_7d":
            continue
        if status_filter == "paid" and inv["status"] != "paid":
            continue
        if needle and needle not in (
            f"{inv['invoice_id']} {inv['supplier_name']} {inv['item_name']} {inv['entity_name']}".lower()
        ):
            continue
        filtered.append(inv)

    monthly_spend_ap: list[dict[str, str]] = []
    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as conn:
        rows = conn.execute(
            """
            SELECT period_id, SUM(total_spend), SUM(open_ap_amount), SUM(overdue_ap_amount)
            FROM fact_spend_monthly
            WHERE entity_id = ANY(?)
            GROUP BY period_id
            ORDER BY period_id ASC
            """,
            [members],
        ).fetchall()
        for pid, spend_val, open_ap, overdue_ap in rows:
            monthly_spend_ap.append(
                {
                    "period_id": pid,
                    "total_spend_idr": format_money(spend_val),
                    "open_ap_idr": format_money(open_ap),
                    "overdue_ap_idr": format_money(overdue_ap),
                }
            )

    latest_ap = monthly_spend_ap[-1] if monthly_spend_ap else None

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": entity_name,
        "is_group": is_group,
        "entity_level": hierarchy_meta["entity_level"],
        "parent_entity_id": hierarchy_meta["parent_entity_id"],
        "has_children": hierarchy_meta["has_children"],
        "as_of": as_of_str,
        "status_filter": status_filter,
        "search_query": search_query.strip(),
        "summary": {
            "total_open_idr": format_money(total_open),
            "total_open_count": total_open_cnt,
            "overdue_idr": format_money(overdue_amt),
            "overdue_count": overdue_cnt,
            "due_7d_idr": format_money(due_7d_amt),
            "due_7d_count": due_7d_cnt,
            "paid_idr": format_money(paid_amt),
            "paid_count": paid_cnt,
            "ledger_open_ap_idr": latest_ap["open_ap_idr"] if latest_ap else "0.00",
            "ledger_overdue_ap_idr": latest_ap["overdue_ap_idr"] if latest_ap else "0.00",
        },
        "monthly_spend_ap": monthly_spend_ap,
        "invoices": filtered,
    }
