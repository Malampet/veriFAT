"""Adapter Dual-Provider LLM (Google AI Studio Gemini, Ollama Lokal, dan Fallback Deterministik)."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import time
import uuid
from collections.abc import Iterable
from decimal import Decimal
from typing import Any

import httpx

from web.backend.services.admin_audit import record_admin_audit
from web.backend.services.bot_ai.observability.tracing import (
    check_daily_llm_quota,
    estimate_tokens,
    record_llm_trace,
)
from web.backend.services.bot_ai.prompts import (
    build_base_system_prompt,
    build_intent_router_system_prompt,
)
from web.backend.services.bot_ai.report_formatter import REPORT_SECTIONS
from web.backend.services.bot_ai.security_guard import (
    NumberAuditResult,
    apply_estimate_footnote,
    audit_numbers_detailed,
    build_audit_failure_code,
    inspect_user_input,
    sanitize_llm_output,
)
from web.backend.services.erp_oauth import decrypt_secret, encrypt_secret

LOG = logging.getLogger(__name__)
DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite"
DEFAULT_OLLAMA_MODEL = "qwen2.5:7b"
DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434"
GEMINI_API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models"


class LlmProfileConflictError(ValueError):
    """Konflik aturan bisnis profil penyedia LLM yang dipetakan ke HTTP 409."""


def _mask_api_key(plaintext: str) -> str:
    clean = (plaintext or "").strip()
    if not clean:
        return ""
    if len(clean) <= 6:
        return "******"
    return f"{clean[:4]}****{clean[-4:]}"


def _resolve_env_api_key(provider: str) -> str:
    if provider == "gemini":
        return (os.getenv("GEMINI_API_KEY") or os.getenv("VERIFAT_BOT_LLM_API_KEY") or "").strip()
    return ""


def _read_raw_config_row(conn: Any, company_id: str) -> dict[str, Any]:
    row = conn.execute(
        """
        SELECT company_id, provider, model_name, api_key_enc, base_url,
               timeout_sec, max_daily_calls, updated_by, updated_at
        FROM llm_provider_configs
        WHERE company_id = %s
        """,
        (company_id,),
    ).fetchone()
    if row:
        return dict(row)

    env_provider = os.getenv("VERIFAT_BOT_LLM_PROVIDER", "").strip().lower()
    if env_provider not in ("gemini", "ollama", "deterministic"):
        env_provider = "gemini" if _resolve_env_api_key("gemini") else "deterministic"
    default_model = DEFAULT_OLLAMA_MODEL if env_provider == "ollama" else DEFAULT_GEMINI_MODEL
    default_url = os.getenv("VERIFAT_OLLAMA_BASE_URL", DEFAULT_OLLAMA_BASE_URL) if env_provider == "ollama" else ""
    return {
        "company_id": company_id,
        "provider": env_provider,
        "model_name": os.getenv("VERIFAT_BOT_LLM_MODEL", default_model).strip() or default_model,
        "api_key_enc": "",
        "base_url": default_url,
        "timeout_sec": 15,
        "max_daily_calls": 250,
        "updated_by": "system",
        "updated_at": None,
    }


def _resolve_runtime_api_key(row: dict[str, Any]) -> tuple[str, str]:
    stored_enc = str(row.get("api_key_enc") or "").strip()
    if stored_enc:
        plain = decrypt_secret(stored_enc)
        if plain:
            return plain, "database"
    env_key = _resolve_env_api_key(str(row.get("provider") or ""))
    if env_key:
        return env_key, "environment"
    return "", "none"


def get_llm_config(conn: Any, company_id: str) -> dict[str, Any]:
    """Mengembalikan konfigurasi LLM aman tanpa pernah membuka kunci API polos."""
    row = _read_raw_config_row(conn, company_id)
    plain_key, key_source = _resolve_runtime_api_key(row)
    updated_at = row.get("updated_at")
    return {
        "company_id": company_id,
        "provider": str(row["provider"]),
        "model_name": str(row["model_name"]),
        "base_url": str(row.get("base_url") or ""),
        "timeout_sec": int(row["timeout_sec"]),
        "max_daily_calls": int(row["max_daily_calls"]),
        "has_api_key": bool(plain_key),
        "api_key_source": key_source,
        "api_key_masked": _mask_api_key(plain_key),
        "updated_by": str(row.get("updated_by") or "system"),
        "updated_at": updated_at.isoformat() if hasattr(updated_at, "isoformat") else updated_at,
    }


def save_llm_config(
    conn: Any,
    company_id: str,
    payload: dict[str, Any],
    *,
    actor: str,
) -> dict[str, Any]:
    """Menyimpan konfigurasi penyedia LLM dengan enkripsi Fernet pada kunci API."""
    provider = str(payload.get("provider") or "deterministic").strip().lower()
    if provider not in ("gemini", "ollama", "deterministic"):
        raise ValueError("Penyedia LLM harus gemini, ollama, atau deterministic.")

    default_model = DEFAULT_OLLAMA_MODEL if provider == "ollama" else DEFAULT_GEMINI_MODEL
    model_name = str(payload.get("model_name") or default_model).strip() or default_model
    base_url = str(payload.get("base_url") or "").strip().rstrip("/")
    if provider == "ollama" and not base_url:
        base_url = DEFAULT_OLLAMA_BASE_URL
    if base_url and not base_url.startswith(("http://", "https://")):
        raise ValueError("URL dasar penyedia LLM harus memakai skema http:// atau https://.")

    timeout_sec = int(payload.get("timeout_sec", 15))
    max_daily_calls = int(payload.get("max_daily_calls", 250))

    existing = _read_raw_config_row(conn, company_id)
    raw_api_key = str(payload.get("api_key") or "").strip()
    clear_api_key = bool(payload.get("clear_api_key", False))
    if clear_api_key:
        api_key_enc = ""
    elif raw_api_key:
        api_key_enc = encrypt_secret(raw_api_key)
    else:
        api_key_enc = str(existing.get("api_key_enc") or "")

    conn.execute(
        """
        INSERT INTO llm_provider_configs (
            company_id, provider, model_name, api_key_enc, base_url,
            timeout_sec, max_daily_calls, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id)
        DO UPDATE SET
            provider = EXCLUDED.provider,
            model_name = EXCLUDED.model_name,
            api_key_enc = EXCLUDED.api_key_enc,
            base_url = EXCLUDED.base_url,
            timeout_sec = EXCLUDED.timeout_sec,
            max_daily_calls = EXCLUDED.max_daily_calls,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (company_id, provider, model_name, api_key_enc, base_url, timeout_sec, max_daily_calls, actor),
    )
    ensure_default_llm_profiles(conn, company_id)
    _sync_legacy_config_to_primary_profile(
        conn,
        company_id,
        provider=provider,
        model_name=model_name,
        api_key_enc=api_key_enc,
        base_url=base_url,
        timeout_sec=timeout_sec,
        max_daily_calls=max_daily_calls,
        actor=actor,
    )
    return get_llm_config(conn, company_id)


def _deterministic_profile_id(company_id: str) -> str:
    return f"llm_det_{hashlib.md5(company_id.encode('utf-8')).hexdigest()[:16]}"


def _default_profile_name(provider: str) -> str:
    if provider == "gemini":
        return "Gemini Utama"
    if provider == "ollama":
        return "Ollama Lokal"
    return "Mode Deterministik"


def ensure_default_llm_profiles(conn: Any, company_id: str) -> None:
    """Memastikan setiap perusahaan memiliki profil bawaan deterministik dan menyalin konfigurasi tunggal bila perlu."""
    has_any = conn.execute(
        "SELECT 1 FROM llm_provider_profiles WHERE company_id = %s LIMIT 1",
        (company_id,),
    ).fetchone()
    if not has_any:
        legacy = conn.execute(
            """
            SELECT provider, model_name, api_key_enc, base_url, timeout_sec, max_daily_calls, updated_by
            FROM llm_provider_configs
            WHERE company_id = %s
            """,
            (company_id,),
        ).fetchone()
        if legacy and str(legacy["provider"]) != "deterministic":
            cfg_id = f"llm_cfg_{hashlib.md5(company_id.encode('utf-8')).hexdigest()[:16]}"
            conn.execute(
                """
                INSERT INTO llm_provider_profiles (
                    profile_id, company_id, profile_name, provider, model_name, api_key_enc,
                    base_url, timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'primary', FALSE, %s, NOW())
                ON CONFLICT (profile_id) DO NOTHING
                """,
                (
                    cfg_id,
                    company_id,
                    _default_profile_name(str(legacy["provider"])),
                    str(legacy["provider"]),
                    str(legacy["model_name"]),
                    str(legacy["api_key_enc"] or ""),
                    str(legacy["base_url"] or ""),
                    int(legacy["timeout_sec"]),
                    int(legacy["max_daily_calls"]),
                    str(legacy["updated_by"] or "system"),
                ),
            )

    has_default = conn.execute(
        "SELECT 1 FROM llm_provider_profiles WHERE company_id = %s AND is_system_default = TRUE LIMIT 1",
        (company_id,),
    ).fetchone()
    if not has_default:
        has_primary = conn.execute(
            "SELECT 1 FROM llm_provider_profiles WHERE company_id = %s AND role = 'primary' LIMIT 1",
            (company_id,),
        ).fetchone()
        det_role = "standby" if has_primary else "primary"
        conn.execute(
            """
            INSERT INTO llm_provider_profiles (
                profile_id, company_id, profile_name, provider, model_name, api_key_enc,
                base_url, timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at
            )
            VALUES (%s, %s, 'Mode Deterministik', 'deterministic', 'deterministic', '', '', 15, 0, %s, TRUE, 'system', NOW())
            ON CONFLICT (profile_id) DO NOTHING
            """,
            (_deterministic_profile_id(company_id), company_id, det_role),
        )


def _sync_primary_profile_to_legacy_config(conn: Any, company_id: str, *, actor: str) -> None:
    row = conn.execute(
        """
        SELECT provider, model_name, api_key_enc, base_url, timeout_sec, max_daily_calls
        FROM llm_provider_profiles
        WHERE company_id = %s AND role = 'primary'
        LIMIT 1
        """,
        (company_id,),
    ).fetchone()
    if not row:
        return
    conn.execute(
        """
        INSERT INTO llm_provider_configs (
            company_id, provider, model_name, api_key_enc, base_url,
            timeout_sec, max_daily_calls, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id)
        DO UPDATE SET
            provider = EXCLUDED.provider,
            model_name = EXCLUDED.model_name,
            api_key_enc = EXCLUDED.api_key_enc,
            base_url = EXCLUDED.base_url,
            timeout_sec = EXCLUDED.timeout_sec,
            max_daily_calls = EXCLUDED.max_daily_calls,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (
            company_id,
            str(row["provider"]),
            str(row["model_name"]),
            str(row["api_key_enc"] or ""),
            str(row["base_url"] or ""),
            int(row["timeout_sec"]),
            int(row["max_daily_calls"]),
            actor,
        ),
    )


def _sync_legacy_config_to_primary_profile(
    conn: Any,
    company_id: str,
    *,
    provider: str,
    model_name: str,
    api_key_enc: str,
    base_url: str,
    timeout_sec: int,
    max_daily_calls: int,
    actor: str,
) -> None:
    if provider == "deterministic":
        conn.execute(
            "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE company_id = %s AND role = 'primary' AND is_system_default = FALSE",
            (company_id,),
        )
        conn.execute(
            "UPDATE llm_provider_profiles SET role = 'primary', updated_by = %s, updated_at = NOW() WHERE company_id = %s AND is_system_default = TRUE",
            (actor, company_id),
        )
        return

    existing_same = conn.execute(
        """
        SELECT profile_id FROM llm_provider_profiles
        WHERE company_id = %s AND provider = %s AND is_system_default = FALSE
        ORDER BY CASE WHEN role = 'primary' THEN 0 ELSE 1 END, created_at ASC
        LIMIT 1
        """,
        (company_id, provider),
    ).fetchone()
    conn.execute(
        "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE company_id = %s AND role = 'primary'",
        (company_id,),
    )
    if existing_same:
        conn.execute(
            """
            UPDATE llm_provider_profiles
            SET model_name = %s, api_key_enc = %s, base_url = %s,
                timeout_sec = %s, max_daily_calls = %s, role = 'primary',
                updated_by = %s, updated_at = NOW()
            WHERE profile_id = %s
            """,
            (model_name, api_key_enc, base_url, timeout_sec, max_daily_calls, actor, str(existing_same["profile_id"])),
        )
    else:
        pid = f"llm_{uuid.uuid4().hex[:14]}"
        conn.execute(
            """
            INSERT INTO llm_provider_profiles (
                profile_id, company_id, profile_name, provider, model_name, api_key_enc,
                base_url, timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'primary', FALSE, %s, NOW())
            """,
            (
                pid,
                company_id,
                _default_profile_name(provider),
                provider,
                model_name,
                api_key_enc,
                base_url,
                timeout_sec,
                max_daily_calls,
                actor,
            ),
        )


def _format_profile_row(row: dict[str, Any]) -> dict[str, Any]:
    plain_key, key_source = _resolve_runtime_api_key(row)
    updated_at = row.get("updated_at")
    last_test_at = row.get("last_test_at")
    return {
        "profile_id": str(row["profile_id"]),
        "company_id": str(row["company_id"]),
        "profile_name": str(row["profile_name"]),
        "provider": str(row["provider"]),
        "model_name": str(row["model_name"]),
        "base_url": str(row.get("base_url") or ""),
        "timeout_sec": int(row["timeout_sec"]),
        "max_daily_calls": int(row["max_daily_calls"]),
        "calls_today": 0,
        "role": str(row["role"]),
        "is_system_default": bool(row.get("is_system_default", False)),
        "has_api_key": bool(plain_key),
        "api_key_source": key_source,
        "api_key_masked": _mask_api_key(plain_key),
        "last_test_ok": row.get("last_test_ok"),
        "last_test_at": last_test_at.isoformat() if hasattr(last_test_at, "isoformat") else last_test_at,
        "last_test_latency_ms": int(row["last_test_latency_ms"]) if row.get("last_test_latency_ms") is not None else None,
        "last_test_message": str(row.get("last_test_message") or ""),
        "updated_by": str(row.get("updated_by") or "system"),
        "updated_at": updated_at.isoformat() if hasattr(updated_at, "isoformat") else updated_at,
    }


def _build_chain_summary(profiles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    chain: list[dict[str, Any]] = []
    primary = next((p for p in profiles if p["role"] == "primary"), None)
    fallback = next((p for p in profiles if p["role"] == "fallback"), None)
    det = next((p for p in profiles if p["is_system_default"]), None)
    if primary:
        chain.append(
            {
                "role": "primary",
                "profile_id": primary["profile_id"],
                "profile_name": primary["profile_name"],
                "provider": primary["provider"],
                "model_name": primary["model_name"],
            }
        )
    if fallback and (not primary or fallback["profile_id"] != primary["profile_id"]):
        chain.append(
            {
                "role": "fallback",
                "profile_id": fallback["profile_id"],
                "profile_name": fallback["profile_name"],
                "provider": fallback["provider"],
                "model_name": fallback["model_name"],
            }
        )
    if det and all(step["profile_id"] != det["profile_id"] for step in chain):
        chain.append(
            {
                "role": "deterministic",
                "profile_id": det["profile_id"],
                "profile_name": det["profile_name"],
                "provider": "deterministic",
                "model_name": "deterministic",
            }
        )
    return chain


def list_llm_profiles(conn: Any, company_id: str) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    rows = conn.execute(
        """
        SELECT profile_id, company_id, profile_name, provider, model_name, api_key_enc,
               base_url, timeout_sec, max_daily_calls, role, is_system_default,
               last_test_ok, last_test_at, last_test_latency_ms, last_test_message,
               updated_by, updated_at
        FROM llm_provider_profiles
        WHERE company_id = %s
        ORDER BY
            CASE role WHEN 'primary' THEN 0 WHEN 'fallback' THEN 1 ELSE 2 END,
            is_system_default ASC,
            created_at ASC
        """,
        (company_id,),
    ).fetchall()
    profiles = [_format_profile_row(dict(r)) for r in rows]
    return {
        "company_id": company_id,
        "chain": _build_chain_summary(profiles),
        "profiles": profiles,
    }


def _swap_profile_role_atomic(
    conn: Any,
    company_id: str,
    profile_id: str,
    old_role: str,
    new_role: str,
) -> None:
    if old_role == new_role or new_role == "standby":
        conn.execute(
            "UPDATE llm_provider_profiles SET role = %s, updated_at = NOW() WHERE profile_id = %s",
            (new_role, profile_id),
        )
        return
    holder = conn.execute(
        """
        SELECT profile_id FROM llm_provider_profiles
        WHERE company_id = %s AND role = %s AND profile_id <> %s
        LIMIT 1
        """,
        (company_id, new_role, profile_id),
    ).fetchone()
    conn.execute(
        "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE profile_id = %s",
        (profile_id,),
    )
    if holder:
        conn.execute(
            "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE profile_id = %s",
            (str(holder["profile_id"]),),
        )
    conn.execute(
        "UPDATE llm_provider_profiles SET role = %s, updated_at = NOW() WHERE profile_id = %s",
        (new_role, profile_id),
    )
    if holder and old_role in ("primary", "fallback"):
        conn.execute(
            "UPDATE llm_provider_profiles SET role = %s, updated_at = NOW() WHERE profile_id = %s",
            (old_role, str(holder["profile_id"])),
        )


def create_llm_profile(
    conn: Any,
    company_id: str,
    payload: dict[str, Any],
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    profile_name = str(payload.get("profile_name") or "").strip()
    if len(profile_name) < 2:
        raise ValueError("Nama profil LLM minimal 2 karakter.")
    provider = str(payload.get("provider") or "deterministic").strip().lower()
    if provider not in ("gemini", "ollama", "deterministic"):
        raise ValueError("Penyedia LLM harus gemini, ollama, atau deterministic.")
    role = str(payload.get("role") or "standby").strip().lower()
    if role not in ("primary", "fallback", "standby"):
        raise ValueError("Peran profil harus primary, fallback, atau standby.")

    default_model = (
        "deterministic"
        if provider == "deterministic"
        else (DEFAULT_OLLAMA_MODEL if provider == "ollama" else DEFAULT_GEMINI_MODEL)
    )
    model_name = str(payload.get("model_name") or default_model).strip() or default_model
    base_url = str(payload.get("base_url") or "").strip().rstrip("/")
    if provider == "ollama" and not base_url:
        base_url = DEFAULT_OLLAMA_BASE_URL
    if base_url and not base_url.startswith(("http://", "https://")):
        raise ValueError("URL dasar penyedia LLM harus memakai skema http:// atau https://.")

    raw_api_key = str(payload.get("api_key") or "").strip()
    api_key_enc = encrypt_secret(raw_api_key) if (raw_api_key and provider != "deterministic") else ""
    timeout_sec = int(payload.get("timeout_sec", 15))
    max_daily_calls = int(payload.get("max_daily_calls", 250))

    if role in ("primary", "fallback"):
        conn.execute(
            "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE company_id = %s AND role = %s",
            (company_id, role),
        )

    profile_id = f"llm_{uuid.uuid4().hex[:14]}"
    row = conn.execute(
        """
        INSERT INTO llm_provider_profiles (
            profile_id, company_id, profile_name, provider, model_name, api_key_enc,
            base_url, timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, %s, NOW())
        RETURNING profile_id, company_id, profile_name, provider, model_name, api_key_enc,
                  base_url, timeout_sec, max_daily_calls, role, is_system_default,
                  last_test_ok, last_test_at, last_test_latency_ms, last_test_message,
                  updated_by, updated_at
        """,
        (
            profile_id,
            company_id,
            profile_name,
            provider,
            model_name,
            api_key_enc,
            base_url,
            timeout_sec,
            max_daily_calls,
            role,
            actor,
        ),
    ).fetchone()
    if role == "primary":
        _sync_primary_profile_to_legacy_config(conn, company_id, actor=actor)
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="llm_profile",
        resource_id=profile_id,
        action="create",
        summary=f"Menambahkan profil LLM {profile_name} ({provider}, peran {role}).",
        metadata={"provider": provider, "model_name": model_name, "role": role},
    )
    return _format_profile_row(dict(row))


def update_llm_profile(
    conn: Any,
    company_id: str,
    profile_id: str,
    payload: dict[str, Any],
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    existing = conn.execute(
        """
        SELECT profile_id, company_id, profile_name, provider, model_name, api_key_enc,
               base_url, timeout_sec, max_daily_calls, role, is_system_default
        FROM llm_provider_profiles
        WHERE company_id = %s AND profile_id = %s
        """,
        (company_id, profile_id),
    ).fetchone()
    if not existing:
        raise KeyError("Profil LLM tidak ditemukan pada perusahaan ini.")

    is_default = bool(existing["is_system_default"])
    if is_default:
        if payload.get("provider") not in (None, "deterministic"):
            raise LlmProfileConflictError("Penyedia profil bawaan sistem Mode Deterministik tidak dapat diubah.")
        if payload.get("api_key"):
            raise LlmProfileConflictError("Profil Mode Deterministik tidak memerlukan kunci API.")

    next_name = str(payload["profile_name"]).strip() if payload.get("profile_name") is not None else str(existing["profile_name"])
    next_provider = str(payload["provider"]).strip().lower() if payload.get("provider") is not None else str(existing["provider"])
    if next_provider not in ("gemini", "ollama", "deterministic"):
        raise ValueError("Penyedia LLM harus gemini, ollama, atau deterministic.")
    next_model = str(payload["model_name"]).strip() if payload.get("model_name") is not None else str(existing["model_name"])
    next_base_url = str(payload["base_url"]).strip().rstrip("/") if payload.get("base_url") is not None else str(existing["base_url"] or "")
    if next_provider == "ollama" and not next_base_url:
        next_base_url = DEFAULT_OLLAMA_BASE_URL
    if next_base_url and not next_base_url.startswith(("http://", "https://")):
        raise ValueError("URL dasar penyedia LLM harus memakai skema http:// atau https://.")
    next_timeout = int(payload["timeout_sec"]) if payload.get("timeout_sec") is not None else int(existing["timeout_sec"])
    next_max_calls = int(payload["max_daily_calls"]) if payload.get("max_daily_calls") is not None else int(existing["max_daily_calls"])

    if payload.get("clear_api_key"):
        next_key_enc = ""
    elif str(payload.get("api_key") or "").strip():
        next_key_enc = encrypt_secret(str(payload["api_key"]).strip())
    else:
        next_key_enc = str(existing["api_key_enc"] or "")

    old_role = str(existing["role"])
    next_role = str(payload["role"]).strip().lower() if payload.get("role") is not None else old_role
    if next_role not in ("primary", "fallback", "standby"):
        raise ValueError("Peran profil harus primary, fallback, atau standby.")

    if old_role == "primary" and next_role != "primary":
        other_fb = conn.execute(
            "SELECT profile_id FROM llm_provider_profiles WHERE company_id = %s AND role = 'fallback' AND profile_id <> %s LIMIT 1",
            (company_id, profile_id),
        ).fetchone()
        det = conn.execute(
            "SELECT profile_id FROM llm_provider_profiles WHERE company_id = %s AND is_system_default = TRUE AND profile_id <> %s LIMIT 1",
            (company_id, profile_id),
        ).fetchone()
        if next_role == "fallback" and other_fb:
            _swap_profile_role_atomic(conn, company_id, profile_id, old_role, next_role)
        elif next_role == "standby":
            successor_id = str(other_fb["profile_id"]) if other_fb else (str(det["profile_id"]) if det else None)
            if not successor_id:
                raise LlmProfileConflictError("Harus selalu ada satu profil LLM utama yang aktif.")
            conn.execute(
                "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE profile_id = %s",
                (profile_id,),
            )
            conn.execute(
                "UPDATE llm_provider_profiles SET role = 'primary', updated_at = NOW() WHERE profile_id = %s",
                (successor_id,),
            )
        else:
            if not det:
                raise LlmProfileConflictError("Harus selalu ada satu profil LLM utama yang aktif.")
            conn.execute(
                "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE profile_id = %s",
                (profile_id,),
            )
            conn.execute(
                "UPDATE llm_provider_profiles SET role = 'primary', updated_at = NOW() WHERE profile_id = %s",
                (str(det["profile_id"]),),
            )
            conn.execute(
                "UPDATE llm_provider_profiles SET role = 'fallback', updated_at = NOW() WHERE profile_id = %s",
                (profile_id,),
            )
    elif next_role != old_role:
        _swap_profile_role_atomic(conn, company_id, profile_id, old_role, next_role)

    updated = conn.execute(
        """
        UPDATE llm_provider_profiles
        SET profile_name = %s, provider = %s, model_name = %s, api_key_enc = %s,
            base_url = %s, timeout_sec = %s, max_daily_calls = %s,
            updated_by = %s, updated_at = NOW()
        WHERE company_id = %s AND profile_id = %s
        RETURNING profile_id, company_id, profile_name, provider, model_name, api_key_enc,
                  base_url, timeout_sec, max_daily_calls, role, is_system_default,
                  last_test_ok, last_test_at, last_test_latency_ms, last_test_message,
                  updated_by, updated_at
        """,
        (
            next_name,
            next_provider,
            next_model,
            next_key_enc,
            next_base_url,
            next_timeout,
            next_max_calls,
            actor,
            company_id,
            profile_id,
        ),
    ).fetchone()
    _sync_primary_profile_to_legacy_config(conn, company_id, actor=actor)
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="llm_profile",
        resource_id=profile_id,
        action="update",
        summary=f"Memperbarui profil LLM {next_name} ({next_provider}, peran {updated['role']}).",
        metadata={
            "provider": next_provider,
            "model_name": next_model,
            "role": str(updated["role"]),
            "api_key_rotated": bool(str(payload.get("api_key") or "").strip()),
            "api_key_cleared": bool(payload.get("clear_api_key")),
        },
    )
    return _format_profile_row(dict(updated))


def delete_llm_profile(
    conn: Any,
    company_id: str,
    profile_id: str,
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    existing = conn.execute(
        """
        SELECT profile_id, profile_name, role, is_system_default
        FROM llm_provider_profiles
        WHERE company_id = %s AND profile_id = %s
        """,
        (company_id, profile_id),
    ).fetchone()
    if not existing:
        raise KeyError("Profil LLM tidak ditemukan pada perusahaan ini.")
    if bool(existing["is_system_default"]):
        raise LlmProfileConflictError("Profil bawaan sistem Mode Deterministik tidak dapat dihapus.")
    if str(existing["role"]) == "primary":
        raise LlmProfileConflictError(
            "Profil utama tidak dapat dihapus. Pindahkan peran Utama ke profil lain atau Reset ke Deterministik terlebih dahulu."
        )
    conn.execute(
        "DELETE FROM llm_provider_profiles WHERE company_id = %s AND profile_id = %s",
        (company_id, profile_id),
    )
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="llm_profile",
        resource_id=profile_id,
        action="delete",
        summary=f"Menghapus profil LLM {existing['profile_name']}.",
        metadata={"profile_name": str(existing["profile_name"])},
    )
    return {"deleted": True, "profile_id": profile_id}


def test_llm_profile(
    conn: Any,
    company_id: str,
    profile_id: str,
    *,
    actor: str,
    actor_user_id: str | None = None,
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    row = conn.execute(
        """
        SELECT profile_id, company_id, profile_name, provider, model_name, api_key_enc,
               base_url, timeout_sec, max_daily_calls, role, is_system_default
        FROM llm_provider_profiles
        WHERE company_id = %s AND profile_id = %s
        """,
        (company_id, profile_id),
    ).fetchone()
    if not row:
        raise KeyError("Profil LLM tidak ditemukan pada perusahaan ini.")
    row_dict = dict(row)
    provider = str(row_dict["provider"])
    model_name = str(row_dict["model_name"])
    base_url = str(row_dict.get("base_url") or "").strip().rstrip("/")
    timeout_sec = int(row_dict.get("timeout_sec") or 15)

    if provider == "deterministic":
        result = {
            "ok": True,
            "provider": "deterministic",
            "model_name": "deterministic",
            "latency_ms": 0,
            "message": "Mode deterministik siap digunakan tanpa panggilan LLM eksternal.",
        }
    else:
        plain_key, _ = _resolve_runtime_api_key(row_dict)
        started = time.perf_counter()
        try:
            if provider == "gemini":
                if not plain_key:
                    result = {
                        "ok": False,
                        "provider": "gemini",
                        "model_name": model_name,
                        "latency_ms": 0,
                        "message": "Kunci API Google AI Studio (Gemini) belum diisi pada profil atau lingkungan server.",
                    }
                else:
                    _call_gemini(
                        model_name=model_name or DEFAULT_GEMINI_MODEL,
                        api_key=plain_key,
                        system_prompt="Jawab singkat satu kata: SIAP.",
                        user_prompt="Uji koneksi veriFAT.",
                        timeout_sec=min(timeout_sec, 15),
                        http_client=http_client,
                    )
                    result = {
                        "ok": True,
                        "provider": provider,
                        "model_name": model_name,
                        "latency_ms": int((time.perf_counter() - started) * 1000),
                        "message": f"Koneksi ke {provider} ({model_name}) berhasil diverifikasi.",
                    }
            elif provider == "ollama":
                _call_ollama(
                    base_url=base_url or DEFAULT_OLLAMA_BASE_URL,
                    model_name=model_name or DEFAULT_OLLAMA_MODEL,
                    system_prompt="Jawab singkat satu kata: SIAP.",
                    user_prompt="Uji koneksi veriFAT.",
                    timeout_sec=min(timeout_sec, 15),
                    http_client=http_client,
                )
                result = {
                    "ok": True,
                    "provider": provider,
                    "model_name": model_name,
                    "latency_ms": int((time.perf_counter() - started) * 1000),
                    "message": f"Koneksi ke {provider} ({model_name}) berhasil diverifikasi.",
                }
            else:
                raise ValueError("Penyedia LLM tidak dikenal.")
        except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
            result = {
                "ok": False,
                "provider": provider,
                "model_name": model_name,
                "latency_ms": int((time.perf_counter() - started) * 1000),
                "message": f"Koneksi ke penyedia {provider} belum berhasil ({type(exc).__name__}). Sistem otomatis memakai cadangan atau mode deterministik.",
            }

    updated = conn.execute(
        """
        UPDATE llm_provider_profiles
        SET last_test_ok = %s, last_test_at = NOW(), last_test_latency_ms = %s, last_test_message = %s
        WHERE company_id = %s AND profile_id = %s
        RETURNING last_test_at
        """,
        (bool(result["ok"]), int(result["latency_ms"]), str(result["message"]), company_id, profile_id),
    ).fetchone()
    tested_at = updated["last_test_at"] if updated else None
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="llm_profile",
        resource_id=profile_id,
        action="test",
        summary=f"Menguji koneksi profil LLM {row_dict['profile_name']}: {'berhasil' if result['ok'] else 'gagal'}.",
        metadata={"ok": bool(result["ok"]), "latency_ms": int(result["latency_ms"])},
    )
    return {
        "profile_id": profile_id,
        **result,
        "tested_at": tested_at.isoformat() if hasattr(tested_at, "isoformat") else tested_at,
    }


def reset_llm_profiles_to_deterministic(
    conn: Any,
    company_id: str,
    *,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    ensure_default_llm_profiles(conn, company_id)
    conn.execute(
        "UPDATE llm_provider_profiles SET role = 'standby', updated_at = NOW() WHERE company_id = %s AND role IN ('primary', 'fallback')",
        (company_id,),
    )
    conn.execute(
        """
        UPDATE llm_provider_profiles
        SET role = 'primary', updated_by = %s, updated_at = NOW()
        WHERE company_id = %s AND is_system_default = TRUE
        """,
        (actor, company_id),
    )
    _sync_primary_profile_to_legacy_config(conn, company_id, actor=actor)
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="llm_profile",
        resource_id="deterministic_default",
        action="reset",
        summary="Mengembalikan penyedia LLM aktif ke Mode Deterministik.",
        metadata={},
    )
    return list_llm_profiles(conn, company_id)


def _resolve_active_llm_chain(conn: Any, company_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT profile_id, company_id, profile_name, provider, model_name, api_key_enc,
               base_url, timeout_sec, max_daily_calls, role, is_system_default
        FROM llm_provider_profiles
        WHERE company_id = %s AND role IN ('primary', 'fallback')
        ORDER BY CASE role WHEN 'primary' THEN 0 ELSE 1 END
        """,
        (company_id,),
    ).fetchall()
    if rows:
        return [
            dict(r)
            for r in rows
            if str(r["provider"]) != "deterministic" and int(r.get("max_daily_calls", 0)) > 0
        ]
    legacy = _read_raw_config_row(conn, company_id)
    if str(legacy["provider"]) != "deterministic" and int(legacy.get("max_daily_calls", 0)) > 0:
        return [legacy]
    return []


_RETRYABLE_STATUS_CODES: frozenset[int] = frozenset({429, 500, 502, 503, 504})
_ROUTABLE_INTENTS: frozenset[str] = frozenset(
    {
        "cash_status",
        "cash_weekly",
        "ap_payables",
        "ar_receivables",
        "profit_loss",
        "cash_health",
        "detail",
        "switch_unit",
        "menu",
        "staff_help",
        "unknown",
    }
)
_JSON_OBJECT_RE = re.compile(r"\{.*\}", re.DOTALL)


def _retry_delay_seconds(
    resp: httpx.Response | None,
    attempt: int,
    *,
    fast_mode: bool = False,
) -> float:
    if fast_mode:
        return 0.0
    if resp is not None:
        raw_after = str(resp.headers.get("Retry-After") or "").strip()
        if raw_after:
            try:
                return min(max(float(raw_after), 0.1), 5.0)
            except ValueError:
                pass
    return min(0.8 * (2**attempt), 4.0)


def _gemini_generation_config(
    model_name: str,
    *,
    temperature: float = 0.1,
    max_output_tokens: int = 1536,
    response_mime_type: str | None = None,
) -> dict[str, Any]:
    cfg: dict[str, Any] = {
        "temperature": temperature,
        "maxOutputTokens": max_output_tokens,
    }
    if response_mime_type:
        cfg["responseMimeType"] = response_mime_type
    low_model = (model_name or "").strip().lower()
    if low_model.startswith("gemini-3"):
        cfg["thinkingConfig"] = {"thinkingLevel": "minimal"}
    elif low_model.startswith("gemini-2.5"):
        cfg["thinkingConfig"] = {"thinkingBudget": 0}
    return cfg


def _call_gemini(
    *,
    model_name: str,
    api_key: str,
    system_prompt: str,
    user_prompt: str,
    timeout_sec: int,
    http_client: httpx.Client | None = None,
    temperature: float = 0.1,
    max_output_tokens: int = 1536,
    response_mime_type: str | None = None,
) -> str:
    url = f"{GEMINI_API_ROOT}/{model_name}:generateContent"
    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
    body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": _gemini_generation_config(
            model_name,
            temperature=temperature,
            max_output_tokens=max_output_tokens,
            response_mime_type=response_mime_type,
        ),
    }
    fast_mode = http_client is not None
    effective_timeout = float(timeout_sec) if fast_mode else max(float(timeout_sec), 20.0)
    max_attempts = 3
    last_exc: Exception | None = None
    data: dict[str, Any] = {}
    for attempt in range(max_attempts):
        try:
            if http_client is not None:
                resp = http_client.post(url, headers=headers, json=body, timeout=effective_timeout)
            else:
                with httpx.Client(timeout=effective_timeout) as client:
                    resp = client.post(url, headers=headers, json=body)
            resp.raise_for_status()
            data = resp.json()
            break
        except httpx.HTTPStatusError as exc:
            last_exc = exc
            if attempt + 1 < max_attempts and exc.response.status_code in _RETRYABLE_STATUS_CODES:
                delay = _retry_delay_seconds(exc.response, attempt, fast_mode=fast_mode)
                if delay > 0:
                    time.sleep(delay)
                continue
            raise
        except httpx.TimeoutException as exc:
            last_exc = exc
            if attempt + 1 < max_attempts:
                delay = _retry_delay_seconds(None, attempt, fast_mode=fast_mode)
                if delay > 0:
                    time.sleep(delay)
                continue
            raise
    else:
        if last_exc is not None:
            raise last_exc

    candidates = data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    text = "".join(str(p.get("text") or "") for p in parts if not p.get("thought")).strip()
    if not text:
        raise ValueError("Respons Gemini kosong.")
    return text


def _call_ollama(
    *,
    base_url: str,
    model_name: str,
    system_prompt: str,
    user_prompt: str,
    timeout_sec: int,
    http_client: httpx.Client | None = None,
) -> str:
    url = f"{base_url.rstrip('/')}/v1/chat/completions"
    body = {
        "model": model_name,
        "temperature": 0.1,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if http_client is not None:
        resp = http_client.post(url, json=body, timeout=float(timeout_sec))
    else:
        with httpx.Client(timeout=float(timeout_sec)) as client:
            resp = client.post(url, json=body)
    resp.raise_for_status()
    data = resp.json()
    choices = data.get("choices") or []
    msg = (choices[0].get("message") or {}) if choices else {}
    text = str(msg.get("content") or "").strip()
    if not text:
        raise ValueError("Respons Ollama kosong.")
    return text


def _inline_schema_refs(schema: Any, defs: dict[str, Any]) -> Any:
    if isinstance(schema, list):
        return [_inline_schema_refs(item, defs) for item in schema]
    if not isinstance(schema, dict):
        return schema
    ref = schema.get("$ref")
    if isinstance(ref, str) and ref.startswith("#/$defs/"):
        target = defs.get(ref.removeprefix("#/$defs/"))
        if isinstance(target, dict):
            return _inline_schema_refs(target, defs)
    return {k: _inline_schema_refs(v, defs) for k, v in schema.items() if k != "$defs"}


def _clean_gemini_schema(schema: Any) -> Any:
    if isinstance(schema, dict) and isinstance(schema.get("$defs"), dict):
        schema = _inline_schema_refs(schema, schema["$defs"])
    if isinstance(schema, list):
        return [_clean_gemini_schema(item) for item in schema]
    if not isinstance(schema, dict):
        return schema
    if "anyOf" in schema and isinstance(schema["anyOf"], list):
        non_null = [s for s in schema["anyOf"] if not (isinstance(s, dict) and s.get("type") == "null")]
        has_null = len(non_null) < len(schema["anyOf"])
        if len(non_null) == 1:
            merged = _clean_gemini_schema(non_null[0])
            if isinstance(merged, dict):
                if has_null:
                    merged["nullable"] = True
                if "description" in schema and "description" not in merged:
                    merged["description"] = schema["description"]
                return merged
    cleaned: dict[str, Any] = {}
    for key, val in schema.items():
        if key in ("$schema", "additionalProperties", "title", "default"):
            continue
        if key == "properties" and isinstance(val, dict):
            cleaned[key] = {k: _clean_gemini_schema(v) for k, v in val.items()}
        elif key == "items":
            cleaned[key] = _clean_gemini_schema(val)
        else:
            cleaned[key] = val
    return cleaned


def _to_gemini_tool_declarations(tools: list[dict[str, Any]]) -> list[dict[str, Any]]:
    declarations: list[dict[str, Any]] = []
    for item in tools:
        decl: dict[str, Any] = {
            "name": str(item["name"]),
            "description": str(item.get("description") or ""),
        }
        params = item.get("parameters")
        if isinstance(params, dict):
            decl["parameters"] = _clean_gemini_schema(params)
        declarations.append(decl)
    return declarations


def _to_gemini_contents(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    contents: list[dict[str, Any]] = []
    known_fc_ids: set[str] = set()
    idx = 0
    while idx < len(messages):
        msg = messages[idx]
        role = str(msg.get("role") or "user")
        if role == "assistant":
            raw_parts = msg.get("raw_parts")
            if isinstance(raw_parts, list) and raw_parts and all(isinstance(p, dict) for p in raw_parts):
                contents.append({"role": "model", "parts": raw_parts})
                known_fc_ids = {
                    str(p["functionCall"]["id"])
                    for p in raw_parts
                    if isinstance(p.get("functionCall"), dict) and p["functionCall"].get("id")
                }
            else:
                parts: list[dict[str, Any]] = []
                text = str(msg.get("content") or "").strip()
                if text:
                    parts.append({"text": text})
                for tc in msg.get("tool_calls") or []:
                    args = tc.get("arguments")
                    if not isinstance(args, dict):
                        args = {}
                    parts.append({"functionCall": {"name": str(tc["name"]), "args": args}})
                if parts:
                    contents.append({"role": "model", "parts": parts})
                known_fc_ids = set()
            idx += 1
        elif role == "tool":
            # Gabungkan pesan alat berurutan ke satu giliran user sesuai protokol paralel Gemini.
            tool_parts: list[dict[str, Any]] = []
            while idx < len(messages) and str(messages[idx].get("role") or "user") == "tool":
                tmsg = messages[idx]
                payload = tmsg.get("content")
                if not isinstance(payload, dict):
                    payload = {"text": str(payload or "")}
                fr: dict[str, Any] = {
                    "name": str(tmsg.get("name") or "tool"),
                    "response": {"result": payload},
                }
                tc_id = str(tmsg.get("tool_call_id") or "").strip()
                if tc_id and tc_id in known_fc_ids:
                    fr["id"] = tc_id
                tool_parts.append({"functionResponse": fr})
                idx += 1
            contents.append({"role": "user", "parts": tool_parts})
            known_fc_ids = set()
        else:
            contents.append({"role": "user", "parts": [{"text": str(msg.get("content") or "")}]})
            known_fc_ids = set()
            idx += 1
    return contents


def _parse_tool_args_dict(raw_args: Any) -> dict[str, Any]:
    if raw_args is None:
        return {}
    if isinstance(raw_args, dict):
        return raw_args
    if isinstance(raw_args, str):
        stripped = raw_args.strip()
        if not stripped:
            return {}
        parsed = json.loads(stripped)
        if not isinstance(parsed, dict):
            raise TypeError("Argumen fungsi alat harus berbentuk objek JSON.")
        return parsed
    raise ValueError("Format argumen fungsi alat tidak sah.")


def _call_gemini_tools(
    *,
    model_name: str,
    api_key: str,
    system_prompt: str,
    messages: list[dict[str, Any]],
    tools: list[dict[str, Any]],
    timeout_sec: int,
    http_client: httpx.Client | None = None,
) -> tuple[str, list[dict[str, Any]], list[dict[str, Any]]]:
    url = f"{GEMINI_API_ROOT}/{model_name}:generateContent"
    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
    body: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": _to_gemini_contents(messages),
        "generationConfig": _gemini_generation_config(
            model_name,
            temperature=0.1,
            max_output_tokens=1536,
        ),
    }
    if tools:
        body["tools"] = [{"functionDeclarations": _to_gemini_tool_declarations(tools)}]
    fast_mode = http_client is not None
    effective_timeout = float(timeout_sec) if fast_mode else max(float(timeout_sec), 20.0)
    max_attempts = 3
    last_exc: Exception | None = None
    data: dict[str, Any] = {}
    for attempt in range(max_attempts):
        try:
            if http_client is not None:
                resp = http_client.post(url, headers=headers, json=body, timeout=effective_timeout)
            else:
                with httpx.Client(timeout=effective_timeout) as client:
                    resp = client.post(url, headers=headers, json=body)
            resp.raise_for_status()
            data = resp.json()
            break
        except httpx.HTTPStatusError as exc:
            last_exc = exc
            if attempt + 1 < max_attempts and exc.response.status_code in _RETRYABLE_STATUS_CODES:
                delay = _retry_delay_seconds(exc.response, attempt, fast_mode=fast_mode)
                if delay > 0:
                    time.sleep(delay)
                continue
            raise
        except httpx.TimeoutException as exc:
            last_exc = exc
            if attempt + 1 < max_attempts:
                delay = _retry_delay_seconds(None, attempt, fast_mode=fast_mode)
                if delay > 0:
                    time.sleep(delay)
                continue
            raise
    else:
        if last_exc is not None:
            raise last_exc
    candidates = data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    raw_parts = [p for p in parts if isinstance(p, dict)]
    text_parts: list[str] = []
    tool_calls: list[dict[str, Any]] = []
    for part in raw_parts:
        if part.get("thought"):
            continue
        if "functionCall" in part and isinstance(part["functionCall"], dict):
            fc = part["functionCall"]
            name = str(fc.get("name") or "").strip()
            if not name:
                raise ValueError("Nama functionCall Gemini kosong.")
            args = _parse_tool_args_dict(fc.get("args"))
            fc_id = str(fc.get("id") or "").strip()
            tool_calls.append(
                {
                    "id": fc_id or f"call_{uuid.uuid4().hex[:10]}",
                    "name": name,
                    "arguments": args,
                }
            )
        elif part.get("text"):
            text_parts.append(str(part["text"]))
    return "".join(text_parts).strip(), tool_calls, raw_parts


def _to_ollama_tool_messages(system_prompt: str, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    formatted: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for msg in messages:
        role = str(msg.get("role") or "user")
        if role == "assistant" and msg.get("tool_calls"):
            formatted.append(
                {
                    "role": "assistant",
                    "content": str(msg.get("content") or ""),
                    "tool_calls": [
                        {
                            "id": str(tc.get("id") or f"call_{uuid.uuid4().hex[:10]}"),
                            "type": "function",
                            "function": {
                                "name": str(tc["name"]),
                                "arguments": json.dumps(tc.get("arguments") or {}, ensure_ascii=False),
                            },
                        }
                        for tc in msg["tool_calls"]
                    ],
                }
            )
        elif role == "tool":
            raw_content = msg.get("content")
            content_str = (
                raw_content
                if isinstance(raw_content, str)
                else json.dumps(raw_content, ensure_ascii=False)
            )
            formatted.append(
                {
                    "role": "tool",
                    "tool_call_id": str(msg.get("tool_call_id") or ""),
                    "name": str(msg.get("name") or ""),
                    "content": content_str,
                }
            )
        else:
            formatted.append({"role": role, "content": str(msg.get("content") or "")})
    return formatted


def _call_ollama_tools(
    *,
    base_url: str,
    model_name: str,
    system_prompt: str,
    messages: list[dict[str, Any]],
    tools: list[dict[str, Any]],
    timeout_sec: int,
    http_client: httpx.Client | None = None,
) -> tuple[str, list[dict[str, Any]]]:
    url = f"{base_url.rstrip('/')}/v1/chat/completions"
    body: dict[str, Any] = {
        "model": model_name,
        "temperature": 0.1,
        "messages": _to_ollama_tool_messages(system_prompt, messages),
    }
    if tools:
        body["tools"] = [
            {
                "type": "function",
                "function": {
                    "name": str(item["name"]),
                    "description": str(item.get("description") or ""),
                    "parameters": item.get("parameters") or {"type": "object", "properties": {}},
                },
            }
            for item in tools
        ]
    if http_client is not None:
        resp = http_client.post(url, json=body, timeout=float(timeout_sec))
    else:
        with httpx.Client(timeout=float(timeout_sec)) as client:
            resp = client.post(url, json=body)
    resp.raise_for_status()
    data = resp.json()
    choices = data.get("choices") or []
    msg = (choices[0].get("message") or {}) if choices else {}
    text = str(msg.get("content") or "").strip()
    tool_calls: list[dict[str, Any]] = []
    for raw_tc in msg.get("tool_calls") or []:
        if not isinstance(raw_tc, dict):
            continue
        fn = raw_tc.get("function") or {}
        name = str(fn.get("name") or "").strip()
        if not name:
            raise ValueError("Nama tool_call Ollama kosong.")
        args = _parse_tool_args_dict(fn.get("arguments"))
        tool_calls.append(
            {
                "id": str(raw_tc.get("id") or f"call_{uuid.uuid4().hex[:10]}"),
                "name": name,
                "arguments": args,
            }
        )
    return text, tool_calls


def call_llm_with_tools(
    conn: Any,
    company_id: str,
    *,
    system_prompt: str,
    messages: list[dict[str, Any]],
    tools: list[dict[str, Any]],
    http_client: httpx.Client | None = None,
    entity_id: str | None = None,
    graph_name: str = "investigation_graph",
    source_sha256: str | None = None,
    channel: str = "web",
    defer_text_trace: bool = False,
) -> dict[str, Any]:
    """Memanggil penyedia LLM aktif dengan native tool-calling, kuota WIB, trace, dan fallback aman."""
    chain = _resolve_active_llm_chain(conn, company_id)
    if not chain:
        return {
            "mode": "deterministic",
            "provider": "deterministic",
            "model_name": "deterministic",
            "text": "",
            "tool_calls": [],
            "fallback_used": False,
            "reason": "configured_deterministic",
        }

    prompt_tokens = estimate_tokens(system_prompt) + estimate_tokens(
        json.dumps(messages, ensure_ascii=False, default=str)
    )
    last_reason = "no_provider"
    for idx, row in enumerate(chain):
        provider = str(row["provider"])
        timeout_sec = int(row.get("timeout_sec") or 15)
        model_name = str(row.get("model_name") or DEFAULT_GEMINI_MODEL)
        max_daily_calls = int(row.get("max_daily_calls") or 0)
        quota_ok, _, _ = check_daily_llm_quota(conn, company_id, max_daily_calls)
        if not quota_ok:
            last_reason = "daily_quota_exceeded"
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                channel=channel,
                provider=provider,
                model_name=model_name,
                graph_name=graph_name,
                prompt_tokens_est=prompt_tokens,
                audit_passed=True,
                fallback_used=True,
                error_code="daily_quota_exceeded",
                source_sha256=source_sha256,
            )
            continue

        started = time.perf_counter()
        try:
            raw_parts: list[dict[str, Any]] | None = None
            if provider == "gemini":
                api_key, _ = _resolve_runtime_api_key(row)
                if not api_key:
                    raise ValueError("Kunci API Gemini belum tersedia.")
                text, tool_calls, raw_parts = _call_gemini_tools(
                    model_name=model_name,
                    api_key=api_key,
                    system_prompt=system_prompt,
                    messages=messages,
                    tools=tools,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                )
            elif provider == "ollama":
                text, tool_calls = _call_ollama_tools(
                    base_url=str(row.get("base_url") or DEFAULT_OLLAMA_BASE_URL),
                    model_name=model_name,
                    system_prompt=system_prompt,
                    messages=messages,
                    tools=tools,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                )
            else:
                raise ValueError("Penyedia LLM tidak didukung.")

            if not text and not tool_calls:
                raise ValueError("Respons tool-calling LLM kosong.")

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            completion_tokens = estimate_tokens(text) + estimate_tokens(
                json.dumps(tool_calls, ensure_ascii=False, default=str)
            )
            if tool_calls or not defer_text_trace:
                record_llm_trace(
                    conn,
                    company_id=company_id,
                    entity_id=entity_id,
                    channel=channel,
                    provider=provider,
                    model_name=model_name,
                    graph_name=graph_name,
                    latency_ms=elapsed_ms,
                    prompt_tokens_est=prompt_tokens,
                    completion_tokens_est=completion_tokens,
                    audit_passed=True,
                    fallback_used=idx > 0,
                    error_code="",
                    source_sha256=source_sha256,
                )
            return {
                "mode": provider,
                "provider": provider,
                "model_name": model_name,
                "text": text,
                "tool_calls": tool_calls,
                "raw_parts": raw_parts,
                "fallback_used": idx > 0,
                "reason": "ok" if idx == 0 else "fallback_provider",
                "latency_ms": elapsed_ms,
                "prompt_tokens_est": prompt_tokens,
                "completion_tokens_est": completion_tokens,
            }
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            last_reason = type(exc).__name__
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                channel=channel,
                provider=provider,
                model_name=model_name,
                graph_name=graph_name,
                latency_ms=elapsed_ms,
                prompt_tokens_est=prompt_tokens,
                audit_passed=True,
                fallback_used=True,
                error_code=last_reason,
                source_sha256=source_sha256,
            )
            continue

    return {
        "mode": "deterministic",
        "provider": "deterministic",
        "model_name": "deterministic",
        "text": "",
        "tool_calls": [],
        "fallback_used": True,
        "reason": last_reason,
    }


def test_llm_connection(
    conn: Any,
    company_id: str,
    *,
    override: dict[str, Any] | None = None,
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Menguji koneksi penyedia LLM secara nyata dengan timeout aman tanpa membocorkan kunci API."""
    row = _read_raw_config_row(conn, company_id)
    override = override or {}
    provider = str(override.get("provider") or row["provider"]).strip().lower()
    model_name = str(override.get("model_name") or row["model_name"]).strip()
    base_url = str(override.get("base_url") or row.get("base_url") or "").strip().rstrip("/")
    timeout_sec = int(override.get("timeout_sec") or row["timeout_sec"] or 15)

    if provider == "deterministic":
        return {
            "ok": True,
            "provider": "deterministic",
            "model_name": "deterministic",
            "latency_ms": 0,
            "message": "Mode deterministik aktif tanpa panggilan LLM eksternal.",
        }

    plain_key = str(override.get("api_key") or "").strip()
    if not plain_key:
        plain_key, _ = _resolve_runtime_api_key({**row, "provider": provider})

    started = time.perf_counter()
    try:
        if provider == "gemini":
            if not plain_key:
                return {
                    "ok": False,
                    "provider": "gemini",
                    "model_name": model_name,
                    "latency_ms": 0,
                    "message": "Kunci API Google AI Studio (Gemini) belum diisi pada konfigurasi atau lingkungan server.",
                }
            _call_gemini(
                model_name=model_name or DEFAULT_GEMINI_MODEL,
                api_key=plain_key,
                system_prompt="Jawab singkat satu kata: SIAP.",
                user_prompt="Uji koneksi veriFAT.",
                timeout_sec=min(timeout_sec, 15),
                http_client=http_client,
            )
        elif provider == "ollama":
            target_url = base_url or DEFAULT_OLLAMA_BASE_URL
            _call_ollama(
                base_url=target_url,
                model_name=model_name or DEFAULT_OLLAMA_MODEL,
                system_prompt="Jawab singkat satu kata: SIAP.",
                user_prompt="Uji koneksi veriFAT.",
                timeout_sec=min(timeout_sec, 15),
                http_client=http_client,
            )
        else:
            raise ValueError("Penyedia LLM tidak dikenal.")
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
        elapsed = int((time.perf_counter() - started) * 1000)
        return {
            "ok": False,
            "provider": provider,
            "model_name": model_name,
            "latency_ms": elapsed,
            "message": f"Koneksi ke penyedia {provider} belum berhasil ({type(exc).__name__}). Sistem otomatis memakai mode deterministik.",
        }

    elapsed = int((time.perf_counter() - started) * 1000)
    return {
        "ok": True,
        "provider": provider,
        "model_name": model_name,
        "latency_ms": elapsed,
        "message": f"Koneksi ke {provider} ({model_name}) berhasil diverifikasi.",
    }


def generate_audited_text(
    conn: Any,
    company_id: str,
    *,
    prompt: str,
    deterministic_fallback: str,
    allowed_numbers: Iterable[Decimal | str | int | float],
    channel: str = "web",
    http_client: httpx.Client | None = None,
    system_instruction_extra: str = "",
    approved_context_numbers: Iterable[Decimal | str | int | float] | None = None,
    entity_id: str | None = None,
    graph_name: str = "fast_path",
    source_sha256: str | None = None,
    steps: list[dict[str, Any]] | None = None,
    soft_flag_unverified: bool = False,
) -> dict[str, Any]:
    """Menyusun narasi teraudit lewat LLM pilihan dengan kuota WIB, trace, dan fallback deterministik."""
    safe_fallback = sanitize_llm_output(deterministic_fallback, channel=channel)
    verdict = inspect_user_input(prompt, check_pii=True)
    if not verdict.allowed:
        record_llm_trace(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            channel=channel,
            provider="deterministic",
            graph_name=graph_name,
            audit_passed=False,
            fallback_used=True,
            error_code=verdict.category,
            source_sha256=source_sha256,
            steps=steps,
        )
        return {
            "text": safe_fallback,
            "mode": "deterministic",
            "fallback_used": True,
            "reason": verdict.category,
        }

    chain = _resolve_active_llm_chain(conn, company_id)
    if not chain:
        return {
            "text": safe_fallback,
            "mode": "deterministic",
            "fallback_used": False,
            "reason": "configured_deterministic",
        }

    system_prompt = build_base_system_prompt(extra_instruction=system_instruction_extra)
    prompt_tokens = estimate_tokens(system_prompt) + estimate_tokens(verdict.normalized_text)

    last_reason = "no_provider"
    for idx, row in enumerate(chain):
        provider = str(row["provider"])
        timeout_sec = int(row.get("timeout_sec") or 15)
        model_name = str(row.get("model_name") or DEFAULT_GEMINI_MODEL)
        max_daily_calls = int(row.get("max_daily_calls") or 0)
        quota_ok, _, _ = check_daily_llm_quota(conn, company_id, max_daily_calls)
        if not quota_ok:
            last_reason = "daily_quota_exceeded"
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                channel=channel,
                provider=provider,
                model_name=model_name,
                graph_name=graph_name,
                prompt_tokens_est=prompt_tokens,
                audit_passed=True,
                fallback_used=True,
                error_code="daily_quota_exceeded",
                source_sha256=source_sha256,
                steps=steps,
            )
            continue

        started = time.perf_counter()
        raw_text = ""
        try:
            if provider == "gemini":
                api_key, _ = _resolve_runtime_api_key(row)
                if not api_key:
                    raise ValueError("Kunci API Gemini belum tersedia.")
                raw_text = _call_gemini(
                    model_name=model_name,
                    api_key=api_key,
                    system_prompt=system_prompt,
                    user_prompt=verdict.normalized_text,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                    max_output_tokens=1536,
                )
            elif provider == "ollama":
                raw_text = _call_ollama(
                    base_url=str(row.get("base_url") or DEFAULT_OLLAMA_BASE_URL),
                    model_name=model_name,
                    system_prompt=system_prompt,
                    user_prompt=verdict.normalized_text,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                )
            else:
                raise ValueError("Penyedia LLM tidak didukung.")

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            completion_tokens = estimate_tokens(raw_text)
            cleaned = sanitize_llm_output(raw_text, channel=channel)
            audit_res = (
                audit_numbers_detailed(
                    cleaned,
                    allowed_numbers,
                    approved_context_numbers=approved_context_numbers,
                )
                if cleaned
                else NumberAuditResult(False, ())
            )
            if not cleaned or not audit_res.passed:
                if cleaned and soft_flag_unverified:
                    soft_err = build_audit_failure_code(audit_res.rejected_tokens).replace(
                        "audit_failed", "audit_soft_flagged", 1
                    )[:80]
                    LOG.warning(
                        "Audit angka estimasi diberi catatan kaki (%s) entitas=%s kanal=%s",
                        soft_err,
                        entity_id or "",
                        channel,
                    )
                    soft_steps = list(steps or [])
                    soft_steps.append(
                        {
                            "step_index": len(soft_steps),
                            "node": "audit_numbers",
                            "tool_name": "security_guard",
                            "entity_id": entity_id or "",
                            "latency_ms": 0,
                            "status": "error",
                            "error_code": soft_err,
                        }
                    )
                    record_llm_trace(
                        conn,
                        company_id=company_id,
                        entity_id=entity_id,
                        channel=channel,
                        provider=provider,
                        model_name=model_name,
                        graph_name=graph_name,
                        latency_ms=elapsed_ms,
                        prompt_tokens_est=prompt_tokens,
                        completion_tokens_est=completion_tokens,
                        audit_passed=False,
                        fallback_used=False,
                        error_code="audit_soft_flagged",
                        source_sha256=source_sha256,
                        steps=soft_steps,
                    )
                    return {
                        "text": apply_estimate_footnote(cleaned),
                        "mode": provider,
                        "fallback_used": idx > 0,
                        "reason": "audit_soft_flagged",
                    }
                last_reason = "audit_failed"
                step_err = build_audit_failure_code(audit_res.rejected_tokens)
                LOG.warning(
                    "Audit angka gagal (%s) entitas=%s kanal=%s",
                    step_err,
                    entity_id or "",
                    channel,
                )
                fail_steps = list(steps or [])
                fail_steps.append(
                    {
                        "step_index": len(fail_steps),
                        "node": "audit_numbers",
                        "tool_name": "security_guard",
                        "entity_id": entity_id or "",
                        "latency_ms": 0,
                        "status": "error",
                        "error_code": step_err,
                    }
                )
                record_llm_trace(
                    conn,
                    company_id=company_id,
                    entity_id=entity_id,
                    channel=channel,
                    provider=provider,
                    model_name=model_name,
                    graph_name=graph_name,
                    latency_ms=elapsed_ms,
                    prompt_tokens_est=prompt_tokens,
                    completion_tokens_est=completion_tokens,
                    audit_passed=False,
                    fallback_used=True,
                    error_code="audit_failed",
                    source_sha256=source_sha256,
                    steps=fail_steps,
                )
                continue

            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                channel=channel,
                provider=provider,
                model_name=model_name,
                graph_name=graph_name,
                latency_ms=elapsed_ms,
                prompt_tokens_est=prompt_tokens,
                completion_tokens_est=completion_tokens,
                audit_passed=True,
                fallback_used=idx > 0,
                error_code="",
                source_sha256=source_sha256,
                steps=steps,
            )
            return {
                "text": cleaned,
                "mode": provider,
                "fallback_used": idx > 0,
                "reason": "ok" if idx == 0 else "fallback_provider",
            }
        except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            last_reason = type(exc).__name__
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=entity_id,
                channel=channel,
                provider=provider,
                model_name=model_name,
                graph_name=graph_name,
                latency_ms=elapsed_ms,
                prompt_tokens_est=prompt_tokens,
                completion_tokens_est=estimate_tokens(raw_text),
                audit_passed=not raw_text,
                fallback_used=True,
                error_code=last_reason,
                source_sha256=source_sha256,
                steps=steps,
            )
            continue

    return {
        "text": safe_fallback,
        "mode": "deterministic",
        "fallback_used": True,
        "reason": last_reason,
    }


def route_freeform_intent(
    conn: Any,
    company_id: str,
    *,
    message: str,
    allowed_entities: list[str],
    unit_labels: dict[str, str],
    active_entity_id: str,
    active_period_id: str,
    last_data_intent: str = "",
    http_client: httpx.Client | None = None,
    channel: str = "whatsapp",
    graph_name: str = "fast_path",
) -> dict[str, Any] | None:
    """Lapis 2 LLM Router: memetakan pertanyaan bahasa bebas ke intent kanonik JSON tervalidasi."""
    verdict = inspect_user_input(message, check_pii=True)
    if not verdict.allowed:
        return None

    chain = _resolve_active_llm_chain(conn, company_id)
    if not chain:
        return None

    units_desc = ", ".join(f"{eid}={unit_labels.get(eid, eid)}" for eid in allowed_entities)
    system_prompt = build_intent_router_system_prompt(
        units_desc=units_desc,
        active_entity_id=active_entity_id,
        active_period_id=active_period_id,
    )
    user_prompt = (
        f"Konteks topik terakhir: {last_data_intent or 'belum ada'}.\n"
        f"Pesan pengguna: {verdict.normalized_text}"
    )
    prompt_tokens = estimate_tokens(system_prompt) + estimate_tokens(user_prompt)

    parsed: dict[str, Any] | None = None
    provider = ""
    for idx, row in enumerate(chain):
        cand_provider = str(row["provider"])
        timeout_sec = int(row.get("timeout_sec") or 15)
        model_name = str(row.get("model_name") or DEFAULT_GEMINI_MODEL)
        max_daily_calls = int(row.get("max_daily_calls") or 0)
        quota_ok, _, _ = check_daily_llm_quota(conn, company_id, max_daily_calls)
        if not quota_ok:
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=active_entity_id,
                channel=channel,
                provider=cand_provider,
                model_name=model_name,
                graph_name=graph_name,
                prompt_tokens_est=prompt_tokens,
                audit_passed=True,
                fallback_used=True,
                error_code="daily_quota_exceeded",
            )
            continue

        started = time.perf_counter()
        raw_text = ""
        try:
            if cand_provider == "gemini":
                api_key, _ = _resolve_runtime_api_key(row)
                if not api_key:
                    continue
                raw_text = _call_gemini(
                    model_name=model_name,
                    api_key=api_key,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                    temperature=0.0,
                    max_output_tokens=220,
                    response_mime_type="application/json",
                )
            elif cand_provider == "ollama":
                raw_text = _call_ollama(
                    base_url=str(row.get("base_url") or DEFAULT_OLLAMA_BASE_URL),
                    model_name=model_name,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    timeout_sec=timeout_sec,
                    http_client=http_client,
                )
            else:
                continue

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            match = _JSON_OBJECT_RE.search(raw_text)
            cand_parsed = json.loads(match.group(0) if match else raw_text)
            if isinstance(cand_parsed, dict):
                record_llm_trace(
                    conn,
                    company_id=company_id,
                    entity_id=active_entity_id,
                    channel=channel,
                    provider=cand_provider,
                    model_name=model_name,
                    graph_name=graph_name,
                    latency_ms=elapsed_ms,
                    prompt_tokens_est=prompt_tokens,
                    completion_tokens_est=estimate_tokens(raw_text),
                    audit_passed=True,
                    fallback_used=idx > 0,
                )
                parsed = cand_parsed
                provider = cand_provider
                break
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=active_entity_id,
                channel=channel,
                provider=cand_provider,
                model_name=model_name,
                graph_name=graph_name,
                latency_ms=elapsed_ms,
                prompt_tokens_est=prompt_tokens,
                completion_tokens_est=estimate_tokens(raw_text),
                audit_passed=False,
                fallback_used=True,
                error_code="invalid_router_json",
            )
        except (httpx.HTTPError, ValueError, KeyError, IndexError, json.JSONDecodeError) as exc:
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            record_llm_trace(
                conn,
                company_id=company_id,
                entity_id=active_entity_id,
                channel=channel,
                provider=cand_provider,
                model_name=model_name,
                graph_name=graph_name,
                latency_ms=elapsed_ms,
                prompt_tokens_est=prompt_tokens,
                completion_tokens_est=estimate_tokens(raw_text),
                audit_passed=True,
                fallback_used=True,
                error_code=type(exc).__name__,
            )
            continue

    if parsed is None:
        return None

    intent = str(parsed.get("intent") or "unknown").strip()
    if intent not in _ROUTABLE_INTENTS or intent == "unknown":
        return None

    raw_entity = str(parsed.get("entity_id") or "").strip()
    entity_id = raw_entity if raw_entity in allowed_entities else active_entity_id

    raw_period = str(parsed.get("period_id") or "").strip()
    period_id = raw_period if re.fullmatch(r"20\d{2}-(0[1-9]|1[0-2])", raw_period) else None

    raw_cycle = str(parsed.get("cycle") or "").strip().lower()
    cycle = raw_cycle if raw_cycle in ("monthly", "quarterly", "annual") else None

    raw_section = str(parsed.get("report_section") or "").strip()
    report_section = raw_section if raw_section in REPORT_SECTIONS else ""

    raw_sub = str(parsed.get("sub_filter") or "").strip().lower()
    sub_filter = raw_sub if raw_sub in ("overdue", "urgent", "explain") else ""

    return {
        "intent": intent,
        "entity_id": entity_id,
        "period_id": period_id,
        "cycle": cycle,
        "report_section": report_section,
        "sub_filter": sub_filter,
        "detail": bool(parsed.get("detail", False)),
        "analytical": bool(parsed.get("analytical", False)),
        "provider": provider,
    }
