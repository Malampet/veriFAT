"""Pembangkit deterministik buku DuckDB 2026 (Januari sampai Desember) untuk 3 unit bisnis."""

from __future__ import annotations

import argparse
import csv
import json
import random
import sys
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from engine import canonical_sha256, quantize_money
from engine.duckdb_loader import (
    duckdb,
    ingest_ledger_records,
    ingest_spend_segment_pack,
    ingest_treasury_period_feed,
    init_verifat_history_db,
    upsert_dim_coa_map,
    upsert_dim_entity,
)
from engine.period_comparison import _fmt_ym, _shift_ym

SEED = 20260927
COMPANY_ID = "induk_group_01"
UNIT_IDS = ("bu_01_fnb", "bu_02_retail", "bu_03_services")

DAILY_IN_WEIGHTS = (
    Decimal("0.13"),
    Decimal("0.14"),
    Decimal("0.13"),
    Decimal("0.14"),
    Decimal("0.16"),
    Decimal("0.16"),
    Decimal("0.14"),
)
DAILY_OUT_WEIGHTS = (
    Decimal("0.14"),
    Decimal("0.13"),
    Decimal("0.15"),
    Decimal("0.16"),
    Decimal("0.14"),
    Decimal("0.14"),
    Decimal("0.14"),
)

# Faktor musiman per bulan (1..12) untuk tiga sektor agar transisi ke Okt-Nov halus.
SEASONALITY: dict[str, tuple[Decimal, ...]] = {
    "bu_01_fnb": (
        Decimal("0.90"), Decimal("0.91"), Decimal("0.94"), Decimal("1.02"),
        Decimal("0.95"), Decimal("1.01"), Decimal("0.96"), Decimal("0.97"),
        Decimal("0.98"), Decimal("1.00"), Decimal("1.055"), Decimal("1.10"),
    ),
    "bu_02_retail": (
        Decimal("0.91"), Decimal("0.92"), Decimal("0.95"), Decimal("1.01"),
        Decimal("0.96"), Decimal("0.98"), Decimal("1.02"), Decimal("0.97"),
        Decimal("0.99"), Decimal("1.00"), Decimal("1.045"), Decimal("1.08"),
    ),
    "bu_03_services": (
        Decimal("0.89"), Decimal("0.92"), Decimal("1.01"), Decimal("0.96"),
        Decimal("0.97"), Decimal("0.99"), Decimal("0.98"), Decimal("0.99"),
        Decimal("1.02"), Decimal("1.00"), Decimal("1.055"), Decimal("1.06"),
    ),
}

UNIT_FIN_PARAMS: dict[str, dict[str, Any]] = {
    "bu_01_fnb": {
        "prefix": "FNB",
        "base_rev_oct": Decimal("865000000.00"),
        "cogs_ratio": Decimal("0.39"),
        "opex_ratio": Decimal("0.495"),
        "base_weekly_in": Decimal("202000000.00"),
        "base_weekly_margin": Decimal("0.042"),
        "paid_in_capital": Decimal("1450000000.00"),
        "lt_debt_start": Decimal("460000000.00"),
        "base_assets_oct": Decimal("2890000000.00"),
        "segments": (
            ("SEG-FNB-01", "Bahan Baku Dapur", "CV Sumber Pangan Nusantara", Decimal("0.48")),
            ("SEG-FNB-02", "Protein dan Produk Segar", "CV Daging Prima Sentosa", Decimal("0.32")),
            ("SEG-FNB-03", "Kemasan dan Utilitas Outlet", "CV Kemasan Boga Lestari", Decimal("0.20")),
        ),
    },
    "bu_02_retail": {
        "prefix": "RTL",
        "base_rev_oct": Decimal("1385000000.00"),
        "cogs_ratio": Decimal("0.65"),
        "opex_ratio": Decimal("0.242"),
        "base_weekly_in": Decimal("322000000.00"),
        "base_weekly_margin": Decimal("0.046"),
        "paid_in_capital": Decimal("2200000000.00"),
        "lt_debt_start": Decimal("680000000.00"),
        "base_assets_oct": Decimal("4420000000.00"),
        "segments": (
            ("SEG-RTL-01", "Barang Dagangan Pokok", "PT Distribusi Sembako Prima", Decimal("0.50")),
            ("SEG-RTL-02", "Minuman dan Makanan Ringan", "CV Minuman Segar Nusantara", Decimal("0.30")),
            ("SEG-RTL-03", "Perlengkapan Rumah Tangga", "PT Produk Rumah Tangga Jaya", Decimal("0.20")),
        ),
    },
    "bu_03_services": {
        "prefix": "JSA",
        "base_rev_oct": Decimal("715000000.00"),
        "cogs_ratio": Decimal("0.30"),
        "opex_ratio": Decimal("0.528"),
        "base_weekly_in": Decimal("168000000.00"),
        "base_weekly_margin": Decimal("0.048"),
        "paid_in_capital": Decimal("1200000000.00"),
        "lt_debt_start": Decimal("340000000.00"),
        "base_assets_oct": Decimal("2410000000.00"),
        "segments": (
            ("SEG-JSA-01", "Perangkat Lunak dan Infrastruktur", "PT Solusi Perangkat Kerja", Decimal("0.45")),
            ("SEG-JSA-02", "Dukungan Riset dan Server Proyek", "PT Infrastruktur Awan Mandiri", Decimal("0.35")),
            ("SEG-JSA-03", "Percetakan dan Logistik Klien", "CV Percetakan Dokumen Korporat", Decimal("0.20")),
        ),
    },
}


def _money(value: Decimal | str | float) -> Decimal:
    return quantize_money(value)


def _split_weekly_to_daily(
    entity_id: str,
    week_start: date,
    cash_in: Decimal,
    cash_out: Decimal,
    seq_start: int,
) -> tuple[list[dict[str, str]], Decimal]:
    """Memecah arus kas mingguan menjadi 7 hari (14 baris) dengan selisih tepat Rp 0.00."""
    rows: list[dict[str, str]] = []
    in_acc = Decimal("0.00")
    out_acc = Decimal("0.00")
    peak_burn = Decimal("0.00")
    seq = seq_start

    for idx in range(7):
        day = (week_start + timedelta(days=idx)).isoformat()
        if idx < 6:
            day_in = _money(cash_in * DAILY_IN_WEIGHTS[idx])
            day_out = _money(cash_out * DAILY_OUT_WEIGHTS[idx])
            in_acc += day_in
            out_acc += day_out
        else:
            day_in = _money(cash_in - in_acc)
            day_out = _money(cash_out - out_acc)
        peak_burn = max(peak_burn, day_out)
        rows.append(
            {
                "id": f"seed-{entity_id}-{seq}",
                "entity_id": entity_id,
                "date": day,
                "direction": "in",
                "amount": f"{day_in:.2f}",
            }
        )
        seq += 1
        rows.append(
            {
                "id": f"seed-{entity_id}-{seq}",
                "entity_id": entity_id,
                "date": day,
                "direction": "out",
                "amount": f"{day_out:.2f}",
            }
        )
        seq += 1

    return rows, peak_burn


def _intercompany_amounts(month_num: int) -> dict[str, Decimal]:
    return {
        "retail_to_fnb": _money(Decimal("32000000.00") + Decimal(month_num) * Decimal("1500000.00")),
        "services_to_retail": _money(Decimal("22000000.00") + Decimal(month_num) * Decimal("1000000.00")),
        "ar_ap_retail_fnb": _money(Decimal("18000000.00") + Decimal(month_num) * Decimal("500000.00")),
    }


def _load_snapshot_and_csv(root: Path) -> tuple[dict[str, Any], list[dict[str, str]]]:
    snap_path = root / "verifat-bot" / "examples" / "duckdb_snapshot.json"
    csv_path = root / "verifat-bot" / "examples" / "daily_transactions.csv"
    snapshot = json.loads(snap_path.read_text(encoding="utf-8-sig"))
    with csv_path.open(encoding="utf-8-sig", newline="") as fh:
        daily_rows = list(csv.DictReader(fh))
    return snapshot, daily_rows


def _build_weekly_and_daily_series(
    snapshot: dict[str, Any],
    existing_daily: list[dict[str, str]],
) -> tuple[dict[str, list[dict[str, Any]]], list[dict[str, str]], dict[str, dict[str, str]]]:
    """Membangun rangkaian pekan Jan-Des 2026 dengan kontinuitas tepat Rp 0 pada 27->28 Sep."""
    snap_weeks_by_unit: dict[str, list[dict[str, Any]]] = {u: [] for u in UNIT_IDS}
    for row in snapshot["weeks"]:
        snap_weeks_by_unit[row["entity_id"]].append(row)
    for unit_id in UNIT_IDS:
        snap_weeks_by_unit[unit_id].sort(key=lambda r: r["week_start_date"])

    daily_out_by_day: dict[tuple[str, str], Decimal] = {}
    for tx in existing_daily:
        if tx["direction"] == "out":
            key = (tx["entity_id"], tx["date"])
            daily_out_by_day[key] = _money(daily_out_by_day.get(key, Decimal("0.00")) + _money(tx["amount"]))

    jan_sep_mondays: list[date] = []
    cursor = date(2026, 1, 5)
    while cursor <= date(2026, 9, 21):
        jan_sep_mondays.append(cursor)
        cursor += timedelta(days=7)

    weeks_by_unit: dict[str, list[dict[str, Any]]] = {}
    generated_daily_rows: list[dict[str, str]] = []
    continuity_report: dict[str, dict[str, str]] = {}

    for unit_idx, unit_id in enumerate(UNIT_IDS):
        rng = random.Random(SEED + unit_idx * 97)
        params = UNIT_FIN_PARAMS[unit_id]
        snap_weeks = snap_weeks_by_unit[unit_id]
        anchor_sep28 = next(w for w in snap_weeks if w["week_start_date"] == "2026-09-28")
        target_sep27_closing = _money(anchor_sep28["opening_balance"])

        draft_flows: list[tuple[date, Decimal, Decimal]] = []
        for week_start in jan_sep_mondays:
            month_factor = SEASONALITY[unit_id][week_start.month - 1]
            jitter_in = Decimal(str(round(rng.uniform(-0.025, 0.03), 4)))
            jitter_out = Decimal(str(round(rng.uniform(-0.018, 0.024), 4)))
            cash_in = _money(params["base_weekly_in"] * month_factor * (Decimal(1) + jitter_in))
            target_out_ratio = Decimal(1) - params["base_weekly_margin"] + jitter_out
            cash_out = _money(cash_in * target_out_ratio)
            draft_flows.append((week_start, cash_in, cash_out))

        total_jan_sep_net = sum((ci - co for _, ci, co in draft_flows), Decimal("0.00"))
        balance = _money(target_sep27_closing - total_jan_sep_net)

        unit_weeks: list[dict[str, Any]] = []
        seq = 1
        for week_start, cash_in, cash_out in draft_flows:
            net_cash = _money(cash_in - cash_out)
            closing = _money(balance + net_cash)
            daily_chunk, peak_burn = _split_weekly_to_daily(unit_id, week_start, cash_in, cash_out, seq)
            seq += 14
            generated_daily_rows.extend(daily_chunk)
            runway = (closing / peak_burn).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            unit_weeks.append(
                {
                    "entity_id": unit_id,
                    "week_start_date": week_start.isoformat(),
                    "period_id": week_start.strftime("%Y-%m"),
                    "data_status": "actual",
                    "opening_balance": balance,
                    "cash_in": cash_in,
                    "cash_out": cash_out,
                    "net_cash": net_cash,
                    "closing_balance": closing,
                    "peak_daily_burn": peak_burn,
                    "runway_days": runway,
                }
            )
            balance = closing

        sep27_closing = unit_weeks[-1]["closing_balance"]
        if sep27_closing != target_sep27_closing:
            raise AssertionError(
                f"Ketidaksinambungan saldo 27->28 Sep untuk {unit_id}: {sep27_closing} != {target_sep27_closing}"
            )
        continuity_report[unit_id] = {
            "closing_2026_09_27": f"{sep27_closing:.2f}",
            "opening_2026_09_28": f"{target_sep27_closing:.2f}",
            "diff_idr": f"{(sep27_closing - target_sep27_closing):.2f}",
        }

        for row in snap_weeks:
            ws = date.fromisoformat(row["week_start_date"])
            opening = _money(row["opening_balance"])
            cash_in = _money(row["cash_in"])
            cash_out = _money(row["cash_out"])
            net_cash = _money(row["net_cash"])
            closing = _money(row["closing_balance"])
            week_daily_outs = [
                daily_out_by_day[(unit_id, (ws + timedelta(days=offset)).isoformat())]
                for offset in range(7)
                if (unit_id, (ws + timedelta(days=offset)).isoformat()) in daily_out_by_day
            ]
            peak_burn = max(week_daily_outs) if week_daily_outs else _money(cash_out * Decimal("0.16"))
            runway = (closing / peak_burn).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            unit_weeks.append(
                {
                    "entity_id": unit_id,
                    "week_start_date": ws.isoformat(),
                    "period_id": ws.strftime("%Y-%m"),
                    "data_status": "actual",
                    "opening_balance": opening,
                    "cash_in": cash_in,
                    "cash_out": cash_out,
                    "net_cash": net_cash,
                    "closing_balance": closing,
                    "peak_daily_burn": peak_burn,
                    "runway_days": runway,
                }
            )

        weeks_by_unit[unit_id] = unit_weeks

    return weeks_by_unit, generated_daily_rows, continuity_report


def _build_monthly_financials(
    weeks_by_unit: dict[str, list[dict[str, Any]]],
    snapshot: dict[str, Any],
) -> dict[str, dict[str, dict[str, Decimal]]]:
    """Menyusun buku 5 FAT bulanan 2026-01 s.d. 2026-12 dengan 6 tie-out tepat Rp 0.00."""
    monthly_anchor = {
        (row["entity_id"], row["period_id"]): row
        for row in snapshot.get("monthly_reports", [])
    }
    spend_anchor = {
        (row["entity_id"], row["period_id"]): row
        for row in snapshot.get("spend", [])
    }

    books: dict[str, dict[str, dict[str, Decimal]]] = {u: {} for u in UNIT_IDS}

    for unit_id in UNIT_IDS:
        params = UNIT_FIN_PARAMS[unit_id]
        weeks_by_period: dict[str, list[dict[str, Any]]] = {}
        for wk in weeks_by_unit[unit_id]:
            weeks_by_period.setdefault(wk["period_id"], []).append(wk)

        for month_num in range(1, 13):
            period_id = f"2026-{month_num:02d}"
            month_weeks = sorted(weeks_by_period[period_id], key=lambda r: r["week_start_date"])
            cf_begin = month_weeks[0]["opening_balance"]
            cf_end = month_weeks[-1]["closing_balance"]
            cf_net = _money(sum((w["net_cash"] for w in month_weeks), Decimal("0.00")))
            peak_burn = max(w["peak_daily_burn"] for w in month_weeks)

            ic = _intercompany_amounts(month_num)
            rev_ic = (
                ic["retail_to_fnb"]
                if unit_id == "bu_02_retail"
                else ic["services_to_retail"]
                if unit_id == "bu_03_services"
                else Decimal("0.00")
            )
            cogs_ic = ic["retail_to_fnb"] if unit_id == "bu_01_fnb" else Decimal("0.00")
            opex_ic = ic["services_to_retail"] if unit_id == "bu_02_retail" else Decimal("0.00")
            ar_ic = ic["ar_ap_retail_fnb"] if unit_id == "bu_02_retail" else Decimal("0.00")
            ap_ic = ic["ar_ap_retail_fnb"] if unit_id == "bu_01_fnb" else Decimal("0.00")

            anchor = monthly_anchor.get((unit_id, period_id))
            if anchor is not None:
                total_rev = _money(anchor["revenue"])
                net_income = _money(anchor["net_income"])
                tax_exp = _money(anchor["estimated_cit"])
                ebit = _money(net_income + tax_exp)
                total_cogs = _money(total_rev * params["cogs_ratio"])
                total_opex = _money(total_rev - total_cogs - ebit)
                total_assets = _money(anchor["total_assets"])
                cfo = _money(anchor["operating_cashflow"])
                non_op = _money(cf_net - cfo)
                cfi = _money(non_op * Decimal("0.60"))
                cff = _money(non_op - cfi)
            else:
                factor = SEASONALITY[unit_id][month_num - 1]
                total_rev = _money(params["base_rev_oct"] * factor)
                total_cogs = _money(total_rev * params["cogs_ratio"])
                total_opex = _money(total_rev * params["opex_ratio"])
                ebit = _money(total_rev - total_cogs - total_opex)
                tax_exp = _money(ebit * Decimal("0.22"))
                net_income = _money(ebit - tax_exp)
                asset_growth = Decimal("1.00") + Decimal(month_num - 10) * Decimal("0.015")
                total_assets = _money(params["base_assets_oct"] * asset_growth)
                cfi = _money(-Decimal("6500000.00") - Decimal(month_num) * Decimal("250000.00"))
                cff = _money(-Decimal("3500000.00"))
                cfo = _money(cf_net - cfi - cff)

            rev_ext = _money(total_rev - rev_ic)
            cogs_ext = _money(total_cogs - cogs_ic)
            opex_ext = _money(total_opex - opex_ic)
            opex_salary = _money(opex_ext * Decimal("0.50"))
            opex_rent = _money(opex_ext * Decimal("0.22"))
            opex_depr = _money(opex_ext * Decimal("0.10"))
            opex_other = _money(opex_ext - opex_salary - opex_rent - opex_depr)

            ppn_out = _money(rev_ext * Decimal("0.11"))
            ppn_in = _money(cogs_ext * Decimal("0.11"))
            ppn_net = _money(ppn_out - ppn_in)
            tax_ttc = _money(tax_exp + ppn_net)
            tax_reserve = tax_exp

            ar_ext = _money(rev_ext * Decimal("0.18"))
            inv = _money(cogs_ext * Decimal("0.32"))
            fixed_assets = _money(total_assets - cf_end - ar_ext - ar_ic - inv)
            if fixed_assets <= Decimal("0.00"):
                total_assets = _money(cf_end + ar_ext + ar_ic + inv + Decimal("750000000.00"))
                fixed_assets = _money(total_assets - cf_end - ar_ext - ar_ic - inv)

            spend_ref = spend_anchor.get((unit_id, period_id))
            ap_ext = (
                _money(spend_ref["open_ap_amount"])
                if spend_ref is not None
                else _money((cogs_ext + opex_other) * Decimal("0.34"))
            )
            tax_payable = tax_reserve
            lt_debt = _money(params["lt_debt_start"] - Decimal(month_num - 1) * Decimal("3500000.00"))
            total_liabilities = _money(ap_ext + ap_ic + tax_payable + lt_debt)
            paid_in_capital = params["paid_in_capital"]
            current_ni = net_income
            retained_earnings = _money(total_assets - total_liabilities - paid_in_capital - current_ni)

            books[unit_id][period_id] = {
                "GRP-4100": rev_ext,
                "GRP-4900": rev_ic,
                "GRP-5100": cogs_ext,
                "GRP-5900": cogs_ic,
                "GRP-6100": opex_salary,
                "GRP-6200": opex_rent,
                "GRP-6300": opex_depr,
                "GRP-6400": opex_other,
                "GRP-6900": opex_ic,
                "GRP-7100": tax_exp,
                "GRP-1100": cf_end,
                "GRP-1120": ar_ext,
                "GRP-1290": ar_ic,
                "GRP-1130": inv,
                "GRP-1200": fixed_assets,
                "GRP-2110": ap_ext,
                "GRP-2190": ap_ic,
                "GRP-2120": tax_payable,
                "GRP-2200": lt_debt,
                "GRP-3100": paid_in_capital,
                "GRP-3200": retained_earnings,
                "GRP-3300": current_ni,
                "CF-CFO": cfo,
                "CF-CFI": cfi,
                "CF-CFF": cff,
                "CF-TAXWC": _money(cfo - net_income - opex_depr),
                "TX-EBT": ebit,
                "TX-PPH": tax_exp,
                "TX-RESERVE": tax_reserve,
                "TX-PPN-OUT": ppn_out,
                "TX-PPN-IN": ppn_in,
                "TX-TTC": tax_ttc,
                "_cf_begin": cf_begin,
                "_cf_end": cf_end,
                "_cf_net": cf_net,
                "_peak_burn": peak_burn,
                "_total_assets": total_assets,
                "_total_rev": total_rev,
                "_net_income": net_income,
            }

    return books


def _counterparty_for(entity_id: str, group_code: str) -> str:
    if entity_id == "bu_02_retail" and group_code in ("GRP-4900", "GRP-1290"):
        return "bu_01_fnb"
    if entity_id == "bu_01_fnb" and group_code in ("GRP-5900", "GRP-2190"):
        return "bu_02_retail"
    if entity_id == "bu_03_services" and group_code == "GRP-4900":
        return "bu_02_retail"
    if entity_id == "bu_02_retail" and group_code == "GRP-6900":
        return "bu_03_services"
    return "EXTERNAL"


def _make_ledger_rows(
    entity_id: str,
    period_id: str,
    basis_type: str,
    values: dict[str, Decimal],
    coa_by_group: dict[str, dict[str, Any]],
    *,
    effective_from: str | None = None,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for gcode, amount in values.items():
        if gcode.startswith("_"):
            continue
        meta = coa_by_group[gcode]
        party = _counterparty_for(entity_id, gcode) if meta["is_intercompany_eligible"] and amount != Decimal("0.00") else "EXTERNAL"
        item: dict[str, Any] = {
            "entity_id": entity_id,
            "period_id": period_id,
            "period_date": f"{period_id}-01",
            "local_account_code": meta["local_account_code"],
            "group_account_code": gcode,
            "statement_category": meta["statement_category"],
            "basis_type": basis_type,
            "comparator_status": "present",
            "amount_decimal": _money(amount),
            "currency_code": "IDR",
            "counterparty_entity_id": party,
            "is_provisional": False,
            "source_row_count": 1,
        }
        if effective_from is not None:
            item["effective_from"] = effective_from
        rows.append(item)
    return rows


def _make_tax_evidence(entity_id: str, period_id: str, values: dict[str, Decimal]) -> list[dict[str, Any]]:
    prefix = UNIT_FIN_PARAMS[entity_id]["prefix"]
    ym = period_id.replace("-", "")
    ev_date = f"{period_id}-20"
    pph_badan = values["TX-PPH"]
    pph_25 = _money(pph_badan * Decimal("0.45"))
    ppn_out = values["TX-PPN-OUT"]
    ppn_in = values["TX-PPN-IN"]
    pph_potong = _money(values["GRP-6100"] * Decimal("0.04"))

    specs = (
        ("pph_badan", pph_badan, "Tercatat"),
        ("pph_25", pph_25, "Dilaporkan"),
        ("ppn_keluaran", ppn_out, "Dilaporkan"),
        ("ppn_masukan", ppn_in, "Dilaporkan"),
        ("pph_potong", pph_potong, "Dilaporkan"),
    )
    return [
        {
            "company_id": COMPANY_ID,
            "entity_id": entity_id,
            "period_id": period_id,
            "tax_type": tax_type,
            "evidence_date": ev_date,
            "payment_reference": f"NTPN-{prefix}-{ym}-{tax_type.upper()}",
            "paid_idr": paid_val,
            "filing_reference": f"BPE-{prefix}-{ym}-{tax_type.upper()}",
            "filing_status": status_text,
        }
        for tax_type, paid_val, status_text in specs
    ]


def _make_spend_rows(
    entity_id: str,
    period_id: str,
    values: dict[str, Decimal],
    snapshot: dict[str, Any],
) -> list[dict[str, Any]]:
    params = UNIT_FIN_PARAMS[entity_id]
    spend_anchor = next(
        (r for r in snapshot.get("spend", []) if r["entity_id"] == entity_id and r["period_id"] == period_id),
        None,
    )
    if spend_anchor is not None:
        total_spend = _money(spend_anchor["total_spend"])
        total_open = _money(spend_anchor["open_ap_amount"])
        total_overdue = _money(spend_anchor["overdue_ap_amount"])
    else:
        total_spend = _money(values["GRP-5100"] + values["GRP-6200"] + values["GRP-6400"])
        total_open = values["GRP-2110"]
        total_overdue = _money(total_open * Decimal("0.16"))

    rows: list[dict[str, Any]] = []
    acc_spend = Decimal("0.00")
    acc_open = Decimal("0.00")
    acc_overdue = Decimal("0.00")
    segments = params["segments"]
    for idx, (seg_id, seg_name, vendor_group, weight) in enumerate(segments):
        if idx < len(segments) - 1:
            seg_spend = _money(total_spend * weight)
            seg_open = _money(total_open * weight)
            seg_overdue = _money(total_overdue * weight)
            acc_spend += seg_spend
            acc_open += seg_open
            acc_overdue += seg_overdue
        else:
            seg_spend = _money(total_spend - acc_spend)
            seg_open = _money(total_open - acc_open)
            seg_overdue = _money(total_overdue - acc_overdue)
        rows.append(
            {
                "entity_id": entity_id,
                "period_id": period_id,
                "segment_id": seg_id,
                "segment_name": seg_name,
                "vendor_group": vendor_group,
                "total_spend": seg_spend,
                "open_ap_amount": seg_open,
                "overdue_ap_amount": min(seg_overdue, seg_open),
                "price_variance_pct": Decimal("0.012500"),
                "split_tx_flag_count": 0,
            }
        )
    return rows


def _scale_plan_values(actual: dict[str, Decimal], factor: Decimal) -> dict[str, Decimal]:
    """Menyusun angka anggaran/prakiraan yang konsisten (IC tetap presisi antarunit)."""
    plan: dict[str, Decimal] = {}
    for code, value in actual.items():
        if code.startswith("_"):
            continue
        if code in ("GRP-4900", "GRP-5900", "GRP-6900", "GRP-1290", "GRP-2190"):
            plan[code] = value
        else:
            plan[code] = _money(value * factor)

    ebit = _money(
        plan["GRP-4100"] + plan["GRP-4900"]
        - plan["GRP-5100"] - plan["GRP-5900"]
        - plan["GRP-6100"] - plan["GRP-6200"] - plan["GRP-6300"] - plan["GRP-6400"] - plan["GRP-6900"]
    )
    tax = _money(max(Decimal("0.00"), ebit * Decimal("0.22")))
    ni = _money(ebit - tax)
    plan["GRP-7100"] = tax
    plan["TX-EBT"] = ebit
    plan["TX-PPH"] = tax
    plan["TX-RESERVE"] = tax
    plan["GRP-2120"] = tax
    plan["TX-TTC"] = _money(tax + (plan["TX-PPN-OUT"] - plan["TX-PPN-IN"]))
    plan["GRP-3300"] = ni
    total_assets = _money(
        plan["GRP-1100"] + plan["GRP-1120"] + plan["GRP-1290"] + plan["GRP-1130"] + plan["GRP-1200"]
    )
    total_liab = _money(plan["GRP-2110"] + plan["GRP-2190"] + plan["GRP-2120"] + plan["GRP-2200"])
    plan["GRP-3200"] = _money(total_assets - total_liab - plan["GRP-3100"] - ni)
    return plan


def seed_verifat_2026(
    *,
    root: Path = ROOT,
    db_path: Path | None = None,
    export_companion_artifacts: bool = True,
) -> dict[str, Any]:
    """Membangun ulang DuckDB 2026 penuh (Jan-Des) secara deterministik dan idempoten."""
    target_db = Path(db_path) if db_path is not None else root / "state" / "analytics" / "verifat_history.duckdb"
    if target_db.exists():
        target_db.unlink()
    wal = Path(str(target_db) + ".wal")
    if wal.exists():
        wal.unlink()

    init_verifat_history_db(target_db, ddl_path=root / "db" / "schema_verifat_history.sql")
    snapshot, existing_daily = _load_snapshot_and_csv(root)

    profiles: dict[str, dict[str, Any]] = {}
    coa_maps: dict[str, dict[str, Any]] = {}
    coa_by_group: dict[str, dict[str, dict[str, Any]]] = {}

    conn = duckdb.connect(str(target_db))
    try:
        for unit_id in UNIT_IDS:
            folder = root / "config" / "entities" / unit_id
            profile = json.loads((folder / "unit_driver_profile.json").read_text(encoding="utf-8-sig"))
            coa_map = json.loads((folder / "group_coa_map.json").read_text(encoding="utf-8-sig"))
            profiles[unit_id] = profile
            coa_maps[unit_id] = coa_map
            coa_by_group[unit_id] = {m["group_account_code"]: m for m in coa_map["mappings"]}

            upsert_dim_coa_map(conn, coa_map)
            upsert_dim_entity(
                conn,
                {
                    "entity_id": profile["entity_id"],
                    "company_id": profile["company_id"],
                    "entity_name": profile["entity_name"],
                    "sector": profile["sector"],
                    "currency_code": profile["currency_code"],
                    "config_version": profile["lifecycle"]["version"],
                    "config_sha256": canonical_sha256(profile, exclude_key=None),
                },
            )
    finally:
        conn.close()

    weeks_by_unit, generated_daily_rows, continuity_report = _build_weekly_and_daily_series(
        snapshot, existing_daily
    )
    monthly_books = _build_monthly_financials(weeks_by_unit, snapshot)

    for unit_id in UNIT_IDS:
        entity_meta = {
            "entity_id": unit_id,
            "company_id": COMPANY_ID,
            "entity_name": profiles[unit_id]["entity_name"],
            "sector": profiles[unit_id]["sector"],
            "currency_code": "IDR",
            "config_version": profiles[unit_id]["lifecycle"]["version"],
        }

        weeks_by_period: dict[str, list[dict[str, Any]]] = {}
        for wk in weeks_by_unit[unit_id]:
            weeks_by_period.setdefault(wk["period_id"], []).append(wk)

        for month_num in range(1, 13):
            period_id = f"2026-{month_num:02d}"
            values = monthly_books[unit_id][period_id]

            res_cash = ingest_treasury_period_feed(
                db_path=target_db,
                records=weeks_by_period[period_id],
                company_id=COMPANY_ID,
                entity_id=unit_id,
                period_id=period_id,
                source_uri=f"seed://treasury/{unit_id}/{period_id}",
                entity_meta=entity_meta,
            )
            assert res_cash["pandera_status"] == "passed", res_cash

            actual_rows = _make_ledger_rows(unit_id, period_id, "actual", values, coa_by_group[unit_id])
            budget_values = _scale_plan_values(values, Decimal("0.98"))
            budget_rows = _make_ledger_rows(
                unit_id,
                period_id,
                "budget",
                budget_values,
                coa_by_group[unit_id],
                effective_from="2026-01-01",
            )
            initial_forecast_rows: list[dict[str, Any]] = []
            if month_num == 1:
                jan_fc = _scale_plan_values(values, Decimal("1.01"))
                jan_in = _money(values["GRP-4100"] * Decimal("1.02"))
                jan_out = _money(jan_in - max(Decimal("12000000.00"), values["_cf_net"]))
                jan_fc.update(
                    {
                        "CP-OPEN": values["_cf_begin"],
                        "CP-IN": jan_in,
                        "CP-OUT": jan_out,
                        "CP-FLR": _money(values["_peak_burn"] * Decimal(14)),
                    }
                )
                initial_forecast_rows = _make_ledger_rows(
                    unit_id,
                    period_id,
                    "forecast",
                    jan_fc,
                    coa_by_group[unit_id],
                    effective_from="2025-12-01",
                )
            tax_ev = _make_tax_evidence(unit_id, period_id, values)
            res_ledger = ingest_ledger_records(
                db_path=target_db,
                records=[*actual_rows, *budget_rows, *initial_forecast_rows],
                company_id=COMPANY_ID,
                entity_id=unit_id,
                period_id=period_id,
                source_uri=f"seed://ledger/{unit_id}/{period_id}",
                source_domain="fpa_reporting",
                entity_meta=entity_meta,
                tax_evidence=tax_ev,
            )
            assert res_ledger["pandera_status"] == "passed", res_ledger

            spend_rows = _make_spend_rows(unit_id, period_id, values, snapshot)
            res_spend = ingest_spend_segment_pack(
                db_path=target_db,
                records=spend_rows,
                company_id=COMPANY_ID,
                entity_id=unit_id,
                period_id=period_id,
                source_uri=f"seed://spend/{unit_id}/{period_id}",
                entity_meta=entity_meta,
            )
            assert res_spend["pandera_status"] == "passed", res_spend

            # Prakiraan 6 bulan bergulir yang berlaku sejak cutoff bulan ini (TO-3 = Rp 0).
            eff_date = f"{period_id}-01"
            proj_open = values["_cf_end"]
            floor_14d = _money(values["_peak_burn"] * Decimal(14))
            for step in range(1, 7):
                f_year, f_month = _shift_ym(2026, month_num, step)
                f_pid = _fmt_ym(f_year, f_month)
                ref_actual = monthly_books[unit_id].get(f_pid, values)
                f_plan = _scale_plan_values(ref_actual, Decimal("1.01"))
                proj_in = _money(ref_actual["GRP-4100"] * Decimal("1.02"))
                proj_out = _money(proj_in - max(Decimal("12000000.00"), ref_actual["_cf_net"]))
                proj_end = _money(proj_open + proj_in - proj_out)
                f_plan.update(
                    {
                        "CP-OPEN": proj_open,
                        "CP-IN": proj_in,
                        "CP-OUT": proj_out,
                        "CP-FLR": floor_14d,
                    }
                )
                forecast_rows = _make_ledger_rows(
                    unit_id,
                    f_pid,
                    "forecast",
                    f_plan,
                    coa_by_group[unit_id],
                    effective_from=eff_date,
                )
                res_fc = ingest_ledger_records(
                    db_path=target_db,
                    records=forecast_rows,
                    company_id=COMPANY_ID,
                    entity_id=unit_id,
                    period_id=f_pid,
                    source_uri=f"seed://forecast/{unit_id}/asof_{period_id}/for_{f_pid}",
                    source_domain="fpa_reporting",
                    entity_meta=entity_meta,
                )
                assert res_fc["pandera_status"] == "passed", res_fc
                proj_open = proj_end

    # Isi fact_intercompany_elim berstatus matched untuk seluruh 12 bulan.
    ic_rules = json.loads((root / "config" / "group" / "intercompany_rules.json").read_text(encoding="utf-8-sig"))
    conn = duckdb.connect(str(target_db))
    try:
        for month_num in range(1, 13):
            period_id = f"2026-{month_num:02d}"
            ic = _intercompany_amounts(month_num)
            rule_amounts = {
                "ic_rule_01_retail_to_fnb": ic["retail_to_fnb"],
                "ic_rule_02_services_to_retail": ic["services_to_retail"],
                "ic_rule_03_ar_ap_retail_fnb": ic["ar_ap_retail_fnb"],
            }
            run_id = f"cons_seed_{period_id.replace('-', '')}"
            for rule in ic_rules["rules"]:
                amt = rule_amounts[rule["rule_id"]]
                conn.execute(
                    """
                    INSERT INTO fact_intercompany_elim (
                        consolidation_run_id, consolidation_period_id, rule_id, elim_type,
                        seller_entity_id, buyer_entity_id, seller_group_account, buyer_group_account,
                        seller_amount, buyer_amount, eliminated_amount, mismatch_amount, elim_status
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, 'matched')
                    ON CONFLICT (consolidation_run_id, consolidation_period_id, rule_id) DO NOTHING
                    """,
                    [
                        run_id,
                        period_id,
                        rule["rule_id"],
                        rule["elim_type"],
                        rule["seller_entity_id"],
                        rule["buyer_entity_id"],
                        rule["seller_group_account"],
                        rule["buyer_group_account"],
                        amt,
                        amt,
                        amt,
                    ],
                )
        conn.execute("CHECKPOINT")
    finally:
        conn.close()

    companion_paths: dict[str, str] = {}
    if export_companion_artifacts:
        companion_csv = target_db.parent / "daily_transactions_2026_full.csv"
        all_daily = [*generated_daily_rows, *existing_daily]
        with companion_csv.open("w", encoding="utf-8", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=["id", "entity_id", "date", "direction", "amount"])
            writer.writeheader()
            writer.writerows(all_daily)

        full_weeks = []
        full_monthly = []
        for unit_id in UNIT_IDS:
            ename = profiles[unit_id]["entity_name"]
            for wk in weeks_by_unit[unit_id]:
                full_weeks.append(
                    {
                        "company_id": COMPANY_ID,
                        "entity_id": unit_id,
                        "entity_name": ename,
                        "week_start_date": wk["week_start_date"],
                        "opening_balance": f"{wk['opening_balance']:.2f}",
                        "cash_in": f"{wk['cash_in']:.2f}",
                        "cash_out": f"{wk['cash_out']:.2f}",
                        "net_cash": f"{wk['net_cash']:.2f}",
                        "closing_balance": f"{wk['closing_balance']:.2f}",
                    }
                )
            for month_num in range(1, 13):
                pid = f"2026-{month_num:02d}"
                vals = monthly_books[unit_id][pid]
                full_monthly.append(
                    {
                        "company_id": COMPANY_ID,
                        "entity_id": unit_id,
                        "entity_name": ename,
                        "period_id": pid,
                        "revenue": f"{vals['_total_rev']:.2f}",
                        "net_income": f"{vals['_net_income']:.2f}",
                        "total_assets": f"{vals['_total_assets']:.2f}",
                        "operating_cashflow": f"{vals['CF-CFO']:.2f}",
                        "estimated_cit": f"{vals['TX-PPH']:.2f}",
                    }
                )

        companion_snap = target_db.parent / "duckdb_snapshot_2026_full.json"
        companion_snap.write_text(
            json.dumps(
                {
                    "database": target_db.name,
                    "as_of": "2026-12-31",
                    "weeks": full_weeks,
                    "spend": snapshot.get("spend", []),
                    "credit_purchases": snapshot.get("credit_purchases", []),
                    "monthly_reports": full_monthly,
                },
                indent=2,
                ensure_ascii=False,
            )
            + "\n",
            encoding="utf-8",
        )
        companion_paths = {
            "daily_transactions_full_csv": str(companion_csv),
            "snapshot_full_json": str(companion_snap),
        }

    return {
        "db_path": str(target_db),
        "seed": SEED,
        "entities": list(UNIT_IDS),
        "periods": [f"2026-{m:02d}" for m in range(1, 13)],
        "continuity_2026_09_27_to_28": continuity_report,
        "companion_artifacts": companion_paths,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--db", type=Path, default=None)
    parser.add_argument("--no-companion", action="store_true")
    args = parser.parse_args()
    result = seed_verifat_2026(
        root=args.root,
        db_path=args.db,
        export_companion_artifacts=not args.no_companion,
    )
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
