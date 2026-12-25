"""Layanan deterministik Decimal untuk Halaman Tren Perubahan (Opsi 3: Earnings Supplement)."""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

from engine import (
    ZERO_DECIMAL,
    format_money,
    quantize_money,
)
from engine.duckdb_loader import open_readonly_connection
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
)
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import (
    LENGTHS,
    _month,
    calculate,
)

VALID_METRICS: dict[str, tuple[str, str, str, str]] = {
    "revenue": ("Pendapatan Bersih", "Laba_Rugi", "GRP-4100", "GRP-4100"),
    "ebitda": ("EBITDA", "Laba_Rugi", "GRP-EBITDA", "GRP-4100"),
    "ebit": ("Laba Usaha (EBIT)", "Laba_Rugi", "GRP-EBIT", "GRP-4100"),
    "ocf": ("Arus Kas Operasi (OCF)", "Arus_Kas", "CF-CFO", "CF-CFO"),
}
VALID_RANGES: frozenset[int] = frozenset({3, 6, 12})
VALID_BRIDGE_MODES: frozenset[str] = frozenset({"span", "mom", "budget"})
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


def _available_actual_periods(db_path: Path, entity_ids: list[str]) -> list[str]:
    if not entity_ids:
        return []
    with open_readonly_connection(db_path) as dconn:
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


def _unit_account_components(
    report: dict[str, Any],
    *,
    metric: str,
    entity_id: str,
    raw_actual_rev_ic: Decimal | None,
    raw_budget_rev_ic: Decimal | None,
    field: str = "value",
) -> list[dict[str, Any]]:
    lr = _section_rows(report, "Laba_Rugi")
    ak = _section_rows(report, "Arus_Kas")

    def val(sec: dict[str, dict[str, Any]], code: str) -> Decimal | None:
        row = sec.get(code)
        return _dec(row.get(field)) if row else None

    if metric == "revenue":
        total_rev = val(lr, "GRP-4100")
        rev_ic = raw_actual_rev_ic if field == "value" else raw_budget_rev_ic
        if rev_ic is not None and rev_ic != ZERO_DECIMAL and total_rev is not None:
            return [
                {"key": "GRP-4100", "label": "Pendapatan Usaha Pihak Ketiga", "tag": "Eksternal", "entity_id": entity_id, "drilldown_account_key": "GRP-4100", "value": quantize_money(total_rev - rev_ic), "is_elimination": False},
                {"key": "GRP-4900", "label": "Pendapatan Antarunit", "tag": "Antarunit", "entity_id": entity_id, "drilldown_account_key": "GRP-4900", "value": quantize_money(rev_ic), "is_elimination": False},
            ]
        return [
            {"key": "GRP-4100", "label": "Pendapatan Usaha", "tag": "Pendapatan", "entity_id": entity_id, "drilldown_account_key": "GRP-4100", "value": total_rev, "is_elimination": False}
        ]

    if metric == "ebit":
        rev = val(lr, "GRP-4100")
        cogs = val(lr, "GRP-5000")
        opex = val(lr, "GRP-6100")
        target = val(lr, "GRP-EBIT")
        items = [
            {"key": "GRP-4100", "label": "Pendapatan Usaha", "tag": "Pendapatan", "entity_id": entity_id, "drilldown_account_key": "GRP-4100", "value": rev, "is_elimination": False},
            {"key": "GRP-5000", "label": "Beban Pokok Pendapatan", "tag": "HPP", "entity_id": entity_id, "drilldown_account_key": "cogs", "value": -cogs if cogs is not None else None, "is_elimination": False},
            {"key": "GRP-6100", "label": "Beban Operasional", "tag": "OpEx", "entity_id": entity_id, "drilldown_account_key": "opex", "value": -opex if opex is not None else None, "is_elimination": False},
        ]
    elif metric == "ebitda":
        rev = val(lr, "GRP-4100")
        cogs = val(lr, "GRP-5000")
        opex = val(lr, "GRP-6100")
        ebit = val(lr, "GRP-EBIT")
        ebitda = val(lr, "GRP-EBITDA")
        target = ebitda
        opex_non_da: Decimal | None = None
        if opex is not None and ebit is not None and ebitda is not None:
            depr = ebitda - ebit
            opex_non_da = quantize_money(opex - depr)
        items = [
            {"key": "GRP-4100", "label": "Pendapatan Usaha", "tag": "Pendapatan", "entity_id": entity_id, "drilldown_account_key": "GRP-4100", "value": rev, "is_elimination": False},
            {"key": "GRP-5000", "label": "Beban Pokok Pendapatan", "tag": "HPP", "entity_id": entity_id, "drilldown_account_key": "cogs", "value": -cogs if cogs is not None else None, "is_elimination": False},
            {"key": "OPEX-NON-DA", "label": "Beban Operasional di Luar Penyusutan", "tag": "OpEx Tunai", "entity_id": entity_id, "drilldown_account_key": "opex", "value": -opex_non_da if opex_non_da is not None else None, "is_elimination": False},
        ]
    else:
        target = val(ak, "CF-CFO")
        items = [
            {"key": "CF-IN", "label": "Penerimaan dari Pelanggan", "tag": "Kas Masuk", "entity_id": entity_id, "drilldown_account_key": "revenue", "value": val(ak, "CF-IN"), "is_elimination": False},
            {"key": "CF-HPP", "label": "Pembayaran Bahan Baku dan HPP", "tag": "Kas HPP", "entity_id": entity_id, "drilldown_account_key": "cogs", "value": val(ak, "CF-HPP"), "is_elimination": False},
            {"key": "CF-OPEX", "label": "Pembayaran Gaji dan Operasional", "tag": "Kas OpEx", "entity_id": entity_id, "drilldown_account_key": "opex", "value": val(ak, "CF-OPEX"), "is_elimination": False},
            {"key": "CF-TAXWC", "label": "Pajak dan Modal Kerja", "tag": "Modal Kerja", "entity_id": entity_id, "drilldown_account_key": "CF-TAXWC", "value": val(ak, "CF-TAXWC"), "is_elimination": False},
        ]

    if target is not None and all(it["value"] is not None for it in items):
        comp_sum = sum((quantize_money(it["value"]) for it in items), ZERO_DECIMAL)
        diff = quantize_money(target - comp_sum)
        if diff != ZERO_DECIMAL:
            items.append(
                {
                    "key": "other_adj",
                    "label": "Penyesuaian Lainnya",
                    "tag": "Penyesuaian",
                    "entity_id": entity_id,
                    "drilldown_account_key": "CF-CFO" if metric == "ocf" else "GRP-4100",
                    "value": diff,
                    "is_elimination": False,
                }
            )
    return items


def _build_bridge(
    *,
    bridge_mode: str,
    period_labels: list[str],
    totals_dec: list[Decimal],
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
        ]
    elif bridge_mode == "mom":
        if len(totals_dec) >= 2:
            start_label, end_label = period_labels[-2], period_labels[-1]
            start_val, end_val = totals_dec[-2], totals_dec[-1]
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
            ]
        elif prior_total is not None and prior_segments is not None and prior_label:
            start_label, end_label = prior_label, period_labels[-1]
            start_val, end_val = prior_total, totals_dec[-1]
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
            ]
        else:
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
) -> dict[str, Any]:
    """Menghitung suplemen tren kinerja lintas periode (Opsi 3) secara deterministik Decimal."""
    if not IDENTIFIER_RE.fullmatch(company_id) or not IDENTIFIER_RE.fullmatch(entity_id):
        raise ValueError("Identitas perusahaan atau unit tidak sah.")
    if cycle not in LENGTHS:
        raise ValueError("Siklus laporan tidak dikenal.")
    if range_months not in VALID_RANGES:
        raise ValueError("Rentang bulan harus bernilai 3, 6, atau 12.")
    if metric not in VALID_METRICS:
        raise ValueError("Pos tren harus revenue, ebitda, ebit, atau ocf.")
    if bridge_mode not in VALID_BRIDGE_MODES:
        raise ValueError("Mode jembatan harus span, mom, atau budget.")

    metric_label, metric_section, metric_code, metric_dd_key = VALID_METRICS[metric]
    all_profiles = load_entity_profiles(root, company_id)
    is_group = entity_id == company_id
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

    changes = _load_company_approved_corrections(conn, company_id, period_id)
    with adjusted_book(db_path, company_id, changes) as (snap_path, source_sha, _):
        available = _available_actual_periods(snap_path, avail_targets)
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

        reports_by_pid = {
            pid: calculate(root, snap_path, company_id, entity_id, cycle, pid)
            for pid in period_ids
        }
        latest_report = reports_by_pid[end_period]
        totals_dec = [
            _extract_metric_value(reports_by_pid[pid], metric_section, metric_code) or ZERO_DECIMAL
            for pid in period_ids
        ]

        # Muat laporan pembanding periode lalu dan YoY bila tersedia di DuckDB.
        prior_report: dict[str, Any] | None = None
        if len(period_ids) == 1 and prior_period in avail_set:
            prior_report = calculate(root, snap_path, company_id, entity_id, cycle, prior_period)
        yoy_report: dict[str, Any] | None = (
            calculate(root, snap_path, company_id, entity_id, cycle, yoy_period)
            if yoy_period in avail_set
            else None
        )

        segments_dec: list[dict[str, Any]] = []
        budget_total: Decimal | None = _extract_metric_value(latest_report, metric_section, metric_code, field="budget")
        budget_segments: list[dict[str, Any]] | None = None
        prior_segments: list[dict[str, Any]] | None = None

        if is_group or child_ids:
            members = unit_members if is_group else child_ids
            member_reports: dict[str, dict[str, dict[str, Any]]] = {
                m: {
                    pid: calculate(root, snap_path, company_id, m, cycle, pid)
                    for pid in period_ids
                }
                for m in members
            }
            for m in members:
                m_prof = all_profiles.get(m, {})
                m_label = str(m_prof.get("entity_name") or m)
                m_tag = (
                    SECTOR_LABELS.get(str(m_prof.get("sector") or ""), "Unit")
                    if is_group
                    else ("P&L & Kas" if get_reporting_scope(m_prof) == "pnl_cash_only" else "Cabang")
                )
                vals = [
                    _extract_metric_value(member_reports[m][pid], metric_section, metric_code) or ZERO_DECIMAL
                    for pid in period_ids
                ]
                latest_m = member_reports[m][end_period]
                m_rev = _extract_metric_value(latest_m, "Laba_Rugi", "GRP-4100")
                m_opex = _extract_metric_value(latest_m, "Laba_Rugi", "GRP-6100")
                overhead = _pct_ratio(abs(m_opex) if m_opex is not None else None, m_rev, places="0.1")
                if len(period_ids) >= 2:
                    prev_m_val: Decimal | None = vals[-2]
                elif prior_period in avail_set:
                    pm_rep = calculate(root, snap_path, company_id, m, cycle, prior_period)
                    prev_m_val = _extract_metric_value(pm_rep, metric_section, metric_code)
                else:
                    prev_m_val = None
                yoy_m_val: Decimal | None = (
                    _extract_metric_value(
                        calculate(root, snap_path, company_id, m, cycle, yoy_period),
                        metric_section,
                        metric_code,
                    )
                    if yoy_period in avail_set
                    else None
                )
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

            elim_vals = [
                quantize_money(totals_dec[i] - sum((s["values"][i] for s in segments_dec), ZERO_DECIMAL))
                for i in range(len(period_ids))
            ]
            if any(v != ZERO_DECIMAL for v in elim_vals):
                if len(period_ids) >= 2:
                    elim_prior: Decimal | None = elim_vals[-2]
                elif prior_report is not None:
                    pt = _extract_metric_value(prior_report, metric_section, metric_code) or ZERO_DECIMAL
                    ps = sum(
                        (
                            _extract_metric_value(
                                calculate(root, snap_path, company_id, m, cycle, prior_period),
                                metric_section,
                                metric_code,
                            )
                            or ZERO_DECIMAL
                            for m in members
                        ),
                        ZERO_DECIMAL,
                    )
                    elim_prior = quantize_money(pt - ps)
                else:
                    elim_prior = None
                segments_dec.append(
                    {
                        "key": "eliminations" if is_group else "parent_adjustment",
                        "label": "Eliminasi Antarunit" if is_group else "Penyesuaian Induk Unit",
                        "tag": "Eliminasi" if is_group else "Penyesuaian",
                        "entity_id": entity_id,
                        "drilldown_account_key": metric_dd_key,
                        "values": elim_vals,
                        "overhead_ratio_pct": None,
                        "prior_val": elim_prior,
                        "yoy_val": None,
                        "is_elimination": True,
                    }
                )

            if budget_total is not None:
                b_items: list[dict[str, Any]] = []
                all_bud_ok = True
                for m in members:
                    mb = _extract_metric_value(member_reports[m][end_period], metric_section, metric_code, field="budget")
                    if mb is None:
                        all_bud_ok = False
                        break
                    b_items.append(
                        {
                            "key": m,
                            "label": str(all_profiles.get(m, {}).get("entity_name") or m),
                            "value": mb,
                            "entity_id": m,
                            "drilldown_account_key": metric_dd_key,
                        }
                    )
                if all_bud_ok:
                    b_elim = quantize_money(budget_total - sum((b["value"] for b in b_items), ZERO_DECIMAL))
                    if b_elim != ZERO_DECIMAL:
                        b_items.append(
                            {
                                "key": "eliminations" if is_group else "parent_adjustment",
                                "label": "Eliminasi Antarunit" if is_group else "Penyesuaian Induk Unit",
                                "value": b_elim,
                                "entity_id": entity_id,
                                "drilldown_account_key": metric_dd_key,
                            }
                        )
                    budget_segments = b_items

            if prior_report is not None:
                p_items = [
                    {
                        "key": seg["key"],
                        "value": seg["prior_val"] if seg["prior_val"] is not None else ZERO_DECIMAL,
                    }
                    for seg in segments_dec
                ]
                prior_segments = p_items
        else:
            with open_readonly_connection(snap_path) as dconn:
                unit_hist, _ = read_period_sources(dconn, entity_id, end_period)
            actual_hist = unit_hist.get("actual", {})
            budget_hist = unit_hist.get("budget", {})

            def _rev_ic_for(hist: dict[str, dict[str, Decimal]], target_pid: str) -> Decimal:
                months_win = [_month(target_pid, -i) for i in range(step)]
                vals = [hist.get(p, {}).get("GRP-4900") for p in months_win]
                return quantize_money(sum((v for v in vals if v is not None), ZERO_DECIMAL))

            by_key: dict[str, dict[str, Any]] = {}
            for i, pid in enumerate(period_ids):
                comps = _unit_account_components(
                    reports_by_pid[pid],
                    metric=metric,
                    entity_id=entity_id,
                    raw_actual_rev_ic=_rev_ic_for(actual_hist, pid),
                    raw_budget_rev_ic=_rev_ic_for(budget_hist, pid),
                    field="value",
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

            # Isi prior_val dan yoy_val per pos akun.
            if len(period_ids) >= 2:
                for seg in segments_dec:
                    seg["prior_val"] = seg["values"][-2]
            elif prior_report is not None:
                p_comps = {
                    c["key"]: quantize_money(c["value"] or ZERO_DECIMAL)
                    for c in _unit_account_components(
                        prior_report,
                        metric=metric,
                        entity_id=entity_id,
                        raw_actual_rev_ic=_rev_ic_for(actual_hist, prior_period),
                        raw_budget_rev_ic=_rev_ic_for(budget_hist, prior_period),
                        field="value",
                    )
                }
                for seg in segments_dec:
                    seg["prior_val"] = p_comps.get(seg["key"])
                prior_segments = [{"key": k, "value": v} for k, v in p_comps.items()]
            if yoy_report is not None:
                y_comps = {
                    c["key"]: quantize_money(c["value"] or ZERO_DECIMAL)
                    for c in _unit_account_components(
                        yoy_report,
                        metric=metric,
                        entity_id=entity_id,
                        raw_actual_rev_ic=_rev_ic_for(actual_hist, yoy_period),
                        raw_budget_rev_ic=_rev_ic_for(budget_hist, yoy_period),
                        field="value",
                    )
                }
                for seg in segments_dec:
                    seg["yoy_val"] = y_comps.get(seg["key"])

            if budget_total is not None:
                b_comps = _unit_account_components(
                    latest_report,
                    metric=metric,
                    entity_id=entity_id,
                    raw_actual_rev_ic=_rev_ic_for(actual_hist, end_period),
                    raw_budget_rev_ic=_rev_ic_for(budget_hist, end_period),
                    field="budget",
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
        seg_sum = quantize_money(sum((s["values"][i] for s in segments_dec), ZERO_DECIMAL))
        diff = abs(quantize_money(expected - seg_sum))
        seg_max_diff = max(seg_max_diff, diff)

    segments_out: list[dict[str, Any]] = []
    for s in segments_dec:
        latest_val = s["values"][-1]
        share_pct = (
            None
            if s["is_elimination"] or total_latest <= ZERO_DECIMAL
            else _pct_ratio(latest_val, total_latest, places="0.1")
        )
        prior_val = s["prior_val"] if len(period_ids) >= 2 or prior_report is not None else None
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
    prior_total = (
        totals_dec[-2]
        if len(totals_dec) >= 2
        else (_extract_metric_value(prior_report, metric_section, metric_code) if prior_report is not None else None)
    )
    yoy_total = (
        _extract_metric_value(yoy_report, metric_section, metric_code)
        if yoy_report is not None
        else None
    )
    span_change_idr = (
        _fmt(quantize_money(totals_dec[-1] - totals_dec[0])) if len(totals_dec) >= 2 else None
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
        prior_label=_period_label(cycle, prior_period) if prior_report is not None else None,
        prior_total=prior_total,
        prior_segments=prior_segments,
    )

    bridge_diff = abs(Decimal(bridge["tie_out_diff_idr"])) if bridge["available"] else ZERO_DECIMAL
    max_diff = max(seg_max_diff, bridge_diff)
    base_checks = list(latest_report.get("checks", []))
    base_passed = sum(1 for c in base_checks if c.get("passed"))
    extra_total = 2 if bridge["available"] else 1
    extra_passed = (1 if seg_max_diff == ZERO_DECIMAL else 0) + (
        (1 if bridge_diff == ZERO_DECIMAL else 0) if bridge["available"] else 0
    )
    tie_out = {
        "passed_count": base_passed + extra_passed,
        "total_count": len(base_checks) + extra_total,
        "is_balanced": seg_max_diff == ZERO_DECIMAL and bridge_diff == ZERO_DECIMAL,
        "diff_idr": _fmt(max_diff),
    }

    balance_3p = _build_balance_3p(
        latest_report,
        reporting_scope=reporting_scope,
        parent_entity_name=parent_entity_name,
    )
    liquidity_ratios = _liquidity_ratio_cards(latest_report, reporting_scope)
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

    return {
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
            "label": "Total Konsolidasi" if is_group else ("Total Unit" if child_ids else f"Total {metric_label}"),
            "values_idr": totals_idr,
            "overhead_ratio_pct": tot_overhead,
            "prior_change_pct": _pct_change(totals_dec[-1], prior_total),
            "yoy_change_pct": _pct_change(totals_dec[-1], yoy_total),
            "span_change_pct": span_change_pct,
        },
        "bridge": bridge,
        "balance_3p": balance_3p,
        "liquidity_ratios": liquidity_ratios,
        "analyst_tables": list(latest_report.get("analyst_tables", [])),
    }
