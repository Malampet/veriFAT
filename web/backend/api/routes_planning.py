"""Rute perencanaan anggaran, prakiraan bergulir 12 bulan, dan penetapan versi resmi."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Header, Query

from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    get_context,
    remember_idempotency,
    replay_idempotency,
    require_entity_scope,
)
from web.backend.api.schemas import (
    AutoFillScenarioRequest,
    CommitPlanningRequest,
    SavePlanningScenarioRequest,
)
from web.backend.services.common import PERIOD_RE
from web.backend.services.planning import (
    autofill_planning_scenario,
    commit_planning_version,
    get_planning_workspace,
    save_planning_scenario,
)

router = APIRouter(prefix="/api/v1/planning/{company_id}/{entity_id}", tags=["Planning"])


@router.get("")
def read_planning(
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    fiscal_year: Annotated[int, Query(ge=2020, le=2100)] = 2026,
    cutoff_period: Annotated[str | None, Query()] = None,
    plan_mode: Annotated[Literal["budget", "forecast"], Query()] = "forecast",
    cadence: Annotated[Literal["monthly", "quarterly"], Query()] = "monthly",
) -> dict[str, Any]:
    if cutoff_period is not None and not PERIOD_RE.fullmatch(cutoff_period):
        raise ValueError("Format cutoff_period harus YYYY-MM.")
    with ctx.pool.transaction() as conn:
        return get_planning_workspace(
            conn,
            ctx.root,
            ctx.db_path,
            scope.company,
            scope.entity,
            fiscal_year=fiscal_year,
            cutoff_period=cutoff_period,
            plan_mode=plan_mode,
            cadence=cadence,
        )


@router.put("/scenarios/{scenario_key}")
def upsert_planning_scenario(
    scenario_key: str,
    body: SavePlanningScenarioRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return save_planning_scenario(
            conn,
            ctx.root,
            ctx.db_path,
            scope.company,
            scope.entity,
            scenario_key,
            body.model_dump(),
            scope.operator.username,
        )


@router.post("/scenarios/{scenario_key}/auto-fill")
def autofill_scenario(
    scenario_key: str,
    body: AutoFillScenarioRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    scope.permit("edit")
    with ctx.pool.transaction() as conn:
        return autofill_planning_scenario(
            conn,
            ctx.root,
            ctx.db_path,
            scope.company,
            scope.entity,
            scenario_key,
            body.model_dump(),
            scope.operator.username,
        )


@router.post("/scenarios/{scenario_key}/commit")
def commit_scenario(
    scenario_key: str,
    body: CommitPlanningRequest,
    scope: Annotated[MonitoringScope, Depends(require_entity_scope)],
    ctx: Annotated[AppContext, Depends(get_context)],
    idempotency_key: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    scope.permit("approve")
    payload = body.model_dump()
    idem_scope = f"planning:{scope.company}:{scope.entity}:{scenario_key}"
    with ctx.pool.transaction() as conn:
        cached = replay_idempotency(conn, idem_scope, "commit_plan", idempotency_key, payload)
        if cached is not None:
            return cached
        result = commit_planning_version(
            conn,
            ctx.root,
            ctx.db_path,
            scope.company,
            scope.entity,
            scenario_key,
            payload,
            scope.operator.username,
        )
        return remember_idempotency(conn, idem_scope, "commit_plan", idempotency_key, payload, result)
