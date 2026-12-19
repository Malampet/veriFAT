#!/bin/sh
set -eu

if [ ! -f "${VERIFAT_DUCKDB_PATH:-/app/state/analytics/verifat_history.duckdb}" ]; then
  echo "[veriFAT] Menyiapkan basis data analitik DuckDB awal..."
  python -m web.backend.tools.seed_2026_jan_sep
fi

echo "[veriFAT] Menjalankan migrasi PostgreSQL dan server Uvicorn pada port 8770..."
exec python -m uvicorn web.backend.app:app --host 0.0.0.0 --port 8770
