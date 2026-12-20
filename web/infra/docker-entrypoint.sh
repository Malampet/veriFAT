#!/bin/sh
set -eu

DUCKDB_PATH="${VERIFAT_DUCKDB_PATH:-/app/state/analytics/verifat_history.duckdb}"
if [ ! -f "$DUCKDB_PATH" ]; then
  if [ "${VERIFAT_DEMO_MODE:-false}" = "true" ] && [ "${VERIFAT_CONFIG_PROFILE:-production}" = "demo" ]; then
    echo "[veriFAT] Mode demo aktif: menyiapkan data contoh DuckDB..."
    python -m web.backend.tools.seed_2026_jan_sep
  else
    echo "[veriFAT] Menginisialisasi basis data analitik DuckDB bersih..."
    python -c "from pathlib import Path; import os; from engine import init_verifat_history_db; init_verifat_history_db(Path(os.getenv('VERIFAT_DUCKDB_PATH', '/app/state/analytics/verifat_history.duckdb')), ddl_path=Path(os.getenv('VERIFAT_ROOT', '/app')) / 'db' / 'schema_verifat_history.sql')"
  fi
fi

echo "[veriFAT] Menjalankan migrasi PostgreSQL..."
python -c "from web.backend.db import apply_migrations; print('[veriFAT] Migrasi:', apply_migrations())"

echo "[veriFAT] Menjalankan server Uvicorn pada port 8770..."
exec python -m uvicorn web.backend.app:app --host 0.0.0.0 --port 8770
