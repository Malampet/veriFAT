"""Adapter klien HTTP ringan untuk Gemini API dan penyedia OpenAI-compatible lokal."""
from dataclasses import dataclass
from datetime import date
import json
import os
import sqlite3
import threading
from typing import Any, Sequence

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None  # type: ignore[assignment]


class LLMError(RuntimeError):
    """Galat aman saat memanggil penyedia LLM."""


class QuotaExceededError(LLMError):
    """Kuota panggilan LLM harian telah tercapai."""


@dataclass(frozen=True)
class ToolCall:
    name: str
    args: dict[str, Any]


@dataclass(frozen=True)
class LLMResponse:
    text: str
    tool_calls: tuple[ToolCall, ...] = ()
    raw_status: int = 200


@dataclass(frozen=True)
class LLMConfig:
    enabled: bool = False
    provider: str = "gemini"
    model: str = "gemini-3.5-flash-lite"
    api_key: str = ""
    base_url: str = ""
    timeout_sec: float = 8.0
    max_daily_calls: int = 200
    mode: str = "router"

    @classmethod
    def from_env(cls) -> "LLMConfig":
        enabled = os.environ.get("VERIFAT_BOT_LLM_ENABLED", "0").strip() == "1"
        provider = os.environ.get("VERIFAT_BOT_LLM_PROVIDER", "gemini").strip().lower() or "gemini"
        model = os.environ.get("VERIFAT_BOT_LLM_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
        api_key = os.environ.get("VERIFAT_BOT_LLM_API_KEY", "").strip()
        base_url = os.environ.get("VERIFAT_BOT_LLM_BASE_URL", "").strip()
        timeout_raw = os.environ.get("VERIFAT_BOT_LLM_TIMEOUT_SEC", "8").strip()
        quota_raw = os.environ.get("VERIFAT_BOT_LLM_MAX_DAILY_CALLS", "200").strip()
        mode = os.environ.get("VERIFAT_BOT_LLM_MODE", "router").strip().lower() or "router"
        if mode not in ("router", "analyst"):
            mode = "router"
        try:
            timeout_sec = max(1.0, min(float(timeout_raw), 30.0))
        except ValueError:
            timeout_sec = 8.0
        try:
            max_daily_calls = max(1, int(quota_raw))
        except ValueError:
            max_daily_calls = 200
        return cls(
            enabled=enabled,
            provider=provider,
            model=model,
            api_key=api_key,
            base_url=base_url,
            timeout_sec=timeout_sec,
            max_daily_calls=max_daily_calls,
            mode=mode,
        )

    def resolved_base_url(self) -> str:
        if self.base_url:
            return self.base_url.rstrip("/")
        if self.provider == "openai_compat":
            return "http://127.0.0.1:11434/v1"
        return "https://generativelanguage.googleapis.com/v1beta"


class DailyQuotaStore:
    """Penghitung kuota panggilan LLM harian berbasis SQLite."""

    def __init__(self, db_or_path):
        self._conn = db_or_path if isinstance(db_or_path, sqlite3.Connection) else None
        self._path = None if self._conn is not None else str(db_or_path)
        self._init_table()

    def _connect(self):
        if self._conn is not None:
            return self._conn, False
        conn = sqlite3.connect(self._path, timeout=30.0)
        conn.execute("PRAGMA busy_timeout=30000")
        return conn, True

    def _init_table(self):
        conn, should_close = self._connect()
        try:
            if self._path and self._path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL")
            with conn:
                conn.execute(
                    "CREATE TABLE IF NOT EXISTS llm_usage (day TEXT PRIMARY KEY, calls INTEGER NOT NULL)"
                )
        finally:
            if should_close:
                conn.close()

    def check_available(self, day: date, limit: int) -> None:
        day_key = day.isoformat()
        conn, should_close = self._connect()
        try:
            row = conn.execute("SELECT calls FROM llm_usage WHERE day=?", (day_key,)).fetchone()
            used = row[0] if row else 0
            if used >= limit:
                raise QuotaExceededError("Kuota panggilan LLM harian telah tercapai.")
        finally:
            if should_close:
                conn.close()

    def consume(self, day: date, limit: int) -> int:
        day_key = day.isoformat()
        conn, should_close = self._connect()
        try:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                row = conn.execute("SELECT calls FROM llm_usage WHERE day=?", (day_key,)).fetchone()
                used = row[0] if row else 0
                if used >= limit:
                    raise QuotaExceededError("Kuota panggilan LLM harian telah tercapai.")
                new_used = used + 1
                conn.execute(
                    "INSERT INTO llm_usage(day, calls) VALUES(?, ?) "
                    "ON CONFLICT(day) DO UPDATE SET calls=excluded.calls",
                    (day_key, new_used),
                )
                return new_used
        finally:
            if should_close:
                conn.close()


class GeminiProvider:
    """Adapter REST untuk Google Gemini generateContent dengan functionDeclarations."""

    def __init__(self, config: LLMConfig):
        self.config = config

    def build_request(self, *, system_prompt: str, user_prompt: str, tools: Sequence[dict]) -> tuple[str, dict, dict]:
        url = f"{self.config.resolved_base_url()}/models/{self.config.model}:generateContent"
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["x-goog-api-key"] = self.config.api_key
        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": 0.0},
        }
        if tools:
            payload["tools"] = [{"functionDeclarations": list(tools)}]
        return url, headers, payload

    def parse_response(self, status_code: int, body: dict) -> LLMResponse:
        candidates = body.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            raise LLMError("Respons Gemini tidak memiliki kandidat.")
        parts = candidates[0].get("content", {}).get("parts", [])
        if not isinstance(parts, list):
            raise LLMError("Struktur konten Gemini tidak sah.")
        texts = []
        tool_calls = []
        for part in parts:
            if not isinstance(part, dict):
                continue
            if "text" in part and isinstance(part["text"], str):
                texts.append(part["text"])
            fn = part.get("functionCall")
            if isinstance(fn, dict) and isinstance(fn.get("name"), str):
                args = fn.get("args")
                tool_calls.append(ToolCall(name=fn["name"], args=args if isinstance(args, dict) else {}))
        return LLMResponse(text="\n".join(texts).strip(), tool_calls=tuple(tool_calls), raw_status=status_code)


class OpenAICompatProvider:
    """Adapter REST untuk endpoint OpenAI-compatible (misalnya Ollama lokal)."""

    def __init__(self, config: LLMConfig):
        self.config = config

    def build_request(self, *, system_prompt: str, user_prompt: str, tools: Sequence[dict]) -> tuple[str, dict, dict]:
        url = f"{self.config.resolved_base_url()}/chat/completions"
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        payload: dict[str, Any] = {
            "model": self.config.model,
            "temperature": 0.0,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if tools:
            payload["tools"] = [
                {
                    "type": "function",
                    "function": {
                        "name": t["name"],
                        "description": t.get("description", ""),
                        "parameters": t.get("parameters", {"type": "object", "properties": {}}),
                    },
                }
                for t in tools
            ]
        return url, headers, payload

    def parse_response(self, status_code: int, body: dict) -> LLMResponse:
        choices = body.get("choices")
        if not isinstance(choices, list) or not choices:
            raise LLMError("Respons OpenAI-compatible tidak memiliki pilihan.")
        msg = choices[0].get("message", {})
        if not isinstance(msg, dict):
            raise LLMError("Struktur pesan OpenAI-compatible tidak sah.")
        text = str(msg.get("content") or "").strip()
        tool_calls = []
        raw_calls = msg.get("tool_calls") or []
        if isinstance(raw_calls, list):
            for call in raw_calls:
                fn = call.get("function", {}) if isinstance(call, dict) else {}
                name = fn.get("name")
                if not isinstance(name, str) or not name:
                    continue
                raw_args = fn.get("arguments", "{}")
                if isinstance(raw_args, str):
                    try:
                        args = json.loads(raw_args) if raw_args.strip() else {}
                    except json.JSONDecodeError as exc:
                        raise LLMError("Argumen fungsi dari LLM bukan JSON sah.") from exc
                elif isinstance(raw_args, dict):
                    args = raw_args
                else:
                    args = {}
                tool_calls.append(ToolCall(name=name, args=args if isinstance(args, dict) else {}))
        return LLMResponse(text=text, tool_calls=tuple(tool_calls), raw_status=status_code)


class LLMClient:
    """Klien terpadu dengan koneksi persisten, batas timeout, kuota harian, dan penanganan galat aman."""

    def __init__(self, config: LLMConfig, *, http_client=None, quota: DailyQuotaStore | None = None):
        self.config = config
        self._injected_client = http_client is not None
        self._http_client = http_client
        self._quota = quota
        self._lock = threading.Lock()
        self._provider: Any
        if config.provider == "openai_compat":
            self._provider = OpenAICompatProvider(config)
        elif config.provider == "gemini":
            self._provider = GeminiProvider(config)
        else:
            raise ValueError(f"Penyedia LLM tidak dikenal: {config.provider}")

    def close(self) -> None:
        with self._lock:
            if not self._injected_client and self._http_client is not None:
                self._http_client.close()
                self._http_client = None

    def _get_http_client(self):
        with self._lock:
            if self._http_client is None:
                if httpx is None:
                    raise LLMError("Paket httpx belum terpasang pada lingkungan Python ini.")
                self._http_client = httpx.Client(timeout=self.config.timeout_sec)
            return self._http_client

    def complete(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        tools: Sequence[dict] = (),
        today: date | None = None,
    ) -> LLMResponse:
        if not self.config.enabled:
            raise LLMError("Lapisan LLM sedang nonaktif.")
        if self.config.provider == "gemini" and not self.config.api_key:
            raise LLMError("Kunci API Gemini belum diisi.")
        active_day = today or date.today()
        if self._quota is not None:
            self._quota.check_available(active_day, self.config.max_daily_calls)

        url, headers, payload = self._provider.build_request(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            tools=tools,
        )
        client = self._get_http_client()
        http_errors = (httpx.TimeoutException, httpx.HTTPError, OSError) if httpx is not None else (OSError,)
        try:
            response = client.post(url, headers=headers, json=payload, timeout=self.config.timeout_sec)
        except http_errors as exc:
            raise LLMError(f"Gagal menghubungi penyedia LLM ({type(exc).__name__}).") from exc

        if response.status_code not in (401, 403, 404) and self._quota is not None:
            self._quota.consume(active_day, self.config.max_daily_calls)

        if response.status_code != 200:
            raise LLMError(f"Penyedia LLM mengembalikan HTTP {response.status_code}.")
        try:
            body = response.json()
        except (ValueError, TypeError) as exc:
            raise LLMError("Respons penyedia LLM bukan JSON sah.") from exc
        if not isinstance(body, dict):
            raise LLMError("Format JSON penyedia LLM tidak sah.")
        return self._provider.parse_response(response.status_code, body)
