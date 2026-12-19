-- Migrasi 010: Profil perusahaan bersih (onboarding mandiri) dan hierarki entitas 3 tingkat (group -> unit -> branch).

CREATE TABLE IF NOT EXISTS company_profiles (
    company_id              TEXT PRIMARY KEY,
    company_name            TEXT NOT NULL,
    currency_code           TEXT NOT NULL DEFAULT 'IDR',
    fiscal_year_start_month INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
    onboarding_completed    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS entity_level TEXT NOT NULL DEFAULT 'unit';

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS parent_entity_id TEXT NULL;

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS reporting_scope TEXT NOT NULL DEFAULT 'full_5_fat';

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS wa_aliases TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS erp_branch_code TEXT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'entity_registry'::regclass
          AND conname = 'chk_entity_registry_entity_level'
    ) THEN
        ALTER TABLE entity_registry
            ADD CONSTRAINT chk_entity_registry_entity_level
            CHECK (entity_level IN ('group', 'unit', 'branch'));
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'entity_registry'::regclass
          AND conname = 'chk_entity_registry_reporting_scope'
    ) THEN
        ALTER TABLE entity_registry
            ADD CONSTRAINT chk_entity_registry_reporting_scope
            CHECK (reporting_scope IN ('full_5_fat', 'pnl_cash_only'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_entity_registry_parent
    ON entity_registry (company_id, parent_entity_id, entity_level);
