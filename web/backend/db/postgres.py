"""Manajemen koneksi, transaksi aman, dan migrasi PostgreSQL veriFAT Web."""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Self

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:  # pragma: no cover - runtime tanpa psycopg
    psycopg = None  # type: ignore[assignment]
    dict_row = None  # type: ignore[assignment]

try:
    from psycopg_pool import ConnectionPool
except ImportError:  # pragma: no cover - runtime opsional tanpa psycopg_pool
    ConnectionPool = None  # type: ignore[assignment]

DEFAULT_MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


class DatabaseConfigError(RuntimeError):
    """Galat konfigurasi koneksi PostgreSQL."""


class PostgresDriverUnavailableError(RuntimeError):
    """Galat saat driver psycopg belum terpasang pada lingkungan Python."""


def _require_psycopg() -> Any:
    if psycopg is None:
        raise PostgresDriverUnavailableError(
            "Driver PostgreSQL (psycopg[binary]) belum terpasang. "
            "Pasang dependensi dari web/backend/requirements.txt sebelum memakai PostgreSQL."
        )
    return psycopg


def get_dsn(dsn: str | None = None) -> str:
    """Mengambil string koneksi PostgreSQL dari argumen atau variabel VERIFAT_PG_DSN."""
    resolved = (dsn if dsn is not None else os.getenv("VERIFAT_PG_DSN", "")).strip()
    if not resolved:
        raise DatabaseConfigError(
            "VERIFAT_PG_DSN belum diatur. Salin web/infra/.env.example dan tentukan DSN PostgreSQL."
        )
    if not resolved.startswith(("postgresql://", "postgres://")):
        raise DatabaseConfigError("Format VERIFAT_PG_DSN harus memakai skema postgresql:// atau postgres://.")
    return resolved


def list_migration_files(migrations_dir: Path | None = None) -> list[Path]:
    """Mengembalikan daftar berkas migrasi SQL berurutan berdasarkan nama berkas."""
    folder = Path(migrations_dir) if migrations_dir is not None else DEFAULT_MIGRATIONS_DIR
    if not folder.is_dir():
        raise FileNotFoundError(f"Direktori migrasi tidak ditemukan: {folder}")
    return sorted(path for path in folder.glob("*.sql") if path.is_file())


@contextmanager
def open_connection(dsn: str | None = None, *, autocommit: bool = False) -> Iterator[Any]:
    """Membuka satu koneksi PostgreSQL dengan baris hasil berbentuk kamus."""
    driver = _require_psycopg()
    conn = driver.connect(get_dsn(dsn), autocommit=autocommit, row_factory=dict_row)
    try:
        yield conn
    finally:
        conn.close()


@contextmanager
def transaction(dsn: str | None = None) -> Iterator[Any]:
    """Menjalankan blok kerja dalam transaksi atomik dengan rollback otomatis saat gagal."""
    with open_connection(dsn, autocommit=False) as conn:
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise


class PostgresPool:
    """Pembungkus kumpulan koneksi PostgreSQL dengan fallback koneksi langsung bila pool tidak terpasang."""

    def __init__(self, dsn: str | None = None, *, min_size: int = 1, max_size: int = 8) -> None:
        self._dsn = get_dsn(dsn)
        self._min_size = min_size
        self._max_size = max_size
        self._pool: Any = None

    def open(self) -> None:
        _require_psycopg()
        if ConnectionPool is not None and self._pool is None:
            self._pool = ConnectionPool(
                conninfo=self._dsn,
                min_size=self._min_size,
                max_size=self._max_size,
                kwargs={"row_factory": dict_row},
                open=True,
            )

    def close(self) -> None:
        if self._pool is not None:
            self._pool.close()
            self._pool = None

    @contextmanager
    def transaction(self) -> Iterator[Any]:
        _require_psycopg()
        if self._pool is not None:
            with self._pool.connection() as conn:
                try:
                    yield conn
                    conn.commit()
                except Exception:
                    conn.rollback()
                    raise
            return
        with transaction(self._dsn) as conn:
            yield conn

    def __enter__(self) -> Self:
        self.open()
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()


def apply_migrations(
    dsn: str | None = None,
    *,
    migrations_dir: Path | None = None,
) -> list[str]:
    """Menerapkan seluruh berkas migrasi SQL yang belum tercatat secara idempoten."""
    files = list_migration_files(migrations_dir)
    applied_now: list[str] = []

    with open_connection(dsn, autocommit=False) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version     TEXT PRIMARY KEY,
                applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        conn.commit()

        existing = {
            row["version"]
            for row in conn.execute("SELECT version FROM schema_migrations").fetchall()
        }

        for migration_path in files:
            version = migration_path.stem
            if version in existing:
                continue
            sql_script = migration_path.read_text(encoding="utf-8-sig")
            try:
                conn.execute(sql_script)
                conn.execute(
                    "INSERT INTO schema_migrations (version) VALUES (%s) ON CONFLICT (version) DO NOTHING",
                    (version,),
                )
                conn.commit()
                applied_now.append(version)
            except Exception:
                conn.rollback()
                raise

    return applied_now


def check_connection(dsn: str | None = None) -> bool:
    """Memeriksa keterjangkauan server PostgreSQL secara aman."""
    with open_connection(dsn, autocommit=True) as conn:
        row = conn.execute("SELECT 1 AS ok").fetchone()
        return bool(row and row["ok"] == 1)
