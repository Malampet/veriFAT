"""Pemformat kartu pelaporan WhatsApp 5 FAT, periode dinamis DuckDB, paritas PG16, dan auditor angka."""

from __future__ import annotations

import calendar
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from engine import (
    ZERO_DECIMAL,
    format_money,
    list_child_entities,
    quantize_money,
)
from engine.duckdb_loader import open_readonly_connection
from engine.whatsapp_outbound import MONTH_NAMES_ID
from engine.whatsapp_outbound import _format_idr as _engine_format_idr
from web.backend.services.common import (
    digest,
    load_entity_profiles,
    load_group_rules,
    reporting_data,
)
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.duckdb_sync_worker import duckdb_read_guard
from web.backend.services.financial_reports import _resolve_as_of_date, calculate

REPORT_SECTIONS: frozenset[str] = frozenset(
    {"", "Laba_Rugi", "Arus_Kas", "Neraca", "Pajak", "Proyeksi_Kas", "Kontribusi"}
)

_CYCLE_LABELS: dict[str, str] = {
    "monthly": "bulanan",
    "quarterly": "triwulanan",
    "annual": "tahunan",
}
_COMP_LABELS: dict[str, str] = {
    "monthly": "MoM",
    "quarterly": "QoQ",
    "annual": "YoY",
}


def _format_idr_wa(val: Decimal | str | None, *, signed: bool = False) -> str:
    if val in (None, "", "n.a."):
        return "n.a."
    return _engine_format_idr(val, signed=signed).replace("Rp", "Rp ", 1)


def _format_decimal_id(val: Decimal | str | None, *, places: int = 1, signed: bool = False) -> str:
    if val in (None, "", "n.a."):
        return "n.a."
    dec = Decimal(str(val))
    prefix = "+" if (signed and dec > ZERO_DECIMAL) else ""
    return f"{prefix}{dec:.{places}f}".replace(".", ",")


def _long_date_id(iso_str: str) -> str:
    try:
        parsed = date.fromisoformat(str(iso_str)[:10])
    except ValueError:
        return str(iso_str)
    return f"{parsed.day} {MONTH_NAMES_ID[parsed.month]} {parsed.year}"


def _display_period_id(period_id: str, cycle: str = "monthly") -> str:
    try:
        yr_str, mo_str = str(period_id).split("-", 1)
        yr, mo = int(yr_str), int(mo_str)
    except ValueError:
        return str(period_id)
    if cycle == "annual":
        return f"Tahun {yr}"
    if cycle == "quarterly":
        roman = ("I", "II", "III", "IV")[max(0, min(3, (mo - 1) // 3))]
        return f"Triwulan {roman} {yr}"
    return f"{MONTH_NAMES_ID.get(mo, mo_str)} {yr}"


def _wa_sections(*blocks: str) -> str:
    return "\n\n".join(block for block in blocks if block)


def _month_end_date(period_id: str) -> date:
    yr, mo = map(int, period_id.split("-"))
    return date(yr, mo, calendar.monthrange(yr, mo)[1])


def _window_months(period_id: str, length: int) -> list[str]:
    yr, mo = map(int, period_id.split("-"))
    total_idx = yr * 12 + (mo - 1)
    result: list[str] = []
    for offset in range(1 - length, 1):
        idx = total_idx + offset
        result.append(f"{idx // 12:04d}-{(idx % 12) + 1:02d}")
    return result


def normalize_cycle_period(cycle: str, period_id: str) -> str:
    """Menyelaraskan periode penutup sesuai siklus bulanan, triwulanan, atau tahunan."""
    yr, mo = map(int, period_id.split("-"))
    if cycle == "quarterly":
        q_end = ((mo - 1) // 3 + 1) * 3
        return f"{yr:04d}-{q_end:02d}"
    if cycle == "annual":
        return f"{yr:04d}-12"
    return f"{yr:04d}-{mo:02d}"


def _scope_members_with_children(root: Path, company_id: str, entity_id: str) -> list[str]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id == company_id:
        rules = load_group_rules(root)
        base_units = [
            m
            for m in rules.get("group_scope_entity_ids", [])
            if m not in profiles or profiles[m].get("entity_level", "unit") == "unit"
        ]
        if not base_units:
            base_units = sorted(
                eid for eid, prof in profiles.items() if prof.get("entity_level", "unit") == "unit"
            )
    else:
        base_units = [entity_id]

    members: list[str] = []
    seen: set[str] = set()
    for uid in base_units:
        if uid not in seen:
            members.append(uid)
            seen.add(uid)
        for cid in list_child_entities(profiles, uid):
            if cid not in seen:
                members.append(cid)
                seen.add(cid)
    return members


def resolve_available_periods(
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
) -> dict[str, Any]:
    """Menentukan periode aktual tersedia, tutup buku terbaru (FINAL), dan periode berjalan (MTD/QTD/YTD)."""
    as_of = _resolve_as_of_date(Path(root), Path(db_path))
    as_of_ym = f"{as_of.year:04d}-{as_of.month:02d}"
    as_of_q_end = normalize_cycle_period("quarterly", as_of_ym)
    as_of_y_end = f"{as_of.year:04d}-12"

    members = _scope_members_with_children(root, company_id, entity_id)
    available_months: list[str] = []
    if db_path.is_file() and members:
        with duckdb_read_guard(db_path), open_readonly_connection(db_path) as dconn:
            rows = dconn.execute(
                """
                SELECT DISTINCT f.period_id
                FROM fact_ledger_monthly f
                JOIN dim_entity e USING (entity_id)
                WHERE e.company_id = ?
                  AND f.entity_id = ANY(?)
                  AND f.basis_type = 'actual'
                  AND f.currency_code = 'IDR'
                  AND f.comparator_status = 'present'
                ORDER BY f.period_id ASC
                """,
                [company_id, members],
            ).fetchall()
            available_months = [str(r[0]) for r in rows if r and r[0]]

    avail_set = set(available_months)
    final_months = [p for p in available_months if _month_end_date(p) <= as_of]
    open_months = [p for p in available_months if _month_end_date(p) > as_of]

    latest_final_monthly = final_months[-1] if final_months else (available_months[-1] if available_months else as_of_ym)
    latest_open_monthly = (
        as_of_ym
        if as_of_ym in open_months
        else (open_months[0] if open_months else latest_final_monthly)
    )

    quarter_candidates = sorted({normalize_cycle_period("quarterly", p) for p in available_months})
    final_quarters = [q for q in quarter_candidates if _month_end_date(q) <= as_of]
    open_quarters = [q for q in quarter_candidates if _month_end_date(q) > as_of]
    latest_final_quarterly = (
        final_quarters[-1]
        if final_quarters
        else (open_quarters[0] if open_quarters else normalize_cycle_period("quarterly", latest_final_monthly))
    )
    latest_open_quarterly = (
        as_of_q_end
        if as_of_q_end in open_quarters
        else (open_quarters[0] if open_quarters else latest_final_quarterly)
    )

    annual_candidates = sorted({f"{p[:4]}-12" for p in available_months})
    final_annuals = [y for y in annual_candidates if _month_end_date(y) <= as_of]
    open_annuals = [y for y in annual_candidates if _month_end_date(y) > as_of]
    latest_final_annual = final_annuals[-1] if final_annuals else None
    latest_open_annual = (
        as_of_y_end
        if as_of_y_end in open_annuals
        else (open_annuals[0] if open_annuals else (latest_final_annual or as_of_y_end))
    )

    return {
        "as_of": as_of,
        "available_months": available_months,
        "available_set": avail_set,
        "final_months": final_months,
        "open_months": open_months,
        "latest_final_monthly": latest_final_monthly,
        "latest_open_monthly": latest_open_monthly,
        "latest_final_quarterly": latest_final_quarterly,
        "latest_open_quarterly": latest_open_quarterly,
        "latest_final_annual": latest_final_annual,
        "latest_open_annual": latest_open_annual,
        "default_by_cycle": {
            "monthly": latest_final_monthly,
            "quarterly": latest_final_quarterly,
            "annual": latest_final_annual or latest_open_annual,
        },
        "open_by_cycle": {
            "monthly": latest_open_monthly,
            "quarterly": latest_open_quarterly,
            "annual": latest_open_annual,
        },
    }


def load_scope_approved_corrections(
    conn: Any,
    root: Path,
    company_id: str,
    entity_id: str,
    period_id: str,
) -> list[dict[str, Any]]:
    """Memuat koreksi jurnal disetujui dari PostgreSQL untuk cakupan unit/grup hingga period_id."""
    if conn is None:
        return []
    members = _scope_members_with_children(root, company_id, entity_id)
    if not members:
        return []
    rows = conn.execute(
        """
        SELECT ac.id, ac.company_id, ac.entity_id, ac.period_id,
               ac.local_account_code, ac.counterparty_entity_id,
               ac.source_amount, ac.effective_amount, ac.corrected_amount,
               ac.reason, ac.evidence_ref, ac.proposer, ac.approver, ac.approved_at,
               ca.receipt AS audit_receipt
        FROM approved_corrections ac
        LEFT JOIN correction_audits ca ON ca.correction_id = ac.id
        WHERE ac.company_id = %s AND ac.period_id <= %s AND ac.entity_id = ANY(%s)
        ORDER BY ac.id ASC
        """,
        (company_id, period_id, members),
    ).fetchall()
    return [dict(r) for r in rows]


def lookup_publication_status(
    conn: Any,
    root: Path,
    company_id: str,
    entity_id: str,
    cycle: str,
    period_id: str,
    rep: dict[str, Any],
) -> dict[str, Any]:
    """Memeriksa status arsip terbitan resmi pada tabel publications PostgreSQL 16."""
    if conn is None:
        return {"published": False, "version": None, "needs_review": False}
    scope_key = f"{company_id}/{entity_id}/{cycle}/{period_id}"
    row = conn.execute(
        """
        SELECT version, correction_watermark, report_sha256
        FROM publications
        WHERE scope_key = %s
        ORDER BY version DESC
        LIMIT 1
        """,
        (scope_key,),
    ).fetchone()
    if not row:
        return {"published": False, "version": None, "needs_review": False}
    members = _scope_members_with_children(root, company_id, entity_id)
    mark_row = (
        conn.execute(
            """
            SELECT COALESCE(MAX(id), 0) AS mark
            FROM approved_corrections
            WHERE company_id = %s AND period_id <= %s AND entity_id = ANY(%s)
            """,
            (company_id, period_id, members),
        ).fetchone()
        if members
        else None
    )
    latest_mark = int(mark_row["mark"]) if mark_row else 0
    current_hash = digest(reporting_data(rep))
    needs_review = latest_mark > int(row["correction_watermark"]) or str(row["report_sha256"]) != current_hash
    return {"published": True, "version": int(row["version"]), "needs_review": needs_review}


def _collect_num(allowed: list[Decimal | str | int], val: Any) -> None:
    if val in (None, "", "n.a.", "None"):
        return
    if isinstance(val, (Decimal, int)):
        allowed.append(val)
        return
    text = str(val).strip()
    if text:
        allowed.append(text)


def _format_row_value(row: dict[str, Any], *, allowed: list[Decimal | str | int]) -> str:
    val = row.get("value")
    if val in (None, "", "n.a."):
        return "n.a."
    _collect_num(allowed, val)
    unit = str(row.get("unit") or "IDR")
    if unit == "%":
        return f"{_format_decimal_id(val, places=2)}%"
    if unit == "hari":
        return f"{_format_decimal_id(val, places=1)} hari"
    return _format_idr_wa(val)


def _format_row_comparisons(
    row: dict[str, Any],
    *,
    cycle: str,
    is_open: bool,
    allowed: list[Decimal | str | int],
) -> list[str]:
    unit = str(row.get("unit") or "IDR")
    comp_tag = _COMP_LABELS.get(cycle, "Delta")
    lines: list[str] = []

    def _fmt_var(delta_val: Any, pct_val: Any) -> str:
        if delta_val in (None, "", "n.a."):
            return "n.a."
        _collect_num(allowed, delta_val)
        if unit == "%":
            return f"{_format_decimal_id(delta_val, places=2, signed=True)} poin persentase"
        if unit == "hari":
            return f"{_format_decimal_id(delta_val, places=1, signed=True)} hari"
        base = _format_idr_wa(delta_val, signed=True)
        if pct_val not in (None, "", "n.a."):
            _collect_num(allowed, pct_val)
            return f"{base} ({_format_decimal_id(pct_val, places=1, signed=True)}%)"
        return base

    if is_open:
        if row.get("prorata_bva") not in (None, "n.a."):
            lines.append(f"  BvA Pro-rata: {_fmt_var(row.get('prorata_bva'), row.get('prorata_bva_pct'))}")
        else:
            lines.append("  BvA Pro-rata: n.a.")
        if row.get("prorata_fva") not in (None, "n.a."):
            lines.append(f"  FvA Pro-rata: {_fmt_var(row.get('prorata_fva'), row.get('prorata_fva_pct'))}")
        else:
            lines.append("  FvA Pro-rata: n.a.")
        eac_val = row.get("eac")
        if eac_val not in (None, "", "n.a."):
            _collect_num(allowed, eac_val)
            eac_str = (
                f"{_format_decimal_id(eac_val, places=2)}%"
                if unit == "%"
                else f"{_format_decimal_id(eac_val, places=1)} hari"
                if unit == "hari"
                else _format_idr_wa(eac_val)
            )
            lines.append(f"  Prakiraan akhir periode (EAC): {eac_str}")
        else:
            lines.append("  Prakiraan akhir periode (EAC): n.a.")
    else:
        lines.append(f"  BvA: {_fmt_var(row.get('delta'), row.get('bva_pct'))}")
        lines.append(f"  FvA: {_fmt_var(row.get('fva'), row.get('fva_pct'))}")
        lines.append(f"  Perubahan {comp_tag}: {_fmt_var(row.get('period_delta'), row.get('period_delta_pct'))}")
        if row.get("yoy") not in (None, "", "n.a."):
            lines.append(f"  YoY: {_fmt_var(row.get('yoy'), row.get('yoy_pct'))}")
    return lines


def _format_matrix_block(
    matrix: list[dict[str, Any]],
    *,
    is_group: bool,
    detail: bool,
    allowed: list[Decimal | str | int],
) -> str:
    title = "Kontribusi unit" if is_group else "Kontribusi cabang"
    lines: list[str] = [title]
    for item in matrix:
        label = str(item.get("label") or item.get("row_key") or "")
        rev = item.get("revenue_idr")
        share = item.get("revenue_share_pct")
        ni = item.get("net_income_idr")
        margin = item.get("net_margin_pct")
        cash = item.get("ending_cash_idr")
        for val in (rev, share, ni, margin, cash):
            _collect_num(allowed, val)
        share_str = f" ({_format_decimal_id(share, places=1)}%)" if share not in (None, "", "n.a.") else ""
        if detail or item.get("row_type") == "unit":
            margin_str = f" ({_format_decimal_id(margin, places=1)}%)" if margin not in (None, "", "n.a.") else ""
            lines.append(
                f"- {label}: pendapatan {_format_idr_wa(rev)}{share_str}, laba bersih {_format_idr_wa(ni)}{margin_str}, kas akhir {_format_idr_wa(cash)}"
            )
        else:
            lines.append(f"- {label}: pendapatan {_format_idr_wa(rev)}, laba bersih {_format_idr_wa(ni)}, kas akhir {_format_idr_wa(cash)}")
    return "\n".join(lines)


def _format_unavailable_card(
    *,
    short_unit: str,
    cycle: str,
    effective_period: str,
    periods_info: dict[str, Any],
    availability_check: bool,
) -> dict[str, Any]:
    cycle_label = _CYCLE_LABELS.get(cycle, cycle)
    disp_period = _display_period_id(effective_period, cycle)
    avail = periods_info["available_months"]
    if avail:
        range_text = f"{_display_period_id(avail[0], 'monthly')} sampai {_display_period_id(avail[-1], 'monthly')}"
        range_line = f"Periode aktual yang tersedia: {range_text}."
    else:
        range_line = "Belum ada data aktual yang dimuat pada buku analitik untuk unit ini."

    header = f"Laporan {cycle_label} {short_unit}\n{disp_period}"
    lead = f"Data laporan {cycle_label} {short_unit} untuk {disp_period} belum tersedia." if availability_check else ""
    body = f"Data laporan untuk {disp_period} belum tersedia pada buku analitik.\n{range_line}"
    hint = f'Ketik bulan yang tersedia (misal "{_display_period_id(periods_info["latest_final_monthly"], "monthly").lower()}") atau ketik "menu".'
    raw_card = _wa_sections(lead, header, body, "Sumber: Buku analitik veriFAT Web", hint)
    return {
        "raw_card": raw_card,
        "metrics": {
            "period_id": effective_period,
            "section": "Tidak_Tersedia",
            "revenue_idr": None,
            "gross_profit_idr": None,
            "net_income_idr": None,
            "net_margin_pct": None,
        },
        "extra_allowed_numbers": [],
        "effective_period": effective_period,
        "effective_cycle": cycle,
        "report_section": "",
        "available": False,
        "has_detail": False,
    }


def _has_nonempty_val(val: Any) -> bool:
    return val not in (None, "", "n.a.")


def _rows_have_comparisons(rows: list[dict[str, Any] | None], *, is_open: bool) -> bool:
    fields = ("prorata_bva", "prorata_fva", "eac") if is_open else ("delta", "fva", "period_delta", "yoy")
    for row in rows:
        if not row:
            continue
        if any(_has_nonempty_val(row.get(f)) for f in fields):
            return True
    return False


def _section_has_detail(
    eff_section: str,
    *,
    consolidated_sections: set[str],
    matrix: list[dict[str, Any]],
    lr_rows: dict[str, dict[str, Any]],
    ak_rows: dict[str, dict[str, Any]],
    bs_rows: dict[str, dict[str, Any]],
    tx_rows: dict[str, dict[str, Any]],
    cp_rows: dict[str, dict[str, Any]],
    is_open: bool,
) -> bool:
    if eff_section in consolidated_sections:
        return False
    if eff_section == "Kontribusi":
        if matrix:
            return False
        return _rows_have_comparisons(
            [lr_rows.get("GRP-4100"), lr_rows.get("GRP-NI"), ak_rows.get("CF-END")],
            is_open=is_open,
        )
    if eff_section == "Proyeksi_Kas":
        cp_end_series = (cp_rows.get("CP-END") or {}).get("series") or []
        has_stress = any(
            _has_nonempty_val(((cp_rows.get(c) or {}).get("series") or [None])[0])
            for c in ("CP-STR1", "CP-STR2")
        )
        return has_stress or len(cp_end_series) > 1
    if eff_section == "":
        extra_keys = (
            (lr_rows, ("GRP-5000", "GRP-GP", "GRP-6100", "GRP-EBITDA", "GRP-NM")),
            (ak_rows, ("CF-FCF", "CF-RUN")),
            (bs_rows, ("BS-CASH", "BS-TL")),
            (tx_rows, ("TX-PPN-NET", "TX-ETR")),
        )
        has_extra = any(_has_nonempty_val((rmap.get(k) or {}).get("value")) for rmap, keys in extra_keys for k in keys)
        has_comp = _rows_have_comparisons(
            [
                lr_rows.get("GRP-4100"),
                lr_rows.get("GRP-NI"),
                ak_rows.get("CF-CFO"),
                ak_rows.get("CF-END"),
                bs_rows.get("BS-TA"),
                tx_rows.get("TX-PPH") or lr_rows.get("GRP-7100"),
            ],
            is_open=is_open,
        )
        return has_extra or has_comp or bool(matrix)
    if eff_section == "Laba_Rugi":
        has_extra = any(
            _has_nonempty_val((lr_rows.get(k) or {}).get("value"))
            for k in ("GRP-5100", "GRP-5900", "GRP-EBIT", "GRP-7100", "GRP-GM", "GRP-EBITDAM")
        )
        return has_extra or _rows_have_comparisons([lr_rows.get("GRP-4100"), lr_rows.get("GRP-NI")], is_open=is_open)
    if eff_section == "Arus_Kas":
        has_extra = any(
            _has_nonempty_val((ak_rows.get(k) or {}).get("value"))
            for k in ("CF-HPP", "CF-OPEX", "CF-TAXWC", "CF-CFI", "CF-CFF", "CF-CONV")
        )
        return has_extra or _rows_have_comparisons([ak_rows.get("CF-CFO"), ak_rows.get("CF-END")], is_open=is_open)
    if eff_section == "Neraca":
        has_extra = any(
            _has_nonempty_val((bs_rows.get(k) or {}).get("value"))
            for k in ("BS-AP", "BS-TAX", "BS-CL", "BS-LTD", "BS-TLE")
        )
        return has_extra or _rows_have_comparisons([bs_rows.get("BS-TA"), bs_rows.get("BS-EQ")], is_open=is_open)
    if eff_section == "Pajak":
        has_extra = _has_nonempty_val((tx_rows.get("TX-DPP-PPN") or {}).get("value")) or any(
            k.startswith("PAID-") for k in tx_rows
        )
        return has_extra or _rows_have_comparisons([tx_rows.get("TX-PPH")], is_open=is_open)
    return False


def build_report_reply(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    short_unit: str,
    cycle: str,
    period_id: str,
    report_section: str = "",
    detail: bool = False,
    availability_check: bool = False,
) -> dict[str, Any]:
    """Menghitung dan memformat kartu pelaporan WhatsApp 5 FAT teraudit Decimal selaras dengan veriFAT Web."""
    eff_cycle = cycle if cycle in ("monthly", "quarterly", "annual") else "monthly"
    eff_section = report_section if report_section in REPORT_SECTIONS else ""
    eff_period = normalize_cycle_period(eff_cycle, period_id)

    periods_info = resolve_available_periods(root, db_path, company_id, entity_id)
    avail_set: set[str] = periods_info["available_set"]
    window_len = 1 if eff_cycle == "monthly" else (3 if eff_cycle == "quarterly" else 12)
    needed_months = _window_months(eff_period, window_len)
    has_data = (
        bool(avail_set)
        and (
            (eff_cycle == "monthly" and eff_period in avail_set)
            or (eff_cycle != "monthly" and any(m in avail_set for m in needed_months))
        )
    )
    if not has_data:
        return _format_unavailable_card(
            short_unit=short_unit,
            cycle=eff_cycle,
            effective_period=eff_period,
            periods_info=periods_info,
            availability_check=availability_check,
        )

    approved_changes = load_scope_approved_corrections(conn, root, company_id, entity_id, eff_period)
    with adjusted_book(db_path, company_id, approved_changes) as (snap_path, _, _):
        rep = calculate(root, snap_path, company_id, entity_id, eff_cycle, eff_period)

    is_group = entity_id == company_id
    if is_group and rep.get("status") == "blocked_mismatch":
        cycle_label = _CYCLE_LABELS[eff_cycle]
        disp_period = _display_period_id(eff_period, eff_cycle)
        header = f"Laporan {cycle_label} {short_unit}\n{disp_period}"
        msg = (
            "Penerbitan dan penyajian angka konsolidasi ditahan (status: blocked_mismatch) "
            "karena eliminasi transaksi antarunit belum seimbang Rp 0."
        )
        raw_card = _wa_sections(header, msg, "Sumber: Buku analitik veriFAT Web", 'Ketik "menu" untuk pilihan lain.')
        return {
            "raw_card": raw_card,
            "metrics": {
                "period_id": eff_period,
                "section": eff_section or "Ringkasan",
                "revenue_idr": None,
                "gross_profit_idr": None,
                "net_income_idr": None,
                "net_margin_pct": None,
            },
            "extra_allowed_numbers": [],
            "effective_period": eff_period,
            "effective_cycle": eff_cycle,
            "report_section": eff_section,
            "available": True,
            "has_detail": False,
        }

    sec_map = {s["key"]: s for s in rep.get("sections", [])}
    sec_rows: dict[str, dict[str, dict[str, Any]]] = {
        key: {r["key"]: r for r in sec.get("rows", [])} for key, sec in sec_map.items()
    }
    lr_rows = sec_rows.get("Laba_Rugi", {})
    ak_rows = sec_rows.get("Arus_Kas", {})
    bs_rows = sec_rows.get("Neraca", {})
    tx_rows = sec_rows.get("Pajak", {})
    cp_sec = sec_map.get("Proyeksi_Kas", {})
    cp_rows = sec_rows.get("Proyeksi_Kas", {})

    rev_raw = lr_rows.get("GRP-4100", {}).get("value")
    gp_raw = lr_rows.get("GRP-GP", {}).get("value")
    ni_raw = lr_rows.get("GRP-NI", {}).get("value")
    rev_dec = quantize_money(rev_raw) if rev_raw not in (None, "n.a.") else None
    gp_dec = quantize_money(gp_raw) if gp_raw not in (None, "n.a.") else None
    ni_dec = quantize_money(ni_raw) if ni_raw not in (None, "n.a.") else None
    margin_dec = (
        (ni_dec * Decimal(100) / rev_dec).quantize(Decimal("0.01"))
        if rev_dec is not None and rev_dec != ZERO_DECIMAL and ni_dec is not None
        else (ZERO_DECIMAL if rev_dec is not None else None)
    )

    metrics: dict[str, str | int | None] = {
        "period_id": eff_period,
        "section": eff_section or "Ringkasan",
        "revenue_idr": format_money(rev_dec) if rev_dec is not None else None,
        "gross_profit_idr": format_money(gp_dec) if gp_dec is not None else None,
        "net_income_idr": format_money(ni_dec) if ni_dec is not None else None,
        "net_margin_pct": f"{margin_dec:.2f}" if margin_dec is not None else None,
    }
    allowed: list[Decimal | str | int] = []

    progress = rep.get("period_progress") or {}
    is_open = bool(progress.get("is_open"))
    mode = str(progress.get("mode") or "FINAL")
    elapsed_days = progress.get("elapsed_days")
    total_days = progress.get("total_days")
    as_of_iso = str(progress.get("as_of") or periods_info["as_of"].isoformat())
    if elapsed_days is not None:
        _collect_num(allowed, int(elapsed_days))
    if total_days is not None:
        _collect_num(allowed, int(total_days))

    pub = lookup_publication_status(conn, root, company_id, entity_id, eff_cycle, eff_period, rep)
    if pub.get("version") is not None:
        _collect_num(allowed, int(pub["version"]))

    cycle_label = _CYCLE_LABELS[eff_cycle]
    disp_period = _display_period_id(eff_period, eff_cycle)
    title_prefix = {
        "": f"Laporan {cycle_label}",
        "Laba_Rugi": "Laba rugi",
        "Arus_Kas": "Arus kas",
        "Neraca": "Neraca",
        "Pajak": "Pajak",
        "Proyeksi_Kas": "Proyeksi kas",
        "Kontribusi": "Kontribusi unit" if is_group else "Kontribusi cabang",
    }[eff_section]

    header_lines = [f"{title_prefix} {short_unit}{' (Rincian)' if detail else ''}", disp_period]
    if is_open:
        header_lines.append(f"Status: Sementara ({mode} {elapsed_days}/{total_days} hari s.d. {_long_date_id(as_of_iso)})")
    header = "\n".join(header_lines)

    lead_line = ""
    if availability_check:
        if is_open:
            lead_line = f"Laporan {cycle_label} {short_unit} untuk {disp_period} tersedia dalam status sementara ({mode} {elapsed_days}/{total_days} hari)."
        else:
            lead_line = f"Laporan {cycle_label} {short_unit} untuk {disp_period} sudah tersedia."

    consolidated_sections = set(rep.get("consolidated_sections") or [])
    parent_name = str(rep.get("parent_entity_name") or "unit induk")
    if parent_name == "Kedai Kopi" or rep.get("parent_entity_id") == "bu_04_coffee":
        parent_short = "Kedai Kopi"
    else:
        parent_short = parent_name

    blocks: list[str] = []
    if lead_line:
        blocks.append(lead_line)
    blocks.append(header)

    def _add_metric_line(lines: list[str], rows_dict: dict[str, dict[str, Any]], key: str, label: str, *, bold: bool = False, with_comp: bool = False) -> None:
        row = rows_dict.get(key)
        if not row:
            return
        val_txt = _format_row_value(row, allowed=allowed)
        text = f"- *{label} {val_txt}*" if bold else f"- {label} {val_txt}"
        lines.append(text)
        if with_comp:
            lines.extend(_format_row_comparisons(row, cycle=eff_cycle, is_open=is_open, allowed=allowed))

    matrix = rep.get("group_matrix") or []

    if eff_section in consolidated_sections:
        blocks.append(
            "\n".join(
                (
                    f"Cakupan laporan cabang ini adalah Laba Rugi dan Arus Kas ({rep.get('reporting_scope', 'pnl_cash_only')}).",
                    f"Neraca dan Pajak {short_unit} dikonsolidasikan pada unit induk {parent_short}.",
                )
            )
        )
    elif eff_section == "":
        # Kartu Ringkasan 5 FAT
        lr_lines = ["Laba rugi"]
        _add_metric_line(lr_lines, lr_rows, "GRP-4100", "Pendapatan", with_comp=detail)
        if detail:
            _add_metric_line(lr_lines, lr_rows, "GRP-5000", "Beban pokok pendapatan")
            _add_metric_line(lr_lines, lr_rows, "GRP-GP", "Laba kotor")
            _add_metric_line(lr_lines, lr_rows, "GRP-6100", "Beban operasional")
            _add_metric_line(lr_lines, lr_rows, "GRP-EBITDA", "EBITDA")
        _add_metric_line(lr_lines, lr_rows, "GRP-NI", "Laba bersih", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lr_lines, lr_rows, "GRP-NM", "Margin bersih")
        blocks.append("\n".join(lr_lines))

        ak_lines = ["Arus kas"]
        _add_metric_line(ak_lines, ak_rows, "CF-CFO", "Kas bersih dari operasi", with_comp=detail)
        _add_metric_line(ak_lines, ak_rows, "CF-END", "Kas akhir periode", with_comp=detail)
        if detail:
            _add_metric_line(ak_lines, ak_rows, "CF-FCF", "Arus kas bebas")
            _add_metric_line(ak_lines, ak_rows, "CF-RUN", "Ketahanan kas")
        blocks.append("\n".join(ak_lines))

        if "Neraca" in consolidated_sections:
            blocks.append(f"Neraca\n- Dikonsolidasikan pada unit induk {parent_short}.")
        else:
            bs_lines = ["Neraca"]
            _add_metric_line(bs_lines, bs_rows, "BS-TA", "Total aset", with_comp=detail)
            _add_metric_line(bs_lines, bs_rows, "BS-EQ", "Total ekuitas")
            if detail:
                _add_metric_line(bs_lines, bs_rows, "BS-CASH", "Kas dan setara kas")
                _add_metric_line(bs_lines, bs_rows, "BS-TL", "Total liabilitas")
            blocks.append("\n".join(bs_lines))

        if "Pajak" in consolidated_sections:
            blocks.append(f"Pajak\n- Dikonsolidasikan pada unit induk {parent_short}.")
        else:
            tx_lines = ["Pajak"]
            if "TX-PPH" in tx_rows:
                _add_metric_line(tx_lines, tx_rows, "TX-PPH", "Estimasi PPh badan", with_comp=detail)
            else:
                _add_metric_line(tx_lines, lr_rows, "GRP-7100", "Estimasi PPh badan", with_comp=detail)
            if detail:
                _add_metric_line(tx_lines, tx_rows, "TX-PPN-NET", "PPN neto terutang")
                _add_metric_line(tx_lines, tx_rows, "TX-ETR", "Effective Tax Rate")
            blocks.append("\n".join(tx_lines))

        cp_periods = cp_sec.get("period_ids") or []
        cp_next = _display_period_id(cp_periods[0], "monthly") if cp_periods else "bulan berikutnya"
        cp_lines = [f"Proyeksi kas ({cp_next})"]
        cp_end_series = (cp_rows.get("CP-END") or {}).get("series") or []
        if cp_end_series and cp_end_series[0] not in (None, "n.a."):
            _collect_num(allowed, cp_end_series[0])
            cp_lines.append(f"- Saldo kas proyeksi {_format_idr_wa(cp_end_series[0])}")
        else:
            cp_lines.append("- Saldo kas proyeksi n.a.")
        if detail:
            for ccode, clabel in (
                ("CP-IN", "Penerimaan usaha proyeksi"),
                ("CP-OUT", "Pengeluaran operasional dan pajak"),
                ("CP-FLR", "Batas kas minimum 14 hari"),
            ):
                cseries = (cp_rows.get(ccode) or {}).get("series") or []
                if cseries and cseries[0] not in (None, "n.a."):
                    _collect_num(allowed, cseries[0])
                    cp_lines.append(f"- {clabel} {_format_idr_wa(cseries[0])}")
        blocks.append("\n".join(cp_lines))

        if matrix:
            if detail:
                blocks.append(_format_matrix_block(matrix, is_group=is_group, detail=True, allowed=allowed))
            elif is_group:
                elim_row = next((r for r in matrix if r.get("row_key") == "eliminations"), None)
                elim_rev = elim_row.get("revenue_idr") if elim_row else None
                _collect_num(allowed, elim_rev)
                blocks.append(f"Eliminasi antarunit: pendapatan {_format_idr_wa(elim_rev)} (status siap konsolidasi).")
            else:
                unit_rows = [r for r in matrix if r.get("row_type") == "unit"]
                child_names = " dan ".join(str(r.get("label") or "") for r in unit_rows)
                _collect_num(allowed, len(unit_rows))
                blocks.append(f"Sub-konsolidasi {len(unit_rows)} cabang ({child_names}).")

    elif eff_section == "Laba_Rugi":
        lines = ["Pos laba rugi"]
        _add_metric_line(lines, lr_rows, "GRP-4100", "Pendapatan usaha", with_comp=detail)
        if detail:
            _add_metric_line(lines, lr_rows, "GRP-5100", "HPP eksternal")
            _add_metric_line(lines, lr_rows, "GRP-5900", "HPP antarunit")
        _add_metric_line(lines, lr_rows, "GRP-5000", "Total beban pokok pendapatan")
        _add_metric_line(lines, lr_rows, "GRP-GP", "Laba kotor")
        _add_metric_line(lines, lr_rows, "GRP-6100", "Beban operasional")
        _add_metric_line(lines, lr_rows, "GRP-EBITDA", "EBITDA")
        if detail:
            _add_metric_line(lines, lr_rows, "GRP-EBIT", "Laba operasional (EBIT)")
            _add_metric_line(lines, lr_rows, "GRP-7100", "Estimasi PPh badan")
        _add_metric_line(lines, lr_rows, "GRP-NI", "Laba bersih", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lines, lr_rows, "GRP-GM", "Margin kotor")
            _add_metric_line(lines, lr_rows, "GRP-EBITDAM", "Margin EBITDA")
        _add_metric_line(lines, lr_rows, "GRP-NM", "Margin bersih")
        blocks.append("\n".join(lines))

    elif eff_section == "Arus_Kas":
        lines = ["Pos arus kas"]
        _add_metric_line(lines, ak_rows, "CF-BEGIN", "Saldo kas awal periode")
        _add_metric_line(lines, ak_rows, "CF-IN", "Penerimaan dari pelanggan")
        if detail:
            _add_metric_line(lines, ak_rows, "CF-HPP", "Pembayaran bahan baku dan HPP")
            _add_metric_line(lines, ak_rows, "CF-OPEX", "Pembayaran gaji dan operasional")
            _add_metric_line(lines, ak_rows, "CF-TAXWC", "Pembayaran pajak dan modal kerja")
        _add_metric_line(lines, ak_rows, "CF-CFO", "Arus kas bersih operasi (CFO)", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lines, ak_rows, "CF-CFI", "Aktivitas investasi")
            _add_metric_line(lines, ak_rows, "CF-CFF", "Aktivitas pendanaan")
        _add_metric_line(lines, ak_rows, "CF-FCF", "Arus kas bebas (FCF)")
        _add_metric_line(lines, ak_rows, "CF-NET", "Kenaikan atau penurunan bersih kas")
        _add_metric_line(lines, ak_rows, "CF-END", "Saldo kas akhir periode", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lines, ak_rows, "CF-CONV", "Rasio konversi kas")
        _add_metric_line(lines, ak_rows, "CF-RUN", "Ketahanan kas")
        blocks.append("\n".join(lines))

    elif eff_section == "Neraca":
        lines = ["Pos neraca"]
        _add_metric_line(lines, bs_rows, "BS-CASH", "Kas dan setara kas")
        _add_metric_line(lines, bs_rows, "BS-AR", "Piutang usaha neto")
        _add_metric_line(lines, bs_rows, "BS-INV", "Persediaan dan aset lancar lainnya")
        _add_metric_line(lines, bs_rows, "BS-CA", "Total aset lancar")
        _add_metric_line(lines, bs_rows, "BS-FA", "Aset tetap dan tidak lancar neto")
        _add_metric_line(lines, bs_rows, "BS-TA", "Total aset", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lines, bs_rows, "BS-AP", "Utang usaha")
            _add_metric_line(lines, bs_rows, "BS-TAX", "Utang pajak kini")
            _add_metric_line(lines, bs_rows, "BS-CL", "Total liabilitas jangka pendek")
            _add_metric_line(lines, bs_rows, "BS-LTD", "Liabilitas jangka panjang")
        _add_metric_line(lines, bs_rows, "BS-TL", "Total liabilitas")
        _add_metric_line(lines, bs_rows, "BS-EQ", "Total ekuitas", with_comp=detail)
        if detail:
            _add_metric_line(lines, bs_rows, "BS-TLE", "Total liabilitas dan ekuitas")
        blocks.append("\n".join(lines))

    elif eff_section == "Pajak":
        lines = ["Pos perpajakan"]
        _add_metric_line(lines, tx_rows, "TX-EBT", "DPP PPh badan (laba sebelum pajak)")
        _add_metric_line(lines, tx_rows, "TX-PPH", "PPh badan kini", bold=True, with_comp=detail)
        if detail:
            _add_metric_line(lines, tx_rows, "TX-DPP-PPN", "DPP PPN keluaran")
        _add_metric_line(lines, tx_rows, "TX-PPN-OUT", "PPN keluaran")
        _add_metric_line(lines, tx_rows, "TX-PPN-IN", "Kredit PPN masukan")
        _add_metric_line(lines, tx_rows, "TX-PPN-NET", "PPN neto terutang")
        _add_metric_line(lines, tx_rows, "TX-ETR", "Effective Tax Rate (ETR)")
        if detail:
            paid_rows = [r for k, r in tx_rows.items() if k.startswith("PAID-")]
            if paid_rows:
                lines.append("")
                lines.append("Bukti setor dan status pelaporan")
                for pr in paid_rows:
                    val_txt = _format_row_value(pr, allowed=allowed)
                    filed = pr.get("filing_status") or "belum tercatat"
                    lines.append(f"- {pr.get('label', pr['key'])}: {val_txt} (status: {filed})")
        blocks.append("\n".join(lines))

    elif eff_section == "Proyeksi_Kas":
        cp_periods = cp_sec.get("period_ids") or []
        first_label = _display_period_id(cp_periods[0], "monthly") if cp_periods else "bulan berikutnya"
        lines = [f"Proyeksi kas {first_label}"]
        for code, lbl, bold in (
            ("CP-OPEN", "Saldo awal kas proyeksi", False),
            ("CP-IN", "Penerimaan usaha proyeksi", False),
            ("CP-OUT", "Pengeluaran operasional dan pajak", False),
            ("CP-NET", "Arus kas bersih bulanan", False),
            ("CP-END", "Saldo akhir kas (skenario dasar)", True),
            ("CP-FLR", "Batas kas minimum 14 hari", False),
            ("CP-BUF", "Buffer di atas batas minimum", False),
        ):
            series = (cp_rows.get(code) or {}).get("series") or []
            raw_v = series[0] if series else None
            _collect_num(allowed, raw_v)
            val_txt = _format_idr_wa(raw_v)
            lines.append(f"- *{lbl} {val_txt}*" if bold else f"- {lbl} {val_txt}")
        if detail:
            for code, lbl in (
                ("CP-STR1", "Skenario piutang mundur"),
                ("CP-STR2", "Skenario tekanan ganda"),
            ):
                series = (cp_rows.get(code) or {}).get("series") or []
                raw_v = series[0] if series else None
                _collect_num(allowed, raw_v)
                lines.append(f"- {lbl} {_format_idr_wa(raw_v)}")
            end_series = (cp_rows.get("CP-END") or {}).get("series") or []
            if len(end_series) > 1 and cp_periods:
                lines.append("")
                lines.append("Proyeksi saldo akhir 6 bulan")
                for pid, val in zip(cp_periods, end_series, strict=False):
                    _collect_num(allowed, val)
                    lines.append(f"- {_display_period_id(pid, 'monthly')}: {_format_idr_wa(val)}")
        blocks.append("\n".join(lines))

    elif eff_section == "Kontribusi":
        if matrix:
            blocks.append(_format_matrix_block(matrix, is_group=is_group, detail=detail, allowed=allowed))
        else:
            lines = [f"Unit {short_unit} berdiri mandiri tanpa sub-cabang."]
            _add_metric_line(lines, lr_rows, "GRP-4100", "Pendapatan usaha", with_comp=detail)
            _add_metric_line(lines, lr_rows, "GRP-NI", "Laba bersih", bold=True, with_comp=detail)
            _add_metric_line(lines, ak_rows, "CF-END", "Kas akhir periode", with_comp=detail)
            blocks.append("\n".join(lines))

    if is_open:
        src_line = "Sumber: Buku analitik veriFAT Web (periode berjalan, terbitan final terkunci hingga tutup buku)"
    elif pub["published"] and not pub["needs_review"]:
        src_line = f"Sumber: Terbitan resmi Versi {pub['version']} (veriFAT Web)"
    elif pub["published"] and pub["needs_review"]:
        src_line = f"Sumber: Terbitan Versi {pub['version']} perlu tinjau ulang (terdapat pembaruan data)"
    else:
        src_line = "Sumber: Buku analitik veriFAT Web (belum terbit)"

    src_lines = [src_line]
    if is_open and detail:
        src_lines.append("Catatan: Pos akrual pajak, persediaan, dan neraca bersifat sementara hingga tutup buku.")
    elif is_open:
        src_lines.append("Periode belum tutup buku. Terbitan final terkunci hingga akhir periode.")
    blocks.append("\n".join(src_lines))

    has_detail = _section_has_detail(
        eff_section,
        consolidated_sections=consolidated_sections,
        matrix=matrix,
        lr_rows=lr_rows,
        ak_rows=ak_rows,
        bs_rows=bs_rows,
        tx_rows=tx_rows,
        cp_rows=cp_rows,
        is_open=is_open,
    )

    if not detail and has_detail and eff_section not in consolidated_sections:
        open_hint = (
            f' atau "{_display_period_id(periods_info["open_by_cycle"][eff_cycle], eff_cycle).lower()}" untuk periode berjalan'
            if not is_open and periods_info["open_by_cycle"].get(eff_cycle)
            else ""
        )
        if eff_section == "Proyeksi_Kas":
            hint = f'Ketik "rincian" untuk skenario tekanan dan proyeksi 6 bulan, ketik nama bab lain{open_hint}.'
        else:
            hint_detail = "pembanding anggaran, prakiraan, dan estimasi akhir periode" if is_open else "pembanding anggaran, prakiraan, dan periode lalu"
            hint = f'Ketik "rincian" untuk {hint_detail}, ketik nama bab (misal "neraca" atau "arus kas"){open_hint}.'
    else:
        hint = 'Ketik nama bab lain, ketik bulan lain, atau ketik "menu" untuk pilihan utama.'
    blocks.append(hint)

    return {
        "raw_card": _wa_sections(*blocks),
        "metrics": metrics,
        "extra_allowed_numbers": allowed,
        "effective_period": eff_period,
        "effective_cycle": eff_cycle,
        "report_section": eff_section,
        "available": True,
        "has_detail": has_detail,
    }
