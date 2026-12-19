"""Rute autentikasi dan sesi operator berbasis PostgreSQL."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from web.backend.api.deps import (
    AppContext,
    extract_bearer_token,
    get_context,
    require_operator,
)
from web.backend.api.schemas import (
    DemoLoginRequest,
    LoginRequest,
    OnboardingBootstrapRequest,
    WhatsappBindingRequest,
)
from web.backend.services.auth import (
    Operator,
    authenticate_user,
    build_scope_catalog,
    ensure_demo_session,
    is_demo_mode_enabled,
    revoke_session,
)
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    unbind_user_whatsapp,
)
from web.backend.services.onboarding import (
    OnboardingConflictError,
    bootstrap_company_workspace,
    get_onboarding_status,
)

router = APIRouter(prefix="/api/v1", tags=["Auth"])


def _session_payload(ctx: AppContext, operator: Operator) -> dict:
    return {
        "user_id": operator.user_id,
        "username": operator.username,
        "full_name": operator.full_name,
        "company_id": operator.company_id,
        "is_demo": operator.is_demo,
        "is_admin": operator.is_admin,
        "permissions": operator.all_permissions,
        "scopes": build_scope_catalog(ctx.root, ctx.db_path, operator),
    }


@router.get("/onboarding/status")
def onboarding_status(ctx: Annotated[AppContext, Depends(get_context)]) -> dict:
    with ctx.pool.transaction() as conn:
        return get_onboarding_status(conn, ctx.root)


@router.post("/onboarding/bootstrap")
def onboarding_bootstrap(
    body: OnboardingBootstrapRequest,
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            boot = bootstrap_company_workspace(conn, ctx.root, ctx.db_path, body.model_dump())
        except OnboardingConflictError as exc:
            raise HTTPException(409, str(exc)) from None
    operator: Operator = boot["operator"]
    return {
        "company_id": boot["company_id"],
        "company_name": boot["company_name"],
        "entities": boot["entities"],
        "access_token": boot["access_token"],
        "token_type": boot["token_type"],
        "expires_at": boot["expires_at"],
        "session": _session_payload(ctx, operator),
    }


@router.get("/auth/demo-status")
def demo_status() -> dict:
    enabled = is_demo_mode_enabled()
    return {
        "demo_enabled": enabled,
        "roles": [
            {
                "role": "cfo",
                "label": "Direktur Keuangan (Demo)",
                "description": "Akses baca penuh 3 unit bisnis dan Konsolidasi Grup.",
            },
            {
                "role": "analyst",
                "label": "Analis Unit (Demo)",
                "description": "Akses baca terfokus pada Unit Kuliner.",
            },
        ]
        if enabled
        else [],
    }


@router.post("/auth/demo-login")
def demo_login(body: DemoLoginRequest, ctx: Annotated[AppContext, Depends(get_context)]) -> dict:
    with ctx.pool.transaction() as conn:
        try:
            token, expires_at, operator = ensure_demo_session(conn, ctx.root, body.role)
        except PermissionError as exc:
            raise HTTPException(403, str(exc)) from None
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at.isoformat(),
        "session": _session_payload(ctx, operator),
    }


@router.post("/auth/login")
def login(body: LoginRequest, ctx: Annotated[AppContext, Depends(get_context)]) -> dict:
    with ctx.pool.transaction() as conn:
        result = authenticate_user(conn, body.username, body.password, root=ctx.root)
    if result is None:
        raise HTTPException(401, "Nama pengguna atau kata sandi tidak sah.")
    token, expires_at, operator = result
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at.isoformat(),
        "session": _session_payload(ctx, operator),
    }


@router.post("/auth/logout")
def logout(
    token: Annotated[str, Depends(extract_bearer_token)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        revoked = revoke_session(conn, token)
    if not revoked:
        raise HTTPException(401, "Token sesi tidak sah atau sudah dicabut.")
    return {"revoked": True}


@router.get("/session")
def get_session(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    return _session_payload(ctx, operator)


@router.put("/auth/me/whatsapp-binding")
def put_my_whatsapp_binding(
    body: WhatsappBindingRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return bind_user_whatsapp(conn, ctx.root, operator, body.whatsapp_e164)


@router.delete("/auth/me/whatsapp-binding")
def delete_my_whatsapp_binding(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict:
    with ctx.pool.transaction() as conn:
        return unbind_user_whatsapp(conn, operator)
