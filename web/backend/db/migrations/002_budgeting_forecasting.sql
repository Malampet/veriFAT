-- Skema perencanaan anggaran, prakiraan bergulir, sumber data aktual, dan pemetaan COA.

CREATE TABLE IF NOT EXISTS planning_scenarios (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    fiscal_year     INTEGER NOT NULL CHECK (fiscal_year BETWEEN 2020 AND 2100),
    scenario_key    TEXT NOT NULL CHECK (LENGTH(TRIM(scenario_key)) BETWEEN 1 AND 64),
    scenario_name   TEXT NOT NULL,
    method          TEXT NOT NULL DEFAULT 'hybrid'
                    CHECK (method IN ('hybrid', 'driver_based', 'historical_growth')),
    cutoff_period   TEXT NOT NULL CHECK (cutoff_period ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'),
    drivers_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    overrides_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
    status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'committed')),
    revision        INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    updated_by      TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, entity_id, fiscal_year, scenario_key)
);

CREATE INDEX IF NOT EXISTS idx_planning_scenarios_scope
    ON planning_scenarios (company_id, entity_id, fiscal_year);

CREATE TABLE IF NOT EXISTS planning_versions (
    id                      TEXT PRIMARY KEY,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    fiscal_year             INTEGER NOT NULL CHECK (fiscal_year BETWEEN 2020 AND 2100),
    basis_type              TEXT NOT NULL CHECK (basis_type IN ('budget', 'forecast')),
    version_no              INTEGER NOT NULL CHECK (version_no >= 1),
    scenario_id             TEXT NOT NULL REFERENCES planning_scenarios(id) ON DELETE RESTRICT,
    scenario_key            TEXT NOT NULL,
    cutoff_period           TEXT NOT NULL CHECK (cutoff_period ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'),
    snapshot_sha256         TEXT NOT NULL CHECK (LENGTH(snapshot_sha256) = 64),
    summary_json            JSONB NOT NULL DEFAULT '{}'::jsonb,
    note                    TEXT NOT NULL DEFAULT '',
    committed_by            TEXT NOT NULL,
    committed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    duckdb_ingestion_run_id TEXT NOT NULL,
    UNIQUE (company_id, entity_id, fiscal_year, basis_type, version_no)
);

CREATE INDEX IF NOT EXISTS idx_planning_versions_scope
    ON planning_versions (company_id, entity_id, fiscal_year, basis_type, version_no DESC);

CREATE OR REPLACE FUNCTION prevent_planning_versions_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Versi anggaran dan prakiraan resmi terkunci permanen. Tetapkan versi baru untuk perubahan.';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Versi anggaran dan prakiraan resmi tersimpan permanen dan tidak dapat dihapus.';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_planning_versions_no_update ON planning_versions;
CREATE TRIGGER trg_planning_versions_no_update
    BEFORE UPDATE ON planning_versions
    FOR EACH ROW
    EXECUTE FUNCTION prevent_planning_versions_mutation();

DROP TRIGGER IF EXISTS trg_planning_versions_no_delete ON planning_versions;
CREATE TRIGGER trg_planning_versions_no_delete
    BEFORE DELETE ON planning_versions
    FOR EACH ROW
    EXECUTE FUNCTION prevent_planning_versions_mutation();

CREATE TABLE IF NOT EXISTS actuals_data_sources (
    id                  TEXT PRIMARY KEY,
    company_id          TEXT NOT NULL,
    entity_id           TEXT NOT NULL,
    source_type         TEXT NOT NULL DEFAULT 'dummy_seeded'
                        CHECK (source_type IN ('dummy_seeded', 'spreadsheet_upload', 'accurate_online', 'mekari_jurnal')),
    connection_status   TEXT NOT NULL DEFAULT 'active'
                        CHECK (connection_status IN ('active', 'configured', 'pending_oauth', 'error')),
    profile_name        TEXT NOT NULL DEFAULT 'Data Simulasi 2026',
    metadata_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_sync_at        TIMESTAMPTZ,
    updated_by          TEXT NOT NULL DEFAULT 'system',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, entity_id)
);

CREATE TABLE IF NOT EXISTS actuals_import_batches (
    id                      TEXT PRIMARY KEY,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    source_type             TEXT NOT NULL
                            CHECK (source_type IN ('spreadsheet_upload', 'accurate_online', 'mekari_jurnal')),
    source_format           TEXT NOT NULL DEFAULT 'auto',
    filename                TEXT NOT NULL DEFAULT '',
    source_sha256           TEXT NOT NULL CHECK (LENGTH(source_sha256) = 64),
    valid_row_count         INTEGER NOT NULL DEFAULT 0 CHECK (valid_row_count >= 0),
    unmapped_row_count      INTEGER NOT NULL DEFAULT 0 CHECK (unmapped_row_count >= 0),
    error_row_count         INTEGER NOT NULL DEFAULT 0 CHECK (error_row_count >= 0),
    status                  TEXT NOT NULL DEFAULT 'preview'
                            CHECK (status IN ('preview', 'committed', 'rejected')),
    preview_json            JSONB NOT NULL DEFAULT '{}'::jsonb,
    duckdb_ingestion_run_id TEXT,
    created_by              TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    committed_by            TEXT,
    committed_at            TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_actuals_import_batches_scope
    ON actuals_import_batches (company_id, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS coa_mapping_overrides (
    id                  BIGSERIAL PRIMARY KEY,
    company_id          TEXT NOT NULL,
    entity_id           TEXT NOT NULL,
    local_account_code  TEXT NOT NULL CHECK (LENGTH(TRIM(local_account_code)) BETWEEN 1 AND 64),
    local_account_name  TEXT NOT NULL DEFAULT '',
    group_account_code  TEXT NOT NULL CHECK (group_account_code ~ '^GRP-[A-Z0-9-]+$'),
    statement_category  TEXT NOT NULL DEFAULT 'laba_rugi'
                        CHECK (statement_category IN ('laba_rugi', 'arus_kas', 'proyeksi_kas', 'neraca', 'pajak')),
    normal_sign         TEXT NOT NULL DEFAULT 'debit'
                        CHECK (normal_sign IN ('debit', 'credit', 'positive', 'negative')),
    updated_by          TEXT NOT NULL,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, entity_id, local_account_code)
);

CREATE INDEX IF NOT EXISTS idx_coa_mapping_overrides_scope
    ON coa_mapping_overrides (company_id, entity_id);
