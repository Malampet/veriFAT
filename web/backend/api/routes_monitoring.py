"""Rute Ruang 1: pemantauan kas harian, batas aman kas 14 hari, runway, dan tagihan belum dibayar."""

from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from web.backend.api.deps import (
    AppContext,
    MonitoringScope,
    get_context,
    require_monitoring_scope,
)
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)

router = APIRouter(prefix="/api/v1/monitoring/{company}/{entity}", tags=["Monitoring"])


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
    return get_monitoring_payables(
        root=ctx.root,
        db_path=ctx.db_path,
        company_id=scope.company,
        entity_id=scope.entity,
        status_filter=status,
        search_query=search,
    )
