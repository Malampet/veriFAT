"""Pencatat metrik harian bebas PII untuk observabilitas Lapis 1 vs Lapis 2 dan pop-up."""
from datetime import date
import sqlite3
from typing import Any

_VALID_COLUMNS = (
    "layer1_action",
    "layer1_regex",
    "layer2_llm",
    "auditor_fallback",
    "interactive_sent",
    "interactive_fallback_text",
    "voice_transcribed",
    "invoice_extracted",
    "invoice_confirmed",
    "alerts_sent",
    "alert_drilldowns",
)


class RoutingMetricsStore:
    """Menyimpan hitungan rasio routing dan pengiriman interaktif pada SQLite terpisah."""

    def __init__(self, db_or_path: Any) -> None:
        self._conn = db_or_path if isinstance(db_or_path, sqlite3.Connection) else None
        self._path = None if self._conn is not None else str(db_or_path)
        self._init_table()

    def _connect(self) -> tuple[sqlite3.Connection, bool]:
        if self._conn is not None:
            return self._conn, False
        assert self._path is not None
        conn = sqlite3.connect(self._path, timeout=30.0)
        conn.execute("PRAGMA busy_timeout=30000")
        return conn, True

    def _init_table(self) -> None:
        conn, should_close = self._connect()
        try:
            if self._path and self._path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL")
            with conn:
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS routing_metrics (
                        day TEXT PRIMARY KEY,
                        layer1_action INTEGER NOT NULL DEFAULT 0,
                        layer1_regex INTEGER NOT NULL DEFAULT 0,
                        layer2_llm INTEGER NOT NULL DEFAULT 0,
                        auditor_fallback INTEGER NOT NULL DEFAULT 0,
                        interactive_sent INTEGER NOT NULL DEFAULT 0,
                        interactive_fallback_text INTEGER NOT NULL DEFAULT 0,
                        voice_transcribed INTEGER NOT NULL DEFAULT 0,
                        invoice_extracted INTEGER NOT NULL DEFAULT 0,
                        invoice_confirmed INTEGER NOT NULL DEFAULT 0,
                        alerts_sent INTEGER NOT NULL DEFAULT 0,
                        alert_drilldowns INTEGER NOT NULL DEFAULT 0
                    )"""
                )
                existing = {row[1] for row in conn.execute("PRAGMA table_info(routing_metrics)")}
                for col in _VALID_COLUMNS:
                    if col not in existing:
                        conn.execute(f"ALTER TABLE routing_metrics ADD COLUMN {col} INTEGER NOT NULL DEFAULT 0")
        finally:
            if should_close:
                conn.close()

    def increment(self, metric: str, *, day: date | None = None, amount: int = 1) -> None:
        if metric not in _VALID_COLUMNS:
            raise ValueError(f"Nama metrik tidak dikenal: {metric}")
        day_key = (day or date.today()).isoformat()
        conn, should_close = self._connect()
        try:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute("INSERT OR IGNORE INTO routing_metrics(day) VALUES(?)", (day_key,))
                conn.execute(
                    f"UPDATE routing_metrics SET {metric} = {metric} + ? WHERE day = ?",
                    (int(amount), day_key),
                )
        finally:
            if should_close:
                conn.close()

    def snapshot(self, day: date | None = None) -> dict[str, int]:
        day_key = (day or date.today()).isoformat()
        conn, should_close = self._connect()
        try:
            cols = ", ".join(_VALID_COLUMNS)
            row = conn.execute(f"SELECT {cols} FROM routing_metrics WHERE day = ?", (day_key,)).fetchone()
            if not row:
                return {col: 0 for col in _VALID_COLUMNS}
            return {col: int(val) for col, val in zip(_VALID_COLUMNS, row)}
        finally:
            if should_close:
                conn.close()
