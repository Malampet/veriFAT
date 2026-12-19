"""Rute Ruang 1: pemantauan kas harian, batas aman kas 14 hari, runway, dan tagihan belum dibayar."""

from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query

from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    get_context,
    require_monitoring_scope,
)
from web.backend.api.schemas import (
    ArInvoiceUpsertRequest,
    BankReconMatchRequest,
    BankStatementImportRequest,
    BotInvoiceDraftRequest,
    InvoiceDraftDecisionRequest,
)
from web.backend.services.ar_and_bank_recon import (
    confirm_bank_match,
    get_ar_aging,
    get_bank_reconciliation,
    import_bank_statements,
    upsert_ar_invoice,
)
from web.backend.services.bot_bridge import (
    ingest_ocr_invoice_draft,
    list_invoice_drafts,
    review_invoice_draft,
    verify_bot_bridge_token,
)
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)

router = APIRouter(prefix="/api/v1/monitoring/{company}/{entity}", tags=["Monitoring"])
bot_bridge_router = APIRouter(prefix="/api/v1/monitoring", tags=["MonitoringBotBridge"])


@router.get("/overview")
def monitoring_overview(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    start_date: Annotated[date | None, Query()] = None,
    end_date: Annotated[date | None, Query()] = None,
) -> dict:
    return get_monitoring_overview(
        root=ctx.root,
        db_path=ctx.db_path,
        company_id=scope.company,
        entity_id=scope.entity,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/payables")
def monitoring_payables(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    status: Annotated[str, Query()] = "all",
    search: Annotated[str, Query(max_length=100)] = "",
) -> dict:
    with ctx.pool.transaction() as conn:
        return get_monitoring_payables(
            root=ctx.root,
            db_path=ctx.db_path,
            company_id=scope.company,
            entity_id=scope.entity,
            status_filter=status,
            search_query=search,
            pg_conn=conn,
        )


@bot_bridge_router.post("/invoices/draft")
def ingest_bot_invoice_draft(
    body: BotInvoiceDraftRequest,
    ctx: Annotated[AppContext, Depends(get_context)],
    x_verifat_bot_token: Annotated[str, Header(alias="X-Verifat-Bot-Token")] = "",
) -> dict:
    if not verify_bot_bridge_token(x_verifat_bot_token):
        raise HTTPException(401, "Token jembatan verifat-bot tidak sah atau belum dikonfigurasi.")
    with ctx.pool.transaction() as conn:
        return ingest_ocr_invoice_draft(conn, ctx.root, body.model_dump())


@router.get("/invoice-drafts")
def monitoring_invoice_drafts(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    status: Annotated[str, Query()] = "all",
) -> dict:
    with ctx.pool.transaction() as conn:
        return list_invoice_drafts(
            conn,
            ctx.root,
            company_id=scope.company,
            entity_id=scope.entity,
            status_filter=status,
        )


@router.post("/invoice-drafts/{draft_id}/decision")
def decide_monitoring_invoice_draft(
    draft_id: str,
    body: InvoiceDraftDecisionRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    if not scope.operator.has_permission(scope.company, scope.entity, "approve"):
        raise HTTPException(403, "Anda tidak memiliki izin persetujuan pada cakupan ini.")
    with ctx.pool.transaction() as conn:
        try:
            draft = review_invoice_draft(
                conn,
                ctx.root,
                draft_id=draft_id,
                company_id=scope.company,
                entity_id=scope.entity,
                action=body.action,
                actor=scope.operator.username,
                note=body.note,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
    return {"draft": draft}


@router.get("/ar")
def monitoring_ar_aging(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    search: Annotated[str, Query(max_length=100)] = "",
) -> dict:
    with ctx.pool.transaction() as conn:
        return get_ar_aging(
            conn,
            ctx.root,
            company_id=scope.company,
            entity_id=scope.entity,
            search_query=search,
        )


@router.post("/ar")
def monitoring_upsert_ar(
    body: ArInvoiceUpsertRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return upsert_ar_invoice(
            conn,
            ctx.root,
            company_id=scope.company,
            entity_id=scope.entity,
            payload=body.model_dump(),
        )


@router.post("/bank-statements/import")
def monitoring_import_bank_statements(
    body: BankStatementImportRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return import_bank_statements(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=scope.company,
            entity_id=scope.entity,
            content_text=body.content_text,
            source_format=body.source_format,
        )


@router.get("/bank-recon")
def monitoring_bank_recon(
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return get_bank_reconciliation(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=scope.company,
            entity_id=scope.entity,
        )


@router.post("/bank-recon/match")
def monitoring_confirm_bank_match(
    body: BankReconMatchRequest,
    scope: Annotated[MonitoringScope, Depends(require_monitoring_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    scope.permit("approve")
    with ctx.pool.transaction() as conn:
        try:
            return confirm_bank_match(
                conn,
                company_id=scope.company,
                entity_id=scope.entity,
                line_id=body.statement_line_id,
                target_type=body.target_type,
                target_ref=body.target_ref,
                status=body.status,
                actor=scope.operator.username,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
