-- Skema operasional runtime verifat-bot (Web + WhatsApp), pengingat 5 aturan, dan konfigurasi LLM.

CREATE TABLE IF NOT EXISTS user_wa_bindings (
    user_id         TEXT PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
    company_id      TEXT NOT NULL,
    phone_enc       TEXT NOT NULL,
    phone_sha256    TEXT NOT NULL UNIQUE CHECK (LENGTH(phone_sha256) = 64),
    masked_number   TEXT NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_wa_bindings_company
    ON user_wa_bindings (company_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS alert_rule_configs (
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    rule_key        TEXT NOT NULL CHECK (
        rule_key IN (
            'ap_due_urgent',
            'ar_due_urgent',
            'cash_floor_warning',
            'spend_price_spike',
            'daily_digest'
        )
    ),
    enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    schedule_wib    TEXT NOT NULL DEFAULT '08:00' CHECK (schedule_wib ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    threshold_days  INTEGER CHECK (threshold_days IS NULL OR threshold_days BETWEEN 0 AND 90),
    threshold_pct   NUMERIC(6, 2) CHECK (threshold_pct IS NULL OR threshold_pct BETWEEN 0.00 AND 100.00),
    channels        TEXT[] NOT NULL DEFAULT ARRAY['web', 'whatsapp']::TEXT[]
                    CHECK (channels <@ ARRAY['web', 'whatsapp']::TEXT[]),
    updated_by      TEXT NOT NULL DEFAULT 'system',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (company_id, entity_id, rule_key)
);

CREATE TABLE IF NOT EXISTS web_notifications (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (
        category IN ('ap_due', 'ar_due', 'cash_floor', 'cost_spike', 'consolidation', 'daily_digest')
    ),
    severity        TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    title           TEXT NOT NULL,
    summary         TEXT NOT NULL,
    amount_idr      NUMERIC(18, 2),
    due_date        DATE,
    target_route    TEXT NOT NULL DEFAULT '/monitoring',
    status          TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'snoozed', 'resolved')),
    snoozed_until   TIMESTAMPTZ,
    dedup_key       TEXT NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_web_notifications_lookup
    ON web_notifications (company_id, entity_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS wa_conversation_state (
    user_id             TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    company_id          TEXT NOT NULL,
    turns_json          JSONB NOT NULL DEFAULT '[]'::jsonb,
    active_entity_id    TEXT,
    active_period_id    TEXT,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, company_id)
);

CREATE TABLE IF NOT EXISTS llm_provider_configs (
    company_id      TEXT PRIMARY KEY,
    provider        TEXT NOT NULL DEFAULT 'deterministic'
                    CHECK (provider IN ('gemini', 'ollama', 'deterministic')),
    model_name      TEXT NOT NULL DEFAULT 'gemini-2.5-flash-lite',
    api_key_enc     TEXT NOT NULL DEFAULT '',
    base_url        TEXT NOT NULL DEFAULT '',
    timeout_sec     INTEGER NOT NULL DEFAULT 15 CHECK (timeout_sec BETWEEN 3 AND 120),
    max_daily_calls INTEGER NOT NULL DEFAULT 250 CHECK (max_daily_calls BETWEEN 0 AND 100000),
    updated_by      TEXT NOT NULL DEFAULT 'system',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alert_dispatch_logs (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    rule_key        TEXT NOT NULL,
    dispatch_date   DATE NOT NULL,
    channel         TEXT NOT NULL CHECK (channel IN ('web', 'whatsapp')),
    target_hash     TEXT NOT NULL,
    payload_sha256  TEXT NOT NULL CHECK (LENGTH(payload_sha256) = 64),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, entity_id, rule_key, dispatch_date, channel, target_hash)
);
