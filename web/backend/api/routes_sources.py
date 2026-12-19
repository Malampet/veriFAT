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
    LiveSourceSyncRequest,
    OAuthCompleteRequest,
    OAuthStartRequest,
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
from web.backend.services.erp_oauth import (
    complete_oauth_flow,
    disconnect_oauth,
    get_oauth_status_map,
    start_oauth_flow,
)
from web.backend.services.live_connectors import run_live_source_sync

router = APIRouter(prefix="/api/v1/sources/{company_id}/{entity_id}", tags=["Sources"])


@router.get("")
def read_sources(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        data = get_source_status(conn, ctx.root, ctx.db_path, scope.company, scope.entity)
        data["oauth_connections"] = get_oauth_status_map(conn, company_id=scope.company, entity_id=scope.entity)
        return data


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
    from engine import load_entity_profiles

    all_eids = set(load_entity_profiles(ctx.root, scope.company))
    allowed_edit = {
        eid for eid in all_eids if scope.operator.has_permission(scope.company, eid, "edit")
    } | {scope.entity}
    with ctx.pool.transaction() as conn:
        return create_upload_preview(
            conn,
            ctx.root,
            scope.company,
            scope.entity,
            body.model_dump(),
            scope.operator.username,
            allowed_entity_ids=allowed_edit,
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
    from engine import load_entity_profiles

    all_eids = set(load_entity_profiles(ctx.root, scope.company))
    allowed_approve = {
        eid for eid in all_eids if scope.operator.has_permission(scope.company, eid, "approve")
    } | {scope.entity}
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
                allowed_entity_ids=allowed_approve,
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


@router.post("/live-sync")
def sync_live_source(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: LiveSourceSyncRequest | None = None,
) -> dict[str, Any]:
    scope.permit("edit")
    req = body or LiveSourceSyncRequest()
    with ctx.pool.transaction() as conn:
        return run_live_source_sync(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=scope.company,
            entity_id=scope.entity,
            actor=scope.operator.username,
            source_type=req.source_type,
            test_only=req.test_only,
        )


@router.post("/oauth/{provider}/start")
def start_erp_oauth(
    provider: str,
    body: OAuthStartRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return start_oauth_flow(
            conn,
            company_id=scope.company,
            entity_id=scope.entity,
            provider=provider,
            mode=body.mode,
            user_id=scope.operator.user_id,
            redirect_uri=body.redirect_uri,
        )


@router.post("/oauth/{provider}/complete")
def complete_erp_oauth(
    provider: str,
    body: OAuthCompleteRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return complete_oauth_flow(
            conn,
            provider=provider,
            state_token=body.state,
            code=body.code,
            actor=scope.operator.username,
            redirect_uri=body.redirect_uri,
        )


@router.delete("/oauth/{provider}")
def disconnect_erp_oauth(
    provider: str,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return disconnect_oauth(
            conn,
            company_id=scope.company,
            entity_id=scope.entity,
            provider=provider,
        )
