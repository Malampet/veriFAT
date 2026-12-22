"""Rute asisten keuangan web dan penelusuran investigasi berbasis graf LangGraph."""

from __future__ import annotations

from threading import Lock
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException

from web.backend.api.deps import (
    AppContext,
    _has_configured_entity_access,
    get_context,
    require_operator,
)
from web.backend.api.schemas import (
    AnalysisInvestigateRequest,
    AssistantChatRequest,
)
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.graphs.investigation_graph import (
    run_investigation_graph,
)
from web.backend.services.bot_ai.graphs.tools import ToolRuntimeContext
from web.backend.services.bot_ai.memory.store import reset_web_conversation_thread
from web.backend.services.bot_ai.orchestra import handle_incoming_message

router = APIRouter(prefix="/api/v1", tags=["Bot"])

_INFLIGHT_LOCK = Lock()
_INFLIGHT_KEYS: set[str] = set()


def acquire_inflight_slot(key: str) -> bool:
    """Mengambil slot konkurensi in-flight untuk satu pengguna atau ruang kerja."""
    with _INFLIGHT_LOCK:
        if key in _INFLIGHT_KEYS:
            return False
        _INFLIGHT_KEYS.add(key)
        return True


def release_inflight_slot(key: str) -> None:
    """Melepas slot konkurensi in-flight secara aman."""
    with _INFLIGHT_LOCK:
        _INFLIGHT_KEYS.discard(key)


def _validate_cycle_period(cycle: str, period_id: str) -> None:
    month = int(period_id[-2:])
    if (cycle == "quarterly" and month % 3 != 0) or (cycle == "annual" and month != 12):
        raise HTTPException(422, "Pilih periode penutup yang sesuai dengan siklus.")


@router.post("/assistant/chat")
def assistant_chat(
    body: AssistantChatRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    _validate_cycle_period(body.cycle, body.period_id)
    if not _has_configured_entity_access(ctx.root, operator, body.company_id, body.entity_id):
        raise HTTPException(403, "Akun Anda tidak memiliki hak akses baca untuk entitas tersebut.")

    slot_key = f"web_chat:{operator.company_id}:{operator.user_id}"
    if not acquire_inflight_slot(slot_key):
        raise HTTPException(
            429,
            "Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.",
        )

    try:
        with ctx.pool.transaction() as conn:
            if body.reset_thread and not operator.is_demo:
                reset_web_conversation_thread(conn, operator.user_id, operator.company_id)
            res = handle_incoming_message(
                conn,
                ctx.root,
                ctx.db_path,
                operator=operator,
                message=body.message,
                channel="web",
                entity_hint=body.entity_id,
                period_hint=body.period_id,
                cycle_hint=body.cycle,
                stateless=operator.is_demo,
            )
    finally:
        release_inflight_slot(slot_key)

    canonical = res.get("canonical_intent") or {}
    raw_mode = str(res.get("llm_mode") or "deterministic")
    llm_mode = raw_mode if raw_mode in ("deterministic", "gemini", "ollama") else "deterministic"
    raw_graph = str(res.get("graph_used") or "fast_path")
    graph_used = raw_graph if raw_graph in ("fast_path", "investigation_graph") else "fast_path"
    raw_audit = str(res.get("audit_status") or "verified")
    audit_status = (
        raw_audit if raw_audit in ("verified", "blocked_security", "blocked_rbac") else "verified"
    )
    return {
        "reply_text": str(res.get("reply_text") or ""),
        "llm_mode": llm_mode,
        "graph_used": graph_used,
        "tools_called": list(res.get("tools_called") or []),
        "citations": list(res.get("citations") or []),
        "entities_analyzed": list(
            res.get("entities_analyzed") or [str(canonical.get("entity_id") or body.entity_id)]
        ),
        "source_sha256": res.get("source_sha256"),
        "audit_status": audit_status,
        "entity_id": str(canonical.get("entity_id") or body.entity_id),
        "period_id": str(canonical.get("period_id") or body.period_id),
        "blocked": bool(res.get("blocked")),
        "security_category": str(res.get("security_category") or "ok"),
        "memory_turns_count": int(res.get("memory_turns_count") or 0),
    }


@router.post("/assistant/thread/reset")
def reset_assistant_thread(
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    if not operator.is_demo:
        with ctx.pool.transaction() as conn:
            reset_web_conversation_thread(conn, operator.user_id, operator.company_id)
    return {"reset": True, "channel": "web"}


@router.post("/analysis/investigate")
def analysis_investigate(
    body: AnalysisInvestigateRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    _validate_cycle_period(body.cycle, body.period_id)
    if not _has_configured_entity_access(ctx.root, operator, body.company_id, body.entity_id):
        raise HTTPException(403, "Akun Anda tidak memiliki hak akses baca untuk entitas tersebut.")

    slot_key = f"web_inv:{operator.company_id}:{operator.user_id}:{body.entity_id}"
    if not acquire_inflight_slot(slot_key):
        raise HTTPException(
            429,
            "Penelusuran sebelumnya masih diproses. Mohon tunggu hingga selesai.",
        )

    try:
        with ctx.pool.transaction() as conn:
            rt = ToolRuntimeContext(
                conn=conn,
                root=ctx.root,
                db_path=ctx.db_path,
                operator=operator,
                company_id=body.company_id,
                entity_id=body.entity_id,
                cycle=body.cycle,
                period_id=body.period_id,
                stateless=operator.is_demo,
            )
            res = run_investigation_graph(
                rt,
                question=body.question,
                focus_metric=body.focus_metric,
                channel="web",
            )
    finally:
        release_inflight_slot(slot_key)

    if res.get("blocked"):
        status_code = 403 if res.get("audit_status") == "blocked_rbac" else 422
        raise HTTPException(status_code, str(res.get("summary_text") or "Permintaan ditolak."))

    return {
        "summary_text": str(res.get("summary_text") or ""),
        "findings_used": list(res.get("findings_used") or []),
        "tools_called": list(res.get("tools_called") or []),
        "source_sha256": str(res.get("source_sha256") or ""),
        "llm_mode": str(res.get("llm_mode") or "deterministic"),
        "audit_status": "verified",
        "entity_id": str(res.get("entity_id") or body.entity_id),
        "period_id": str(res.get("period_id") or body.period_id),
        "cycle": str(res.get("cycle") or body.cycle),
    }
