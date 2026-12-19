-- Skema otomatisasi penjadwal berbasis WIB, log eksekusi admin, dan kredensial sumber data live.

DO $$
DECLARE
    con_rec RECORD;
BEGIN
    FOR con_rec IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'actuals_data_sources'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%source_type%'
    LOOP
        EXECUTE format('ALTER TABLE actuals_data_sources DROP CONSTRAINT IF EXISTS %I', con_rec.conname);
    END LOOP;

    ALTER TABLE actuals_data_sources
        ADD CONSTRAINT chk_actuals_data_sources_source_type
        CHECK (source_type IN (
            'dummy_seeded',
            'spreadsheet_upload',
            'accurate_online',
            'mekari_jurnal',
            'google_sheets_live',
            'local_folder_sync'
        ));

    FOR con_rec IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'actuals_import_batches'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%source_type%'
    LOOP
        EXECUTE format('ALTER TABLE actuals_import_batches DROP CONSTRAINT IF EXISTS %I', con_rec.conname);
    END LOOP;

    ALTER TABLE actuals_import_batches
        ADD CONSTRAINT chk_actuals_import_batches_source_type
        CHECK (source_type IN (
            'spreadsheet_upload',
            'accurate_online',
            'mekari_jurnal',
            'google_sheets_live',
            'local_folder_sync'
        ));

    FOR con_rec IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'web_notifications'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%category%'
    LOOP
        EXECUTE format('ALTER TABLE web_notifications DROP CONSTRAINT IF EXISTS %I', con_rec.conname);
    END LOOP;

    ALTER TABLE web_notifications
        ADD CONSTRAINT chk_web_notifications_category
        CHECK (category IN (
            'ap_due',
            'ar_due',
            'cash_floor',
            'cost_spike',
            'consolidation',
            'daily_digest',
            'weekly_digest',
            'monthly_digest',
            'sync_warning'
        ));
END $$;

CREATE TABLE IF NOT EXISTS automation_scheduler_settings (
    company_id              TEXT PRIMARY KEY,
    enabled                 BOOLEAN NOT NULL DEFAULT TRUE,
    send_whatsapp_live      BOOLEAN NOT NULL DEFAULT TRUE,
    sync_interval_minutes   INTEGER NOT NULL DEFAULT 30 CHECK (sync_interval_minutes BETWEEN 15 AND 60),
    weekly_enabled          BOOLEAN NOT NULL DEFAULT TRUE,
    weekly_day_of_week      INTEGER NOT NULL DEFAULT 1 CHECK (weekly_day_of_week BETWEEN 1 AND 7),
    weekly_time_wib         TEXT NOT NULL DEFAULT '08:00' CHECK (weekly_time_wib ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    monthly_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    monthly_day_of_month    INTEGER NOT NULL DEFAULT 1 CHECK (monthly_day_of_month BETWEEN 1 AND 28),
    monthly_time_wib        TEXT NOT NULL DEFAULT '08:30' CHECK (monthly_time_wib ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    updated_by              TEXT NOT NULL DEFAULT 'system',
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS automation_run_logs (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    job_type        TEXT NOT NULL CHECK (
        job_type IN ('sync', 'daily_alerts', 'weekly_digest', 'monthly_digest')
    ),
    entity_id       TEXT,
    trigger_mode    TEXT NOT NULL DEFAULT 'scheduled' CHECK (trigger_mode IN ('scheduled', 'manual')),
    status          TEXT NOT NULL CHECK (status IN ('ok', 'skipped', 'warning', 'error')),
    summary         TEXT NOT NULL,
    details_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_automation_run_logs_company_started
    ON automation_run_logs (company_id, started_at DESC);

CREATE TABLE IF NOT EXISTS live_source_credentials (
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    source_type     TEXT NOT NULL CHECK (source_type IN ('google_sheets_live', 'local_folder_sync')),
    secret_enc      TEXT NOT NULL DEFAULT '',
    client_email    TEXT NOT NULL DEFAULT '',
    updated_by      TEXT NOT NULL DEFAULT 'system',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (company_id, entity_id, source_type)
);
