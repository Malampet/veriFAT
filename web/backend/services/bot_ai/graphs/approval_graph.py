"""Graf persetujuan HITL LangGraph berbasis interrupt/Command(resume=...) dengan pemisahan pengaju-penyetuju."""

from __future__ import annotations

import json
import logging
import os
import secrets
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any, TypedDict

os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

from web.backend.api.deps import (
    AppContext,
    WorkspaceContext,
    _has_configured_entity_access,
    compute_workspace,
    load_approved_changes,
    read_draft,
    run_fingerprint,
)
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.graphs.checkpointer import get_langgraph_checkpointer
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.services.common import (
    CYCLES,
    IDENTIFIER_RE,
    PERIOD_RE,
    get_parent_entity_id,
    load_entity_profiles,
    pack,
)
from web.backend.services.erp_oauth import decrypt_secret
from web.backend.services.wa_transport import get_wa_transport

LOG = logging.getLogger(__name__)
_TICKET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_VALID_ACTION_TYPES = frozenset({"approve_correction", "publish_report"})
_VALID_STATUS_FILTERS = frozenset({"pending", "approved", "rejected", "stale_cancelled", "expired", "all"})
_VALID_DECISIONS = frozenset({"approve", "reject"})
_FALLBACK_MEMORY_SAVER = InMemorySaver()
_EXPIRED_NOTE = "Kedaluwarsa otomatis setelah 7 hari."
_STALE_NOTE = "Dibatalkan otomatis karena revisi draf atau data sumber telah berubah."


class ApprovalError(Exception):
    """Galat dasar alur persetujuan tiket HITL."""


class ApprovalNotFoundError(ApprovalError):
    """Tiket persetujuan tidak ditemukan."""


class ApprovalConflictError(ApprovalError):
    """Status atau revisi tiket persetujuan berkonflik."""


class ApprovalValidationError(ApprovalError):
    """Masukan atau prasyarat persetujuan tidak sah."""


class ApprovalGraphState(TypedDict):
    ticket_id: str
    ticket_code: str
    thread_id: str
    company_id: str
    entity_id: str
    cycle: str
    period_id: str
    action_type: str
    expected_revision: int
    expected_source_sha256: str
    requested_by: str
    summary_label: str
    status: str
    decided_by: str
    decision_channel: str
    decision_note: str


def _get_approval_checkpointer() -> Any:
    saver = get_langgraph_checkpointer()
    return saver if saver is not None else _FALLBACK_MEMORY_SAVER


def _build_approval_graph() -> Any:
    def prepare_ticket(state: ApprovalGraphState) -> dict[str, Any]:
        return {"status": "pending"}

    def await_decision(state: ApprovalGraphState) -> dict[str, Any]:
        decision_payload = interrupt(
            {
                "ticket_code": state["ticket_code"],
                "company_id": state["company_id"],
                "entity_id": state["entity_id"],
                "action_type": state["action_type"],
                "expected_revision": state["expected_revision"],
                "summary_label": state["summary_label"],
                "requested_by": state["requested_by"],
            }
        )
        payload = decision_payload if isinstance(decision_payload, dict) else {}
        return {
            "status": str(payload.get("status") or "rejected"),
            "decided_by": str(payload.get("decided_by") or ""),
            "decision_channel": str(payload.get("decision_channel") or "system"),
            "decision_note": str(payload.get("decision_note") or ""),
        }

    def finalize_ticket(state: ApprovalGraphState) -> dict[str, Any]:
        status = state["status"]
        if status not in ("approved", "rejected", "stale_cancelled", "expired"):
            status = "rejected"
        return {"status": status}

    workflow = StateGraph(ApprovalGraphState)
    workflow.add_node("prepare_ticket", prepare_ticket)
    workflow.add_node("await_decision", await_decision)
    workflow.add_node("finalize_ticket", finalize_ticket)
    workflow.add_edge(START, "prepare_ticket")
    workflow.add_edge("prepare_ticket", "await_decision")
    workflow.add_edge("await_decision", "finalize_ticket")
    workflow.add_edge("finalize_ticket", END)
    return workflow.compile(checkpointer=_get_approval_checkpointer())


def resume_approval_graph_decision(
    thread_id: str,
    *,
    status: str,
    decided_by: str,
    decision_channel: str,
    decision_note: str = "",
) -> None:
    """Melanjutkan checkpoint LangGraph yang tertahan pada interrupt() bila masih aktif."""
    graph = _build_approval_graph()
    config = {"configurable": {"thread_id": str(thread_id)}}
    snapshot = graph.get_state(config)
    if snapshot is not None and getattr(snapshot, "next", None):
        graph.invoke(
            Command(
                resume={
                    "status": str(status),
                    "decided_by": str(decided_by),
                    "decision_channel": str(decision_channel),
                    "decision_note": str(decision_note or ""),
                }
            ),
            config=config,
        )


def _iso_or_none(value: Any) -> str | None:
    if value is None:
        return None
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def _entity_label(root: Path | None, company_id: str, entity_id: str) -> str:
    if entity_id == company_id:
        return "Konsolidasi Grup"
    if root is not None:
        profiles = load_entity_profiles(root, company_id)
        prof = profiles.get(entity_id)
        if prof and prof.get("entity_name"):
            return str(prof["entity_name"])
    return entity_id


def _build_summary_label(
    root: Path | None,
    *,
    company_id: str,
    entity_id: str,
    cycle: str,
    period_id: str,
    action_type: str,
    payload_data: dict[str, Any],
) -> str:
    ent_label = _entity_label(root, company_id, entity_id)
    if action_type == "approve_correction":
        count = payload_data.get("corrections_count")
        if isinstance(count, int) and count > 0:
            return f"Pengesahan {count} koreksi saldo {ent_label} ({period_id})"
        return f"Pengesahan koreksi saldo {ent_label} ({period_id})"
    cycle_label = CYCLES.get(cycle, cycle).lower()
    return f"Penerbitan laporan {cycle_label} {ent_label} ({period_id})"


def _parse_payload_json(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    return {}


def _required_permission(action_type: str) -> str:
    return "approve" if action_type == "approve_correction" else "publish"


def _serialize_ticket(
    row: Any,
    *,
    operator: Operator,
    root: Path | None = None,
) -> dict[str, Any]:
    payload_data = _parse_payload_json(row["payload_json"])
    status = str(row["status"])
    action_type = str(row["action_type"])
    company_id = str(row["company_id"])
    entity_id = str(row["entity_id"])
    requested_by = str(row["requested_by"])
    required_perm = _required_permission(action_type)

    can_decide = False
    cannot_decide_reason: str | None = None
    if status != "pending":
        cannot_decide_reason = "Tiket sudah tidak menunggu keputusan."
    elif operator.is_demo:
        cannot_decide_reason = "Akun demo hanya memiliki izin baca."
    elif operator.username == requested_by:
        cannot_decide_reason = "Pengaju tidak dapat memutuskan tiketnya sendiri."
    elif not operator.has_permission(company_id, entity_id, required_perm):
        perm_label = "pengesahan" if required_perm == "approve" else "penerbitan"
        cannot_decide_reason = f"Akun tidak memiliki izin {perm_label} pada entitas ini."
    else:
        can_decide = True

    return {
        "ticket_id": str(row["ticket_id"]),
        "ticket_code": str(row["ticket_code"]),
        "thread_id": str(row["thread_id"]),
        "company_id": company_id,
        "entity_id": entity_id,
        "cycle": str(row["cycle"]),
        "period_id": str(row["period_id"]),
        "action_type": action_type,
        "expected_revision": int(row["expected_revision"]),
        "expected_source_sha256": str(row["expected_source_sha256"]),
        "status": status,
        "requested_by": requested_by,
        "decided_by": str(row["decided_by"]) if row["decided_by"] is not None else None,
        "decision_channel": str(row["decision_channel"]) if row["decision_channel"] is not None else None,
        "decision_note": str(row["decision_note"] or ""),
        "expires_at": _iso_or_none(row["expires_at"]) or "",
        "created_at": _iso_or_none(row["created_at"]) or "",
        "decided_at": _iso_or_none(row["decided_at"]),
        "summary_label": _build_summary_label(
            root,
            company_id=company_id,
            entity_id=entity_id,
            cycle=str(row["cycle"]),
            period_id=str(row["period_id"]),
            action_type=action_type,
            payload_data=payload_data,
        ),
        "can_decide": can_decide,
        "cannot_decide_reason": cannot_decide_reason,
    }


def _generate_unique_ticket_code(conn: Any) -> str:
    for _ in range(20):
        suffix = "".join(secrets.choice(_TICKET_ALPHABET) for _ in range(4))
        code = f"APR-{suffix}"
        exists = conn.execute(
            "SELECT 1 FROM approval_workflow_tickets WHERE ticket_code = %s",
            (code,),
        ).fetchone()
        if exists is None:
            return code
    raise ApprovalConflictError("Gagal membuat kode tiket persetujuan unik. Ulangi pengajuan.")


def _load_bound_approver_recipients(
    conn: Any,
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    required_perm: str,
    exclude_username: str,
) -> list[dict[str, str]]:
    is_group = entity_id == company_id
    parent_id: str | None = None
    if not is_group:
        prof = load_entity_profiles(root, company_id).get(entity_id, {})
        parent_id = get_parent_entity_id(prof)
        if not parent_id:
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
            except Exception:  # noqa: BLE001 - fallback when registry row is absent
                parent_id = None

    allowed_ids = [entity_id, "*"]
    if parent_id:
        allowed_ids.append(parent_id)

    rows = conn.execute(
        """
        SELECT DISTINCT b.user_id, u.username, b.phone_enc, b.phone_sha256
        FROM user_wa_bindings b
        JOIN app_users u ON u.id = b.user_id
        JOIN user_scopes s ON s.user_id = b.user_id
        WHERE b.company_id = %s
          AND u.is_active = TRUE
          AND u.username <> %s
          AND s.company_id = %s
          AND %s = ANY(s.permissions)
          AND (
              (%s AND s.is_group_scope = TRUE AND s.entity_id IN (%s, '*'))
              OR (NOT %s AND s.is_group_scope = FALSE AND s.entity_id = ANY(%s))
          )
        ORDER BY b.phone_sha256
        """,
        (company_id, exclude_username, company_id, required_perm, is_group, company_id, is_group, allowed_ids),
    ).fetchall()
    recipients: list[dict[str, str]] = []
    for row in rows:
        plain = decrypt_secret(str(row["phone_enc"]))
        if plain:
            recipients.append(
                {
                    "user_id": str(row["user_id"]),
                    "username": str(row["username"]),
                    "phone_e164": plain,
                }
            )
    return recipients


def _insert_approval_notification(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    category: str,
    severity: str,
    title: str,
    summary: str,
    target_route: str,
    dedup_key: str,
) -> None:
    safe_summary = sanitize_llm_output(summary, channel="web")
    conn.execute(
        """
        INSERT INTO web_notifications (
            id, company_id, entity_id, category, severity, title, summary,
            amount_idr, due_date, target_route, status, dedup_key
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, NULL, NULL, %s, 'unread', %s)
        ON CONFLICT (dedup_key) DO NOTHING
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            category,
            severity,
            title,
            safe_summary,
            target_route,
            dedup_key,
        ),
    )


def _send_wa_approval_requests(
    conn: Any,
    root: Path,
    *,
    ticket: dict[str, Any],
    requested_by: str,
    note: str,
    wa_transport: Any | None = None,
    dry_run: bool | None = None,
) -> int:
    # Pengajuan persetujuan dikecualikan dari VERIFAT_BOARD_DELIVERY_ENABLED agar peninjau tetap menerima tiket.
    required_perm = _required_permission(ticket["action_type"])
    recipients = _load_bound_approver_recipients(
        conn,
        root,
        company_id=ticket["company_id"],
        entity_id=ticket["entity_id"],
        required_perm=required_perm,
        exclude_username=requested_by,
    )
    if not recipients:
        return 0

    ent_label = _entity_label(root, ticket["company_id"], ticket["entity_id"])
    cycle_label = CYCLES.get(ticket["cycle"], ticket["cycle"])
    action_label = "Pengesahan koreksi saldo" if ticket["action_type"] == "approve_correction" else "Penerbitan laporan resmi"
    lines = [
        f"Permintaan Persetujuan {ticket['ticket_code']}",
        f"Entitas: {ent_label}",
        f"Periode: {ticket['period_id']} ({cycle_label})",
        f"Tindakan: {action_label}",
        f"Pengaju: {requested_by}",
        f"Revisi draf: {ticket['expected_revision']}",
    ]
    clean_note = note.strip()
    if clean_note:
        lines.append(f"Catatan: {clean_note}")
    lines.append(f"Balas SETUJU {ticket['ticket_code']} atau TOLAK {ticket['ticket_code']} diikuti catatan bila perlu.")
    message = sanitize_llm_output("\n".join(lines), channel="whatsapp")

    if wa_transport is not None:
        transport = wa_transport
        eff_dry_run = bool(dry_run) if dry_run is not None else False
    else:
        try:
            transport = get_wa_transport()
        except ValueError as exc:
            LOG.warning("Transport WhatsApp persetujuan tidak siap: %s", type(exc).__name__)
            return 0
        eff_dry_run = bool(dry_run) if dry_run is not None else bool(os.getenv("PYTEST_CURRENT_TEST"))

    sent_count = 0
    for rec in recipients:
        try:
            delivery = transport.send_text(rec["phone_e164"], message, dry_run=eff_dry_run)
            if not isinstance(delivery, dict) or delivery.get("ok", True):
                sent_count += 1
        except Exception as exc:  # noqa: BLE001 - gagal kirim WA tidak boleh membatalkan pencatatan tiket
            LOG.warning("Pengiriman notifikasi persetujuan WA gagal (%s).", type(exc).__name__)
    return sent_count


def submit_approval_ticket(
    conn: Any,
    ctx: AppContext,
    *,
    operator: Operator,
    company_id: str,
    entity_id: str,
    cycle: str,
    period_id: str,
    action_type: str,
    expected_revision: int,
    run_id: str | None = None,
    note: str = "",
    wa_transport: Any | None = None,
    dry_run: bool | None = None,
) -> dict[str, Any]:
    """Memvalidasi prasyarat, menyimpan tiket HITL, menjeda graf pada interrupt(), dan mengirim notifikasi."""
    if operator.is_demo:
        raise PermissionError("Akun demo hanya memiliki izin baca dan tidak dapat mengajukan persetujuan.")
    if action_type not in _VALID_ACTION_TYPES:
        raise ApprovalValidationError("Jenis tindakan persetujuan tidak dikenal.")
    if not IDENTIFIER_RE.fullmatch(company_id) or not IDENTIFIER_RE.fullmatch(entity_id):
        raise ApprovalValidationError("Identitas perusahaan atau unit tidak sah.")
    if cycle not in CYCLES or not PERIOD_RE.fullmatch(period_id):
        raise ApprovalValidationError("Siklus atau periode tidak sah.")
    month = int(period_id[-2:])
    if (cycle == "quarterly" and month % 3) or (cycle == "annual" and month != 12):
        raise ApprovalValidationError("Pilih periode penutup yang sesuai dengan siklus.")
    if expected_revision < 0:
        raise ApprovalValidationError("Revisi draf tidak sah.")

    if not _has_configured_entity_access(ctx.root, operator, company_id, entity_id):
        raise PermissionError("Ruang kerja berada di luar cakupan akses.")
    if not (
        operator.has_permission(company_id, entity_id, "edit")
        or operator.has_permission(company_id, entity_id, "run")
    ):
        raise PermissionError("Pengajuan persetujuan memerlukan izin ubah atau periksa pada entitas ini.")

    ws = WorkspaceContext(operator=operator, company=company_id, entity=entity_id, cycle=cycle, period=period_id)
    rev, draft, _ = read_draft(conn, ws.key, for_update=True)
    if rev != expected_revision:
        raise ApprovalConflictError("Draf telah berubah. Muat ulang sebelum mengajukan persetujuan.")

    history = load_approved_changes(conn, ctx.root, ws)
    clean_note = str(note or "").strip()[:500]
    payload_json: dict[str, Any]
    expected_source_sha256: str

    if action_type == "approve_correction":
        if ws.is_group or ws.cycle != "monthly":
            raise ApprovalValidationError("Koreksi aktual hanya dapat diajukan pada unit bisnis siklus bulanan.")
        corrections = list(draft.get("corrections") or [])
        if not corrections:
            raise ApprovalValidationError("Tidak ada paket koreksi pada draf untuk diajukan.")
        for item in corrections:
            if Decimal(item["value"]) == Decimal(item["effective"]):
                raise ApprovalValidationError("Nilai koreksi sama dengan saldo pelaporan.")
        proposed = [{**item, "entity_id": ws.entity, "period_id": ws.period} for item in corrections]
        report, expected_source_sha256, _, _ = compute_workspace(ctx, ws, history, proposed=proposed)
        if not report["ready"]:
            failed = [r["label"] for r in report["checks"] if not r["passed"]]
            raise ApprovalValidationError("Pengajuan koreksi tertahan. " + ", ".join(failed or [report["status"]]))
        payload_json = {"corrections_count": len(corrections), "note": clean_note}
    else:
        clean_run_id = str(run_id or "").strip()
        if not clean_run_id:
            raise ApprovalValidationError("run_id wajib disertakan untuk pengajuan penerbitan laporan.")
        run_row = conn.execute(
            """
            SELECT id, fingerprint, payload
            FROM verification_runs
            WHERE scope_key = %s AND id = %s AND revision = %s
            """,
            (ws.key, clean_run_id, rev),
        ).fetchone()
        if run_row is None:
            raise ApprovalConflictError("Jalankan pemeriksaan untuk revisi ini sebelum mengajukan penerbitan.")
        run_data = _parse_payload_json(run_row["payload"])
        if not run_data.get("ready"):
            raise ApprovalValidationError("Pemeriksaan laporan masih tertahan dan belum siap diterbitkan.")
        pdf_flag = bool(run_data.get("pdf", False))
        report, expected_source_sha256, _, missing = compute_workspace(
            ctx, ws, history, pdf=pdf_flag, pg_conn_for_deps=conn
        )
        if report["status"] == "blocked_mismatch":
            raise ApprovalValidationError("Penerbitan konsolidasi diblokir karena selisih antarunit.")
        if (report.get("period_progress") or {}).get("publish_blocked"):
            raise ApprovalValidationError(
                "Periode berjalan belum tutup buku dan tidak dapat diajukan sebagai Laporan Resmi Final."
            )
        stamp = run_fingerprint(report, draft, rev, pdf_flag)
        mark = max((int(r["id"]) for r in history), default=0)
        if (
            stamp != run_row["fingerprint"]
            or expected_source_sha256 != run_data.get("source_sha256")
            or mark != int(run_data.get("correction_watermark", -1))
            or missing
        ):
            raise ApprovalConflictError("Angka atau prasyarat berubah. Jalankan pemeriksaan ulang.")
        payload_json = {"run_id": clean_run_id, "pdf": pdf_flag, "note": clean_note}

    ticket_id = uuid.uuid4().hex
    ticket_code = _generate_unique_ticket_code(conn)
    thread_id = f"approval:{company_id}:{ticket_code}"
    row = conn.execute(
        """
        INSERT INTO approval_workflow_tickets (
            ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
            action_type, payload_json, expected_revision, expected_source_sha256,
            status, requested_by, expires_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, 'pending', %s, NOW() + INTERVAL '7 days')
        RETURNING ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
                  action_type, payload_json, expected_revision, expected_source_sha256,
                  status, requested_by, decided_by, decision_channel, decision_note,
                  expires_at, created_at, decided_at
        """,
        (
            ticket_id,
            ticket_code,
            thread_id,
            company_id,
            entity_id,
            cycle,
            period_id,
            action_type,
            pack(payload_json),
            expected_revision,
            expected_source_sha256,
            operator.username,
        ),
    ).fetchone()

    serialized = _serialize_ticket(row, operator=operator, root=ctx.root)
    graph = _build_approval_graph()
    initial_state: ApprovalGraphState = {
        "ticket_id": ticket_id,
        "ticket_code": ticket_code,
        "thread_id": thread_id,
        "company_id": company_id,
        "entity_id": entity_id,
        "cycle": cycle,
        "period_id": period_id,
        "action_type": action_type,
        "expected_revision": expected_revision,
        "expected_source_sha256": expected_source_sha256,
        "requested_by": operator.username,
        "summary_label": serialized["summary_label"],
        "status": "pending",
        "decided_by": "",
        "decision_channel": "",
        "decision_note": "",
    }
    graph.invoke(initial_state, config={"configurable": {"thread_id": thread_id}})

    notif_category = "consolidation" if (action_type == "publish_report" and ws.is_group) else "sync_warning"
    _insert_approval_notification(
        conn,
        company_id=company_id,
        entity_id=entity_id,
        category=notif_category,
        severity="info",
        title=f"Menunggu persetujuan {ticket_code}",
        summary=f"{serialized['summary_label']} diajukan oleh {operator.username} dan menunggu keputusan peninjau.",
        target_route=f"/work/{company_id}/{entity_id}/{cycle}/{period_id}",
        dedup_key=f"approval_pending:{company_id}:{ticket_code}",
    )

    wa_notified_count = _send_wa_approval_requests(
        conn,
        ctx.root,
        ticket=serialized,
        requested_by=operator.username,
        note=clean_note,
        wa_transport=wa_transport,
        dry_run=dry_run,
    )
    return {"ticket": serialized, "wa_notified_count": wa_notified_count}


def list_approval_tickets(
    conn: Any,
    *,
    operator: Operator,
    entity_id: str | None = None,
    status: str = "pending",
    limit: int = 50,
    root: Path | None = None,
) -> dict[str, Any]:
    """Mengembalikan daftar tiket persetujuan yang boleh dibaca operator serta jumlah pending."""
    if status not in _VALID_STATUS_FILTERS:
        raise ApprovalValidationError("Filter status tiket tidak sah.")
    eff_limit = max(1, min(int(limit), 200))
    if entity_id is not None:
        if not IDENTIFIER_RE.fullmatch(entity_id):
            raise ApprovalValidationError("Identitas entitas tidak sah.")
        if not operator.has_permission(operator.company_id, entity_id, "read"):
            raise PermissionError("Akun tidak memiliki hak akses baca pada entitas tersebut.")

    params: list[Any] = [operator.company_id]
    where = "WHERE company_id = %s"
    if entity_id is not None:
        where += " AND entity_id = %s"
        params.append(entity_id)

    rows = conn.execute(
        f"""
        SELECT ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
               action_type, payload_json, expected_revision, expected_source_sha256,
               status, requested_by, decided_by, decision_channel, decision_note,
               expires_at, created_at, decided_at
        FROM approval_workflow_tickets
        {where}
        ORDER BY created_at DESC
        """,
        tuple(params),
    ).fetchall()

    readable = [r for r in rows if operator.has_permission(operator.company_id, str(r["entity_id"]), "read")]
    pending_count = sum(1 for r in readable if str(r["status"]) == "pending")
    filtered = readable if status == "all" else [r for r in readable if str(r["status"]) == status]
    items = [_serialize_ticket(r, operator=operator, root=root) for r in filtered[:eff_limit]]
    return {"items": items, "pending_count": pending_count}


def decide_approval_ticket(
    conn: Any,
    ctx: AppContext,
    *,
    operator: Operator,
    ticket_code: str,
    decision: str,
    note: str = "",
    channel: str = "web",
) -> dict[str, Any]:
    """Memutuskan tiket HITL dengan kunci baris FOR UPDATE, maker-checker, dan cek usang fail-closed."""
    if decision not in _VALID_DECISIONS:
        raise ApprovalValidationError("Keputusan tiket harus bernilai approve atau reject.")
    if channel not in ("web", "whatsapp"):
        raise ApprovalValidationError("Kanal keputusan tidak dikenal.")
    if operator.is_demo:
        raise PermissionError("Akun demo hanya memiliki izin baca dan tidak dapat memutuskan tiket.")

    clean_code = str(ticket_code or "").strip().upper()
    row = conn.execute(
        """
        SELECT ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
               action_type, payload_json, expected_revision, expected_source_sha256,
               status, requested_by, decided_by, decision_channel, decision_note,
               expires_at, created_at, decided_at
        FROM approval_workflow_tickets
        WHERE company_id = %s AND UPPER(ticket_code) = %s
        FOR UPDATE
        """,
        (operator.company_id, clean_code),
    ).fetchone()
    if row is None:
        raise ApprovalNotFoundError(f"Tiket {clean_code} tidak ditemukan.")
    if str(row["status"]) != "pending":
        raise ApprovalConflictError(f"Tiket {row['ticket_code']} sudah berstatus {row['status']}.")

    expires_at = row["expires_at"]
    if isinstance(expires_at, datetime):
        exp_utc = expires_at.astimezone(UTC) if expires_at.tzinfo is not None else expires_at.replace(tzinfo=UTC)
        if datetime.now(UTC) >= exp_utc:
            expired_row = conn.execute(
                """
                UPDATE approval_workflow_tickets
                SET status = 'expired',
                    decision_channel = 'system',
                    decision_note = %s,
                    decided_at = NOW()
                WHERE ticket_id = %s
                RETURNING ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
                          action_type, payload_json, expected_revision, expected_source_sha256,
                          status, requested_by, decided_by, decision_channel, decision_note,
                          expires_at, created_at, decided_at
                """,
                (_EXPIRED_NOTE, row["ticket_id"]),
            ).fetchone()
            _insert_approval_notification(
                conn,
                company_id=str(expired_row["company_id"]),
                entity_id=str(expired_row["entity_id"]),
                category="sync_warning",
                severity="warning",
                title=f"Tiket persetujuan kedaluwarsa: {expired_row['ticket_code']}",
                summary=f"Tiket {expired_row['ticket_code']} kedaluwarsa otomatis setelah 7 hari. Ajukan ulang dari veriFAT Web bila diperlukan.",
                target_route=f"/work/{expired_row['company_id']}/{expired_row['entity_id']}/{expired_row['cycle']}/{expired_row['period_id']}",
                dedup_key=f"approval_expired:{expired_row['company_id']}:{expired_row['ticket_code']}",
            )
            resume_approval_graph_decision(
                str(expired_row["thread_id"]),
                status="expired",
                decided_by="system",
                decision_channel="system",
                decision_note=_EXPIRED_NOTE,
            )
            return {
                "expired_now": True,
                "ticket": _serialize_ticket(expired_row, operator=operator, root=ctx.root),
                "execution_result": None,
                "message": f"Tiket {expired_row['ticket_code']} telah kedaluwarsa setelah 7 hari.",
            }

    company_id = str(row["company_id"])
    entity_id = str(row["entity_id"])
    action_type = str(row["action_type"])
    required_perm = _required_permission(action_type)
    if not operator.has_permission(company_id, entity_id, required_perm):
        perm_label = "pengesahan" if required_perm == "approve" else "penerbitan"
        raise PermissionError(f"Akun tidak memiliki izin {perm_label} pada entitas ini.")
    if operator.username == str(row["requested_by"]):
        raise PermissionError("Pengaju tidak dapat menyetujui atau menolak tiketnya sendiri.")

    clean_note = str(note or "").strip()[:500]
    if decision == "reject":
        rejected_row = conn.execute(
            """
            UPDATE approval_workflow_tickets
            SET status = 'rejected',
                decided_by = %s,
                decision_channel = %s,
                decision_note = %s,
                decided_at = NOW()
            WHERE ticket_id = %s
            RETURNING ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
                      action_type, payload_json, expected_revision, expected_source_sha256,
                      status, requested_by, decided_by, decision_channel, decision_note,
                      expires_at, created_at, decided_at
            """,
            (operator.username, channel, clean_note, row["ticket_id"]),
        ).fetchone()
        resume_approval_graph_decision(
            str(rejected_row["thread_id"]),
            status="rejected",
            decided_by=operator.username,
            decision_channel=channel,
            decision_note=clean_note,
        )
        return {
            "expired_now": False,
            "ticket": _serialize_ticket(rejected_row, operator=operator, root=ctx.root),
            "execution_result": None,
            "message": f"Tiket {rejected_row['ticket_code']} ditolak.",
        }

    ws = WorkspaceContext(
        operator=operator,
        company=company_id,
        entity=entity_id,
        cycle=str(row["cycle"]),
        period=str(row["period_id"]),
    )
    current_rev, _, _ = read_draft(conn, ws.key, for_update=True)
    history = load_approved_changes(conn, ctx.root, ws)
    payload_data = _parse_payload_json(row["payload_json"])
    pdf_flag = bool(payload_data.get("pdf", False)) if action_type == "publish_report" else False
    _, current_sha, _, _ = compute_workspace(ctx, ws, history, pdf=pdf_flag, pg_conn_for_deps=conn)

    if current_rev != int(row["expected_revision"]) or current_sha != str(row["expected_source_sha256"]):
        stale_row = conn.execute(
            """
            UPDATE approval_workflow_tickets
            SET status = 'stale_cancelled',
                decided_by = %s,
                decision_channel = %s,
                decision_note = %s,
                decided_at = NOW()
            WHERE ticket_id = %s
            RETURNING ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
                      action_type, payload_json, expected_revision, expected_source_sha256,
                      status, requested_by, decided_by, decision_channel, decision_note,
                      expires_at, created_at, decided_at
            """,
            (operator.username, channel, _STALE_NOTE, row["ticket_id"]),
        ).fetchone()
        resume_approval_graph_decision(
            str(stale_row["thread_id"]),
            status="stale_cancelled",
            decided_by=operator.username,
            decision_channel=channel,
            decision_note=_STALE_NOTE,
        )
        return {
            "expired_now": False,
            "ticket": _serialize_ticket(stale_row, operator=operator, root=ctx.root),
            "execution_result": None,
            "message": "Tiket dibatalkan otomatis karena revisi atau angka sumber berubah. Ajukan ulang setelah pemeriksaan terbaru.",
        }

    if action_type == "approve_correction":
        from web.backend.api.routes_workspace import execute_approve_corrections_in_tx

        exec_res = execute_approve_corrections_in_tx(
            conn,
            ctx,
            ws,
            expected_revision=int(row["expected_revision"]),
            approver_override=operator.username,
        )
        message = f"Tiket {row['ticket_code']} disetujui. {exec_res['approved_count']} koreksi telah disahkan."
    else:
        from web.backend.api.routes_publications import execute_publish_report_in_tx

        run_id = str(payload_data.get("run_id") or "")
        exec_res = execute_publish_report_in_tx(
            conn,
            ctx,
            ws,
            expected_revision=int(row["expected_revision"]),
            run_id=run_id,
            publisher_override=operator.username,
        )
        message = f"Tiket {row['ticket_code']} disetujui. Laporan versi {exec_res['version']} telah diterbitkan."

    approved_row = conn.execute(
        """
        UPDATE approval_workflow_tickets
        SET status = 'approved',
            decided_by = %s,
            decision_channel = %s,
            decision_note = %s,
            decided_at = NOW()
        WHERE ticket_id = %s
        RETURNING ticket_id, ticket_code, thread_id, company_id, entity_id, cycle, period_id,
                  action_type, payload_json, expected_revision, expected_source_sha256,
                  status, requested_by, decided_by, decision_channel, decision_note,
                  expires_at, created_at, decided_at
        """,
        (operator.username, channel, clean_note, row["ticket_id"]),
    ).fetchone()
    resume_approval_graph_decision(
        str(approved_row["thread_id"]),
        status="approved",
        decided_by=operator.username,
        decision_channel=channel,
        decision_note=clean_note,
    )
    return {
        "expired_now": False,
        "ticket": _serialize_ticket(approved_row, operator=operator, root=ctx.root),
        "execution_result": exec_res,
        "message": message,
    }
