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
from web.backend.api.schemas import LoginRequest
from web.backend.services.auth import (
    Operator,
    authenticate_user,
    build_scope_catalog,
    revoke_session,
)

router = APIRouter(prefix="/api/v1", tags=["Auth"])


def _session_payload(ctx: AppContext, operator: Operator) -> dict:
    return {
        "user_id": operator.user_id,
        "username": operator.username,
        "full_name": operator.full_name,
        "company_id": operator.company_id,
        "permissions": operator.all_permissions,
        "scopes": build_scope_catalog(ctx.root, ctx.db_path, operator),
    }


@router.post("/auth/login")
def login(body: LoginRequest, ctx: Annotated[AppContext, Depends(get_context)]) -> dict:
    with ctx.pool.transaction() as conn:
        result = authenticate_user(conn, body.username, body.password)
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
