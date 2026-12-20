"""Penjadwal sinkronisasi sumber data terjadwal dengan antrean tulis serial DuckDB bebas SourceConflict."""

from __future__ import annotations

import json
import os
import threading
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, TypeVar
from zoneinfo import ZoneInfo

import duckdb

from web.backend.services.common import (
    is_demo_config_active,
    resolve_active_company_id,
    utc_now_iso,
)
from web.backend.services.duckdb_snapshot import invalidate_file_sha256_cache
from web.backend.tools.seed_2026_jan_sep import (
    TARGET_AS_OF,
    ensure_fact_ar_invoices_seeded,
    seed_verifat_2026,
)

WIB_TZ = ZoneInfo("Asia/Jakarta")

T = TypeVar("T")


class _FairRWLock:
    """Kunci baca-tulis adil agar banyak pembaca berjalan paralel sementara penulis DuckDB terserialisasi penuh."""

    def __init__(self) -> None:
        self._cond = threading.Condition(threading.Lock())
        self._readers = 0
        self._reader_counts: dict[int, int] = {}
        self._writers_waiting = 0
        self._writer_active = False

    @contextmanager
    def read(self) -> Iterator[None]:
        tid = threading.get_ident()
        with self._cond:
            held = self._reader_counts.get(tid, 0)
            if held > 0:
                self._reader_counts[tid] = held + 1
            else:
                while self._writer_active or self._writers_waiting > 0:
                    self._cond.wait()
                self._reader_counts[tid] = 1
                self._readers += 1
        try:
            yield
        finally:
            with self._cond:
                remaining = self._reader_counts.get(tid, 1) - 1
                if remaining <= 0:
                    self._reader_counts.pop(tid, None)
                    self._readers -= 1
                    if self._readers == 0:
                        self._cond.notify_all()
                else:
                    self._reader_counts[tid] = remaining

    @contextmanager
    def write(self) -> Iterator[None]:
        with self._cond:
            self._writers_waiting += 1
            try:
                while self._writer_active or self._readers > 0:
                    self._cond.wait()
                self._writer_active = True
            finally:
                self._writers_waiting -= 1
        try:
            yield
        finally:
            with self._cond:
                self._writer_active = False
                self._cond.notify_all()


_LOCK_REGISTRY_GUARD = threading.Lock()
_DB_LOCKS: dict[str, _FairRWLock] = {}


def _lock_for(db_path: Path) -> _FairRWLock:
    key = str(Path(db_path).resolve())
    with _LOCK_REGISTRY_GUARD:
        lock = _DB_LOCKS.get(key)
        if lock is None:
            lock = _FairRWLock()
            _DB_LOCKS[key] = lock
        return lock


@contextmanager
def duckdb_read_guard(db_path: Path) -> Iterator[None]:
    """Menjaga koneksi baca DuckDB agar tidak berbenturan dengan penulisan serial pekerja sinkronisasi."""
    with _lock_for(db_path).read():
        yield


@dataclass
class SyncWorkerState:
    enabled: bool = False
    interval_minutes: int = 30
    running: bool = False
    total_runs: int = 0
    last_run_at: str | None = None
    last_duration_ms: int | None = None
    last_status: str = "idle"
    last_label: str = ""
    last_error: str | None = None
    last_details: dict[str, Any] = field(default_factory=dict)


_STATE_GUARD = threading.Lock()
_WORKER_STATE = SyncWorkerState()


def _resolve_interval_minutes() -> int:
    raw = os.getenv("VERIFAT_SYNC_INTERVAL_MINUTES", "30").strip()
    try:
        val = int(raw)
    except ValueError:
        val = 30
    return max(15, min(val, 60))


def is_sync_scheduler_enabled() -> bool:
    return os.getenv("VERIFAT_SYNC_SCHEDULER_ENABLED", "false").strip().lower() in ("1", "true", "yes", "on")


def run_serialized_duckdb_write(
    db_path: Path,
    write_fn: Callable[[duckdb.DuckDBPyConnection], T],
    *,
    label: str = "sync",
) -> T:
    """Mengeksekusi satu transaksi tulis DuckDB secara serial, diikuti CHECKPOINT dan invalidasi cache SHA-256."""
    target = Path(db_path)
    started = time.perf_counter()
    with _lock_for(target).write():
        conn = duckdb.connect(str(target))
        try:
            conn.execute("BEGIN TRANSACTION")
            try:
                result = write_fn(conn)
                conn.execute("COMMIT")
            except Exception:
                conn.execute("ROLLBACK")
                raise
            conn.execute("CHECKPOINT")
        finally:
            conn.close()
        invalidate_file_sha256_cache(target)

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    with _STATE_GUARD:
        _WORKER_STATE.total_runs += 1
        _WORKER_STATE.last_run_at = utc_now_iso()
        _WORKER_STATE.last_duration_ms = elapsed_ms
        _WORKER_STATE.last_status = "ok"
        _WORKER_STATE.last_label = label
        _WORKER_STATE.last_error = None
    return result


def get_sync_worker_status(db_path: Path | None = None) -> dict[str, Any]:
    """Mengembalikan status terkini pekerja sinkronisasi serial DuckDB."""
    with _STATE_GUARD:
        snap = {
            "scheduler_enabled": is_sync_scheduler_enabled(),
            "interval_minutes": _resolve_interval_minutes(),
            "running": _WORKER_STATE.running,
            "total_runs": _WORKER_STATE.total_runs,
            "last_run_at": _WORKER_STATE.last_run_at,
            "last_duration_ms": _WORKER_STATE.last_duration_ms,
            "last_status": _WORKER_STATE.last_status,
            "last_label": _WORKER_STATE.last_label,
            "last_error": _WORKER_STATE.last_error,
            "last_details": dict(_WORKER_STATE.last_details),
        }
    if db_path is not None:
        wal_path = Path(str(db_path) + ".wal")
        snap["duckdb_exists"] = Path(db_path).is_file()
        snap["wal_active"] = wal_path.exists()
    return snap


def _read_current_demo_as_of(db_path: Path) -> date | None:
    snap_path = Path(db_path).parent / "duckdb_snapshot_2026_full.json"
    if not snap_path.is_file():
        return None
    try:
        payload = json.loads(snap_path.read_text(encoding="utf-8-sig"))
        raw = str(payload.get("as_of") or "").strip()
        return date.fromisoformat(raw) if raw else None
    except (OSError, ValueError):
        return None


def advance_demo_daily_transactions_if_due(
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    current_wib: datetime | None = None,
    conn: Any = None,
    trigger_mode: str = "scheduled",
) -> dict[str, Any]:
    """Memajukan transaksi harian demo sesuai tanggal WIB (hingga 2026-12-31) khusus saat Mode Demo aktif."""
    demo_mode = os.getenv("VERIFAT_DEMO_MODE", "").strip().lower() in ("1", "true", "yes", "on")
    if (
        not demo_mode
        or not is_demo_config_active(root)
        or os.getenv("VERIFAT_CONFIG_PROFILE", "").strip().lower() == "production"
    ):
        return {"ok": True, "advanced": False, "status": "skipped", "reason": "non_demo"}

    now_dt = current_wib or datetime.now(WIB_TZ)
    local_wib = now_dt.astimezone(WIB_TZ) if now_dt.tzinfo is not None else now_dt.replace(tzinfo=WIB_TZ)
    target_date = min(local_wib.date(), date(2026, 12, 31))
    if target_date <= TARGET_AS_OF:
        return {
            "ok": True,
            "advanced": False,
            "status": "up_to_date",
            "target_as_of": target_date.isoformat(),
            "current_as_of": TARGET_AS_OF.isoformat(),
        }

    target = Path(db_path)
    current_as_of = _read_current_demo_as_of(target)
    if current_as_of is not None and current_as_of >= target_date:
        return {
            "ok": True,
            "advanced": False,
            "status": "up_to_date",
            "target_as_of": target_date.isoformat(),
            "current_as_of": current_as_of.isoformat(),
        }

    with _lock_for(target).write():
        recheck = _read_current_demo_as_of(target)
        if recheck is not None and recheck >= target_date:
            return {
                "ok": True,
                "advanced": False,
                "status": "up_to_date",
                "target_as_of": target_date.isoformat(),
                "current_as_of": recheck.isoformat(),
            }
        seed_result = seed_verifat_2026(
            root=root,
            db_path=target,
            export_companion_artifacts=True,
            target_as_of=target_date,
        )
        invalidate_file_sha256_cache(target)

    summary = f"Pembangkit transaksi harian Mode Demo diperbarui hingga {target_date.isoformat()}."
    if conn is not None:
        from web.backend.services.automation_scheduler import record_automation_run

        record_automation_run(
            conn,
            company_id=company_id,
            job_type="sync",
            entity_id=None,
            trigger_mode=trigger_mode,
            status="ok",
            summary=summary,
            details={
                "mode": "demo_daily_seed",
                "previous_as_of": current_as_of.isoformat() if current_as_of else None,
                "target_as_of": target_date.isoformat(),
                "entities": seed_result.get("entities", []),
            },
            started_at=local_wib,
        )
    return {
        "ok": True,
        "advanced": True,
        "status": "ok",
        "previous_as_of": current_as_of.isoformat() if current_as_of else None,
        "target_as_of": target_date.isoformat(),
        "summary": summary,
    }


def trigger_manual_sync(
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str | None = None,
    actor: str = "admin",
    pg_conn: Any = None,
    http_client: Any = None,
) -> dict[str, Any]:
    """Menjalankan satu siklus sinkronisasi serial aman ke DuckDB (sumber live aktif + AR seed check + checkpoint)."""
    target = Path(db_path)
    demo_seed_res = advance_demo_daily_transactions_if_due(
        root,
        target,
        company_id=company_id,
        conn=pg_conn,
        trigger_mode="scheduled" if actor == "scheduler" else "manual",
    )
    live_sync_results: list[dict[str, Any]] = []

    if pg_conn is not None:
        from web.backend.services.actuals_ingestion import run_erp_sync
        from web.backend.services.live_connectors import run_live_source_sync

        if entity_id and entity_id != company_id:
            src_rows = pg_conn.execute(
                """
                SELECT entity_id, source_type, connection_status
                FROM actuals_data_sources
                WHERE company_id = %s AND entity_id = %s
                """,
                (company_id, entity_id),
            ).fetchall()
        else:
            src_rows = pg_conn.execute(
                """
                SELECT entity_id, source_type, connection_status
                FROM actuals_data_sources
                WHERE company_id = %s AND entity_id <> %s
                ORDER BY entity_id
                """,
                (company_id, company_id),
            ).fetchall()

        for srow in src_rows:
            s_ent = str(srow["entity_id"])
            s_type = str(srow["source_type"])
            s_status = str(srow["connection_status"])
            if s_type in ("google_sheets_live", "local_folder_sync") and s_status in ("configured", "active"):
                try:
                    res = run_live_source_sync(
                        pg_conn,
                        root,
                        target,
                        company_id=company_id,
                        entity_id=s_ent,
                        actor=actor,
                        source_type=s_type,
                        test_only=False,
                        http_client=http_client,
                    )
                    live_sync_results.append({"entity_id": s_ent, **res})
                except ValueError as exc:
                    live_sync_results.append(
                        {"entity_id": s_ent, "source_type": s_type, "ok": False, "status": "error", "message": str(exc)}
                    )
            elif s_type in ("accurate_online", "mekari_jurnal") and s_status == "active":
                current_period = datetime.now(WIB_TZ).strftime("%Y-%m")
                try:
                    res = run_erp_sync(
                        pg_conn,
                        root,
                        company_id,
                        s_ent,
                        {"source_type": s_type, "action": "fetch_trial_balance", "period_id": current_period},
                        actor,
                        http_client=http_client,
                    )
                    live_sync_results.append(
                        {
                            "entity_id": s_ent,
                            "source_type": s_type,
                            "period_id": current_period,
                            "ok": bool(res.get("synced", False)),
                            "status": res.get("connection_status", "ok"),
                            "batch_id": res.get("batch_id"),
                            "valid_row_count": res.get("valid_row_count"),
                        }
                    )
                except ValueError as exc:
                    live_sync_results.append(
                        {"entity_id": s_ent, "source_type": s_type, "ok": False, "status": "error", "message": str(exc)}
                    )

    def _sync_tx(conn: duckdb.DuckDBPyConnection) -> dict[str, Any]:
        ledger_cnt = int(conn.execute("SELECT COUNT(*) FROM fact_ledger_monthly").fetchone()[0])
        has_ar = int(
            conn.execute("SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'fact_ar_invoices'").fetchone()[
                0
            ]
        )
        ar_cnt = int(conn.execute("SELECT COUNT(*) FROM fact_ar_invoices").fetchone()[0]) if has_ar else 0
        return {
            "company_id": company_id,
            "entity_id": entity_id or company_id,
            "actor": actor,
            "ledger_rows": ledger_cnt,
            "ar_invoice_rows": ar_cnt,
            "live_sources": live_sync_results,
            "demo_daily_seed": demo_seed_res,
        }

    # Pastikan tabel fact_ar_invoices tersedia dalam kunci tulis yang sama bila belum ada.
    with duckdb_read_guard(target), duckdb.connect(str(target), read_only=True) as rconn:
        has_ar_now = int(
            rconn.execute(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'fact_ar_invoices'"
            ).fetchone()[0]
        )
    if not has_ar_now and is_demo_config_active(root):
        with _lock_for(target).write():
            ensure_fact_ar_invoices_seeded(target, company_id=company_id)
            invalidate_file_sha256_cache(target)

    details = run_serialized_duckdb_write(target, _sync_tx, label=f"manual_sync:{entity_id or company_id}")
    with _STATE_GUARD:
        _WORKER_STATE.last_details = dict(details)
    return {
        "ok": True,
        "synced_at": utc_now_iso(),
        "details": details,
        "status": get_sync_worker_status(target),
    }


class DuckDBSyncScheduler:
    """Thread latar belakang opsional untuk sinkronisasi berkala 15 sampai 60 menit."""

    def __init__(self, root: Path, db_path: Path, *, company_id: str | None = None) -> None:
        self._root = Path(root)
        self._db_path = Path(db_path)
        self._company_id = company_id
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if not is_sync_scheduler_enabled() or self._thread is not None:
            return
        self._stop.clear()
        with _STATE_GUARD:
            _WORKER_STATE.enabled = True
            _WORKER_STATE.interval_minutes = _resolve_interval_minutes()
            _WORKER_STATE.running = True
        self._thread = threading.Thread(target=self._loop, name="verifat-duckdb-sync", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=3.0)
            self._thread = None
        with _STATE_GUARD:
            _WORKER_STATE.running = False

    def _loop(self) -> None:
        interval_sec = _resolve_interval_minutes() * 60
        while not self._stop.wait(interval_sec):
            try:
                active_company = self._company_id or resolve_active_company_id(None, self._root)
                if not active_company or not self._db_path.is_file():
                    continue
                trigger_manual_sync(self._root, self._db_path, company_id=active_company, actor="scheduler")
            except (duckdb.Error, OSError, ValueError) as exc:
                with _STATE_GUARD:
                    _WORKER_STATE.last_status = "error"
                    _WORKER_STATE.last_error = f"{type(exc).__name__}: {exc}"
