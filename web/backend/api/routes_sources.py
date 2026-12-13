"""Rute sumber data aktual, unggah neraca saldo CSV/XLSX, pemetaan COA, dan sinkronisasi ERP."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException

from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    get_context,
    remember_idempotency,
    replay_idempotency,
    require_entity_scope,
)
from web.backend.api.schemas import (
    CommitUploadRequest,
    ErpSyncRequest,
    UpdateSourceModeRequest,
    UploadPreviewRequest,
)
from web.backend.services.actuals_ingestion import (
    commit_upload_batch,
    create_upload_preview,
    get_source_status,
    run_erp_sync,
    update_source_mode,
)

router = APIRouter(prefix="/api/v1/sources/{company_id}/{entity_id}", tags=["Sources"])


@router.get("")
def read_sources(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        return get_source_status(conn, ctx.root, ctx.db_path, scope.company, scope.entity)


@router.put("/mode")
def save_source_mode(
    body: UpdateSourceModeRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return update_source_mode(
            conn,
            ctx.root,
            ctx.db_path,
            scope.company,
            scope.entity,
            body.model_dump(),
            scope.operator.username,
        )


@router.post("/upload-preview")
def upload_actuals_preview(
    body: UploadPreviewRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return create_upload_preview(
            conn,
            ctx.root,
            scope.company,
            scope.entity,
            body.model_dump(),
            scope.operator.username,
        )


@router.post("/upload-commit/{batch_id}")
def commit_actuals_upload(
    batch_id: str,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: CommitUploadRequest | None = None,
    idempotency_key: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    scope.permit("approve")
    req = body or CommitUploadRequest()
    payload = {"batch_id": batch_id, **req.model_dump()}
    idem_scope = f"sources:{scope.company}:{scope.entity}:{batch_id}"
    with ctx.pool.transaction() as conn:
        cached = replay_idempotency(conn, idem_scope, "commit_upload", idempotency_key, payload)
        if cached is not None:
            return cached
        try:
            result = commit_upload_batch(
                conn,
                ctx.root,
                ctx.db_path,
                scope.company,
                scope.entity,
                batch_id,
                allow_partial=req.allow_partial,
                actor=scope.operator.username,
            )
        except LookupError as exc:
            raise HTTPException(404, str(exc)) from None
        return remember_idempotency(conn, idem_scope, "commit_upload", idempotency_key, payload, result)


@router.post("/erp-sync")
def sync_erp_source(
    body: ErpSyncRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return run_erp_sync(
            conn,
            ctx.root,
            scope.company,
            scope.entity,
            body.model_dump(),
            scope.operator.username,
        )
