"""Evaluator pengingat penuh 5 aturan (AP, AR, Batas Aman Kas 14 Hari, Lonjakan Biaya, Ringkasan Harian) Web = WA."""

from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb

from engine import ZERO_DECIMAL, format_money, quantize_money
from web.backend.services.bot_ai.core_analyzer import (
    DEFAULT_ALERT_RULES,
    DEFAULT_AS_OF,
    _format_rp,
    _query_duckdb_ar_summary,
    _resolve_members,
    get_alert_rules,
)
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.services.common import (
    digest,
    get_parent_entity_id,
    load_entity_profiles,
)
from web.backend.services.duckdb_sync_worker import duckdb_read_guard
from web.backend.services.erp_oauth import decrypt_secret
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)
from web.backend.services.wa_transport import (
    WhatsAppTransport,
    get_wa_transport,
    validate_wa_message,
)

_ALLOWED_DIGEST_FLAGS: frozenset[str] = frozenset(
    {
        "digest_daily_cash",
        "digest_urgent_bills",
        "digest_weekly_cash",
        "digest_monthly_report",
    }
)


def _load_bound_wa_recipients(
    conn: Any,
    company_id: str,
    entity_id: str,
    *,
    root: Path | None = None,
    require_digest_flag: str | None = None,
) -> list[dict[str, str]]:
    """Memuat penerima WA yang memiliki izin baca RBAC pada cakupan (company_id, entity_id) termasuk pewarisan cabang."""
    if require_digest_flag is not None and require_digest_flag not in _ALLOWED_DIGEST_FLAGS:
        raise ValueError(f"Penanda preferensi WA tidak dikenal: {require_digest_flag}")
    is_group = entity_id == company_id
    parent_id: str | None = None
    if not is_group and root is not None:
        prof = load_entity_profiles(root, company_id).get(entity_id, {})
        parent_id = get_parent_entity_id(prof)
    if not is_group and not parent_id:
        try:
            reg = conn.execute(
                """
                SELECT parent_entity_id
                FROM entity_registry
                WHERE company_id = %s AND entity_id = %s AND entity_level = 'branch' AND is_active = TRUE
                """,
                (company_id, entity_id),
            ).fetchone()
            if reg and reg.get("parent_entity_id"):
                parent_id = str(reg["parent_entity_id"])
        except Exception:  # noqa: BLE001
            parent_id = None

    allowed_ids = [entity_id, "*"]
    if parent_id:
        allowed_ids.append(parent_id)

    flag_clause = f"AND b.{require_digest_flag} = TRUE" if require_digest_flag else ""
    rows = conn.execute(
        f"""
        SELECT DISTINCT b.user_id, b.phone_enc, b.phone_sha256, b.masked_number
        FROM user_wa_bindings b
        JOIN app_users u ON u.id = b.user_id
        JOIN user_scopes s ON s.user_id = b.user_id
        WHERE b.company_id = %s
          AND u.is_active = TRUE
          AND s.company_id = %s
          AND 'read' = ANY(s.permissions)
          {flag_clause}
          AND (
              (%s AND s.is_group_scope = TRUE AND s.entity_id IN (%s, '*'))
              OR (NOT %s AND s.is_group_scope = FALSE AND s.entity_id = ANY(%s))
          )
        ORDER BY b.phone_sha256
        """,
        (company_id, company_id, is_group, company_id, is_group, allowed_ids),
    ).fetchall()
    recipients: list[dict[str, str]] = []
    for r in rows:
        plain = decrypt_secret(str(r["phone_enc"]))
        if plain:
            recipients.append(
                {
                    "user_id": str(r["user_id"]),
                    "phone_e164": plain,
                    "phone_sha256": str(r["phone_sha256"]),
                    "masked_number": str(r["masked_number"]),
                }
            )
    return recipients


def _build_canonical_alert_facts(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    dispatch_date: date,
    only_rules: set[str] | None = None,
) -> tuple[str, dict[str, dict[str, Any]], list[dict[str, Any]]]:
    """Satu fungsi sumber Decimal untuk menyusun fakta pengingat identik bagi Lonceng Web dan pesan WhatsApp."""
    def _want(rule_key: str) -> bool:
        return only_rules is None or rule_key in only_rules

    members, profiles = _resolve_members(root, company_id, entity_id)
    entity_label = "Konsolidasi Grup" if entity_id == company_id else str(profiles[entity_id]["entity_name"])
    rules = {r["rule_key"]: r for r in get_alert_rules(conn, company_id, entity_id)}

    overview = get_monitoring_overview(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id)
    payables = get_monitoring_payables(root=root, db_path=db_path, company_id=company_id, entity_id=entity_id, pg_conn=conn)
    ar_threshold = int(rules["ar_due_urgent"].get("threshold_days") or 7)
    ar_summary = _query_duckdb_ar_summary(db_path, company_id, members, as_of=dispatch_date, threshold_days=ar_threshold)

    facts: list[dict[str, Any]] = []

    # 1. AP Due Urgent
    ap_rule = rules["ap_due_urgent"]
    if ap_rule["enabled"] and _want("ap_due_urgent"):
        ap_sum = payables["summary"]
        overdue_ap = quantize_money(ap_sum.get("overdue_idr", "0"))
        due7_ap = quantize_money(ap_sum.get("due_7d_idr", "0"))
        urgent_ap = quantize_money(overdue_ap + due7_ap)
        if urgent_ap > ZERO_DECIMAL:
            days = int(ap_rule.get("threshold_days") or 7)
            facts.append(
                {
                    "rule_key": "ap_due_urgent",
                    "category": "ap_due",
                    "severity": "critical" if overdue_ap > ZERO_DECIMAL else "warning",
                    "title": f"Utang Pemasok Mendesak ({entity_label})",
                    "summary": (
                        f"Tagihan pemasok lewat tempo sebesar {_format_rp(overdue_ap)} dan jatuh tempo "
                        f"{days} hari sebesar {_format_rp(due7_ap)} (total mendesak {_format_rp(urgent_ap)})."
                    ),
                    "wa_lines": [
                        f"Pengingat utang pemasok (AP) - {entity_label}",
                        f"Tanggal evaluasi: {dispatch_date.isoformat()}",
                        f"Total mendesak: {_format_rp(urgent_ap)}",
                        f"Lewat tempo: {_format_rp(overdue_ap)}",
                        f"Jatuh tempo {days} hari: {_format_rp(due7_ap)}",
                        "Tindak lanjut: periksa antrean tagihan pada Ruang Pemantauan veriFAT Web.",
                    ],
                    "amount_idr": urgent_ap,
                    "due_date": dispatch_date,
                    "target_route": "/monitoring?tab=payables",
                    "channels": list(ap_rule["channels"]),
                }
            )

    # 2. AR Due Urgent (dari DuckDB fact_ar_invoices)
    ar_rule = rules["ar_due_urgent"]
    if ar_rule["enabled"] and _want("ar_due_urgent"):
        overdue_ar = quantize_money(ar_summary["total_overdue_ar_idr"])
        due_soon_ar = quantize_money(ar_summary["total_due_soon_ar_idr"])
        open_ar = quantize_money(ar_summary["total_open_ar_idr"])
        urgent_ar = quantize_money(overdue_ar + due_soon_ar)
        if urgent_ar > ZERO_DECIMAL:
            earliest = date.fromisoformat(ar_summary["earliest_due_date"]) if ar_summary["earliest_due_date"] else dispatch_date
            facts.append(
                {
                    "rule_key": "ar_due_urgent",
                    "category": "ar_due",
                    "severity": "critical" if overdue_ar > ZERO_DECIMAL else "warning",
                    "title": f"Piutang Klien Perlu Penagihan ({entity_label})",
                    "summary": (
                        f"Piutang klien lewat tempo sebesar {_format_rp(overdue_ar)} ({ar_summary['overdue_count']} faktur), "
                        f"jatuh tempo dekat sebesar {_format_rp(due_soon_ar)}, total mendesak {_format_rp(urgent_ar)}."
                    ),
                    "wa_lines": [
                        f"Pengingat piutang klien (AR) - {entity_label}",
                        f"Tanggal evaluasi: {dispatch_date.isoformat()}",
                        f"Total piutang mendesak: {_format_rp(urgent_ar)}",
                        f"Piutang lewat tempo: {_format_rp(overdue_ar)} ({ar_summary['overdue_count']} faktur)",
                        f"Jatuh tempo dekat: {_format_rp(due_soon_ar)}",
                        f"Total piutang terbuka: {_format_rp(open_ar)}",
                        "Tindak lanjut: kirim pengingat penagihan kepada klien prioritas.",
                    ],
                    "amount_idr": urgent_ar,
                    "due_date": earliest,
                    "target_route": "/monitoring?tab=ar",
                    "channels": list(ar_rule["channels"]),
                }
            )

    # 3. Cash Floor Warning
    cash_rule = rules["cash_floor_warning"]
    if cash_rule["enabled"] and _want("cash_floor_warning"):
        ov_sum = overview["summary"]
        liquid = quantize_money(ov_sum["liquid_cash_idr"])
        floor14 = quantize_money(ov_sum["cash_floor_14d_idr"])
        runway_days = Decimal(str(ov_sum.get("runway_days") or "0"))
        min_days = Decimal(str(cash_rule.get("threshold_days") or 14))
        if liquid < floor14 or runway_days < min_days:
            facts.append(
                {
                    "rule_key": "cash_floor_warning",
                    "category": "cash_floor",
                    "severity": "critical" if liquid < floor14 else "warning",
                    "title": f"Peringatan Batas Aman Kas 14 Hari ({entity_label})",
                    "summary": (
                        f"Kas likuid sebesar {_format_rp(liquid)} dibandingkan batas aman kas 14 hari "
                        f"sebesar {_format_rp(floor14)} dengan runway {runway_days:.1f} hari."
                    ),
                    "wa_lines": [
                        f"Peringatan batas aman kas - {entity_label}",
                        f"Tanggal evaluasi: {dispatch_date.isoformat()}",
                        f"Kas likuid: {_format_rp(liquid)}",
                        f"Batas aman kas 14 hari: {_format_rp(floor14)}",
                        f"Perkiraan runway: {runway_days:.1f} hari",
                    ],
                    "amount_idr": liquid,
                    "due_date": dispatch_date,
                    "target_route": "/monitoring",
                    "channels": list(cash_rule["channels"]),
                }
            )

    # 4. Spend Price Spike (> threshold_pct)
    spike_rule = rules["spend_price_spike"]
    if spike_rule["enabled"] and _want("spend_price_spike"):
        threshold_pct = Decimal(str(spike_rule.get("threshold_pct") or "5.00"))
        with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as dconn:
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
            spend_amt = quantize_money(spend_sum)
            pct_disp = (Decimal(str(max_var)) * Decimal(100)).quantize(Decimal("0.01"))
            facts.append(
                {
                    "rule_key": "spend_price_spike",
                    "category": "cost_spike",
                    "severity": "warning",
                    "title": f"Lonjakan Biaya pada {seg_name} ({entity_label})",
                    "summary": (
                        f"Kenaikan harga tercatat {pct_disp:.2f}% melebihi ambang {threshold_pct:.2f}% "
                        f"dengan total belanja {_format_rp(spend_amt)}."
                    ),
                    "wa_lines": [
                        f"Peringatan lonjakan biaya - {entity_label}",
                        f"Segmen belanja: {seg_name}",
                        f"Kenaikan harga: {pct_disp:.2f}% (ambang {threshold_pct:.2f}%)",
                        f"Total belanja: {_format_rp(spend_amt)}",
                    ],
                    "amount_idr": spend_amt,
                    "due_date": dispatch_date,
                    "target_route": "/monitoring?tab=payables",
                    "channels": list(spike_rule["channels"]),
                }
            )

    # 5. Consolidation Intercompany Mismatch (khusus grup)
    if entity_id == company_id and _want("consolidation_mismatch"):
        with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as dconn:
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
            m_dec = quantize_money(m_amt)
            facts.append(
                {
                    "rule_key": "consolidation_mismatch",
                    "category": "consolidation",
                    "severity": "critical",
                    "title": f"Selisih Eliminasi Antarunit Periode {m_period}",
                    "summary": (
                        f"Terdapat {int(m_cnt)} aturan antarunit berselisih senilai {_format_rp(m_dec)}. "
                        "Penerbitan konsolidasi grup ditahan."
                    ),
                    "wa_lines": [
                        f"Peringatan selisih eliminasi grup - {m_period}",
                        f"Jumlah aturan berselisih: {int(m_cnt)}",
                        f"Total selisih: {_format_rp(m_dec)}",
                        "Status: penerbitan laporan resmi konsolidasi ditahan.",
                    ],
                    "amount_idr": m_dec,
                    "due_date": dispatch_date,
                    "target_route": "/analyst",
                    "channels": ["web", "whatsapp"],
                }
            )

    # 6. Daily Digest
    digest_rule = rules["daily_digest"]
    if digest_rule["enabled"] and _want("daily_digest"):
        liquid = quantize_money(overview["summary"]["liquid_cash_idr"])
        open_ap = quantize_money(payables["summary"]["total_open_idr"])
        open_ar = quantize_money(ar_summary["total_open_ar_idr"])
        facts.append(
            {
                "rule_key": "daily_digest",
                "category": "daily_digest",
                "severity": "info",
                "title": f"Ringkasan Kas dan Tagihan ({entity_label})",
                "summary": (
                    f"Kas likuid {_format_rp(liquid)}, utang pemasok belum dibayar {_format_rp(open_ap)}, "
                    f"dan piutang klien terbuka {_format_rp(open_ar)}."
                ),
                "wa_lines": [
                    f"Ringkasan harian - {entity_label}",
                    f"Tanggal: {dispatch_date.isoformat()}",
                    f"Kas likuid: {_format_rp(liquid)}",
                    f"Utang pemasok belum dibayar: {_format_rp(open_ap)}",
                    f"Piutang klien terbuka: {_format_rp(open_ar)}",
                ],
                "amount_idr": liquid,
                "due_date": dispatch_date,
                "target_route": "/monitoring",
                "channels": list(digest_rule["channels"]),
            }
        )

    return entity_label, rules, facts


def evaluate_and_dispatch_alerts(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    dispatch_date: date | None = None,
    send_whatsapp: bool = False,
    dry_run: bool = True,
    wa_transport: WhatsAppTransport | None = None,
    only_rules: set[str] | None = None,
) -> dict[str, Any]:
    """Mengevaluasi 5 aturan pengingat, menyimpan notifikasi Web, dan menyusun/mengirim WA dengan angka identik."""
    today = dispatch_date or DEFAULT_AS_OF
    _, _, facts = _build_canonical_alert_facts(
        conn,
        root,
        db_path,
        company_id=company_id,
        entity_id=entity_id,
        dispatch_date=today,
        only_rules=only_rules,
    )
    recipients = _load_bound_wa_recipients(conn, company_id, entity_id, root=root) if send_whatsapp else []
    transport = wa_transport or (get_wa_transport() if send_whatsapp else None)

    created_count = 0
    wa_dispatched_count = 0
    alerts: list[dict[str, Any]] = []

    for fact in facts:
        clean_title = sanitize_llm_output(fact["title"], channel="web")
        clean_summary = sanitize_llm_output(fact["summary"], channel="web")
        wa_text = validate_wa_message("\n".join(fact["wa_lines"]))
        amt = fact["amount_idr"]
        amt_str = format_money(amt) if amt is not None else None
        due_dt: date | None = fact["due_date"]
        dedup_key = f"{company_id}:{entity_id}:{fact['rule_key']}:{today.isoformat()}"
        payload_sha = digest(
            {
                "company_id": company_id,
                "entity_id": entity_id,
                "rule_key": fact["rule_key"],
                "amount_idr": amt_str,
                "summary": clean_summary,
                "wa_text": wa_text,
            }
        )

        web_created = False
        if "web" in fact["channels"]:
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
                    fact["category"],
                    fact["severity"],
                    clean_title,
                    clean_summary,
                    amt,
                    due_dt,
                    fact["target_route"],
                    dedup_key,
                ),
            ).fetchone()
            web_created = row is not None
            created_count += int(web_created)
            conn.execute(
                """
                INSERT INTO alert_dispatch_logs (
                    id, company_id, entity_id, rule_key, dispatch_date, channel, target_hash, payload_sha256
                )
                VALUES (%s, %s, %s, %s, %s, 'web', %s, %s)
                ON CONFLICT (company_id, entity_id, rule_key, dispatch_date, channel, target_hash) DO NOTHING
                """,
                (
                    uuid.uuid4().hex,
                    company_id,
                    entity_id,
                    fact["rule_key"],
                    today,
                    digest(f"web:{company_id}:{entity_id}"),
                    payload_sha,
                ),
            )

        wa_sent_for_rule = 0
        if "whatsapp" in fact["channels"] and send_whatsapp and transport is not None:
            for rec in recipients:
                log_row = conn.execute(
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
                        entity_id,
                        fact["rule_key"],
                        today,
                        rec["phone_sha256"],
                        payload_sha,
                    ),
                ).fetchone()
                if log_row is None:
                    continue
                transport.send_text(rec["phone_e164"], wa_text, dry_run=dry_run)
                wa_sent_for_rule += 1
                wa_dispatched_count += 1

        alerts.append(
            {
                "rule_key": fact["rule_key"],
                "category": fact["category"],
                "severity": fact["severity"],
                "title": clean_title,
                "summary": clean_summary,
                "wa_message": wa_text,
                "amount_idr": amt_str,
                "due_date": due_dt.isoformat() if due_dt else None,
                "dedup_key": dedup_key,
                "payload_sha256": payload_sha,
                "created": web_created,
                "wa_dispatched": wa_sent_for_rule,
            }
        )

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "dispatch_date": today.isoformat(),
        "evaluated_rules": len(DEFAULT_ALERT_RULES),
        "notifications_created": created_count,
        "notifications_total": len(alerts),
        "wa_dispatched_count": wa_dispatched_count,
        "dry_run": dry_run,
        "alerts": alerts,
    }
