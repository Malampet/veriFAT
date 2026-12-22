"""Mesin analisis Decimal inti verifat-bot: Ringkasan Konteks Ruang Analis, jawaban kanonik, dan evaluator pengingat."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb

from engine import ZERO_DECIMAL, format_money, quantize_money
from engine.whatsapp_outbound import MONTH_NAMES_ID
from engine.whatsapp_outbound import _format_idr as _engine_format_idr
from web.backend.services.admin_audit import record_admin_audit
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.context_builder import build_analytical_context_packet
from web.backend.services.bot_ai.llm_provider import generate_audited_text
from web.backend.services.bot_ai.prompts import (
    build_analyst_lead_prompt,
    build_context_summary_prompt,
)
from web.backend.services.bot_ai.report_formatter import build_report_reply
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.services.common import (
    digest,
    load_entity_profiles,
    load_group_rules,
    utc_now_iso,
)
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.duckdb_sync_worker import duckdb_read_guard
from web.backend.services.financial_reports import calculate
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)
from web.backend.tools.seed_2026_jan_sep import ensure_fact_ar_invoices_seeded

DEFAULT_AS_OF = date(2026, 12, 18)

DEFAULT_ALERT_RULES: tuple[dict[str, Any], ...] = (
    {
        "rule_key": "ap_due_urgent",
        "label": "Utang Pemasok Jatuh Tempo (AP)",
        "enabled": True,
        "schedule_wib": "08:00",
        "threshold_days": 7,
        "threshold_pct": None,
        "channels": ["web", "whatsapp"],
    },
    {
        "rule_key": "ar_due_urgent",
        "label": "Piutang Klien Jatuh Tempo (AR)",
        "enabled": True,
        "schedule_wib": "08:00",
        "threshold_days": 7,
        "threshold_pct": None,
        "channels": ["web", "whatsapp"],
    },
    {
        "rule_key": "cash_floor_warning",
        "label": "Peringatan Batas Aman Kas 14 Hari",
        "enabled": True,
        "schedule_wib": "08:00",
        "threshold_days": 14,
        "threshold_pct": None,
        "channels": ["web", "whatsapp"],
    },
    {
        "rule_key": "spend_price_spike",
        "label": "Lonjakan Biaya Operasional",
        "enabled": True,
        "schedule_wib": "17:30",
        "threshold_days": None,
        "threshold_pct": "5.00",
        "channels": ["web", "whatsapp"],
    },
    {
        "rule_key": "daily_digest",
        "label": "Ringkasan Harian Kas dan Tagihan",
        "enabled": True,
        "schedule_wib": "17:30",
        "threshold_days": None,
        "threshold_pct": None,
        "channels": ["web", "whatsapp"],
    },
)


def _format_rp(val: Decimal | str | None) -> str:
    if val is None:
        return "n.a."
    dec = quantize_money(val)
    sign = "-" if dec < ZERO_DECIMAL else ""
    abs_val = abs(dec)
    whole, _, frac = f"{abs_val:.2f}".partition(".")
    grouped = f"{int(whole):,}".replace(",", ".")
    return f"{sign}Rp {grouped},{frac}"


_SHORT_UNIT_NAMES: dict[str, str] = {
    "bu_01_fnb": "Kuliner",
    "bu_02_retail": "Ritel",
    "bu_03_services": "Jasa",
    "bu_04_coffee": "Kedai Kopi",
    "bu_04_coffee_pusat": "Kedai Kopi Pusat",
    "bu_04_coffee_selatan": "Kedai Kopi Selatan",
}
_MAX_WA_INVOICES = 8


def short_unit_label(entity_id: str, entity_name: str, *, company_id: str = "") -> str:
    """Mengembalikan nama ringkas unit untuk tajuk pesan WhatsApp."""
    if company_id and entity_id == company_id:
        return "Konsolidasi Grup"
    return _SHORT_UNIT_NAMES.get(entity_id, entity_name)


def format_idr_wa(val: Decimal | str | None, *, signed: bool = False) -> str:
    """Memformat rupiah bulat bertitik dengan spasi setelah Rp sesuai standar verifat-bot."""
    if val in (None, "", "n.a."):
        return "n.a."
    return _engine_format_idr(val, signed=signed).replace("Rp", "Rp ", 1)


def _format_decimal_id(val: Decimal | str | None, *, places: int = 1, signed: bool = False) -> str:
    if val in (None, "", "n.a."):
        return "n.a."
    dec = Decimal(str(val))
    prefix = "+" if (signed and dec > ZERO_DECIMAL) else ""
    return f"{prefix}{dec:.{places}f}".replace(".", ",")


def wa_sections(*blocks: str) -> str:
    return "\n\n".join(block for block in blocks if block)


def _long_date_id(iso_str: str) -> str:
    try:
        parsed = date.fromisoformat(str(iso_str)[:10])
    except ValueError:
        return str(iso_str)
    return f"{parsed.day} {MONTH_NAMES_ID[parsed.month]} {parsed.year}"


def _compact_range_id(start_iso: str, end_iso: str) -> str:
    try:
        start = date.fromisoformat(str(start_iso)[:10])
        end = date.fromisoformat(str(end_iso)[:10])
    except ValueError:
        return f"{start_iso} sampai {end_iso}"
    if start == end:
        return _long_date_id(start_iso)
    if start.year == end.year and start.month == end.month:
        return f"{start.day} sampai {end.day} {MONTH_NAMES_ID[end.month]} {end.year}"
    if start.year == end.year:
        return f"{start.day} {MONTH_NAMES_ID[start.month]} sampai {end.day} {MONTH_NAMES_ID[end.month]} {end.year}"
    return f"{start.day} {MONTH_NAMES_ID[start.month]} {start.year} sampai {end.day} {MONTH_NAMES_ID[end.month]} {end.year}"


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


def _due_status_id(due_iso: str, as_of: date) -> str:
    try:
        due = date.fromisoformat(str(due_iso)[:10])
    except ValueError:
        return f"Jatuh tempo {due_iso}"
    delta = (as_of - due).days
    if delta > 0:
        return f"Lewat tempo {delta} hari (jatuh tempo {_long_date_id(due_iso)})"
    if delta == 0:
        return f"Jatuh tempo hari ini ({_long_date_id(due_iso)})"
    return f"Jatuh tempo {_long_date_id(due_iso)} (sisa {-delta} hari)"


def _resolve_members(root: Path, company_id: str, entity_id: str) -> tuple[list[str], dict[str, dict[str, Any]]]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id == company_id:
        rules = load_group_rules(root)
        raw_members = list(rules.get("group_scope_entity_ids", []))
        members = [
            m
            for m in raw_members
            if m not in profiles or profiles[m].get("entity_level", "unit") == "unit"
        ]
        if not members:
            members = sorted(
                eid for eid, prof in profiles.items() if prof.get("entity_level", "unit") == "unit"
            )
        return members, profiles
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")
    return [entity_id], profiles


def _query_duckdb_ar_summary(
    db_path: Path,
    company_id: str,
    members: list[str],
    *,
    as_of: date = DEFAULT_AS_OF,
    threshold_days: int = 7,
) -> dict[str, Any]:
    """Membaca ringkasan piutang klien deterministik langsung dari tabel DuckDB fact_ar_invoices."""
    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as conn:
        exists = conn.execute(
            "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'fact_ar_invoices'"
        ).fetchone()[0]
    if not exists:
        ensure_fact_ar_invoices_seeded(db_path, company_id=company_id, as_of=as_of)

    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as conn:
        rows = conn.execute(
            """
            SELECT entity_id, invoice_number, client_group, issue_date, due_date, amount_decimal, status
            FROM fact_ar_invoices
            WHERE company_id = ? AND entity_id = ANY(?)
            ORDER BY due_date ASC, invoice_number ASC
            """,
            [company_id, members],
        ).fetchall()

    total_open = ZERO_DECIMAL
    total_overdue = ZERO_DECIMAL
    total_due_soon = ZERO_DECIMAL
    open_count = 0
    overdue_count = 0
    due_soon_count = 0
    earliest_due: date | None = None
    items: list[dict[str, Any]] = []
    cutoff = as_of + timedelta(days=max(0, threshold_days))

    for ent_id, inv_no, client_group, issue_dt, due_dt, amt_raw, status in rows:
        amt = quantize_money(amt_raw)
        d_due = due_dt if isinstance(due_dt, date) else date.fromisoformat(str(due_dt))
        d_issue = issue_dt if isinstance(issue_dt, date) else date.fromisoformat(str(issue_dt))
        if status != "paid" and amt > ZERO_DECIMAL:
            total_open += amt
            open_count += 1
            if earliest_due is None or d_due < earliest_due:
                earliest_due = d_due
            if d_due < as_of or status == "overdue":
                total_overdue += amt
                overdue_count += 1
            elif d_due <= cutoff:
                total_due_soon += amt
                due_soon_count += 1
        items.append(
            {
                "entity_id": str(ent_id),
                "invoice_number": str(inv_no),
                "client_group": str(client_group),
                "issue_date": d_issue.isoformat(),
                "due_date": d_due.isoformat(),
                "amount_idr": format_money(amt),
                "status": str(status),
            }
        )

    return {
        "as_of": as_of.isoformat(),
        "total_open_ar_idr": format_money(total_open),
        "total_overdue_ar_idr": format_money(total_overdue),
        "total_due_soon_ar_idr": format_money(total_due_soon),
        "open_count": open_count,
        "overdue_count": overdue_count,
        "due_soon_count": due_soon_count,
        "earliest_due_date": earliest_due.isoformat() if earliest_due else None,
        "invoices": items,
    }


def get_alert_rules(conn: Any, company_id: str, entity_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT rule_key, enabled, schedule_wib, threshold_days, threshold_pct, channels, updated_by, updated_at
        FROM alert_rule_configs
        WHERE company_id = %s AND entity_id = %s
        """,
        (company_id, entity_id),
    ).fetchall()
    stored = {str(r["rule_key"]): r for r in rows}

    rules: list[dict[str, Any]] = []
    for default in DEFAULT_ALERT_RULES:
        key = default["rule_key"]
        row = stored.get(key)
        if row:
            pct_val = f"{Decimal(str(row['threshold_pct'])):.2f}" if row["threshold_pct"] is not None else None
            updated_at = row["updated_at"].isoformat() if hasattr(row["updated_at"], "isoformat") else str(row["updated_at"])
            rules.append(
                {
                    "rule_key": key,
                    "label": default["label"],
                    "enabled": bool(row["enabled"]),
                    "schedule_wib": str(row["schedule_wib"]),
                    "threshold_days": int(row["threshold_days"]) if row["threshold_days"] is not None else None,
                    "threshold_pct": pct_val,
                    "channels": list(row["channels"] or ["web", "whatsapp"]),
                    "updated_by": str(row["updated_by"]),
                    "updated_at": updated_at,
                }
            )
        else:
            rules.append(
                {
                    **default,
                    "updated_by": "system",
                    "updated_at": None,
                }
            )
    return rules


def save_alert_rules(
    conn: Any,
    company_id: str,
    entity_id: str,
    rules: list[dict[str, Any]],
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    valid_keys = {item["rule_key"] for item in DEFAULT_ALERT_RULES}
    for rule in rules:
        key = str(rule["rule_key"])
        if key not in valid_keys:
            raise ValueError(f"Kunci aturan pengingat tidak dikenal: {key}")
        pct = Decimal(str(rule["threshold_pct"])) if rule.get("threshold_pct") is not None else None
        days = int(rule["threshold_days"]) if rule.get("threshold_days") is not None else None
        channels = [ch for ch in (rule.get("channels") or ["web", "whatsapp"]) if ch in ("web", "whatsapp")]
        if not channels:
            channels = ["web"]
        conn.execute(
            """
            INSERT INTO alert_rule_configs (
                company_id, entity_id, rule_key, enabled, schedule_wib,
                threshold_days, threshold_pct, channels, updated_by, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
            ON CONFLICT (company_id, entity_id, rule_key)
            DO UPDATE SET
                enabled = EXCLUDED.enabled,
                schedule_wib = EXCLUDED.schedule_wib,
                threshold_days = EXCLUDED.threshold_days,
                threshold_pct = EXCLUDED.threshold_pct,
                channels = EXCLUDED.channels,
                updated_by = EXCLUDED.updated_by,
                updated_at = NOW()
            """,
            (
                company_id,
                entity_id,
                key,
                bool(rule.get("enabled", True)),
                str(rule.get("schedule_wib") or "08:00"),
                days,
                pct,
                channels,
                actor,
            ),
        )
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="alert_rule",
        resource_id=entity_id,
        action="update",
        summary=f"Menyimpan {len(rules)} aturan pengingat untuk entitas {entity_id}.",
        metadata={"rule_count": len(rules)},
    )
    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "is_customized": True,
        "rules": get_alert_rules(conn, company_id, entity_id),
        "updated_by": actor,
        "updated_at": utc_now_iso(),
    }


def has_custom_alert_rules(conn: Any, company_id: str, entity_id: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM alert_rule_configs WHERE company_id = %s AND entity_id = %s LIMIT 1",
        (company_id, entity_id),
    ).fetchone()
    return bool(row)


def reset_alert_rules(
    conn: Any,
    company_id: str,
    entity_id: str,
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    conn.execute(
        "DELETE FROM alert_rule_configs WHERE company_id = %s AND entity_id = %s",
        (company_id, entity_id),
    )
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="alert_rule",
        resource_id=entity_id,
        action="reset",
        summary=f"Mengembalikan aturan pengingat entitas {entity_id} ke bawaan sistem.",
        metadata={},
    )
    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "is_customized": False,
        "rules": get_alert_rules(conn, company_id, entity_id),
        "updated_by": actor,
        "updated_at": utc_now_iso(),
    }


def clone_alert_rules(
    conn: Any,
    company_id: str,
    source_entity_id: str,
    target_entity_ids: list[str],
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    source_rules = get_alert_rules(conn, company_id, source_entity_id)
    cleaned_targets = list(
        dict.fromkeys(str(t).strip() for t in target_entity_ids if str(t).strip() and str(t).strip() != source_entity_id)
    )
    if not cleaned_targets:
        raise ValueError("Pilih minimal satu entitas sasaran yang berbeda dari entitas sumber.")
    for target_id in cleaned_targets:
        save_alert_rules(
            conn,
            company_id,
            target_id,
            source_rules,
            actor=actor,
            actor_user_id=actor_user_id,
        )
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="alert_rule",
        resource_id=source_entity_id,
        action="clone",
        summary=f"Menyalin aturan pengingat dari {source_entity_id} ke {len(cleaned_targets)} entitas.",
        metadata={"targets": cleaned_targets},
    )
    return {
        "company_id": company_id,
        "source_entity_id": source_entity_id,
        "cloned_to": cleaned_targets,
        "count": len(cleaned_targets),
        "updated_by": actor,
        "updated_at": utc_now_iso(),
    }


def list_web_notifications(
    conn: Any,
    company_id: str,
    entity_id: str,
    *,
    status: str = "all",
    category: str = "all",
) -> dict[str, Any]:
    where = ["company_id = %s", "entity_id = %s"]
    params: list[Any] = [company_id, entity_id]
    if status != "all":
        where.append("status = %s")
        params.append(status)
    if category != "all":
        where.append("category = %s")
        params.append(category)

    rows = conn.execute(
        f"""
        SELECT id, category, severity, title, summary, amount_idr, due_date,
               target_route, status, snoozed_until, created_at, updated_at
        FROM web_notifications
        WHERE {' AND '.join(where)}
        ORDER BY created_at DESC, id ASC
        LIMIT 100
        """,
        params,
    ).fetchall()

    unread_row = conn.execute(
        """
        SELECT COUNT(*) AS cnt
        FROM web_notifications
        WHERE company_id = %s AND entity_id = %s AND status = 'unread'
        """,
        (company_id, entity_id),
    ).fetchone()

    items = [
        {
            "id": str(r["id"]),
            "category": str(r["category"]),
            "severity": str(r["severity"]),
            "title": str(r["title"]),
            "summary": str(r["summary"]),
            "amount_idr": format_money(r["amount_idr"]) if r["amount_idr"] is not None else None,
            "due_date": r["due_date"].isoformat() if hasattr(r["due_date"], "isoformat") else r["due_date"],
            "target_route": str(r["target_route"]),
            "status": str(r["status"]),
            "snoozed_until": r["snoozed_until"].isoformat()
            if r["snoozed_until"] is not None and hasattr(r["snoozed_until"], "isoformat")
            else r["snoozed_until"],
            "created_at": r["created_at"].isoformat() if hasattr(r["created_at"], "isoformat") else str(r["created_at"]),
        }
        for r in rows
    ]
    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "unread_count": int(unread_row["cnt"]) if unread_row else 0,
        "items": items,
    }


def update_web_notification(
    conn: Any,
    company_id: str,
    entity_id: str,
    notification_id: str,
    *,
    action: str,
    snooze_hours: int = 24,
) -> dict[str, Any]:
    if action == "mark_read":
        new_status = "read"
        snoozed_until = None
    elif action == "resolve":
        new_status = "resolved"
        snoozed_until = None
    elif action == "snooze":
        new_status = "snoozed"
        snoozed_until = datetime.now(UTC) + timedelta(hours=max(1, min(snooze_hours, 168)))
    else:
        raise ValueError("Aksi notifikasi harus mark_read, resolve, atau snooze.")

    row = conn.execute(
        """
        UPDATE web_notifications
        SET status = %s,
            snoozed_until = %s,
            updated_at = NOW()
        WHERE id = %s AND company_id = %s AND entity_id = %s
        RETURNING id, status, snoozed_until, updated_at
        """,
        (new_status, snoozed_until, notification_id, company_id, entity_id),
    ).fetchone()
    if row is None:
        raise KeyError("Notifikasi tidak ditemukan pada cakupan ini.")
    return {
        "id": str(row["id"]),
        "status": str(row["status"]),
        "snoozed_until": row["snoozed_until"].isoformat()
        if row["snoozed_until"] is not None and hasattr(row["snoozed_until"], "isoformat")
        else None,
        "updated_at": row["updated_at"].isoformat() if hasattr(row["updated_at"], "isoformat") else str(row["updated_at"]),
    }


def _upsert_notification_and_log(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    rule_key: str,
    category: str,
    severity: str,
    title: str,
    summary: str,
    amount_idr: Decimal | None,
    due_date: date | None,
    target_route: str,
    dispatch_date: date,
    channels: list[str],
) -> tuple[bool, dict[str, Any]]:
    clean_title = sanitize_llm_output(title, channel="web")
    clean_summary = sanitize_llm_output(summary, channel="web")
    dedup_key = f"{company_id}:{entity_id}:{rule_key}:{dispatch_date.isoformat()}"
    payload_sha = digest(
        {
            "company_id": company_id,
            "entity_id": entity_id,
            "rule_key": rule_key,
            "title": clean_title,
            "summary": clean_summary,
            "amount_idr": format_money(amount_idr) if amount_idr is not None else None,
        }
    )

    row = conn.execute(
        """
        INSERT INTO web_notifications (
            id, company_id, entity_id, category, severity, title, summary,
            amount_idr, due_date, target_route, status, dedup_key
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'unread', %s)
        ON CONFLICT (dedup_key) DO NOTHING
        RETURNING id
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            category,
            severity,
            clean_title,
            clean_summary,
            amount_idr,
            due_date,
            target_route,
            dedup_key,
        ),
    ).fetchone()
    created = row is not None

    for channel in channels:
        conn.execute(
            """
            INSERT INTO alert_dispatch_logs (
                id, company_id, entity_id, rule_key, dispatch_date, channel, target_hash, payload_sha256
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (company_id, entity_id, rule_key, dispatch_date, channel, target_hash) DO NOTHING
            """,
            (
                uuid.uuid4().hex,
                company_id,
                entity_id,
                rule_key,
                dispatch_date,
                channel,
                digest(f"{company_id}:{entity_id}:{channel}"),
                payload_sha,
            ),
        )

    return created, {
        "rule_key": rule_key,
        "category": category,
        "severity": severity,
        "title": clean_title,
        "summary": clean_summary,
        "amount_idr": format_money(amount_idr) if amount_idr is not None else None,
        "due_date": due_date.isoformat() if due_date else None,
        "dedup_key": dedup_key,
        "created": created,
    }


def evaluate_alert_rules(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    dispatch_date: date | None = None,
) -> dict[str, Any]:
    """Mengevaluasi 5 aturan pengingat AP/AR/Kas/Lonjakan/Ringkasan dan selisih eliminasi secara idempoten."""
    today = dispatch_date or DEFAULT_AS_OF
    members, profiles = _resolve_members(root, company_id, entity_id)
    entity_label = "Konsolidasi Grup" if entity_id == company_id else str(profiles[entity_id]["entity_name"])

    rules = {r["rule_key"]: r for r in get_alert_rules(conn, company_id, entity_id)}
    overview = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id)
    payables = get_monitoring_payables(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id, pg_conn=conn)
    ar_threshold = int(rules["ar_due_urgent"].get("threshold_days") or 7)
    ar_summary = _query_duckdb_ar_summary(db_path, company_id, members, as_of=today, threshold_days=ar_threshold)

    alerts: list[dict[str, Any]] = []
    created_count = 0

    # 1. AP Due Urgent
    ap_rule = rules["ap_due_urgent"]
    if ap_rule["enabled"]:
        ap_sum = payables["summary"]
        overdue_ap = quantize_money(ap_sum.get("overdue_idr", "0"))
        due7_ap = quantize_money(ap_sum.get("due_7d_idr", "0"))
        urgent_ap = overdue_ap + due7_ap
        if urgent_ap > ZERO_DECIMAL:
            sev = "critical" if overdue_ap > ZERO_DECIMAL else "warning"
            created, item = _upsert_notification_and_log(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                rule_key="ap_due_urgent",
                category="ap_due",
                severity=sev,
                title=f"Utang Pemasok Mendesak ({entity_label})",
                summary=(
                    f"Tagihan pemasok lewat tempo sebesar {_format_rp(overdue_ap)} dan jatuh tempo "
                    f"{ap_rule.get('threshold_days') or 7} hari sebesar {_format_rp(due7_ap)}."
                ),
                amount_idr=urgent_ap,
                due_date=today,
                target_route="/monitoring?tab=payables",
                dispatch_date=today,
                channels=ap_rule["channels"],
            )
            created_count += int(created)
            alerts.append(item)

    # 2. AR Due Urgent
    ar_rule = rules["ar_due_urgent"]
    if ar_rule["enabled"]:
        overdue_ar = quantize_money(ar_summary["total_overdue_ar_idr"])
        due_soon_ar = quantize_money(ar_summary["total_due_soon_ar_idr"])
        urgent_ar = overdue_ar + due_soon_ar
        if urgent_ar > ZERO_DECIMAL:
            sev = "critical" if overdue_ar > ZERO_DECIMAL else "warning"
            earliest = date.fromisoformat(ar_summary["earliest_due_date"]) if ar_summary["earliest_due_date"] else today
            created, item = _upsert_notification_and_log(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                rule_key="ar_due_urgent",
                category="ar_due",
                severity=sev,
                title=f"Piutang Klien Perlu Penagihan ({entity_label})",
                summary=(
                    f"Piutang klien lewat tempo sebesar {_format_rp(overdue_ar)} ({ar_summary['overdue_count']} faktur) "
                    f"dan total piutang terbuka sebesar {_format_rp(ar_summary['total_open_ar_idr'])}."
                ),
                amount_idr=urgent_ar,
                due_date=earliest,
                target_route="/monitoring?tab=ar",
                dispatch_date=today,
                channels=ar_rule["channels"],
            )
            created_count += int(created)
            alerts.append(item)

    # 3. Cash Floor Warning
    cash_rule = rules["cash_floor_warning"]
    if cash_rule["enabled"]:
        ov_sum = overview["summary"]
        liquid = quantize_money(ov_sum["liquid_cash_idr"])
        floor14 = quantize_money(ov_sum["cash_floor_14d_idr"])
        runway_days = Decimal(str(ov_sum.get("runway_days") or "0"))
        min_days = Decimal(str(cash_rule.get("threshold_days") or 14))
        if liquid < floor14 or runway_days < min_days:
            created, item = _upsert_notification_and_log(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                rule_key="cash_floor_warning",
                category="cash_floor",
                severity="critical" if liquid < floor14 else "warning",
                title=f"Peringatan Batas Aman Kas 14 Hari ({entity_label})",
                summary=(
                    f"Kas likuid sebesar {_format_rp(liquid)} dibandingkan batas aman kas 14 hari "
                    f"sebesar {_format_rp(floor14)} dengan runway {runway_days:.1f} hari."
                ),
                amount_idr=liquid,
                due_date=today,
                target_route="/monitoring",
                dispatch_date=today,
                channels=cash_rule["channels"],
            )
            created_count += int(created)
            alerts.append(item)

    # 4. Spend Price Spike (> threshold_pct)
    spike_rule = rules["spend_price_spike"]
    if spike_rule["enabled"]:
        threshold_pct = Decimal(str(spike_rule.get("threshold_pct") or "5.00"))
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            spike_row = dconn.execute(
                """
                SELECT segment_name, MAX(price_variance_pct) AS max_var, SUM(total_spend) AS spend_sum
                FROM fact_spend_monthly
                WHERE entity_id = ANY(?) AND price_variance_pct IS NOT NULL AND price_variance_pct >= ?
                GROUP BY 1
                ORDER BY 2 DESC
                LIMIT 1
                """,
                [members, threshold_pct / Decimal(100)],
            ).fetchone()
        if spike_row:
            seg_name, max_var, spend_sum = spike_row
            pct_disp = (Decimal(str(max_var)) * Decimal(100)).quantize(Decimal("0.01"))
            created, item = _upsert_notification_and_log(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                rule_key="spend_price_spike",
                category="cost_spike",
                severity="warning",
                title=f"Lonjakan Biaya pada {seg_name} ({entity_label})",
                summary=f"Terdeteksi kenaikan harga {pct_disp:.2f}% melebihi ambang {threshold_pct:.2f}% dengan total belanja {_format_rp(spend_sum)}.",
                amount_idr=quantize_money(spend_sum),
                due_date=today,
                target_route="/monitoring?tab=payables",
                dispatch_date=today,
                channels=spike_rule["channels"],
            )
            created_count += int(created)
            alerts.append(item)

    # 5. Consolidation Intercompany Mismatch (khusus grup)
    if entity_id == company_id:
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            mismatch = dconn.execute(
                """
                SELECT consolidation_period_id, COUNT(*), SUM(ABS(mismatch_amount))
                FROM fact_intercompany_elim
                WHERE elim_status = 'mismatch_blocked' OR ABS(mismatch_amount) > 0.00
                GROUP BY 1
                ORDER BY 1 DESC
                LIMIT 1
                """
            ).fetchone()
        if mismatch:
            m_period, m_cnt, m_amt = mismatch
            created, item = _upsert_notification_and_log(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                rule_key="consolidation_mismatch",
                category="consolidation",
                severity="critical",
                title=f"Selisih Eliminasi Antarunit Periode {m_period}",
                summary=f"Terdapat {int(m_cnt)} aturan antarunit berselisih senilai {_format_rp(m_amt)}. Penerbitan grup ditahan.",
                amount_idr=quantize_money(m_amt),
                due_date=today,
                target_route="/analyst",
                dispatch_date=today,
                channels=["web", "whatsapp"],
            )
            created_count += int(created)
            alerts.append(item)

    # 6. Daily Digest
    digest_rule = rules["daily_digest"]
    if digest_rule["enabled"]:
        liquid = quantize_money(overview["summary"]["liquid_cash_idr"])
        open_ap = quantize_money(payables["summary"]["total_open_idr"])
        open_ar = quantize_money(ar_summary["total_open_ar_idr"])
        created, item = _upsert_notification_and_log(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            rule_key="daily_digest",
            category="daily_digest",
            severity="info",
            title=f"Ringkasan Kas dan Tagihan ({entity_label})",
            summary=(
                f"Kas likuid {_format_rp(liquid)}, utang pemasok belum dibayar {_format_rp(open_ap)}, "
                f"dan piutang klien terbuka {_format_rp(open_ar)}."
            ),
            amount_idr=liquid,
            due_date=today,
            target_route="/monitoring",
            dispatch_date=today,
            channels=digest_rule["channels"],
        )
        created_count += int(created)
        alerts.append(item)

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "dispatch_date": today.isoformat(),
        "evaluated_rules": len(DEFAULT_ALERT_RULES),
        "notifications_created": created_count,
        "notifications_total": len(alerts),
        "alerts": alerts,
    }


def build_context_summary(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    cycle: str,
    period_id: str,
    section_key: str | None = None,
    approved_changes: list[dict[str, Any]] | None = None,
    http_client: Any = None,
) -> dict[str, Any]:
    """Menyusun Kartu Ringkasan Konteks Ruang Analis (pola Xero JAX, maks 3 sorotan Decimal, SHA-256 terverifikasi)."""
    changes = approved_changes or []
    with adjusted_book(db_path, company_id, changes) as (snap_path, source_sha, _):
        report = calculate(root, snap_path, company_id, entity_id, cycle, period_id)

    sections = report.get("sections", [])
    if not sections:
        raise ValueError("Laporan belum memiliki seksi untuk diringkas.")

    target_key = section_key or ("Ringkasan_Grup" if company_id == entity_id else "Laba_Rugi")
    section = next((s for s in sections if s["key"] == target_key), None)
    if section is None:
        raise ValueError(f"Seksi laporan {target_key} tidak tersedia pada cakupan ini.")

    numeric_rows = [
        r for r in section.get("rows", []) if r.get("value") not in (None, "n.a.")
    ]
    # Prioritaskan baris yang memiliki pembanding delta_pct atau bva_pct terbesar, lalu baris utama teratas.
    def _rank_row(row: dict[str, Any]) -> tuple[int, Decimal]:
        pct_raw = row.get("bva_pct") if row.get("bva_pct") is not None else row.get("period_delta_pct")
        if pct_raw not in (None, "n.a."):
            return (0, -abs(Decimal(str(pct_raw))))
        return (1, -abs(Decimal(str(row["value"]))))

    ranked = sorted(numeric_rows, key=_rank_row)[:3]
    highlights: list[dict[str, Any]] = []
    allowed_numbers: list[Decimal] = []

    for row in ranked:
        val_dec = quantize_money(row["value"])
        allowed_numbers.append(val_dec)
        unit = str(row.get("unit", "IDR"))
        higher_is_better = bool(row.get("higher_is_better", True))
        if row.get("budget") not in (None, "n.a.") and row.get("bva_pct") not in (None, "n.a."):
            comp_basis = "BvA"
            delta_raw = row.get("delta")
            pct_raw = row.get("bva_pct")
        elif row.get("prior") not in (None, "n.a.") and row.get("period_delta_pct") not in (None, "n.a."):
            comp_basis = "Periode Lalu"
            delta_raw = row.get("period_delta")
            pct_raw = row.get("period_delta_pct")
        else:
            comp_basis = "Aktual"
            delta_raw = None
            pct_raw = None

        delta_str = format_money(delta_raw) if delta_raw not in (None, "n.a.") else None
        pct_str = f"{Decimal(str(pct_raw)):.2f}" if pct_raw not in (None, "n.a.") else None
        if delta_str is not None:
            allowed_numbers.append(Decimal(delta_str))
        if pct_str is not None:
            allowed_numbers.append(Decimal(pct_str))

        val_text = f"{val_dec:.2f}%" if unit == "%" else (f"{val_dec:.1f} hari" if unit == "hari" else _format_rp(val_dec))
        if pct_str is not None:
            direction = "di atas" if Decimal(pct_str) >= ZERO_DECIMAL else "di bawah"
            explanation = f"{row['label']} tercatat {val_text}, berada {abs(Decimal(pct_str)):.2f}% {direction} acuan {comp_basis}."
        else:
            explanation = f"{row['label']} tercatat {val_text} pada periode {period_id}."

        highlights.append(
            {
                "metric_key": str(row["key"]),
                "label": str(row["label"]),
                "value_idr": format_money(val_dec),
                "comparator_basis": comp_basis,
                "delta_idr": delta_str,
                "delta_pct": pct_str,
                "higher_is_better": higher_is_better,
                "explanation": sanitize_llm_output(explanation, channel="web"),
            }
        )

    sec_title = str(section.get("title") or target_key)
    if highlights:
        top = highlights[0]
        fallback_headline = (
            f"Ringkasan {sec_title} periode {period_id}: {top['label']} tercatat "
            f"{_format_rp(top['value_idr'])} dengan {len(highlights)} pos utama terverifikasi."
        )
    else:
        fallback_headline = f"Ringkasan {sec_title} periode {period_id} telah diverifikasi terhadap buku analitik."

    packet = build_analytical_context_packet(
        conn,
        company_id=company_id,
        entity_id=entity_id,
        period_id=period_id,
        channel="web",
        decimal_facts={"section_key": target_key, "highlights": highlights},
        max_context_tokens=800,
    )
    summary_prompt = build_context_summary_prompt(
        fallback_headline=fallback_headline,
        approved_context=packet.approved_context,
    )
    llm_res = generate_audited_text(
        conn,
        company_id,
        prompt=summary_prompt,
        deterministic_fallback=fallback_headline,
        allowed_numbers=allowed_numbers,
        channel="web",
        http_client=http_client,
        approved_context_numbers=packet.approved_context_numbers,
        entity_id=entity_id,
        graph_name="context_summary",
        source_sha256=source_sha,
    )

    combined_sha = digest({"duckdb_sha256": source_sha, "section_key": target_key, "highlights": highlights})
    return {
        "section_key": target_key,
        "headline": llm_res["text"],
        "highlights": highlights,
        "source_sha256": combined_sha,
        "audit_status": "verified",
    }


def _format_cash_flow_lines(opening: Any, cash_in: Any, cash_out: Any, net_raw: Any, closing: Any, *, detail: bool) -> str:
    net = quantize_money(net_raw)
    if detail:
        mid_line = f"- Arus kas bersih {format_idr_wa(net, signed=True)}"
    elif net > ZERO_DECIMAL:
        mid_line = f"- Saldo naik {format_idr_wa(net)}"
    elif net < ZERO_DECIMAL:
        mid_line = f"- Saldo turun {format_idr_wa(abs(net))}"
    else:
        mid_line = "- Saldo tetap"
    return "\n".join(
        (
            f"- Saldo awal {format_idr_wa(opening)}",
            f"- Penjualan (kas masuk) {format_idr_wa(cash_in)}",
            f"- Kas keluar {format_idr_wa(cash_out)}",
            mid_line,
            f"- *Saldo akhir {format_idr_wa(closing)}*",
        )
    )


def _format_cash_status_card(
    ov: dict[str, Any],
    *,
    short_unit: str,
    liquid: Decimal,
    floor14: Decimal,
    buffer_amt: Decimal,
    runway: Decimal,
    detail: bool,
    sub_filter: str,
) -> str:
    source = "Sumber: buku analitik veriFAT Web"
    daily_series = ov.get("daily_series") or []
    status_label = "aman di atas batas 14 hari" if liquid >= floor14 else "di bawah batas 14 hari"
    if not daily_series:
        header = f"Kas harian {short_unit}\nPer {_long_date_id(str(ov.get('as_of') or DEFAULT_AS_OF.isoformat()))}"
        body = "\n".join(
            (
                f"- *Kas likuid {format_idr_wa(liquid)}*",
                f"- Batas aman 14 hari {format_idr_wa(floor14)}",
                f"- Penyangga kas {format_idr_wa(buffer_amt)}",
                f"- Ketahanan kas {_format_decimal_id(runway, places=1)} hari",
            )
        )
        return wa_sections(header, body, source, 'Ketik "menu" untuk pilihan lain.')

    last = daily_series[-1]
    day_label = _long_date_id(str(last["date"]))
    if sub_filter == "explain":
        net = quantize_money(last["net_cash"])
        if net > ZERO_DECIMAL:
            change = f"Saldo naik {format_idr_wa(net)} dari saldo awal."
        elif net < ZERO_DECIMAL:
            change = f"Saldo turun {format_idr_wa(abs(net))} dari saldo awal."
        else:
            change = "Saldo tetap karena kas masuk sama dengan kas keluar."
        body = "\n".join(
            (
                f"- Penjualan (kas masuk) {format_idr_wa(last['cash_in'])}",
                f"- Kas keluar {format_idr_wa(last['cash_out'])}",
                change,
            )
        )
        return wa_sections(
            f"Kas harian {short_unit}\n{day_label}",
            body,
            source,
            'Ketik "rincian" untuk detail likuiditas atau "menu" untuk pilihan lain.',
        )

    suffix = " (Rincian)" if detail else ""
    header = f"Kas harian {short_unit}{suffix}\n{day_label}"
    flow_block = _format_cash_flow_lines(
        last["opening_balance"], last["cash_in"], last["cash_out"], last["net_cash"], last["closing_balance"], detail=detail
    )
    if not detail:
        return wa_sections(header, flow_block, source, 'Ketik "rincian" untuk batas aman kas atau "menu" untuk pilihan lain.')

    liq_block = "\n".join(
        (
            "Likuiditas",
            f"- Batas aman 14 hari {format_idr_wa(floor14)}",
            f"- Penyangga kas {format_idr_wa(buffer_amt)}",
            f"- Ketahanan kas {_format_decimal_id(runway, places=1)} hari",
            f"- Status {status_label}",
        )
    )
    extra: list[str] = []
    if ov.get("is_group") and ov.get("units"):
        unit_rows = [
            f"- {short_unit_label(str(u['entity_id']), str(u.get('entity_name') or u['entity_id']))} {format_idr_wa(u['liquid_cash_idr'])}"
            for u in ov["units"]
        ]
        extra.append("Per unit\n" + "\n".join(unit_rows))
    return wa_sections(header, flow_block, liq_block, *extra, source, 'Ketik "menu" untuk pilihan lain.')


def _format_payables_card(
    ap: dict[str, Any],
    *,
    short_unit: str,
    unpaid: Decimal,
    overdue: Decimal,
    due7: Decimal,
    cnt: int,
    detail: bool,
    sub_filter: str,
) -> str:
    source = "Sumber: buku analitik veriFAT Web"
    sm = ap["summary"]
    as_of_str = str(ap.get("as_of") or DEFAULT_AS_OF.isoformat())
    as_of_dt = date.fromisoformat(as_of_str[:10])
    mode = sub_filter if sub_filter in ("overdue", "urgent") else "all"
    mode_title = {"overdue": "Tagihan lewat tempo", "urgent": "Tagihan jatuh tempo"}.get(mode, "Tagihan tempo")
    header = f"{mode_title} {short_unit}{' (Rincian)' if detail else ''}\nPer {_long_date_id(as_of_str)}"
    overdue_cnt = int(sm.get("overdue_count", 0))
    due7_cnt = int(sm.get("due_7d_count", 0))
    if mode == "overdue":
        total_line = f"*Total lewat tempo {format_idr_wa(overdue)} ({overdue_cnt} faktur)*"
    elif mode == "urgent":
        total_line = f"*Total jatuh tempo 7 hari {format_idr_wa(due7)} ({due7_cnt} faktur)*"
    else:
        total_line = f"*Total tagihan terbuka {format_idr_wa(unpaid)} ({cnt} faktur)*"

    if detail:
        open_invs = [inv for inv in ap.get("invoices", []) if inv.get("status") == "open"]
        if mode == "overdue":
            open_invs = [inv for inv in open_invs if inv.get("aging_bucket") == "overdue"]
        elif mode == "urgent":
            open_invs = [inv for inv in open_invs if inv.get("aging_bucket") == "due_7d"]
        if not open_invs:
            inv_block = "Tidak ada faktur pada cakupan ini."
        else:
            items = []
            for idx, inv in enumerate(open_invs[:_MAX_WA_INVOICES], 1):
                items.append(
                    "\n".join(
                        (
                            f"{idx}. {inv['invoice_id']} · {inv['supplier_name']}",
                            f"- Bahan: {inv['item_name']}",
                            f"- Nominal {format_idr_wa(inv['amount_idr'])}",
                            f"- {_due_status_id(str(inv['due_date']), as_of_dt)}",
                        )
                    )
                )
            if len(open_invs) > _MAX_WA_INVOICES:
                items.append(f"Dan {len(open_invs) - _MAX_WA_INVOICES} faktur lainnya pada veriFAT Web.")
            inv_block = "\n\n".join(items)
        return wa_sections(header, total_line, inv_block, source, 'Ketik "menu" untuk pilihan lain.')

    body = "\n".join(
        (
            total_line,
            f"- Jatuh tempo 7 hari {format_idr_wa(due7)} ({due7_cnt} faktur)",
            f"- Sudah lewat tempo {format_idr_wa(overdue)} ({overdue_cnt} faktur)",
        )
    )
    hint = 'Ketik "rincian" untuk melihat daftar faktur dan pemasoknya.' if cnt > 0 else 'Ketik "menu" untuk pilihan lain.'
    return wa_sections(header, body, source, hint)


def _format_receivables_card(
    ar: dict[str, Any],
    *,
    short_unit: str,
    open_ar: Decimal,
    overdue_ar: Decimal,
    due_soon: Decimal,
    cnt: int,
    detail: bool,
) -> str:
    source = "Sumber: buku analitik veriFAT Web"
    as_of_str = str(ar.get("as_of") or DEFAULT_AS_OF.isoformat())
    as_of_dt = date.fromisoformat(as_of_str[:10])
    header = f"Piutang klien {short_unit}{' (Rincian)' if detail else ''}\nPer {_long_date_id(as_of_str)}"
    overdue_cnt = int(ar.get("overdue_count", 0))
    due_cnt = int(ar.get("due_soon_count", 0))
    total_line = f"*Total piutang terbuka {format_idr_wa(open_ar)} ({cnt} faktur)*"

    if detail:
        open_invs = [inv for inv in ar.get("invoices", []) if inv.get("status") != "paid"]
        if not open_invs:
            inv_block = "Tidak ada faktur piutang pada cakupan ini."
        else:
            items = []
            for idx, inv in enumerate(open_invs[:_MAX_WA_INVOICES], 1):
                items.append(
                    "\n".join(
                        (
                            f"{idx}. {inv['invoice_number']} · {inv['client_group']}",
                            f"- Nominal {format_idr_wa(inv['amount_idr'])}",
                            f"- {_due_status_id(str(inv['due_date']), as_of_dt)}",
                        )
                    )
                )
            if len(open_invs) > _MAX_WA_INVOICES:
                items.append(f"Dan {len(open_invs) - _MAX_WA_INVOICES} faktur lainnya pada veriFAT Web.")
            inv_block = "\n\n".join(items)
        return wa_sections(header, total_line, inv_block, source, 'Ketik "menu" untuk pilihan lain.')

    body = "\n".join(
        (
            total_line,
            f"- Jatuh tempo 7 hari {format_idr_wa(due_soon)} ({due_cnt} faktur)",
            f"- Sudah lewat tempo {format_idr_wa(overdue_ar)} ({overdue_cnt} faktur)",
        )
    )
    hint = 'Ketik "rincian" untuk melihat daftar faktur piutang.' if cnt > 0 else 'Ketik "menu" untuk pilihan lain.'
    return wa_sections(header, body, source, hint)


def answer_canonical_intent(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    intent: str,
    company_id: str,
    entity_id: str,
    period_id: str,
    channel: str = "whatsapp",
    detail: bool = False,
    cycle_override: str | None = None,
    report_section: str = "",
    availability_check: bool = False,
    sub_filter: str = "",
    user_question: str = "",
    include_analyst_lead_in: bool = False,
    operator: Operator | None = None,
    http_client: Any = None,
) -> dict[str, Any]:
    """Mengeksekusi kueri Decimal teraudit dengan templat kartu deterministik dan narator analis opsional."""
    _ = operator
    members, profiles = _resolve_members(root, company_id, entity_id)
    entity_name = "Konsolidasi Grup" if entity_id == company_id else str(profiles[entity_id]["entity_name"])
    short_unit = short_unit_label(entity_id, entity_name, company_id=company_id)

    metrics: dict[str, str | int | None] = {}
    extra_allowed_numbers: list[Decimal | str | int] = []
    raw_card = ""
    has_detail = False

    if intent == "cash_status":
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id)
        sm = ov["summary"]
        liquid = quantize_money(sm["liquid_cash_idr"])
        floor14 = quantize_money(sm["cash_floor_14d_idr"])
        buffer_amt = quantize_money(liquid - floor14)
        runway = Decimal(str(sm.get("runway_days") or "0"))
        metrics = {
            "liquid_cash_idr": format_money(liquid),
            "cash_floor_14d_idr": format_money(floor14),
            "cash_buffer_idr": format_money(buffer_amt),
            "runway_days": f"{runway:.1f}",
        }
        daily_series = ov.get("daily_series") or []
        if daily_series:
            last_day = daily_series[-1]
            for fld in ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance"):
                if last_day.get(fld) is not None:
                    extra_allowed_numbers.append(str(last_day[fld]))
        raw_card = _format_cash_status_card(
            ov,
            short_unit=short_unit,
            liquid=liquid,
            floor14=floor14,
            buffer_amt=buffer_amt,
            runway=runway,
            detail=detail,
            sub_filter=sub_filter,
        )
        has_detail = bool(daily_series)
    elif intent == "cash_weekly":
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id)
        weekly_series = ov.get("weekly_series") or []
        if weekly_series:
            wk = weekly_series[-1]
            metrics = {
                "week_start_date": str(wk["week_start_date"]),
                "week_end_date": str(wk["week_end_date"]),
                "opening_balance_idr": format_money(wk["opening_balance"]),
                "cash_in_idr": format_money(wk["cash_in"]),
                "cash_out_idr": format_money(wk["cash_out"]),
                "net_cash_idr": format_money(wk["net_cash"]),
                "closing_balance_idr": format_money(wk["closing_balance"]),
            }
            header = f"Kas mingguan {short_unit}\n{_compact_range_id(str(wk['week_start_date']), str(wk['week_end_date']))}"
            flow_block = _format_cash_flow_lines(
                wk["opening_balance"], wk["cash_in"], wk["cash_out"], wk["net_cash"], wk["closing_balance"], detail=False
            )
            raw_card = wa_sections(header, flow_block, "Sumber: buku analitik veriFAT Web", 'Ketik "menu" untuk pilihan lain.')
        else:
            raw_card = wa_sections(f"Kas mingguan {short_unit}", "Data kas mingguan belum tersedia.", 'Ketik "menu" untuk pilihan lain.')
        has_detail = False
    elif intent == "ap_payables":
        ap = get_monitoring_payables(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id, pg_conn=conn)
        sm = ap["summary"]
        unpaid = quantize_money(sm["total_open_idr"])
        overdue = quantize_money(sm["overdue_idr"])
        due7 = quantize_money(sm["due_7d_idr"])
        cnt = int(sm.get("total_open_count", len(ap.get("invoices", []))))
        metrics = {
            "total_unpaid_ap_idr": format_money(unpaid),
            "overdue_ap_idr": format_money(overdue),
            "due_7d_ap_idr": format_money(due7),
            "unpaid_count": cnt,
        }
        extra_allowed_numbers.extend(
            [
                int(ap["summary"].get("overdue_count", 0)),
                int(ap["summary"].get("due_7d_count", 0)),
            ]
        )
        raw_card = _format_payables_card(
            ap,
            short_unit=short_unit,
            unpaid=unpaid,
            overdue=overdue,
            due7=due7,
            cnt=cnt,
            detail=detail,
            sub_filter=sub_filter,
        )
        has_detail = cnt > 0
    elif intent == "ar_receivables":
        ar = _query_duckdb_ar_summary(db_path, company_id, members)
        open_ar = quantize_money(ar["total_open_ar_idr"])
        overdue_ar = quantize_money(ar["total_overdue_ar_idr"])
        due_soon = quantize_money(ar["total_due_soon_ar_idr"])
        cnt = int(ar["open_count"])
        metrics = {
            "total_open_ar_idr": format_money(open_ar),
            "total_overdue_ar_idr": format_money(overdue_ar),
            "total_due_soon_ar_idr": format_money(due_soon),
            "open_count": cnt,
        }
        extra_allowed_numbers.extend([int(ar.get("overdue_count", 0)), int(ar.get("due_soon_count", 0))])
        raw_card = _format_receivables_card(
            ar,
            short_unit=short_unit,
            open_ar=open_ar,
            overdue_ar=overdue_ar,
            due_soon=due_soon,
            cnt=cnt,
            detail=detail,
        )
        has_detail = cnt > 0
    elif intent == "profit_loss":
        cycle = cycle_override if cycle_override in ("monthly", "quarterly", "annual") else "monthly"
        rep_res = build_report_reply(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=entity_id,
            short_unit=short_unit,
            cycle=cycle,
            period_id=period_id,
            report_section=report_section,
            detail=detail,
            availability_check=availability_check,
        )
        period_id = rep_res["effective_period"]
        metrics = rep_res["metrics"]
        extra_allowed_numbers.extend(rep_res["extra_allowed_numbers"])
        raw_card = rep_res["raw_card"]
        has_detail = bool(rep_res.get("has_detail", False))
    else:
        ov = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id)
        ap = get_monitoring_payables(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id, pg_conn=conn)
        ar = _query_duckdb_ar_summary(db_path, company_id, members)
        liquid = quantize_money(ov["summary"]["liquid_cash_idr"])
        floor14 = quantize_money(ov["summary"]["cash_floor_14d_idr"])
        open_ap = quantize_money(ap["summary"]["total_open_idr"])
        open_ar = quantize_money(ar["total_open_ar_idr"])
        runway = Decimal(str(ov["summary"].get("runway_days") or "0"))
        status_label = "aman di atas batas 14 hari" if liquid >= floor14 else "di bawah batas 14 hari"
        metrics = {
            "liquid_cash_idr": format_money(liquid),
            "cash_floor_14d_idr": format_money(floor14),
            "runway_days": f"{runway:.1f}",
            "total_unpaid_ap_idr": format_money(open_ap),
            "total_open_ar_idr": format_money(open_ar),
        }
        header = f"Kesehatan kas {short_unit}\nPer {_long_date_id(str(ov.get('as_of') or DEFAULT_AS_OF.isoformat()))}"
        kas_block = "\n".join(
            (
                f"- *Kas likuid {format_idr_wa(liquid)}*",
                f"- Batas aman 14 hari {format_idr_wa(floor14)}",
                f"- Ketahanan kas {_format_decimal_id(runway, places=1)} hari",
                f"- Status {status_label}",
            )
        )
        bill_block = "\n".join(
            (
                "Tagihan aktif",
                f"- Utang pemasok terbuka {format_idr_wa(open_ap)}",
                f"- Piutang klien terbuka {format_idr_wa(open_ar)}",
            )
        )
        raw_card = wa_sections(header, kas_block, bill_block, "Sumber: buku analitik veriFAT Web", 'Ketik "menu" untuk pilihan lain.')

    deterministic_card = sanitize_llm_output(raw_card, channel=channel)
    final_text = deterministic_card
    llm_mode = "deterministic"

    source_sha = digest(
        {
            "intent": intent,
            "company_id": company_id,
            "entity_id": entity_id,
            "period_id": period_id,
            "cycle": cycle_override or "",
            "report_section": report_section,
            "metrics": metrics,
        }
    )

    if include_analyst_lead_in and user_question:
        allowed_numbers: list[Decimal | str | int] = [
            v for v in metrics.values() if v is not None and not re.fullmatch(r"\d{4}-\d{2}(?:-\d{2})?", str(v))
        ]
        allowed_numbers.extend(extra_allowed_numbers)
        packet = build_analytical_context_packet(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            period_id=period_id,
            channel=channel,
            decimal_facts=metrics,
            max_context_tokens=800,
        )
        lead_prompt = build_analyst_lead_prompt(
            user_question=user_question,
            short_unit=short_unit,
            deterministic_card=deterministic_card,
            approved_context=packet.approved_context,
        )
        llm_res = generate_audited_text(
            conn,
            company_id,
            prompt=lead_prompt,
            deterministic_fallback="",
            allowed_numbers=allowed_numbers,
            channel=channel,
            http_client=http_client,
            system_instruction_extra=(
                "Jawab langsung inti pertanyaan dalam 1 sampai 2 kalimat formal EYD. "
                "Kartu angka lengkap akan ditampilkan otomatis di bawah jawaban Anda."
            ),
            approved_context_numbers=packet.approved_context_numbers,
            entity_id=entity_id,
            graph_name="fast_path",
            source_sha256=source_sha,
        )
        if llm_res["mode"] != "deterministic" and llm_res["text"]:
            final_text = sanitize_llm_output(wa_sections(llm_res["text"], deterministic_card), channel=channel)
            llm_mode = llm_res["mode"]

    return {
        "intent": intent,
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": entity_name,
        "period_id": period_id,
        "metrics": metrics,
        "source_sha256": source_sha,
        "audit_status": "verified",
        "answer_text": final_text,
        "llm_mode": llm_mode,
        "has_detail": has_detail,
    }
