"""Pembangun paket konteks analitik yang memisahkan fakta Decimal dari catatan kebijakan Lapis 1 dan Lapis 2."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from engine.pii_guard import find_pii_violations
from web.backend.services.bot_ai.memory.store import (
    list_company_context_entries,
    list_entity_context_notes,
)
from web.backend.services.bot_ai.security_guard import (
    _NUMBER_RE,
    _parse_text_number,
    sanitize_llm_output,
)

_CATEGORY_LABELS: dict[str, str] = {
    "company_profile": "Profil Perusahaan",
    "policy": "Kebijakan",
    "glossary": "Glosarium",
    "business_rule": "Aturan Bisnis",
}

_NOTE_TYPE_LABELS: dict[str, str] = {
    "operational": "Operasional",
    "variance": "Selisih",
    "policy": "Kebijakan Unit",
    "event": "Peristiwa",
}


@dataclass(frozen=True)
class AnalyticalContextPacket:
    company_id: str
    entity_id: str
    period_id: str | None
    channel: str
    decimal_facts: dict[str, Any]
    company_context_entries: list[dict[str, Any]]
    entity_context_notes: list[dict[str, Any]]
    approved_context: str
    approved_context_numbers: list[str]
    recent_turns: list[dict[str, Any]]
    context_budget_chars: int
    context_chars_used: int
    truncated: bool
    conversation_summary: str = ""


def _extract_policy_numbers(text: str) -> list[str]:
    numbers: list[str] = []
    seen: set[str] = set()
    for match in _NUMBER_RE.finditer(text or ""):
        parsed = _parse_text_number(match.group(0))
        if parsed is None:
            continue
        token = format(parsed, "f")
        if token not in seen:
            seen.add(token)
            numbers.append(token)
    return numbers


def _clean_context_fragment(text: str, *, channel: str) -> str | None:
    if find_pii_violations(text):
        return None
    try:
        return sanitize_llm_output(text, channel=channel)
    except ValueError:
        return None


def _sanitize_recent_turns(turns: list[dict[str, Any]] | None, *, channel: str = "whatsapp") -> list[dict[str, Any]]:
    safe_turns: list[dict[str, Any]] = []
    for item in (turns or [])[-5:]:
        if not isinstance(item, dict):
            continue
        cleaned_item: dict[str, Any] = {
            "intent": str(item.get("intent") or ""),
            "entity_id": str(item.get("entity_id") or ""),
            "period_id": str(item.get("period_id") or ""),
            "ts": str(item.get("ts") or ""),
        }
        for key in ("topic", "user_intent_summary", "assistant_conclusion_summary"):
            raw_val = str(item.get(key) or "").strip()
            if raw_val:
                safe_val = _clean_context_fragment(raw_val, channel=channel)
                if safe_val:
                    cleaned_item[key] = safe_val[:220]
        if item.get("source_sha256"):
            cleaned_item["source_sha256"] = str(item["source_sha256"])
        safe_turns.append(cleaned_item)
    return safe_turns


def format_conversation_summary(recent_turns: list[dict[str, Any]]) -> str:
    """Menyusun ringkasan 5 giliran berlabel eksplisit [Entitas | Periode]."""
    lines: list[str] = []
    for item in recent_turns[-5:]:
        ent = str(item.get("entity_id") or "n.a.")
        per = str(item.get("period_id") or "n.a.")
        user_sum = re.sub(
            r"\s+", " ", str(item.get("user_intent_summary") or item.get("topic") or "")
        ).strip()[:240]
        asst_sum = re.sub(
            r"\s+", " ", str(item.get("assistant_conclusion_summary") or "")
        ).strip()[:240]
        parts: list[str] = []
        if user_sum:
            parts.append(f"Pertanyaan: {user_sum}")
        if asst_sum:
            parts.append(f"Ringkasan: {asst_sum}")
        if parts:
            lines.append(f"- [{ent} | {per}] " + "; ".join(parts))
    return "\n".join(lines)


def build_analytical_context_packet(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    period_id: str | None = None,
    channel: str = "whatsapp",
    decimal_facts: dict[str, Any] | None = None,
    recent_turns: list[dict[str, Any]] | None = None,
    max_context_tokens: int = 800,
) -> AnalyticalContextPacket:
    """Merakit konteks Lapis 1 dan Lapis 2 dengan anggaran token ketat tanpa mencampur fakta angka DuckDB."""
    budget_chars = max(200, int(max_context_tokens) * 4)
    company_entries = list_company_context_entries(conn, company_id, include_inactive=False)
    entity_notes = list_entity_context_notes(
        conn,
        company_id,
        entity_id,
        period_id=period_id,
        include_inactive=False,
    )

    lines: list[str] = []
    policy_numbers: list[str] = []
    seen_numbers: set[str] = set()
    used_chars = 0
    truncated = False

    def _try_append(line: str, raw_for_numbers: str) -> bool:
        nonlocal used_chars, truncated
        cost = len(line) + (1 if lines else 0)
        if used_chars + cost > budget_chars:
            truncated = True
            return False
        lines.append(line)
        used_chars += cost
        for num in _extract_policy_numbers(raw_for_numbers):
            if num not in seen_numbers:
                seen_numbers.add(num)
                policy_numbers.append(num)
        return True

    for entry in company_entries:
        title = _clean_context_fragment(entry["title"], channel=channel)
        content = _clean_context_fragment(entry["content"], channel=channel)
        if not title or not content:
            continue
        cat_label = _CATEGORY_LABELS.get(entry["category"], entry["category"])
        if not _try_append(f"- [{cat_label}] {title}: {content}", f"{title} {content}"):
            break

    if not truncated:
        for note in entity_notes:
            content = _clean_context_fragment(note["content"], channel=channel)
            if not content:
                continue
            type_label = _NOTE_TYPE_LABELS.get(note["note_type"], note["note_type"])
            period_tag = f" ({note['period_id']})" if note.get("period_id") else ""
            if not _try_append(f"- [{type_label}{period_tag}] {content}", content):
                break

    safe_recent = _sanitize_recent_turns(recent_turns, channel=channel)
    return AnalyticalContextPacket(
        company_id=company_id,
        entity_id=entity_id,
        period_id=period_id,
        channel=channel,
        decimal_facts=dict(decimal_facts or {}),
        company_context_entries=company_entries,
        entity_context_notes=entity_notes,
        approved_context="\n".join(lines),
        approved_context_numbers=policy_numbers,
        recent_turns=safe_recent,
        context_budget_chars=budget_chars,
        context_chars_used=used_chars,
        truncated=truncated,
        conversation_summary=format_conversation_summary(safe_recent),
    )
