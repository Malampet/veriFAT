"""Manajer lifecycle sinkron checkpointer PostgreSQL untuk LangGraph dengan strict msgpack."""

from __future__ import annotations

import os
from threading import Lock
from typing import Any

# Harus disetel sebelum serializer LangGraph diinisialisasi.
os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")

from langgraph.checkpoint.postgres import PostgresSaver
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from web.backend.db.postgres import get_dsn

_CHECKPOINTER_LOCK = Lock()
_CHECKPOINTER_POOL: ConnectionPool[Any] | None = None
_CHECKPOINTER: PostgresSaver | None = None
_CHECKPOINTER_DSN: str | None = None


def init_langgraph_checkpointer(dsn: str) -> PostgresSaver:
    """Membuka pool sinkron terpisah untuk LangGraph dan menjalankan setup tabel secara idempoten."""
    global _CHECKPOINTER_POOL, _CHECKPOINTER, _CHECKPOINTER_DSN
    os.environ.setdefault("LANGGRAPH_STRICT_MSGPACK", "true")
    resolved_dsn = get_dsn(dsn)
    with _CHECKPOINTER_LOCK:
        if _CHECKPOINTER is not None and _CHECKPOINTER_DSN == resolved_dsn:
            return _CHECKPOINTER
        if _CHECKPOINTER_POOL is not None:
            _CHECKPOINTER_POOL.close()
            _CHECKPOINTER_POOL = None
            _CHECKPOINTER = None
            _CHECKPOINTER_DSN = None

        pool: ConnectionPool[Any] = ConnectionPool(
            conninfo=resolved_dsn,
            min_size=1,
            max_size=4,
            kwargs={
                "autocommit": True,
                "prepare_threshold": 0,
                "row_factory": dict_row,
            },
            open=True,
        )
        try:
            saver = PostgresSaver(pool)
            saver.setup()
        except Exception:
            pool.close()
            raise

        _CHECKPOINTER_POOL = pool
        _CHECKPOINTER = saver
        _CHECKPOINTER_DSN = resolved_dsn
        return saver


def get_langgraph_checkpointer() -> PostgresSaver | None:
    """Mengembalikan instance PostgresSaver aktif atau None jika belum diinisialisasi."""
    with _CHECKPOINTER_LOCK:
        return _CHECKPOINTER


def close_langgraph_checkpointer() -> None:
    """Menutup pool koneksi checkpointer LangGraph secara aman."""
    global _CHECKPOINTER_POOL, _CHECKPOINTER, _CHECKPOINTER_DSN
    with _CHECKPOINTER_LOCK:
        pool = _CHECKPOINTER_POOL
        _CHECKPOINTER_POOL = None
        _CHECKPOINTER = None
        _CHECKPOINTER_DSN = None
    if pool is not None:
        pool.close()
