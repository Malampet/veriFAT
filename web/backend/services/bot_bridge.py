"""Layanan jembatan Fase 1: antrean draf faktur OCR WhatsApp dan notifikasi terbitan WA."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import urllib.error
import urllib.request
import uuid
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

from engine import format_money, quantize_money
from engine.pii_guard import assert_pii_safe, find_pii_violations
from engine.whatsapp_outbound import (
    _assert_clean_wa_layout,
    _format_compact_idr,
    load_env_file,
)
from web.backend.services.common import (
    load_entity_profiles,
    load_group_rules,
    utc_now_iso,
)


def verify_bot_bridge_token(provided_token: str) -> bool:
    expected = os.getenv("VERIFAT_BOT_BRIDGE_TOKEN", "").strip()
    if not expected:
        return False
    return hmac.compare_digest(provided_token.strip(), expected)


def _resolve_scope_members(root: Path, company_id: str, entity_id: str) -> tuple[list[str], dict[str, dict[str, Any]]]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id == company_id:
        rules = load_group_rules(root)
        members = list(rules.get("group_scope_entity_ids", []))
        if rules.get("company_id") != company_id or not members:
            raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")
        return members, profiles
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")
    return [entity_id], profiles


def _mask_phone(raw_phone: str) -> str:
    digits = "".join(ch for ch in raw_phone if ch.isdigit())
    if len(digits) < 6:
        return "terkonfigurasi"
    return f"{digits[:4]}****{digits[-3:]}"


def _serialize_draft_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "company_id": str(row["company_id"]),
        "entity_id": str(row["entity_id"]),
        "entity_name": str(row["entity_name"]),
        "invoice_number": str(row["invoice_number"]),
        "supplier_name": str(row["supplier_name"]),
        "item_name": str(row["item_name"]),
        "item_category": str(row["item_category"]),
        "purchase_date": row["purchase_date"].isoformat()
        if hasattr(row["purchase_date"], "isoformat")
        else str(row["purchase_date"]),
        "term_days": int(row["term_days"]),
        "due_date": row["due_date"].isoformat() if hasattr(row["due_date"], "isoformat") else str(row["due_date"]),
        "amount_idr": format_money(row["amount_idr"]),
        "confidence": float(row["confidence"]),
        "status": str(row["status"]),
        "source_channel": str(row["source_channel"]),
        "delivery_key": row["delivery_key"],
        "reviewed_by": row["reviewed_by"],
        "review_note": str(row["review_note"] or ""),
        "created_at": row["created_at"].isoformat()
        if hasattr(row["created_at"], "isoformat")
        else str(row["created_at"]),
        "reviewed_at": row["reviewed_at"].isoformat()
        if row.get("reviewed_at") and hasattr(row["reviewed_at"], "isoformat")
        else (str(row["reviewed_at"]) if row.get("reviewed_at") else None),
    }


def ingest_ocr_invoice_draft(conn: Any, root: Path, payload: dict[str, Any]) -> dict[str, Any]:
    """Menyimpan draf faktur OCR dari verifat-bot secara idempoten dan bebas PII."""
    company_id = str(payload["company_id"]).strip()
    entity_id = str(payload["entity_id"]).strip()
    profiles = load_entity_profiles(root, company_id)
    if entity_id not in profiles:
        raise ValueError("Unit bisnis draf faktur tidak terdaftar pada perusahaan ini.")

    supplier = str(payload["supplier_name"]).strip()
    item_name = str(payload["item_name"]).strip()
    invoice_number = str(payload["invoice_number"]).strip()
    item_category = str(payload.get("item_category") or "Bahan Baku").strip() or "Bahan Baku"
    for field_val in (supplier, item_name, invoice_number, item_category):
        if find_pii_violations(field_val):
            raise ValueError("Draf faktur ditolak karena mengandung data pribadi sensitif (PII).")

    delivery_key = str(payload.get("delivery_key") or "").strip() or None
    if delivery_key:
        existing = conn.execute(
            "SELECT * FROM monitoring_invoice_drafts WHERE delivery_key = %s",
            (delivery_key,),
        ).fetchone()
        if existing:
            return {"created": False, "draft": _serialize_draft_row(dict(existing))}

    purchase_dt = date.fromisoformat(str(payload["purchase_date"])[:10])
    term_days = max(0, int(payload.get("term_days", 14)))
    due_raw = payload.get("due_date")
    due_dt = date.fromisoformat(str(due_raw)[:10]) if due_raw else (purchase_dt + timedelta(days=term_days))
    amount = quantize_money(payload["amount_idr"])
    if amount <= Decimal("0.00"):
        raise ValueError("Nominal faktur harus lebih besar dari nol.")

    confidence = Decimal(str(payload.get("confidence", 0.0))).quantize(Decimal("0.0001"))
    if confidence < Decimal(0) or confidence > Decimal(1):
        raise ValueError("Skor keyakinan OCR harus berada di antara 0 dan 1.")

    draft_id = uuid.uuid4().hex
    entity_name = str(profiles[entity_id]["entity_name"])
    source_channel = str(payload.get("source_channel") or "whatsapp_ocr").strip() or "whatsapp_ocr"

    row = conn.execute(
        """
        INSERT INTO monitoring_invoice_drafts (
            id, company_id, entity_id, entity_name, invoice_number, supplier_name,
            item_name, item_category, purchase_date, term_days, due_date,
            amount_idr, confidence, status, source_channel, delivery_key
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'pending_review', %s, %s)
        RETURNING *
        """,
        (
            draft_id,
            company_id,
            entity_id,
            entity_name,
            invoice_number,
            supplier,
            item_name,
            item_category,
            purchase_dt,
            term_days,
            due_dt,
            amount,
            confidence,
            source_channel,
            delivery_key,
        ),
    ).fetchone()
    return {"created": True, "draft": _serialize_draft_row(dict(row))}


def list_invoice_drafts(
    conn: Any,
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    status_filter: str = "all",
) -> dict[str, Any]:
    if status_filter not in ("all", "pending_review", "approved", "rejected"):
        raise ValueError("Filter status draf faktur tidak valid.")
    members, _ = _resolve_scope_members(root, company_id, entity_id)
    if status_filter == "all":
        rows = conn.execute(
            """
            SELECT *
            FROM monitoring_invoice_drafts
            WHERE company_id = %s AND entity_id = ANY(%s)
            ORDER BY CASE status WHEN 'pending_review' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                     created_at DESC
            """,
            (company_id, members),
        ).fetchall()
    else:
        rows = conn.execute(
            """
            SELECT *
            FROM monitoring_invoice_drafts
            WHERE company_id = %s AND entity_id = ANY(%s) AND status = %s
            ORDER BY created_at DESC
            """,
            (company_id, members, status_filter),
        ).fetchall()

    items = [_serialize_draft_row(dict(r)) for r in rows]
    pending_count = sum(1 for item in items if item["status"] == "pending_review")
    if status_filter != "all":
        cnt_row = conn.execute(
            """
            SELECT COUNT(*) AS cnt
            FROM monitoring_invoice_drafts
            WHERE company_id = %s AND entity_id = ANY(%s) AND status = 'pending_review'
            """,
            (company_id, members),
        ).fetchone()
        pending_count = int(cnt_row["cnt"]) if cnt_row else 0

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "pending_count": pending_count,
        "drafts": items,
    }


def review_invoice_draft(
    conn: Any,
    root: Path,
    *,
    draft_id: str,
    company_id: str,
    entity_id: str,
    action: str,
    actor: str,
    note: str = "",
) -> dict[str, Any]:
    if action not in ("approve", "reject"):
        raise ValueError("Aksi keputusan draf harus berupa approve atau reject.")
    clean_note = note.strip()
    if find_pii_violations(clean_note):
        raise ValueError("Catatan tinjauan tidak boleh mengandung data pribadi sensitif (PII).")
    if action == "reject" and not clean_note:
        raise ValueError("Alasan penolakan wajib diisi saat menolak draf faktur.")

    members, _ = _resolve_scope_members(root, company_id, entity_id)
    existing = conn.execute(
        """
        SELECT *
        FROM monitoring_invoice_drafts
        WHERE id = %s AND company_id = %s AND entity_id = ANY(%s)
        """,
        (draft_id, company_id, members),
    ).fetchone()
    if not existing:
        raise KeyError("Draf faktur tidak ditemukan pada cakupan ini.")
    if existing["status"] != "pending_review":
        raise ValueError("Draf faktur ini sudah diputuskan sebelumnya.")

    new_status = "approved" if action == "approve" else "rejected"
    updated = conn.execute(
        """
        UPDATE monitoring_invoice_drafts
        SET status = %s,
            reviewed_by = %s,
            review_note = %s,
            reviewed_at = NOW()
        WHERE id = %s
        RETURNING *
        """,
        (new_status, actor, clean_note, draft_id),
    ).fetchone()
    return _serialize_draft_row(dict(updated))


def list_approved_draft_invoices(conn: Any, company_id: str, members: list[str]) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT *
        FROM monitoring_invoice_drafts
        WHERE company_id = %s AND entity_id = ANY(%s) AND status = 'approved'
        ORDER BY due_date ASC, invoice_number ASC
        """,
        (company_id, members),
    ).fetchall()
    out: list[dict[str, Any]] = []
    for row in rows:
        out.append(
            {
                "invoice_id": str(row["invoice_number"]),
                "entity_id": str(row["entity_id"]),
                "entity_name": str(row["entity_name"]),
                "purchase_date": row["purchase_date"].isoformat()
                if hasattr(row["purchase_date"], "isoformat")
                else str(row["purchase_date"]),
                "supplier_name": str(row["supplier_name"]),
                "item_category": str(row["item_category"]),
                "item_name": str(row["item_name"]),
                "amount": format_money(row["amount_idr"]),
                "term_days": int(row["term_days"]),
                "due_date": row["due_date"].isoformat()
                if hasattr(row["due_date"], "isoformat")
                else str(row["due_date"]),
                "status": "open",
                "paid_date": None,
                "source_channel": str(row["source_channel"]),
            }
        )
    return out


def _extract_metric_value(report: dict[str, Any], section_key: str, row_key: str) -> Decimal | None:
    sections = report.get("sections") or []
    rows: list[Any] = []
    if isinstance(sections, dict):
        rows = list(sections.get(section_key) or [])
    elif isinstance(sections, list):
        for sec in sections:
            if isinstance(sec, dict) and sec.get("key") == section_key:
                rows = list(sec.get("rows") or [])
                break
    for item in rows:
        if isinstance(item, dict) and item.get("key") == row_key and item.get("value") is not None:
            try:
                return quantize_money(item["value"])
            except (ValueError, TypeError):
                return None
    return None


def build_publication_wa_message(pub_row: dict[str, Any], entity_name: str) -> str:
    """Menyusun ringkasan WhatsApp vertikal murni dari arsip terbitan yang terkunci."""
    payload = pub_row["payload"] if isinstance(pub_row["payload"], dict) else json.loads(pub_row["payload"])
    report = payload.get("report") or {}
    cycle_map = {"monthly": "Bulanan", "quarterly": "Triwulanan", "annual": "Tahunan"}
    cycle_label = cycle_map.get(str(pub_row["cycle"]), str(pub_row["cycle"]))
    period_id = str(pub_row["period_id"])
    version = int(pub_row["version"])

    revenue = _extract_metric_value(report, "Laba_Rugi", "revenue")
    net_income = _extract_metric_value(report, "Laba_Rugi", "net_income")
    ending_cash = _extract_metric_value(report, "Arus_Kas", "ending_cash")
    if ending_cash is None:
        ending_cash = _extract_metric_value(report, "Neraca", "cash")

    checks = (payload.get("receipt") or {}).get("checks") or []
    passed = sum(1 for c in checks if isinstance(c, dict) and c.get("passed"))

    lines = [
        f"Laporan Resmi veriFAT ({cycle_label} {period_id})",
        f"Entitas: {entity_name}",
        f"Edisi: Versi {version} (Terverifikasi)",
        f"Pendapatan: {_format_compact_idr(revenue) if revenue is not None else 'n.a.'}",
        f"Laba Bersih: {_format_compact_idr(net_income) if net_income is not None else 'n.a.'}",
        f"Kas Akhir: {_format_compact_idr(ending_cash) if ending_cash is not None else 'n.a.'}",
        f"Rekonsiliasi: {passed}/{len(checks)} cocok (Rp 0)",
        "Catatan: Rincian lengkap 6 bab tersedia pada ruang Laporan Resmi veriFAT Web.",
    ]
    message = "\n".join(lines)
    _assert_clean_wa_layout(message, "notifikasi terbitan laporan")
    assert_pii_safe(message, "notifikasi terbitan laporan")
    return message


def _send_via_gowa(
    base_url: str,
    recipient: str,
    message: str,
    auth_header: str = "",
    device_id: str = "",
) -> str:
    endpoint = base_url.rstrip("/") + "/send/message"
    body = json.dumps({"phone": recipient, "message": message}).encode("utf-8")
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if auth_header:
        headers["Authorization"] = auth_header
    if device_id:
        headers["X-Device-Id"] = device_id
    req = urllib.request.Request(endpoint, data=body, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        return f"HTTP {resp.status}"


def dispatch_publication_wa_notice(
    conn: Any,
    root: Path,
    *,
    pub_id: str,
    scope_key: str,
    actor: str,
    wa_distribution_approved: bool,
    dry_run: bool = True,
    recipient_phone: str | None = None,
) -> dict[str, Any]:
    """Menyiapkan atau mengirim notifikasi WhatsApp untuk edisi terbitan resmi."""
    pub_row = conn.execute(
        """
        SELECT id, company_id, entity_id, cycle, period_id, version, payload
        FROM publications
        WHERE scope_key = %s AND id = %s
        """,
        (scope_key, pub_id),
    ).fetchone()
    if not pub_row:
        raise KeyError("Terbitan tidak ditemukan.")

    company_id = str(pub_row["company_id"])
    entity_id = str(pub_row["entity_id"])
    profiles = load_entity_profiles(root, company_id)
    entity_name = "Konsolidasi Grup" if entity_id == company_id else str(
        profiles.get(entity_id, {}).get("entity_name", entity_id)
    )

    message = build_publication_wa_message(dict(pub_row), entity_name)
    msg_sha = hashlib.sha256(message.encode("utf-8")).hexdigest()

    env_cfg = load_env_file(root / "whatsapp_gateway" / ".env")
    target_phone = (
        (recipient_phone or "").strip()
        or os.getenv("VERIFAT_WA_DIRECTOR_PHONE", "").strip()
        or env_cfg.get("VERIFAT_WA_DIRECTOR_PHONE", "").strip()
    )
    recipient_mask = _mask_phone(target_phone) if target_phone else "belum_diatur"

    if not dry_run and not wa_distribution_approved:
        raise ValueError(
            "Distribusi WhatsApp ditahan. Centang persetujuan operasional tim keuangan sebelum mengirim."
        )

    mode = "dry_run" if dry_run else "sent"
    gateway_status = "pratinjau_aman"

    if not dry_run:
        if not target_phone:
            raise ValueError("Nomor tujuan WhatsApp direksi belum dikonfigurasi pada server.")
        gowa_url = (
            os.getenv("GOWA_BASE_URL", "").strip()
            or env_cfg.get("GOWA_BASE_URL", "").strip()
            or "http://127.0.0.1:3000"
        )
        gowa_auth = os.getenv("GOWA_AUTH_HEADER", "").strip() or env_cfg.get("GOWA_AUTH_HEADER", "").strip()
        if not gowa_auth:
            gowa_user = (
                os.getenv("GOWA_BASIC_AUTH_USER", "").strip()
                or env_cfg.get("GOWA_BASIC_AUTH_USER", "").strip()
            )
            gowa_pass = (
                os.getenv("GOWA_BASIC_AUTH_PASSWORD", "").strip()
                or os.getenv("GOWA_BASIC_AUTH_PASS", "").strip()
                or env_cfg.get("GOWA_BASIC_AUTH_PASSWORD", "").strip()
                or env_cfg.get("GOWA_BASIC_AUTH_PASS", "").strip()
            )
            if gowa_user and gowa_pass:
                token = base64.b64encode(f"{gowa_user}:{gowa_pass}".encode()).decode("ascii")
                gowa_auth = f"Basic {token}"
        gowa_device_id = (
            os.getenv("GOWA_DEVICE_ID", "").strip() or env_cfg.get("GOWA_DEVICE_ID", "").strip()
        )
        try:
            gateway_status = _send_via_gowa(
                gowa_url,
                target_phone,
                message,
                auth_header=gowa_auth,
                device_id=gowa_device_id,
            )
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            mode = "blocked"
            gateway_status = f"gateway_tidak_terjangkau:{type(exc).__name__}"

    dispatch_id = uuid.uuid4().hex
    created_at = utc_now_iso()
    conn.execute(
        """
        INSERT INTO publication_wa_dispatches (
            id, publication_id, company_id, entity_id, mode,
            wa_distribution_approved, recipient_mask, approval_actor,
            message_sha256, message_preview, gateway_status
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            dispatch_id,
            pub_id,
            company_id,
            entity_id,
            mode,
            bool(wa_distribution_approved),
            recipient_mask,
            actor,
            msg_sha,
            message,
            gateway_status,
        ),
    )

    return {
        "dispatch_id": dispatch_id,
        "publication_id": pub_id,
        "mode": mode,
        "wa_distribution_approved": bool(wa_distribution_approved),
        "recipient_mask": recipient_mask,
        "gateway_status": gateway_status,
        "message_sha256": msg_sha,
        "message_preview": message,
        "created_at": created_at,
    }
