"""Rute Ruang 2: kertas kerja analis, koreksi saldo atomik, simulasi What-If, dan pemeriksaan 6 rekonsiliasi laporan."""

from __future__ import annotations

import json
import uuid
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException, Query

from engine import format_money
from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    WorkspaceContext,
    compute_workspace,
    get_context,
    load_approved_changes,
    publication_index,
    read_draft,
    remember_idempotency,
    replay_idempotency,
    require_current_revision,
    require_monitoring_scope,
    require_workspace,
    run_fingerprint,
    source_stamp,
    write_draft,
)
from web.backend.api.schemas import (
    AnalyzeFindingsRequest,
    ApproveRequest,
    CloseChecklistStepRequest,
    EntityContextNoteCreateRequest,
    EntityContextNoteUpdateRequest,
    RunRequest,
    SaveDraftRequest,
    SimulationRequest,
    scenario_for_scope,
)
from web.backend.services.bot_ai.core_analyzer import build_context_summary
from web.backend.services.bot_ai.memory.store import (
    create_entity_context_note,
    delete_entity_context_note,
    list_entity_context_notes,
    update_entity_context_note,
)
from web.backend.services.close_checklist import (
    get_close_checklist,
    update_close_checklist_step,
)
from web.backend.services.common import digest, pack, utc_now_iso
from web.backend.services.drilldown import get_account_drilldown
from web.backend.services.duckdb_snapshot import SourceConflict
from web.backend.services.financial_reports import finding_issues, simulate
from web.backend.services.findings_analyzer import analyze_findings

router = APIRouter(prefix="/api/v1/work/{company}/{entity}/{cycle}/{period}", tags=["Workspace"])
entity_context_router = APIRouter(prefix="/api/v1/work/{company}/{entity}", tags=["Workspace"])


def _latest_runs(
    conn: Any,
    ws: WorkspaceContext,
    rev: int,
    draft: dict[str, Any],
    report: dict[str, Any],
    source_hash: str,
    history: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    mark = max((int(r["id"]) for r in history), default=0)
    result: list[dict[str, Any]] = []
    for pdf in (False, True):
        row = conn.execute(
            """
            SELECT payload
            FROM verification_runs
            WHERE scope_key = %s AND revision = %s AND fingerprint = %s
            ORDER BY created_at DESC
            LIMIT 1
            """,
            (ws.key, rev, run_fingerprint(report, draft, rev, pdf)),
        ).fetchone()
        if row:
            record = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
            if record["source_sha256"] == source_hash and int(record["correction_watermark"]) == mark:
                result.append({k: record[k] for k in ("id", "revision", "ready", "issues", "pdf")})
    return result


def _serialize_adjustment(row: dict[str, Any], receipt: Any) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "company_id": row["company_id"],
        "entity_id": row["entity_id"],
        "period_id": row["period_id"],
        "account": row["local_account_code"],
        "party": row["counterparty_entity_id"],
        "source": format_money(row["source_amount"]),
        "effective": format_money(row["effective_amount"]),
        "value": format_money(row["corrected_amount"]),
        "reason": row["reason"],
        "evidence": row["evidence_ref"],
        "proposer": row["proposer"],
        "approver": row["approver"],
        "approved_at": row["approved_at"].isoformat() if hasattr(row["approved_at"], "isoformat") else str(row["approved_at"]),
        "receipt": receipt,
    }


@router.get("")
def read_workspace(
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        rev, draft, _ = read_draft(conn, ws.key)
        history = load_approved_changes(conn, ctx.root, ws)
        report, source_hash, ledger, missing = compute_workspace(
            ctx, ws, history, include_ledger=True, pg_conn_for_deps=conn
        )
        adjustments = []
        for adj in history:
            if adj["period_id"] == ws.period:
                raw_receipt = adj.get("audit_receipt")
                receipt_val = None
                if raw_receipt is not None:
                    receipt_val = raw_receipt if isinstance(raw_receipt, dict) else json.loads(raw_receipt)
                adjustments.append(_serialize_adjustment(adj, receipt_val))

        return {
            "revision": rev,
            "draft": draft,
            "report": report,
            "source_stamp": source_stamp(report, source_hash, history),
            "ledger": ledger,
            "adjustments": adjustments,
            "publications": publication_index(conn, ctx.root, ws, lambda: report),
            "dependencies": missing,
            "latest_runs": _latest_runs(conn, ws, rev, draft, report, source_hash, history),
        }


@router.put("/draft")
def save_draft(
    body: SaveDraftRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, int]:
    ws.permit("edit")
    draft = body.draft.model_dump()
    if draft["simulation"]:
        draft["simulation"] = scenario_for_scope(draft["simulation"], group=ws.is_group).model_dump()
    if draft["corrections"] and (ws.is_group or ws.cycle != "monthly"):
        raise HTTPException(422, "Koreksi aktual harus dicatat pada unit bulanan.")
    with ctx.pool.transaction() as conn:
        rev, old, existing_actor = require_current_revision(conn, ws, body.expected_revision)
        proposer_changed = draft["corrections"] != old.get("corrections", []) or not existing_actor
        actor_name = ws.operator.username if proposer_changed else existing_actor
        proposer_id = ws.operator.user_id if proposer_changed else None
        return write_draft(conn, ws, rev, draft, actor_name, proposer_user_id=proposer_id)


def execute_approve_corrections_in_tx(
    conn: Any,
    ctx: AppContext,
    ws: WorkspaceContext,
    *,
    expected_revision: int,
    source_stamp_value: str = "",
    approver_override: str | None = None,
) -> dict[str, Any]:
    """Mengesahkan paket koreksi draf dalam transaksi PostgreSQL aktif secara atomik."""
    approver_name = approver_override or ws.operator.username
    rev, draft, proposer_name = require_current_revision(conn, ws, expected_revision)
    if ws.is_group or ws.cycle != "monthly" or not draft.get("corrections"):
        raise HTTPException(422, "Tidak ada paket koreksi unit bulanan untuk disahkan.")

    proposed = [
        {**item, "entity_id": ws.entity, "period_id": ws.period}
        for item in draft["corrections"]
    ]
    history = load_approved_changes(conn, ctx.root, ws)
    before_sha = ""
    if source_stamp_value:
        before_report, before_sha, _, _ = compute_workspace(ctx, ws, history)
        if source_stamp(before_report, before_sha, history) != source_stamp_value:
            raise SourceConflict("Data untuk pemeriksaan berubah. Muat ulang kertas kerja.")

    report, proposed_sha, _, _ = compute_workspace(ctx, ws, history, proposed=proposed)
    if source_stamp_value and proposed_sha != before_sha:
        raise SourceConflict("Buku impor berubah saat pengesahan. Ulangi pemeriksaan.")
    if not report["ready"]:
        failed = [r["label"] for r in report["checks"] if not r["passed"]]
        raise HTTPException(422, "Pengesahan tertahan. " + ", ".join(failed or [report["status"]]))

    approved_at = utc_now_iso()
    receipt = {
        "scope": ws.key,
        "revision": rev,
        "source_sha256": proposed_sha,
        "checks": report["checks"],
        "approved_at": approved_at,
        "approved_by": approver_name,
        "package_sha256": digest(proposed),
    }
    for item in proposed:
        if Decimal(item["value"]) == Decimal(item["effective"]):
            raise HTTPException(422, "Nilai koreksi sama dengan saldo pelaporan.")
        inserted = conn.execute(
            """
            INSERT INTO approved_corrections (
                company_id, entity_id, period_id, local_account_code, counterparty_entity_id,
                source_amount, effective_amount, corrected_amount, reason, evidence_ref,
                proposer, approver, approved_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
            """,
            (
                ws.company,
                ws.entity,
                ws.period,
                item["account"],
                item["party"],
                item["source"],
                item["effective"],
                item["value"],
                item["reason"],
                item["evidence"],
                proposer_name or approver_name,
                approver_name,
                approved_at,
            ),
        ).fetchone()
        conn.execute(
            "INSERT INTO correction_audits (correction_id, receipt) VALUES (%s, %s::jsonb)",
            (inserted["id"], pack(receipt)),
        )

    draft["corrections"] = []
    updated = write_draft(conn, ws, rev, draft, approver_name)
    return {"revision": updated["revision"], "approved_count": len(proposed)}


@router.post("/approve")
def approve_corrections(
    body: ApproveRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
    idempotency_key: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    ws.permit("approve")
    payload_dict = body.model_dump()
    with ctx.pool.transaction() as conn:
        cached = replay_idempotency(conn, ws.key, "approve", idempotency_key, payload_dict)
        if cached is not None:
            return cached
        response = execute_approve_corrections_in_tx(
            conn,
            ctx,
            ws,
            expected_revision=body.expected_revision,
            source_stamp_value=body.source_stamp,
        )
        return remember_idempotency(conn, ws.key, "approve", idempotency_key, payload_dict, response)


@router.post("/simulate")
def simulate_workspace(
    body: SimulationRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    assumptions = scenario_for_scope(body.assumptions.model_dump(), group=ws.is_group)
    with ctx.pool.transaction() as conn:
        history = load_approved_changes(conn, ctx.root, ws)
    report, _, _, _ = compute_workspace(ctx, ws, history)
    return simulate(report, assumptions.model_dump())


@router.post("/analyze-findings")
def analyze_workspace_findings(
    body: AnalyzeFindingsRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    ws.permit("edit")
    with ctx.pool.transaction() as conn:
        history = load_approved_changes(conn, ctx.root, ws)
    report, _, _, _ = compute_workspace(ctx, ws, history)
    return analyze_findings(
        report=report,
        cycle=ws.cycle,
        period=ws.period,
        entity_id=ws.entity,
        section=body.section,
    )


@router.post("/runs")
def run_verification(
    body: RunRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
    idempotency_key: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    ws.permit("run")
    payload_dict = body.model_dump()
    with ctx.pool.transaction() as conn:
        cached = replay_idempotency(conn, ws.key, "run", idempotency_key, payload_dict)
        if cached is not None:
            return cached
        rev, draft, _ = require_current_revision(conn, ws, body.expected_revision)
        history = load_approved_changes(conn, ctx.root, ws)
        report, source_hash, _, missing = compute_workspace(
            ctx, ws, history, pdf=body.pdf, pg_conn_for_deps=conn
        )
        if body.source_stamp and source_stamp(report, source_hash, history) != body.source_stamp:
            raise SourceConflict("Sumber laporan telah berubah. Muat ulang sebelum memeriksa.")

        issues = finding_issues(report, draft)
        if draft.get("corrections"):
            issues.append("Sahkan atau keluarkan koreksi dari draf.")
        if not report["ready"]:
            issues.append(
                "Konsolidasi diblokir karena selisih eliminasi antarunit."
                if report["status"] == "blocked_mismatch"
                else "Pemeriksaan silang angka belum cocok."
            )
        if missing:
            issues.append("Periode prasyarat belum terbit.")

        run_id = uuid.uuid4().hex
        mark = max((int(r["id"]) for r in history), default=0)
        result = {
            "id": run_id,
            "revision": rev,
            "ready": not issues,
            "pdf": body.pdf,
            "issues": issues,
            "report": report,
        }
        stored_payload = {
            **result,
            "draft": draft,
            "source_sha256": source_hash,
            "correction_watermark": mark,
        }
        conn.execute(
            """
            INSERT INTO verification_runs (
                id, scope_key, company_id, entity_id, cycle, period_id, revision,
                fingerprint, source_sha256, correction_watermark, pdf_requested,
                ready, issues, payload, actor
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s)
            """,
            (
                run_id,
                ws.key,
                ws.company,
                ws.entity,
                ws.cycle,
                ws.period,
                rev,
                run_fingerprint(report, draft, rev, body.pdf),
                source_hash,
                mark,
                body.pdf,
                not issues,
                pack(issues),
                pack(stored_payload),
                ws.operator.username,
            ),
        )
        return remember_idempotency(conn, ws.key, "run", idempotency_key, payload_dict, result)


@router.get("/drilldown")
def workspace_drilldown(
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
    account_key: Annotated[str, Query(min_length=1, max_length=40)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        return get_account_drilldown(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=ws.company,
            entity_id=ws.entity,
            cycle=ws.cycle,
            period_id=ws.period,
            account_key=account_key,
        )


@router.get("/close-checklist")
def workspace_close_checklist(
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        return get_close_checklist(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=ws.company,
            period_id=ws.period,
        )


@router.put("/close-checklist/{target_entity}/{step_key}")
def workspace_update_close_checklist(
    target_entity: str,
    step_key: str,
    body: CloseChecklistStepRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    ws.permit("approve")
    with ctx.pool.transaction() as conn:
        return update_close_checklist_step(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=ws.company,
            entity_id=target_entity,
            period_id=ws.period,
            step_key=step_key,
            status=body.status,
            actor=ws.operator.username,
            note=body.note,
        )


@router.get("/context-summary")
def workspace_context_summary(
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
    section_key: Annotated[str | None, Query(max_length=40)] = None,
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        history = load_approved_changes(conn, ctx.root, ws)
        return build_context_summary(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=ws.company,
            entity_id=ws.entity,
            cycle=ws.cycle,
            period_id=ws.period,
            section_key=section_key,
            approved_changes=history,
        )


@entity_context_router.get("/context-notes")
def list_work_entity_context_notes(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    period_id: Annotated[str | None, Query(max_length=7)] = None,
    include_inactive: bool = False,
) -> dict[str, Any]:
    scope.permit("read")
    with ctx.pool.transaction() as conn:
        notes = list_entity_context_notes(
            conn,
            scope.company,
            scope.entity,
            period_id=period_id,
            include_inactive=include_inactive,
        )
    return {"company_id": scope.company, "entity_id": scope.entity, "notes": notes}


@entity_context_router.post("/context-notes")
def create_work_entity_context_note(
    body: EntityContextNoteCreateRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        note = create_entity_context_note(
            conn,
            scope.company,
            scope.entity,
            note_type=body.note_type,
            content=body.content,
            period_id=body.period_id,
            is_active=body.is_active,
            actor=scope.operator.username,
        )
    return {"note": note}


@entity_context_router.put("/context-notes/{note_id}")
def update_work_entity_context_note(
    note_id: str,
    body: EntityContextNoteUpdateRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    kwargs: dict[str, Any] = {"actor": scope.operator.username}
    if body.note_type is not None:
        kwargs["note_type"] = body.note_type
    if body.content is not None:
        kwargs["content"] = body.content
    if "period_id" in body.model_fields_set:
        kwargs["period_id"] = body.period_id
    if body.is_active is not None:
        kwargs["is_active"] = body.is_active
    with ctx.pool.transaction() as conn:
        try:
            note = update_entity_context_note(conn, scope.company, scope.entity, note_id, **kwargs)
        except KeyError as exc:
            raise HTTPException(404, str(exc).strip("'\"")) from None
    return {"note": note}


@entity_context_router.delete("/context-notes/{note_id}")
def delete_work_entity_context_note(
    note_id: str,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        try:
            return delete_entity_context_note(conn, scope.company, scope.entity, note_id)
        except KeyError as exc:
            raise HTTPException(404, str(exc).strip("'\"")) from None
