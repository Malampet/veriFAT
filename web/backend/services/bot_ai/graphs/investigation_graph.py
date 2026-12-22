"""Graf investigasi single-shot LangGraph dengan batas langkah keras dan audit angka Decimal."""

from __future__ import annotations

import os
import re
import uuid
from typing import Any, Literal, TypedDict

os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")

from langgraph.graph import END, START, StateGraph

from web.backend.services.bot_ai.graphs.checkpointer import get_langgraph_checkpointer
from web.backend.services.bot_ai.graphs.tools import (
    ToolRuntimeContext,
    _assert_entity_read_access,
    compute_financial_metrics,
    get_account_drilldown_lines,
    get_ar_and_bank_recon_status,
    get_cash_and_payables_status,
    get_entity_context_packet,
    get_financial_statement_summary,
    get_variance_findings,
)
from web.backend.services.bot_ai.llm_provider import generate_audited_text
from web.backend.services.bot_ai.security_guard import (
    inspect_user_input,
    sanitize_llm_output,
)
from web.backend.services.common import digest
from web.backend.services.findings_analyzer import _format_id_claim_value

MAX_INVESTIGATION_STEPS = 5

_ACCOUNT_KEY_RE = re.compile(r"\b((?:GRP|CF|BS)-[A-Z0-9-]+)\b", re.IGNORECASE)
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


class InvestigationState(TypedDict):
    question: str
    focus_metric: str
    company_id: str
    entity_id: str
    cycle: str
    period_id: str
    channel: str
    stateless: bool
    blocked: bool
    security_category: str
    audit_status: str
    plan: list[dict[str, str]]
    tools_called: list[str]
    findings_used: list[dict[str, Any]]
    tool_summaries: list[str]
    collected_numbers: list[str]
    approved_context_numbers: list[str]
    approved_context_text: str
    source_sha256: str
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


def _plan_deterministic_tools(
    question: str,
    focus_metric: str,
    *,
    is_group: bool,
) -> list[dict[str, str]]:
    """Menyusun rencana alat baca-saja deterministik paling banyak MAX_INVESTIGATION_STEPS langkah."""
    lowered = f"{question} {focus_metric}".lower()
    section_key = _detect_section(lowered, is_group=is_group)
    account_key = _detect_account_key(question, focus_metric)

    primary: list[dict[str, str]] = [
        {"tool": "get_financial_statement_summary", "section_key": section_key or ""},
        {"tool": "get_variance_findings", "section_key": section_key or ""},
    ]

    if account_key and not is_group:
        primary.append({"tool": "get_account_drilldown_lines", "account_key": account_key})
    if any(kw in lowered for kw in ("kas", "saldo", "likuid", "runway", "utang", "ap", "tagihan", "pemasok")):
        primary.append({"tool": "get_cash_and_payables_status"})
    if any(kw in lowered for kw in ("piutang", "ar", "klien", "bank", "rekonsiliasi", "rekon")):
        primary.append({"tool": "get_ar_and_bank_recon_status"})

    # Sisakan satu slot terakhir untuk konteks bisnis Lapis 1 dan Lapis 2.
    reserved_budget = MAX_INVESTIGATION_STEPS - 1
    trimmed = primary[:reserved_budget]
    trimmed.append({"tool": "get_entity_context_packet"})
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


def _route_after_intake(state: InvestigationState) -> Literal["plan_tools", "__end__"]:
    return END if state["blocked"] else "plan_tools"


def _build_graph(rt: ToolRuntimeContext, *, http_client: Any = None):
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

        return {
            "question": normalized_q,
            "blocked": False,
            "security_category": "ok",
        }

    def plan_tools(state: InvestigationState) -> dict[str, Any]:
        plan = _plan_deterministic_tools(
            state["question"],
            state["focus_metric"],
            is_group=(state["company_id"] == state["entity_id"]),
        )
        return {"plan": plan[:MAX_INVESTIGATION_STEPS]}

    def execute_tools(state: InvestigationState) -> dict[str, Any]:
        tools_called: list[str] = []
        findings_used: list[dict[str, Any]] = []
        tool_summaries: list[str] = []
        collected_numbers: list[str] = []
        approved_context_numbers: list[str] = []
        approved_context_text = ""
        sha_parts: list[tuple[str, str]] = []
        statement_rows: list[dict[str, Any]] = []
        channel = state["channel"]

        for step in state["plan"][:MAX_INVESTIGATION_STEPS]:
            tool_name = step["tool"]
            try:
                if tool_name == "get_financial_statement_summary":
                    sec = step.get("section_key") or None
                    res = get_financial_statement_summary(rt, section_key=sec)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    collected_numbers.extend(res["allowed_numbers"])
                    statement_rows.extend(res["rows"])
                    for row in res["rows"][:4]:
                        val_txt = _format_num(row["value_idr"], row["unit"])
                        if row["delta_idr"] is not None:
                            delta_txt = _format_num(row["delta_idr"], row["unit"])
                            tool_summaries.append(
                                f"Pos {row['label']} tercatat {val_txt} dengan selisih {delta_txt}."
                            )
                        else:
                            tool_summaries.append(f"Pos {row['label']} tercatat {val_txt}.")
                elif tool_name == "get_variance_findings":
                    sec = step.get("section_key") or None
                    res = get_variance_findings(rt, section_key=sec)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    collected_numbers.extend(res["allowed_numbers"])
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
                elif tool_name == "get_account_drilldown_lines":
                    acc = step.get("account_key") or "GRP-4100"
                    res = get_account_drilldown_lines(rt, account_key=acc)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    collected_numbers.extend(res["allowed_numbers"])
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
                elif tool_name == "get_cash_and_payables_status":
                    res = get_cash_and_payables_status(rt)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    collected_numbers.extend(res["allowed_numbers"])
                    runway_txt = _format_num(format(res["runway_days"], "f"), "hari")
                    tool_summaries.append(
                        f"Posisi kas likuid {_format_num(res['liquid_cash_idr'])} "
                        f"(ketahanan {runway_txt}) dengan utang pemasok terbuka "
                        f"{_format_num(res['open_ap_idr'])} dan lewat tempo "
                        f"{_format_num(res['overdue_ap_idr'])}."
                    )
                elif tool_name == "get_ar_and_bank_recon_status":
                    res = get_ar_and_bank_recon_status(rt)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    collected_numbers.extend(res["allowed_numbers"])
                    tool_summaries.append(
                        f"Piutang klien terbuka {_format_num(res['total_open_ar_idr'])} "
                        f"dan lewat tempo {_format_num(res['total_overdue_ar_idr'])}. "
                        f"Saldo buku kas {_format_num(res['book_cash_idr'])} dengan "
                        f"{res['unmatched_count']} baris mutasi bank belum cocok."
                    )
                elif tool_name == "get_entity_context_packet":
                    res = get_entity_context_packet(rt)
                    tools_called.append(tool_name)
                    sha_parts.append((tool_name, res["source_sha256"]))
                    approved_context_numbers.extend(res["approved_context_numbers"])
                    approved_context_text = str(res["approved_context"] or "")
            except PermissionError as exc:
                return {
                    "blocked": True,
                    "security_category": "rbac_denied",
                    "audit_status": "blocked_rbac",
                    "tools_called": tools_called,
                    "summary_text": sanitize_llm_output(str(exc), channel=channel),
                }
            except ValueError:
                continue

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
                prior_val = row["value"] - row["delta"]
                metric_ops.append(
                    {
                        "op": "growth_pct",
                        "label": f"Perubahan {row['label']}",
                        "a": row["value"],
                        "b": prior_val,
                    }
                )
        if metric_ops:
            calc_res = compute_financial_metrics(rt, operations=metric_ops)
            if len(tools_called) < MAX_INVESTIGATION_STEPS:
                tools_called.append("compute_financial_metrics")
            sha_parts.append(("compute_financial_metrics", calc_res["source_sha256"]))
            collected_numbers.extend(calc_res["allowed_numbers"])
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
                "tools": sorted(sha_parts),
            }
        )
        return {
            "tools_called": tools_called,
            "findings_used": findings_used,
            "tool_summaries": tool_summaries,
            "collected_numbers": list(dict.fromkeys(collected_numbers)),
            "approved_context_numbers": list(dict.fromkeys(approved_context_numbers)),
            "approved_context_text": approved_context_text,
            "source_sha256": combined_sha,
        }

    def synthesize_and_audit(state: InvestigationState) -> dict[str, Any]:
        if state["blocked"]:
            return {}
        channel = state["channel"]
        lines = [
            (
                f"Ringkasan penelusuran keuangan entitas {state['entity_id']} "
                f"siklus {state['cycle']} periode {state['period_id']}."
            )
        ]
        if state["findings_used"]:
            lines.append("Temuan varians utama:")
            for item in state["findings_used"][:3]:
                delta_part = (
                    f" (selisih {_format_num(item['delta_idr'])})"
                    if item["delta_idr"] is not None
                    else ""
                )
                lines.append(
                    f"- {item['label']}: {_format_num(item['value_idr'])}{delta_part}. {item['explanation']}"
                )
        for note in state["tool_summaries"][:5]:
            lines.append(f"- {note}")
        if state["approved_context_text"]:
            lines.append("Catatan kebijakan dan konteks bisnis disahkan:")
            for ctx_line in state["approved_context_text"].splitlines()[:4]:
                if ctx_line.strip():
                    lines.append(ctx_line.strip())

        deterministic_summary = sanitize_llm_output("\n".join(lines), channel=channel)

        if state["stateless"]:
            return {
                "summary_text": deterministic_summary,
                "llm_mode": "deterministic",
                "audit_status": "verified",
            }

        prompt = (
            f"Pertanyaan: {state['question'] or 'Telusuri penyebab varians keuangan utama.'}\n"
            f"Gunakan hanya angka berikut yang telah terverifikasi:\n{deterministic_summary}"
        )
        llm_res = generate_audited_text(
            rt.conn,
            rt.company_id,
            prompt=prompt,
            deterministic_fallback=deterministic_summary,
            allowed_numbers=state["collected_numbers"],
            approved_context_numbers=state["approved_context_numbers"],
            graph_name="investigation_graph",
            entity_id=state["entity_id"],
            source_sha256=state["source_sha256"],
            channel=channel,
            http_client=http_client,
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
    workflow.add_node("plan_tools", plan_tools)
    workflow.add_node("execute_tools", execute_tools)
    workflow.add_node("synthesize_and_audit", synthesize_and_audit)

    workflow.add_edge(START, "intake_guard")
    workflow.add_conditional_edges(
        "intake_guard",
        _route_after_intake,
        {"plan_tools": "plan_tools", END: END},
    )
    workflow.add_edge("plan_tools", "execute_tools")
    workflow.add_edge("execute_tools", "synthesize_and_audit")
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
) -> dict[str, Any]:
    """Menjalankan graf investigasi single-shot dan mengembalikan ringkasan teraudit berbasis Decimal."""
    graph = _build_graph(rt, http_client=http_client)
    initial_state: InvestigationState = {
        "question": str(question or "").strip(),
        "focus_metric": str(focus_metric or "").strip(),
        "company_id": rt.company_id,
        "entity_id": rt.entity_id,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "channel": channel,
        "stateless": bool(rt.stateless),
        "blocked": False,
        "security_category": "ok",
        "audit_status": "verified",
        "plan": [],
        "tools_called": [],
        "findings_used": [],
        "tool_summaries": [],
        "collected_numbers": [],
        "approved_context_numbers": [],
        "approved_context_text": "",
        "source_sha256": digest({"empty": True, "entity_id": rt.entity_id, "period_id": rt.period_id}),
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
    # Pastikan Decimal tidak bocor ke JSON jika caller meneruskan ke FastAPI.
    return {
        "blocked": bool(final.get("blocked")),
        "security_category": str(final.get("security_category") or "ok"),
        "audit_status": str(final.get("audit_status") or "verified"),
        "summary_text": sanitize_llm_output(str(final.get("summary_text") or ""), channel=channel),
        "findings_used": list(final.get("findings_used") or []),
        "tools_called": list(final.get("tools_called") or []),
        "source_sha256": str(final.get("source_sha256") or ""),
        "llm_mode": llm_mode,
        "entity_id": rt.entity_id,
        "period_id": rt.period_id,
        "cycle": rt.cycle,
    }
