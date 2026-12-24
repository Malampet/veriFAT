"""Layanan log audit Admin append-only yang tersanitasi dari rahasia dan PII."""

from __future__ import annotations

import json
import uuid
from typing import Any

from engine.pii_guard import find_pii_violations

_SENSITIVE_KEY_TOKENS: tuple[str, ...] = (
    "password",
    "api_key",
    "secret",
    "token",
    "phone_e164",
    "phone_enc",
    "whatsapp_e164",
    "service_account",
    "private_key",
    "credential",
)

_ALLOWED_RESOURCE_TYPES: frozenset[str] = frozenset(
    {
        "user",
        "entity",
        "llm_profile",
        "alert_rule",
        "wa_binding",
        "scheduler",
        "company_context",
        "company_knowledge",
    }
)
_ALLOWED_ACTIONS: frozenset[str] = frozenset(
    {"create", "update", "deactivate", "reactivate", "delete", "reset", "clone", "test"}
)


def _is_sensitive_key(key: str) -> bool:
    low = str(key or "").strip().lower()
    return any(tok in low for tok in _SENSITIVE_KEY_TOKENS)


def _sanitize_value(value: Any) -> Any:
    if isinstance(value, dict):
        cleaned: dict[str, Any] = {}
        for k, v in value.items():
            if _is_sensitive_key(str(k)):
                continue
            cleaned[str(k)] = _sanitize_value(v)
        return cleaned
    if isinstance(value, (list, tuple)):
        return [_sanitize_value(item) for item in value]
    if isinstance(value, str):
        if find_pii_violations(value):
            return "[DISAMARKAN_PII]"
        return value[:400]
    if isinstance(value, (bool, int, float)) or value is None:
        return value
    text = str(value)
    return "[DISAMARKAN_PII]" if find_pii_violations(text) else text[:400]


def record_admin_audit(
    conn: Any,
    *,
    company_id: str,
    actor_user_id: str | None,
    actor_username: str,
    resource_type: str,
    resource_id: str,
    action: str,
    summary: str,
    metadata: dict[str, Any] | None = None,
) -> str:
    """Mencatat satu jejak audit Admin yang sudah dibersihkan dari rahasia dan PII."""
    if resource_type not in _ALLOWED_RESOURCE_TYPES:
        raise ValueError(f"Jenis sumber daya audit tidak sah: {resource_type}")
    if action not in _ALLOWED_ACTIONS:
        raise ValueError(f"Aksi audit tidak sah: {action}")

    safe_summary = str(summary or "").strip()[:300]
    if find_pii_violations(safe_summary):
        safe_summary = f"Perubahan {resource_type} {resource_id} ({action})."

    safe_meta = _sanitize_value(metadata or {})
    if not isinstance(safe_meta, dict):
        safe_meta = {}
    audit_id = f"aud_{uuid.uuid4().hex[:20]}"
    conn.execute(
        """
        INSERT INTO admin_audit_logs (
            id, company_id, actor_user_id, actor_username,
            resource_type, resource_id, action, summary, metadata_json
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
        """,
        (
            audit_id,
            str(company_id),
            str(actor_user_id) if actor_user_id else None,
            str(actor_username or "system")[:80],
            resource_type,
            str(resource_id)[:120],
            action,
            safe_summary,
            json.dumps(safe_meta, ensure_ascii=False),
        ),
    )
    return audit_id


def list_admin_audit_logs(conn: Any, company_id: str, *, limit: int = 50) -> list[dict[str, Any]]:
    """Mengembalikan riwayat audit Admin terbaru tanpa rahasia maupun PII."""
    capped = max(1, min(int(limit), 200))
    rows = conn.execute(
        """
        SELECT id, company_id, actor_user_id, actor_username,
               resource_type, resource_id, action, summary, metadata_json, created_at
        FROM admin_audit_logs
        WHERE company_id = %s
        ORDER BY created_at DESC, id DESC
        LIMIT %s
        """,
        (company_id, capped),
    ).fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        created = r["created_at"]
        meta = r["metadata_json"]
        out.append(
            {
                "id": str(r["id"]),
                "company_id": str(r["company_id"]),
                "actor_user_id": str(r["actor_user_id"]) if r["actor_user_id"] else None,
                "actor_username": str(r["actor_username"]),
                "resource_type": str(r["resource_type"]),
                "resource_id": str(r["resource_id"]),
                "action": str(r["action"]),
                "summary": str(r["summary"]),
                "metadata": meta if isinstance(meta, dict) else {},
                "created_at": created.isoformat() if hasattr(created, "isoformat") else str(created),
            }
        )
    return out
