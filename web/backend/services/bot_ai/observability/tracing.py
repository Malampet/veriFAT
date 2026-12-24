"""Pencatatan jejak panggilan LLM tersamarkan dan penegakan kuota harian berbasis hari WIB."""

from __future__ import annotations

import json
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from engine.pii_guard import find_pii_violations

LOG = logging.getLogger(__name__)
WIB_TZ = timezone(timedelta(hours=7))
_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
_ALLOWED_STEP_STATUSES = frozenset({"ok", "error", "blocked", "skipped"})


def _sanitize_trace_steps(steps: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    """Menyimpan hanya kolom metadata langkah tanpa prompt, balasan, maupun PII."""
    if not steps:
        return []
    cleaned: list[dict[str, Any]] = []
    for idx, raw in enumerate(steps[:30]):
        if not isinstance(raw, dict):
            continue
        raw_status = str(raw.get("status") or "ok").strip().lower()
        status = raw_status if raw_status in _ALLOWED_STEP_STATUSES else "ok"
        node = str(raw.get("node") or "")[:64].strip()
        tool_name = str(raw.get("tool_name") or "")[:64].strip()
        entity_id = str(raw.get("entity_id") or "")[:96].strip()
        error_code = _sanitize_error_code(str(raw.get("error_code") or ""))
        if find_pii_violations(node):
            node = "sanitized_node"
        if find_pii_violations(tool_name):
            tool_name = "sanitized_tool"
        if find_pii_violations(entity_id):
            entity_id = "sanitized_entity"
        try:
            step_idx = max(0, int(raw.get("step_index", idx)))
        except (TypeError, ValueError):
            step_idx = idx
        try:
            lat = max(0, int(raw.get("latency_ms", 0)))
        except (TypeError, ValueError):
            lat = 0
        cleaned.append(
            {
                "step_index": step_idx,
                "node": node,
                "tool_name": tool_name,
                "entity_id": entity_id,
                "latency_ms": lat,
                "status": status,
                "error_code": error_code,
            }
        )
    return cleaned


def _wib_day_bounds(now_utc: datetime | None = None) -> tuple[datetime, datetime]:
    ref = now_utc.astimezone(WIB_TZ) if now_utc is not None else datetime.now(WIB_TZ)
    start_wib = ref.replace(hour=0, minute=0, second=0, microsecond=0)
    end_wib = start_wib + timedelta(days=1)
    return start_wib, end_wib


def estimate_tokens(text: str) -> int:
    """Memperkirakan jumlah token dari panjang karakter teks masukan atau keluaran."""
    clean = str(text or "")
    if not clean:
        return 0
    return max(1, (len(clean) + 3) // 4)


def count_today_llm_calls(
    conn: Any,
    company_id: str,
    *,
    now_utc: datetime | None = None,
) -> int:
    """Menghitung jumlah panggilan penyedia LLM hari ini menurut batas tanggal WIB (UTC+7)."""
    start_wib, end_wib = _wib_day_bounds(now_utc)
    row = conn.execute(
        """
        SELECT COUNT(*) AS cnt
        FROM llm_trace_logs
        WHERE company_id = %s
          AND created_at >= %s
          AND created_at < %s
          AND provider <> 'deterministic'
          AND error_code <> 'daily_quota_exceeded'
        """,
        (company_id, start_wib, end_wib),
    ).fetchone()
    return int(row["cnt"]) if row else 0


def check_daily_llm_quota(
    conn: Any,
    company_id: str,
    max_daily_calls: int,
    *,
    now_utc: datetime | None = None,
) -> tuple[bool, int, int]:
    """Memeriksa kuota harian panggilan LLM dan mengembalikan (diizinkan, terpakai, batas)."""
    limit = int(max_daily_calls)
    used_today = count_today_llm_calls(conn, company_id, now_utc=now_utc)
    if limit <= 0 or used_today >= limit:
        return False, used_today, limit
    return True, used_today, limit


def _sanitize_error_code(error_code: str) -> str:
    clean = str(error_code or "").strip()[:80]
    if not clean:
        return ""
    if find_pii_violations(clean):
        return "sanitized_error"
    return clean


def record_llm_trace(
    conn: Any,
    *,
    company_id: str,
    entity_id: str | None = None,
    channel: str = "whatsapp",
    provider: str,
    model_name: str = "",
    graph_name: str = "fast_path",
    latency_ms: int = 0,
    prompt_tokens_est: int = 0,
    completion_tokens_est: int = 0,
    audit_passed: bool = True,
    fallback_used: bool = False,
    error_code: str = "",
    source_sha256: str | None = None,
    steps: list[dict[str, Any]] | None = None,
) -> str | None:
    """Mencatat metadata panggilan LLM tanpa menyimpan prompt, balasan, kunci API, maupun PII."""
    trace_id = f"trc_{uuid.uuid4().hex[:20]}"
    safe_sha = str(source_sha256).strip().lower() if source_sha256 else None
    if safe_sha and not _SHA256_RE.fullmatch(safe_sha):
        safe_sha = None
    safe_error = _sanitize_error_code(error_code)
    safe_steps = _sanitize_trace_steps(steps)
    params = (
        trace_id,
        str(company_id)[:96],
        str(entity_id)[:96] if entity_id else None,
        str(channel or "whatsapp")[:32],
        str(provider or "deterministic")[:32],
        str(model_name or "")[:100],
        str(graph_name or "fast_path")[:64],
        max(0, int(latency_ms)),
        max(0, int(prompt_tokens_est)),
        max(0, int(completion_tokens_est)),
        bool(audit_passed),
        bool(fallback_used),
        safe_error,
        safe_sha,
        json.dumps(safe_steps, ensure_ascii=False),
    )
    sql = """
        INSERT INTO llm_trace_logs (
            trace_id, company_id, entity_id, channel, provider, model_name,
            graph_name, latency_ms, prompt_tokens_est, completion_tokens_est,
            audit_passed, fallback_used, error_code, source_sha256, steps_json, created_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, NOW())
    """
    try:
        # Gunakan savepoint agar kegagalan penulisan log tidak membatalkan transaksi bisnis utama.
        if hasattr(conn, "transaction"):
            with conn.transaction():
                conn.execute(sql, params)
        else:
            conn.execute(sql, params)
        return trace_id
    except Exception:  # noqa: BLE001 - tracing must never break primary financial response
        LOG.warning("Gagal mencatat llm_trace_logs untuk company_id=%s.", company_id)
        return None


def _resolve_active_daily_limit(conn: Any, company_id: str) -> int:
    row = conn.execute(
        """
        SELECT provider, max_daily_calls
        FROM llm_provider_profiles
        WHERE company_id = %s AND role = 'primary'
        LIMIT 1
        """,
        (company_id,),
    ).fetchone()
    if row:
        return 0 if str(row["provider"]) == "deterministic" else int(row.get("max_daily_calls") or 0)
    legacy = conn.execute(
        "SELECT provider, max_daily_calls FROM llm_provider_configs WHERE company_id = %s",
        (company_id,),
    ).fetchone()
    if legacy:
        return 0 if str(legacy["provider"]) == "deterministic" else int(legacy.get("max_daily_calls") or 0)
    return 0


def list_llm_traces(
    conn: Any,
    company_id: str,
    *,
    limit: int = 50,
) -> dict[str, Any]:
    """Mengembalikan ringkasan kuota WIB, metrik audit, dan jejak panggilan LLM terbaru."""
    capped = max(1, min(int(limit), 200))
    daily_limit = _resolve_active_daily_limit(conn, company_id)
    used_today = count_today_llm_calls(conn, company_id)
    remaining = max(0, daily_limit - used_today) if daily_limit > 0 else 0
    quota_allowed = daily_limit > 0 and used_today < daily_limit

    rows = conn.execute(
        """
        SELECT trace_id, company_id, entity_id, channel, provider, model_name,
               graph_name, latency_ms, prompt_tokens_est, completion_tokens_est,
               audit_passed, fallback_used, error_code, source_sha256, steps_json, created_at
        FROM llm_trace_logs
        WHERE company_id = %s
        ORDER BY created_at DESC, trace_id DESC
        LIMIT %s
        """,
        (company_id, capped),
    ).fetchall()

    traces: list[dict[str, Any]] = []
    audit_pass_count = 0
    fallback_count = 0
    latency_sum = 0
    for r in rows:
        passed = bool(r["audit_passed"])
        fb = bool(r["fallback_used"])
        lat = int(r["latency_ms"] or 0)
        if passed:
            audit_pass_count += 1
        if fb:
            fallback_count += 1
        latency_sum += lat
        created = r["created_at"]
        traces.append(
            {
                "trace_id": str(r["trace_id"]),
                "company_id": str(r["company_id"]),
                "entity_id": str(r["entity_id"]) if r.get("entity_id") else None,
                "channel": str(r["channel"]),
                "provider": str(r["provider"]),
                "model_name": str(r["model_name"] or ""),
                "graph_name": str(r["graph_name"] or "fast_path"),
                "latency_ms": lat,
                "prompt_tokens_est": int(r["prompt_tokens_est"] or 0),
                "completion_tokens_est": int(r["completion_tokens_est"] or 0),
                "audit_passed": passed,
                "fallback_used": fb,
                "error_code": str(r["error_code"] or ""),
                "source_sha256": str(r["source_sha256"]) if r.get("source_sha256") else None,
                "steps": _sanitize_trace_steps(r.get("steps_json") if isinstance(r.get("steps_json"), list) else []),
                "created_at": created.isoformat() if hasattr(created, "isoformat") else str(created),
            }
        )

    total = len(traces)
    audit_pass_rate = round((audit_pass_count / total) * 100, 2) if total else 100.0
    fallback_rate = round((fallback_count / total) * 100, 2) if total else 0.0
    avg_latency_ms = round(latency_sum / total, 2) if total else 0.0

    return {
        "company_id": company_id,
        "quota": {
            "timezone": "Asia/Jakarta",
            "used_today": used_today,
            "daily_limit": daily_limit,
            "remaining": remaining,
            "allowed": quota_allowed,
        },
        "summary": {
            "total_traces": total,
            "audit_pass_rate_pct": audit_pass_rate,
            "fallback_rate_pct": fallback_rate,
            "avg_latency_ms": avg_latency_ms,
        },
        "traces": traces,
    }
