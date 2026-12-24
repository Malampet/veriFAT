"""Rute Admin Web untuk manajemen operator/RBAC, entitas bisnis, profil LLM, WhatsApp, penjadwal, dan audit."""

from __future__ import annotations

from typing import Annotated, Any, Literal, get_args

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from web.backend.api.deps import AppContext, get_context, require_admin
from web.backend.api.schemas import (
    AdminCreateLlmProfileRequest,
    AdminCreateUserRequest,
    AdminLlmConfigRequest,
    AdminLlmTestRequest,
    AdminSchedulerRunNowRequest,
    AdminSchedulerSettingsRequest,
    AdminSyncNowRequest,
    AdminUpdateEntityRequest,
    AdminUpdateLlmProfileRequest,
    AdminUpdateUserRequest,
    AdminUpsertEntityRequest,
    AdminWhatsappBindingRequest,
    AdminWhatsappPreferencesRequest,
    AdminWhatsappTestRequest,
    CompanyContextCategory,
    CompanyContextEntryCreateRequest,
    CompanyContextEntryUpdateRequest,
    KnowledgeDocCreateRequest,
    KnowledgeDocType,
)
from web.backend.services.admin import (
    AdminConflictError,
    AdminDemoAccountError,
    create_admin_entity,
    create_admin_user,
    delete_admin_entity,
    delete_admin_user,
    list_admin_entities,
    list_admin_users,
    load_admin_target_operator,
    update_admin_entity,
    update_admin_user,
)
from web.backend.services.admin_audit import list_admin_audit_logs, record_admin_audit
from web.backend.services.auth import Operator
from web.backend.services.automation_scheduler import (
    get_scheduler_overview,
    run_scheduler_job_now,
    save_scheduler_settings,
)
from web.backend.services.bot_ai.knowledge.rag_store import (
    delete_knowledge_doc,
    ingest_knowledge_document,
    list_knowledge_docs,
)
from web.backend.services.bot_ai.llm_provider import (
    LlmProfileConflictError,
    create_llm_profile,
    delete_llm_profile,
    get_llm_config,
    list_llm_profiles,
    reset_llm_profiles_to_deterministic,
    save_llm_config,
    test_llm_connection,
    test_llm_profile,
    update_llm_profile,
)
from web.backend.services.bot_ai.memory.store import (
    create_company_context_entry,
    delete_company_context_entry,
    list_company_context_entries,
    update_company_context_entry,
)
from web.backend.services.bot_ai.observability.tracing import list_llm_traces
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    get_user_whatsapp_binding,
    unbind_user_whatsapp,
    update_user_whatsapp_preferences,
)
from web.backend.services.bot_ai.semantic_layer import load_semantic_metrics
from web.backend.services.duckdb_sync_worker import (
    get_sync_worker_status,
    trigger_manual_sync,
)
from web.backend.services.erp_oauth import decrypt_secret
from web.backend.services.wa_transport import (
    get_wa_transport,
    probe_gowa_status,
    validate_wa_message,
)

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])


def _raise_admin_http(exc: Exception) -> None:
    if isinstance(exc, AdminDemoAccountError):
        raise HTTPException(400, str(exc)) from None
    if isinstance(exc, (AdminConflictError, LlmProfileConflictError)):
        raise HTTPException(409, str(exc)) from None
    if isinstance(exc, KeyError):
        raise HTTPException(404, str(exc).strip("'\"")) from None
    if isinstance(exc, ValueError):
        raise HTTPException(422, str(exc)) from None
    raise exc


@router.get("/users")
def admin_list_users(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    q: Annotated[str | None, Query(max_length=120)] = None,
    status: Annotated[Literal["all", "active", "inactive"], Query()] = "all",
    entity_id: Annotated[str | None, Query(max_length=96)] = None,
) -> dict:
    with ctx.pool.transaction() as conn:
        users = list_admin_users(
            conn,
            operator.company_id,
            root=ctx.root,
            q=q,
            status=status,
            entity_id=entity_id,
        )
    return {"company_id": operator.company_id, "users": users}


@router.post("/users")
def admin_create_user(
    body: AdminCreateUserRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            user = create_admin_user(
                conn,
                company_id=operator.company_id,
                username=body.username,
                full_name=body.full_name,
                password=body.password,
                scopes=[s.model_dump() for s in body.scopes],
                root=ctx.root,
                actor_user_id=operator.user_id,
                actor_username=operator.username,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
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
                actor_username=operator.username,
                full_name=body.full_name,
                password=body.password,
                is_active=body.is_active,
                scopes=[s.model_dump() for s in body.scopes] if body.scopes is not None else None,
                root=ctx.root,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"user": user}


@router.delete("/users/{user_id}")
def admin_delete_user(
    user_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            return delete_admin_user(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                actor_user_id=operator.user_id,
                actor_username=operator.username,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)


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
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
        try:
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
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
        record_admin_audit(
            conn,
            company_id=operator.company_id,
            actor_user_id=operator.user_id,
            actor_username=operator.username,
            resource_type="wa_binding",
            resource_id=user_id,
            action="update",
            summary=f"Menautkan nomor WhatsApp untuk operator {target.username}.",
            metadata={"username": target.username, "masked_number": result.get("masked_number")},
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
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
        try:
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
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
        record_admin_audit(
            conn,
            company_id=operator.company_id,
            actor_user_id=operator.user_id,
            actor_username=operator.username,
            resource_type="wa_binding",
            resource_id=user_id,
            action="update",
            summary=f"Memperbarui preferensi laporan WhatsApp operator {target.username}.",
            metadata={
                "username": target.username,
                "recipient_role_profile": body.recipient_role_profile,
            },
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
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
        before = get_user_whatsapp_binding(conn, ctx.root, target)
        unbind_user_whatsapp(conn, target)
        record_admin_audit(
            conn,
            company_id=operator.company_id,
            actor_user_id=operator.user_id,
            actor_username=operator.username,
            resource_type="wa_binding",
            resource_id=user_id,
            action="delete",
            summary=f"Mencabut tautan WhatsApp operator {target.username}.",
            metadata={"username": target.username, "was_bound": bool(before["bound"])},
        )
    return {"user_id": user_id, "unbound": bool(before["bound"])}


@router.post("/users/{user_id}/whatsapp-test")
def admin_test_user_whatsapp(
    user_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: AdminWhatsappTestRequest | None = None,
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        try:
            target = load_admin_target_operator(
                conn,
                company_id=operator.company_id,
                user_id=user_id,
                reject_demo=True,
                root=ctx.root,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)

        binding = conn.execute(
            """
            SELECT phone_enc, masked_number
            FROM user_wa_bindings
            WHERE user_id = %s AND company_id = %s
            """,
            (user_id, operator.company_id),
        ).fetchone()
        if not binding or not binding.get("phone_enc"):
            raise HTTPException(422, "Nomor WhatsApp operator ini belum ditautkan.")

        masked = str(binding["masked_number"])
        plain_phone = decrypt_secret(str(binding["phone_enc"]))
        if not plain_phone:
            raise HTTPException(422, "Nomor WhatsApp terenkripsi tidak dapat dibaca. Tautkan ulang nomor.")

        note_line = f"\nCatatan: {body.note.strip()}" if (body and body.note) else ""
        message = validate_wa_message(
            f"Uji Koneksi veriFAT Bot\n"
            f"Penerima: {target.full_name}\n"
            f"Perusahaan: {operator.company_id}\n"
            f"Status: Jalur pengiriman WhatsApp aktif dan siap digunakan.{note_line}"
        )
        transport = get_wa_transport()
        try:
            res = transport.send_text(plain_phone, message, dry_run=False)
            ok = bool(res.get("ok", True))
            detail_msg = f"Pesan uji berhasil dikirim ke {masked} melalui {transport.transport_name}."
        except (httpx.HTTPError, ValueError) as exc:
            ok = False
            detail_msg = f"Pengiriman pesan uji ke {masked} belum berhasil ({type(exc).__name__})."

        record_admin_audit(
            conn,
            company_id=operator.company_id,
            actor_user_id=operator.user_id,
            actor_username=operator.username,
            resource_type="wa_binding",
            resource_id=user_id,
            action="test",
            summary=f"Mengirim pesan uji WhatsApp ke operator {target.username}: {'berhasil' if ok else 'gagal'}.",
            metadata={"username": target.username, "masked_number": masked, "ok": ok},
        )
    return {
        "ok": ok,
        "user_id": user_id,
        "masked_number": masked,
        "transport": transport.transport_name,
        "message": detail_msg,
    }


@router.get("/entities")
def admin_list_entities(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    q: Annotated[str | None, Query(max_length=120)] = None,
    level: Annotated[Literal["all", "unit", "branch"], Query()] = "all",
    status: Annotated[Literal["all", "active", "archived"], Query()] = "all",
) -> dict:
    with ctx.pool.transaction() as conn:
        entities = list_admin_entities(
            conn,
            ctx.root,
            operator.company_id,
            db_path=ctx.db_path,
            q=q,
            level=level,
            status=status,
        )
    return {"company_id": operator.company_id, "entities": entities}


@router.post("/entities")
def admin_create_entity(
    body: AdminUpsertEntityRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            entity = create_admin_entity(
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
                actor_user_id=operator.user_id,
                entity_level=body.entity_level,
                parent_entity_id=body.parent_entity_id,
                reporting_scope=body.reporting_scope,
                wa_aliases=body.wa_aliases,
                erp_branch_code=body.erp_branch_code,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"entity": entity}


@router.patch("/entities/{entity_id}")
def admin_update_entity(
    entity_id: str,
    body: AdminUpdateEntityRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    changes = body.model_dump(exclude_unset=True)
    with ctx.pool.transaction() as conn:
        try:
            entity = update_admin_entity(
                conn,
                ctx.root,
                ctx.db_path,
                company_id=operator.company_id,
                entity_id=entity_id,
                changes=changes,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"entity": entity}


@router.delete("/entities/{entity_id}")
def admin_delete_entity(
    entity_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            return delete_admin_entity(
                conn,
                ctx.root,
                ctx.db_path,
                company_id=operator.company_id,
                entity_id=entity_id,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (AdminDemoAccountError, AdminConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)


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


@router.get("/llm-profiles")
def admin_list_llm_profiles(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return list_llm_profiles(conn, operator.company_id)


@router.post("/llm-profiles")
def admin_create_llm_profile(
    body: AdminCreateLlmProfileRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            profile = create_llm_profile(
                conn,
                operator.company_id,
                body.model_dump(),
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (LlmProfileConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"profile": profile}


@router.post("/llm-profiles/reset-deterministic")
def admin_reset_llm_profiles(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return reset_llm_profiles_to_deterministic(
            conn,
            operator.company_id,
            actor=operator.username,
            actor_user_id=operator.user_id,
        )


@router.patch("/llm-profiles/{profile_id}")
def admin_update_llm_profile(
    profile_id: str,
    body: AdminUpdateLlmProfileRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            profile = update_llm_profile(
                conn,
                operator.company_id,
                profile_id,
                body.model_dump(exclude_unset=True),
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (LlmProfileConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"profile": profile}


@router.delete("/llm-profiles/{profile_id}")
def admin_delete_llm_profile(
    profile_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            return delete_llm_profile(
                conn,
                operator.company_id,
                profile_id,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (LlmProfileConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)


@router.post("/llm-profiles/{profile_id}/test")
def admin_test_llm_profile(
    profile_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            return test_llm_profile(
                conn,
                operator.company_id,
                profile_id,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (LlmProfileConflictError, KeyError, ValueError) as exc:
            _raise_admin_http(exc)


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
        record_admin_audit(
            conn,
            company_id=operator.company_id,
            actor_user_id=operator.user_id,
            actor_username=operator.username,
            resource_type="scheduler",
            resource_id="default",
            action="update",
            summary="Memperbarui pengaturan jadwal otomatis WIB dan distribusi WhatsApp.",
            metadata={
                "enabled": body.enabled,
                "send_whatsapp_live": body.send_whatsapp_live,
                "sync_interval_minutes": body.sync_interval_minutes,
            },
        )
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


@router.get("/audit-logs")
def admin_list_audit_logs(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> dict:
    with ctx.pool.transaction() as conn:
        logs = list_admin_audit_logs(conn, operator.company_id, limit=limit)
    return {"company_id": operator.company_id, "logs": logs}


@router.get("/context")
def admin_list_context(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    category: CompanyContextCategory | None = None,
    include_inactive: bool = False,
) -> dict:
    with ctx.pool.transaction() as conn:
        entries = list_company_context_entries(
            conn,
            operator.company_id,
            category=category,
            include_inactive=include_inactive,
        )
    return {"company_id": operator.company_id, "entries": entries}


@router.post("/context")
def admin_create_context(
    body: CompanyContextEntryCreateRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            entry = create_company_context_entry(
                conn,
                operator.company_id,
                category=body.category,
                title=body.title,
                content=body.content,
                sort_order=body.sort_order,
                is_active=body.is_active,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except ValueError as exc:
            _raise_admin_http(exc)
    return {"entry": entry}


@router.put("/context/{entry_id}")
def admin_update_context(
    entry_id: str,
    body: CompanyContextEntryUpdateRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            entry = update_company_context_entry(
                conn,
                operator.company_id,
                entry_id,
                category=body.category,
                title=body.title,
                content=body.content,
                sort_order=body.sort_order,
                is_active=body.is_active,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (KeyError, ValueError) as exc:
            _raise_admin_http(exc)
    return {"entry": entry}


@router.delete("/context/{entry_id}")
def admin_delete_context(
    entry_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            return delete_company_context_entry(
                conn,
                operator.company_id,
                entry_id,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (KeyError, ValueError) as exc:
            _raise_admin_http(exc)


@router.get("/llm-traces")
def admin_list_llm_traces(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> dict:
    with ctx.pool.transaction() as conn:
        return list_llm_traces(conn, operator.company_id, limit=limit)


@router.get("/knowledge-docs")
def admin_list_knowledge_docs(
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
    doc_type: str | None = None,
    entity_id: Annotated[str | None, Query(max_length=96)] = None,
    include_inactive: bool = False,
) -> dict[str, Any]:
    clean_doc_type = (doc_type or "").strip() or None
    if clean_doc_type is not None and clean_doc_type not in get_args(KnowledgeDocType):
        raise HTTPException(422, "Jenis dokumen tidak valid.")
    clean_entity_id = (entity_id or "").strip() or None
    with ctx.pool.transaction() as conn:
        try:
            items = list_knowledge_docs(
                conn,
                operator.company_id,
                doc_type=clean_doc_type,
                entity_id=clean_entity_id,
                include_inactive=include_inactive,
            )
        except ValueError as exc:
            _raise_admin_http(exc)
    return {"items": items}


@router.post("/knowledge-docs")
def admin_create_knowledge_doc(
    body: KnowledgeDocCreateRequest,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        try:
            return ingest_knowledge_document(
                conn,
                operator.company_id,
                title=body.title,
                doc_type=body.doc_type,
                content=body.content,
                entity_id=body.entity_id,
                source_ref=body.source_ref,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except ValueError as exc:
            _raise_admin_http(exc)


@router.delete("/knowledge-docs/{doc_id}")
def admin_delete_knowledge_doc(
    doc_id: str,
    operator: Annotated[Operator, Depends(require_admin)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        try:
            return delete_knowledge_doc(
                conn,
                operator.company_id,
                doc_id,
                actor=operator.username,
                actor_user_id=operator.user_id,
            )
        except (KeyError, ValueError) as exc:
            _raise_admin_http(exc)


@router.get("/semantic-metrics")
def admin_get_semantic_metrics(
    operator: Annotated[Operator, Depends(require_admin)],
) -> dict[str, Any]:
    _ = operator
    return load_semantic_metrics()
