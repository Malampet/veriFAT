"""Rute Admin Web untuk manajemen operator/RBAC dan profil entitas bisnis."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from web.backend.api.deps import AppContext, get_context, require_admin
from web.backend.api.schemas import (
    AdminCreateUserRequest,
    AdminLlmConfigRequest,
    AdminLlmTestRequest,
    AdminSchedulerRunNowRequest,
    AdminSchedulerSettingsRequest,
    AdminSyncNowRequest,
    AdminUpdateUserRequest,
    AdminUpsertEntityRequest,
    AdminWhatsappBindingRequest,
    AdminWhatsappPreferencesRequest,
)
from web.backend.services.admin import (
    create_admin_user,
    list_admin_entities,
    list_admin_users,
    load_admin_target_operator,
    update_admin_user,
    upsert_admin_entity,
)
from web.backend.services.auth import Operator
from web.backend.services.automation_scheduler import (
    get_scheduler_overview,
    run_scheduler_job_now,
    save_scheduler_settings,
)
from web.backend.services.bot_ai.llm_provider import (
    get_llm_config,
    save_llm_config,
    test_llm_connection,
)
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    get_user_whatsapp_binding,
    unbind_user_whatsapp,
    update_user_whatsapp_preferences,
)
from web.backend.services.duckdb_sync_worker import (
    get_sync_worker_status,
    trigger_manual_sync,
)
from web.backend.services.wa_transport import probe_gowa_status

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


@router.get("/users")
def admin_list_users(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        users = list_admin_users(conn, operator.company_id, root=ctx.root)
    return {"company_id": operator.company_id, "users": users}


@router.post("/users")
def admin_create_user(
    body: AdminCreateUserRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        user = create_admin_user(
            conn,
            company_id=operator.company_id,
            username=body.username,
            full_name=body.full_name,
            password=body.password,
            scopes=[s.model_dump() for s in body.scopes],
            root=ctx.root,
        )
    return {"user": user}


@router.patch("/users/{user_id}")
def admin_update_user(
    user_id: str,
    body: AdminUpdateUserRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            user = update_admin_user(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                actor_user_id=operator.user_id,
                full_name=body.full_name,
                password=body.password,
                is_active=body.is_active,
                scopes=[s.model_dump() for s in body.scopes] if body.scopes is not None else None,
                root=ctx.root,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
    return {"user": user}


@router.put("/users/{user_id}/whatsapp-binding")
def admin_bind_user_whatsapp(
    user_id: str,
    body: AdminWhatsappBindingRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            target = load_admin_target_operator(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                reject_demo=True,
                root=ctx.root,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
        result = bind_user_whatsapp(
            conn,
            ctx.root,
            target,
            body.whatsapp_e164,
            recipient_role_profile=body.recipient_role_profile,
            digest_daily_cash=body.digest_daily_cash,
            digest_urgent_bills=body.digest_urgent_bills,
            digest_weekly_cash=body.digest_weekly_cash,
            digest_monthly_report=body.digest_monthly_report,
        )
    return {"user_id": user_id, **result}


@router.patch("/users/{user_id}/whatsapp-preferences")
def admin_update_user_whatsapp_preferences(
    user_id: str,
    body: AdminWhatsappPreferencesRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            target = load_admin_target_operator(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                reject_demo=True,
                root=ctx.root,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
        result = update_user_whatsapp_preferences(
            conn,
            ctx.root,
            target,
            recipient_role_profile=body.recipient_role_profile,
            digest_daily_cash=body.digest_daily_cash,
            digest_urgent_bills=body.digest_urgent_bills,
            digest_weekly_cash=body.digest_weekly_cash,
            digest_monthly_report=body.digest_monthly_report,
        )
    return {"user_id": user_id, **result}


@router.delete("/users/{user_id}/whatsapp-binding")
def admin_unbind_user_whatsapp(
    user_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            target = load_admin_target_operator(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                reject_demo=False,
                root=ctx.root,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None
        before = get_user_whatsapp_binding(conn, ctx.root, target)
        unbind_user_whatsapp(conn, target)
    return {"user_id": user_id, "unbound": bool(before["bound"])}


@router.get("/entities")
def admin_list_entities(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        entities = list_admin_entities(conn, ctx.root, operator.company_id)
    return {"company_id": operator.company_id, "entities": entities}


@router.post("/entities")
def admin_upsert_entity(
    body: AdminUpsertEntityRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        entity = upsert_admin_entity(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=operator.company_id,
            entity_id=body.entity_id,
            entity_name=body.entity_name,
            sector=body.sector,
            min_cash_floor_days=body.min_cash_floor_days,
            is_active=body.is_active,
            actor=operator.username,
            entity_level=body.entity_level,
            parent_entity_id=body.parent_entity_id,
            reporting_scope=body.reporting_scope,
            wa_aliases=body.wa_aliases,
            erp_branch_code=body.erp_branch_code,
        )
    return {"entity": entity}


@router.get("/llm-config")
def admin_get_llm_config(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return get_llm_config(conn, operator.company_id)


@router.put("/llm-config")
def admin_put_llm_config(
    body: AdminLlmConfigRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return save_llm_config(conn, operator.company_id, body.model_dump(), actor=operator.username)


@router.post("/llm-config/test")
def admin_test_llm_config(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: AdminLlmTestRequest | None = None,
) -> dict:
    with ctx.pool.transaction() as conn:
        return test_llm_connection(
            conn,
            operator.company_id,
            override=body.model_dump(exclude_none=True) if body else None,
        )


@router.get("/sync-status")
def admin_sync_status(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    return {"company_id": operator.company_id, **get_sync_worker_status(ctx.db_path)}


@router.post("/sync-now")
def admin_sync_now(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: AdminSyncNowRequest | None = None,
) -> dict:
    with ctx.pool.transaction() as conn:
        return trigger_manual_sync(
            ctx.root,
            ctx.db_path,
            company_id=operator.company_id,
            entity_id=body.entity_id if body else None,
            actor=operator.username,
            pg_conn=conn,
        )


@router.get("/scheduler")
def admin_get_scheduler(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return get_scheduler_overview(conn, ctx.db_path, operator.company_id)


@router.put("/scheduler")
def admin_put_scheduler(
    body: AdminSchedulerSettingsRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        save_scheduler_settings(conn, operator.company_id, body.model_dump(), actor=operator.username)
        return get_scheduler_overview(conn, ctx.db_path, operator.company_id)


@router.post("/scheduler/run-now")
def admin_run_scheduler_now(
    body: AdminSchedulerRunNowRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return run_scheduler_job_now(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=operator.company_id,
            job_type=body.job_type,
            entity_id=body.entity_id,
            dry_run=body.dry_run,
            actor=operator.username,
        )


@router.get("/bot-status")
def admin_get_bot_status(
    operator: Annotated[Operator, Depends(require_admin)],
) -> dict:
    return {"company_id": operator.company_id, **probe_gowa_status(timeout_sec=3.0)}
