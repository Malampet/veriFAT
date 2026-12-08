"""Penyimpanan SQLite terpisah untuk konteks peringatan proaktif (TTL 7 hari), idempotensi, dan snooze."""
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import sqlite3
from typing import Any, Iterator

DEFAULT_ALERT_TTL_DAYS = 7


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


class ProactiveAlertStore:
    """Mengelola peta message_id -> konteks alert, log kirim harian, dan status snooze di SQLite terpisah."""

    def __init__(self, db_or_path: Any) -> None:
        self._conn = db_or_path if isinstance(db_or_path, sqlite3.Connection) else None
        self._path = None if self._conn is not None else str(db_or_path)
        self._init_tables()

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        if self._conn is not None:
            yield self._conn
            return
        assert self._path is not None
        conn = sqlite3.connect(self._path, timeout=30.0)
        conn.execute("PRAGMA busy_timeout=30000")
        try:
            yield conn
        finally:
            conn.close()

    def _init_tables(self) -> None:
        with self._connection() as conn:
            if self._path and self._path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL")
            with conn:
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS alert_messages (
                        message_key TEXT PRIMARY KEY,
                        scope TEXT NOT NULL,
                        company_id TEXT NOT NULL,
                        entity_id TEXT NOT NULL,
                        alert_type TEXT NOT NULL,
                        context_json TEXT NOT NULL,
                        created_at TEXT NOT NULL,
                        expires_at TEXT NOT NULL
                    )"""
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_alert_messages_scope ON alert_messages(scope, expires_at)"
                )
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS alert_dispatch_log (
                        dispatch_key TEXT PRIMARY KEY,
                        scope TEXT NOT NULL,
                        entity_id TEXT NOT NULL,
                        alert_type TEXT NOT NULL,
                        day TEXT NOT NULL,
                        message_key TEXT NOT NULL,
                        sent_at TEXT NOT NULL
                    )"""
                )
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS alert_snoozes (
                        scope TEXT NOT NULL,
                        entity_id TEXT NOT NULL,
                        alert_type TEXT NOT NULL,
                        snooze_until TEXT NOT NULL,
                        PRIMARY KEY(scope, entity_id, alert_type)
                    )"""
                )

    @staticmethod
    def _dispatch_key(scope: str, entity_id: str, alert_type: str, day: date) -> str:
        return _digest(f"{scope}|{entity_id}|{alert_type}|{day.isoformat()}")

    def record_sent(
        self,
        scope: str,
        message_id: str,
        context: dict[str, Any],
        *,
        day: date,
        now: datetime | None = None,
        ttl_days: int = DEFAULT_ALERT_TTL_DAYS,
    ) -> str:
        ts = now or datetime.now(timezone.utc)
        expires = ts + timedelta(days=max(1, int(ttl_days)))
        msg_key = _digest(message_id)
        enriched = {
            **context,
            "created_at": context.get("created_at") or ts.isoformat(timespec="seconds"),
            "expires_at": context.get("expires_at") or expires.isoformat(timespec="seconds"),
        }
        disp_key = self._dispatch_key(scope, str(enriched["entity_id"]), str(enriched["alert_type"]), day)
        with self._connection() as conn:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    """INSERT OR REPLACE INTO alert_messages
                       (message_key, scope, company_id, entity_id, alert_type, context_json, created_at, expires_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        msg_key,
                        scope,
                        str(enriched["company_id"]),
                        str(enriched["entity_id"]),
                        str(enriched["alert_type"]),
                        json.dumps(enriched, ensure_ascii=False),
                        str(enriched["created_at"]),
                        str(enriched["expires_at"]),
                    ),
                )
                conn.execute(
                    """INSERT OR REPLACE INTO alert_dispatch_log
                       (dispatch_key, scope, entity_id, alert_type, day, message_key, sent_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (
                        disp_key,
                        scope,
                        str(enriched["entity_id"]),
                        str(enriched["alert_type"]),
                        day.isoformat(),
                        msg_key,
                        ts.isoformat(timespec="seconds"),
                    ),
                )
        return msg_key

    def lookup_message(
        self,
        scope: str,
        message_key: str,
        *,
        now: datetime | None = None,
    ) -> dict[str, Any] | None:
        if not scope or not message_key:
            return None
        ref_now = now or datetime.now(timezone.utc)
        with self._connection() as conn:
            cur = conn.cursor()
            row = cur.execute(
                "SELECT context_json, expires_at FROM alert_messages WHERE scope = ? AND message_key = ?",
                (scope, message_key),
            ).fetchone()
            if not row:
                return None
            ctx_raw, expires_raw = row
            try:
                exp_dt = datetime.fromisoformat(str(expires_raw).replace("Z", "+00:00"))
                if exp_dt.tzinfo is None:
                    exp_dt = exp_dt.replace(tzinfo=timezone.utc)
                ref_cmp = ref_now if ref_now.tzinfo is not None else ref_now.replace(tzinfo=timezone.utc)
                if ref_cmp > exp_dt:
                    return None
            except ValueError:
                return None
            try:
                parsed = json.loads(ctx_raw)
                return parsed if isinstance(parsed, dict) else None
            except ValueError:
                return None

    def already_sent_today(self, scope: str, entity_id: str, alert_type: str, day: date) -> bool:
        disp_key = self._dispatch_key(scope, entity_id, alert_type, day)
        with self._connection() as conn:
            row = conn.execute(
                "SELECT 1 FROM alert_dispatch_log WHERE dispatch_key = ?",
                (disp_key,),
            ).fetchone()
            return row is not None

    def set_snooze(self, scope: str, entity_id: str, alert_type: str, until_day: date) -> None:
        with self._connection() as conn:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    """INSERT OR REPLACE INTO alert_snoozes (scope, entity_id, alert_type, snooze_until)
                       VALUES (?, ?, ?, ?)""",
                    (scope, entity_id, alert_type, until_day.isoformat()),
                )

    def is_snoozed(self, scope: str, entity_id: str, alert_type: str, day: date) -> bool:
        with self._connection() as conn:
            row = conn.execute(
                """SELECT snooze_until FROM alert_snoozes
                   WHERE scope = ? AND entity_id = ? AND alert_type = ?""",
                (scope, entity_id, alert_type),
            ).fetchone()
            if not row:
                return False
            try:
                until = date.fromisoformat(str(row[0]))
            except ValueError:
                return False
            return day <= until
