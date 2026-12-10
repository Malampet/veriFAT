-- Skema operasional transaksional PostgreSQL 16 untuk veriFAT Web.
-- Seluruh angka laporan 5 FAT tetap bersumber dari DuckDB analitik.

CREATE TABLE IF NOT EXISTS schema_migrations (
    version     TEXT PRIMARY KEY,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_users (
    id              TEXT PRIMARY KEY,
    username        TEXT NOT NULL UNIQUE,
    full_name       TEXT NOT NULL,
    company_id      TEXT NOT NULL,
    password_hash   TEXT NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (LENGTH(TRIM(username)) >= 2),
    CHECK (LENGTH(TRIM(company_id)) >= 2)
);

CREATE TABLE IF NOT EXISTS user_scopes (
    id              BIGSERIAL PRIMARY KEY,
    user_id         TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    is_group_scope  BOOLEAN NOT NULL DEFAULT FALSE,
    permissions     TEXT[] NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, company_id, entity_id),
    CHECK (cardinality(permissions) > 0),
    CHECK (permissions <@ ARRAY['read', 'edit', 'approve', 'run', 'publish']::TEXT[])
);

CREATE INDEX IF NOT EXISTS idx_user_scopes_user
    ON user_scopes (user_id, company_id);

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id      TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    token_sha256    TEXT NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (LENGTH(token_sha256) = 64)
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active
    ON user_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS workspace_drafts (
    scope_key           TEXT PRIMARY KEY,
    company_id          TEXT NOT NULL,
    entity_id           TEXT NOT NULL,
    cycle               TEXT NOT NULL CHECK (cycle IN ('monthly', 'quarterly', 'annual')),
    period_id           TEXT NOT NULL,
    revision            INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
    body                JSONB NOT NULL DEFAULT '{}'::jsonb,
    proposer_user_id    TEXT REFERENCES app_users(id) ON DELETE SET NULL,
    updated_by          TEXT NOT NULL,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_drafts_scope_parts
    ON workspace_drafts (company_id, entity_id, cycle, period_id);

CREATE TABLE IF NOT EXISTS approved_corrections (
    id                      BIGSERIAL PRIMARY KEY,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    period_id               TEXT NOT NULL,
    local_account_code      TEXT NOT NULL,
    counterparty_entity_id  TEXT NOT NULL DEFAULT 'EXTERNAL',
    source_amount           NUMERIC(18, 2) NOT NULL,
    effective_amount        NUMERIC(18, 2) NOT NULL,
    corrected_amount        NUMERIC(18, 2) NOT NULL,
    reason                  TEXT NOT NULL,
    evidence_ref            TEXT NOT NULL,
    proposer                TEXT NOT NULL,
    approver                TEXT NOT NULL,
    approved_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (corrected_amount <> effective_amount),
    CHECK (LENGTH(TRIM(reason)) > 0),
    CHECK (LENGTH(TRIM(evidence_ref)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_approved_corrections_scope
    ON approved_corrections (company_id, entity_id, period_id);

CREATE TABLE IF NOT EXISTS correction_audits (
    correction_id   BIGINT PRIMARY KEY REFERENCES approved_corrections(id) ON DELETE RESTRICT,
    receipt         JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_runs (
    id                      TEXT PRIMARY KEY,
    scope_key               TEXT NOT NULL,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    cycle                   TEXT NOT NULL CHECK (cycle IN ('monthly', 'quarterly', 'annual')),
    period_id               TEXT NOT NULL,
    revision                INTEGER NOT NULL CHECK (revision >= 0),
    fingerprint             TEXT NOT NULL,
    source_sha256           TEXT NOT NULL CHECK (LENGTH(source_sha256) = 64),
    correction_watermark    BIGINT NOT NULL DEFAULT 0 CHECK (correction_watermark >= 0),
    pdf_requested           BOOLEAN NOT NULL DEFAULT FALSE,
    ready                   BOOLEAN NOT NULL,
    issues                  JSONB NOT NULL DEFAULT '[]'::jsonb,
    payload                 JSONB NOT NULL,
    actor                   TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verification_runs_lookup
    ON verification_runs (scope_key, revision, fingerprint, created_at DESC);

CREATE TABLE IF NOT EXISTS publications (
    id                      TEXT PRIMARY KEY,
    scope_key               TEXT NOT NULL,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    cycle                   TEXT NOT NULL CHECK (cycle IN ('monthly', 'quarterly', 'annual')),
    period_id               TEXT NOT NULL,
    version                 INTEGER NOT NULL CHECK (version >= 1),
    run_id                  TEXT NOT NULL UNIQUE REFERENCES verification_runs(id) ON DELETE RESTRICT,
    fingerprint             TEXT NOT NULL,
    source_sha256           TEXT NOT NULL CHECK (LENGTH(source_sha256) = 64),
    report_sha256           TEXT NOT NULL CHECK (LENGTH(report_sha256) = 64),
    correction_watermark    BIGINT NOT NULL DEFAULT 0 CHECK (correction_watermark >= 0),
    pdf_requested           BOOLEAN NOT NULL DEFAULT FALSE,
    payload                 JSONB NOT NULL,
    published_by            TEXT NOT NULL,
    verified_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (scope_key, version),
    UNIQUE (scope_key, fingerprint)
);

CREATE OR REPLACE FUNCTION prevent_publications_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Arsip terbitan bersifat tetap. Terbitkan versi baru untuk mengganti laporan.';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Arsip terbitan tersimpan permanen dan tidak dapat dihapus.';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_publications_no_update ON publications;
CREATE TRIGGER trg_publications_no_update
    BEFORE UPDATE ON publications
    FOR EACH ROW
    EXECUTE FUNCTION prevent_publications_mutation();

DROP TRIGGER IF EXISTS trg_publications_no_delete ON publications;
CREATE TRIGGER trg_publications_no_delete
    BEFORE DELETE ON publications
    FOR EACH ROW
    EXECUTE FUNCTION prevent_publications_mutation();

CREATE TABLE IF NOT EXISTS idempotency_keys (
    scope_key       TEXT NOT NULL,
    action          TEXT NOT NULL,
    idempotency_key TEXT NOT NULL CHECK (LENGTH(idempotency_key) BETWEEN 1 AND 160),
    input_sha256    TEXT NOT NULL CHECK (LENGTH(input_sha256) = 64),
    status_code     INTEGER NOT NULL DEFAULT 200 CHECK (status_code BETWEEN 100 AND 599),
    response_body   JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (scope_key, action, idempotency_key)
);
