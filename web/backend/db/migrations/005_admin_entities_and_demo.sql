-- Fase 2: Penanda akun demo baca-saja dan registri entitas bisnis untuk halaman Admin Web.

ALTER TABLE app_users
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS entity_registry (
    entity_id               TEXT PRIMARY KEY,
    company_id              TEXT NOT NULL,
    entity_name             TEXT NOT NULL,
    sector                  TEXT NOT NULL,
    currency_code           TEXT NOT NULL DEFAULT 'IDR',
    fiscal_year_start_month INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
    min_cash_floor_days     INTEGER NOT NULL DEFAULT 14 CHECK (min_cash_floor_days >= 14),
    driver_profile_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by              TEXT NOT NULL DEFAULT 'system',
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entity_registry_company
    ON entity_registry (company_id, is_active, entity_id);
