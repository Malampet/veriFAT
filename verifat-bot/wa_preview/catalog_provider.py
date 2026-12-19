"""Kontrak CatalogProvider dan penyedia data aktual DuckDB (jalur default produksi)."""
from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from datetime import date, timedelta
import logging
from pathlib import Path
import subprocess
from typing import Any, Protocol

from .business_examples import check_amounts
from .sources import index_sources

LOG = logging.getLogger(__name__)


class CatalogProvider(Protocol):
    """Kontrak seragam penyedia katalog transaksi (produksi DuckDB maupun uji coba lokal)."""

    source_kind: str

    @property
    def last_synced_date(self) -> date | None:
        ...

    def sync_until(self, target_date: date) -> bool:
        """Sinkronkan data hingga target_date. Kembalikan True bila katalog perlu dimuat ulang."""

    def build_catalog(self) -> dict[Any, Any]:
        """Bangun indeks katalog kompatibel dengan index_sources()."""

    def status_summary(self) -> dict[str, Any]:
        """Ringkasan status sinkronisasi untuk endpoint admin/kesehatan."""


class AccountingSyncCatalogProvider:
    """Penyedia default produksi: menarik data aktual dari alat pencatatan keuangan via DuckDB."""

    source_kind = "accounting_duckdb"

    def __init__(
        self,
        db_path: Path | str,
        *,
        company_id: str,
        entities: Mapping[str, str],
        pg_dsn: str | None = None,
        sync_hook: Callable[[date], None] | None = None,
        sync_command: Sequence[str] | None = None,
        sync_timeout_sec: int = 60,
    ) -> None:
        self.db_path = Path(db_path)
        self.company_id = company_id
        self.entities = dict(entities)
        self.pg_dsn = (pg_dsn or "").strip() or None
        self._sync_hook = sync_hook
        self._sync_command = tuple(sync_command) if sync_command else None
        self._sync_timeout_sec = max(5, int(sync_timeout_sec))
        self._last_synced: date | None = None
        self._last_mtime_ns: int | None = None
        self._last_sync_error: str | None = None
        self._pg_publications_count: int = 0
        self._cached_catalog: dict[Any, Any] = {}

    @property
    def last_synced_date(self) -> date | None:
        return self._last_synced

    def _run_external_sync(self, target_date: date) -> None:
        self._last_sync_error = None
        if self._sync_hook is not None:
            try:
                self._sync_hook(target_date)
            except Exception as exc:
                self._last_sync_error = type(exc).__name__
                LOG.warning("Sinkronisasi alat pencatatan keuangan gagal sementara (%s).", type(exc).__name__)
        if self._sync_command:
            try:
                proc = subprocess.run(
                    list(self._sync_command),
                    check=False,
                    capture_output=True,
                    timeout=self._sync_timeout_sec,
                )
                if proc.returncode != 0:
                    self._last_sync_error = f"ExitCode{proc.returncode}"
                    LOG.warning("Perintah sinkronisasi akuntansi keluar dengan kode %s.", proc.returncode)
            except Exception as exc:
                self._last_sync_error = type(exc).__name__
                LOG.warning("Perintah sinkronisasi akuntansi gagal (%s).", type(exc).__name__)

    def _read_duckdb_rows(self) -> list[dict[str, Any]]:
        if not self.db_path.exists() or not self.entities:
            return []
        import duckdb

        entity_ids = tuple(self.entities.keys())
        placeholders = ", ".join("?" for _ in entity_ids)
        scope_sql = f"""
            JOIN dim_entity e ON e.entity_id = f.entity_id
            JOIN meta_ingestion_runs m ON m.ingestion_run_id = f.ingestion_run_id
              AND m.entity_id = f.entity_id AND m.company_id = e.company_id AND m.period_id = f.period_id
            WHERE e.company_id = ? AND e.entity_id IN ({placeholders})
              AND e.is_active AND e.currency_code = 'IDR' AND m.pandera_status = 'passed'
        """
        params = (self.company_id, *entity_ids)
        rows: list[dict[str, Any]] = []
        with duckdb.connect(
            str(self.db_path),
            read_only=True,
            config={"enable_external_access": "false"},
        ) as conn:
            def _fetch(sql: str) -> list[dict[str, Any]]:
                cur = conn.execute(sql, params)
                cols = [col[0] for col in (cur.description or ())]
                return [dict(zip(cols, map(str, vals))) for vals in cur.fetchall()]

            weeks = _fetch(
                """
                SELECT e.company_id, e.entity_id, e.entity_name, f.week_start_date,
                       f.opening_balance, f.cash_in, f.cash_out, f.net_cash, f.closing_balance
                FROM fact_cash_weekly f
                """
                + scope_sql
                + " AND m.source_domain = 'treasury' AND f.data_status = 'actual' ORDER BY e.entity_id, f.week_start_date"
            )
            spend = _fetch(
                """
                SELECT e.company_id, e.entity_id, e.entity_name, f.period_id,
                       SUM(f.total_spend) AS total_spend,
                       SUM(f.open_ap_amount) AS open_ap_amount,
                       SUM(f.overdue_ap_amount) AS overdue_ap_amount
                FROM fact_spend_monthly f
                """
                + scope_sql
                + " AND m.source_domain = 'spend_ap' GROUP BY e.company_id, e.entity_id, e.entity_name, f.period_id ORDER BY e.entity_id, f.period_id"
            )

        for rec in weeks:
            start = date.fromisoformat(rec["week_start_date"][:10])
            closing = (start + timedelta(days=6)).isoformat()
            scope = {
                "company_id": self.company_id,
                "entity_id": rec["entity_id"],
                "entity_name": self.entities[rec["entity_id"]],
                "cadence": "weekly",
                "period": closing,
            }
            rows.append({**scope, "demo": {**scope, "source": "fact_cash_weekly", **check_amounts(rec, "fact_cash_weekly")}})

        for rec in spend:
            period_id = rec["period_id"]
            scope = {
                "company_id": self.company_id,
                "entity_id": rec["entity_id"],
                "entity_name": self.entities[rec["entity_id"]],
                "cadence": "spend_monthly",
                "period": period_id,
            }
            rows.append({**scope, "demo": {**scope, "source": "fact_spend_monthly", **check_amounts(rec, "fact_spend_monthly")}})

        return rows

    def _read_postgres_publications(self) -> list[dict[str, Any]]:
        if not self.pg_dsn or not self.entities:
            self._pg_publications_count = 0
            return []
        try:
            import json
            import psycopg
        except ImportError:
            self._pg_publications_count = 0
            return []

        entity_ids = list(self.entities.keys())
        rows: list[dict[str, Any]] = []
        try:
            with psycopg.connect(self.pg_dsn, connect_timeout=5) as conn:
                cur = conn.execute(
                    """
                    SELECT DISTINCT ON (entity_id, period_id)
                           entity_id, period_id, version, payload
                    FROM publications
                    WHERE company_id = %s
                      AND cycle = 'monthly'
                      AND entity_id = ANY(%s)
                    ORDER BY entity_id, period_id, version DESC
                    """,
                    (self.company_id, entity_ids),
                )
                for entity_id, period_id, version, payload_raw in cur.fetchall():
                    payload = payload_raw if isinstance(payload_raw, dict) else json.loads(payload_raw)
                    report = payload.get("report") or {}
                    sections = report.get("sections") or {}

                    def _val(sec: str, key: str) -> str:
                        sec_rows: list[Any] = []
                        if isinstance(sections, dict):
                            sec_rows = list(sections.get(sec) or ())
                        elif isinstance(sections, list):
                            for sec_obj in sections:
                                if isinstance(sec_obj, dict) and sec_obj.get("key") == sec:
                                    sec_rows = list(sec_obj.get("rows") or ())
                                    break
                        for item in sec_rows:
                            if isinstance(item, dict) and item.get("key") == key and item.get("value") is not None:
                                return str(item["value"])
                        return "0.00"

                    scope = {
                        "company_id": self.company_id,
                        "entity_id": str(entity_id),
                        "entity_name": self.entities[str(entity_id)],
                        "cadence": "monthly",
                        "period": str(period_id),
                    }
                    raw_metrics = {
                        "revenue": _val("Laba_Rugi", "revenue"),
                        "cogs": _val("Laba_Rugi", "cogs"),
                        "opex": _val("Laba_Rugi", "opex"),
                        "net_income": _val("Laba_Rugi", "net_income"),
                        "ending_cash": _val("Arus_Kas", "ending_cash"),
                        "publication_version": int(version),
                    }
                    rows.append({**scope, "demo": {**scope, "source": "monthly_reports", **raw_metrics}})
        except Exception as exc:
            self._last_sync_error = f"pg_publications:{type(exc).__name__}"
            LOG.warning("Gagal membaca arsip terbitan PostgreSQL Web (%s).", type(exc).__name__)
            self._pg_publications_count = 0
            return []

        self._pg_publications_count = len(rows)
        return rows

    def sync_until(self, target_date: date) -> bool:
        date_advanced = self._last_synced is None or target_date > self._last_synced
        if date_advanced:
            self._run_external_sync(target_date)
        current_mtime = self.db_path.stat().st_mtime_ns if self.db_path.exists() else None
        needs_reload = date_advanced or current_mtime != self._last_mtime_ns or bool(self.pg_dsn)
        if not needs_reload:
            return False
        rows = self._read_duckdb_rows()
        rows.extend(self._read_postgres_publications())
        self._cached_catalog = index_sources(rows)
        self._last_synced = target_date
        self._last_mtime_ns = current_mtime
        return True

    def build_catalog(self) -> dict[Any, Any]:
        return dict(self._cached_catalog)

    def status_summary(self) -> dict[str, Any]:
        return {
            "source_kind": self.source_kind,
            "db_path": str(self.db_path),
            "db_exists": self.db_path.exists(),
            "pg_connected": bool(self.pg_dsn),
            "pg_publications_synced": self._pg_publications_count,
            "last_synced_date": self._last_synced.isoformat() if self._last_synced else None,
            "catalog_entries": len(self._cached_catalog),
            "last_sync_error": self._last_sync_error,
        }
