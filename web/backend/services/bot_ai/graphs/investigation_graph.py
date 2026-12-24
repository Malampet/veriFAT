"""Graf investigasi ReAct tool-calling LangGraph dengan batas 5 iterasi dan audit angka Decimal."""

from __future__ import annotations

import json
import logging
import os
import re
import time
import uuid
from decimal import Decimal
from typing import Any, Literal, TypedDict

os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")

from langgraph.graph import END, START, StateGraph
from pydantic import ValidationError

from web.backend.services.bot_ai.context_builder import (
    build_analytical_context_packet,
    format_conversation_summary,
)
from web.backend.services.bot_ai.graphs.checkpointer import get_langgraph_checkpointer
from web.backend.services.bot_ai.graphs.tools import (
    TOOL_ARG_MODELS,
    TOOL_CATALOG,
    ToolRuntimeContext,
    _assert_entity_read_access,
    _load_report_and_sha,
    _to_decimal_or_none,
    compare_entities_metrics,
    compute_financial_metrics,
    get_account_drilldown_lines,
    get_ar_and_bank_recon_status,
    get_cash_and_payables_status,
    get_entity_context_packet,
    get_financial_statement_summary,
    get_multi_period_trend,
    get_variance_findings,
    search_company_knowledge,
)
from web.backend.services.bot_ai.landscape_snapshot import (
    build_company_landscape_snapshot,
)
from web.backend.services.bot_ai.llm_provider import (
    call_llm_with_tools,
    generate_audited_text,
)
from web.backend.services.bot_ai.observability.tracing import record_llm_trace
from web.backend.services.bot_ai.prompts import (
    EXECUTIVE_RESPONSE_STYLE,
    REACT_TOOL_METRIC_HINT,
)
from web.backend.services.bot_ai.security_guard import (
    apply_estimate_footnote,
    audit_numbers_detailed,
    build_audit_failure_code,
    inspect_user_input,
    sanitize_llm_output,
)
from web.backend.services.bot_ai.semantic_layer import render_semantic_glossary_prompt
from web.backend.services.common import digest, load_entity_profiles
from web.backend.services.findings_analyzer import _format_id_claim_value

LOG = logging.getLogger(__name__)

MAX_INVESTIGATION_STEPS = 5

_ACCOUNT_KEY_RE = re.compile(r"\b((?:GRP|CF|BS)-[A-Z0-9-]+)\b", re.IGNORECASE)
_TREND_MONTHS_RE = re.compile(r"\b(\d{1,2})\s*bulan\b", re.IGNORECASE)
_COMPARE_KW_RE = re.compile(
    r"\b(?:banding|bandingkan|perbandingan|komparasi|dibanding|versus|vs|lawan)\b",
    re.IGNORECASE,
)
_TREND_KW_RE = re.compile(
    r"\b(?:tren|trend|deret|historis|perkembangan|pergerakan|bulan\s+terakhir)\b",
    re.IGNORECASE,
)
_KNOWLEDGE_KW_RE = re.compile(
    r"\b(?:sop|kebijakan|policy|aturan|prosedur|panduan|pedoman|target\s+kpi|kpi|notulen|rapat|kontrak|sla|batas\s+persetujuan|ambang)\b",
    re.IGNORECASE,
)
_SECTION_HINTS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Laba_Rugi", ("laba", "rugi", "omzet", "pendapatan", "hpp", "opex", "beban", "biaya", "margin")),
    ("Arus_Kas", ("arus kas", "cash flow", "cashflow", "kas operasi", "kas bersih")),
    ("Proyeksi_Kas", ("proyeksi kas", "forecast kas", "runway")),
    ("Neraca", ("neraca", "aset", "liabilitas", "ekuitas", "utang", "piutang")),
    ("Pajak", ("pajak", "pph", "ppn", "fiskal")),
    ("Ringkasan_Grup", ("konsolidasi", "grup", "group", "gabungan", "eliminasi")),
)
_ACCOUNT_HINTS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("GRP-4100", ("pendapatan", "omzet", "penjualan", "revenue")),
    ("GRP-5100", ("hpp", "harga pokok", "cogs")),
    ("GRP-6100", ("opex", "beban operasional", "biaya operasional", "biaya", "beban")),
    ("GRP-7100", ("pajak", "pph")),
)
_TOOL_LABELS: dict[str, str] = {
    "get_financial_statement_summary": "Ringkasan Laporan Keuangan",
    "get_variance_findings": "Temuan Varians Utama",
    "get_account_drilldown_lines": "Rincian Jurnal Akun",
    "get_cash_and_payables_status": "Posisi Kas dan Utang Pemasok",
    "get_ar_and_bank_recon_status": "Umur Piutang dan Rekonsiliasi Bank",
    "get_entity_context_packet": "Kebijakan dan Catatan Konteks",
    "compute_financial_metrics": "Kalkulasi Metrik Decimal",
    "compare_entities_metrics": "Perbandingan Antarunit",
    "get_multi_period_trend": "Tren Multi-Periode",
    "search_company_knowledge": "Dokumen Pengetahuan Perusahaan",
}


class InvestigationState(TypedDict):
    question: str
    focus_metric: str
    company_id: str
    entity_id: str
    cycle: str
    period_id: str
    channel: str
    stateless: bool
    allowed_entities: list[str]
    recent_turns: list[dict[str, Any]]
    conversation_summary: str
    blocked: bool
    security_category: str
    audit_status: str
    iterations: int
    force_deterministic: bool
    auto_metrics_done: bool
    agent_messages: list[dict[str, Any]]
    pending_tool_calls: list[dict[str, Any]]
    tools_called: list[str]
    citations: list[dict[str, Any]]
    entities_analyzed: list[str]
    findings_used: list[dict[str, Any]]
    tool_summaries: list[str]
    statement_rows: list[dict[str, Any]]
    collected_numbers: list[str]
    approved_context_numbers: list[str]
    approved_context_text: str
    sha_parts: list[list[str]]
    source_sha256: str
    draft_llm_text: str
    draft_llm_meta: dict[str, Any]
    trace_steps: list[dict[str, Any]]
    summary_text: str
    llm_mode: str


def _detect_section(text: str, *, is_group: bool) -> str | None:
    for section_key, keywords in _SECTION_HINTS:
        if section_key == "Ringkasan_Grup" and not is_group:
            continue
        if any(kw in text for kw in keywords):
            return section_key
    return "Ringkasan_Grup" if is_group else None


def _detect_account_key(question: str, focus_metric: str) -> str | None:
    combined = f"{focus_metric} {question}".strip()
    explicit = _ACCOUNT_KEY_RE.search(combined)
    if explicit:
        return explicit.group(1).upper()
    lowered = combined.lower()
    for account_code, keywords in _ACCOUNT_HINTS:
        if any(kw in lowered for kw in keywords):
            return account_code
    if any(kw in lowered for kw in ("akar masalah", "lonjakan", "turun", "naik", "anomali", "telusuri")):
        return "GRP-6100" if any(k in lowered for k in ("biaya", "beban", "lonjakan")) else "GRP-4100"
    return None


def _detect_trend_metric(lowered: str) -> str:
    if any(kw in lowered for kw in ("laba bersih", "net income")):
        return "laba bersih"
    if any(kw in lowered for kw in ("laba kotor", "gross profit")):
        return "laba kotor"
    if any(kw in lowered for kw in ("hpp", "cogs")):
        return "hpp"
    if any(kw in lowered for kw in ("opex", "beban operasional", "biaya operasional")):
        return "opex"
    if any(kw in lowered for kw in ("arus kas", "kas")):
        return "kas"
    return "pendapatan"


def _detect_comparison_entities(
    question: str,
    *,
    current_entity_id: str,
    allowed_entities: list[str],
    recent_turns: list[dict[str, Any]],
    entity_aliases: list[tuple[str, str]] | None = None,
) -> list[str]:
    lowered = question.lower()
    if not _COMPARE_KW_RE.search(lowered):
        return []
    found: list[str] = []
    if current_entity_id:
        found.append(current_entity_id)

    for alias, eid in (entity_aliases or []):
        if eid not in allowed_entities or eid in found:
            continue
        if re.search(rf"(?<![a-z0-9]){re.escape(alias)}(?![a-z0-9])", lowered):
            found.append(eid)
    for eid in allowed_entities:
        if eid in found:
            continue
        if re.search(rf"(?<![a-z0-9]){re.escape(eid.lower())}(?![a-z0-9])", lowered):
            found.append(eid)

    if len(found) < 2 and any(kw in lowered for kw in ("tadi", "sebelumnya", "unit lain")):
        for turn in reversed(recent_turns):
            prev_eid = str(turn.get("entity_id") or "").strip()
            if prev_eid and prev_eid in allowed_entities and prev_eid not in found:
                found.append(prev_eid)
                break
    return found[:4] if len(found) >= 2 else []


def _plan_deterministic_calls(
    question: str,
    focus_metric: str,
    *,
    company_id: str,
    entity_id: str,
    allowed_entities: list[str],
    recent_turns: list[dict[str, Any]],
    entity_aliases: list[tuple[str, str]] | None = None,
) -> list[dict[str, Any]]:
    """Menyusun rencana panggilan alat deterministik paling banyak MAX_INVESTIGATION_STEPS langkah."""
    lowered = f"{question} {focus_metric}".lower()
    is_group = company_id == entity_id
    section_key = _detect_section(lowered, is_group=is_group)
    account_key = _detect_account_key(question, focus_metric)
    compare_ids = _detect_comparison_entities(
        question,
        current_entity_id=entity_id,
        allowed_entities=allowed_entities,
        recent_turns=recent_turns,
        entity_aliases=entity_aliases,
    )

    primary: list[dict[str, Any]] = [
        {
            "id": f"det_{uuid.uuid4().hex[:8]}",
            "name": "get_financial_statement_summary",
            "arguments": {"target_entity_id": entity_id, "section_key": section_key},
        }
    ]
    if compare_ids:
        primary.append(
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "compare_entities_metrics",
                "arguments": {"entity_ids": compare_ids, "section_key": section_key},
            }
        )
    if _TREND_KW_RE.search(lowered) or _TREND_MONTHS_RE.search(lowered):
        m_match = _TREND_MONTHS_RE.search(lowered)
        months = int(m_match.group(1)) if m_match else 6
        months = max(3, min(12, months))
        primary.append(
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "get_multi_period_trend",
                "arguments": {
                    "target_entity_id": entity_id,
                    "metric_key": _detect_trend_metric(lowered),
                    "months": months,
                },
            }
        )
    primary.append(
        {
            "id": f"det_{uuid.uuid4().hex[:8]}",
            "name": "get_variance_findings",
            "arguments": {"target_entity_id": entity_id, "section_key": section_key},
        }
    )
    if account_key and not is_group and not compare_ids:
        primary.append(
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "get_account_drilldown_lines",
                "arguments": {"account_key": account_key, "target_entity_id": entity_id},
            }
        )
    if any(kw in lowered for kw in ("kas", "saldo", "likuid", "runway", "utang", "ap", "tagihan", "pemasok")):
        primary.append(
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "get_cash_and_payables_status",
                "arguments": {"target_entity_id": entity_id},
            }
        )
    if any(kw in lowered for kw in ("piutang", "ar", "klien", "bank", "rekonsiliasi", "rekon")):
        primary.append(
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "get_ar_and_bank_recon_status",
                "arguments": {"target_entity_id": entity_id},
            }
        )
    if _KNOWLEDGE_KW_RE.search(lowered):
        primary.insert(
            1,
            {
                "id": f"det_{uuid.uuid4().hex[:8]}",
                "name": "search_company_knowledge",
                "arguments": {"query": question or focus_metric or "kebijakan keuangan", "top_k": 4},
            },
        )

    reserved_budget = MAX_INVESTIGATION_STEPS - 1
    trimmed = primary[:reserved_budget]
    trimmed.append(
        {
            "id": f"det_{uuid.uuid4().hex[:8]}",
            "name": "get_entity_context_packet",
            "arguments": {"target_entity_id": entity_id},
        }
    )
    return trimmed[:MAX_INVESTIGATION_STEPS]


def _format_num(raw_val: str | None, unit: str = "IDR") -> str:
    if raw_val is None or raw_val == "":
        return "n.a."
    try:
        return _format_id_claim_value(raw_val, unit)
    except Exception:  # noqa: BLE001 - fallback to raw decimal string
        return raw_val


def _safe_text(raw: str, *, channel: str) -> str:
    try:
        return sanitize_llm_output(raw, channel=channel)
    except ValueError:
        return "Catatan disamarkan karena kebijakan perlindungan data."


def _append_unique(items: list[str], value: str) -> None:
    clean = str(value or "").strip()
    if clean and clean not in items:
        items.append(clean)


def _json_safe_summary(payload: dict[str, Any]) -> dict[str, Any]:
    return json.loads(json.dumps(payload, default=lambda v: format(v, "f") if isinstance(v, Decimal) else str(v)))


_SCALED_NUM_RE = re.compile(
    r"(?i)(?<![A-Za-z0-9_])(\d+(?:[.,]\d+)?)\s*(miliar|m|juta|jt|ribu|rb)(?![A-Za-z])"
)
_PLAIN_NUM_RE = re.compile(r"(?<![A-Za-z0-9_-])(\d+(?:[.,]\d+)*)(?![A-Za-z0-9_])")
_SCALE_FACTORS = {
    "miliar": Decimal(1000000000),
    "m": Decimal(1000000000),
    "juta": Decimal(1000000),
    "jt": Decimal(1000000),
    "ribu": Decimal(1000),
    "rb": Decimal(1000),
}


def _extract_web_scenario_numbers(question: str) -> list[str]:
    found: list[str] = []
    for match in _SCALED_NUM_RE.finditer(question or ""):
        base = _to_decimal_or_none(match.group(1))
        factor = _SCALE_FACTORS.get(match.group(2).lower())
        if base is not None and factor is not None:
            _append_unique(found, format(base.normalize(), "f"))
            _append_unique(found, format((base * factor).normalize(), "f"))
    for match in _PLAIN_NUM_RE.finditer(question or ""):
        num = _to_decimal_or_none(match.group(1))
        if num is not None:
            _append_unique(found, format(num.normalize(), "f"))
    return found


def _build_runtime_prompt_context(
    rt: ToolRuntimeContext,
    allowed_entities: list[str],
) -> tuple[str, str]:
    entity_map_line = ""
    try:
        profiles = load_entity_profiles(rt.root, rt.company_id)
        pairs: list[str] = []
        for eid in allowed_entities:
            if eid == rt.company_id:
                pairs.append(f"{eid}=Konsolidasi Grup")
            elif eid in profiles:
                pairs.append(f"{eid}={profiles[eid].get('entity_name') or eid}")
            else:
                pairs.append(f"{eid}={eid}")
        if pairs:
            entity_map_line = "Peta unit bisnis: " + ", ".join(pairs) + "."
    except (OSError, ValueError, KeyError):
        entity_map_line = ""

    readiness_line = ""
    try:
        report, _ = _load_report_and_sha(rt, rt.entity_id)
        status = str(report.get("status") or ("ready" if report.get("ready") else "unknown"))
        populated: list[str] = []
        empty: list[str] = []
        for sec in report.get("sections", []):
            key = str(sec.get("key") or "")
            if not key:
                continue
            has_num = any(_to_decimal_or_none(r.get("value")) is not None for r in sec.get("rows", []))
            if has_num:
                populated.append(key)
            else:
                empty.append(key)
        readiness_line = (
            f"Status kesiapan periode {rt.period_id} ({rt.entity_id}): {status}. "
            f"Seksi berisi data angka: {', '.join(populated) or 'tidak ada'}."
        )
        if empty:
            readiness_line += f" Seksi kosong: {', '.join(empty)}."
    except Exception:  # noqa: BLE001 - fallback konteks prompt aman
        readiness_line = ""
    return entity_map_line, readiness_line


def _react_system_prompt(
    state: InvestigationState,
    *,
    entity_map_line: str = "",
    readiness_line: str = "",
    landscape_line: str = "",
    company_policy_line: str = "",
) -> str:
    parts = [
        "Anda adalah analis keuangan veriFAT.",
        "Jawab dalam bahasa Indonesia sederhana, baik, formal sesuai EYD, tanpa em-dash, en-dash, atau emoji.",
        "Gunakan alat baca-saja yang tersedia untuk menarik angka aktual dari DuckDB sebelum menyimpulkan.",
        "Dilarang mengarang angka apa pun di luar keluaran alat dan kebijakan yang disahkan.",
        EXECUTIVE_RESPONSE_STYLE,
        REACT_TOOL_METRIC_HINT,
        f"Konteks aktif: perusahaan={state['company_id']}, entitas={state['entity_id']}, siklus={state['cycle']}, periode={state['period_id']}.",
        f"Entitas yang diizinkan RBAC: {', '.join(state['allowed_entities']) or state['entity_id']}.",
    ]
    if entity_map_line:
        parts.append(entity_map_line)
    if readiness_line:
        parts.append(readiness_line)
    if landscape_line:
        parts.append(landscape_line)
    if company_policy_line:
        parts.append("Kebijakan dan konteks resmi perusahaan:\n" + company_policy_line)
    has_web_multiturn = state.get("channel") == "web" and bool(state.get("recent_turns"))
    if state["conversation_summary"] and not has_web_multiturn:
        parts.append(
            "Ringkasan percakapan sebelumnya (gunakan untuk rujukan lintas unit/periode):\n"
            + state["conversation_summary"]
        )
    glossary = render_semantic_glossary_prompt(state["question"])
    if glossary:
        parts.append(glossary)
    return "\n".join(parts)


def _route_after_intake(state: InvestigationState) -> Literal["agent_decide", "__end__"]:
    return END if state["blocked"] else "agent_decide"


def _route_after_decide(state: InvestigationState) -> Literal["execute_tool_batch", "synthesize_and_audit"]:
    if state["pending_tool_calls"] and state["iterations"] < MAX_INVESTIGATION_STEPS:
        return "execute_tool_batch"
    return "synthesize_and_audit"


def _build_graph(
    rt: ToolRuntimeContext,
    *,
    http_client: Any = None,
    entity_aliases: list[tuple[str, str]] | None = None,
):
    prompt_ctx_cache: dict[str, str] = {
        "entity_map": "",
        "readiness": "",
        "landscape": "",
        "company_policy": "",
    }

    def intake_guard(state: InvestigationState) -> dict[str, Any]:
        question = state["question"].strip()
        if question:
            verdict = inspect_user_input(question, check_pii=True)
            if not verdict.allowed:
                return {
                    "blocked": True,
                    "security_category": verdict.category,
                    "audit_status": "blocked_security",
                    "summary_text": sanitize_llm_output(verdict.reason, channel=state["channel"]),
                }
            normalized_q = verdict.normalized_text
        else:
            normalized_q = ""

        try:
            _assert_entity_read_access(rt, state["entity_id"])
        except PermissionError as exc:
            return {
                "blocked": True,
                "security_category": "rbac_denied",
                "audit_status": "blocked_rbac",
                "summary_text": sanitize_llm_output(str(exc), channel=state["channel"]),
            }

        entity_map_line, readiness_line = _build_runtime_prompt_context(rt, state["allowed_entities"])
        prompt_ctx_cache["entity_map"] = entity_map_line
        prompt_ctx_cache["readiness"] = readiness_line

        collected_init = list(state["collected_numbers"])
        approved_ctx_init = list(state["approved_context_numbers"])
        sha_parts_init = list(state["sha_parts"])
        citations_init = list(state["citations"])
        source_sha_init = state["source_sha256"]
        if state["channel"] == "web" and normalized_q:
            for num_str in _extract_web_scenario_numbers(normalized_q):
                _append_unique(collected_init, num_str)

        if state["channel"] == "web" and rt.conn is not None:
            sp_ctx = f"vft_ctx_{uuid.uuid4().hex[:10]}"
            try:
                rt.conn.execute(f"SAVEPOINT {sp_ctx}")
                try:
                    packet = build_analytical_context_packet(
                        rt.conn,
                        company_id=rt.company_id,
                        entity_id=state["entity_id"],
                        period_id=state["period_id"],
                        channel="web",
                        max_context_tokens=400,
                    )
                finally:
                    rt.conn.execute(f"ROLLBACK TO SAVEPOINT {sp_ctx}")
                    rt.conn.execute(f"RELEASE SAVEPOINT {sp_ctx}")
                if packet.approved_context.strip():
                    prompt_ctx_cache["company_policy"] = packet.approved_context.strip()
                    for num_str in packet.approved_context_numbers:
                        _append_unique(approved_ctx_init, num_str)
            except Exception:  # noqa: BLE001 - konteks kebijakan bersifat opsional
                prompt_ctx_cache["company_policy"] = ""

        if state["channel"] == "web":
            try:
                snapshot = build_company_landscape_snapshot(
                    rt,
                    allowed_entities=state["allowed_entities"],
                )
            except Exception:  # noqa: BLE001 - snapshot bersifat pengaya konteks aman
                snapshot = None
            if snapshot is not None and snapshot.text:
                prompt_ctx_cache["landscape"] = snapshot.text
                for num_str in snapshot.allowed_numbers:
                    _append_unique(collected_init, num_str)
                sha_parts_init.append(["landscape_snapshot", snapshot.source_sha256])
                citations_init.append(
                    {
                        "tool": "landscape_snapshot",
                        "entity_id": state["entity_id"],
                        "period_id": state["period_id"],
                        "label": "Lanskap Keuangan Perusahaan",
                        "source_sha256": snapshot.source_sha256,
                    }
                )
                source_sha_init = digest(
                    {
                        "company_id": state["company_id"],
                        "entity_id": state["entity_id"],
                        "cycle": state["cycle"],
                        "period_id": state["period_id"],
                        "tools": sorted(tuple(p) for p in sha_parts_init),
                    }
                )

        user_prompt = normalized_q or "Telusuri penyebab varians keuangan utama."
        messages_init: list[dict[str, Any]] = []
        if state["channel"] == "web" and state["recent_turns"]:
            for turn in state["recent_turns"][-3:]:
                ent = str(turn.get("entity_id") or state["entity_id"])
                per = str(turn.get("period_id") or state["period_id"])
                user_q = str(turn.get("user_intent_summary") or "").strip()
                asst_a = str(turn.get("assistant_conclusion_summary") or "").strip()
                if user_q:
                    messages_init.append({"role": "user", "content": f"[{ent} | {per}] {user_q}"})
                elif asst_a:
                    messages_init.append(
                        {"role": "user", "content": f"[{ent} | {per}] Ringkasan giliran sebelumnya."}
                    )
                if asst_a:
                    messages_init.append({"role": "assistant", "content": asst_a})
        messages_init.append({"role": "user", "content": user_prompt})

        return {
            "question": normalized_q,
            "blocked": False,
            "security_category": "ok",
            "agent_messages": messages_init,
            "entities_analyzed": [state["entity_id"]],
            "collected_numbers": collected_init,
            "approved_context_numbers": approved_ctx_init,
            "sha_parts": sha_parts_init,
            "citations": citations_init,
            "source_sha256": source_sha_init,
        }

    def agent_decide(state: InvestigationState) -> dict[str, Any]:
        if state["iterations"] >= MAX_INVESTIGATION_STEPS:
            return {"pending_tool_calls": []}

        if not state["stateless"] and not state["force_deterministic"]:
            res = call_llm_with_tools(
                rt.conn,
                rt.company_id,
                system_prompt=_react_system_prompt(
                    state,
                    entity_map_line=prompt_ctx_cache["entity_map"],
                    readiness_line=prompt_ctx_cache["readiness"],
                    landscape_line=prompt_ctx_cache["landscape"],
                    company_policy_line=prompt_ctx_cache["company_policy"],
                ),
                messages=list(state["agent_messages"]),
                tools=list(TOOL_CATALOG),
                http_client=http_client,
                entity_id=state["entity_id"],
                graph_name="investigation_graph",
                source_sha256=state["source_sha256"],
                channel=state["channel"],
                defer_text_trace=True,
            )
            mode = str(res.get("mode") or "deterministic")
            if mode in ("gemini", "ollama"):
                calls = list(res.get("tool_calls") or [])
                if calls:
                    remaining = MAX_INVESTIGATION_STEPS - state["iterations"]
                    capped = calls[:remaining]
                    new_messages = [
                        *state["agent_messages"],
                        {
                            "role": "assistant",
                            "content": str(res.get("text") or ""),
                            "tool_calls": capped,
                            "raw_parts": res.get("raw_parts"),
                        },
                    ]
                    return {
                        "pending_tool_calls": capped,
                        "agent_messages": new_messages,
                        "llm_mode": mode,
                    }
                text = str(res.get("text") or "").strip()
                text_meta = {
                    "provider": mode,
                    "model_name": str(res.get("model_name") or ""),
                    "latency_ms": int(res.get("latency_ms") or 0),
                    "prompt_tokens_est": int(res.get("prompt_tokens_est") or 0),
                    "completion_tokens_est": int(res.get("completion_tokens_est") or 0),
                    "fallback_used": bool(res.get("fallback_used")),
                }
                has_grounding = bool(state["tools_called"]) or bool(prompt_ctx_cache.get("landscape"))
                if text and (
                    state["tools_called"]
                    or (state["channel"] == "web" and not state["stateless"] and has_grounding)
                ):
                    return {
                        "pending_tool_calls": [],
                        "draft_llm_text": text,
                        "draft_llm_meta": text_meta,
                        "llm_mode": mode,
                    }
                if text and not state["tools_called"]:
                    det_calls = _plan_deterministic_calls(
                        state["question"],
                        state["focus_metric"],
                        company_id=state["company_id"],
                        entity_id=state["entity_id"],
                        allowed_entities=state["allowed_entities"],
                        recent_turns=state["recent_turns"],
                        entity_aliases=entity_aliases,
                    )
                    return {
                        "force_deterministic": True,
                        "draft_llm_text": text,
                        "draft_llm_meta": text_meta,
                        "llm_mode": mode,
                        "pending_tool_calls": det_calls[: MAX_INVESTIGATION_STEPS - state["iterations"]],
                    }
            # Provider deterministik, kuota habis, atau teks tanpa pemanggilan alat -> rencana deterministik.
            if not state["tools_called"]:
                det_calls = _plan_deterministic_calls(
                    state["question"],
                    state["focus_metric"],
                    company_id=state["company_id"],
                    entity_id=state["entity_id"],
                    allowed_entities=state["allowed_entities"],
                    recent_turns=state["recent_turns"],
                    entity_aliases=entity_aliases,
                )
                return {
                    "force_deterministic": True,
                    "pending_tool_calls": det_calls[: MAX_INVESTIGATION_STEPS - state["iterations"]],
                }
            return {"force_deterministic": True, "pending_tool_calls": []}

        if not state["tools_called"]:
            det_calls = _plan_deterministic_calls(
                state["question"],
                state["focus_metric"],
                company_id=state["company_id"],
                entity_id=state["entity_id"],
                allowed_entities=state["allowed_entities"],
                recent_turns=state["recent_turns"],
                entity_aliases=entity_aliases,
            )
            return {
                "force_deterministic": True,
                "pending_tool_calls": det_calls[: MAX_INVESTIGATION_STEPS - state["iterations"]],
            }
        return {"pending_tool_calls": []}

    def execute_tool_batch(state: InvestigationState) -> dict[str, Any]:
        tools_called = list(state["tools_called"])
        citations = list(state["citations"])
        entities_analyzed = list(state["entities_analyzed"])
        findings_used = list(state["findings_used"])
        tool_summaries = list(state["tool_summaries"])
        statement_rows = list(state["statement_rows"])
        collected_numbers = list(state["collected_numbers"])
        approved_context_numbers = list(state["approved_context_numbers"])
        approved_context_text = state["approved_context_text"]
        sha_parts = [list(p) for p in state["sha_parts"]]
        agent_messages = list(state["agent_messages"])
        iterations = int(state["iterations"])
        auto_metrics_done = bool(state["auto_metrics_done"])
        trace_steps = [dict(s) for s in state["trace_steps"]]
        channel = state["channel"]

        for call in state["pending_tool_calls"]:
            if iterations >= MAX_INVESTIGATION_STEPS:
                break
            tool_name = str(call.get("name") or "").strip()
            call_id = str(call.get("id") or f"call_{uuid.uuid4().hex[:8]}")
            raw_args = call.get("arguments") if isinstance(call.get("arguments"), dict) else {}
            model_cls = TOOL_ARG_MODELS.get(tool_name)
            t_step_start = time.perf_counter()
            if model_cls is None:
                iterations += 1
                trace_steps.append(
                    {
                        "step_index": len(trace_steps),
                        "node": "execute_tool_batch",
                        "tool_name": tool_name,
                        "entity_id": state["entity_id"],
                        "latency_ms": int((time.perf_counter() - t_step_start) * 1000),
                        "status": "error",
                        "error_code": "unknown_tool",
                    }
                )
                agent_messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call_id,
                        "name": tool_name,
                        "content": {"error": f"Alat tidak dikenal: {tool_name}"},
                    }
                )
                continue
            try:
                validated = model_cls.model_validate(raw_args)
                kwargs = validated.model_dump()
            except ValidationError as exc:
                iterations += 1
                trace_steps.append(
                    {
                        "step_index": len(trace_steps),
                        "node": "execute_tool_batch",
                        "tool_name": tool_name,
                        "entity_id": state["entity_id"],
                        "latency_ms": int((time.perf_counter() - t_step_start) * 1000),
                        "status": "error",
                        "error_code": "invalid_args",
                    }
                )
                agent_messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call_id,
                        "name": tool_name,
                        "content": {"error": f"Argumen alat tidak sah ({exc.error_count()} kesalahan)."},
                    }
                )
                continue

            iterations += 1
            step_entity = str(kwargs.get("target_entity_id") or state["entity_id"])
            if tool_name == "compare_entities_metrics" and kwargs.get("entity_ids"):
                step_entity = str(kwargs["entity_ids"][0])
            try:
                if tool_name == "get_financial_statement_summary":
                    res = get_financial_statement_summary(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                        section_key=kwargs.get("section_key") or None,
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    for row in res["rows"]:
                        statement_rows.append(
                            {
                                "label": str(row["label"]),
                                "value": format(row["value"], "f"),
                                "delta": format(row["delta"], "f") if row["delta"] is not None else None,
                                "unit": str(row["unit"]),
                            }
                        )
                    for row in res["rows"][:4]:
                        val_txt = _format_num(row["value_idr"], row["unit"])
                        if row["delta_idr"] is not None:
                            delta_txt = _format_num(row["delta_idr"], row["unit"])
                            pct_part = (
                                f" ({_format_num(row['delta_pct'], '%')})"
                                if row.get("delta_pct") not in (None, "")
                                else ""
                            )
                            tool_summaries.append(
                                f"Pos {row['label']} tercatat {val_txt} dengan selisih {delta_txt}{pct_part}."
                            )
                        else:
                            tool_summaries.append(f"Pos {row['label']} tercatat {val_txt}.")
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "entity_id": res["entity_id"],
                                    "period_id": res["period_id"],
                                    "rows": res["rows"][:6],
                                }
                            ),
                        }
                    )
                elif tool_name == "get_variance_findings":
                    res = get_variance_findings(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                        section_key=kwargs.get("section_key") or None,
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    for item in res["findings"][:6]:
                        findings_used.append(
                            {
                                "section_key": item["section_key"],
                                "label": item["label"],
                                "value_idr": item["value_idr"],
                                "delta_idr": item["delta_idr"],
                                "delta_pct": item["delta_pct"],
                                "explanation": _safe_text(item["explanation"], channel=channel),
                            }
                        )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {"entity_id": res["entity_id"], "findings": res["findings"][:4]}
                            ),
                        }
                    )
                elif tool_name == "get_account_drilldown_lines":
                    acc = kwargs["account_key"]
                    res = get_account_drilldown_lines(
                        rt,
                        account_key=acc,
                        target_entity_id=kwargs.get("target_entity_id"),
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": f"{_TOOL_LABELS[tool_name]} ({acc})",
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    top_desc = ""
                    if res["lines"]:
                        top_ln = res["lines"][0]
                        top_desc = (
                            f" Baris terbesar berasal dari {top_ln['description']}"
                            f" senilai {_format_num(top_ln['amount_idr'])}."
                        )
                    tool_summaries.append(
                        f"Rincian akun {acc}: realisasi {_format_num(res['ledger_actual_idr'])}, "
                        f"anggaran {_format_num(res['budget_idr'])}, "
                        f"selisih {_format_num(res['variance_idr'])}.{top_desc}"
                    )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "account_key": acc,
                                    "entity_id": res["entity_id"],
                                    "ledger_actual_idr": res["ledger_actual_idr"],
                                    "budget_idr": res["budget_idr"],
                                    "variance_idr": res["variance_idr"],
                                    "lines": res["lines"][:5],
                                }
                            ),
                        }
                    )
                elif tool_name == "get_cash_and_payables_status":
                    res = get_cash_and_payables_status(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    runway_txt = _format_num(format(res["runway_days"], "f"), "hari")
                    tool_summaries.append(
                        f"Posisi kas likuid {_format_num(res['liquid_cash_idr'])} "
                        f"(ketahanan {runway_txt}) dengan utang pemasok terbuka "
                        f"{_format_num(res['open_ap_idr'])} dan lewat tempo "
                        f"{_format_num(res['overdue_ap_idr'])}."
                    )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "entity_id": res["entity_id"],
                                    "liquid_cash_idr": res["liquid_cash_idr"],
                                    "cash_floor_14d_idr": res["cash_floor_14d_idr"],
                                    "peak_daily_burn_idr": res["peak_daily_burn_idr"],
                                    "runway_days": res["runway_days"],
                                    "runway_buffer_days": res["runway_buffer_days"],
                                    "cash_band": res["cash_band"],
                                    "open_ap_idr": res["open_ap_idr"],
                                    "overdue_ap_idr": res["overdue_ap_idr"],
                                    "due_7d_ap_idr": res["due_7d_ap_idr"],
                                }
                            ),
                        }
                    )
                elif tool_name == "get_ar_and_bank_recon_status":
                    res = get_ar_and_bank_recon_status(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    tool_summaries.append(
                        f"Piutang klien terbuka {_format_num(res['total_open_ar_idr'])} "
                        f"dan lewat tempo {_format_num(res['total_overdue_ar_idr'])}. "
                        f"Saldo buku kas {_format_num(res['book_cash_idr'])} dengan "
                        f"{res['unmatched_count']} baris mutasi bank belum cocok."
                    )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "entity_id": res["entity_id"],
                                    "total_open_ar_idr": res["total_open_ar_idr"],
                                    "total_overdue_ar_idr": res["total_overdue_ar_idr"],
                                    "book_cash_idr": res["book_cash_idr"],
                                    "unmatched_count": res["unmatched_count"],
                                }
                            ),
                        }
                    )
                elif tool_name == "get_entity_context_packet":
                    res = get_entity_context_packet(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                        recent_turns=state["recent_turns"],
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    approved_context_numbers.extend(res["approved_context_numbers"])
                    approved_context_text = str(res["approved_context"] or "")
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": {
                                "entity_id": res["entity_id"],
                                "approved_context": approved_context_text[:800],
                            },
                        }
                    )
                elif tool_name == "compute_financial_metrics":
                    res = compute_financial_metrics(rt, operations=kwargs["operations"])
                    tools_called.append(tool_name)
                    auto_metrics_done = True
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": _TOOL_LABELS[tool_name],
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    for item in res["results"]:
                        if item["value"] != "n.a.":
                            val_txt = _format_num(item["value"], item["unit"])
                            tool_summaries.append(f"Metrik turunan {item['label']} sebesar {val_txt}.")
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary({"results": res["results"]}),
                        }
                    )
                elif tool_name == "compare_entities_metrics":
                    res = compare_entities_metrics(
                        rt,
                        entity_ids=kwargs["entity_ids"],
                        metric_keys=kwargs.get("metric_keys"),
                        section_key=kwargs.get("section_key") or None,
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    for eid in res["entity_ids"]:
                        _append_unique(entities_analyzed, eid)
                        citations.append(
                            {
                                "tool": tool_name,
                                "entity_id": eid,
                                "period_id": state["period_id"],
                                "label": f"{_TOOL_LABELS[tool_name]} ({eid})",
                                "source_sha256": res["source_sha256"],
                            }
                        )
                    for cmp_row in res["comparisons"][:4]:
                        b_txt = _format_num(cmp_row["base_value"], cmp_row["unit"])
                        c_txt = _format_num(cmp_row["compare_value"], cmp_row["unit"])
                        d_txt = _format_num(cmp_row["delta"], cmp_row["unit"]) if cmp_row["delta"] != "n.a." else "n.a."
                        tool_summaries.append(
                            f"Perbandingan {cmp_row['metric_label']}: {cmp_row['base_entity_id']} {b_txt} "
                            f"terhadap {cmp_row['compare_entity_id']} {c_txt} (selisih {d_txt})."
                        )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {"entity_ids": res["entity_ids"], "comparisons": res["comparisons"][:6]}
                            ),
                        }
                    )
                elif tool_name == "get_multi_period_trend":
                    res = get_multi_period_trend(
                        rt,
                        target_entity_id=kwargs.get("target_entity_id"),
                        metric_key=kwargs.get("metric_key"),
                        months=int(kwargs.get("months", 6)),
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    collected_numbers.extend(res["allowed_numbers"])
                    _append_unique(entities_analyzed, res["entity_id"])
                    citations.append(
                        {
                            "tool": tool_name,
                            "entity_id": res["entity_id"],
                            "period_id": state["period_id"],
                            "label": f"{_TOOL_LABELS[tool_name]} ({res['metric_label']})",
                            "source_sha256": res["source_sha256"],
                        }
                    )
                    series_unit = res["series"][0]["unit"] if res["series"] else "IDR"
                    pct_txt = _format_num(res["growth_pct"], "%") if res["growth_pct"] != "n.a." else "n.a."
                    tool_summaries.append(
                        f"Tren {res['metric_label']} ({res['months_found']} bulan): "
                        f"awal {_format_num(res['start_value'], series_unit)}, "
                        f"akhir {_format_num(res['end_value'], series_unit)}, "
                        f"rata-rata {_format_num(res['average_value'], series_unit)}, "
                        f"pertumbuhan {pct_txt}."
                    )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "entity_id": res["entity_id"],
                                    "metric_label": res["metric_label"],
                                    "series": res["series"],
                                    "average_value": res["average_value"],
                                    "growth_pct": res["growth_pct"],
                                }
                            ),
                        }
                    )
                elif tool_name == "search_company_knowledge":
                    res = search_company_knowledge(
                        rt,
                        query=str(kwargs["query"]),
                        top_k=int(kwargs.get("top_k", 4)),
                    )
                    tools_called.append(tool_name)
                    sha_parts.append([tool_name, res["source_sha256"]])
                    hits = list(res.get("results") or [])
                    for hit in hits[:3]:
                        snippet = _safe_text(str(hit.get("content") or "")[:240], channel=channel)
                        ref_ent = str(hit.get("entity_id") or state["company_id"])
                        doc_title = str(hit.get("title") or "Dokumen")
                        tool_summaries.append(f"Rujukan {doc_title}: {snippet}")
                        citations.append(
                            {
                                "tool": tool_name,
                                "entity_id": ref_ent,
                                "period_id": state["period_id"],
                                "label": f"Dokumen {hit.get('doc_type', 'sop')}: {doc_title}",
                                "source_sha256": str(hit.get("content_sha256") or res["source_sha256"]),
                            }
                        )
                    if not hits:
                        citations.append(
                            {
                                "tool": tool_name,
                                "entity_id": state["entity_id"],
                                "period_id": state["period_id"],
                                "label": _TOOL_LABELS[tool_name],
                                "source_sha256": res["source_sha256"],
                            }
                        )
                    agent_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call_id,
                            "name": tool_name,
                            "content": _json_safe_summary(
                                {
                                    "query": res["query"],
                                    "results": [
                                        {
                                            "title": h["title"],
                                            "doc_type": h["doc_type"],
                                            "entity_id": h["entity_id"],
                                            "content": str(h["content"])[:320],
                                            "rrf_score": h["rrf_score"],
                                        }
                                        for h in hits[:4]
                                    ],
                                }
                            ),
                        }
                    )
                trace_steps.append(
                    {
                        "step_index": len(trace_steps),
                        "node": "execute_tool_batch",
                        "tool_name": tool_name,
                        "entity_id": step_entity,
                        "latency_ms": int((time.perf_counter() - t_step_start) * 1000),
                        "status": "ok",
                        "error_code": "",
                    }
                )
            except PermissionError as exc:
                trace_steps.append(
                    {
                        "step_index": len(trace_steps),
                        "node": "execute_tool_batch",
                        "tool_name": tool_name,
                        "entity_id": step_entity,
                        "latency_ms": int((time.perf_counter() - t_step_start) * 1000),
                        "status": "blocked",
                        "error_code": "rbac_denied",
                    }
                )
                return {
                    "blocked": True,
                    "security_category": "rbac_denied",
                    "audit_status": "blocked_rbac",
                    "tools_called": tools_called,
                    "citations": citations,
                    "entities_analyzed": entities_analyzed,
                    "iterations": iterations,
                    "trace_steps": trace_steps,
                    "summary_text": sanitize_llm_output(str(exc), channel=channel),
                }
            except ValueError as exc:
                trace_steps.append(
                    {
                        "step_index": len(trace_steps),
                        "node": "execute_tool_batch",
                        "tool_name": tool_name,
                        "entity_id": step_entity,
                        "latency_ms": int((time.perf_counter() - t_step_start) * 1000),
                        "status": "error",
                        "error_code": type(exc).__name__,
                    }
                )
                agent_messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call_id,
                        "name": tool_name,
                        "content": {"error": str(exc)[:180]},
                    }
                )
                continue

        if state["force_deterministic"] and not auto_metrics_done and statement_rows:
            metric_ops: list[dict[str, Any]] = []
            rev_row = next(
                (r for r in statement_rows if "pendapatan" in str(r.get("label") or "").lower()),
                None,
            )
            for key_label, op_label in (
                ("laba kotor", "Margin laba kotor"),
                ("laba bersih", "Margin laba bersih"),
            ):
                target_row = next(
                    (r for r in statement_rows if key_label in str(r.get("label") or "").lower()),
                    None,
                )
                if rev_row is not None and target_row is not None:
                    metric_ops.append(
                        {
                            "op": "margin_pct",
                            "label": op_label,
                            "numerator": target_row["value"],
                            "denominator": rev_row["value"],
                        }
                    )
            for row in statement_rows[:2]:
                if row.get("delta") is not None and row.get("value") is not None:
                    prior_val = Decimal(row["value"]) - Decimal(row["delta"])
                    metric_ops.append(
                        {
                            "op": "growth_pct",
                            "label": f"Perubahan {row['label']}",
                            "a": row["value"],
                            "b": format(prior_val, "f"),
                        }
                    )
            if metric_ops:
                calc_res = compute_financial_metrics(rt, operations=metric_ops)
                auto_metrics_done = True
                if len(tools_called) < MAX_INVESTIGATION_STEPS:
                    tools_called.append("compute_financial_metrics")
                sha_parts.append(["compute_financial_metrics", calc_res["source_sha256"]])
                collected_numbers.extend(calc_res["allowed_numbers"])
                citations.append(
                    {
                        "tool": "compute_financial_metrics",
                        "entity_id": calc_res["entity_id"],
                        "period_id": state["period_id"],
                        "label": _TOOL_LABELS["compute_financial_metrics"],
                        "source_sha256": calc_res["source_sha256"],
                    }
                )
                for item in calc_res["results"]:
                    if item["value"] != "n.a.":
                        val_txt = _format_num(item["value"], item["unit"])
                        tool_summaries.append(f"Metrik turunan {item['label']} sebesar {val_txt}.")

        combined_sha = digest(
            {
                "company_id": state["company_id"],
                "entity_id": state["entity_id"],
                "cycle": state["cycle"],
                "period_id": state["period_id"],
                "tools": sorted(tuple(p) for p in sha_parts),
            }
        )
        return {
            "iterations": iterations,
            "auto_metrics_done": auto_metrics_done,
            "pending_tool_calls": [],
            "agent_messages": agent_messages,
            "tools_called": tools_called,
            "citations": citations,
            "entities_analyzed": entities_analyzed,
            "findings_used": findings_used,
            "tool_summaries": tool_summaries,
            "statement_rows": statement_rows,
            "collected_numbers": list(dict.fromkeys(collected_numbers)),
            "approved_context_numbers": list(dict.fromkeys(approved_context_numbers)),
            "approved_context_text": approved_context_text,
            "sha_parts": sha_parts,
            "trace_steps": trace_steps,
            "source_sha256": combined_sha,
        }

    def synthesize_and_audit(state: InvestigationState) -> dict[str, Any]:
        if state["blocked"]:
            return {}
        channel = state["channel"]
        q_low = (state["question"] or "").lower()
        summaries = list(state["tool_summaries"][:6])
        rujukan_lines = [f"- {note}" for note in summaries if note.startswith("Rujukan ")]
        cash_ap_lines = [
            f"- {note}"
            for note in summaries
            if not note.startswith("Rujukan ")
            and any(k in note.lower() for k in ("posisi kas", "utang"))
        ]
        ar_bank_lines = [
            f"- {note}"
            for note in summaries
            if not note.startswith("Rujukan ")
            and any(k in note.lower() for k in ("piutang", "saldo buku", "mutasi bank"))
        ]
        used_set = set(rujukan_lines + cash_ap_lines + ar_bank_lines)
        other_summary_lines = [f"- {note}" for note in summaries if f"- {note}" not in used_set]

        finding_lines: list[str] = []
        if state["findings_used"]:
            finding_lines.append("Temuan varians utama:")
            for item in state["findings_used"][:3]:
                delta_part = (
                    f" (selisih {_format_num(item['delta_idr'])})"
                    if item["delta_idr"] is not None
                    else ""
                )
                finding_lines.append(
                    f"- {item['label']}: {_format_num(item['value_idr'])}{delta_part}. {item['explanation']}"
                )

        policy_lines: list[str] = []
        if state["approved_context_text"]:
            policy_lines.append("Catatan kebijakan dan konteks bisnis disahkan:")
            for ctx_line in state["approved_context_text"].splitlines()[:4]:
                if ctx_line.strip():
                    policy_lines.append(ctx_line.strip())

        lines = [
            (
                f"Ringkasan penelusuran keuangan entitas {state['entity_id']} "
                f"siklus {state['cycle']} periode {state['period_id']}."
            )
        ]
        if any(k in q_low for k in ("kebijakan", "sop", "aturan", "dokumen", "prosedur", "batas aman")):
            lines.extend(rujukan_lines)
            lines.extend(policy_lines)
            lines.extend(cash_ap_lines)
            lines.extend(ar_bank_lines)
            lines.extend(other_summary_lines)
            lines.extend(finding_lines)
        elif any(k in q_low for k in ("kas", "saldo", "likuid", "runway", "utang", "ap", "tagihan", "pemasok")):
            lines.extend(cash_ap_lines)
            lines.extend(rujukan_lines)
            lines.extend(ar_bank_lines)
            lines.extend(other_summary_lines)
            lines.extend(finding_lines)
            lines.extend(policy_lines)
        elif any(k in q_low for k in ("piutang", "ar", "klien", "bank", "rekonsiliasi", "rekon")):
            lines.extend(ar_bank_lines)
            lines.extend(cash_ap_lines)
            lines.extend(rujukan_lines)
            lines.extend(other_summary_lines)
            lines.extend(finding_lines)
            lines.extend(policy_lines)
        else:
            lines.extend(finding_lines)
            lines.extend(f"- {note}" for note in summaries)
            lines.extend(policy_lines)

        deterministic_summary = sanitize_llm_output("\n".join(lines), channel=channel)

        if state["stateless"]:
            return {
                "summary_text": deterministic_summary,
                "llm_mode": "deterministic",
                "audit_status": "verified",
            }

        draft_text = state["draft_llm_text"].strip()
        draft_mode = state["llm_mode"]
        meta = dict(state.get("draft_llm_meta") or {})

        # Ketika batas pemanggilan alat tercapai tanpa teks akhir, lakukan sintesis wajib tanpa alat.
        if (
            not draft_text
            and state["iterations"] >= MAX_INVESTIGATION_STEPS
            and not state["force_deterministic"]
            and state["llm_mode"] in ("gemini", "ollama")
        ):
            synth_res = call_llm_with_tools(
                rt.conn,
                rt.company_id,
                system_prompt=_react_system_prompt(
                    state,
                    entity_map_line=prompt_ctx_cache["entity_map"],
                    readiness_line=prompt_ctx_cache["readiness"],
                    landscape_line=prompt_ctx_cache["landscape"],
                    company_policy_line=prompt_ctx_cache["company_policy"],
                ),
                messages=[
                    *state["agent_messages"],
                    {
                        "role": "user",
                        "content": (
                            "Batas pemanggilan alat tercapai. Susun jawaban akhir formal sesuai EYD "
                            "berdasarkan seluruh data alat di atas tanpa tanda Markdown (dilarang "
                            "memakai **, *, atau #). Mulai langsung dengan kesimpulan atau status tegas "
                            "tanpa basa-basi pembuka maupun penutup, lalu sajikan rincian secara ringkas "
                            "proporsional dan tuntas sesuai kebutuhan pertanyaan dengan butir - Label: Nilai."
                        ),
                    },
                ],
                tools=[],
                http_client=http_client,
                entity_id=state["entity_id"],
                graph_name="investigation_graph",
                source_sha256=state["source_sha256"],
                channel=channel,
                defer_text_trace=True,
            )
            synth_mode = str(synth_res.get("mode") or "deterministic")
            synth_text = str(synth_res.get("text") or "").strip()
            if synth_mode in ("gemini", "ollama") and synth_text:
                draft_text = synth_text
                draft_mode = synth_mode
                meta = {
                    "provider": synth_mode,
                    "model_name": str(synth_res.get("model_name") or ""),
                    "latency_ms": int(synth_res.get("latency_ms") or 0),
                    "prompt_tokens_est": int(synth_res.get("prompt_tokens_est") or 0),
                    "completion_tokens_est": int(synth_res.get("completion_tokens_est") or 0),
                    "fallback_used": bool(synth_res.get("fallback_used")),
                }

        if draft_text and draft_mode in ("gemini", "ollama"):
            try:
                cleaned = sanitize_llm_output(draft_text, channel=channel)
            except ValueError:
                cleaned = ""
            audit_res = (
                audit_numbers_detailed(
                    cleaned,
                    state["collected_numbers"],
                    approved_context_numbers=state["approved_context_numbers"],
                )
                if cleaned
                else None
            )
            if cleaned and audit_res is not None and audit_res.passed:
                record_llm_trace(
                    rt.conn,
                    company_id=rt.company_id,
                    entity_id=state["entity_id"],
                    channel=channel,
                    provider=str(meta.get("provider") or draft_mode),
                    model_name=str(meta.get("model_name") or ""),
                    graph_name="investigation_graph",
                    latency_ms=int(meta.get("latency_ms") or 0),
                    prompt_tokens_est=int(meta.get("prompt_tokens_est") or 0),
                    completion_tokens_est=int(meta.get("completion_tokens_est") or 0),
                    audit_passed=True,
                    fallback_used=bool(meta.get("fallback_used")),
                    error_code="",
                    source_sha256=state["source_sha256"],
                    steps=state["trace_steps"],
                )
                return {
                    "summary_text": cleaned,
                    "llm_mode": draft_mode,
                    "audit_status": "verified",
                }
            has_grounding = bool(state["tools_called"]) or bool(prompt_ctx_cache.get("landscape"))
            if cleaned and audit_res is not None and channel == "web" and has_grounding:
                soft_err = build_audit_failure_code(audit_res.rejected_tokens).replace(
                    "audit_failed", "audit_soft_flagged", 1
                )[:80]
                LOG.warning(
                    "Audit angka estimasi investigasi diberi catatan kaki (%s) entitas=%s kanal=%s",
                    soft_err,
                    state["entity_id"],
                    channel,
                )
                soft_steps = list(state["trace_steps"])
                soft_steps.append(
                    {
                        "step_index": len(soft_steps),
                        "node": "audit_numbers",
                        "tool_name": "security_guard",
                        "entity_id": state["entity_id"],
                        "latency_ms": 0,
                        "status": "error",
                        "error_code": soft_err,
                    }
                )
                record_llm_trace(
                    rt.conn,
                    company_id=rt.company_id,
                    entity_id=state["entity_id"],
                    channel=channel,
                    provider=str(meta.get("provider") or draft_mode),
                    model_name=str(meta.get("model_name") or ""),
                    graph_name="investigation_graph",
                    latency_ms=int(meta.get("latency_ms") or 0),
                    prompt_tokens_est=int(meta.get("prompt_tokens_est") or 0),
                    completion_tokens_est=int(meta.get("completion_tokens_est") or 0),
                    audit_passed=False,
                    fallback_used=False,
                    error_code="audit_soft_flagged",
                    source_sha256=state["source_sha256"],
                    steps=soft_steps,
                )
                return {
                    "summary_text": apply_estimate_footnote(cleaned),
                    "llm_mode": draft_mode,
                    "audit_status": "verified",
                }
            step_err = build_audit_failure_code(
                audit_res.rejected_tokens if audit_res is not None else ()
            )
            LOG.warning(
                "Audit angka investigasi gagal (%s) entitas=%s kanal=%s",
                step_err,
                state["entity_id"],
                channel,
            )
            fail_steps = list(state["trace_steps"])
            fail_steps.append(
                {
                    "step_index": len(fail_steps),
                    "node": "audit_numbers",
                    "tool_name": "security_guard",
                    "entity_id": state["entity_id"],
                    "latency_ms": 0,
                    "status": "error",
                    "error_code": step_err,
                }
            )
            record_llm_trace(
                rt.conn,
                company_id=rt.company_id,
                entity_id=state["entity_id"],
                channel=channel,
                provider=str(meta.get("provider") or draft_mode),
                model_name=str(meta.get("model_name") or ""),
                graph_name="investigation_graph",
                latency_ms=int(meta.get("latency_ms") or 0),
                prompt_tokens_est=int(meta.get("prompt_tokens_est") or 0),
                completion_tokens_est=int(meta.get("completion_tokens_est") or 0),
                audit_passed=False,
                fallback_used=True,
                error_code="audit_failed",
                source_sha256=state["source_sha256"],
                steps=fail_steps,
            )
            return {
                "summary_text": deterministic_summary,
                "llm_mode": "deterministic",
                "audit_status": "verified",
            }

        # Jika batas keras iterasi ReAct tercapai tanpa teks akhir, langsung kembalikan ringkasan deterministik.
        if (
            state["iterations"] >= MAX_INVESTIGATION_STEPS
            and not state["force_deterministic"]
            and state["llm_mode"] in ("gemini", "ollama")
        ):
            record_llm_trace(
                rt.conn,
                company_id=rt.company_id,
                entity_id=state["entity_id"],
                channel=channel,
                provider="deterministic",
                model_name="deterministic",
                graph_name="investigation_graph",
                latency_ms=sum(int(s.get("latency_ms") or 0) for s in state["trace_steps"]),
                audit_passed=True,
                fallback_used=True,
                error_code="max_steps_reached",
                source_sha256=state["source_sha256"],
                steps=state["trace_steps"],
            )
            return {
                "summary_text": deterministic_summary,
                "llm_mode": "deterministic",
                "audit_status": "verified",
            }

        prompt_parts: list[str] = []
        if state["conversation_summary"]:
            prompt_parts.append(
                "Ringkasan percakapan sebelumnya:\n" + state["conversation_summary"]
            )
        prompt_parts.append(
            f"Pertanyaan: {state['question'] or 'Telusuri penyebab varians keuangan utama.'}"
        )
        prompt_parts.append(
            f"Gunakan hanya angka berikut yang telah terverifikasi:\n{deterministic_summary}"
        )
        llm_res = generate_audited_text(
            rt.conn,
            rt.company_id,
            prompt="\n\n".join(prompt_parts),
            deterministic_fallback=deterministic_summary,
            allowed_numbers=state["collected_numbers"],
            approved_context_numbers=state["approved_context_numbers"],
            graph_name="investigation_graph",
            entity_id=state["entity_id"],
            source_sha256=state["source_sha256"],
            channel=channel,
            http_client=http_client,
            steps=state["trace_steps"],
            soft_flag_unverified=(
                channel == "web"
                and (bool(state["tools_called"]) or bool(prompt_ctx_cache.get("landscape")))
            ),
        )
        if llm_res.get("reason") == "configured_deterministic" and not state["stateless"]:
            record_llm_trace(
                rt.conn,
                company_id=rt.company_id,
                entity_id=state["entity_id"],
                channel=channel,
                provider="deterministic",
                model_name="deterministic",
                graph_name="investigation_graph",
                latency_ms=sum(int(s.get("latency_ms") or 0) for s in state["trace_steps"]),
                audit_passed=True,
                fallback_used=False,
                error_code="",
                source_sha256=state["source_sha256"],
                steps=state["trace_steps"],
            )
        raw_mode = str(llm_res.get("mode") or "deterministic")
        llm_mode = raw_mode if raw_mode in ("deterministic", "gemini", "ollama") else "deterministic"
        final_text = sanitize_llm_output(str(llm_res.get("text") or deterministic_summary), channel=channel)
        return {
            "summary_text": final_text,
            "llm_mode": llm_mode,
            "audit_status": "verified",
        }

    workflow = StateGraph(InvestigationState)
    workflow.add_node("intake_guard", intake_guard)
    workflow.add_node("agent_decide", agent_decide)
    workflow.add_node("execute_tool_batch", execute_tool_batch)
    workflow.add_node("synthesize_and_audit", synthesize_and_audit)

    workflow.add_edge(START, "intake_guard")
    workflow.add_conditional_edges(
        "intake_guard",
        _route_after_intake,
        {"agent_decide": "agent_decide", END: END},
    )
    workflow.add_conditional_edges(
        "agent_decide",
        _route_after_decide,
        {
            "execute_tool_batch": "execute_tool_batch",
            "synthesize_and_audit": "synthesize_and_audit",
        },
    )
    workflow.add_edge("execute_tool_batch", "agent_decide")
    workflow.add_edge("synthesize_and_audit", END)

    checkpointer = None if rt.stateless else get_langgraph_checkpointer()
    return workflow.compile(checkpointer=checkpointer)


def run_investigation_graph(
    rt: ToolRuntimeContext,
    *,
    question: str | None = None,
    focus_metric: str | None = None,
    channel: str = "web",
    http_client: Any = None,
    recent_turns: list[dict[str, Any]] | None = None,
    allowed_entities: list[str] | None = None,
    entity_aliases: list[tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """Menjalankan graf investigasi ReAct dan mengembalikan ringkasan teraudit, sitasi, dan entitas."""
    safe_turns = list(recent_turns or [])[-5:]
    eff_allowed = list(allowed_entities or [rt.entity_id])
    if rt.entity_id not in eff_allowed:
        eff_allowed.append(rt.entity_id)

    graph = _build_graph(rt, http_client=http_client, entity_aliases=entity_aliases)
    initial_state: InvestigationState = {
        "question": str(question or "").strip(),
        "focus_metric": str(focus_metric or "").strip(),
        "company_id": rt.company_id,
        "entity_id": rt.entity_id,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "channel": channel,
        "stateless": bool(rt.stateless),
        "allowed_entities": eff_allowed,
        "recent_turns": safe_turns,
        "conversation_summary": format_conversation_summary(safe_turns),
        "blocked": False,
        "security_category": "ok",
        "audit_status": "verified",
        "iterations": 0,
        "force_deterministic": False,
        "auto_metrics_done": False,
        "agent_messages": [],
        "pending_tool_calls": [],
        "tools_called": [],
        "citations": [],
        "entities_analyzed": [rt.entity_id],
        "findings_used": [],
        "tool_summaries": [],
        "statement_rows": [],
        "collected_numbers": [],
        "approved_context_numbers": [],
        "approved_context_text": "",
        "sha_parts": [],
        "source_sha256": digest({"empty": True, "entity_id": rt.entity_id, "period_id": rt.period_id}),
        "draft_llm_text": "",
        "draft_llm_meta": {},
        "trace_steps": [],
        "summary_text": "",
        "llm_mode": "deterministic",
    }

    config: dict[str, Any] = {}
    if not rt.stateless and get_langgraph_checkpointer() is not None:
        config["configurable"] = {
            "thread_id": f"inv:{rt.company_id}:{rt.entity_id}:{rt.period_id}:{uuid.uuid4().hex}"
        }

    final = graph.invoke(initial_state, config=config) if config else graph.invoke(initial_state)
    raw_mode = str(final.get("llm_mode") or "deterministic")
    llm_mode = raw_mode if raw_mode in ("deterministic", "gemini", "ollama") else "deterministic"
    return {
        "blocked": bool(final.get("blocked")),
        "security_category": str(final.get("security_category") or "ok"),
        "audit_status": str(final.get("audit_status") or "verified"),
        "summary_text": sanitize_llm_output(str(final.get("summary_text") or ""), channel=channel),
        "findings_used": list(final.get("findings_used") or []),
        "tools_called": list(final.get("tools_called") or []),
        "citations": list(final.get("citations") or []),
        "entities_analyzed": list(final.get("entities_analyzed") or [rt.entity_id]),
        "source_sha256": str(final.get("source_sha256") or ""),
        "llm_mode": llm_mode,
        "entity_id": rt.entity_id,
        "period_id": rt.period_id,
        "cycle": rt.cycle,
    }
