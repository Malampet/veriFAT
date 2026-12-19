"""Klien WhatsApp satu arah (GoWA) berparameter multi-entitas untuk veriFAT (approved).

Fitur pengamanan dan tata letak:
1. Tiga format utama terpisah tanpa tumpang tindih: Harian (daily), Mingguan (weekly), dan Bulanan (monthly),
   ditambah opsi ringkasan Triwulanan (quarterly) dan Tahunan (annual) atau konsolidasi grup.
2. Format vertikal satu poin per baris tanpa karakter pipa (|), tanpa tanda pisah em/en dash, tanpa emoji.
3. Fail-closed PII guard: menolak pengiriman jika terdeteksi nomor telepon, rekening, NPWP, NIK, atau email mentah.
4. Idempoten anti-spam: mencatat bukti kirim terpisah per siklus dan penerima pada state/wa_delivery_receipts.json.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime
from contextlib import contextmanager
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from engine.pii_guard import assert_pii_safe  # noqa: E402

DEFAULT_ENV_PATH = VERIFAT_ROOT / "whatsapp_gateway" / ".env"
DEFAULT_RECEIPTS_PATH = VERIFAT_ROOT / "state" / "wa_delivery_receipts.json"

DAY_NAMES_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
MONTH_NAMES_ID = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember",
}


def load_env_file(env_path: Path = DEFAULT_ENV_PATH) -> dict[str, str]:
    """Membaca berkas .env lokal tanpa ketergantungan paket eksternal."""
    config: dict[str, str] = {}
    if not env_path.exists():
        return config
    for line in env_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, val = stripped.split("=", 1)
        config[key.strip()] = val.strip().strip('"').strip("'")
    return config


def _format_idr(value: float | int | Decimal, signed: bool = False) -> str:
    dec = Decimal(str(value)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    num = int(dec)
    prefix = "+" if (signed and num > 0) else ("-" if num < 0 else "")
    return f"{prefix}Rp{abs(num):,}".replace(",", ".")


def _format_compact_idr(value: float | int | Decimal, signed: bool = False) -> str:
    dec = Decimal(str(value))
    abs_val = abs(dec)
    prefix = "+" if (signed and dec > 0) else ("-" if dec < 0 else "")
    if abs_val >= Decimal("1000000000"):
        num = (abs_val / Decimal("1000000000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return f"{prefix}Rp{str(num).replace('.', ',')} M"
    if abs_val >= Decimal("1000000"):
        num = (abs_val / Decimal("1000000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return f"{prefix}Rp{str(num).replace('.', ',')} jt"
    return _format_idr(value, signed=signed)


def _format_date_long_id(iso_str: str) -> str:
    try:
        d = date.fromisoformat(iso_str[:10])
        return f"{DAY_NAMES_ID[d.weekday()]}, {d.day} {MONTH_NAMES_ID[d.month]} {d.year}"
    except Exception:
        return iso_str


def _format_date_short_id(iso_str: str) -> str:
    try:
        d = date.fromisoformat(iso_str[:10])
        return f"{d.day} {MONTH_NAMES_ID[d.month]} {d.year}"
    except Exception:
        return iso_str


def _fmt_pct(pct_val: float, signed: bool = True) -> str:
    sign = "+" if (signed and pct_val > 0) else ""
    return f"{sign}{pct_val:.1f}%".replace(".", ",")


def _fmt_dec_id(val: float | int | Decimal, decimals: int = 1) -> str:
    return f"{float(val):.{decimals}f}".replace(".", ",")


def _assert_clean_wa_layout(message: str, context: str) -> None:
    """Memastikan pesan mematuhi aturan vertikal murni: tanpa pipa, tanpa em/en dash, dan lolos PII guard."""
    if "|" in message:
        raise ValueError(f"Pesan WhatsApp dilarang mengandung karakter pipa '|' pada {context}.")
    if "\u2014" in message or "\u2013" in message:
        raise ValueError(f"Pesan WhatsApp dilarang mengandung tanda pisah em/en dash pada {context}.")
    if re.search("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u20E3]", message):
        raise ValueError(f"Pesan WhatsApp mengandung emoji pada {context}.")
    assert_pii_safe(message, context=context)


def _monthly_period(payload: dict[str, Any]) -> str:
    periods = set()
    if payload.get("period_id"):
        periods.add(date.fromisoformat(str(payload["period_id"]) + "-01").strftime("%Y-%m"))
    if payload.get("as_of"):
        periods.add(date.fromisoformat(payload["as_of"]).strftime("%Y-%m"))
    if payload.get("period_label"):
        label = str(payload["period_label"]).strip()
        label_parts = label.split()
        if len(label_parts) == 2 and label_parts[0].capitalize() in MONTH_NAMES_ID.values():
            month = next(n for n, name in MONTH_NAMES_ID.items() if name == label_parts[0].capitalize())
            periods.add(date(int(label_parts[1]), month, 1).strftime("%Y-%m"))
        else:
            periods.add(date.fromisoformat(label + "-01").strftime("%Y-%m"))
    if len(periods) != 1:
        raise ValueError("Periode bulanan belum tersedia atau saling berbeda.")
    return periods.pop()


def _check_digest_scope(cadence: str, *sources: dict[str, Any] | None) -> None:
    payloads = [p for p in sources if p is not None]
    if not payloads:
        raise ValueError("Ringkasan memerlukan data sumber.")
    for key in ("company_id", "entity_id", "entity_name"):
        labels = {str(p.get(key) or "").strip().casefold() for p in payloads}
        if len(labels) > 1:
            raise ValueError(f"{key} pada masukan ringkasan berbeda atau belum diisi.")
    if not (payloads[0].get("entity_id") or payloads[0].get("entity_name")):
        raise ValueError("Identitas unit wajib dicantumkan pada masukan ringkasan.")
    if cadence == "monthly":
        periods = {_monthly_period(p) for p in payloads}
        dates = {p["as_of"] for p in payloads if p.get("as_of")}
        if len(dates) > 1:
            raise ValueError("Tanggal kas dan belanja pada ringkasan bulanan berbeda.")
    else:
        periods = {date.fromisoformat(p.get("as_of") or "") for p in payloads}
    if len(periods) != 1:
        raise ValueError("Tanggal atau periode masukan ringkasan berbeda.")
    if cadence == "weekly":
        intervals = {(date.fromisoformat(p["weekly"]["period_start"]), date.fromisoformat(p["weekly"]["period_end"]))
                     for p in payloads}
        if len(intervals) != 1:
            raise ValueError("Rentang minggu pada masukan ringkasan berbeda.")
        start, end = intervals.pop()
        if start > end or end != next(iter(periods)):
            raise ValueError("Rentang minggu tidak sesuai tanggal penutupan.")


def format_daily_digest(
    spend_payload: dict[str, Any] | None,
    treasury_payload: dict[str, Any] | None,
    *,
    entity_name: str = "VERIFAT FINANCE",
    bank_label: str = "Bank Operasional",
) -> str:
    """Format HARIAN vertikal murni (tanpa pipa, tanpa YTD, tanpa Open AP, tanpa Ketahanan Kas)."""
    _check_digest_scope("daily", treasury_payload, spend_payload)
    ref_date = (treasury_payload or spend_payload)["as_of"]
    resolved_entity = (
        (treasury_payload or {}).get("entity_name")
        or (spend_payload or {}).get("entity_name")
        or (treasury_payload or spend_payload)["entity_id"]
    )
    resolved_bank = (treasury_payload or {}).get("liquidity", {}).get("bank_name") or bank_label
    lines: list[str] = [
        f"*LAPORAN HARIAN FINANCE: {str(resolved_entity).upper()}*",
        _format_date_long_id(ref_date),
        "",
    ]

    if treasury_payload:
        liq = treasury_payload["liquidity"]
        d_tr = treasury_payload["daily"]
        lines.extend(
            [
                "*1. Cashflow dan Posisi Kas*",
                f"- Kas Masuk: {_format_idr(d_tr['cash_in'])}",
                f"- Kas Keluar: {_format_idr(d_tr['cash_out'])}",
                f"- Arus Kas Bersih: {_format_idr(d_tr['net_cashflow'], signed=True)}",
            ]
        )
        if abs(Decimal(str(d_tr.get("internal_transit", 0)))) > 0:
            lines.append(f"- Transit Antar-Buku: {_format_idr(d_tr['internal_transit'], signed=True)}")
        lines.extend(
            [
                f"- Saldo Akhir {resolved_bank} ({liq['bank_account_mask']}): {_format_idr(liq['closing_bank'])}",
                f"- Saldo Akhir Buku Kas Tunai: {_format_idr(liq['closing_kas'])}",
                f"- Total Kas Likuid: {_format_idr(liq['total_liquid_cash'])}",
            ]
        )
        for warn in d_tr.get("active_warnings", []):
            lines.append(f"- Peringatan: {warn}")
        lines.append("")

    if spend_payload:
        d_sp = spend_payload["daily"]
        lines.append("*2. Belanja Operasional dan Bahan Baku*")
        if d_sp.get("tx_count") is None:
            lines.append("- Jumlah nota belanja belum tersedia.")
        elif d_sp["tx_count"] == 0:
            last_dt_raw = d_sp.get("latest_available_date") or "-"
            last_dt = _format_date_short_id(last_dt_raw) if last_dt_raw != "-" else "-"
            lines.append(f"- Belum ada nota belanja tercatat pada tanggal ini (nota terakhir: {last_dt})")
        else:
            lines.extend(
                [
                    f"- Total Belanja: {_format_idr(d_sp['total_spend'])}",
                    f"- Belanja Kontan: {_format_idr(d_sp['kontan'])}",
                    f"- Belanja Tempo: {_format_idr(d_sp['tempo'])}",
                ]
            )
            if "gas" in d_sp and Decimal(str(d_sp["gas"])) > 0:
                lines.append(f"- Belanja Utilitas/Gas: {_format_idr(d_sp['gas'])}")
        lines.append("")
        lines.append("*3. Kenaikan Harga Beli (>5% vs Pembelian Sebelumnya)*")
        provided = d_sp.get("top_rises")
        top_rises = []
        for item in provided or []:
            previous, current = Decimal(str(item["price_prev"])), Decimal(str(item["price_today"]))
            if previous > 0 and current > previous * Decimal("1.05"):
                top_rises.append((item, (current - previous) / previous * 100))
        if provided is None:
            lines.append("- Data perubahan harga belum tersedia.")
        elif not top_rises:
            lines.append("- Harga beli harian stabil (tidak ada kenaikan di atas 5%)")
        else:
            for idx, (item, pct) in enumerate(top_rises[:3], 1):
                lines.append(f"{idx}. {item['item']} ({item['satuan']})")
                lines.append(
                    f"   {_format_idr(item['price_prev'])} naik ke {_format_idr(item['price_today'])} "
                    f"({_fmt_pct(pct)} vs {item['prev_label']})"
                )
                lines.append(f"   Dampak hari ini: {_format_idr(item['daily_cost_impact'], signed=True)}")

    message = "\n".join(lines).strip()
    _assert_clean_wa_layout(message, context="pesan_whatsapp_harian")
    return message


def format_weekly_finance_digest(
    spend_payload: dict[str, Any] | None,
    treasury_payload: dict[str, Any] | None,
    *,
    entity_name: str = "VERIFAT FINANCE",
) -> str:
    """Format MINGGUAN vertikal murni (tanpa pipa, tanpa Ketahanan Kas, AP >21 hari terpisah)."""
    _check_digest_scope("weekly", treasury_payload, spend_payload)
    w_src = (treasury_payload or {}).get("weekly") or (spend_payload or {}).get("weekly") or {}
    p_start = _format_date_short_id(w_src.get("period_start", ""))
    p_end = _format_date_short_id(w_src.get("period_end", ""))
    resolved_entity = (
        (treasury_payload or {}).get("entity_name")
        or (spend_payload or {}).get("entity_name")
        or (treasury_payload or spend_payload)["entity_id"]
    )

    lines: list[str] = [
        f"*LAPORAN MINGGUAN FINANCE: {str(resolved_entity).upper()}*",
        f"Periode Evaluasi: {p_start} s.d. {p_end}",
        "",
    ]

    if treasury_payload:
        liq = treasury_payload["liquidity"]
        w_tr = treasury_payload["weekly"]
        proj = w_tr["projection_13w"]
        delay_label = proj.get("ar_delay_10d", {}).get("label", "Piutang Mundur 10 Hari")
        lines.extend(
            [
                "*1. Cashflow dan Proyeksi 13 Minggu*",
                f"- Kas Masuk: {_format_idr(w_tr['cash_in'])}",
                f"- Kas Keluar: {_format_idr(w_tr['cash_out'])}",
                f"- Arus Kas Bersih: {_format_idr(w_tr['net_cashflow'], signed=True)}",
                f"- Total Kas Likuid Akhir Pekan: {_format_idr(liq['total_liquid_cash'])}",
                f"- Titik Terendah 13 Minggu (Skenario Dasar): {_format_compact_idr(proj['base']['min_balance'])} pada Minggu ke-{proj['base']['min_week']}",
                f"- Titik Terendah 13 Minggu ({delay_label}): {_format_compact_idr(proj['ar_delay_10d']['min_balance'])} pada Minggu ke-{proj['ar_delay_10d']['min_week']}",
                f"- Disiplin Cash Opname: Klop {w_tr['opname_compliant_days']} dari {w_tr['opname_recorded_days']} hari tercatat",
                "",
            ]
        )

    if spend_payload:
        w_sp = spend_payload["weekly"]
        ap_act = w_sp["ap_active"]
        ap_old = w_sp["ap_stale_gt_21"]
        due, overdue, active, stale, future, total = (
            Decimal(str(v)) for v in (ap_act["due_0_7_days"], ap_act["overdue_1_21_days"],
                                       ap_act["total"], ap_old["total"], w_sp["ap_not_yet_due_gt_7"],
                                       w_sp["ap_total_recorded"])
        )
        if min(due, overdue, active, stale, future, total) < 0 or due + overdue != active or active + stale + future != total:
            raise ValueError("Rincian umur utang tidak cocok dengan total utang terbuka.")
        lines.extend(
            [
                "*2. Tagihan Pemasok*",
                f"- Total Tagihan Aktif Pekan Ini: {_format_idr(ap_act['total'])}",
                f"- Jatuh Tempo 0 s.d. 7 Hari ke Depan: {_format_idr(ap_act['due_0_7_days'])}",
                f"- Lewat Tempo 1 s.d. 21 Hari: {_format_idr(ap_act['overdue_1_21_days'])}",
                "- Rincian Pemasok Tagihan Aktif:",
            ]
        )
        for idx, sup in enumerate(ap_act["top_suppliers"], 1):
            lines.append(f"  {idx}. {sup['supplier']}: {_format_idr(sup['active_due'])}")
        if ap_act["other_supplier_count"] > 0:
            lines.append(
                f"  {len(ap_act['top_suppliers']) + 1}. {ap_act['other_supplier_count']} Pemasok Aktif Lainnya: "
                f"{_format_idr(ap_act['other_supplier_total'])}"
            )

        lines.append(
            f"- Akumulasi Nota Lama Lewat >21 Hari (Cek Pelunasan / Input Tgl Bayar): "
            f"{_format_idr(ap_old['total'])} ({ap_old['invoice_count']} nota)"
        )
        for idx, sup in enumerate(ap_old["top_suppliers"], 1):
            since = f" sejak {sup['oldest_month_label']}" if sup.get("oldest_month_label") else ""
            lines.append(f"  {idx}. {sup['supplier']}: {_format_idr(sup['overdue_gt_21'])} ({sup['invoice_count']} nota{since})")
        if ap_old["other_supplier_count"] > 0:
            lines.append(
                f"  {len(ap_old['top_suppliers']) + 1}. {ap_old['other_supplier_count']} Pemasok Lainnya: "
                f"{_format_idr(ap_old['other_supplier_total'])} ({ap_old['other_invoice_count']} nota)"
            )

        lines.extend(
            [
                f"- Tagihan Belum Jatuh Tempo (>7 Hari ke Depan): {_format_idr(w_sp['ap_not_yet_due_gt_7'])}",
                f"- Total Seluruh Open AP Tercatat: {_format_idr(w_sp['ap_total_recorded'])}",
                "",
                "*3. Evaluasi Belanja dan Tren Harga Mingguan*",
                f"- Total Belanja: {_format_idr(w_sp['total_spend'])}",
                f"- Perubahan vs Pekan Lalu (WoW): {_fmt_pct(round(w_sp['wow_pct'] * 100, 1))} (pekan lalu {_format_compact_idr(w_sp['prev_week_total'])})",
            ]
        )
        supplied = w_sp.get("top_persistent_rises")
        pers = [row for row in supplied or [] if Decimal(str(row["pct_wow"])) > Decimal("0.05")][:3]
        if supplied is None:
            lines.append("- Data perubahan harga mingguan belum tersedia.")
        elif not pers:
            lines.append("- Kenaikan Harga Persisten Sepekan: Tidak ada")
        else:
            lines.append("- Kenaikan Harga Sepekan (>5% WoW):")
            for idx, item in enumerate(pers, 1):
                pct = round(item["pct_wow"] * 100, 1)
                lines.append(
                    f"  {idx}. {item['item']} ({item['satuan']}): {_fmt_pct(pct)} WoW "
                    f"(dampak {_format_idr(item['weekly_cost_impact'], signed=True)})"
                )

    message = "\n".join(lines).strip()
    _assert_clean_wa_layout(message, context="pesan_whatsapp_mingguan")
    return message


def format_monthly_fpa_digest(
    fpa_payload: dict[str, Any] | None,
    spend_payload: dict[str, Any] | None,
    treasury_payload: dict[str, Any] | None,
    *,
    entity_name: str = "VERIFAT FINANCE",
    bank_label: str = "Bank Operasional",
) -> str:
    """Format BULANAN vertikal murni dengan baris kondisional vs Forecast jika tersedia."""
    if not fpa_payload:
        raise ValueError("fpa_payload wajib tersedia untuk menyusun laporan bulanan.")
    _check_digest_scope("monthly", fpa_payload, spend_payload, treasury_payload)

    resolved_entity = fpa_payload.get("entity_name") or fpa_payload["entity_id"]
    resolved_bank = fpa_payload.get("bank_name") or (treasury_payload or {}).get("liquidity", {}).get("bank_name") or bank_label
    fc = fpa_payload.get("forecast")
    has_fc = isinstance(fc, dict)
    rev = fpa_payload["revenue"]
    hpp = fpa_payload["hpp"]
    np_ = fpa_payload["net_profit"]
    tax = fpa_payload["tax_reserve_indicative"]

    budget_year = str(fpa_payload.get("budget_year") or _monthly_period(fpa_payload)[:4])
    forecast_label = (fc.get("status_label") or "status belum tersedia") if has_fc else ""
    comp_label = (
        f"Budget {budget_year} dan Forecast ({forecast_label})"
        if has_fc
        else f"Budget {budget_year} (Forecast belum tersedia)"
    )
    fc_suffix = f" ({forecast_label})" if has_fc else ""
    share = rev.get("month_external_share_pct")
    external_share = f" (porsi Eksternal {_fmt_dec_id(share)}%)" if share is not None else ""

    lines: list[str] = [
        f"*LAPORAN BULANAN FP&A: {str(resolved_entity).upper()}*",
        f"Periode Tutup Buku: {fpa_payload.get('period_label') or _monthly_period(fpa_payload)} (YTD {fpa_payload['ytd_months_count']} Bulan)",
        f"Pembanding Aktif: {comp_label}",
        "",
        "*1. Pendapatan*",
        f"- Realisasi Bulan Ini: {_format_compact_idr(rev['month_actual'])}{external_share}",
        f"- Kumulatif YTD: {_format_compact_idr(rev['ytd_actual'])} ({_fmt_pct(rev['ytd_vs_budget_pct'])} vs Budget YTD)",
        f"- vs Budget Bulan Ini: {_format_compact_idr(rev['vs_budget_diff'], signed=True)} ({_fmt_pct(rev['vs_budget_pct'])})",
    ]
    if has_fc:
        lines.append(
            f"- vs Forecast Bulan Ini{fc_suffix}: {_format_compact_idr(fc['revenue_diff'], signed=True)} ({_fmt_pct(fc['revenue_pct'])})"
        )

    lines.extend(
        [
            "",
            "*2. HPP dan Efisiensi Produksi*",
            f"- HPP Bulan Ini: {_format_compact_idr(hpp['month_actual'])} ({_fmt_dec_id(hpp['month_ratio_pct'])}% dari omzet)",
            f"- HPP Kumulatif YTD: {_format_compact_idr(hpp['ytd_actual'])} ({_fmt_dec_id(hpp['ytd_ratio_pct'])}% dari omzet)",
            f"- vs Budget HPP Bulan Ini: {_format_compact_idr(hpp['vs_budget_diff'], signed=True)} ({_fmt_pct(hpp['vs_budget_pp']).replace('%', ' pp')} rasio)",
        ]
    )
    if has_fc:
        lines.append(
            f"- vs Forecast HPP Bulan Ini{fc_suffix}: {_format_compact_idr(fc['hpp_diff'], signed=True)} ({_fmt_pct(fc['hpp_pp_diff']).replace('%', ' pp')} rasio)"
        )

    lines.extend(
        [
            "",
            "*3. Laba Bersih dan Posisi Kas Akhir Bulan*",
            f"- Laba Bersih Bulan Ini: {_format_compact_idr(np_['month_actual'])} (margin {_fmt_dec_id(np_['month_margin_pct'])}%)",
            f"- Laba Bersih Kumulatif YTD: {_format_compact_idr(np_['ytd_actual'])} (margin {_fmt_dec_id(np_['ytd_margin_pct'])}%)",
            f"- vs Budget Laba Bulan Ini: {_format_compact_idr(np_['vs_budget_diff'], signed=True)} ({_fmt_pct(np_['vs_budget_pct'])})",
        ]
    )
    if has_fc:
        lines.append(
            f"- vs Forecast Laba Bulan Ini{fc_suffix}: {_format_compact_idr(fc['net_profit_diff'], signed=True)} ({_fmt_pct(fc['net_profit_pct'])})"
        )

    bank_mask = fpa_payload.get("bank_account_mask") or (treasury_payload or {}).get("liquidity", {}).get("bank_account_mask")
    raw_bank_bal = fpa_payload.get("cash_closing_bank")
    bank_bal = raw_bank_bal if raw_bank_bal is not None else (treasury_payload or {}).get("liquidity", {}).get("closing_bank")
    bank_suffix = f" ({bank_mask})" if bank_mask else ""
    lines.append(f"- Saldo Akhir {resolved_bank}{bank_suffix}: {_format_idr(bank_bal) if bank_bal is not None else 'n.a.'}")

    if spend_payload and "monthly" in spend_payload:
        m_sp = spend_payload["monthly"]
        lines.extend(
            [
                "",
                "*4. Struktur Belanja dan Metode Bayar Bulan Ini*",
                f"- Total Belanja Operasional: {_format_compact_idr(m_sp['total_spend'])} (YTD {_format_compact_idr(m_sp['ytd_total'])})",
            ]
        )
        if m_sp.get("casbon_share_month_pct") is not None:
            lines.append(f"- Porsi Pembayaran Kontan Bulan Ini: {_fmt_dec_id(m_sp['casbon_share_month_pct'])}%")
        if m_sp.get("casbon_share_ytd_pct") is not None:
            lines.append(f"- Rata-rata Porsi Pembayaran Kontan YTD: {_fmt_dec_id(m_sp['casbon_share_ytd_pct'])}%")
        top_inf = m_sp.get("top_red_items", [])[:3]
        if top_inf:
            lines.append("- Dampak Kenaikan Harga Bulanan Terbesar:")
            for idx, it in enumerate(top_inf, 1):
                lines.append(f"  {idx}. {it['item']}: {_format_compact_idr(it['cost_impact'], signed=True)}")

    pph = tax.get("pph_badan_est", tax.get("pph_31e_base"))
    ppn = tax.get("ppn_neto", tax.get("pbjt_10_external"))
    lines.extend(
        [
            "",
            "*5. Simulasi Cadangan Kas Pajak Indikatif (YTD)*",
            f"- Estimasi PPh Badan: {_format_compact_idr(pph) if pph is not None else 'n.a.'}",
            f"- PPN Neto / Pajak Terutang Lainnya: {_format_compact_idr(ppn) if ppn is not None else 'n.a.'}",
            "",
            "*6. Catatan Kunci Tutup Buku*",
        ]
    )
    notes = fpa_payload.get("findings", [])[:3]
    if notes:
        from auditor.analytics_auditor import audit_digest_notes
        audit_digest_notes(notes, {"revenue": rev["month_actual"], "net_income": np_["month_actual"],
                                    "net_margin_pct": np_["month_margin_pct"], "total_cogs": hpp["month_actual"],
                                    "ppn_neto": tax.get("ppn_neto"), "pph_badan_est": tax.get("pph_badan_est")})
    for idx, f_text in enumerate(notes, 1):
        lines.append(f"{idx}. {f_text}")

    drive_url = fpa_payload.get("drive_folder_url", "").strip()
    if drive_url:
        lines.append("- Folder Google Drive 05 - Reporting:")
        lines.append(f"  {drive_url}")

    message = "\n".join(lines).strip()
    _assert_clean_wa_layout(message, context="pesan_whatsapp_bulanan")
    return message


def format_quarterly_or_annual_digest(
    summary_payload: dict[str, Any],
    *,
    cycle_label: str = "Triwulanan",
    entity_name: str = "VERIFAT FINANCE",
) -> str:
    """Format vertikal opsional untuk ringkasan Triwulanan (Qx) atau Tahunan (FY) termasuk Konsolidasi Grup."""
    resolved_entity = summary_payload.get("entity_name") or summary_payload.get("entity_id")
    if not resolved_entity:
        raise ValueError("Ringkasan memerlukan identitas unit.")
    annual = cycle_label.lower() in ("tahunan", "annual", "fy")
    cutoff = summary_payload.get("period_id")
    period_label = summary_payload.get("period_label")
    if cutoff:
        end = date.fromisoformat(cutoff + "-01")
        if end.month not in ((12,) if annual else (3, 6, 9, 12)):
            raise ValueError("Bulan penutupan tidak sesuai siklus.")
        label = ("FY" if annual else f"Q{end.month // 3}") + f"/{end.year % 100:02d}"
        if period_label and period_label not in (cutoff, label):
            raise ValueError("Label periode berbeda dari bulan penutupan.")
        period_label = label
    if not period_label:
        raise ValueError("Periode ringkasan wajib tersedia.")
    rev_act = summary_payload["revenue_actual"]
    rev_bva_pct = summary_payload.get("revenue_vs_budget_pct")
    yoy_label = summary_payload.get("yoy_label", "n.a.")
    ni_act = summary_payload["net_income_actual"]
    nm_pct = summary_payload["net_margin_pct"]
    cash_end = summary_payload["cash_end"]
    runway_days = summary_payload["runway_days"]
    ttc_total = summary_payload.get("ttc_total")
    ic_status = summary_payload.get("ic_status")

    title_prefix = "TAHUNAN" if cycle_label.lower() in ("tahunan", "annual", "fy") else "TRIWULANAN"
    lines: list[str] = [
        f"*LAPORAN {title_prefix} FINANCE: {str(resolved_entity).upper()}*",
        f"Periode: {period_label}",
        "",
        "*1. Kinerja Utama*",
        f"- Pendapatan: {_format_compact_idr(rev_act)}",
    ]
    if rev_bva_pct is not None:
        lines.append(f"- vs Anggaran: {_fmt_pct(float(rev_bva_pct))}")
    lines.extend(
        [
            f"- vs Periode Pembanding: {yoy_label}",
            f"- Laba Bersih: {_format_compact_idr(ni_act)} (margin {_fmt_dec_id(nm_pct)}%)",
            "",
            "*2. Likuiditas dan Pajak*",
            f"- Saldo Kas Akhir: {_format_compact_idr(cash_end)}",
            f"- Ketahanan Kas: {_fmt_dec_id(runway_days)} hari",
            f"- Total Kontribusi Pajak (TTC): {_format_compact_idr(ttc_total) if ttc_total is not None else 'n.a.'}",
        ]
    )
    if ic_status:
        lines.append(f"- Status Eliminasi Antarentitas: {ic_status}")

    findings = summary_payload.get("findings", [])[:3]
    if findings:
        from auditor.analytics_auditor import audit_digest_notes
        audit_digest_notes(findings, {"revenue": rev_act, "net_income": ni_act, "cash_end": cash_end,
                                      "runway_days": runway_days, "net_margin_pct": nm_pct,
                                      "revenue_tie_out_diff": summary_payload.get("revenue_tie_out_diff")})
        lines.extend(["", "*3. Sorotan Utama*"])
        for idx, item in enumerate(findings, 1):
            lines.append(f"{idx}. {item}")

    reporting_url = str(summary_payload.get("reporting_url") or "").strip()
    if reporting_url:
        lines.extend(["", "- Tautan Laporan Resmi (05 - Reporting):", f"  {reporting_url}"])

    message = "\n".join(lines).strip()
    _assert_clean_wa_layout(message, context=f"pesan_whatsapp_{title_prefix.lower()}")
    return message


format_daily_finance_message = format_daily_digest


def normalize_wa_recipient(target: str) -> str:
    """Menormalisasi nomor telepon (628...) atau JID grup (@g.us) untuk GoWA."""
    clean = target.strip()
    if not clean:
        raise ValueError("Nomor tujuan WhatsApp belum diisi.")
    if "@" in clean:
        return clean
    digits = "".join(ch for ch in clean if ch.isdigit())
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    if not digits.startswith("62") or len(digits) < 10:
        raise ValueError("Format nomor WhatsApp harus internasional (contoh: 6281234567890) atau JID grup.")
    return f"{digits}@s.whatsapp.net"


class GoWAClient:
    """Klien HTTP tipis untuk REST API GoWA multi-perangkat (hanya pustaka standar Python)."""

    def __init__(
        self,
        base_url: str,
        username: str,
        password: str,
        device_id: str = "verifat-finance",
        timeout: int = 15,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.device_id = device_id
        self.timeout = timeout

    def _auth_header(self) -> str:
        token = base64.b64encode(f"{self.username}:{self.password}".encode("utf-8")).decode("ascii")
        return f"Basic {token}"

    def _request(
        self,
        method: str,
        path: str,
        payload: dict[str, Any] | None = None,
        include_device_header: bool = True,
        max_retries: int = 3,
    ) -> dict[str, Any]:
        url = f"{self.base_url}{path}"
        headers = {"Authorization": self._auth_header(), "Accept": "application/json"}
        if include_device_header and self.device_id:
            headers["X-Device-Id"] = self.device_id
        data = None
        if payload is not None:
            data = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"

        last_exc: Exception | None = None
        for attempt in range(1, max(1, max_retries) + 1):
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    raw = resp.read().decode("utf-8")
                    return json.loads(raw) if raw else {"code": "SUCCESS", "status": resp.status}
            except urllib.error.HTTPError as exc:
                body = exc.read().decode("utf-8", errors="replace")
                last_exc = RuntimeError(f"GoWA HTTP {exc.code} pada {path}: {body}")
                if exc.code >= 500 and attempt < max_retries:
                    time.sleep(min(4.0, 0.5 * (2 ** (attempt - 1))))
                    continue
                raise last_exc from exc
            except urllib.error.URLError as exc:
                last_exc = RuntimeError(f"Gagal terhubung ke GoWA di {url}: {exc.reason}")
                if attempt < max_retries:
                    time.sleep(min(4.0, 0.5 * (2 ** (attempt - 1))))
                    continue
                raise last_exc from exc
        assert last_exc is not None
        raise last_exc

    def list_devices(self) -> dict[str, Any]:
        return self._request("GET", "/devices", include_device_header=False)

    def ensure_device(self) -> dict[str, Any]:
        existing = self.list_devices().get("results") or []
        for dev in existing:
            if dev.get("id") == self.device_id:
                return dev
        return self._request("POST", "/devices", {"device_id": self.device_id}, include_device_header=False)

    def get_devices(self) -> dict[str, Any]:
        return self._request("GET", "/app/devices")

    def request_pairing_code(self, phone: str) -> dict[str, Any]:
        self.ensure_device()
        digits = "".join(ch for ch in phone if ch.isdigit())
        if digits.startswith("0"):
            digits = "62" + digits[1:]
        query = urllib.parse.urlencode({"phone": digits})
        return self._request("GET", f"/app/login-with-code?{query}")

    def send_text_message(self, recipient: str, message: str) -> dict[str, Any]:
        _assert_clean_wa_layout(message, context="GoWA send_text_message")
        phone_jid = normalize_wa_recipient(recipient)
        return self._request("POST", "/send/message", {"phone": phone_jid, "message": message}, max_retries=1)


def load_receipts(receipts_path: Path = DEFAULT_RECEIPTS_PATH) -> dict[str, Any]:
    if not receipts_path.exists():
        return {}
    return json.loads(receipts_path.read_text(encoding="utf-8"))


def save_receipts(receipts: dict[str, Any], receipts_path: Path = DEFAULT_RECEIPTS_PATH) -> None:
    receipts_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = receipts_path.with_suffix(receipts_path.suffix + ".tmp")
    with tmp_path.open("w", encoding="utf-8") as output:
        json.dump(receipts, output, ensure_ascii=False, indent=2)
        output.flush()
        os.fsync(output.fileno())
    os.replace(tmp_path, receipts_path)
    if os.name != "nt":
        directory_fd = os.open(receipts_path.parent, os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)


@contextmanager
def _receipt_lock(path: Path):
    """Kunci pendek melindungi pembaruan semua penerima pada satu berkas."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.with_suffix(path.suffix + ".lock").open("a+b") as handle:
        if os.name == "nt":
            import msvcrt
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
            try:
                yield
            finally:
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def recipient_fingerprint(recipient: str) -> str:
    clean = normalize_wa_recipient(recipient) if "@" not in recipient and any(ch.isdigit() for ch in recipient) else recipient.strip()
    return hashlib.sha256(clean.encode("utf-8")).hexdigest()[:8]


def _validate_gowa_send_response(response: dict[str, Any]) -> str:
    code = str(response.get("code") or "").strip().upper()
    results = response.get("results") if isinstance(response.get("results"), dict) else {}
    msg_id = str(results.get("message_id") or "").strip()
    if code not in {"SUCCESS", "OK", "200"} or not msg_id:
        raise RuntimeError(f"GoWA tidak mengonfirmasi pengiriman sukses (code={code or 'MISSING'}, message_id={msg_id or 'MISSING'}): {response}")
    return msg_id


def send_with_idempotency(
    client: GoWAClient,
    recipient: str,
    message: str,
    idempotency_key: str,
    receipts_path: Path = DEFAULT_RECEIPTS_PATH,
    dry_run: bool = True,
    force: bool = False,
    prior_keys: tuple[str, ...] = (),
) -> dict[str, Any]:
    """Satu percobaan per kunci dan penerima, termasuk bila hasil kirim belum pasti."""
    _assert_clean_wa_layout(message, context="send_with_idempotency")
    base_key, marker, supplied_hash = idempotency_key.partition("|rcpt:")
    fingerprint = recipient_fingerprint(recipient)
    if not base_key or (marker and supplied_hash != fingerprint):
        raise ValueError("Kunci pengiriman tidak sesuai dengan penerima.")
    scoped_key = f"{base_key}|rcpt:{fingerprint}"

    def previous_result(receipts: dict[str, Any]) -> dict[str, Any] | None:
        keys = (base_key, *prior_keys)
        previous = next((receipts[k] for base in keys for k in (f"{base}|rcpt:{fingerprint}", base)
                         if k in receipts), None)
        if previous is None:
            return None
        return {"status": "PENDING_CONFIRMATION" if previous.get("status") == "PENDING" else "SKIPPED_DUPLICATE",
                "idempotency_key": scoped_key, "previous_receipt": previous, "message_preview": message}

    if dry_run:
        previous = previous_result(load_receipts(receipts_path))
        if previous:
            return previous
        return {
            "status": "DRY_RUN",
            "idempotency_key": scoped_key,
            "recipient_masked": "****" + recipient[-4:] if len(recipient) >= 4 else "****",
            "message_preview": message,
        }

    with _receipt_lock(receipts_path):
        receipts = load_receipts(receipts_path)
        previous = previous_result(receipts)
        if previous:
            return previous
        receipts[scoped_key] = {"status": "PENDING", "reserved_at": datetime.now().isoformat(timespec="seconds")}
        save_receipts(receipts, receipts_path)

    # PENDING tetap tersimpan bila GoWA menerima pesan tetapi konfirmasinya terputus.
    response = client.send_text_message(recipient=recipient, message=message)
    msg_id = _validate_gowa_send_response(response)
    receipt = {
        "status": "SENT",
        "sent_at": datetime.now().isoformat(timespec="seconds"),
        "recipient_masked": "****" + recipient[-4:] if len(recipient) >= 4 else "****",
        "response_code": str(response.get("code", "SUCCESS")),
        "message_id": msg_id,
    }
    with _receipt_lock(receipts_path):
        receipts = load_receipts(receipts_path)
        receipts[scoped_key] = receipt
        save_receipts(receipts, receipts_path)
    return {
        "status": "SENT",
        "idempotency_key": scoped_key,
        "receipt": receipt,
    }


def require_publication_receipt(
    receipt: dict[str, Any],
    *,
    company_id: str,
    entity_id: str,
    period_id: str,
    cadence: str,
    publication_id: str,
) -> dict[str, Any]:
    """Memastikan bukti terbitan web resmi cocok sebelum pengiriman laporan direksi."""
    cycle_aliases = {
        "monthly": "Bulanan",
        "quarterly": "Triwulanan",
        "annual": "Tahunan",
    }
    expected_cycle = cycle_aliases.get(cadence, cadence)
    if receipt.get("status") not in {"VERIFIED", "MATCHED"}:
        raise ValueError("Bukti terbitan laporan belum berstatus VERIFIED.")
    checks = (
        ("company_id", company_id),
        ("entity_id", entity_id),
        ("period_id", period_id),
        ("publication_id", publication_id),
    )
    for key, expected in checks:
        if receipt.get(key) != expected:
            raise ValueError(f"Bukti terbitan tidak cocok pada bidang {key}.")
    if receipt.get("cycle") not in {cadence, expected_cycle}:
        raise ValueError("Bukti terbitan tidak cocok pada bidang cycle.")
    return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description="Klien outbound WhatsApp veriFAT (GoWA)")
    parser.add_argument("--env", type=Path, default=DEFAULT_ENV_PATH, help="Path berkas .env GoWA")
    parser.add_argument(
        "--cadence",
        choices=["daily", "weekly", "monthly", "quarterly", "annual"],
        default="daily",
        help="Siklus laporan WhatsApp",
    )
    parser.add_argument("--company-id", type=str, default="verifat_company", help="ID perusahaan untuk kunci idempotensi")
    parser.add_argument("--entity-name", type=str, default="VERIFAT FINANCE", help="Nama entitas/unit pada tajuk pesan")
    parser.add_argument("--device-id", type=str, default=None, help="Override GOWA_DEVICE_ID")
    parser.add_argument("--spend-json", type=Path, default=None, help="Path ringkasan belanja dan AP")
    parser.add_argument("--treasury-json", type=Path, default=None, help="Path ringkasan kas dan treasury")
    parser.add_argument("--fpa-json", type=Path, default=None, help="Path ringkasan bulanan FP&A")
    parser.add_argument("--summary-json", type=Path, default=None, help="Path ringkasan triwulanan/tahunan")
    parser.add_argument("--receipts-path", type=Path, default=DEFAULT_RECEIPTS_PATH, help="Path berkas receipt idempotensi")
    parser.add_argument("--readback-receipt", type=Path, help="Bukti akhir pembacaan workbook Reporting")
    parser.add_argument("--to", type=str, default=None, help="Nomor tujuan (628...) atau JID grup (@g.us)")
    parser.add_argument("--msg-type", type=str, default=None, help="Jenis pesan lama untuk pencocokan bukti kirim terdahulu")
    parser.add_argument("--dry-run", action="store_true", help="Tampilkan pratinjau pesan tanpa mengirim ke GoWA")
    parser.add_argument("--send", action="store_true", help="Kirim pesan sungguhan melalui GoWA")
    parser.add_argument("--force", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--check-status", action="store_true", help="Periksa status koneksi perangkat pada GoWA")
    parser.add_argument("--pair-phone", type=str, default=None, help="Minta kode pairing 8 karakter untuk nomor 628...")
    args = parser.parse_args()

    cfg = load_env_file(args.env)
    client = GoWAClient(
        base_url=os.environ.get("GOWA_URL") or cfg.get("GOWA_URL", "http://127.0.0.1:3010"),
        username=os.environ.get("GOWA_BASIC_AUTH_USER") or cfg.get("GOWA_BASIC_AUTH_USER", "verifat_finance"),
        password=os.environ.get("GOWA_BASIC_AUTH_PASS") or cfg.get("GOWA_BASIC_AUTH_PASS", ""),
        device_id=args.device_id or os.environ.get("GOWA_DEVICE_ID") or cfg.get("GOWA_DEVICE_ID", "verifat-finance"),
    )

    if args.check_status:
        print(json.dumps(client.list_devices(), ensure_ascii=False, indent=2))
        return

    if args.pair_phone:
        res = client.request_pairing_code(args.pair_phone)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    def read_input(path):
        return json.loads(path.read_text(encoding="utf-8-sig")) if path else None

    spend_data, treasury_data, fpa_data, summary_data = (
        read_input(path) for path in (args.spend_json, args.treasury_json, args.fpa_json, args.summary_json)
    )

    if args.cadence == "daily":
        message = format_daily_digest(spend_data, treasury_data, entity_name=args.entity_name)
        default_msg_type = "daily_finance_digest"
        ref_key = (treasury_data or spend_data or {}).get("as_of", datetime.now().date().isoformat())
    elif args.cadence == "weekly":
        message = format_weekly_finance_digest(spend_data, treasury_data, entity_name=args.entity_name)
        default_msg_type = "weekly_finance_digest"
        ref_key = (treasury_data or spend_data or {}).get("as_of", datetime.now().date().isoformat())
    elif args.cadence == "monthly":
        message = format_monthly_fpa_digest(fpa_data, spend_data, treasury_data, entity_name=args.entity_name)
        default_msg_type = "monthly_fpa_digest"
        ref_key = (fpa_data.get("period_label") or _monthly_period(fpa_data)).replace(" ", "_")
    else:
        if not summary_data:
            raise ValueError("--summary-json wajib diisi untuk siklus quarterly/annual.")
        cyc_lbl = "Tahunan" if args.cadence == "annual" else "Triwulanan"
        message = format_quarterly_or_annual_digest(summary_data, cycle_label=cyc_lbl, entity_name=args.entity_name)
        default_msg_type = f"{args.cadence}_finance_digest"
        ref_key = str(summary_data.get("period_label") or summary_data.get("period_id") or datetime.now().strftime("%Y-%m")).replace(" ", "_")

    is_live_send = bool(args.send) and (not args.dry_run)
    board_report = args.cadence in {"monthly", "quarterly", "annual"}
    source = (fpa_data if args.cadence == "monthly" else summary_data) if board_report else (treasury_data or spend_data)
    if source.get("company_id") and source["company_id"] != args.company_id:
        raise ValueError("Perusahaan sumber berbeda dari tujuan pengiriman.")
    entity_key = source.get("entity_id") or source["entity_name"].strip().casefold()
    period_key = source.get("period_id") if board_report else source["as_of"]
    if not period_key:
        period_key = _monthly_period(source) if args.cadence == "monthly" else ref_key
    prior_keys = (f"{args.company_id}|{ref_key}|{args.msg_type or default_msg_type}",
                  f"{args.company_id}|{ref_key}|{default_msg_type}")
    idem_key = f"{args.company_id}|{period_key}|{entity_key}|{args.cadence}_finance_digest"
    if is_live_send and board_report:
        if os.environ.get("VERIFAT_BOARD_DELIVERY_ENABLED", cfg.get("VERIFAT_BOARD_DELIVERY_ENABLED", "0")) != "1":
            raise ValueError("Pengiriman laporan direksi ditahan. VERIFAT_BOARD_DELIVERY_ENABLED belum diaktifkan operator.")
        if not args.readback_receipt or source.get("company_id") != args.company_id:
            raise ValueError("Bukti terbitan resmi dan identitas perusahaan wajib untuk pengiriman laporan.")
        entity_id = source.get("entity_id")
        period_id = source.get("period_id")
        publication_id = source.get("publication_id")
        if not all((entity_id, period_id, publication_id)):
            raise ValueError("Identitas unit, periode, dan ID terbitan web wajib untuk pengiriman laporan.")
        require_publication_receipt(
            json.loads(args.readback_receipt.read_text(encoding="utf-8")),
            company_id=args.company_id,
            entity_id=entity_id,
            period_id=period_id,
            cadence=args.cadence,
            publication_id=publication_id,
        )
    target = (
        args.to
        or (os.environ.get("WA_INTERNAL_GROUP_JID") or cfg.get("WA_INTERNAL_GROUP_JID") if is_live_send else None)
        or os.environ.get("WA_TEST_RECIPIENT_PHONE")
        or cfg.get("WA_TEST_RECIPIENT_PHONE")
        or ""
    ).strip()
    if is_live_send and not target:
        raise ValueError("Tujuan WhatsApp belum dikonfigurasi (--to, WA_INTERNAL_GROUP_JID, atau WA_TEST_RECIPIENT_PHONE).")
    if not target:
        target = "6281200000000"

    result = send_with_idempotency(
        client=client,
        recipient=target,
        message=message,
        idempotency_key=idem_key,
        receipts_path=args.receipts_path,
        dry_run=not is_live_send,
        force=args.force,
        prior_keys=prior_keys,
    )
    print(f"Status Pengiriman: {result['status']} (Kunci: {result['idempotency_key']})")
    if "message_preview" in result:
        print(f"\n--- PRATINJAU PESAN WHATSAPP ({args.cadence.upper()}) ---\n")
        print(result["message_preview"])


if __name__ == "__main__":
    main()
