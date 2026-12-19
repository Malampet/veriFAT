"""Pembangkit deterministik buku DuckDB 2026 (Januari sampai Desember) untuk 4 unit bisnis."""

from __future__ import annotations

import argparse
import csv
import hashlib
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
UNIT_IDS = ("bu_01_fnb", "bu_02_retail", "bu_03_services", "bu_04_coffee")
BRANCH_IDS = ("bu_04_coffee_pusat", "bu_04_coffee_selatan")
ALL_ENTITY_IDS = (*UNIT_IDS, *BRANCH_IDS)
TARGET_AS_OF = date(2026, 12, 18)


def _demo_config_root(root: Path) -> Path:
    prod_group = root / "config" / "group" / "intercompany_rules.json"
    if prod_group.is_file():
        return root / "config"
    demo_dir = root / "fixtures" / "demo" / "config"
    if demo_dir.is_dir():
        return demo_dir
    return root / "config"

EXTRA_DEC_AP_INVOICES: tuple[dict[str, Any], ...] = (
    {
        "invoice_id": "PO-FNB-202612-04",
        "company_id": COMPANY_ID,
        "entity_id": "bu_01_fnb",
        "entity_name": "Unit 01 Kuliner dan Restoran",
        "purchase_date": "2026-12-04",
        "supplier_name": "CV Sumber Pangan Nusantara",
        "item_category": "bahan_baku",
        "item_name": "Pasokan Bahan Baku Utama Desember",
        "amount": "48500000.00",
        "term_days": 10,
        "due_date": "2026-12-14",
        "status": "open",
        "paid_date": None,
    },
    {
        "invoice_id": "PO-FNB-202612-05",
        "company_id": COMPANY_ID,
        "entity_id": "bu_01_fnb",
        "entity_name": "Unit 01 Kuliner dan Restoran",
        "purchase_date": "2026-12-09",
        "supplier_name": "CV Daging Prima Sentosa",
        "item_category": "bahan_baku",
        "item_name": "Pasokan Protein dan Bahan Segar Desember",
        "amount": "36500000.00",
        "term_days": 10,
        "due_date": "2026-12-19",
        "status": "open",
        "paid_date": None,
    },
    {
        "invoice_id": "PO-COF-202612-01",
        "company_id": COMPANY_ID,
        "entity_id": "bu_04_coffee",
        "entity_name": "Unit 04 Kedai Kopi Nusantara",
        "purchase_date": "2026-12-05",
        "supplier_name": "PT Roastery Kopi Nusantara",
        "item_category": "bahan_baku",
        "item_name": "Biji Kopi Arabika dan Robusta Roasted 240 kg",
        "amount": "32500000.00",
        "term_days": 14,
        "due_date": "2026-12-19",
        "status": "open",
        "paid_date": None,
    },
    {
        "invoice_id": "PO-COF-202612-02",
        "company_id": COMPANY_ID,
        "entity_id": "bu_04_coffee",
        "entity_name": "Unit 04 Kedai Kopi Nusantara",
        "purchase_date": "2026-12-10",
        "supplier_name": "CV Dairy Segar Sejahtera",
        "item_category": "bahan_baku",
        "item_name": "Susu Segar UHT, Oat Milk, dan Sirup Mingguan",
        "amount": "18400000.00",
        "term_days": 14,
        "due_date": "2026-12-24",
        "status": "open",
        "paid_date": None,
    },
    {
        "invoice_id": "PO-COF-202612-03",
        "company_id": COMPANY_ID,
        "entity_id": "bu_04_coffee",
        "entity_name": "Unit 04 Kedai Kopi Nusantara",
        "purchase_date": "2026-12-01",
        "supplier_name": "CV Kemasan Kafe Pratama",
        "item_category": "kemasan",
        "item_name": "Gelas Kopi Cetak Logo, Tutup, dan Sedotan Kertas",
        "amount": "14800000.00",
        "term_days": 14,
        "due_date": "2026-12-15",
        "status": "open",
        "paid_date": None,
    },
    {
        "invoice_id": "PO-COF-202612-04",
        "company_id": COMPANY_ID,
        "entity_id": "bu_04_coffee",
        "entity_name": "Unit 04 Kedai Kopi Nusantara",
        "purchase_date": "2026-12-14",
        "supplier_name": "CV Pastry Artisan Bandung",
        "item_category": "bahan_baku",
        "item_name": "Pasokan Croissant, Danish, dan Kue Harian",
        "amount": "11200000.00",
        "term_days": 14,
        "due_date": "2026-12-28",
        "status": "open",
        "paid_date": None,
    },
)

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
    "bu_04_coffee": (
        Decimal("0.955"), Decimal("0.960"), Decimal("0.975"), Decimal("1.015"),
        Decimal("0.970"), Decimal("1.010"), Decimal("0.980"), Decimal("0.985"),
        Decimal("0.995"), Decimal("1.000"), Decimal("1.025"), Decimal("1.045"),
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
    "bu_04_coffee": {
        "prefix": "COF",
        "base_rev_oct": Decimal("535000000.00"),
        "cogs_ratio": Decimal("0.34"),
        "opex_ratio": Decimal("0.495"),
        "base_weekly_in": Decimal("123000000.00"),
        "base_weekly_margin": Decimal("0.115"),
        "paid_in_capital": Decimal("850000000.00"),
        "lt_debt_start": Decimal("180000000.00"),
        "base_assets_oct": Decimal("2650000000.00"),
        "segments": (
            ("SEG-COF-01", "Biji Kopi Roasted dan Bahan Minuman", "PT Roastery Kopi Nusantara", Decimal("0.45")),
            ("SEG-COF-02", "Susu Segar, Sirup, dan Pastry", "CV Dairy Segar Sejahtera", Decimal("0.35")),
            ("SEG-COF-03", "Kemasan Gelas dan Perlengkapan Bar", "CV Kemasan Kafe Pratama", Decimal("0.20")),
        ),
    },
    "bu_04_coffee_pusat": {
        "prefix": "CPST",
        "base_rev_oct": Decimal("321000000.00"),
        "cogs_ratio": Decimal("0.34"),
        "opex_ratio": Decimal("0.495"),
        "base_weekly_in": Decimal("73800000.00"),
        "base_weekly_margin": Decimal("0.115"),
        "paid_in_capital": Decimal("510000000.00"),
        "lt_debt_start": Decimal("108000000.00"),
        "base_assets_oct": Decimal("1590000000.00"),
        "segments": (
            ("SEG-COF-01", "Biji Kopi Roasted dan Bahan Minuman", "PT Roastery Kopi Nusantara", Decimal("0.45")),
            ("SEG-COF-02", "Susu Segar, Sirup, dan Pastry", "CV Dairy Segar Sejahtera", Decimal("0.35")),
            ("SEG-COF-03", "Kemasan Gelas dan Perlengkapan Bar", "CV Kemasan Kafe Pratama", Decimal("0.20")),
        ),
    },
    "bu_04_coffee_selatan": {
        "prefix": "CSLT",
        "base_rev_oct": Decimal("214000000.00"),
        "cogs_ratio": Decimal("0.34"),
        "opex_ratio": Decimal("0.495"),
        "base_weekly_in": Decimal("49200000.00"),
        "base_weekly_margin": Decimal("0.115"),
        "paid_in_capital": Decimal("340000000.00"),
        "lt_debt_start": Decimal("72000000.00"),
        "base_assets_oct": Decimal("1060000000.00"),
        "segments": (
            ("SEG-COF-01", "Biji Kopi Roasted dan Bahan Minuman", "PT Roastery Kopi Nusantara", Decimal("0.45")),
            ("SEG-COF-02", "Susu Segar, Sirup, dan Pastry", "CV Dairy Segar Sejahtera", Decimal("0.35")),
            ("SEG-COF-03", "Kemasan Gelas dan Perlengkapan Bar", "CV Kemasan Kafe Pratama", Decimal("0.20")),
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


def _build_coffee_weekly_and_daily(
    unit_id: str,
    rng: random.Random,
    *,
    target_as_of: date = TARGET_AS_OF,
) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    """Membangun arus kas harian kedai kopi sejak 2026-01-01 s.d. target_as_of."""
    season = SEASONALITY[unit_id]
    weekday_in_factor = (
        Decimal("0.88"),  # Senin
        Decimal("0.91"),  # Selasa
        Decimal("0.93"),  # Rabu
        Decimal("0.97"),  # Kamis
        Decimal("1.14"),  # Jumat
        Decimal("1.21"),  # Sabtu
        Decimal("1.16"),  # Minggu
    )
    daily_rows: list[dict[str, str]] = []
    day_totals: dict[date, tuple[Decimal, Decimal]] = {}
    seq = 1

    day_cursor = date(2026, 1, 1)
    while day_cursor <= target_as_of:
        m_factor = season[day_cursor.month - 1]
        wd = day_cursor.weekday()
        payday_boost = Decimal("1.06") if 25 <= day_cursor.day <= 30 else Decimal("1.00")
        jitter_in = Decimal(str(round(rng.uniform(-0.02, 0.025), 4)))
        cash_in = _money(
            Decimal("17350000.00") * m_factor * weekday_in_factor[wd] * payday_boost * (Decimal(1) + jitter_in)
        )
        daily_rows.append(
            {
                "id": f"seed-{unit_id}-{seq}",
                "entity_id": unit_id,
                "date": day_cursor.isoformat(),
                "direction": "in",
                "amount": f"{cash_in:.2f}",
            }
        )
        seq += 1

        cash_out = Decimal("0.00")
        iso_week = day_cursor.isocalendar().week
        # 1. Belanja harian jarang (~1-2 kali per minggu: es batu, air galon, kertas struk, Rp 450 rb..1,4 jt).
        if (wd == 1 and iso_week % 2 == 0) or (wd == 4 and iso_week % 3 == 1):
            petty = _money(Decimal(str(round(rng.uniform(480000, 1380000), -3))))
            cash_out = _money(cash_out + petty)
        # 2. Belanja mingguan stok fragile (setiap Senin & Kamis: susu segar, oat milk, sirup, pastry, Rp 14..21 jt).
        if wd == 0:
            fragile = _money(Decimal(str(round(rng.uniform(17200000, 20600000), -4))) * m_factor)
            cash_out = _money(cash_out + fragile)
        elif wd == 3:
            fragile = _money(Decimal(str(round(rng.uniform(14400000, 17800000), -4))) * m_factor)
            cash_out = _money(cash_out + fragile)
        # 3. Belanja bulanan stok besar biji kopi, kemasan gelas, dan sewa outlet (tanggal 2: Rp 115..135 jt).
        if day_cursor.day == 2:
            bulk_rent = _money(Decimal("126000000.00") * m_factor)
            cash_out = _money(cash_out + bulk_rent)
        # 4. Belanja bulanan gaji barista/staf dan utilitas listrik/internet (tanggal 26: Rp 95..110 jt).
        if day_cursor.day == 26:
            payroll_util = _money(Decimal("102500000.00") * m_factor)
            cash_out = _money(cash_out + payroll_util)

        if cash_out > Decimal("0.00"):
            daily_rows.append(
                {
                    "id": f"seed-{unit_id}-{seq}",
                    "entity_id": unit_id,
                    "date": day_cursor.isoformat(),
                    "direction": "out",
                    "amount": f"{cash_out:.2f}",
                }
            )
            seq += 1

        day_totals[day_cursor] = (cash_in, cash_out)
        day_cursor += timedelta(days=1)

    # Kelompokkan ke pekan (2026-01-01 parsial 4 hari, lalu tiap Senin hingga 2026-12-14 parsial 5 hari).
    week_buckets: dict[date, list[tuple[date, Decimal, Decimal]]] = {}
    for d, (ci, co) in sorted(day_totals.items()):
        ws = date(2026, 1, 1) if d < date(2026, 1, 5) else d - timedelta(days=d.weekday())
        week_buckets.setdefault(ws, []).append((d, ci, co))

    # Peak daily burn operasional mewakili beban harian rata-rata bulanan (bukan sewa/stok bulanan sekali bayar).
    operational_peak_burn = Decimal("15800000.00")
    balance = Decimal("365000000.00")
    unit_weeks: list[dict[str, Any]] = []
    for ws in sorted(week_buckets):
        entries = week_buckets[ws]
        w_in = _money(sum((e[1] for e in entries), Decimal("0.00")))
        w_out = _money(sum((e[2] for e in entries), Decimal("0.00")))
        w_net = _money(w_in - w_out)
        w_close = _money(balance + w_net)
        w_peak = _money(operational_peak_burn * season[ws.month - 1])
        w_runway = (w_close / w_peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        unit_weeks.append(
            {
                "entity_id": unit_id,
                "week_start_date": ws.isoformat(),
                "period_id": ws.strftime("%Y-%m"),
                "data_status": "actual",
                "opening_balance": balance,
                "cash_in": w_in,
                "cash_out": w_out,
                "net_cash": w_net,
                "closing_balance": w_close,
                "peak_daily_burn": w_peak,
                "runway_days": w_runway,
            }
        )
        balance = w_close

    return unit_weeks, daily_rows


def _build_weekly_and_daily_series(
    snapshot: dict[str, Any],
    existing_daily: list[dict[str, str]],
    *,
    target_as_of: date = TARGET_AS_OF,
) -> tuple[dict[str, list[dict[str, Any]]], list[dict[str, str]], dict[str, dict[str, str]]]:
    """Membangun rangkaian pekan Jan-Des 2026 dengan kontinuitas tepat Rp 0 pada 27->28 Sep."""
    snap_weeks_by_unit: dict[str, list[dict[str, Any]]] = {u: [] for u in UNIT_IDS}
    for row in snapshot["weeks"]:
        if row["entity_id"] in snap_weeks_by_unit:
            snap_weeks_by_unit[row["entity_id"]].append(row)
    for unit_id in UNIT_IDS:
        snap_weeks_by_unit[unit_id].sort(key=lambda r: r["week_start_date"])

    daily_in_by_day: dict[tuple[str, str], Decimal] = {}
    daily_out_by_day: dict[tuple[str, str], Decimal] = {}
    for tx in existing_daily:
        key = (tx["entity_id"], tx["date"])
        if tx["direction"] == "in":
            daily_in_by_day[key] = _money(daily_in_by_day.get(key, Decimal("0.00")) + _money(tx["amount"]))
        elif tx["direction"] == "out":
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
        if unit_id == "bu_04_coffee":
            coffee_weeks, coffee_daily = _build_coffee_weekly_and_daily(
                unit_id,
                rng,
                target_as_of=target_as_of,
            )
            weeks_by_unit[unit_id] = coffee_weeks
            generated_daily_rows.extend(coffee_daily)
            by_ws = {w["week_start_date"]: w for w in coffee_weeks}
            sep27_c = by_ws["2026-09-21"]["closing_balance"]
            sep28_o = by_ws["2026-09-28"]["opening_balance"]
            continuity_report[unit_id] = {
                "closing_2026_09_27": f"{sep27_c:.2f}",
                "opening_2026_09_28": f"{sep28_o:.2f}",
                "diff_idr": f"{(sep27_c - sep28_o):.2f}",
            }
            continue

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
        jan5_opening = _money(target_sep27_closing - total_jan_sep_net)

        # Tambah pekan parsial 2026-01-01..2026-01-04 (4 hari) agar YTD bebas celah dengan kontinuitas Rp 0 ke 2026-01-05.
        jan1_4_rows: list[dict[str, str]] = []
        jan1_4_in = Decimal("0.00")
        jan1_4_out = Decimal("0.00")
        jan1_4_peak = Decimal("0.00")
        base_daily_in = _money(params["base_weekly_in"] * SEASONALITY[unit_id][0] / Decimal(7))
        for offset in range(4):
            day_str = (date(2026, 1, 1) + timedelta(days=offset)).isoformat()
            d_in = _money(base_daily_in * (Decimal("0.96") + Decimal(offset) * Decimal("0.02")))
            d_out = _money(d_in * (Decimal(1) - params["base_weekly_margin"]))
            jan1_4_in += d_in
            jan1_4_out += d_out
            jan1_4_peak = max(jan1_4_peak, d_out)
            jan1_4_rows.append(
                {
                    "id": f"seed-{unit_id}-jan0-{offset * 2 + 1}",
                    "entity_id": unit_id,
                    "date": day_str,
                    "direction": "in",
                    "amount": f"{d_in:.2f}",
                }
            )
            jan1_4_rows.append(
                {
                    "id": f"seed-{unit_id}-jan0-{offset * 2 + 2}",
                    "entity_id": unit_id,
                    "date": day_str,
                    "direction": "out",
                    "amount": f"{d_out:.2f}",
                }
            )
        jan1_4_net = _money(jan1_4_in - jan1_4_out)
        jan1_opening = _money(jan5_opening - jan1_4_net)
        generated_daily_rows.extend(jan1_4_rows)

        unit_weeks: list[dict[str, Any]] = [
            {
                "entity_id": unit_id,
                "week_start_date": "2026-01-01",
                "period_id": "2026-01",
                "data_status": "actual",
                "opening_balance": jan1_opening,
                "cash_in": jan1_4_in,
                "cash_out": jan1_4_out,
                "net_cash": jan1_4_net,
                "closing_balance": jan5_opening,
                "peak_daily_burn": jan1_4_peak,
                "runway_days": (jan5_opening / jan1_4_peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
            }
        ]
        balance = jan5_opening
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
            if ws >= date(2026, 12, 7):
                continue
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

        # Lengkapi pekan 2026-11-30 s.d. 2026-12-06 dari transaksi harian agar tidak ada celah minggu pada Konsolidasi Grup.
        nov30_open = unit_weeks[-1]["closing_balance"]
        nov30_peak_op = max(w["peak_daily_burn"] for w in unit_weeks)
        nov30_in = _money(
            sum(
                (daily_in_by_day.get((unit_id, (date(2026, 11, 30) + timedelta(days=i)).isoformat()), Decimal("0.00")) for i in range(7)),
                Decimal("0.00"),
            )
        )
        nov30_out = _money(
            sum(
                (daily_out_by_day.get((unit_id, (date(2026, 11, 30) + timedelta(days=i)).isoformat()), Decimal("0.00")) for i in range(7)),
                Decimal("0.00"),
            )
        )
        nov30_net = _money(nov30_in - nov30_out)
        nov30_close = _money(nov30_open + nov30_net)
        unit_weeks.append(
            {
                "entity_id": unit_id,
                "week_start_date": "2026-11-30",
                "period_id": "2026-11",
                "data_status": "actual",
                "opening_balance": nov30_open,
                "cash_in": nov30_in,
                "cash_out": nov30_out,
                "net_cash": nov30_net,
                "closing_balance": nov30_close,
                "peak_daily_burn": nov30_peak_op,
                "runway_days": (nov30_close / nov30_peak_op).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
            }
        )

        # Transaksi harian 2026-12-07..target_as_of (s.d. 2026-12-31).
        dec_opening = unit_weeks[-1]["closing_balance"]
        hist_max_peak = max(w["peak_daily_burn"] for w in unit_weeks)
        dec_days_count = max(1, min(25, (target_as_of - date(2026, 12, 7)).days + 1))
        dec_day_specs: list[tuple[date, Decimal, Decimal]] = []
        if unit_id == "bu_01_fnb":
            # Skenario krisis kas Kuliner: arus masuk turun & pelunasan pemasok besar -> saldo akhir ~Rp 317,39 jt (runway ~9,37 hari).
            fnb_daily_in = (
                Decimal("18500000.00"),
                Decimal("17800000.00"),
                Decimal("17200000.00"),
                Decimal("16900000.00"),
                Decimal("18100000.00"),
                Decimal("19200000.00"),
                Decimal("17300000.00"),
                Decimal("16400000.00"),
                Decimal("15800000.00"),
                Decimal("15200000.00"),
                Decimal("14600000.00"),
                Decimal("16200000.00"),
                Decimal("18600000.00"),
                Decimal("17900000.00"),
                Decimal("18200000.00"),
                Decimal("19100000.00"),
                Decimal("19600000.00"),
                Decimal("20800000.00"),
                Decimal("19400000.00"),
                Decimal("17500000.00"),
                Decimal("18000000.00"),
                Decimal("18400000.00"),
                Decimal("17800000.00"),
                Decimal("18900000.00"),
                Decimal("19500000.00"),
            )
            fnb_daily_out = (
                Decimal("112000000.00"),
                Decimal("114500000.00"),
                Decimal("110500000.00"),
                Decimal("113000000.00"),
                Decimal("115000000.00"),
                Decimal("111500000.00"),
                Decimal("108500000.00"),
                Decimal("112500000.00"),
                Decimal("113500000.00"),
                Decimal("111000000.00"),
                Decimal("112000000.00"),
                Decimal("19000000.00"),
                Decimal("22400000.00"),
                Decimal("21800000.00"),
                Decimal("22000000.00"),
                Decimal("22900000.00"),
                Decimal("23400000.00"),
                Decimal("24500000.00"),
                Decimal("23100000.00"),
                Decimal("21400000.00"),
                Decimal("21800000.00"),
                Decimal("22200000.00"),
                Decimal("21600000.00"),
                Decimal("22700000.00"),
                Decimal("23300000.00"),
            )
            for idx_d in range(dec_days_count):
                dec_day_specs.append((date(2026, 12, 7) + timedelta(days=idx_d), fnb_daily_in[idx_d], fnb_daily_out[idx_d]))
        elif unit_id == "bu_02_retail":
            # Skenario krisis kas Ritel: pelunasan bertahap persediaan & utang pemasok besar -> runway < 10 hari (merah).
            rtl_daily_in = (
                Decimal("41200000.00"),
                Decimal("42600000.00"),
                Decimal("40800000.00"),
                Decimal("43100000.00"),
                Decimal("44500000.00"),
                Decimal("45800000.00"),
                Decimal("42900000.00"),
                Decimal("41500000.00"),
                Decimal("40900000.00"),
                Decimal("42300000.00"),
                Decimal("41700000.00"),
                Decimal("42100000.00"),
                Decimal("43400000.00"),
                Decimal("41800000.00"),
                Decimal("40600000.00"),
                Decimal("42200000.00"),
                Decimal("41900000.00"),
                Decimal("43100000.00"),
                Decimal("44200000.00"),
                Decimal("45000000.00"),
                Decimal("42500000.00"),
                Decimal("41200000.00"),
                Decimal("42800000.00"),
                Decimal("43600000.00"),
                Decimal("44100000.00"),
            )
            rtl_daily_out = (
                Decimal("176000000.00"),
                Decimal("174500000.00"),
                Decimal("173000000.00"),
                Decimal("175500000.00"),
                Decimal("178000000.00"),
                Decimal("179000000.00"),
                Decimal("174000000.00"),
                Decimal("175000000.00"),
                Decimal("173500000.00"),
                Decimal("174500000.00"),
                Decimal("173000000.00"),
                Decimal("49000000.00"),
                Decimal("59400000.00"),
                Decimal("57800000.00"),
                Decimal("56600000.00"),
                Decimal("58200000.00"),
                Decimal("57900000.00"),
                Decimal("59100000.00"),
                Decimal("60200000.00"),
                Decimal("61000000.00"),
                Decimal("58500000.00"),
                Decimal("57200000.00"),
                Decimal("58800000.00"),
                Decimal("59600000.00"),
                Decimal("60100000.00"),
            )
            for idx_d in range(dec_days_count):
                dec_day_specs.append((date(2026, 12, 7) + timedelta(days=idx_d), rtl_daily_in[idx_d], rtl_daily_out[idx_d]))
        else:
            for idx_d in range(dec_days_count):
                d_in = _money(Decimal("25600000.00") + Decimal((idx_d % 3) * 900000))
                d_out = _money(d_in - Decimal("1250000.00"))
                dec_day_specs.append((date(2026, 12, 7) + timedelta(days=idx_d), d_in, d_out))

        dec_week_buckets: dict[date, list[tuple[date, Decimal, Decimal]]] = {}
        for day_dt, d_in, d_out in dec_day_specs:
            ws_dt = date(2026, 12, 7) + timedelta(days=((day_dt - date(2026, 12, 7)).days // 7) * 7)
            dec_week_buckets.setdefault(ws_dt, []).append((day_dt, d_in, d_out))

        dec_seq = 1
        for week_start_dt in sorted(dec_week_buckets):
            slice_days = dec_week_buckets[week_start_dt]
            w_in = Decimal("0.00")
            w_out = Decimal("0.00")
            w_max_out = Decimal("0.00")
            for day_dt, d_in, d_out in slice_days:
                w_in += d_in
                w_out += d_out
                w_max_out = max(w_max_out, d_out)
                generated_daily_rows.append(
                    {
                        "id": f"seed-{unit_id}-dec-{dec_seq}",
                        "entity_id": unit_id,
                        "date": day_dt.isoformat(),
                        "direction": "in",
                        "amount": f"{d_in:.2f}",
                    }
                )
                dec_seq += 1
                generated_daily_rows.append(
                    {
                        "id": f"seed-{unit_id}-dec-{dec_seq}",
                        "entity_id": unit_id,
                        "date": day_dt.isoformat(),
                        "direction": "out",
                        "amount": f"{d_out:.2f}",
                    }
                )
                dec_seq += 1
            w_net = _money(w_in - w_out)
            w_close = _money(dec_opening + w_net)
            # Untuk krisis kas Kuliner & Ritel, beban pelunasan pemasok sekali waktu tidak mendistorsi peak_daily_burn operasional.
            w_peak = hist_max_peak if unit_id in ("bu_01_fnb", "bu_02_retail") else min(w_max_out, hist_max_peak)
            w_runway = (w_close / w_peak).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            unit_weeks.append(
                {
                    "entity_id": unit_id,
                    "week_start_date": week_start_dt.isoformat(),
                    "period_id": "2026-12",
                    "data_status": "actual",
                    "opening_balance": dec_opening,
                    "cash_in": w_in,
                    "cash_out": w_out,
                    "net_cash": w_net,
                    "closing_balance": w_close,
                    "peak_daily_burn": w_peak,
                    "runway_days": w_runway,
                }
            )
            dec_opening = w_close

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
    if "TX-PPN-OUT" in plan:
        plan["TX-EBT"] = ebit
        plan["TX-PPH"] = tax
        plan["TX-RESERVE"] = tax
        plan["TX-TTC"] = _money(tax + (plan["TX-PPN-OUT"] - plan["TX-PPN-IN"]))
    if "GRP-1100" in plan:
        plan["GRP-2120"] = tax
        plan["GRP-3300"] = ni
        total_assets = _money(
            plan["GRP-1100"] + plan["GRP-1120"] + plan["GRP-1290"] + plan["GRP-1130"] + plan["GRP-1200"]
        )
        total_liab = _money(plan["GRP-2110"] + plan["GRP-2190"] + plan["GRP-2120"] + plan["GRP-2200"])
        plan["GRP-3200"] = _money(total_assets - total_liab - plan["GRP-3100"] - ni)
    return plan


def _split_coffee_branches_series(
    weeks_by_unit: dict[str, list[dict[str, Any]]],
    generated_daily_rows: list[dict[str, Any]],
    *,
    target_as_of: date = TARGET_AS_OF,
) -> tuple[dict[str, list[dict[str, Any]]], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Memecah arus kas harian/mingguan bu_04_coffee serta menyinkronkan krisis Cabang Selatan ke induk (Rp 0)."""
    ratio = Decimal("0.60")
    selatan_dec_in = (
        Decimal("5100000.00"),
        Decimal("5200000.00"),
        Decimal("5000000.00"),
        Decimal("5300000.00"),
        Decimal("5600000.00"),
        Decimal("5900000.00"),
        Decimal("5400000.00"),
        Decimal("4900000.00"),
        Decimal("5100000.00"),
        Decimal("5000000.00"),
        Decimal("5200000.00"),
        Decimal("5300000.00"),
        Decimal("6200000.00"),
        Decimal("5800000.00"),
        Decimal("5400000.00"),
        Decimal("5500000.00"),
        Decimal("5700000.00"),
        Decimal("5900000.00"),
        Decimal("6400000.00"),
        Decimal("6600000.00"),
        Decimal("6300000.00"),
        Decimal("5900000.00"),
        Decimal("5800000.00"),
        Decimal("6000000.00"),
        Decimal("6500000.00"),
    )
    selatan_dec_out = (
        Decimal("98000000.00"),
        Decimal("82000000.00"),
        Decimal("74000000.00"),
        Decimal("86000000.00"),
        Decimal("76000000.00"),
        Decimal("72000000.00"),
        Decimal("75000000.00"),
        Decimal("84000000.00"),
        Decimal("73000000.00"),
        Decimal("71000000.00"),
        Decimal("79000000.00"),
        Decimal("6600000.00"),
        Decimal("0.00"),
        Decimal("0.00"),
        Decimal("9200000.00"),
        Decimal("0.00"),
        Decimal("0.00"),
        Decimal("8400000.00"),
        Decimal("0.00"),
        Decimal("42000000.00"),
        Decimal("0.00"),
        Decimal("9000000.00"),
        Decimal("0.00"),
        Decimal("0.00"),
        Decimal("8600000.00"),
    )
    selatan_crisis_by_day: dict[str, dict[str, Decimal]] = {
        (date(2026, 12, 7) + timedelta(days=i)).isoformat(): {
            "in": selatan_dec_in[i],
            "out": selatan_dec_out[i],
        }
        for i in range(len(selatan_dec_in))
    }

    branch_daily: list[dict[str, Any]] = []
    updated_parent_daily: list[dict[str, Any]] = []
    daily_by_entity: dict[str, dict[str, dict[str, Decimal]]] = {
        "bu_04_coffee_pusat": {},
        "bu_04_coffee_selatan": {},
        "bu_04_coffee": {},
    }
    dec_crisis_start = "2026-12-07"
    coffee_rows = [r for r in generated_daily_rows if r["entity_id"] == "bu_04_coffee"]
    coffee_by_date: dict[str, dict[str, Decimal]] = {}
    for row in coffee_rows:
        day_str = row["date"]
        d_bkt = coffee_by_date.setdefault(day_str, {"in": Decimal("0.00"), "out": Decimal("0.00")})
        d_bkt[row["direction"]] += _money(row["amount"])

    parent_seq = 1
    for day_str in sorted(coffee_by_date):
        base_in = coffee_by_date[day_str]["in"]
        base_out = coffee_by_date[day_str]["out"]
        if day_str < dec_crisis_start:
            p_in = _money(base_in * ratio)
            s_in = _money(base_in - p_in)
            p_out = _money(base_out * ratio)
            s_out = _money(base_out - p_out)
        else:
            p_in = _money(base_in * ratio)
            p_out = _money(base_out * ratio)
            s_in = selatan_crisis_by_day[day_str]["in"]
            s_out = selatan_crisis_by_day[day_str]["out"]

        par_in = _money(p_in + s_in)
        par_out = _money(p_out + s_out)

        for bid, b_in, b_out in (
            ("bu_04_coffee_pusat", p_in, p_out),
            ("bu_04_coffee_selatan", s_in, s_out),
        ):
            daily_by_entity[bid][day_str] = {"in": b_in, "out": b_out}
            branch_daily.append(
                {
                    "id": f"seed-{bid}-{parent_seq}-in",
                    "entity_id": bid,
                    "date": day_str,
                    "direction": "in",
                    "amount": f"{b_in:.2f}",
                }
            )
            if b_out > Decimal("0.00"):
                branch_daily.append(
                    {
                        "id": f"seed-{bid}-{parent_seq}-out",
                        "entity_id": bid,
                        "date": day_str,
                        "direction": "out",
                        "amount": f"{b_out:.2f}",
                    }
                )
        daily_by_entity["bu_04_coffee"][day_str] = {"in": par_in, "out": par_out}
        updated_parent_daily.append(
            {
                "id": f"seed-bu_04_coffee-{parent_seq}-in",
                "entity_id": "bu_04_coffee",
                "date": day_str,
                "direction": "in",
                "amount": f"{par_in:.2f}",
            }
        )
        if par_out > Decimal("0.00"):
            updated_parent_daily.append(
                {
                    "id": f"seed-bu_04_coffee-{parent_seq}-out",
                    "entity_id": "bu_04_coffee",
                    "date": day_str,
                    "direction": "out",
                    "amount": f"{par_out:.2f}",
                }
            )
        parent_seq += 1

    coffee_weeks = weeks_by_unit["bu_04_coffee"]
    open_p = _money(coffee_weeks[0]["opening_balance"] * ratio)
    open_s = _money(coffee_weeks[0]["opening_balance"] - open_p)
    bal_by_entity = {
        "bu_04_coffee_pusat": open_p,
        "bu_04_coffee_selatan": open_s,
        "bu_04_coffee": coffee_weeks[0]["opening_balance"],
    }
    branch_weeks: dict[str, list[dict[str, Any]]] = {
        "bu_04_coffee_pusat": [],
        "bu_04_coffee_selatan": [],
    }
    updated_parent_weeks: list[dict[str, Any]] = []
    for idx, wk in enumerate(coffee_weeks):
        ws = date.fromisoformat(wk["week_start_date"])
        if idx + 1 < len(coffee_weeks):
            next_ws = date.fromisoformat(coffee_weeks[idx + 1]["week_start_date"])
            we = min(ws + timedelta(days=6), next_ws - timedelta(days=1))
        else:
            we = min(ws + timedelta(days=6), target_as_of)

        peak_p = _money(wk["peak_daily_burn"] * ratio)
        peak_s = _money(wk["peak_daily_burn"] - peak_p)
        peak_par = _money(peak_p + peak_s)
        for bid, peak in (
            ("bu_04_coffee_pusat", peak_p),
            ("bu_04_coffee_selatan", peak_s),
        ):
            b_open = bal_by_entity[bid]
            w_in = Decimal("0.00")
            w_out = Decimal("0.00")
            cur = ws
            while cur <= we:
                bkt = daily_by_entity[bid].get(cur.isoformat(), {"in": Decimal("0.00"), "out": Decimal("0.00")})
                w_in += bkt["in"]
                w_out += bkt["out"]
                cur += timedelta(days=1)
            w_in = _money(w_in)
            w_out = _money(w_out)
            w_net = _money(w_in - w_out)
            w_close = _money(b_open + w_net)
            runway = _money(w_close / peak) if peak > Decimal("0.00") else Decimal("0.00")
            branch_weeks[bid].append(
                {
                    "entity_id": bid,
                    "week_start_date": wk["week_start_date"],
                    "period_id": wk["period_id"],
                    "opening_balance": b_open,
                    "cash_in": w_in,
                    "cash_out": w_out,
                    "net_cash": w_net,
                    "closing_balance": w_close,
                    "peak_daily_burn": peak,
                    "runway_days": runway,
                    "data_status": "actual",
                }
            )
            bal_by_entity[bid] = w_close

        p_wk = branch_weeks["bu_04_coffee_pusat"][-1]
        s_wk = branch_weeks["bu_04_coffee_selatan"][-1]
        par_open = bal_by_entity["bu_04_coffee"]
        par_in_w = _money(p_wk["cash_in"] + s_wk["cash_in"])
        par_out_w = _money(p_wk["cash_out"] + s_wk["cash_out"])
        par_net_w = _money(par_in_w - par_out_w)
        par_close_w = _money(par_open + par_net_w)
        par_runway = (par_close_w / peak_par).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if peak_par > Decimal("0.00") else Decimal("0.00")
        updated_parent_weeks.append(
            {
                "entity_id": "bu_04_coffee",
                "week_start_date": wk["week_start_date"],
                "period_id": wk["period_id"],
                "data_status": "actual",
                "opening_balance": par_open,
                "cash_in": par_in_w,
                "cash_out": par_out_w,
                "net_cash": par_net_w,
                "closing_balance": par_close_w,
                "peak_daily_burn": peak_par,
                "runway_days": par_runway,
            }
        )
        bal_by_entity["bu_04_coffee"] = par_close_w

    return branch_weeks, branch_daily, updated_parent_weeks, updated_parent_daily


def _split_coffee_monthly_books(
    coffee_months: dict[str, dict[str, Decimal]],
    branch_weeks: dict[str, list[dict[str, Any]]],
) -> dict[str, dict[str, dict[str, Decimal]]]:
    """Memecah buku bulanan bu_04_coffee menjadi Pusat (60%, full_5_fat) dan Selatan (40% residual, pnl_cash_only)."""
    ratio = Decimal("0.60")
    pusat_books: dict[str, dict[str, Decimal]] = {}
    selatan_books: dict[str, dict[str, Decimal]] = {}

    weeks_by_bp: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for bid in BRANCH_IDS:
        for wk in branch_weeks[bid]:
            weeks_by_bp.setdefault((bid, wk["period_id"]), []).append(wk)

    for month_num in range(1, 13):
        pid = f"2026-{month_num:02d}"
        c = coffee_months[pid]
        p_wks = weeks_by_bp[("bu_04_coffee_pusat", pid)]
        s_wks = weeks_by_bp[("bu_04_coffee_selatan", pid)]

        p_cf_begin = p_wks[0]["opening_balance"]
        p_cf_end = p_wks[-1]["closing_balance"]
        p_cf_net = _money(p_cf_end - p_cf_begin)
        p_peak = max(w["peak_daily_burn"] for w in p_wks)

        s_cf_begin = s_wks[0]["opening_balance"]
        s_cf_end = s_wks[-1]["closing_balance"]
        s_cf_net = _money(s_cf_end - s_cf_begin)
        s_peak = max(w["peak_daily_burn"] for w in s_wks)

        p_rev = _money(c["GRP-4100"] * ratio)
        p_cogs = _money(c["GRP-5100"] * ratio)
        p_op61 = _money(c["GRP-6100"] * ratio)
        p_op62 = _money(c["GRP-6200"] * ratio)
        p_op63 = _money(c["GRP-6300"] * ratio)
        p_op64 = _money(c["GRP-6400"] * ratio)
        p_opex = _money(p_op61 + p_op62 + p_op63 + p_op64)
        p_ebit = _money(p_rev - p_cogs - p_opex)
        p_tax = _money(c["GRP-7100"] * ratio)
        p_ni = _money(p_ebit - p_tax)

        p_cfi = _money(c["CF-CFI"] * ratio)
        p_cff = _money(c["CF-CFF"] * ratio)
        p_cfo = _money(p_cf_net - p_cfi - p_cff)

        p_ppn_out = _money(c["TX-PPN-OUT"] * ratio)
        p_ppn_in = _money(c["TX-PPN-IN"] * ratio)
        p_ppn_net = _money(p_ppn_out - p_ppn_in)
        p_ttc = _money(p_tax + p_ppn_net)

        p_total_assets = _money(c["_total_assets"] * ratio)
        p_ar = _money(c["GRP-1120"] * ratio)
        p_inv = _money(c["GRP-1130"] * ratio)
        p_fa = _money(p_total_assets - p_cf_end - p_ar - p_inv)
        p_ap = _money(c["GRP-2110"] * ratio)
        p_tax_pay = p_tax
        p_ltd = _money(c["GRP-2200"] * ratio)
        p_tl = _money(p_ap + p_tax_pay + p_ltd)
        p_cap = _money(c["GRP-3100"] * ratio)
        p_re = _money(p_total_assets - p_tl - p_cap - p_ni)

        pusat_books[pid] = {
            "GRP-4100": p_rev,
            "GRP-4900": Decimal("0.00"),
            "GRP-5100": p_cogs,
            "GRP-5900": Decimal("0.00"),
            "GRP-6100": p_op61,
            "GRP-6200": p_op62,
            "GRP-6300": p_op63,
            "GRP-6400": p_op64,
            "GRP-6900": Decimal("0.00"),
            "GRP-7100": p_tax,
            "GRP-1100": p_cf_end,
            "GRP-1120": p_ar,
            "GRP-1290": Decimal("0.00"),
            "GRP-1130": p_inv,
            "GRP-1200": p_fa,
            "GRP-2110": p_ap,
            "GRP-2190": Decimal("0.00"),
            "GRP-2120": p_tax_pay,
            "GRP-2200": p_ltd,
            "GRP-3100": p_cap,
            "GRP-3200": p_re,
            "GRP-3300": p_ni,
            "CF-CFO": p_cfo,
            "CF-CFI": p_cfi,
            "CF-CFF": p_cff,
            "CF-TAXWC": _money(p_cfo - p_ni - p_op63),
            "TX-EBT": p_ebit,
            "TX-PPH": p_tax,
            "TX-RESERVE": p_tax,
            "TX-PPN-OUT": p_ppn_out,
            "TX-PPN-IN": p_ppn_in,
            "TX-TTC": p_ttc,
            "_cf_begin": p_cf_begin,
            "_cf_end": p_cf_end,
            "_cf_net": p_cf_net,
            "_peak_burn": p_peak,
            "_total_assets": p_total_assets,
            "_total_rev": p_rev,
            "_net_income": p_ni,
        }

        s_rev = _money(c["GRP-4100"] - p_rev)
        s_cogs = _money(c["GRP-5100"] - p_cogs)
        s_op61 = _money(c["GRP-6100"] - p_op61)
        s_op62 = _money(c["GRP-6200"] - p_op62)
        s_op63 = _money(c["GRP-6300"] - p_op63)
        s_op64 = _money(c["GRP-6400"] - p_op64)
        s_opex = _money(s_op61 + s_op62 + s_op63 + s_op64)
        s_ebit = _money(s_rev - s_cogs - s_opex)
        s_tax = _money(c["GRP-7100"] - p_tax)
        s_ni = _money(s_ebit - s_tax)
        s_cfi = _money(c["CF-CFI"] - p_cfi)
        s_cff = _money(c["CF-CFF"] - p_cff)
        s_cfo = _money(s_cf_net - s_cfi - s_cff)

        selatan_books[pid] = {
            "GRP-4100": s_rev,
            "GRP-4900": Decimal("0.00"),
            "GRP-5100": s_cogs,
            "GRP-5900": Decimal("0.00"),
            "GRP-6100": s_op61,
            "GRP-6200": s_op62,
            "GRP-6300": s_op63,
            "GRP-6400": s_op64,
            "GRP-6900": Decimal("0.00"),
            "GRP-7100": s_tax,
            "CF-CFO": s_cfo,
            "CF-CFI": s_cfi,
            "CF-CFF": s_cff,
            "CF-TAXWC": _money(s_cfo - s_ni - s_op63),
            "_cf_begin": s_cf_begin,
            "_cf_end": s_cf_end,
            "_cf_net": s_cf_net,
            "_peak_burn": s_peak,
            "_total_assets": Decimal("0.00"),
            "_total_rev": s_rev,
            "_net_income": s_ni,
            "_open_ap_ref": _money(c["GRP-2110"] - p_ap),
        }

    return {"bu_04_coffee_pusat": pusat_books, "bu_04_coffee_selatan": selatan_books}


def seed_verifat_2026(
    *,
    root: Path = ROOT,
    db_path: Path | None = None,
    export_companion_artifacts: bool = True,
    target_as_of: date = TARGET_AS_OF,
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
    config_root = _demo_config_root(root)

    profiles: dict[str, dict[str, Any]] = {}
    coa_maps: dict[str, dict[str, Any]] = {}
    coa_by_group: dict[str, dict[str, dict[str, Any]]] = {}

    conn = duckdb.connect(str(target_db))
    try:
        for entity_id in ALL_ENTITY_IDS:
            folder = config_root / "entities" / entity_id
            profile = json.loads((folder / "unit_driver_profile.json").read_text(encoding="utf-8-sig"))
            coa_map = json.loads((folder / "group_coa_map.json").read_text(encoding="utf-8-sig"))
            profiles[entity_id] = profile
            coa_maps[entity_id] = coa_map
            coa_by_group[entity_id] = {m["group_account_code"]: m for m in coa_map["mappings"]}

            upsert_dim_coa_map(conn, coa_map)
            upsert_dim_entity(
                conn,
                {
                    "entity_id": profile["entity_id"],
                    "company_id": profile["company_id"],
                    "entity_name": profile["entity_name"],
                    "sector": profile["sector"],
                    "currency_code": profile["currency_code"],
                    "entity_level": profile.get("entity_level", "unit"),
                    "parent_entity_id": profile.get("parent_entity_id"),
                    "reporting_scope": profile.get("reporting_scope", "full_5_fat"),
                    "config_version": profile["lifecycle"]["version"],
                    "config_sha256": canonical_sha256(profile, exclude_key=None),
                },
            )
    finally:
        conn.close()

    weeks_by_unit, generated_daily_rows, continuity_report = _build_weekly_and_daily_series(
        snapshot,
        existing_daily,
        target_as_of=target_as_of,
    )
    branch_weeks, branch_daily_rows, updated_coffee_weeks, updated_coffee_daily = _split_coffee_branches_series(
        weeks_by_unit,
        generated_daily_rows,
        target_as_of=target_as_of,
    )
    weeks_by_unit["bu_04_coffee"] = updated_coffee_weeks
    generated_daily_rows = [r for r in generated_daily_rows if r["entity_id"] != "bu_04_coffee"]
    generated_daily_rows.extend(updated_coffee_daily)
    weeks_by_unit.update(branch_weeks)
    generated_daily_rows.extend(branch_daily_rows)

    monthly_books = _build_monthly_financials(weeks_by_unit, snapshot)
    monthly_books.update(_split_coffee_monthly_books(monthly_books["bu_04_coffee"], branch_weeks))

    for unit_id in ALL_ENTITY_IDS:
        is_pnl_cash_only = profiles[unit_id].get("reporting_scope", "full_5_fat") == "pnl_cash_only"
        entity_meta = {
            "entity_id": unit_id,
            "company_id": COMPANY_ID,
            "entity_name": profiles[unit_id]["entity_name"],
            "sector": profiles[unit_id]["sector"],
            "currency_code": "IDR",
            "entity_level": profiles[unit_id].get("entity_level", "unit"),
            "parent_entity_id": profiles[unit_id].get("parent_entity_id"),
            "reporting_scope": profiles[unit_id].get("reporting_scope", "full_5_fat"),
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
                jan_out = _money(
                    jan_in - max(Decimal("4800000.00") if is_pnl_cash_only else Decimal("12000000.00"), values["_cf_net"])
                )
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
            tax_ev = [] if is_pnl_cash_only else _make_tax_evidence(unit_id, period_id, values)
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

            spend_vals = (
                {**values, "GRP-2110": values.get("_open_ap_ref", Decimal("0.00"))}
                if "GRP-2110" not in values
                else values
            )
            spend_rows = _make_spend_rows(unit_id, period_id, spend_vals, snapshot)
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
                proj_out = _money(
                    proj_in
                    - max(Decimal("4800000.00") if is_pnl_cash_only else Decimal("12000000.00"), ref_actual["_cf_net"])
                )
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
    ic_rules = json.loads((config_root / "group" / "intercompany_rules.json").read_text(encoding="utf-8-sig"))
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

    ensure_fact_ar_invoices_seeded(target_db)

    companion_paths: dict[str, str] = {}
    if export_companion_artifacts:
        companion_csv = target_db.parent / "daily_transactions_2026_full.csv"
        all_daily = sorted(
            [*generated_daily_rows, *existing_daily],
            key=lambda r: (r["date"], r["entity_id"], r["direction"], r["id"]),
        )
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
        existing_ap = list(snapshot.get("credit_purchases", []))
        existing_ap_keys = {(r.get("entity_id"), r.get("invoice_id")) for r in existing_ap}
        for extra_ap in EXTRA_DEC_AP_INVOICES:
            if (extra_ap["entity_id"], extra_ap["invoice_id"]) not in existing_ap_keys:
                existing_ap.append(dict(extra_ap))
        companion_snap.write_text(
            json.dumps(
                {
                    "database": target_db.name,
                    "as_of": target_as_of.isoformat(),
                    "weeks": full_weeks,
                    "spend": snapshot.get("spend", []),
                    "credit_purchases": existing_ap,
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


SEED_FACT_AR_INVOICES: tuple[tuple[str, str, str, str, str, str, str], ...] = (
    ("bu_01_fnb", "AR-FNB-2026-101", "PT Katering Korporat Nusantara", "2026-11-28", "2026-12-18", "42500000.00", "0.00"),
    ("bu_01_fnb", "AR-FNB-2026-102", "Hotel Bintang Timur", "2026-11-01", "2026-11-25", "28400000.00", "0.00"),
    ("bu_01_fnb", "AR-FNB-2026-103", "Koperasi Karyawan Mandiri", "2026-09-20", "2026-10-20", "16200000.00", "0.00"),
    ("bu_02_retail", "AR-RTL-2026-201", "CV Distribusi Retail Prima", "2026-11-25", "2026-12-20", "64000000.00", "0.00"),
    ("bu_02_retail", "AR-RTL-2026-202", "PT Jaringan Toko Sejahtera", "2026-10-28", "2026-11-18", "37500000.00", "12500000.00"),
    ("bu_02_retail", "AR-RTL-2026-203", "UD Sumber Makmur", "2026-08-15", "2026-09-14", "19800000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-301", "PT Teknologi Integrasi Asia", "2026-11-20", "2026-12-15", "78000000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-302", "PT Logistik Cepat Bersama", "2026-10-10", "2026-11-09", "45000000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-303", "CV Mitra Solusi Bisnis", "2026-07-20", "2026-08-20", "22500000.00", "0.00"),
)


def ensure_fact_ar_invoices_seeded(
    db_path: Path,
    *,
    company_id: str = COMPANY_ID,
    as_of: date = date(2026, 12, 6),
) -> int:
    """Membuat tabel fact_ar_invoices secara idempoten dan mengisi 9 faktur klien 2026 deterministik."""
    target = Path(db_path)
    if not target.is_file():
        raise FileNotFoundError(f"Berkas DuckDB tidak ditemukan: {target}")

    conn = duckdb.connect(str(target))
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS fact_ar_invoices (
                company_id              VARCHAR NOT NULL,
                entity_id               VARCHAR NOT NULL,
                invoice_number          VARCHAR NOT NULL,
                client_group            VARCHAR NOT NULL,
                issue_date              DATE NOT NULL,
                due_date                DATE NOT NULL,
                amount_decimal          DECIMAL(18, 2) NOT NULL CHECK (amount_decimal >= 0.00),
                status                  VARCHAR NOT NULL CHECK (status IN ('open', 'overdue', 'paid')),
                ingestion_run_id        VARCHAR NOT NULL,
                PRIMARY KEY (company_id, entity_id, invoice_number),
                FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id),
                FOREIGN KEY (ingestion_run_id) REFERENCES meta_ingestion_runs(ingestion_run_id)
            )
            """
        )
        known_entities = {
            str(r[0]) for r in conn.execute("SELECT entity_id FROM dim_entity WHERE company_id = ?", [company_id]).fetchall()
        }
        inserted_units: set[str] = set()
        for ent_id, inv_no, client_group, issue_s, due_s, amount_s, paid_s in SEED_FACT_AR_INVOICES:
            if ent_id not in known_entities:
                continue
            run_id = f"ar_seed_2026_{ent_id}"
            if ent_id not in inserted_units:
                sha = hashlib.sha256(f"{company_id}:{ent_id}:fact_ar_invoices:2026".encode()).hexdigest()
                conn.execute(
                    """
                    INSERT INTO meta_ingestion_runs (
                        ingestion_run_id, idempotency_key, company_id, entity_id,
                        source_domain, period_id, source_uri, source_sha256,
                        pandera_status, row_count_loaded, row_count_quarantined, provisional_flag
                    )
                    VALUES (?, ?, ?, ?, 'spend_ap', '2026-12', ?, ?, 'passed', 3, 0, FALSE)
                    ON CONFLICT (ingestion_run_id) DO NOTHING
                    """,
                    [run_id, f"idem_{run_id}", company_id, ent_id, f"seed://fact_ar_invoices/{ent_id}", sha],
                )
                inserted_units.add(ent_id)
            outstanding = max(Decimal("0.00"), Decimal(amount_s) - Decimal(paid_s)).quantize(Decimal("0.01"))
            due_dt = date.fromisoformat(due_s)
            status = "paid" if outstanding == Decimal("0.00") else ("overdue" if due_dt < as_of else "open")
            conn.execute(
                """
                INSERT INTO fact_ar_invoices (
                    company_id, entity_id, invoice_number, client_group,
                    issue_date, due_date, amount_decimal, status, ingestion_run_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (company_id, entity_id, invoice_number) DO NOTHING
                """,
                [company_id, ent_id, inv_no, client_group, date.fromisoformat(issue_s), due_dt, outstanding, status, run_id],
            )
        total = int(
            conn.execute("SELECT COUNT(*) FROM fact_ar_invoices WHERE company_id = ?", [company_id]).fetchone()[0]
        )
        conn.execute("CHECKPOINT")
        return total
    finally:
        conn.close()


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
