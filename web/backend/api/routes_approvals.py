"""Rute API persetujuan manusia dua kanal (HITL) berbasis tiket APR."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query

from web.backend.api.deps import AppContext, get_context, require_operator
from web.backend.api.schemas import (
    ApprovalDecisionRequest,
    ApprovalStatusFilter,
    ApprovalSubmitRequest,
)
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.graphs.approval_graph import (
    ApprovalConflictError,
    ApprovalNotFoundError,
    ApprovalValidationError,
    decide_approval_ticket,
    list_approval_tickets,
    submit_approval_ticket,
)
from web.backend.services.duckdb_snapshot import SourceConflict

router = APIRouter(prefix="/api/v1/approvals", tags=["Approvals"])


@router.post("/submit")
def submit_approval(
    body: ApprovalSubmitRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    try:
        with ctx.pool.transaction() as conn:
            return submit_approval_ticket(
                conn,
                ctx,
                operator=operator,
                company_id=body.company_id,
                entity_id=body.entity_id,
                cycle=body.cycle,
                period_id=body.period_id,
                action_type=body.action_type,
                expected_revision=body.expected_revision,
                run_id=body.run_id,
                note=body.note,
            )
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except ApprovalNotFoundError as exc:
        raise HTTPException(404, str(exc)) from None
    except (ApprovalConflictError, SourceConflict) as exc:
        raise HTTPException(409, str(exc)) from None
    except ApprovalValidationError as exc:
        raise HTTPException(422, str(exc)) from None


@router.get("/pending")
def get_pending_approvals(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
    entity_id: Annotated[str | None, Query(max_length=96)] = None,
    status: Annotated[ApprovalStatusFilter, Query()] = "pending",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> dict[str, Any]:
    try:
        clean_entity_id = (entity_id or "").strip() or None
        with ctx.pool.transaction() as conn:
            return list_approval_tickets(
                conn,
                operator=operator,
                entity_id=clean_entity_id,
                status=status,
                limit=limit,
                root=ctx.root,
            )
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except ApprovalValidationError as exc:
        raise HTTPException(422, str(exc)) from None


@router.post("/{ticket_code}/decision")
def decide_approval(
    ticket_code: str,
    body: ApprovalDecisionRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    try:
        with ctx.pool.transaction() as conn:
            result = decide_approval_ticket(
                conn,
                ctx,
                operator=operator,
                ticket_code=ticket_code,
                decision=body.decision,
                note=body.note,
                channel="web",
            )
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except ApprovalNotFoundError as exc:
        raise HTTPException(404, str(exc)) from None
    except (ApprovalConflictError, SourceConflict) as exc:
        raise HTTPException(409, str(exc)) from None
    except ApprovalValidationError as exc:
        raise HTTPException(422, str(exc)) from None

    if result.pop("expired_now", False):
        raise HTTPException(409, result["message"])
    return result
