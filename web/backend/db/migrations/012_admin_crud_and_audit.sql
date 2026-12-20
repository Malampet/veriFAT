-- Migrasi 012: Log audit Admin terkunci permanen, profil penyedia LLM multi-peran, dan penanda arsip.

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    actor_user_id   TEXT NULL,
    actor_username  TEXT NOT NULL,
    resource_type   TEXT NOT NULL CHECK (
        resource_type IN ('user', 'entity', 'llm_profile', 'alert_rule', 'wa_binding', 'scheduler')
    ),
    resource_id     TEXT NOT NULL,
    action          TEXT NOT NULL CHECK (
        action IN ('create', 'update', 'deactivate', 'reactivate', 'delete', 'reset', 'clone', 'test')
    ),
    summary         TEXT NOT NULL,
    metadata_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_company_created
    ON admin_audit_logs (company_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_admin_audit_logs_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Log audit Admin bersifat tetap dan tidak dapat diubah.';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Log audit Admin tersimpan permanen dan tidak dapat dihapus.';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_audit_logs_no_update ON admin_audit_logs;
CREATE TRIGGER trg_admin_audit_logs_no_update
    BEFORE UPDATE ON admin_audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION prevent_admin_audit_logs_mutation();

DROP TRIGGER IF EXISTS trg_admin_audit_logs_no_delete ON admin_audit_logs;
CREATE TRIGGER trg_admin_audit_logs_no_delete
    BEFORE DELETE ON admin_audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION prevent_admin_audit_logs_mutation();

CREATE TABLE IF NOT EXISTS llm_provider_profiles (
    profile_id           TEXT PRIMARY KEY,
    company_id           TEXT NOT NULL,
    profile_name         TEXT NOT NULL,
    provider             TEXT NOT NULL CHECK (provider IN ('gemini', 'ollama', 'deterministic')),
    model_name           TEXT NOT NULL,
    api_key_enc          TEXT NOT NULL DEFAULT '',
    base_url             TEXT NOT NULL DEFAULT '',
    timeout_sec          INTEGER NOT NULL DEFAULT 15 CHECK (timeout_sec BETWEEN 3 AND 120),
    max_daily_calls      INTEGER NOT NULL DEFAULT 250 CHECK (max_daily_calls BETWEEN 0 AND 100000),
    role                 TEXT NOT NULL CHECK (role IN ('primary', 'fallback', 'standby')),
    is_system_default    BOOLEAN NOT NULL DEFAULT FALSE,
    last_test_ok         BOOLEAN NULL,
    last_test_at         TIMESTAMPTZ NULL,
    last_test_latency_ms INTEGER NULL,
    last_test_message    TEXT NOT NULL DEFAULT '',
    updated_by           TEXT NOT NULL DEFAULT 'system',
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_llm_profiles_company_primary
    ON llm_provider_profiles (company_id)
    WHERE role = 'primary';

CREATE UNIQUE INDEX IF NOT EXISTS uq_llm_profiles_company_fallback
    ON llm_provider_profiles (company_id)
    WHERE role = 'fallback';

CREATE INDEX IF NOT EXISTS idx_llm_provider_profiles_company
    ON llm_provider_profiles (company_id, created_at ASC);

-- Salin konfigurasi LLM tunggal yang sudah ada secara non-destruktif sebagai profil utama.
INSERT INTO llm_provider_profiles (
    profile_id, company_id, profile_name, provider, model_name, api_key_enc, base_url,
    timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at, created_at
)
SELECT
    CASE
        WHEN c.provider = 'deterministic' THEN 'llm_det_' || SUBSTRING(md5(c.company_id), 1, 16)
        ELSE 'llm_cfg_' || SUBSTRING(md5(c.company_id), 1, 16)
    END,
    c.company_id,
    CASE
        WHEN c.provider = 'gemini' THEN 'Gemini Utama'
        WHEN c.provider = 'ollama' THEN 'Ollama Lokal'
        ELSE 'Mode Deterministik'
    END,
    c.provider,
    c.model_name,
    c.api_key_enc,
    c.base_url,
    c.timeout_sec,
    c.max_daily_calls,
    'primary',
    CASE WHEN c.provider = 'deterministic' THEN TRUE ELSE FALSE END,
    c.updated_by,
    c.updated_at,
    c.updated_at
FROM llm_provider_configs c
WHERE NOT EXISTS (
    SELECT 1 FROM llm_provider_profiles p
    WHERE p.company_id = c.company_id AND p.role = 'primary'
)
ON CONFLICT (profile_id) DO NOTHING;

-- Pastikan setiap perusahaan memiliki profil bawaan sistem deterministik.
INSERT INTO llm_provider_profiles (
    profile_id, company_id, profile_name, provider, model_name, api_key_enc, base_url,
    timeout_sec, max_daily_calls, role, is_system_default, updated_by, updated_at, created_at
)
SELECT
    'llm_det_' || SUBSTRING(md5(co.company_id), 1, 16),
    co.company_id,
    'Mode Deterministik',
    'deterministic',
    'deterministic',
    '',
    '',
    15,
    0,
    CASE
        WHEN EXISTS (
            SELECT 1 FROM llm_provider_profiles p
            WHERE p.company_id = co.company_id AND p.role = 'primary'
        ) THEN 'standby'
        ELSE 'primary'
    END,
    TRUE,
    'system',
    NOW(),
    NOW()
FROM (
    SELECT DISTINCT company_id FROM company_profiles
    UNION
    SELECT DISTINCT company_id FROM entity_registry
    UNION
    SELECT DISTINCT company_id FROM app_users
    UNION
    SELECT DISTINCT company_id FROM llm_provider_configs
) co
WHERE NOT EXISTS (
    SELECT 1 FROM llm_provider_profiles p
    WHERE p.company_id = co.company_id AND p.is_system_default = TRUE
)
ON CONFLICT (profile_id) DO NOTHING;

ALTER TABLE app_users
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS archived_by TEXT NULL;

ALTER TABLE entity_registry
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS archived_by TEXT NULL;
