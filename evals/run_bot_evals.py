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
)
from web.backend.services.bot_ai.memory.store import (
    load_scoped_conversation_state,
    scoped_state_key,
)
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
