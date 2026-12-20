"""Rute Lonceng Notifikasi Web dan Panel Pengaturan 5 Aturan Pengingat AP/AR/Kas."""

from __future__ import annotations

from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    get_context,
    require_entity_scope,
)
from web.backend.api.schemas import (
    AlertEvaluateRequest,
    AlertRulesCloneRequest,
    AlertRulesUpdateRequest,
    NotificationActionRequest,
)
from web.backend.services.alerts_engine import evaluate_and_dispatch_alerts
from web.backend.services.bot_ai.core_analyzer import (
    clone_alert_rules,
    get_alert_rules,
    has_custom_alert_rules,
    list_web_notifications,
    reset_alert_rules,
    save_alert_rules,
    update_web_notification,
)
from web.backend.services.bot_ai.orchestra import get_user_whatsapp_binding

router = APIRouter(prefix="/api/v1", tags=["Notifications"])


def _can_manage_alerts(scope: MonitoringScope) -> bool:
    return scope.operator.has_permission(scope.company, scope.entity, "approve") or scope.operator.has_permission(
        scope.company, scope.entity, "publish"
    )


@router.get("/notifications/{company_id}/{entity_id}")
def get_notifications(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    status: Annotated[Literal["all", "unread", "read", "snoozed", "resolved"], Query()] = "all",
    category: Annotated[
        Literal[
            "all",
            "ap_due",
            "ar_due",
            "cash_floor",
            "cost_spike",
            "consolidation",
            "daily_digest",
            "weekly_digest",
            "monthly_digest",
            "sync_warning",
        ],
        Query(),
    ] = "all",
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        return list_web_notifications(conn, scope.company, scope.entity, status=status, category=category)


@router.patch("/notifications/{company_id}/{entity_id}/{notification_id}")
def patch_notification(
    notification_id: str,
    body: NotificationActionRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        try:
            return update_web_notification(
                conn,
                scope.company,
                scope.entity,
                notification_id,
                action=body.action,
                snooze_hours=body.snooze_hours,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None


@router.get("/alerts/rules/{company_id}/{entity_id}")
def read_alert_rules(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        rules = get_alert_rules(conn, scope.company, scope.entity)
        customized = has_custom_alert_rules(conn, scope.company, scope.entity)
        wa_binding = get_user_whatsapp_binding(conn, ctx.root, scope.operator)
    return {
        "company_id": scope.company,
        "entity_id": scope.entity,
        "is_customized": customized,
        "can_edit": _can_manage_alerts(scope),
        "rules": rules,
        "wa_binding": wa_binding,
    }


@router.put("/alerts/rules/{company_id}/{entity_id}")
def put_alert_rules(
    body: AlertRulesUpdateRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    if not _can_manage_alerts(scope):
        raise HTTPException(403, "Pengaturan aturan pengingat hanya boleh diubah oleh akun berizin approve atau publish.")
    with ctx.pool.transaction() as conn:
        return save_alert_rules(
            conn,
            scope.company,
            scope.entity,
            [r.model_dump() for r in body.rules],
            actor=scope.operator.username,
            actor_user_id=scope.operator.user_id,
        )


@router.delete("/alerts/rules/{company_id}/{entity_id}")
def delete_alert_rules(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    if not _can_manage_alerts(scope):
        raise HTTPException(403, "Pengaturan aturan pengingat hanya boleh diubah oleh akun berizin approve atau publish.")
    with ctx.pool.transaction() as conn:
        return reset_alert_rules(
            conn,
            scope.company,
            scope.entity,
            actor=scope.operator.username,
            actor_user_id=scope.operator.user_id,
        )


@router.post("/alerts/rules/{company_id}/{entity_id}/clone")
def post_clone_alert_rules(
    body: AlertRulesCloneRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    if not _can_manage_alerts(scope):
        raise HTTPException(403, "Penyalinan aturan pengingat hanya boleh dilakukan oleh akun berizin approve atau publish.")
    for target_entity in body.target_entity_ids:
        if not (
            scope.operator.has_permission(scope.company, target_entity, "approve")
            or scope.operator.has_permission(scope.company, target_entity, "publish")
        ):
            raise HTTPException(
                403,
                f"Akun tidak memiliki izin approve atau publish pada entitas sasaran {target_entity}.",
            )
    with ctx.pool.transaction() as conn:
        try:
            return clone_alert_rules(
                conn,
                scope.company,
                scope.entity,
                body.target_entity_ids,
                actor=scope.operator.username,
                actor_user_id=scope.operator.user_id,
            )
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from None


@router.post("/alerts/evaluate/{company_id}/{entity_id}")
def trigger_alert_evaluation(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    body: AlertEvaluateRequest | None = None,
) -> dict[str, Any]:
    if not (
        scope.operator.has_permission(scope.company, scope.entity, "edit")
        or _can_manage_alerts(scope)
        or scope.operator.has_permission(scope.company, scope.entity, "run")
    ):
        raise HTTPException(403, "Akun tidak memiliki hak menjalankan evaluasi pengingat.")
    dispatch_dt = date.fromisoformat(body.dispatch_date) if (body and body.dispatch_date) else None
    send_wa = bool(body.send_whatsapp) if body else False
    dry_run = bool(body.dry_run) if body else True
    with ctx.pool.transaction() as conn:
        return evaluate_and_dispatch_alerts(
            conn,
            ctx.root,
            ctx.db_path,
            company_id=scope.company,
            entity_id=scope.entity,
            dispatch_date=dispatch_dt,
            send_whatsapp=send_wa,
            dry_run=dry_run,
        )
