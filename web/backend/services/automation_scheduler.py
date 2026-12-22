"""Penjadwal latar belakang berbasis WIB (Asia/Jakarta) untuk sinkronisasi, pengingat harian, mingguan, dan bulanan."""

from __future__ import annotations

import json
import logging
import os
import threading
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import duckdb
import httpx

from engine import format_money, quantize_money
from web.backend.services.alerts_engine import (
    _load_bound_wa_recipients,
    evaluate_and_dispatch_alerts,
)
from web.backend.services.bot_ai.autonomous_formatter import (
    build_autonomous_bills_digest,
    build_autonomous_cash_digest,
    build_autonomous_weekly_cash_digest,
    dispatch_recipient_autonomous_message,
    load_bound_recipients_with_operational_tree,
)
from web.backend.services.bot_ai.core_analyzer import (
    _format_rp,
    get_alert_rules,
)
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.services.common import (
    digest,
    load_entity_profiles,
    pack,
    resolve_active_company_id,
)
from web.backend.services.duckdb_sync_worker import (
    advance_demo_daily_transactions_if_due,
    get_sync_worker_status,
    trigger_manual_sync,
)
from web.backend.services.monitoring import get_monitoring_overview
from web.backend.services.wa_transport import (
    WhatsAppTransport,
    get_wa_transport,
    validate_wa_message,
)

LOG = logging.getLogger(__name__)
WIB_TZ = ZoneInfo("Asia/Jakarta")
_DAY_LABELS = {
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
    6: "Sabtu",
    7: "Minggu",
}

_SCHEDULER_LOCK = threading.Lock()
_SCHEDULER_RUNNING = False
_LAST_SYNC_TICK_MONO: dict[str, float] = {}


def now_wib() -> datetime:
    return datetime.now(WIB_TZ)


def is_automation_scheduler_enabled_by_env() -> bool:
    if os.getenv("PYTEST_CURRENT_TEST"):
        return False
    return os.getenv("VERIFAT_AUTOMATION_SCHEDULER_ENABLED", "true").strip().lower() not in (
        "0",
        "false",
        "no",
        "off",
    )


def is_board_delivery_enabled() -> bool:
    return os.getenv("VERIFAT_BOARD_DELIVERY_ENABLED", "0").strip().lower() in ("1", "true", "yes", "on")


def in_wib_window(current_wib: datetime, target_hhmm: str, *, grace_minutes: int = 5) -> bool:
    """Memeriksa apakah waktu WIB saat ini berada dalam jendela [0, grace_minutes] setelah target HH:MM."""
    local_dt = current_wib.astimezone(WIB_TZ) if current_wib.tzinfo is not None else current_wib.replace(tzinfo=WIB_TZ)
    parts = str(target_hhmm or "").strip().split(":")
    if len(parts) != 2:
        return False
    try:
        target_h = int(parts[0])
        target_m = int(parts[1])
    except ValueError:
        return False
    if not (0 <= target_h <= 23 and 0 <= target_m <= 59):
        return False
    now_min = local_dt.hour * 60 + local_dt.minute
    target_min = target_h * 60 + target_m
    delta = now_min - target_min
    return 0 <= delta <= grace_minutes


def get_scheduler_settings(conn: Any, company_id: str) -> dict[str, Any]:
    """Membaca pengaturan penjadwal WIB per perusahaan (mengembalikan bawaan jika belum tersimpan)."""
    row = conn.execute(
        """
        SELECT company_id, enabled, send_whatsapp_live, sync_interval_minutes,
               weekly_enabled, weekly_day_of_week, weekly_time_wib,
               monthly_enabled, monthly_day_of_month, monthly_time_wib,
               updated_by, updated_at
        FROM automation_scheduler_settings
        WHERE company_id = %s
        """,
        (company_id,),
    ).fetchone()
    if not row:
        return {
            "company_id": company_id,
            "enabled": True,
            "send_whatsapp_live": True,
            "sync_interval_minutes": 30,
            "weekly_enabled": True,
            "weekly_day_of_week": 1,
            "weekly_time_wib": "08:00",
            "monthly_enabled": True,
            "monthly_day_of_month": 1,
            "monthly_time_wib": "08:30",
            "updated_by": "system",
            "updated_at": None,
        }
    return {
        "company_id": str(row["company_id"]),
        "enabled": bool(row["enabled"]),
        "send_whatsapp_live": bool(row["send_whatsapp_live"]),
        "sync_interval_minutes": int(row["sync_interval_minutes"]),
        "weekly_enabled": bool(row["weekly_enabled"]),
        "weekly_day_of_week": int(row["weekly_day_of_week"]),
        "weekly_time_wib": str(row["weekly_time_wib"]),
        "monthly_enabled": bool(row["monthly_enabled"]),
        "monthly_day_of_month": int(row["monthly_day_of_month"]),
        "monthly_time_wib": str(row["monthly_time_wib"]),
        "updated_by": str(row["updated_by"]),
        "updated_at": row["updated_at"].isoformat() if hasattr(row["updated_at"], "isoformat") else str(row["updated_at"]),
    }


def save_scheduler_settings(
    conn: Any,
    company_id: str,
    payload: dict[str, Any],
    *,
    actor: str,
) -> dict[str, Any]:
    """Menyimpan pengaturan penjadwal WIB pada automation_scheduler_settings."""
    current = get_scheduler_settings(conn, company_id)
    merged = {
        "enabled": bool(payload.get("enabled", current["enabled"])),
        "send_whatsapp_live": bool(payload.get("send_whatsapp_live", current["send_whatsapp_live"])),
        "sync_interval_minutes": int(payload.get("sync_interval_minutes", current["sync_interval_minutes"])),
        "weekly_enabled": bool(payload.get("weekly_enabled", current["weekly_enabled"])),
        "weekly_day_of_week": int(payload.get("weekly_day_of_week", current["weekly_day_of_week"])),
        "weekly_time_wib": str(payload.get("weekly_time_wib", current["weekly_time_wib"])),
        "monthly_enabled": bool(payload.get("monthly_enabled", current["monthly_enabled"])),
        "monthly_day_of_month": int(payload.get("monthly_day_of_month", current["monthly_day_of_month"])),
        "monthly_time_wib": str(payload.get("monthly_time_wib", current["monthly_time_wib"])),
    }
    conn.execute(
        """
        INSERT INTO automation_scheduler_settings (
            company_id, enabled, send_whatsapp_live, sync_interval_minutes,
            weekly_enabled, weekly_day_of_week, weekly_time_wib,
            monthly_enabled, monthly_day_of_month, monthly_time_wib,
            updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id)
        DO UPDATE SET
            enabled = EXCLUDED.enabled,
            send_whatsapp_live = EXCLUDED.send_whatsapp_live,
            sync_interval_minutes = EXCLUDED.sync_interval_minutes,
            weekly_enabled = EXCLUDED.weekly_enabled,
            weekly_day_of_week = EXCLUDED.weekly_day_of_week,
            weekly_time_wib = EXCLUDED.weekly_time_wib,
            monthly_enabled = EXCLUDED.monthly_enabled,
            monthly_day_of_month = EXCLUDED.monthly_day_of_month,
            monthly_time_wib = EXCLUDED.monthly_time_wib,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (
            company_id,
            merged["enabled"],
            merged["send_whatsapp_live"],
            merged["sync_interval_minutes"],
            merged["weekly_enabled"],
            merged["weekly_day_of_week"],
            merged["weekly_time_wib"],
            merged["monthly_enabled"],
            merged["monthly_day_of_month"],
            merged["monthly_time_wib"],
            actor,
        ),
    )
    return get_scheduler_settings(conn, company_id)


def record_automation_run(
    conn: Any,
    *,
    company_id: str,
    job_type: str,
    entity_id: str | None,
    trigger_mode: str,
    status: str,
    summary: str,
    details: dict[str, Any] | None = None,
    started_at: datetime | None = None,
    finished_at: datetime | None = None,
) -> str:
    run_id = uuid.uuid4().hex
    start_dt = started_at or now_wib()
    end_dt = finished_at or now_wib()
    conn.execute(
        """
        INSERT INTO automation_run_logs (
            id, company_id, job_type, entity_id, trigger_mode, status, summary, details_json, started_at, finished_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s)
        """,
        (
            run_id,
            company_id,
            job_type,
            entity_id,
            trigger_mode,
            status,
            sanitize_llm_output(summary, channel="web"),
            pack(details or {}),
            start_dt,
            end_dt,
        ),
    )
    return run_id


def _list_target_entities(root: Path, company_id: str, entity_id: str | None) -> list[str]:
    if entity_id:
        return [entity_id]
    profiles = load_entity_profiles(root, company_id)
    return [*sorted(profiles.keys()), company_id]


def _list_operational_entities(root: Path, company_id: str, entity_id: str | None) -> list[str]:
    """Mengembalikan daftar unit dan cabang operasional untuk harian/mingguan tanpa Konsolidasi Grup."""
    profiles = load_entity_profiles(root, company_id)
    if entity_id and entity_id != company_id:
        return [entity_id]
    return sorted(profiles.keys())


def run_sync_job(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str | None = None,
    trigger_mode: str = "scheduled",
    actor: str = "scheduler",
    http_client: Any = None,
) -> dict[str, Any]:
    started = now_wib()
    result = trigger_manual_sync(
        root,
        db_path,
        company_id=company_id,
        entity_id=entity_id,
        actor=actor,
        pg_conn=conn,
        http_client=http_client,
    )
    live_results = result.get("details", {}).get("live_sources", [])
    warning_count = sum(1 for item in live_results if not item.get("ok", True))
    status = "warning" if warning_count > 0 else "ok"
    summary = (
        f"Sinkronisasi DuckDB selesai ({len(live_results)} sumber live diperiksa, {warning_count} peringatan)."
    )
    log_id = record_automation_run(
        conn,
        company_id=company_id,
        job_type="sync",
        entity_id=entity_id,
        trigger_mode=trigger_mode,
        status=status,
        summary=summary,
        details=result.get("details", {}),
        started_at=started,
    )
    return {
        "ok": warning_count == 0,
        "job_type": "sync",
        "status": status,
        "log_id": log_id,
        "summary": summary,
        "result": result,
    }


def run_daily_alerts_job(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str | None = None,
    current_wib: datetime | None = None,
    respect_window: bool = True,
    send_whatsapp: bool = False,
    dry_run: bool = True,
    trigger_mode: str = "scheduled",
    wa_transport: WhatsAppTransport | None = None,
) -> dict[str, Any]:
    started = current_wib or now_wib()
    local_wib = started.astimezone(WIB_TZ) if started.tzinfo else started.replace(tzinfo=WIB_TZ)
    targets = _list_operational_entities(root, company_id, entity_id)
    total_created = 0
    total_wa = 0
    evaluated_entities: list[dict[str, Any]] = []
    wa_messages: list[dict[str, Any]] = []

    ap_wa_due = False
    ar_wa_due = False
    cash_wa_due = False
    ap_days = 7
    ar_days = 7

    for ent in targets:
        rules = get_alert_rules(conn, company_id, ent)
        rules_by_key = {str(r["rule_key"]): r for r in rules}
        only_rules: set[str] | None = None
        if respect_window:
            due = {
                str(r["rule_key"])
                for r in rules
                if bool(r["enabled"]) and in_wib_window(local_wib, str(r["schedule_wib"]))
            }
            if not due:
                continue
            only_rules = due
        else:
            due = {str(r["rule_key"]) for r in rules if bool(r["enabled"])}

        if "ap_due_urgent" in due and "whatsapp" in (rules_by_key["ap_due_urgent"].get("channels") or []):
            ap_wa_due = True
            ap_days = int(rules_by_key["ap_due_urgent"].get("threshold_days") or 7)
        if "ar_due_urgent" in due and "whatsapp" in (rules_by_key["ar_due_urgent"].get("channels") or []):
            ar_wa_due = True
            ar_days = int(rules_by_key["ar_due_urgent"].get("threshold_days") or 7)
        if "daily_digest" in due and "whatsapp" in (rules_by_key["daily_digest"].get("channels") or []):
            cash_wa_due = True

        res = evaluate_and_dispatch_alerts(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=ent,
            dispatch_date=local_wib.date(),
            send_whatsapp=False,
            dry_run=dry_run,
            wa_transport=None,
            only_rules=only_rules,
        )
        total_created += int(res["notifications_created"])
        evaluated_entities.append(
            {
                "entity_id": ent,
                "rules": sorted(only_rules) if only_rules is not None else "all",
                "notifications_created": res["notifications_created"],
                "notifications_total": res["notifications_total"],
                "wa_dispatched_count": 0,
            }
        )

    transport = wa_transport or (get_wa_transport() if send_whatsapp else None)
    if send_whatsapp and transport is not None and (ap_wa_due or ar_wa_due or cash_wa_due):
        filter_ent = entity_id if (entity_id and entity_id != company_id) else None
        recipients = load_bound_recipients_with_operational_tree(
            conn, root, company_id, filter_entity_id=filter_ent
        )
        for rec in recipients:
            if (ap_wa_due or ar_wa_due) and rec.get("digest_urgent_bills", True):
                bills = build_autonomous_bills_digest(
                    conn,
                    root,
                    db_path,
                    company_id=company_id,
                    recipient_scope=rec,
                    dispatch_date=local_wib.date(),
                    include_ap=ap_wa_due,
                    include_ar=ar_wa_due,
                    ap_threshold_days=ap_days,
                    ar_threshold_days=ar_days,
                )
                if bills is not None and dispatch_recipient_autonomous_message(
                    conn,
                    company_id=company_id,
                    rule_key="autonomous_bills_digest",
                    dispatch_date=local_wib.date(),
                    recipient=rec,
                    wa_text=bills["wa_text"],
                    payload_sha=bills["payload_sha256"],
                    transport=transport,
                    dry_run=dry_run,
                ):
                    total_wa += 1
                    wa_messages.append(
                        {"recipient": rec["masked_number"], "kind": "bills", "wa_message": bills["wa_text"]}
                    )
            if cash_wa_due and rec.get("digest_daily_cash", True):
                cash = build_autonomous_cash_digest(
                    root,
                    db_path,
                    company_id=company_id,
                    recipient_scope=rec,
                    dispatch_date=local_wib.date(),
                )
                if cash is not None and dispatch_recipient_autonomous_message(
                    conn,
                    company_id=company_id,
                    rule_key="autonomous_cash_digest",
                    dispatch_date=local_wib.date(),
                    recipient=rec,
                    wa_text=cash["wa_text"],
                    payload_sha=cash["payload_sha256"],
                    transport=transport,
                    dry_run=dry_run,
                ):
                    total_wa += 1
                    wa_messages.append(
                        {"recipient": rec["masked_number"], "kind": "cash", "wa_message": cash["wa_text"]}
                    )

    if not evaluated_entities and respect_window:
        return {
            "ok": True,
            "job_type": "daily_alerts",
            "status": "skipped",
            "summary": "Belum ada aturan harian yang masuk jendela jadwal WIB saat ini.",
            "evaluated_entities": [],
        }

    summary = (
        f"Evaluasi harian selesai untuk {len(evaluated_entities)} cakupan: "
        f"{total_created} notifikasi baru, {total_wa} pesan WhatsApp diproses."
    )
    log_id = record_automation_run(
        conn,
        company_id=company_id,
        job_type="daily_alerts",
        entity_id=entity_id,
        trigger_mode=trigger_mode,
        status="ok",
        summary=summary,
        details={"dry_run": dry_run, "send_whatsapp": send_whatsapp, "entities": evaluated_entities},
        started_at=local_wib,
    )
    return {
        "ok": True,
        "job_type": "daily_alerts",
        "status": "ok",
        "log_id": log_id,
        "summary": summary,
        "notifications_created": total_created,
        "wa_dispatched_count": total_wa,
        "dry_run": dry_run,
        "evaluated_entities": evaluated_entities,
        "wa_messages": wa_messages,
    }


def run_weekly_digest_job(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str | None = None,
    current_wib: datetime | None = None,
    respect_window: bool = True,
    send_whatsapp: bool = False,
    dry_run: bool = True,
    trigger_mode: str = "scheduled",
    wa_transport: WhatsAppTransport | None = None,
) -> dict[str, Any]:
    started = current_wib or now_wib()
    local_wib = started.astimezone(WIB_TZ) if started.tzinfo else started.replace(tzinfo=WIB_TZ)
    settings = get_scheduler_settings(conn, company_id)

    if respect_window:
        if not settings["weekly_enabled"]:
            return {"ok": True, "job_type": "weekly_digest", "status": "skipped", "summary": "Ringkasan mingguan nonaktif."}
        if local_wib.isoweekday() != int(settings["weekly_day_of_week"]) or not in_wib_window(
            local_wib, str(settings["weekly_time_wib"])
        ):
            return {
                "ok": True,
                "job_type": "weekly_digest",
                "status": "skipped",
                "summary": "Di luar jadwal ringkasan mingguan WIB.",
            }

    targets = _list_operational_entities(root, company_id, entity_id)
    profiles = load_entity_profiles(root, company_id)
    iso_year, iso_week, _ = local_wib.isocalendar()
    transport = wa_transport or (get_wa_transport() if send_whatsapp else None)
    created_count = 0
    wa_sent_count = 0
    items: list[dict[str, Any]] = []
    wa_messages: list[dict[str, Any]] = []

    for ent in targets:
        label = str(profiles.get(ent, {}).get("entity_name") or ent)
        overview = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=ent)
        ov = overview["summary"]
        liquid = quantize_money(ov["liquid_cash_idr"])
        floor14 = quantize_money(ov["cash_floor_14d_idr"])
        runway = str(ov.get("runway_days") or "0")
        band_label = {"red": "Zona Merah", "amber": "Waspada", "green": "Sehat"}.get(str(ov.get("cash_band")), "Pantau")

        title = sanitize_llm_output(f"Kas Mingguan Pekan {iso_week} ({label})", channel="web")
        summary_text = sanitize_llm_output(
            f"Kas likuid {_format_rp(liquid)} (status {band_label}, runway {runway} hari, "
            f"batas aman 14 hari {_format_rp(floor14)}).",
            channel="web",
        )
        dedup_key = f"{company_id}:{ent}:weekly_digest:{iso_year}-W{iso_week:02d}"

        inserted = conn.execute(
            """
            INSERT INTO web_notifications (
                id, company_id, entity_id, category, severity, title, summary,
                amount_idr, due_date, target_route, status, dedup_key
            )
            VALUES (%s, %s, %s, 'weekly_digest', %s, %s, %s, %s, %s, '/monitoring', 'unread', %s)
            ON CONFLICT (dedup_key) DO NOTHING
            RETURNING id
            """,
            (
                uuid.uuid4().hex,
                company_id,
                ent,
                "warning" if ov.get("cash_band") == "red" else "info",
                title,
                summary_text,
                liquid,
                local_wib.date(),
                dedup_key,
            ),
        ).fetchone()
        web_created = inserted is not None
        created_count += int(web_created)

        items.append(
            {
                "entity_id": ent,
                "label": label,
                "dedup_key": dedup_key,
                "created": web_created,
                "wa_dispatched": 0,
                "liquid_cash_idr": format_money(liquid),
            }
        )

    if send_whatsapp and transport is not None:
        filter_ent = entity_id if (entity_id and entity_id != company_id) else None
        recipients = load_bound_recipients_with_operational_tree(
            conn, root, company_id, filter_entity_id=filter_ent
        )
        for rec in recipients:
            if not rec.get("digest_weekly_cash", True):
                continue
            wk_msg = build_autonomous_weekly_cash_digest(
                root,
                db_path,
                company_id=company_id,
                recipient_scope=rec,
                dispatch_date=local_wib.date(),
            )
            if wk_msg is not None and dispatch_recipient_autonomous_message(
                conn,
                company_id=company_id,
                rule_key="autonomous_weekly_cash_digest",
                dispatch_date=local_wib.date(),
                recipient=rec,
                wa_text=wk_msg["wa_text"],
                payload_sha=wk_msg["payload_sha256"],
                transport=transport,
                dry_run=dry_run,
            ):
                wa_sent_count += 1
                wa_messages.append({"recipient": rec["masked_number"], "wa_message": wk_msg["wa_text"]})

    summary = (
        f"Ringkasan mingguan pekan {iso_week} selesai: {created_count} notifikasi baru, "
        f"{wa_sent_count} pesan WhatsApp diproses."
    )
    log_id = record_automation_run(
        conn,
        company_id=company_id,
        job_type="weekly_digest",
        entity_id=entity_id,
        trigger_mode=trigger_mode,
        status="ok",
        summary=summary,
        details={"dry_run": dry_run, "send_whatsapp": send_whatsapp, "items": [{"entity_id": i["entity_id"], "created": i["created"], "wa_dispatched": i["wa_dispatched"]} for i in items]},
        started_at=local_wib,
    )
    return {
        "ok": True,
        "job_type": "weekly_digest",
        "status": "ok",
        "log_id": log_id,
        "summary": summary,
        "notifications_created": created_count,
        "wa_dispatched_count": wa_sent_count,
        "dry_run": dry_run,
        "items": items,
        "wa_messages": wa_messages,
    }


def run_monthly_digest_job(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str | None = None,
    current_wib: datetime | None = None,
    respect_window: bool = True,
    send_whatsapp: bool = False,
    dry_run: bool = True,
    trigger_mode: str = "scheduled",
    wa_transport: WhatsAppTransport | None = None,
) -> dict[str, Any]:
    """Mengirim ringkasan bulanan HANYA untuk entitas yang telah memiliki arsip sah di tabel publications."""
    _ = db_path
    started = current_wib or now_wib()
    local_wib = started.astimezone(WIB_TZ) if started.tzinfo else started.replace(tzinfo=WIB_TZ)
    settings = get_scheduler_settings(conn, company_id)

    if respect_window:
        if not settings["monthly_enabled"]:
            return {"ok": True, "job_type": "monthly_digest", "status": "skipped", "summary": "Ringkasan bulanan nonaktif."}
        if local_wib.day != int(settings["monthly_day_of_month"]) or not in_wib_window(
            local_wib, str(settings["monthly_time_wib"])
        ):
            return {
                "ok": True,
                "job_type": "monthly_digest",
                "status": "skipped",
                "summary": "Di luar jadwal ringkasan bulanan WIB.",
            }

    targets = _list_target_entities(root, company_id, entity_id)
    profiles = load_entity_profiles(root, company_id)
    board_allowed = is_board_delivery_enabled()
    transport = wa_transport or (get_wa_transport() if (send_whatsapp and board_allowed) else None)

    created_count = 0
    wa_sent_count = 0
    skipped_unpublished: list[str] = []
    items: list[dict[str, Any]] = []

    for ent in targets:
        pub = conn.execute(
            """
            SELECT id, cycle, period_id, version, payload, verified_at
            FROM publications
            WHERE company_id = %s AND entity_id = %s
            ORDER BY period_id DESC, version DESC, verified_at DESC
            LIMIT 1
            """,
            (company_id, ent),
        ).fetchone()
        if pub is None:
            skipped_unpublished.append(ent)
            continue

        label = "Konsolidasi Grup" if ent == company_id else str(profiles.get(ent, {}).get("entity_name", ent))
        payload_data = pub["payload"] if isinstance(pub["payload"], dict) else json.loads(pub["payload"])
        kpis = payload_data.get("kpis") or []
        kpi_by_key = {str(k.get("key") or ""): k for k in kpis if isinstance(k, dict)}

        def _kpi_fmt(key: str, source_map: dict[str, dict[str, Any]] = kpi_by_key) -> str:
            item = source_map.get(key)
            val = item.get("value") if item else None
            return _format_rp(quantize_money(val)) if val is not None else "n.a."

        period_id = str(pub["period_id"])
        version = int(pub["version"])
        title = sanitize_llm_output(f"Ringkasan Laporan Resmi {period_id} Versi {version} ({label})", channel="web")
        summary_text = sanitize_llm_output(
            f"Laporan resmi periode {period_id} versi {version} telah terbit. "
            f"Pendapatan {_kpi_fmt('GRP-4100')}, Laba Bersih {_kpi_fmt('GRP-NI')}, "
            f"Kas Akhir {_kpi_fmt('CF-END')}, dan Total Aset {_kpi_fmt('BS-TA')}.",
            channel="web",
        )
        wa_text = validate_wa_message(
            "\n".join(
                [
                    f"RINGKASAN LAPORAN RESMI BULANAN - {label}",
                    f"Periode: {period_id} (Versi {version})",
                    f"Pendapatan Usaha: {_kpi_fmt('GRP-4100')}",
                    f"Laba Bersih: {_kpi_fmt('GRP-NI')}",
                    f"Kas Akhir: {_kpi_fmt('CF-END')}",
                    f"Total Aset: {_kpi_fmt('BS-TA')}",
                    "Arsip terkunci permanen tersedia pada Ruang Laporan Direksi veriFAT Web.",
                ]
            )
        )
        dedup_key = f"{company_id}:{ent}:monthly_digest:{period_id}:v{version}"
        payload_sha = digest({"pub_id": str(pub["id"]), "wa_text": wa_text})

        inserted = conn.execute(
            """
            INSERT INTO web_notifications (
                id, company_id, entity_id, category, severity, title, summary,
                amount_idr, due_date, target_route, status, dedup_key
            )
            VALUES (%s, %s, %s, 'monthly_digest', 'info', %s, %s, %s, %s, '/reports', 'unread', %s)
            ON CONFLICT (dedup_key) DO NOTHING
            RETURNING id
            """,
            (
                uuid.uuid4().hex,
                company_id,
                ent,
                title,
                summary_text,
                quantize_money(kpi_by_key["GRP-NI"]["value"]) if kpi_by_key.get("GRP-NI", {}).get("value") is not None else None,
                local_wib.date(),
                dedup_key,
            ),
        ).fetchone()
        web_created = inserted is not None
        created_count += int(web_created)

        sent_here = 0
        wa_held = bool(send_whatsapp and not board_allowed)
        if send_whatsapp and board_allowed and transport is not None:
            for rec in _load_bound_wa_recipients(
                conn,
                company_id,
                ent,
                root=root,
                require_digest_flag="digest_monthly_report",
            ):
                already = conn.execute(
                    """
                    SELECT 1
                    FROM alert_dispatch_logs
                    WHERE company_id = %s
                      AND entity_id = %s
                      AND rule_key = 'monthly_digest'
                      AND dispatch_date = %s
                      AND channel = 'whatsapp'
                      AND target_hash = %s
                    LIMIT 1
                    """,
                    (company_id, ent, local_wib.date(), rec["phone_sha256"]),
                ).fetchone()
                if already is not None:
                    continue
                try:
                    transport.send_text(rec["phone_e164"], wa_text, dry_run=dry_run)
                except (httpx.HTTPError, OSError) as exc:
                    LOG.warning(
                        "Gagal mengirim ringkasan bulanan WA (%s) ke %s: %s",
                        ent,
                        rec.get("masked_number") or "penerima",
                        exc,
                    )
                    continue
                inserted = conn.execute(
                    """
                    INSERT INTO alert_dispatch_logs (
                        id, company_id, entity_id, rule_key, dispatch_date, channel, target_hash, payload_sha256
                    )
                    VALUES (%s, %s, %s, 'monthly_digest', %s, 'whatsapp', %s, %s)
                    ON CONFLICT (company_id, entity_id, rule_key, dispatch_date, channel, target_hash) DO NOTHING
                    RETURNING id
                    """,
                    (uuid.uuid4().hex, company_id, ent, local_wib.date(), rec["phone_sha256"], payload_sha),
                ).fetchone()
                if inserted is None:
                    continue
                sent_here += 1
                wa_sent_count += 1

        items.append(
            {
                "entity_id": ent,
                "label": label,
                "publication_id": str(pub["id"]),
                "period_id": period_id,
                "version": version,
                "dedup_key": dedup_key,
                "created": web_created,
                "wa_dispatched": sent_here,
                "wa_held_by_board_flag": wa_held,
                "wa_message": wa_text,
            }
        )

    status = "ok" if items else "skipped"
    if items:
        summary = (
            f"Ringkasan bulanan selesai untuk {len(items)} edisi terbit "
            f"({len(skipped_unpublished)} entitas belum memiliki arsip terbit): "
            f"{created_count} notifikasi baru, {wa_sent_count} pesan WhatsApp diproses."
        )
    else:
        summary = (
            "Ringkasan bulanan dilewati karena belum ada arsip laporan resmi yang diterbitkan pada tabel publications."
        )
    log_id = record_automation_run(
        conn,
        company_id=company_id,
        job_type="monthly_digest",
        entity_id=entity_id,
        trigger_mode=trigger_mode,
        status=status,
        summary=summary,
        details={
            "dry_run": dry_run,
            "send_whatsapp": send_whatsapp,
            "board_delivery_enabled": board_allowed,
            "published_count": len(items),
            "skipped_unpublished": skipped_unpublished,
        },
        started_at=local_wib,
    )
    return {
        "ok": True,
        "job_type": "monthly_digest",
        "status": status,
        "log_id": log_id,
        "summary": summary,
        "board_delivery_enabled": board_allowed,
        "notifications_created": created_count,
        "wa_dispatched_count": wa_sent_count,
        "skipped_unpublished": skipped_unpublished,
        "dry_run": dry_run,
        "items": items,
    }


def run_scheduler_job_now(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    job_type: str,
    entity_id: str | None = None,
    dry_run: bool = True,
    actor: str = "admin",
    current_wib: datetime | None = None,
    wa_transport: WhatsAppTransport | None = None,
    http_client: Any = None,
) -> dict[str, Any]:
    """Menjalankan satu jenis pekerjaan otomatisasi secara manual dari halaman Admin."""
    settings = get_scheduler_settings(conn, company_id)
    send_wa = bool(settings["send_whatsapp_live"]) if not dry_run else True

    if job_type == "sync":
        return run_sync_job(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=entity_id,
            trigger_mode="manual",
            actor=actor,
            http_client=http_client,
        )
    if job_type == "daily_alerts":
        return run_daily_alerts_job(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=entity_id,
            current_wib=current_wib,
            respect_window=False,
            send_whatsapp=send_wa,
            dry_run=dry_run,
            trigger_mode="manual",
            wa_transport=wa_transport,
        )
    if job_type == "weekly_digest":
        return run_weekly_digest_job(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=entity_id,
            current_wib=current_wib,
            respect_window=False,
            send_whatsapp=send_wa,
            dry_run=dry_run,
            trigger_mode="manual",
            wa_transport=wa_transport,
        )
    if job_type == "monthly_digest":
        return run_monthly_digest_job(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=entity_id,
            current_wib=current_wib,
            respect_window=False,
            send_whatsapp=send_wa,
            dry_run=dry_run,
            trigger_mode="manual",
            wa_transport=wa_transport,
        )
    raise ValueError("Jenis pekerjaan penjadwal harus sync, daily_alerts, weekly_digest, atau monthly_digest.")


def get_scheduler_overview(conn: Any, db_path: Path, company_id: str) -> dict[str, Any]:
    """Mengembalikan status penjadwal WIB, pengaturan aktif, jadwal berikutnya, dan 20 log terbaru."""
    settings = get_scheduler_settings(conn, company_id)
    current = now_wib()
    logs = conn.execute(
        """
        SELECT id, job_type, entity_id, trigger_mode, status, summary, details_json, started_at, finished_at
        FROM automation_run_logs
        WHERE company_id = %s
        ORDER BY started_at DESC
        LIMIT 20
        """,
        (company_id,),
    ).fetchall()
    recent_logs = [
        {
            "id": str(r["id"]),
            "job_type": str(r["job_type"]),
            "entity_id": str(r["entity_id"]) if r["entity_id"] else None,
            "trigger_mode": str(r["trigger_mode"]),
            "status": str(r["status"]),
            "summary": str(r["summary"]),
            "details": r["details_json"] if isinstance(r["details_json"], dict) else json.loads(r["details_json"]),
            "started_at": r["started_at"].isoformat() if hasattr(r["started_at"], "isoformat") else str(r["started_at"]),
            "finished_at": r["finished_at"].isoformat()
            if r["finished_at"] and hasattr(r["finished_at"], "isoformat")
            else None,
        }
        for r in logs
    ]

    with _SCHEDULER_LOCK:
        running = _SCHEDULER_RUNNING

    weekly_day_name = _DAY_LABELS.get(int(settings["weekly_day_of_week"]), "Senin")
    return {
        "company_id": company_id,
        "timezone": "Asia/Jakarta",
        "now_wib": current.isoformat(),
        "scheduler_enabled_env": is_automation_scheduler_enabled_by_env(),
        "scheduler_running": running,
        "board_delivery_enabled": is_board_delivery_enabled(),
        "settings": settings,
        "schedule_summary": {
            "sync": f"Setiap {settings['sync_interval_minutes']} menit",
            "daily_alerts": "Mengikuti jam WIB per aturan pada Pengaturan Pengingat",
            "weekly_digest": f"Setiap {weekly_day_name} pukul {settings['weekly_time_wib']} WIB"
            if settings["weekly_enabled"]
            else "Nonaktif",
            "monthly_digest": f"Setiap tanggal {settings['monthly_day_of_month']} pukul {settings['monthly_time_wib']} WIB"
            if settings["monthly_enabled"]
            else "Nonaktif",
        },
        "sync_worker": get_sync_worker_status(db_path),
        "recent_logs": recent_logs,
    }


def expire_stale_approval_tickets(
    conn: Any,
    company_id: str,
    *,
    now_utc: datetime | None = None,
) -> dict[str, Any]:
    """Menandai tiket persetujuan yang melewati batas 7 hari sebagai kedaluwarsa dan mencatat notifikasi web."""
    cutoff = now_utc if now_utc is not None else datetime.now(UTC)
    if cutoff.tzinfo is None:
        cutoff = cutoff.replace(tzinfo=UTC)
    note = "Kedaluwarsa otomatis setelah 7 hari."
    rows = conn.execute(
        """
        UPDATE approval_workflow_tickets
        SET status = 'expired',
            decision_channel = 'system',
            decision_note = %s,
            decided_at = %s
        WHERE company_id = %s
          AND status = 'pending'
          AND expires_at <= %s
        RETURNING ticket_code, thread_id, entity_id, cycle, period_id, action_type, requested_by
        """,
        (note, cutoff, company_id, cutoff),
    ).fetchall()
    ticket_codes: list[str] = []
    if rows:
        from web.backend.services.bot_ai.graphs.approval_graph import (
            resume_approval_graph_decision,
        )

        for row in rows:
            code = str(row["ticket_code"])
            ticket_codes.append(code)
            action_label = "pengesahan koreksi" if row["action_type"] == "approve_correction" else "penerbitan laporan"
            target_route = f"/work/{company_id}/{row['entity_id']}/{row['cycle']}/{row['period_id']}"
            summary = sanitize_llm_output(
                f"Tiket {code} ({action_label} periode {row['period_id']}) dari {row['requested_by']} kedaluwarsa otomatis setelah 7 hari. Ajukan ulang dari veriFAT Web bila diperlukan.",
                channel="web",
            )
            conn.execute(
                """
                INSERT INTO web_notifications (
                    id, company_id, entity_id, category, severity, title, summary,
                    amount_idr, due_date, target_route, status, dedup_key
                )
                VALUES (%s, %s, %s, 'sync_warning', 'warning', %s, %s, NULL, NULL, %s, 'unread', %s)
                ON CONFLICT (dedup_key) DO NOTHING
                """,
                (
                    uuid.uuid4().hex,
                    company_id,
                    str(row["entity_id"]),
                    f"Tiket persetujuan kedaluwarsa: {code}",
                    summary,
                    target_route,
                    f"approval_expired:{company_id}:{code}",
                ),
            )
            resume_approval_graph_decision(
                str(row["thread_id"]),
                status="expired",
                decided_by="system",
                decision_channel="system",
                decision_note=note,
            )
    return {"expired_count": len(ticket_codes), "ticket_codes": ticket_codes}


class WibAutomationScheduler:
    """Thread latar belakang ringan (detak 60 detik) untuk seluruh jadwal otomatisasi WIB."""

    def __init__(
        self,
        pool: Any,
        root: Path,
        db_path: Path,
        *,
        company_id: str | None = None,
        tick_seconds: int = 60,
    ) -> None:
        self._pool = pool
        self._root = Path(root)
        self._db_path = Path(db_path)
        self._company_id = company_id
        self._tick_seconds = max(10, int(tick_seconds))
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._last_sync_at: datetime | None = None

    def start(self) -> None:
        global _SCHEDULER_RUNNING
        if not is_automation_scheduler_enabled_by_env() or self._thread is not None:
            return
        self._stop.clear()
        with _SCHEDULER_LOCK:
            _SCHEDULER_RUNNING = True
        self._thread = threading.Thread(target=self._loop, name="verifat-wib-scheduler", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        global _SCHEDULER_RUNNING
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=3.0)
            self._thread = None
        with _SCHEDULER_LOCK:
            _SCHEDULER_RUNNING = False

    def tick_once(
        self,
        *,
        current_wib: datetime | None = None,
        run_sync_if_due: bool = True,
        wa_transport: WhatsAppTransport | None = None,
        http_client: Any = None,
    ) -> dict[str, Any]:
        """Mengevaluasi satu detak penjadwal secara deterministik (dapat dipanggil langsung pada pengujian)."""
        local_wib = (
            current_wib.astimezone(WIB_TZ)
            if (current_wib is not None and current_wib.tzinfo is not None)
            else (current_wib.replace(tzinfo=WIB_TZ) if current_wib is not None else now_wib())
        )
        with self._pool.transaction() as conn:
            active_company = self._company_id or resolve_active_company_id(conn, self._root)
            if not active_company:
                return {"enabled": True, "status": "skipped", "reason": "uninitialized", "now_wib": local_wib.isoformat(), "jobs": {}}
            settings = get_scheduler_settings(conn, active_company)
            if not settings["enabled"]:
                return {"enabled": False, "now_wib": local_wib.isoformat(), "jobs": {}}

            send_wa = bool(settings["send_whatsapp_live"])
            dry_run = not send_wa
            jobs: dict[str, Any] = {}
            demo_seed_res = advance_demo_daily_transactions_if_due(
                self._root,
                self._db_path,
                company_id=active_company,
                current_wib=local_wib,
                conn=conn,
                trigger_mode="scheduled",
            )
            if demo_seed_res.get("advanced"):
                jobs["demo_daily_seed"] = demo_seed_res

            if run_sync_if_due:
                interval = timedelta(minutes=int(settings["sync_interval_minutes"]))
                if self._last_sync_at is None or (local_wib - self._last_sync_at) >= interval:
                    jobs["sync"] = run_sync_job(
                        conn,
                        self._root,
                        self._db_path,
                        company_id=active_company,
                        trigger_mode="scheduled",
                        actor="scheduler",
                        http_client=http_client,
                    )
                    self._last_sync_at = local_wib

            jobs["daily_alerts"] = run_daily_alerts_job(
                conn,
                self._root,
                self._db_path,
                company_id=active_company,
                current_wib=local_wib,
                respect_window=True,
                send_whatsapp=send_wa,
                dry_run=dry_run,
                trigger_mode="scheduled",
                wa_transport=wa_transport,
            )
            jobs["weekly_digest"] = run_weekly_digest_job(
                conn,
                self._root,
                self._db_path,
                company_id=active_company,
                current_wib=local_wib,
                respect_window=True,
                send_whatsapp=send_wa,
                dry_run=dry_run,
                trigger_mode="scheduled",
                wa_transport=wa_transport,
            )
            jobs["monthly_digest"] = run_monthly_digest_job(
                conn,
                self._root,
                self._db_path,
                company_id=active_company,
                current_wib=local_wib,
                respect_window=True,
                send_whatsapp=send_wa,
                dry_run=dry_run,
                trigger_mode="scheduled",
                wa_transport=wa_transport,
            )
            jobs["approval_expiry"] = expire_stale_approval_tickets(conn, active_company)
            return {"enabled": True, "now_wib": local_wib.isoformat(), "jobs": jobs}

    def _loop(self) -> None:
        global _SCHEDULER_RUNNING
        try:
            while not self._stop.wait(self._tick_seconds):
                try:
                    self.tick_once()
                except (
                    OSError,
                    RuntimeError,
                    ValueError,
                    LookupError,
                    ArithmeticError,
                    duckdb.Error,
                    httpx.HTTPError,
                ) as exc:
                    try:
                        with self._pool.transaction() as conn:
                            cid = self._company_id or resolve_active_company_id(conn, self._root)
                            if cid:
                                record_automation_run(
                                    conn,
                                    company_id=cid,
                                    job_type="scheduler_tick",
                                    entity_id=None,
                                    trigger_mode="scheduled",
                                    status="error",
                                    summary=f"Galat detak penjadwal WIB: {type(exc).__name__}: {exc}",
                                    details={"error": str(exc)},
                                )
                    except (OSError, RuntimeError, ValueError):
                        continue
        finally:
            with _SCHEDULER_LOCK:
                _SCHEDULER_RUNNING = False
