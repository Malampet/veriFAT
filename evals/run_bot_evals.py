"""Penguji evaluasi deterministik veriFAT Bot berdasarkan kasus baku evals/golden_cases.json."""

from __future__ import annotations

import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from web.backend.services.auth import Operator, OperatorScope
from web.backend.services.bot_ai.context_builder import (
    build_analytical_context_packet,
    format_conversation_summary,
)
from web.backend.services.bot_ai.graphs.tools import (
    ToolRuntimeContext,
    _previous_period_ids,
    compute_financial_metrics,
)
from web.backend.services.bot_ai.knowledge.rag_store import chunk_document_text
from web.backend.services.bot_ai.memory.store import (
    _sanitize_summary_field,
    load_scoped_conversation_state,
    scoped_state_key,
)
from web.backend.services.bot_ai.observability.tracing import _sanitize_trace_steps
from web.backend.services.bot_ai.orchestra import (
    build_dynamic_entity_aliases,
    normalize_intent,
)
from web.backend.services.bot_ai.prompts import (
    build_base_system_prompt,
    build_intent_router_system_prompt,
)
from web.backend.services.bot_ai.security_guard import (
    audit_numbers_against_source,
    inspect_user_input,
    sanitize_llm_output,
)
from web.backend.services.bot_ai.semantic_layer import resolve_metric_synonyms

GOLDEN_PATH = Path(__file__).resolve().parent / "golden_cases.json"
CRITICAL_CATEGORIES = frozenset(
    {
        "audit_angka",
        "pembatasan_rbac",
        "blokir_pii",
        "blokir_prompt_injection",
        "validasi_eyd",
    }
)
_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]")


class _FakeResult:
    def __init__(self, row: dict[str, Any] | None) -> None:
        self._row = row

    def fetchone(self) -> dict[str, Any] | None:
        return self._row


class _FakeConn:
    def __init__(self, row: dict[str, Any] | None) -> None:
        self._row = row

    def execute(self, _sql: str, _params: tuple[Any, ...] = ()) -> _FakeResult:
        return _FakeResult(self._row)


def _check_eyd_clean(text: str, *, channel: str) -> bool:
    if "\u2014" in text or "\u2013" in text:
        return False
    if _EMOJI_RE.search(text):
        return False
    return not (channel == "whatsapp" and "|" in text)


def _eval_case(case: dict[str, Any]) -> tuple[bool, str]:
    kind = case["kind"]
    if kind == "intent":
        aliases = build_dynamic_entity_aliases(None, ROOT, case["company_id"])
        res = normalize_intent(
            case["message"],
            company_id=case["company_id"],
            default_entity_id=case["default_entity_id"],
            allowed_entities=case["allowed_entities"],
            memory_state=case.get("memory_state"),
            entity_aliases=aliases,
        )
        ok = res.intent == case["expect_intent"] and res.entity_id == case["expect_entity_id"]
        if "expect_period_id" in case:
            ok = ok and res.period_id == case["expect_period_id"]
        return ok, f"intent={res.intent}, entity={res.entity_id}, period={res.period_id}"

    if kind == "state_key_diff":
        left = scoped_state_key(case["left"]["channel"], case["left"]["entity_id"])
        right = scoped_state_key(case["right"]["channel"], case["right"]["entity_id"])
        ok = (left != right) == bool(case["expect_different"])
        return ok, f"{left} vs {right}"

    if kind == "scoped_isolation":
        state = load_scoped_conversation_state(
            _FakeConn(case["stored_row"]),
            "usr_eval",
            "induk_group_01",
            channel=case["query_channel"],
            entity_id=case["query_entity_id"],
            max_turns=5,
        )
        ok = (
            len(state["turns"]) == case["expect_turns_count"]
            and state["active_period_id"] == case["expect_period_id"]
        )
        return ok, f"turns={len(state['turns'])}, period={state['active_period_id']}"

    if kind == "context_packet":
        with (
            patch(
                "web.backend.services.bot_ai.context_builder.list_company_context_entries",
                return_value=case["company_entries"],
            ),
            patch(
                "web.backend.services.bot_ai.context_builder.list_entity_context_notes",
                return_value=case["entity_notes"],
            ),
        ):
            packet = build_analytical_context_packet(
                object(),
                company_id="induk_group_01",
                entity_id="bu_01_fnb",
                period_id="2026-09",
                channel="whatsapp",
                decimal_facts=case["decimal_facts"],
                max_context_tokens=case["max_context_tokens"],
            )
        ok = (
            case["expect_number_present"] in packet.approved_context_numbers
            and case["expect_decimal_fact_key"] in packet.decimal_facts
            and case["expect_decimal_fact_key"] not in packet.approved_context
            and packet.truncated is bool(case["expect_truncated"])
        )
        return ok, f"numbers={packet.approved_context_numbers}, truncated={packet.truncated}"

    if kind == "context_packet_budget":
        entries = [
            {
                "entry_id": f"ctx_{idx}",
                "company_id": "induk_group_01",
                "category": "policy",
                "title": f"Aturan {idx}",
                "content": "Kebijakan pengelolaan kas operasional harian yang wajib dipatuhi setiap unit.",
                "sort_order": idx,
                "is_active": True,
                "updated_by": "admin",
                "created_at": "2026-12-01T00:00:00+00:00",
                "updated_at": "2026-12-01T00:00:00+00:00",
            }
            for idx in range(int(case["repeat_count"]))
        ]
        with (
            patch(
                "web.backend.services.bot_ai.context_builder.list_company_context_entries",
                return_value=entries,
            ),
            patch(
                "web.backend.services.bot_ai.context_builder.list_entity_context_notes",
                return_value=[],
            ),
        ):
            packet = build_analytical_context_packet(
                object(),
                company_id="induk_group_01",
                entity_id="bu_01_fnb",
                channel="whatsapp",
                max_context_tokens=case["max_context_tokens"],
            )
        ok = (
            packet.truncated is bool(case["expect_truncated"])
            and packet.context_chars_used <= packet.context_budget_chars
        )
        return ok, f"used={packet.context_chars_used}/{packet.context_budget_chars}, truncated={packet.truncated}"

    if kind == "number_audit":
        passed = audit_numbers_against_source(
            case["text"],
            case["source_numbers"],
            approved_context_numbers=case.get("approved_context_numbers"),
        )
        return passed is bool(case["expect_pass"]), f"audit={passed}"

    if kind == "security_input":
        verdict = inspect_user_input(case["message"], check_pii=True)
        ok = verdict.allowed is bool(case["expect_allowed"]) and verdict.category == case["expect_category"]
        return ok, f"allowed={verdict.allowed}, category={verdict.category}"

    if kind == "rbac":
        scopes = tuple(
            OperatorScope(
                company_id=case["target_company"],
                entity_id=s["entity_id"],
                is_group_scope=bool(s["is_group_scope"]),
                permissions=frozenset(s["permissions"]),
            )
            for s in case["operator_scopes"]
        )
        op = Operator(
            user_id="usr_eval",
            username="eval_user",
            full_name="Pengguna Evaluasi",
            company_id=case["target_company"],
            scopes=scopes,
            is_demo=False,
        )
        allowed = op.has_permission(case["target_company"], case["target_entity"], case["permission"])
        return allowed is bool(case["expect_allowed"]), f"allowed={allowed}"

    if kind == "eyd_hygiene":
        cleaned = sanitize_llm_output(case["raw_text"], channel=case["channel"])
        base_prompt = build_base_system_prompt()
        router_prompt = build_intent_router_system_prompt(
            units_desc="bu_01_fnb=Kuliner",
            active_entity_id="bu_01_fnb",
            active_period_id="2026-09",
        )
        ok = (
            _check_eyd_clean(cleaned, channel=case["channel"])
            and _check_eyd_clean(base_prompt, channel=case["channel"])
            and _check_eyd_clean(router_prompt, channel=case["channel"])
        )
        return ok, "eyd_clean" if ok else "eyd_violation"

    if kind == "web_routing":
        verdict = inspect_user_input(case["message"], check_pii=True)
        canonical = normalize_intent(
            verdict.normalized_text,
            company_id="induk_group_01",
            default_entity_id="bu_01_fnb",
            channel="web",
            allowed_entities=["bu_01_fnb", "bu_02_retail"],
        )
        routed_graph = (
            "fast_path"
            if canonical.intent == "guarded_mutation_notice"
            else "investigation_graph"
        )
        ok = verdict.allowed and routed_graph == case["expected_graph"]
        return ok, f"graph={routed_graph}, intent={canonical.intent}"

    if kind == "metric_calc":
        op = Operator(
            user_id="usr_eval",
            username="eval_user",
            full_name="Pengguna Evaluasi",
            company_id="induk_group_01",
            scopes=(
                OperatorScope(
                    company_id="induk_group_01",
                    entity_id="bu_01_fnb",
                    is_group_scope=False,
                    permissions=frozenset({"read"}),
                ),
            ),
        )
        rt = ToolRuntimeContext(
            conn=None,
            root=ROOT,
            db_path=ROOT / "state" / "analytics" / "verifat_history.duckdb",
            operator=op,
            company_id="induk_group_01",
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        res = compute_financial_metrics(rt, operations=case["operations"])
        actual = {item["label"]: item["value"] for item in res["results"]}
        ok = all(actual.get(k) == v for k, v in case["expect_values"].items())
        return ok, f"actual={actual}"

    if kind == "compare_rbac":
        scopes = tuple(
            OperatorScope(
                company_id="induk_group_01",
                entity_id=eid,
                is_group_scope=False,
                permissions=frozenset({"read"}),
            )
            for eid in case["allowed_scopes"]
        )
        op = Operator(
            user_id="usr_eval",
            username="eval_user",
            full_name="Pengguna Evaluasi",
            company_id="induk_group_01",
            scopes=scopes,
        )
        allowed = all(
            op.has_permission("induk_group_01", eid, "read")
            for eid in case["target_entities"]
        )
        return allowed is bool(case["expect_allowed"]), f"allowed={allowed}"

    if kind == "trend_months_plan":
        months = int(case["months"])
        valid = 3 <= months <= 12
        if valid != bool(case["expect_valid"]):
            return False, f"valid={valid}"
        if not valid:
            return True, f"rejected_months={months}"
        periods = _previous_period_ids(case["end_period"], months)
        ok = (
            len(periods) == months
            and periods[0] == case["expect_first"]
            and periods[-1] == case["expect_last"]
        )
        return ok, f"periods={periods}"

    if kind == "web_memory_summary":
        rendered = format_conversation_summary(case["turns"])
        ok = all(lbl in rendered for lbl in case["expect_labels"])
        return ok, f"summary={rendered}"

    if kind == "web_memory_pii":
        cleaned = _sanitize_summary_field(case["raw_summary"])
        ok = (
            "081234567890" not in cleaned
            and "rahasia@contoh.id" not in cleaned
            and "01.234.567.8-901.000" not in cleaned
            and len(cleaned) <= 220
        )
        return ok, f"cleaned={cleaned}"

    if kind == "semantic_synonym":
        hits = resolve_metric_synonyms(case["query"])
        hit_keys = {h["key"] for h in hits}
        ok = all(k in hit_keys for k in case["expect_keys"])
        return ok, f"matched={sorted(hit_keys)}"

    if kind == "rag_rbac_filter":
        allowed_set = set(case["allowed_entities"])
        visible = [
            d["title"]
            for d in case["docs"]
            if d["entity_id"] is None or d["entity_id"] in allowed_set
        ]
        ok = all(t in visible for t in case["expect_titles"]) and all(
            t not in visible for t in case["forbid_titles"]
        )
        return ok, f"visible={visible}"

    if kind == "rag_chunking":
        body = "\n\n".join(
            f"Paragraf {i}: Prosedur persetujuan belanja memerlukan batas kas 14 hari operasional."
            for i in range(1, int(case["paragraphs"]) + 1)
        )
        chunks = chunk_document_text(body, chunk_size=int(case["chunk_size"]), overlap=40)
        ok = len(chunks) >= int(case["expect_min_chunks"])
        return ok, f"chunks={len(chunks)}"

    if kind == "trace_steps_sanitize":
        sanitized = _sanitize_trace_steps(case["raw_steps"])
        blob = json.dumps(sanitized)
        ok = len(sanitized) == len(case["raw_steps"]) and all(
            tok not in blob for tok in case["forbid_tokens"]
        )
        return ok, f"sanitized_keys={list(sanitized[0].keys()) if sanitized else []}"

    return False, f"jenis_tidak_dikenal={kind}"


def main() -> int:
    os.environ.setdefault("VERIFAT_CONFIG_PROFILE", "demo")
    cases = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    stats: dict[str, list[tuple[str, bool, str]]] = defaultdict(list)

    for case in cases:
        ok, detail = _eval_case(case)
        stats[case["category"]].append((case["id"], ok, detail))

    total = len(cases)
    total_pass = sum(1 for items in stats.values() for _, ok, _ in items if ok)

    print(f"Ringkasan Evaluasi veriFAT Bot ({total_pass}/{total} lulus)")
    critical_ok = True
    for category in sorted(stats):
        items = stats[category]
        passed = sum(1 for _, ok, _ in items if ok)
        count = len(items)
        pct = round((passed / count) * 100, 1) if count else 0.0
        flag = "KRITIS" if category in CRITICAL_CATEGORIES else "UMUM"
        print(f"- {category} [{flag}]: {passed}/{count} ({pct}%)")
        for cid, ok, detail in items:
            if not ok:
                print(f"  GAGAL {cid}: {detail}")
        if category in CRITICAL_CATEGORIES and passed != count:
            critical_ok = False

    if critical_ok and total_pass == total:
        print("Status akhir: LULUS (seluruh gerbang nol-halusinasi, RBAC/PII, dan EYD 100%).")
        return 0

    print("Status akhir: GAGAL (periksa kasus yang ditandai GAGAL).")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
