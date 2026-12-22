"""Lapisan kendali operasional terpandu (Governed Control Plane) bagi agent-orchestra.

Seluruh perintah perubahan sumber data dan tutup buku melewati pagar RBAC,
pemeriksaan anti-demo, audit Admin, dan sanitasi PII/EYD sebelum memanggil
layanan backend deterministik. Mutasi permanen (commit, approve, publish,
perubahan Admin/RBAC/API key) selalu ditolak dari jalur percakapan dan
diarahkan ke konfirmasi eksplisit di veriFAT Web.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import httpx

from web.backend.services.actuals_ingestion import get_source_status, run_erp_sync
from web.backend.services.admin_audit import record_admin_audit
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.services.live_connectors import run_live_source_sync

GOVERNED_CONTROL_INTENTS: frozenset[str] = frozenset(
    {"source_status", "trigger_sync", "close_status", "guarded_mutation_notice"}
)
APPROVAL_REPLY_RE = re.compile(
    r"^\s*(setuju|tolak)\s+(apr-[a-z0-9]{4,8})(?:\s+(.+))?\s*$",
    re.IGNORECASE,
)


def parse_wa_approval_reply(text: str) -> tuple[str, str, str] | None:
    """Memilah balasan persetujuan tiket WhatsApp (SETUJU/TOLAK APR-xxxx [catatan])."""
    match = APPROVAL_REPLY_RE.match(str(text or ""))
    if match is None:
        return None
    decision = "approve" if match.group(1).lower() == "setuju" else "reject"
    ticket_code = match.group(2).upper()
    note = str(match.group(3) or "").strip()[:500]
    return (decision, ticket_code, note)


def handle_wa_approval_reply(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    raw_text: str,
    channel: str = "whatsapp",
) -> dict[str, Any]:
    """Memproses balasan persetujuan tiket APR-xxxx dari kanal WhatsApp."""
    parsed = parse_wa_approval_reply(raw_text)
    if parsed is None:
        notice = handle_guarded_mutation_notice(entity_label=operator.company_id, channel=channel)
        return {
            **notice,
            "blocked": True,
            "security_category": "ok",
            "audit_status": "guarded",
            "ticket": None,
        }

    decision, ticket_code, note = parsed
    from fastapi import HTTPException

    from web.backend.api.deps import AppContext
    from web.backend.services.bot_ai.graphs.approval_graph import (
        ApprovalConflictError,
        ApprovalNotFoundError,
        ApprovalValidationError,
        decide_approval_ticket,
    )
    from web.backend.services.duckdb_snapshot import SourceConflict

    ctx = AppContext(root=root, db_path=db_path, pg_dsn="", pool=None)  # type: ignore[arg-type]
    try:
        result = decide_approval_ticket(
            conn,
            ctx,
            operator=operator,
            ticket_code=ticket_code,
            decision=decision,
            note=note,
            channel=channel,
        )
    except PermissionError as exc:
        lines = [
            "Keputusan Tiket Ditolak",
            f"Tiket: {ticket_code}",
            f"Alasan: {exc}",
            "Status tiket tetap menunggu peninjau berwenang.",
        ]
        return {
            "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
            "metrics": {"ticket_code": ticket_code, "status": "forbidden"},
            "blocked": True,
            "security_category": "rbac_denied",
            "audit_status": "blocked_rbac",
            "ticket": None,
        }
    except ApprovalNotFoundError:
        lines = [
            "Tiket Tidak Ditemukan",
            f"Tiket: {ticket_code}",
            "Periksa kembali kode tiket pada pesan permintaan persetujuan atau veriFAT Web.",
        ]
        return {
            "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
            "metrics": {"ticket_code": ticket_code, "status": "not_found"},
            "blocked": True,
            "security_category": "ok",
            "audit_status": "not_found",
            "ticket": None,
        }
    except ApprovalConflictError as exc:
        lines = [
            "Tiket Sudah Diproses",
            f"Tiket: {ticket_code}",
            f"Keterangan: {exc}",
            "Tidak ada perubahan baru yang dijalankan.",
        ]
        return {
            "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
            "metrics": {"ticket_code": ticket_code, "status": "conflict"},
            "blocked": True,
            "security_category": "ok",
            "audit_status": "conflict",
            "ticket": None,
        }
    except (ApprovalValidationError, SourceConflict, HTTPException) as exc:
        detail = exc.detail if isinstance(exc, HTTPException) else str(exc)
        lines = [
            "Keputusan Tiket Belum Dapat Diproses",
            f"Tiket: {ticket_code}",
            f"Keterangan: {detail}",
        ]
        return {
            "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
            "metrics": {"ticket_code": ticket_code, "status": "error"},
            "blocked": True,
            "security_category": "ok",
            "audit_status": "error",
            "ticket": None,
        }

    ticket = result["ticket"]
    status = str(ticket["status"])
    if result.get("expired_now") or status == "expired":
        lines = [
            "Tiket Kedaluwarsa",
            f"Tiket: {ticket['ticket_code']}",
            f"Entitas: {ticket['entity_id']}",
            f"Periode: {ticket['period_id']}",
            "Status: kedaluwarsa",
            f"Keterangan: {result['message']}",
            "Ajukan ulang dari veriFAT Web bila masih diperlukan.",
        ]
        audit_status = "expired"
    elif status == "approved":
        lines = [
            "Persetujuan Berhasil",
            f"Tiket: {ticket['ticket_code']}",
            f"Entitas: {ticket['entity_id']}",
            f"Periode: {ticket['period_id']}",
            "Status: disetujui",
            f"Kanal: {channel}",
            f"Ringkasan: {result['message']}",
        ]
        audit_status = "verified"
    elif status == "rejected":
        lines = [
            "Tiket Ditolak",
            f"Tiket: {ticket['ticket_code']}",
            f"Entitas: {ticket['entity_id']}",
            f"Periode: {ticket['period_id']}",
            "Status: ditolak",
            f"Kanal: {channel}",
            f"Ringkasan: {result['message']}",
        ]
        audit_status = "verified"
    else:
        lines = [
            "Tiket Dibatalkan Otomatis",
            f"Tiket: {ticket['ticket_code']}",
            f"Entitas: {ticket['entity_id']}",
            f"Periode: {ticket['period_id']}",
            "Status: dibatalkan otomatis karena data berubah",
            f"Ringkasan: {result['message']}",
        ]
        audit_status = "stale_cancelled"

    return {
        "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
        "metrics": {
            "ticket_code": ticket["ticket_code"],
            "status": status,
            "decision_channel": ticket.get("decision_channel"),
        },
        "blocked": False,
        "security_category": "ok",
        "audit_status": audit_status,
        "ticket": ticket,
    }

_STEP_LABELS: dict[str, str] = {
    "actuals_uploaded": "1. Data aktual diunggah",
    "tieouts_passed": "2. Enam cek tie-out Rp 0",
    "analyst_reviewed": "3. Tinjauan analis selesai",
    "ready_for_consolidation": "4. Siap konsolidasi grup",
}

_STATUS_LABELS: dict[str, str] = {
    "done": "selesai",
    "blocked": "terblokir",
    "pending": "tertunda",
}

_SOURCE_TYPE_LABELS: dict[str, str] = {
    "dummy_seeded": "Data Demo Tersimulasi",
    "spreadsheet_upload": "Unggah Spreadsheet Manual",
    "google_sheets_live": "Spreadsheet Daring Privat",
    "local_folder_sync": "Folder Sinkronisasi Lokal",
    "accurate_online": "Accurate Online (OAuth 2.0)",
    "mekari_jurnal": "Mekari Jurnal (OAuth 2.0)",
}


def _extract_active_source_fields(data: dict[str, Any]) -> tuple[str, str, str]:
    active = data.get("active_source") if isinstance(data.get("active_source"), dict) else {}
    active_type = str(active.get("source_type") or data.get("active_source_type") or "spreadsheet_upload")
    conn_status = str(active.get("connection_status") or data.get("connection_status") or "unknown")
    last_sync_raw = active.get("last_sync_at") or data.get("last_sync_at")
    last_sync = str(last_sync_raw)[:16] if last_sync_raw else "belum pernah"
    return active_type, conn_status, last_sync


def handle_source_status(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    entity_id: str,
    entity_label: str,
    channel: str = "whatsapp",
) -> dict[str, Any]:
    if not operator.has_permission(operator.company_id, entity_id, "read"):
        return {
            "answer_text": sanitize_llm_output(
                f"Akses ditolak. Akun Anda tidak memiliki izin baca untuk memeriksa sumber data {entity_label}.",
                channel=channel,
            ),
            "metrics": {"allowed": False},
            "denied": True,
        }

    data = get_source_status(conn, root, db_path, operator.company_id, entity_id)
    active_type, conn_status, last_sync = _extract_active_source_fields(data)
    batches = list(data.get("recent_batches") or [])
    preview_count = sum(1 for b in batches if str(b.get("status")) == "preview")
    label = _SOURCE_TYPE_LABELS.get(active_type, active_type)

    lines = [
        f"Status Sumber Data ({entity_label})",
        f"Sumber aktif: {label}",
        f"Status koneksi: {conn_status}",
        f"Sinkronisasi terakhir: {last_sync}",
        f"Batch pratinjau menunggu persetujuan: {preview_count}",
    ]
    if preview_count > 0:
        lines.append("Tindak lanjut: Buka menu Sumber Data di veriFAT Web untuk meninjau dan menyetujui batch.")
    return {
        "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
        "metrics": {
            "active_source_type": active_type,
            "connection_status": conn_status,
            "preview_batch_count": preview_count,
        },
        "denied": False,
    }


def handle_trigger_sync(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    entity_id: str,
    entity_label: str,
    period_id: str,
    channel: str = "whatsapp",
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    if operator.is_demo:
        return {
            "answer_text": sanitize_llm_output(
                "Akses ditolak. Akun demo hanya memiliki izin baca sehingga tidak dapat menjalankan sinkronisasi data.",
                channel=channel,
            ),
            "metrics": {"allowed": False, "reason": "demo_mode"},
            "denied": True,
        }
    if entity_id == operator.company_id:
        return {
            "answer_text": sanitize_llm_output(
                "Sinkronisasi sumber data dilakukan per unit bisnis. Sebutkan nama unit yang ingin disinkronkan.",
                channel=channel,
            ),
            "metrics": {"allowed": False, "reason": "group_scope"},
            "denied": True,
        }
    if not operator.has_permission(operator.company_id, entity_id, "edit"):
        return {
            "answer_text": sanitize_llm_output(
                f"Akses ditolak. Sinkronisasi sumber data {entity_label} memerlukan izin ubah (edit).",
                channel=channel,
            ),
            "metrics": {"allowed": False, "reason": "missing_edit_permission"},
            "denied": True,
        }

    status_data = get_source_status(conn, root, db_path, operator.company_id, entity_id)
    active_type, _, _ = _extract_active_source_fields(status_data)
    if active_type in ("google_sheets_live", "local_folder_sync"):
        try:
            res = run_live_source_sync(
                conn,
                root,
                db_path,
                company_id=operator.company_id,
                entity_id=entity_id,
                actor=operator.username,
                source_type=active_type,
                test_only=False,
                http_client=http_client,
            )
            msg = str(res.get("message") or "Sinkronisasi sumber live selesai.")
            ok = bool(res.get("ok", True))
            sync_status = str(res.get("status") or ("ok" if ok else "warning"))
        except ValueError as exc:
            msg = str(exc)
            ok = False
            sync_status = "error"
    elif active_type in ("accurate_online", "mekari_jurnal"):
        try:
            res = run_erp_sync(
                conn,
                root,
                operator.company_id,
                entity_id,
                {"source_type": active_type, "action": "fetch_trial_balance", "period_id": period_id},
                operator.username,
                http_client=http_client,
            )
            ok = bool(res.get("synced", False))
            sync_status = "preview_created" if res.get("batch_id") else str(res.get("connection_status") or "pending")
            msg = str(res.get("message") or f"Status penarikan ERP: {sync_status}.")
            if res.get("batch_id"):
                msg += " Batch disimpan sebagai pratinjau; konfirmasi unggah tetap dilakukan di veriFAT Web."
        except ValueError as exc:
            msg = str(exc)
            ok = False
            sync_status = "error"
    else:
        return {
            "answer_text": sanitize_llm_output(
                f"Sumber data {entity_label} masih menggunakan mode unggah manual atau data awal. "
                "Unggah berkas CSV atau XLSX melalui panel Sumber Data di veriFAT Web.",
                channel=channel,
            ),
            "metrics": {"active_source_type": active_type, "synced": False},
            "denied": False,
        }

    record_admin_audit(
        conn,
        company_id=operator.company_id,
        actor_user_id=operator.user_id,
        actor_username=operator.username,
        resource_type="scheduler",
        resource_id=entity_id,
        action="update",
        summary=f"Memicu sinkronisasi sumber {active_type} pada {entity_id} melalui {channel}.",
        metadata={"source_type": active_type, "channel": channel, "period_id": period_id, "ok": ok},
    )

    lines = [
        f"Sinkronisasi Sumber Data ({entity_label})",
        f"Sumber: {_SOURCE_TYPE_LABELS.get(active_type, active_type)}",
        f"Periode acuan: {period_id}",
        f"Status: {sync_status}",
        f"Ringkasan: {msg}",
    ]
    return {
        "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
        "metrics": {"active_source_type": active_type, "source_type": active_type, "synced": ok, "status": sync_status},
        "denied": False,
    }


def handle_close_status(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    entity_id: str,
    entity_label: str,
    period_id: str,
    channel: str = "whatsapp",
) -> dict[str, Any]:
    if not operator.has_permission(operator.company_id, entity_id, "read"):
        return {
            "answer_text": sanitize_llm_output(
                f"Akses ditolak. Akun Anda tidak memiliki izin baca untuk progres tutup buku {entity_label}.",
                channel=channel,
            ),
            "metrics": {"allowed": False},
            "denied": True,
        }

    rows = conn.execute(
        """
        SELECT step_key, status
        FROM close_checklist_items
        WHERE company_id = %s AND entity_id = %s AND period_id = %s
        """,
        (operator.company_id, entity_id, period_id),
    ).fetchall()
    status_map = {str(r["step_key"]): str(r["status"]) for r in rows}
    ordered_keys = ("actuals_uploaded", "tieouts_passed", "analyst_reviewed", "ready_for_consolidation")
    done_count = sum(1 for k in ordered_keys if status_map.get(k) == "done")
    blocked_count = sum(1 for k in ordered_keys if status_map.get(k) == "blocked")

    lines = [
        f"Progres Tutup Buku ({entity_label}, {period_id})",
        f"Tahap selesai: {done_count} dari {len(ordered_keys)}",
    ]
    for key in ordered_keys:
        st = status_map.get(key, "pending")
        lines.append(f"- {_STEP_LABELS[key]}: {_STATUS_LABELS.get(st, st)}")
    if blocked_count > 0:
        lines.append("Tindak lanjut: Selesaikan tahap terblokir di Ruang Analis veriFAT Web.")

    return {
        "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
        "metrics": {"done_count": done_count, "blocked_count": blocked_count, "total_steps": len(ordered_keys)},
        "denied": False,
    }


def handle_guarded_mutation_notice(
    *,
    entity_label: str,
    channel: str = "whatsapp",
) -> dict[str, Any]:
    lines = [
        "Konfirmasi Web Diperlukan",
        f"Entitas: {entity_label}",
        "Tindakan permanen (pengesahan/commit data, penerbitan laporan resmi, perubahan hak akses, penghapusan operator/entitas, atau penggantian kunci API) tidak dieksekusi langsung melalui percakapan.",
        "Silakan buka veriFAT Web untuk memeriksa angka dan mengonfirmasi perubahan secara eksplisit.",
    ]
    return {
        "answer_text": sanitize_llm_output("\n".join(lines), channel=channel),
        "metrics": {"requires_web_confirmation": True},
        "denied": True,
    }


def execute_governed_command(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    intent_key: str,
    entity_id: str,
    entity_label: str,
    period_id: str,
    channel: str = "whatsapp",
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Dispatcher tunggal perintah kendali operasional terpandu bagi agent-orchestra."""
    if intent_key == "source_status":
        return handle_source_status(
            conn,
            root,
            db_path,
            operator=operator,
            entity_id=entity_id,
            entity_label=entity_label,
            channel=channel,
        )
    if intent_key == "trigger_sync":
        return handle_trigger_sync(
            conn,
            root,
            db_path,
            operator=operator,
            entity_id=entity_id,
            entity_label=entity_label,
            period_id=period_id,
            channel=channel,
            http_client=http_client,
        )
    if intent_key == "close_status":
        return handle_close_status(
            conn,
            root,
            db_path,
            operator=operator,
            entity_id=entity_id,
            entity_label=entity_label,
            period_id=period_id,
            channel=channel,
        )
    return handle_guarded_mutation_notice(entity_label=entity_label, channel=channel)
