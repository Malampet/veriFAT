"""Operasi penyimpanan memori konteks tiga lapis di PostgreSQL dengan validasi PII fail-closed."""

from __future__ import annotations

import json
import re
import uuid
from typing import Any

from engine.pii_guard import find_pii_violations, sanitize_text
from web.backend.services.admin_audit import record_admin_audit
from web.backend.services.bot_ai.security_guard import inspect_user_input
from web.backend.services.common import PERIOD_RE, pack, utc_now_iso

VALID_CONTEXT_CATEGORIES: tuple[str, ...] = (
    "company_profile",
    "policy",
    "glossary",
    "business_rule",
)
VALID_NOTE_TYPES: tuple[str, ...] = (
    "operational",
    "variance",
    "policy",
    "event",
)

_UNSET: Any = object()
WEB_THREAD_STATE_KEY = "web:__thread__"
MAX_WEB_SUMMARY_CHARS = 360


def _iso(value: Any) -> str:
    return value.isoformat() if hasattr(value, "isoformat") else str(value or "")


def _validate_context_text(value: str, *, field_label: str, max_len: int) -> str:
    cleaned = str(value or "").strip()
    if not cleaned:
        raise ValueError(f"{field_label} tidak boleh kosong.")
    if len(cleaned) > max_len:
        raise ValueError(f"{field_label} melebihi batas {max_len} karakter.")
    if find_pii_violations(cleaned):
        raise ValueError(
            f"{field_label} mengandung data pribadi sensitif dan ditolak demi keamanan."
        )
    verdict = inspect_user_input(cleaned, check_pii=True)
    if not verdict.allowed:
        raise ValueError(verdict.reason or f"{field_label} ditolak oleh pagar keamanan sistem.")
    return verdict.normalized_text


def _validate_period_id(period_id: str | None) -> str | None:
    if period_id is None:
        return None
    clean = str(period_id).strip()
    if not clean:
        return None
    if not PERIOD_RE.fullmatch(clean):
        raise ValueError("Format periode harus YYYY-MM.")
    return clean


def _format_company_entry(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "entry_id": str(row["entry_id"]),
        "company_id": str(row["company_id"]),
        "category": str(row["category"]),
        "title": str(row["title"]),
        "content": str(row["content"]),
        "sort_order": int(row["sort_order"]),
        "is_active": bool(row["is_active"]),
        "updated_by": str(row.get("updated_by") or "system"),
        "created_at": _iso(row.get("created_at")),
        "updated_at": _iso(row.get("updated_at")),
    }


def _format_entity_note(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "note_id": str(row["note_id"]),
        "company_id": str(row["company_id"]),
        "entity_id": str(row["entity_id"]),
        "period_id": str(row["period_id"]) if row.get("period_id") else None,
        "note_type": str(row["note_type"]),
        "content": str(row["content"]),
        "is_active": bool(row["is_active"]),
        "created_by": str(row.get("created_by") or "system"),
        "updated_by": str(row.get("updated_by") or "system"),
        "created_at": _iso(row.get("created_at")),
        "updated_at": _iso(row.get("updated_at")),
    }


def list_company_context_entries(
    conn: Any,
    company_id: str,
    *,
    category: str | None = None,
    include_inactive: bool = False,
) -> list[dict[str, Any]]:
    clauses = ["company_id = %s"]
    params: list[Any] = [company_id]
    if not include_inactive:
        clauses.append("is_active = TRUE")
    if category is not None:
        cat = str(category).strip()
        if cat not in VALID_CONTEXT_CATEGORIES:
            raise ValueError("Kategori konteks perusahaan tidak sah.")
        clauses.append("category = %s")
        params.append(cat)

    rows = conn.execute(
        f"""
        SELECT entry_id, company_id, category, title, content,
               sort_order, is_active, updated_by, created_at, updated_at
        FROM company_context_entries
        WHERE {' AND '.join(clauses)}
        ORDER BY sort_order ASC, updated_at DESC, entry_id ASC
        """,
        tuple(params),
    ).fetchall()
    return [_format_company_entry(dict(r)) for r in rows]


def create_company_context_entry(
    conn: Any,
    company_id: str,
    *,
    category: str,
    title: str,
    content: str,
    sort_order: int = 100,
    is_active: bool = True,
    actor: str = "system",
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    cat = str(category or "").strip()
    if cat not in VALID_CONTEXT_CATEGORIES:
        raise ValueError("Kategori konteks perusahaan tidak sah.")
    clean_title = _validate_context_text(title, field_label="Judul konteks", max_len=160)
    clean_content = _validate_context_text(content, field_label="Isi konteks", max_len=2000)
    order = int(sort_order)
    if order < 0 or order > 10000:
        raise ValueError("Urutan konteks harus berada pada rentang 0 sampai 10000.")

    entry_id = f"ctx_{uuid.uuid4().hex[:16]}"
    row = conn.execute(
        """
        INSERT INTO company_context_entries (
            entry_id, company_id, category, title, content,
            sort_order, is_active, updated_by, created_at, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW())
        RETURNING entry_id, company_id, category, title, content,
                  sort_order, is_active, updated_by, created_at, updated_at
        """,
        (entry_id, company_id, cat, clean_title, clean_content, order, bool(is_active), actor),
    ).fetchone()
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="company_context",
        resource_id=entry_id,
        action="create",
        summary=f"Menambahkan konteks perusahaan kategori {cat}.",
        metadata={"category": cat, "sort_order": order, "is_active": bool(is_active)},
    )
    return _format_company_entry(dict(row))


def update_company_context_entry(
    conn: Any,
    company_id: str,
    entry_id: str,
    *,
    category: str | None = None,
    title: str | None = None,
    content: str | None = None,
    sort_order: int | None = None,
    is_active: bool | None = None,
    actor: str = "system",
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT entry_id, company_id, category, title, content,
               sort_order, is_active, updated_by, created_at, updated_at
        FROM company_context_entries
        WHERE company_id = %s AND entry_id = %s
        """,
        (company_id, entry_id),
    ).fetchone()
    if not existing:
        raise KeyError("Entri konteks perusahaan tidak ditemukan.")

    new_cat = str(existing["category"])
    if category is not None:
        cand_cat = str(category).strip()
        if cand_cat not in VALID_CONTEXT_CATEGORIES:
            raise ValueError("Kategori konteks perusahaan tidak sah.")
        new_cat = cand_cat
    new_title = (
        _validate_context_text(title, field_label="Judul konteks", max_len=160)
        if title is not None
        else str(existing["title"])
    )
    new_content = (
        _validate_context_text(content, field_label="Isi konteks", max_len=2000)
        if content is not None
        else str(existing["content"])
    )
    new_order = int(existing["sort_order"])
    if sort_order is not None:
        new_order = int(sort_order)
        if new_order < 0 or new_order > 10000:
            raise ValueError("Urutan konteks harus berada pada rentang 0 sampai 10000.")
    new_active = bool(existing["is_active"]) if is_active is None else bool(is_active)

    row = conn.execute(
        """
        UPDATE company_context_entries
        SET category = %s,
            title = %s,
            content = %s,
            sort_order = %s,
            is_active = %s,
            updated_by = %s,
            updated_at = NOW()
        WHERE company_id = %s AND entry_id = %s
        RETURNING entry_id, company_id, category, title, content,
                  sort_order, is_active, updated_by, created_at, updated_at
        """,
        (new_cat, new_title, new_content, new_order, new_active, actor, company_id, entry_id),
    ).fetchone()
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="company_context",
        resource_id=entry_id,
        action="update",
        summary=f"Memperbarui konteks perusahaan kategori {new_cat}.",
        metadata={"category": new_cat, "sort_order": new_order, "is_active": new_active},
    )
    return _format_company_entry(dict(row))


def delete_company_context_entry(
    conn: Any,
    company_id: str,
    entry_id: str,
    *,
    actor: str = "system",
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    row = conn.execute(
        """
        DELETE FROM company_context_entries
        WHERE company_id = %s AND entry_id = %s
        RETURNING entry_id, category
        """,
        (company_id, entry_id),
    ).fetchone()
    if not row:
        raise KeyError("Entri konteks perusahaan tidak ditemukan.")
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="company_context",
        resource_id=entry_id,
        action="delete",
        summary=f"Menghapus konteks perusahaan kategori {row['category']}.",
        metadata={"category": str(row["category"])},
    )
    return {"deleted": True, "entry_id": entry_id}


def list_entity_context_notes(
    conn: Any,
    company_id: str,
    entity_id: str,
    *,
    period_id: str | None = None,
    include_inactive: bool = False,
) -> list[dict[str, Any]]:
    clauses = ["company_id = %s", "entity_id = %s"]
    params: list[Any] = [company_id, entity_id]
    if not include_inactive:
        clauses.append("is_active = TRUE")
    clean_period = _validate_period_id(period_id)
    if clean_period is not None:
        clauses.append("(period_id = %s OR period_id IS NULL)")
        params.append(clean_period)

    rows = conn.execute(
        f"""
        SELECT note_id, company_id, entity_id, period_id, note_type,
               content, is_active, created_by, updated_by, created_at, updated_at
        FROM entity_context_notes
        WHERE {' AND '.join(clauses)}
        ORDER BY (period_id IS NULL) ASC, updated_at DESC, note_id ASC
        """,
        tuple(params),
    ).fetchall()
    return [_format_entity_note(dict(r)) for r in rows]


def create_entity_context_note(
    conn: Any,
    company_id: str,
    entity_id: str,
    *,
    note_type: str,
    content: str,
    period_id: str | None = None,
    is_active: bool = True,
    actor: str = "system",
) -> dict[str, Any]:
    ntype = str(note_type or "").strip()
    if ntype not in VALID_NOTE_TYPES:
        raise ValueError("Jenis catatan konteks unit tidak sah.")
    clean_period = _validate_period_id(period_id)
    clean_content = _validate_context_text(content, field_label="Isi catatan unit", max_len=2000)

    note_id = f"note_{uuid.uuid4().hex[:16]}"
    row = conn.execute(
        """
        INSERT INTO entity_context_notes (
            note_id, company_id, entity_id, period_id, note_type,
            content, is_active, created_by, updated_by, created_at, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW())
        RETURNING note_id, company_id, entity_id, period_id, note_type,
                  content, is_active, created_by, updated_by, created_at, updated_at
        """,
        (note_id, company_id, entity_id, clean_period, ntype, clean_content, bool(is_active), actor, actor),
    ).fetchone()
    return _format_entity_note(dict(row))


def update_entity_context_note(
    conn: Any,
    company_id: str,
    entity_id: str,
    note_id: str,
    *,
    note_type: str | None = None,
    content: str | None = None,
    period_id: Any = _UNSET,
    is_active: bool | None = None,
    actor: str = "system",
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT note_id, company_id, entity_id, period_id, note_type,
               content, is_active, created_by, updated_by, created_at, updated_at
        FROM entity_context_notes
        WHERE company_id = %s AND entity_id = %s AND note_id = %s
        """,
        (company_id, entity_id, note_id),
    ).fetchone()
    if not existing:
        raise KeyError("Catatan konteks unit tidak ditemukan.")

    new_type = str(existing["note_type"])
    if note_type is not None:
        cand_type = str(note_type).strip()
        if cand_type not in VALID_NOTE_TYPES:
            raise ValueError("Jenis catatan konteks unit tidak sah.")
        new_type = cand_type
    new_content = (
        _validate_context_text(content, field_label="Isi catatan unit", max_len=2000)
        if content is not None
        else str(existing["content"])
    )
    new_period = existing["period_id"] if period_id is _UNSET else _validate_period_id(period_id)
    new_active = bool(existing["is_active"]) if is_active is None else bool(is_active)

    row = conn.execute(
        """
        UPDATE entity_context_notes
        SET note_type = %s,
            content = %s,
            period_id = %s,
            is_active = %s,
            updated_by = %s,
            updated_at = NOW()
        WHERE company_id = %s AND entity_id = %s AND note_id = %s
        RETURNING note_id, company_id, entity_id, period_id, note_type,
                  content, is_active, created_by, updated_by, created_at, updated_at
        """,
        (new_type, new_content, new_period, new_active, actor, company_id, entity_id, note_id),
    ).fetchone()
    return _format_entity_note(dict(row))


def delete_entity_context_note(
    conn: Any,
    company_id: str,
    entity_id: str,
    note_id: str,
) -> dict[str, Any]:
    row = conn.execute(
        """
        DELETE FROM entity_context_notes
        WHERE company_id = %s AND entity_id = %s AND note_id = %s
        RETURNING note_id
        """,
        (company_id, entity_id, note_id),
    ).fetchone()
    if not row:
        raise KeyError("Catatan konteks unit tidak ditemukan.")
    return {"deleted": True, "note_id": note_id}


def scoped_state_key(channel: str, entity_id: str) -> str:
    clean_channel = str(channel or "whatsapp").strip().lower() or "whatsapp"
    clean_entity = str(entity_id or "").strip() or "default"
    return f"{clean_channel}:{clean_entity}"


def _parse_json_obj(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return dict(raw)
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def _parse_json_list(raw: Any) -> list[Any]:
    if isinstance(raw, list):
        return list(raw)
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, list) else []
        except json.JSONDecodeError:
            return []
    return []


def load_scoped_conversation_state(
    conn: Any,
    user_id: str,
    company_id: str,
    *,
    channel: str = "whatsapp",
    entity_id: str | None = None,
    max_turns: int = 5,
) -> dict[str, Any]:
    """Membaca riwayat percakapan Lapis 3 yang terisolasi per pasangan kanal dan unit."""
    row = conn.execute(
        """
        SELECT turns_json, active_entity_id, active_period_id, entity_states_json
        FROM wa_conversation_state
        WHERE user_id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    clean_channel = str(channel or "whatsapp").strip().lower() or "whatsapp"
    if not row:
        return {
            "turns": [],
            "active_entity_id": entity_id,
            "active_period_id": None,
            "last_active_entity_id": None,
            "state_key": scoped_state_key(clean_channel, entity_id) if entity_id else None,
        }

    top_entity = str(row["active_entity_id"]) if row.get("active_entity_id") else None
    top_period = str(row["active_period_id"]) if row.get("active_period_id") else None
    entity_states = _parse_json_obj(row.get("entity_states_json"))

    target_entity = str(entity_id).strip() if entity_id else top_entity
    state_key = scoped_state_key(clean_channel, target_entity) if target_entity else None
    bucket = entity_states.get(state_key) if state_key else None

    if isinstance(bucket, dict):
        bucket_turns = _parse_json_list(bucket.get("turns"))[-max_turns:]
        bucket_period = str(bucket["active_period_id"]) if bucket.get("active_period_id") else None
        return {
            "turns": bucket_turns,
            "active_entity_id": target_entity,
            "active_period_id": bucket_period,
            "last_active_entity_id": top_entity,
            "state_key": state_key,
        }

    # Kompatibilitas data pra-migrasi hanya jika belum ada bucket sama sekali dan kanal adalah WhatsApp.
    if not entity_states and clean_channel == "whatsapp" and (entity_id is None or target_entity == top_entity):
        legacy_turns = _parse_json_list(row.get("turns_json"))[-max_turns:]
        return {
            "turns": legacy_turns,
            "active_entity_id": top_entity,
            "active_period_id": top_period,
            "last_active_entity_id": top_entity,
            "state_key": state_key,
        }

    return {
        "turns": [],
        "active_entity_id": target_entity,
        "active_period_id": None,
        "last_active_entity_id": top_entity,
        "state_key": state_key,
    }


def save_scoped_conversation_state(
    conn: Any,
    user_id: str,
    company_id: str,
    *,
    channel: str = "whatsapp",
    entity_id: str,
    period_id: str,
    turns: list[dict[str, Any]],
    max_turns: int = 5,
) -> None:
    """Menyimpan riwayat percakapan per kanal dan unit sambil menyinkronkan kolom kompatibilitas."""
    existing = conn.execute(
        """
        SELECT entity_states_json
        FROM wa_conversation_state
        WHERE user_id = %s AND company_id = %s
        FOR UPDATE
        """,
        (user_id, company_id),
    ).fetchone()
    entity_states = _parse_json_obj(existing.get("entity_states_json")) if existing else {}
    clean_channel = str(channel or "whatsapp").strip().lower() or "whatsapp"
    key = scoped_state_key(clean_channel, entity_id)
    trimmed = list(turns)[-max_turns:]
    entity_states[key] = {
        "channel": clean_channel,
        "active_entity_id": entity_id,
        "active_period_id": period_id,
        "turns": trimmed,
        "updated_at": utc_now_iso(),
    }

    conn.execute(
        """
        INSERT INTO wa_conversation_state (
            user_id, company_id, turns_json, active_entity_id,
            active_period_id, entity_states_json, updated_at
        )
        VALUES (%s, %s, %s::jsonb, %s, %s, %s::jsonb, NOW())
        ON CONFLICT (user_id, company_id)
        DO UPDATE SET
            turns_json = EXCLUDED.turns_json,
            active_entity_id = EXCLUDED.active_entity_id,
            active_period_id = EXCLUDED.active_period_id,
            entity_states_json = EXCLUDED.entity_states_json,
            updated_at = NOW()
        """,
        (user_id, company_id, pack(trimmed), entity_id, period_id, pack(entity_states)),
    )


def _sanitize_summary_field(raw: Any, *, max_len: int = MAX_WEB_SUMMARY_CHARS) -> str:
    cleaned = re.sub(r"\s+", " ", str(raw or "")).strip()
    cleaned = cleaned.replace("\u2014", ", ").replace("\u2013", " sampai ")
    if not cleaned:
        return ""
    if find_pii_violations(cleaned):
        cleaned = sanitize_text(cleaned)
    if find_pii_violations(cleaned):
        return "[ringkasan disamarkan]"
    return cleaned[:max_len].strip()


def load_web_conversation_thread(
    conn: Any,
    user_id: str,
    company_id: str,
    *,
    max_turns: int = 5,
) -> list[dict[str, Any]]:
    """Membaca ringkasan bergulir kanal web dari bucket web:__thread__ tanpa menyentuh memori WA."""
    row = conn.execute(
        """
        SELECT entity_states_json
        FROM wa_conversation_state
        WHERE user_id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    if not row:
        return []
    entity_states = _parse_json_obj(row.get("entity_states_json"))
    bucket = entity_states.get(WEB_THREAD_STATE_KEY)
    if not isinstance(bucket, dict):
        return []
    raw_turns = _parse_json_list(bucket.get("turns"))[-max_turns:]
    safe_turns: list[dict[str, Any]] = []
    for item in raw_turns:
        if not isinstance(item, dict):
            continue
        safe_turns.append(
            {
                "entity_id": _sanitize_summary_field(item.get("entity_id"), max_len=96),
                "period_id": _sanitize_summary_field(item.get("period_id"), max_len=16),
                "topic": _sanitize_summary_field(item.get("topic")),
                "user_intent_summary": _sanitize_summary_field(item.get("user_intent_summary")),
                "assistant_conclusion_summary": _sanitize_summary_field(
                    item.get("assistant_conclusion_summary")
                ),
                "source_sha256": str(item["source_sha256"]) if item.get("source_sha256") else None,
                "ts": str(item.get("ts") or ""),
            }
        )
    return safe_turns


def append_web_conversation_turn(
    conn: Any,
    user_id: str,
    company_id: str,
    *,
    entity_id: str,
    period_id: str,
    topic: str,
    user_intent_summary: str,
    assistant_conclusion_summary: str,
    source_sha256: str | None = None,
    max_turns: int = 5,
) -> int:
    """Menyimpan satu ringkasan giliran bebas PII ke bucket web:__thread__ secara atomik."""
    existing = conn.execute(
        """
        SELECT turns_json, active_entity_id, active_period_id, entity_states_json
        FROM wa_conversation_state
        WHERE user_id = %s AND company_id = %s
        FOR UPDATE
        """,
        (user_id, company_id),
    ).fetchone()
    entity_states = _parse_json_obj(existing.get("entity_states_json")) if existing else {}
    current_bucket = entity_states.get(WEB_THREAD_STATE_KEY)
    current_turns = (
        _parse_json_list(current_bucket.get("turns"))
        if isinstance(current_bucket, dict)
        else []
    )
    entry: dict[str, Any] = {
        "entity_id": _sanitize_summary_field(entity_id, max_len=96),
        "period_id": _sanitize_summary_field(period_id, max_len=16),
        "topic": _sanitize_summary_field(topic),
        "user_intent_summary": _sanitize_summary_field(user_intent_summary),
        "assistant_conclusion_summary": _sanitize_summary_field(assistant_conclusion_summary),
        "source_sha256": str(source_sha256) if source_sha256 else None,
        "ts": utc_now_iso(),
    }
    trimmed = [*current_turns, entry][-max_turns:]
    entity_states[WEB_THREAD_STATE_KEY] = {
        "channel": "web",
        "active_entity_id": entity_id,
        "active_period_id": period_id,
        "turns": trimmed,
        "updated_at": utc_now_iso(),
    }

    wa_turns_json = (
        pack(_parse_json_list(existing.get("turns_json")))
        if existing and existing.get("turns_json") is not None
        else pack([])
    )
    wa_entity = str(existing["active_entity_id"]) if existing and existing.get("active_entity_id") else entity_id
    wa_period = str(existing["active_period_id"]) if existing and existing.get("active_period_id") else period_id

    conn.execute(
        """
        INSERT INTO wa_conversation_state (
            user_id, company_id, turns_json, active_entity_id,
            active_period_id, entity_states_json, updated_at
        )
        VALUES (%s, %s, %s::jsonb, %s, %s, %s::jsonb, NOW())
        ON CONFLICT (user_id, company_id)
        DO UPDATE SET
            entity_states_json = EXCLUDED.entity_states_json,
            updated_at = NOW()
        """,
        (user_id, company_id, wa_turns_json, wa_entity, wa_period, pack(entity_states)),
    )
    return len(trimmed)


def reset_web_conversation_thread(
    conn: Any,
    user_id: str,
    company_id: str,
) -> bool:
    """Menghapus bucket web:__thread__ tanpa mengganggu state percakapan kanal WhatsApp."""
    existing = conn.execute(
        """
        SELECT entity_states_json
        FROM wa_conversation_state
        WHERE user_id = %s AND company_id = %s
        FOR UPDATE
        """,
        (user_id, company_id),
    ).fetchone()
    if not existing:
        return True
    entity_states = _parse_json_obj(existing.get("entity_states_json"))
    if WEB_THREAD_STATE_KEY in entity_states:
        entity_states.pop(WEB_THREAD_STATE_KEY, None)
        conn.execute(
            """
            UPDATE wa_conversation_state
            SET entity_states_json = %s::jsonb,
                updated_at = NOW()
            WHERE user_id = %s AND company_id = %s
            """,
            (pack(entity_states), user_id, company_id),
        )
    return True
