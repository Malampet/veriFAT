"""Salinan baca DuckDB yang menerapkan koreksi resmi PostgreSQL secara deterministik."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from decimal import Decimal
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from threading import Lock
from typing import Any

import duckdb

from engine import compute_file_sha256, format_money

_SHA256_CACHE_MAX = 32
_SHA256_CACHE: dict[tuple[str, int, int], str] = {}
_SHA256_LOCK = Lock()


def _cached_file_sha256(db_path: Path) -> str:
    resolved = db_path.resolve()
    stat = resolved.stat()
    key = (str(resolved), stat.st_mtime_ns, stat.st_size)
    with _SHA256_LOCK:
        cached = _SHA256_CACHE.get(key)
    if cached is not None:
        return cached
    computed = compute_file_sha256(resolved)
    with _SHA256_LOCK:
        stale = [k for k in _SHA256_CACHE if k[0] == key[0] and k != key]
        for k in stale:
            _SHA256_CACHE.pop(k, None)
        if len(_SHA256_CACHE) >= _SHA256_CACHE_MAX:
            _SHA256_CACHE.clear()
        _SHA256_CACHE[key] = computed
    return computed


def invalidate_file_sha256_cache(db_path: Path) -> None:
    """Menghapus cache sidik jari berkas DuckDB dan laporan deterministik setelah penulisan versi baru."""
    resolved = str(db_path.resolve())
    with _SHA256_LOCK:
        stale = [k for k in _SHA256_CACHE if k[0] == resolved]
        for k in stale:
            _SHA256_CACHE.pop(k, None)
    from web.backend.services.financial_reports import invalidate_report_cache

    invalidate_report_cache()


class SourceConflict(ValueError):
    """Konflik antara dasar koreksi tersimpan dan berkas sumber DuckDB."""


def ledger_rows(path: Path, company_id: str, entity_id: str, period_id: str) -> list[dict[str, str]]:
    if entity_id == company_id:
        return []
    from web.backend.services.duckdb_sync_worker import duckdb_read_guard

    with duckdb_read_guard(path), duckdb.connect(str(path), read_only=True) as conn:
        rows = conn.execute(
            """
            SELECT f.local_account_code, f.counterparty_entity_id, f.group_account_code, f.amount_decimal
            FROM fact_ledger_monthly f
            JOIN dim_entity e USING (entity_id)
            WHERE e.company_id = ?
              AND f.entity_id = ?
              AND f.period_id = ?
              AND f.basis_type = 'actual'
              AND f.currency_code = 'IDR'
              AND f.comparator_status = 'present'
            ORDER BY 1, 2
            """,
            [company_id, entity_id, period_id],
        ).fetchall()
    return [
        {
            "account": acc,
            "party": party,
            "label": group_code,
            "source": format_money(val),
            "effective": format_money(val),
        }
        for acc, party, group_code, val in rows
    ]


@contextmanager
def adjusted_book(
    db_path: Path,
    company_id: str,
    approved_changes: Sequence[dict[str, Any]],
    proposed: Sequence[dict[str, Any]] = (),
    *,
    ledger_scope: tuple[str, str] | None = None,
) -> Iterator[tuple[Path, str, dict[tuple[str, str], str]]]:
    """Menyalin buku DuckDB ke folder sementara dan menerapkan koreksi resmi tanpa menyentuh file asli."""
    if not db_path.is_file():
        raise FileNotFoundError(f"Buku DuckDB belum tersedia: {db_path}")

    from web.backend.services.duckdb_sync_worker import duckdb_read_guard

    if not approved_changes and not proposed:
        with duckdb_read_guard(db_path):
            if Path(str(db_path) + ".wal").exists():
                raise SourceConflict("Impor buku masih berjalan. Ulangi setelah checkpoint DuckDB.")
            source_sha = _cached_file_sha256(db_path)
            originals: dict[tuple[str, str], str] = {}
            if ledger_scope:
                originals = {
                    (r["account"], r["party"]): r["source"]
                    for r in ledger_rows(db_path, company_id, ledger_scope[0], ledger_scope[1])
                }
            yield db_path, source_sha, originals
        return

    with TemporaryDirectory(prefix="verifat-close-") as folder:
        target = Path(folder) / "closing.duckdb"
        with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True):
            if Path(str(db_path) + ".wal").exists():
                raise SourceConflict("Impor buku masih berjalan. Ulangi setelah checkpoint DuckDB.")
            copyfile(db_path, target)

        source_sha = compute_file_sha256(target)
        originals: dict[tuple[str, str], str] = {}
        if ledger_scope:
            originals = {
                (r["account"], r["party"]): r["source"]
                for r in ledger_rows(target, company_id, ledger_scope[0], ledger_scope[1])
            }

        grouped: dict[tuple[str, str, str, str], list[dict[str, Any]]] = defaultdict(list)
        for row in approved_changes:
            key = (
                row["entity_id"],
                row["period_id"],
                row["local_account_code"],
                row["counterparty_entity_id"],
            )
            grouped[key].append(row)

        pending = {
            (r["entity_id"], r["period_id"], r["account"], r["party"]): r for r in proposed
        }

        with duckdb.connect(str(target)) as conn:
            for key in dict.fromkeys([*grouped, *pending]):
                where = (
                    "entity_id = ? AND period_id = ? AND local_account_code = ? "
                    "AND counterparty_entity_id = ? AND basis_type = 'actual' "
                    "AND currency_code = 'IDR' AND comparator_status = 'present' "
                    "AND entity_id IN (SELECT entity_id FROM dim_entity WHERE company_id = ?)"
                )
                params = [*key, company_id]
                found = conn.execute(
                    "SELECT amount_decimal FROM fact_ledger_monthly WHERE " + where,
                    params,
                ).fetchone()
                if not found:
                    raise SourceConflict(
                        f"Baris sumber koreksi {key[0]}, {key[1]}, akun {key[2]} sudah tidak tersedia."
                    )

                original = Decimal(str(found[0]))
                current = original
                history = grouped[key]
                if history:
                    latest = history[-1]
                    known = {
                        Decimal(str(r[col]))
                        for r in history
                        for col in ("source_amount", "corrected_amount")
                    }
                    if original not in known:
                        raise SourceConflict(
                            f"Impor {key[0]}, {key[1]}, akun {key[2]} berbeda dari dasar koreksi. "
                            "Minta pengelola buku mencocokkan impor dengan bukti persetujuan."
                        )
                    current = Decimal(str(latest["corrected_amount"]))

                if key in pending:
                    item = pending[key]
                    if Decimal(str(item["source"])) != original or Decimal(str(item["effective"])) != current:
                        raise SourceConflict(
                            f"Dasar koreksi akun {key[2]} berubah. Muat ulang kertas kerja."
                        )
                    current = Decimal(str(item["value"]))

                if current != original:
                    conn.execute(
                        "UPDATE fact_ledger_monthly SET amount_decimal = ? WHERE " + where,
                        [current, *params],
                    )

        yield target, source_sha, originals
