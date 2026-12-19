"""Penyusun dan pengirim pesan WhatsApp otonom berbasis penerima (Gaya 1 hierarkis + Pola A nol spam)."""

from __future__ import annotations

import logging
import uuid
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import httpx

from engine import (
    ZERO_DECIMAL,
    get_entity_level,
    list_child_entities,
    quantize_money,
)
from web.backend.services.auth import Operator, _load_operator_by_id
from web.backend.services.bot_ai.core_analyzer import (
    _compact_range_id,
    _format_cash_flow_lines,
    _format_decimal_id,
    _long_date_id,
    _query_duckdb_ar_summary,
    format_idr_wa,
    short_unit_label,
    wa_sections,
)
from web.backend.services.common import digest, load_entity_profiles
from web.backend.services.erp_oauth import decrypt_secret
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)
from web.backend.services.wa_transport import WhatsAppTransport, validate_wa_message

LOG = logging.getLogger(__name__)
VALID_RECIPIENT_ROLE_PROFILES: tuple[str, ...] = ("auto", "executive", "unit_manager", "branch_head")


def resolve_effective_mode(role_profile: str, total_entities: int) -> str:
    """Menentukan mode penyusunan pesan WA ('single', 'multi', atau 'none') berdasarkan tupoksi dan jumlah entitas."""
    if total_entities <= 0:
        return "none"
    if role_profile == "executive":
        return "multi"
    return "single" if total_entities == 1 else "multi"


def build_operator_operational_tree(
    root: Path,
    company_id: str,
    operator: Operator,
    *,
    filter_entity_id: str | None = None,
) -> tuple[list[dict[str, Any]], list[str], int]:
    """Menyusun pohon unit dan cabang operasional berdasarkan hak akses baca operator."""
    profiles = load_entity_profiles(root, company_id)
    ordered_units = sorted(eid for eid, prof in profiles.items() if get_entity_level(prof) == "unit")
    ordered_branches = sorted(eid for eid, prof in profiles.items() if get_entity_level(prof) == "branch")

    allowed_filter: set[str] | None = None
    if filter_entity_id and filter_entity_id != company_id:
        allowed_filter = {filter_entity_id, *list_child_entities(profiles, filter_entity_id)}

    unit_nodes: list[dict[str, Any]] = []
    covered_branches: set[str] = set()
    for uid in ordered_units:
        if allowed_filter is not None and uid not in allowed_filter:
            continue
        if not operator.has_permission(company_id, uid, "read"):
            continue
        children = [
            cid
            for cid in list_child_entities(profiles, uid)
            if (allowed_filter is None or cid in allowed_filter) and operator.has_permission(company_id, cid, "read")
        ]
        unit_nodes.append({"entity_id": uid, "children": children})
        covered_branches.update(children)

    orphan_branches: list[str] = []
    for bid in ordered_branches:
        if bid in covered_branches:
            continue
        if allowed_filter is not None and bid not in allowed_filter:
            continue
        if operator.has_permission(company_id, bid, "read"):
            orphan_branches.append(bid)

    total_entities = sum(1 + len(u["children"]) for u in unit_nodes) + len(orphan_branches)
    return unit_nodes, orphan_branches, total_entities


def build_wa_preferences_payload(
    root: Path,
    company_id: str,
    operator: Operator,
    wa_row: dict[str, Any] | None = None,
    *,
    filter_entity_id: str | None = None,
) -> dict[str, Any]:
    """Menyusun objek wa_preferences beserta effective_mode dan effective_entity_count sesuai kontrak OpenAPI."""
    raw_role = str((wa_row or {}).get("recipient_role_profile") or "auto").strip().lower()
    role_profile = raw_role if raw_role in VALID_RECIPIENT_ROLE_PROFILES else "auto"
    _, _, total_entities = build_operator_operational_tree(
        root,
        company_id,
        operator,
        filter_entity_id=filter_entity_id,
    )
    return {
        "recipient_role_profile": role_profile,
        "digest_daily_cash": bool(wa_row.get("digest_daily_cash", True)) if wa_row is not None else True,
        "digest_urgent_bills": bool(wa_row.get("digest_urgent_bills", True)) if wa_row is not None else True,
        "digest_weekly_cash": bool(wa_row.get("digest_weekly_cash", True)) if wa_row is not None else True,
        "digest_monthly_report": bool(wa_row.get("digest_monthly_report", True)) if wa_row is not None else True,
        "effective_mode": resolve_effective_mode(role_profile, total_entities),
        "effective_entity_count": total_entities,
    }


def _join_id(items: list[str]) -> str:
    if not items:
        return ""
    if len(items) == 1:
        return items[0]
    if len(items) == 2:
        return f"{items[0]} dan {items[1]}"
    return ", ".join(items[:-1]) + f", dan {items[-1]}"


def _nested_branch_label(parent_short: str, child_short: str) -> str:
    prefix = f"{parent_short} "
    if child_short.startswith(prefix) and len(child_short) > len(prefix):
        return child_short[len(prefix) :].strip()
    return child_short


def _movement_phrase(net_raw: Any) -> str:
    if net_raw in (None, "", "n.a."):
        return ""
    net = quantize_money(net_raw)
    if net > ZERO_DECIMAL:
        return f"naik {format_idr_wa(net)}"
    if net < ZERO_DECIMAL:
        return f"turun {format_idr_wa(abs(net))}"
    return "tetap"


def load_bound_recipients_with_operational_tree(
    conn: Any,
    root: Path,
    company_id: str,
    *,
    filter_entity_id: str | None = None,
) -> list[dict[str, Any]]:
    """Memuat penerima WA aktif beserta pohon RBAC entitas operasional dan preferensi tupoksi."""
    rows = conn.execute(
        """
        SELECT b.user_id, b.phone_enc, b.phone_sha256, b.masked_number,
               b.recipient_role_profile, b.digest_daily_cash, b.digest_urgent_bills,
               b.digest_weekly_cash, b.digest_monthly_report,
               u.id, u.username, u.full_name, u.company_id, u.is_demo
        FROM user_wa_bindings b
        JOIN app_users u ON u.id = b.user_id
        WHERE b.company_id = %s AND u.is_active = TRUE
        ORDER BY b.phone_sha256 ASC, b.user_id ASC
        """,
        (company_id,),
    ).fetchall()

    recipients: list[dict[str, Any]] = []
    seen_phones: set[str] = set()
    for row in rows:
        row_dict = dict(row)
        phone_sha = str(row_dict["phone_sha256"])
        if phone_sha in seen_phones:
            continue
        plain_phone = decrypt_secret(str(row_dict["phone_enc"]))
        if not plain_phone:
            continue
        op = _load_operator_by_id(conn, row_dict, root=root)
        unit_nodes, orphan_branches, total_entities = build_operator_operational_tree(
            root,
            company_id,
            op,
            filter_entity_id=filter_entity_id,
        )
        if total_entities == 0:
            continue

        raw_role = str(row_dict.get("recipient_role_profile") or "auto").strip().lower()
        role_profile = raw_role if raw_role in VALID_RECIPIENT_ROLE_PROFILES else "auto"
        effective_mode = resolve_effective_mode(role_profile, total_entities)

        seen_phones.add(phone_sha)
        recipients.append(
            {
                "user_id": str(row_dict["user_id"]),
                "phone_e164": plain_phone,
                "phone_sha256": phone_sha,
                "masked_number": str(row_dict["masked_number"]),
                "units": unit_nodes,
                "orphan_branches": orphan_branches,
                "total_entities": total_entities,
                "recipient_role_profile": role_profile,
                "digest_daily_cash": bool(row_dict.get("digest_daily_cash", True)),
                "digest_urgent_bills": bool(row_dict.get("digest_urgent_bills", True)),
                "digest_weekly_cash": bool(row_dict.get("digest_weekly_cash", True)),
                "digest_monthly_report": bool(row_dict.get("digest_monthly_report", True)),
                "effective_mode": effective_mode,
            }
        )
    return recipients


def _entity_short(profiles: dict[str, dict[str, Any]], company_id: str, eid: str) -> str:
    name = str(profiles.get(eid, {}).get("entity_name") or eid)
    return short_unit_label(eid, name, company_id=company_id)


def _format_single_daily_cash(
    ov: dict[str, Any],
    *,
    short_unit: str,
    date_label: str,
) -> tuple[str, list[str]]:
    sm = ov["summary"]
    liquid = quantize_money(sm["liquid_cash_idr"])
    floor14 = quantize_money(sm["cash_floor_14d_idr"])
    runway = Decimal(str(sm.get("runway_days") or "0"))
    is_crit = liquid < floor14 or runway < Decimal(14)
    daily_series = ov.get("daily_series") or []

    if daily_series:
        last = daily_series[-1]
        day_lbl = _long_date_id(str(last["date"]))
        header = f"Kas harian {short_unit}\n{day_lbl}"
        flow_block = _format_cash_flow_lines(
            last["opening_balance"],
            last["cash_in"],
            last["cash_out"],
            last["net_cash"],
            last["closing_balance"],
            detail=False,
        )
    else:
        header = f"Kas harian {short_unit}\n{date_label}"
        flow_block = f"- *Saldo akhir {format_idr_wa(liquid)}*"

    crit_line = (
        f"Perhatian: ketahanan kas {_format_decimal_id(runway, places=1)} hari, di bawah batas aman 14 hari."
        if is_crit
        else ""
    )
    msg = wa_sections(
        header,
        flow_block,
        crit_line,
        "Sumber: buku analitik veriFAT Web",
        'Ketik "rincian" untuk batas aman kas atau "menu" untuk pilihan lain.',
    )
    return msg, ([short_unit] if is_crit else [])


def build_autonomous_cash_digest(
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    recipient_scope: dict[str, Any],
    dispatch_date: date,
) -> dict[str, Any] | None:
    """Menyusun pesan Kas Harian otonom (kartu penuh 5 baris untuk entitas tunggal, Gaya 1 untuk multi-entitas)."""
    total_entities = int(recipient_scope.get("total_entities") or 0)
    if total_entities <= 0:
        return None

    profiles = load_entity_profiles(root, company_id)
    units: list[dict[str, Any]] = list(recipient_scope.get("units") or [])
    orphans: list[str] = list(recipient_scope.get("orphan_branches") or [])
    date_label = _long_date_id(dispatch_date.isoformat())
    effective_mode = str(
        recipient_scope.get("effective_mode")
        or resolve_effective_mode(str(recipient_scope.get("recipient_role_profile") or "auto"), total_entities)
    )

    if effective_mode == "single" and total_entities == 1:
        only_id = units[0]["entity_id"] if units else orphans[0]
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=only_id)
        short_name = _entity_short(profiles, company_id, only_id)
        raw_text, crit = _format_single_daily_cash(ov, short_unit=short_name, date_label=date_label)
        wa_text = validate_wa_message(raw_text)
        return {
            "wa_text": wa_text,
            "mode": "single",
            "critical_entities": crit,
            "payload_sha256": digest({"mode": "single", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
        }

    # Mode Multi-Entitas: Gaya 1 Ringkas Hierarkis
    if len(units) == 1 and not orphans:
        title = f"Kas harian {_entity_short(profiles, company_id, units[0]['entity_id'])}"
    else:
        title = "Kas harian seluruh unit"

    unit_blocks: list[str] = []
    critical_entities: list[str] = []
    latest_day_label = date_label

    def _read_cash(eid: str) -> tuple[Decimal, Decimal, Decimal, bool, str, str]:
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=eid)
        sm = ov["summary"]
        liquid = quantize_money(sm["liquid_cash_idr"])
        floor14 = quantize_money(sm["cash_floor_14d_idr"])
        runway = Decimal(str(sm.get("runway_days") or "0"))
        is_crit = liquid < floor14 or runway < Decimal(14)
        daily_series = ov.get("daily_series") or []
        move_txt = _movement_phrase(daily_series[-1]["net_cash"]) if daily_series else ""
        day_lbl = _long_date_id(str(daily_series[-1]["date"])) if daily_series else date_label
        return liquid, floor14, runway, is_crit, move_txt, day_lbl

    for u_node in units:
        uid = str(u_node["entity_id"])
        u_short = _entity_short(profiles, company_id, uid)
        liquid, _, runway, is_crit, move_txt, day_lbl = _read_cash(uid)
        latest_day_label = day_lbl
        if is_crit:
            critical_entities.append(u_short)
        status_txt = "Kritis" if is_crit else "Aman"
        move_suffix = f" ({move_txt})" if move_txt else ""
        lines = [
            f"*{u_short}* ({status_txt}, {_format_decimal_id(runway, places=1)} hari)",
            f"- *Akhir {format_idr_wa(liquid)}*{move_suffix}",
        ]
        for cid in u_node.get("children") or []:
            c_short = _entity_short(profiles, company_id, cid)
            c_nested = _nested_branch_label(u_short, c_short)
            c_liq, _, c_runway, c_crit, c_move, _ = _read_cash(cid)
            if c_crit:
                critical_entities.append(c_short)
            c_status = "Kritis" if c_crit else "Aman"
            c_move_part = f"{c_move}, " if c_move else ""
            lines.append(
                f"  - {c_nested}: {format_idr_wa(c_liq)} ({c_move_part}{c_status} {_format_decimal_id(c_runway, places=1)} hari)"
            )
        unit_blocks.append("\n".join(lines))

    for bid in orphans:
        b_short = _entity_short(profiles, company_id, bid)
        liquid, _, runway, is_crit, move_txt, day_lbl = _read_cash(bid)
        latest_day_label = day_lbl
        if is_crit:
            critical_entities.append(b_short)
        status_txt = "Kritis" if is_crit else "Aman"
        move_suffix = f" ({move_txt})" if move_txt else ""
        unit_blocks.append(
            "\n".join(
                (
                    f"*{b_short}* ({status_txt}, {_format_decimal_id(runway, places=1)} hari)",
                    f"- *Akhir {format_idr_wa(liquid)}*{move_suffix}",
                )
            )
        )

    header = f"{title}\n{latest_day_label}"
    crit_line = (
        f"Perhatian: {_join_id(critical_entities)} di bawah batas aman 14 hari."
        if critical_entities
        else ""
    )
    wa_text = validate_wa_message(
        wa_sections(
            header,
            *unit_blocks,
            crit_line,
            "Sumber: buku analitik veriFAT Web",
            'Ketik "kas <nama unit>" untuk rincian masuk/keluar, atau "menu" untuk pilihan lain.',
        )
    )
    return {
        "wa_text": wa_text,
        "mode": "multi",
        "critical_entities": critical_entities,
        "payload_sha256": digest({"mode": "multi", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
    }


def _bill_counts_phrase(overdue_cnt: int, due_cnt: int, days: int) -> str:
    parts: list[str] = []
    if overdue_cnt > 0:
        parts.append(f"{overdue_cnt} lewat tempo")
    if due_cnt > 0:
        parts.append(f"{due_cnt} jatuh tempo <= {days} hari")
    return ", ".join(parts)


def build_autonomous_bills_digest(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    recipient_scope: dict[str, Any],
    dispatch_date: date,
    include_ap: bool = True,
    include_ar: bool = True,
    ap_threshold_days: int = 7,
    ar_threshold_days: int = 7,
) -> dict[str, Any] | None:
    """Pola A: 1 pesan gabungan AP & AR mendesak per penerima; mengembalikan None bila seluruh entitas bersih."""
    total_entities = int(recipient_scope.get("total_entities") or 0)
    if total_entities <= 0 or (not include_ap and not include_ar):
        return None

    profiles = load_entity_profiles(root, company_id)
    units: list[dict[str, Any]] = list(recipient_scope.get("units") or [])
    orphans: list[str] = list(recipient_scope.get("orphan_branches") or [])
    date_label = _long_date_id(dispatch_date.isoformat())

    def _read_bills(eid: str) -> dict[str, Any]:
        ap_urgent = ZERO_DECIMAL
        ap_overdue = ZERO_DECIMAL
        ap_due7 = ZERO_DECIMAL
        ap_overdue_cnt = 0
        ap_due7_cnt = 0
        if include_ap:
            pay = get_monitoring_payables(root=root, db_path=db_path, company_id=company_id, entity_id=eid, pg_conn=conn)
            sm = pay["summary"]
            ap_overdue = quantize_money(sm.get("overdue_idr", "0"))
            ap_due7 = quantize_money(sm.get("due_7d_idr", "0"))
            ap_urgent = quantize_money(ap_overdue + ap_due7)
            ap_overdue_cnt = int(sm.get("overdue_count", 0))
            ap_due7_cnt = int(sm.get("due_7d_count", 0))

        ar_urgent = ZERO_DECIMAL
        ar_overdue = ZERO_DECIMAL
        ar_due_soon = ZERO_DECIMAL
        ar_overdue_cnt = 0
        ar_due_soon_cnt = 0
        if include_ar:
            ar = _query_duckdb_ar_summary(
                db_path, company_id, [eid], as_of=dispatch_date, threshold_days=ar_threshold_days
            )
            ar_overdue = quantize_money(ar["total_overdue_ar_idr"])
            ar_due_soon = quantize_money(ar["total_due_soon_ar_idr"])
            ar_urgent = quantize_money(ar_overdue + ar_due_soon)
            ar_overdue_cnt = int(ar.get("overdue_count", 0))
            ar_due_soon_cnt = int(ar.get("due_soon_count", 0))

        return {
            "ap_urgent": ap_urgent,
            "ap_overdue": ap_overdue,
            "ap_due7": ap_due7,
            "ap_overdue_cnt": ap_overdue_cnt,
            "ap_due7_cnt": ap_due7_cnt,
            "ar_urgent": ar_urgent,
            "ar_overdue": ar_overdue,
            "ar_due_soon": ar_due_soon,
            "ar_overdue_cnt": ar_overdue_cnt,
            "ar_due_soon_cnt": ar_due_soon_cnt,
        }

    effective_mode = str(
        recipient_scope.get("effective_mode")
        or resolve_effective_mode(str(recipient_scope.get("recipient_role_profile") or "auto"), total_entities)
    )
    if effective_mode == "single" and total_entities == 1:
        only_id = units[0]["entity_id"] if units else orphans[0]
        b = _read_bills(only_id)
        if b["ap_urgent"] <= ZERO_DECIMAL and b["ar_urgent"] <= ZERO_DECIMAL:
            return None
        short_name = _entity_short(profiles, company_id, only_id)
        header = f"Tagihan mendesak {short_name}\n{date_label}"
        blocks: list[str] = []
        if b["ap_urgent"] > ZERO_DECIMAL:
            ap_lines = [
                "Utang pemasok (perlu bayar)",
                f"- Total mendesak {format_idr_wa(b['ap_urgent'])} ({b['ap_overdue_cnt'] + b['ap_due7_cnt']} faktur)",
            ]
            if b["ap_overdue"] > ZERO_DECIMAL:
                ap_lines.append(f"- Lewat tempo {format_idr_wa(b['ap_overdue'])} ({b['ap_overdue_cnt']} faktur)")
            if b["ap_due7"] > ZERO_DECIMAL:
                ap_lines.append(
                    f"- Jatuh tempo {ap_threshold_days} hari {format_idr_wa(b['ap_due7'])} ({b['ap_due7_cnt']} faktur)"
                )
            blocks.append("\n".join(ap_lines))
        if b["ar_urgent"] > ZERO_DECIMAL:
            ar_lines = [
                "Piutang klien (perlu tagih)",
                f"- Total mendesak {format_idr_wa(b['ar_urgent'])} ({b['ar_overdue_cnt'] + b['ar_due_soon_cnt']} faktur)",
            ]
            if b["ar_overdue"] > ZERO_DECIMAL:
                ar_lines.append(f"- Lewat tempo {format_idr_wa(b['ar_overdue'])} ({b['ar_overdue_cnt']} faktur)")
            if b["ar_due_soon"] > ZERO_DECIMAL:
                ar_lines.append(
                    f"- Jatuh tempo {ar_threshold_days} hari {format_idr_wa(b['ar_due_soon'])} ({b['ar_due_soon_cnt']} faktur)"
                )
            blocks.append("\n".join(ar_lines))
        wa_text = validate_wa_message(
            wa_sections(header, *blocks, "Sumber: buku analitik veriFAT Web", 'Ketik "tagihan" untuk daftar faktur lengkap.')
        )
        return {
            "wa_text": wa_text,
            "mode": "single",
            "payload_sha256": digest({"mode": "single_bills", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
        }

    ap_lines: list[str] = []
    ar_lines: list[str] = []

    def _append_unit_or_branch(
        target_lines: list[str],
        *,
        label: str,
        urgent: Decimal,
        overdue_cnt: int,
        due_cnt: int,
        days: int,
        indent: str = "",
    ) -> None:
        total_cnt = overdue_cnt + due_cnt
        phrase = _bill_counts_phrase(overdue_cnt, due_cnt, days)
        name_part = f"*{label}*" if not indent else label
        target_lines.append(f"{indent}- {name_part}: {total_cnt} faktur {format_idr_wa(urgent)} ({phrase})")

    for u_node in units:
        uid = str(u_node["entity_id"])
        u_short = _entity_short(profiles, company_id, uid)
        u_bills = _read_bills(uid)
        c_bills_map = {cid: _read_bills(cid) for cid in (u_node.get("children") or [])}

        # Utang pemasok (AP)
        child_ap_hits = [(cid, c_bills_map[cid]) for cid in (u_node.get("children") or []) if c_bills_map[cid]["ap_urgent"] > ZERO_DECIMAL]
        if u_bills["ap_urgent"] > ZERO_DECIMAL:
            _append_unit_or_branch(
                ap_lines,
                label=u_short,
                urgent=u_bills["ap_urgent"],
                overdue_cnt=u_bills["ap_overdue_cnt"],
                due_cnt=u_bills["ap_due7_cnt"],
                days=ap_threshold_days,
            )
            for cid, cb in child_ap_hits:
                c_nested = _nested_branch_label(u_short, _entity_short(profiles, company_id, cid))
                _append_unit_or_branch(
                    ap_lines,
                    label=c_nested,
                    urgent=cb["ap_urgent"],
                    overdue_cnt=cb["ap_overdue_cnt"],
                    due_cnt=cb["ap_due7_cnt"],
                    days=ap_threshold_days,
                    indent="  ",
                )
        elif child_ap_hits:
            for cid, cb in child_ap_hits:
                _append_unit_or_branch(
                    ap_lines,
                    label=_entity_short(profiles, company_id, cid),
                    urgent=cb["ap_urgent"],
                    overdue_cnt=cb["ap_overdue_cnt"],
                    due_cnt=cb["ap_due7_cnt"],
                    days=ap_threshold_days,
                )

        # Piutang klien (AR)
        child_ar_hits = [(cid, c_bills_map[cid]) for cid in (u_node.get("children") or []) if c_bills_map[cid]["ar_urgent"] > ZERO_DECIMAL]
        if u_bills["ar_urgent"] > ZERO_DECIMAL:
            _append_unit_or_branch(
                ar_lines,
                label=u_short,
                urgent=u_bills["ar_urgent"],
                overdue_cnt=u_bills["ar_overdue_cnt"],
                due_cnt=u_bills["ar_due_soon_cnt"],
                days=ar_threshold_days,
            )
            for cid, cb in child_ar_hits:
                c_nested = _nested_branch_label(u_short, _entity_short(profiles, company_id, cid))
                _append_unit_or_branch(
                    ar_lines,
                    label=c_nested,
                    urgent=cb["ar_urgent"],
                    overdue_cnt=cb["ar_overdue_cnt"],
                    due_cnt=cb["ar_due_soon_cnt"],
                    days=ar_threshold_days,
                    indent="  ",
                )
        elif child_ar_hits:
            for cid, cb in child_ar_hits:
                _append_unit_or_branch(
                    ar_lines,
                    label=_entity_short(profiles, company_id, cid),
                    urgent=cb["ar_urgent"],
                    overdue_cnt=cb["ar_overdue_cnt"],
                    due_cnt=cb["ar_due_soon_cnt"],
                    days=ar_threshold_days,
                )

    for bid in orphans:
        b_short = _entity_short(profiles, company_id, bid)
        bb = _read_bills(bid)
        if bb["ap_urgent"] > ZERO_DECIMAL:
            _append_unit_or_branch(
                ap_lines,
                label=b_short,
                urgent=bb["ap_urgent"],
                overdue_cnt=bb["ap_overdue_cnt"],
                due_cnt=bb["ap_due7_cnt"],
                days=ap_threshold_days,
            )
        if bb["ar_urgent"] > ZERO_DECIMAL:
            _append_unit_or_branch(
                ar_lines,
                label=b_short,
                urgent=bb["ar_urgent"],
                overdue_cnt=bb["ar_overdue_cnt"],
                due_cnt=bb["ar_due_soon_cnt"],
                days=ar_threshold_days,
            )

    if not ap_lines and not ar_lines:
        return None

    blocks = []
    if ap_lines:
        blocks.append("Utang pemasok (perlu bayar)\n" + "\n".join(ap_lines))
    if ar_lines:
        blocks.append("Piutang klien (perlu tagih)\n" + "\n".join(ar_lines))

    header = f"Tagihan mendesak hari ini\n{date_label}"
    wa_text = validate_wa_message(
        wa_sections(
            header,
            *blocks,
            "Sumber: buku analitik veriFAT Web",
            'Ketik "tagihan" atau "ap <nama unit>" untuk daftar faktur lengkap.',
        )
    )
    return {
        "wa_text": wa_text,
        "mode": "multi",
        "payload_sha256": digest({"mode": "multi_bills", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
    }


def build_autonomous_weekly_cash_digest(
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    recipient_scope: dict[str, Any],
    dispatch_date: date,
) -> dict[str, Any] | None:
    """Menyusun pesan Kas Mingguan otonom (tanpa konsolidasi, tanpa laporan keuangan, tanpa AP/AR)."""
    total_entities = int(recipient_scope.get("total_entities") or 0)
    if total_entities <= 0:
        return None

    profiles = load_entity_profiles(root, company_id)
    units: list[dict[str, Any]] = list(recipient_scope.get("units") or [])
    orphans: list[str] = list(recipient_scope.get("orphan_branches") or [])
    date_label = _long_date_id(dispatch_date.isoformat())
    effective_mode = str(
        recipient_scope.get("effective_mode")
        or resolve_effective_mode(str(recipient_scope.get("recipient_role_profile") or "auto"), total_entities)
    )

    def _read_weekly(eid: str) -> tuple[Decimal, Decimal, bool, str, str, dict[str, Any] | None]:
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=eid)
        sm = ov["summary"]
        liquid = quantize_money(sm["liquid_cash_idr"])
        floor14 = quantize_money(sm["cash_floor_14d_idr"])
        runway = Decimal(str(sm.get("runway_days") or "0"))
        is_crit = liquid < floor14 or runway < Decimal(14)
        weekly_series = ov.get("weekly_series") or []
        wk = weekly_series[-1] if weekly_series else None
        if wk:
            range_lbl = _compact_range_id(str(wk["week_start_date"]), str(wk["week_end_date"]))
            move_txt = _movement_phrase(wk["net_cash"])
            closing = quantize_money(wk["closing_balance"])
        else:
            range_lbl = date_label
            move_txt = ""
            closing = liquid
        return closing, runway, is_crit, move_txt, range_lbl, wk

    if effective_mode == "single" and total_entities == 1:
        only_id = units[0]["entity_id"] if units else orphans[0]
        short_name = _entity_short(profiles, company_id, only_id)
        closing, runway, is_crit, _, range_lbl, wk = _read_weekly(only_id)
        header = f"Kas mingguan {short_name}\n{range_lbl}"
        if wk:
            flow_block = _format_cash_flow_lines(
                wk["opening_balance"], wk["cash_in"], wk["cash_out"], wk["net_cash"], wk["closing_balance"], detail=False
            )
        else:
            flow_block = f"- *Saldo akhir {format_idr_wa(closing)}*"
        crit_line = (
            f"Perhatian: ketahanan kas {_format_decimal_id(runway, places=1)} hari, di bawah batas aman 14 hari."
            if is_crit
            else ""
        )
        wa_text = validate_wa_message(
            wa_sections(header, flow_block, crit_line, "Sumber: buku analitik veriFAT Web", 'Ketik "menu" untuk pilihan lain.')
        )
        return {
            "wa_text": wa_text,
            "mode": "single",
            "critical_entities": [short_name] if is_crit else [],
            "payload_sha256": digest({"mode": "single_weekly", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
        }

    if len(units) == 1 and not orphans:
        title = f"Kas mingguan {_entity_short(profiles, company_id, units[0]['entity_id'])}"
    else:
        title = "Kas mingguan seluruh unit"

    unit_blocks: list[str] = []
    critical_entities: list[str] = []
    latest_range = date_label

    for u_node in units:
        uid = str(u_node["entity_id"])
        u_short = _entity_short(profiles, company_id, uid)
        closing, runway, is_crit, move_txt, range_lbl, _ = _read_weekly(uid)
        latest_range = range_lbl
        if is_crit:
            critical_entities.append(u_short)
        status_txt = "Kritis" if is_crit else "Aman"
        move_suffix = f" ({move_txt})" if move_txt else ""
        lines = [
            f"*{u_short}* ({status_txt}, {_format_decimal_id(runway, places=1)} hari)",
            f"- *Akhir {format_idr_wa(closing)}*{move_suffix}",
        ]
        for cid in u_node.get("children") or []:
            c_short = _entity_short(profiles, company_id, cid)
            c_nested = _nested_branch_label(u_short, c_short)
            c_close, c_runway, c_crit, c_move, _, _ = _read_weekly(cid)
            if c_crit:
                critical_entities.append(c_short)
            c_status = "Kritis" if c_crit else "Aman"
            c_move_part = f"{c_move}, " if c_move else ""
            lines.append(
                f"  - {c_nested}: {format_idr_wa(c_close)} ({c_move_part}{c_status} {_format_decimal_id(c_runway, places=1)} hari)"
            )
        unit_blocks.append("\n".join(lines))

    for bid in orphans:
        b_short = _entity_short(profiles, company_id, bid)
        closing, runway, is_crit, move_txt, range_lbl, _ = _read_weekly(bid)
        latest_range = range_lbl
        if is_crit:
            critical_entities.append(b_short)
        status_txt = "Kritis" if is_crit else "Aman"
        move_suffix = f" ({move_txt})" if move_txt else ""
        unit_blocks.append(
            "\n".join(
                (
                    f"*{b_short}* ({status_txt}, {_format_decimal_id(runway, places=1)} hari)",
                    f"- *Akhir {format_idr_wa(closing)}*{move_suffix}",
                )
            )
        )

    header = f"{title}\n{latest_range}"
    crit_line = (
        f"Perhatian: {_join_id(critical_entities)} di bawah batas aman 14 hari."
        if critical_entities
        else ""
    )
    wa_text = validate_wa_message(
        wa_sections(
            header,
            *unit_blocks,
            crit_line,
            "Sumber: buku analitik veriFAT Web",
            'Ketik "kas <nama unit>" untuk detail kas atau "menu" untuk pilihan lain.',
        )
    )
    return {
        "wa_text": wa_text,
        "mode": "multi",
        "critical_entities": critical_entities,
        "payload_sha256": digest({"mode": "multi_weekly", "date": dispatch_date.isoformat(), "wa_text": wa_text}),
    }


def dispatch_recipient_autonomous_message(
    conn: Any,
    *,
    company_id: str,
    rule_key: str,
    dispatch_date: date,
    recipient: dict[str, Any],
    wa_text: str,
    payload_sha: str,
    transport: WhatsAppTransport,
    dry_run: bool,
) -> bool:
    """Mengirim pesan WA otonom secara idempoten per penerima; hanya mencatat log setelah kirim sukses."""
    already = conn.execute(
        """
        SELECT 1
        FROM alert_dispatch_logs
        WHERE company_id = %s
          AND entity_id = %s
          AND rule_key = %s
          AND dispatch_date = %s
          AND channel = 'whatsapp'
          AND target_hash = %s
        LIMIT 1
        """,
        (company_id, company_id, rule_key, dispatch_date, recipient["phone_sha256"]),
    ).fetchone()
    if already is not None:
        return False
    try:
        transport.send_text(recipient["phone_e164"], wa_text, dry_run=dry_run)
    except (httpx.HTTPError, OSError) as exc:
        LOG.warning(
            "Gagal mengirim pesan WA otonom (%s) ke %s: %s",
            rule_key,
            recipient.get("masked_number") or "penerima",
            exc,
        )
        return False
    inserted = conn.execute(
        """
        INSERT INTO alert_dispatch_logs (
            id, company_id, entity_id, rule_key, dispatch_date, channel, target_hash, payload_sha256
        )
        VALUES (%s, %s, %s, %s, %s, 'whatsapp', %s, %s)
        ON CONFLICT (company_id, entity_id, rule_key, dispatch_date, channel, target_hash) DO NOTHING
        RETURNING id
        """,
        (
            uuid.uuid4().hex,
            company_id,
            company_id,
            rule_key,
            dispatch_date,
            recipient["phone_sha256"],
            payload_sha,
        ),
    ).fetchone()
    return inserted is not None


__all__ = [
    "VALID_RECIPIENT_ROLE_PROFILES",
    "build_autonomous_bills_digest",
    "build_autonomous_cash_digest",
    "build_autonomous_weekly_cash_digest",
    "build_operator_operational_tree",
    "build_wa_preferences_payload",
    "dispatch_recipient_autonomous_message",
    "load_bound_recipients_with_operational_tree",
    "resolve_effective_mode",
]
