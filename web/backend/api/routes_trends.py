"""Rute Halaman Tren Perubahan (Opsi 3: Earnings Supplement) dan ekspor Excel."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from web.backend.api.deps import (
    AppContext,
    _has_configured_entity_access,
    get_context,
    require_operator,
)
from web.backend.services.auth import Operator
from web.backend.services.common import IDENTIFIER_RE
from web.backend.services.excel_export import build_trends_supplement_xlsx
from web.backend.services.trends_supplement import (
    build_trends_earnings_supplement,
    load_trends_pg_state,
)

router = APIRouter(prefix="/api/v1/trends", tags=["Trends"])


def _compute_supplement(
    *,
    ctx: AppContext,
    operator: Operator,
    company_id: str,
    entity_id: str,
    cycle: str,
    period_id: str | None,
    range_months: int,
    metric: str,
    bridge_mode: str,
    include_export_extras: bool,
) -> dict[str, Any]:
    if not IDENTIFIER_RE.fullmatch(company_id) or not IDENTIFIER_RE.fullmatch(entity_id):
        raise HTTPException(422, "Identitas perusahaan atau unit tidak sah.")
    if not _has_configured_entity_access(ctx.root, operator, company_id, entity_id):
        raise HTTPException(403, "Cakupan tren berada di luar hak akses akun Anda.")
    clean_period = (period_id or "").strip() or None
    try:
        with ctx.pool.transaction() as conn:
            pg_watermark, pg_changes = load_trends_pg_state(conn, company_id, clean_period)
        return build_trends_earnings_supplement(
            conn=None,
            root=ctx.root,
            db_path=ctx.db_path,
            company_id=company_id,
            entity_id=entity_id,
            cycle=cycle,
            period_id=clean_period,
            range_months=range_months,
            metric=metric,
            bridge_mode=bridge_mode,
            include_export_extras=include_export_extras,
            preloaded_watermark=pg_watermark,
            preloaded_changes=pg_changes,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None


@router.get("/earnings-supplement")
def get_trends_earnings_supplement(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
    company_id: Annotated[str, Query(max_length=96)],
    entity_id: Annotated[str, Query(max_length=96)],
    cycle: Annotated[str, Query(max_length=24)] = "monthly",
    period_id: Annotated[str | None, Query(max_length=16)] = None,
    range_months: Annotated[int, Query()] = 6,
    metric: Annotated[str, Query(max_length=24)] = "revenue",
    bridge_mode: Annotated[str, Query(max_length=24)] = "span",
) -> dict[str, Any]:
    return _compute_supplement(
        ctx=ctx,
        operator=operator,
        company_id=company_id,
        entity_id=entity_id,
        cycle=cycle,
        period_id=period_id,
        range_months=range_months,
        metric=metric,
        bridge_mode=bridge_mode,
        include_export_extras=False,
    )


@router.get("/earnings-supplement.xlsx")
def export_trends_earnings_supplement_xlsx(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
    company_id: Annotated[str, Query(max_length=96)],
    entity_id: Annotated[str, Query(max_length=96)],
    cycle: Annotated[str, Query(max_length=24)] = "monthly",
    period_id: Annotated[str | None, Query(max_length=16)] = None,
    range_months: Annotated[int, Query()] = 6,
    metric: Annotated[str, Query(max_length=24)] = "revenue",
    bridge_mode: Annotated[str, Query(max_length=24)] = "span",
) -> Response:
    supplement = _compute_supplement(
        ctx=ctx,
        operator=operator,
        company_id=company_id,
        entity_id=entity_id,
        cycle=cycle,
        period_id=period_id,
        range_months=range_months,
        metric=metric,
        bridge_mode=bridge_mode,
        include_export_extras=True,
    )
    xlsx_bytes = build_trends_supplement_xlsx(supplement)
    safe_name = (
        f"veriFAT_tren_{supplement['entity_id']}_{supplement['cycle']}_{supplement['period_id']}_{supplement['metric']}.xlsx"
    )
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
    )
