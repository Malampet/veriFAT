"""Pengujian skema migrasi PostgreSQL, infrastruktur Docker, dan imutabilitas terbitan."""

from __future__ import annotations

import os
import re
from pathlib import Path

import pytest
import yaml

from web.backend.db import (
    DEFAULT_MIGRATIONS_DIR,
    DatabaseConfigError,
    PostgresPool,
    apply_migrations,
    check_connection,
    get_dsn,
    list_migration_files,
    transaction,
)

ROOT = Path(__file__).resolve().parents[3]
COMPOSE_PATH = ROOT / "web" / "infra" / "docker-compose.yml"
ENV_EXAMPLE_PATH = ROOT / "web" / "infra" / ".env.example"
INIT_SQL_PATH = DEFAULT_MIGRATIONS_DIR / "001_init.sql"

REQUIRED_TABLES = (
    "app_users",
    "user_scopes",
    "user_sessions",
    "workspace_drafts",
    "approved_corrections",
    "correction_audits",
    "verification_runs",
    "publications",
    "idempotency_keys",
)


def test_docker_compose_binds_localhost_with_volume_and_healthcheck():
    doc = yaml.safe_load(COMPOSE_PATH.read_text(encoding="utf-8"))
    assert "services" in doc and "postgres" in doc["services"]
    pg = doc["services"]["postgres"]
    assert "pgvector/pgvector:pg16" in pg["image"] or "postgres:16" in pg["image"]
    ports = pg["ports"]
    assert any(str(p).startswith("127.0.0.1:") and "5432" in str(p) for p in ports)
    assert "VERIFAT_PG_PORT" in str(ports[0])
    assert pg.get("healthcheck") and "pg_isready" in " ".join(pg["healthcheck"]["test"])
    assert pg.get("volumes")
    assert "verifat_pg_data" in doc.get("volumes", {})


def test_env_example_declares_required_variables():
    lines = [
        line.strip()
        for line in ENV_EXAMPLE_PATH.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    keys = {line.split("=", 1)[0].strip() for line in lines if "=" in line}
    required = {
        "VERIFAT_PG_DSN",
        "VERIFAT_DUCKDB_PATH",
        "VERIFAT_ROOT",
        "VERIFAT_SESSION_SECRET",
    }
    assert required <= keys


def test_init_migration_sql_contains_all_tables_optimistic_lock_and_immutable_triggers():
    sql = INIT_SQL_PATH.read_text(encoding="utf-8")
    for table in REQUIRED_TABLES:
        assert re.search(rf"CREATE TABLE IF NOT EXISTS\s+{table}\b", sql), f"Tabel {table} tidak ditemukan."

    drafts_block = re.search(
        r"CREATE TABLE IF NOT EXISTS workspace_drafts\s*\((.*?)\);",
        sql,
        flags=re.DOTALL,
    )
    assert drafts_block is not None
    assert "revision" in drafts_block.group(1)

    assert "CREATE OR REPLACE FUNCTION prevent_publications_mutation()" in sql
    assert "LANGUAGE plpgsql" in sql
    assert re.search(r"BEFORE UPDATE ON publications", sql)
    assert re.search(r"BEFORE DELETE ON publications", sql)
    assert "RAISE EXCEPTION" in sql


def test_postgres_helpers_validate_dsn_and_list_migrations(monkeypatch):
    monkeypatch.delenv("VERIFAT_PG_DSN", raising=False)
    with pytest.raises(DatabaseConfigError):
        get_dsn()
    with pytest.raises(DatabaseConfigError):
        get_dsn("sqlite:///salah.db")
    assert get_dsn("postgresql://user:pass@127.0.0.1:5432/verifat_web").startswith("postgresql://")

    files = list_migration_files()
    assert files and files[0].name == "001_init.sql"


def _live_pg_dsn() -> str | None:
    return (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip() or None


@pytest.mark.skipif(not _live_pg_dsn(), reason="VERIFAT_PG_TEST_DSN/VERIFAT_PG_DSN belum diatur.")
def test_live_postgres_migrations_immutability_and_atomic_rollback():
    import psycopg

    dsn = _live_pg_dsn()
    assert dsn is not None
    assert check_connection(dsn) is True

    first_applied = apply_migrations(dsn)
    second_applied = apply_migrations(dsn)
    assert second_applied == []
    assert isinstance(first_applied, list)

    with transaction(dsn) as conn:
        tables = {
            row["table_name"]
            for row in conn.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
            ).fetchall()
        }
        assert set(REQUIRED_TABLES) <= tables

    sha_a = "a" * 64
    sha_b = "b" * 64
    scope_key = "induk_group_01/bu_01_fnb/monthly/2026-09"
    run_id = "run_test_pg_immutability_01"
    pub_id = "pub_test_pg_immutability_01"

    with PostgresPool(dsn) as pool:
        with pool.transaction() as conn:
            conn.execute(
                """
                INSERT INTO app_users (id, username, full_name, company_id, password_hash)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (id) DO NOTHING
                """,
                ("usr_uji_01", "analis_uji", "Analis Uji", "induk_group_01", "hash_uji"),
            )
            conn.execute(
                """
                INSERT INTO workspace_drafts (scope_key, company_id, entity_id, cycle, period_id, revision, body, updated_by)
                VALUES (%s, %s, %s, 'monthly', '2026-09', 1, '{}'::jsonb, 'analis_uji')
                ON CONFLICT (scope_key) DO NOTHING
                """,
                (scope_key, "induk_group_01", "bu_01_fnb"),
            )
            conn.execute(
                """
                INSERT INTO verification_runs (
                    id, scope_key, company_id, entity_id, cycle, period_id, revision,
                    fingerprint, source_sha256, correction_watermark, pdf_requested,
                    ready, issues, payload, actor
                )
                VALUES (%s, %s, %s, %s, 'monthly', '2026-09', 1, %s, %s, 0, FALSE, TRUE, '[]'::jsonb, '{}'::jsonb, 'analis_uji')
                ON CONFLICT (id) DO NOTHING
                """,
                (run_id, scope_key, "induk_group_01", "bu_01_fnb", sha_a, sha_a),
            )
            conn.execute(
                """
                INSERT INTO publications (
                    id, scope_key, company_id, entity_id, cycle, period_id, version,
                    run_id, fingerprint, source_sha256, report_sha256,
                    correction_watermark, pdf_requested, payload, published_by
                )
                VALUES (%s, %s, %s, %s, 'monthly', '2026-09', 1, %s, %s, %s, %s, 0, FALSE, '{}'::jsonb, 'analis_uji')
                ON CONFLICT (id) DO NOTHING
                """,
                (pub_id, scope_key, "induk_group_01", "bu_01_fnb", run_id, sha_b, sha_a, sha_b),
            )

        with (
            pytest.raises(psycopg.errors.RaiseException, match="bersifat tetap"),
            pool.transaction() as conn,
        ):
            conn.execute("UPDATE publications SET version = 2 WHERE id = %s", (pub_id,))

        with (
            pytest.raises(psycopg.errors.RaiseException, match="permanen"),
            pool.transaction() as conn,
        ):
            conn.execute("DELETE FROM publications WHERE id = %s", (pub_id,))

        rollback_user_id = "usr_rollback_check"
        with pytest.raises(RuntimeError, match="simulasi gagal"), pool.transaction() as conn:
            conn.execute(
                """
                INSERT INTO app_users (id, username, full_name, company_id, password_hash)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (rollback_user_id, "rollback_user", "Rollback User", "induk_group_01", "hash_rb"),
            )
            raise RuntimeError("simulasi gagal")

        with pool.transaction() as conn:
            row = conn.execute("SELECT id FROM app_users WHERE id = %s", (rollback_user_id,)).fetchone()
            assert row is None
