-- Migrasi 013: Memori konteks 3 lapis, pencatatan jejak LLM, tiket persetujuan LangGraph, dan deduplikasi webhook WA.

CREATE TABLE IF NOT EXISTS company_context_entries (
    entry_id    TEXT PRIMARY KEY,
    company_id  TEXT NOT NULL,
    category    TEXT NOT NULL CHECK (category IN ('company_profile', 'policy', 'glossary', 'business_rule')),
    title       TEXT NOT NULL,
    content     TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 100,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by  TEXT NOT NULL DEFAULT 'system',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_company_context_entries_lookup
    ON company_context_entries (company_id, is_active, sort_order);

CREATE TABLE IF NOT EXISTS entity_context_notes (
    note_id     TEXT PRIMARY KEY,
    company_id  TEXT NOT NULL,
    entity_id   TEXT NOT NULL,
    period_id   TEXT NULL,
    note_type   TEXT NOT NULL CHECK (note_type IN ('operational', 'variance', 'policy', 'event')),
    content     TEXT NOT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_by  TEXT NOT NULL DEFAULT 'system',
    updated_by  TEXT NOT NULL DEFAULT 'system',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entity_context_notes_lookup
    ON entity_context_notes (company_id, entity_id, period_id);

ALTER TABLE wa_conversation_state
    ADD COLUMN IF NOT EXISTS entity_states_json JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS llm_trace_logs (
    trace_id              TEXT PRIMARY KEY,
    company_id            TEXT NOT NULL,
    entity_id             TEXT NULL,
    channel               TEXT NOT NULL DEFAULT 'whatsapp',
    provider              TEXT NOT NULL,
    model_name            TEXT NOT NULL DEFAULT '',
    graph_name            TEXT NOT NULL DEFAULT 'fast_path',
    latency_ms            INTEGER NOT NULL DEFAULT 0,
    prompt_tokens_est     INTEGER NOT NULL DEFAULT 0,
    completion_tokens_est INTEGER NOT NULL DEFAULT 0,
    audit_passed          BOOLEAN NOT NULL DEFAULT TRUE,
    fallback_used         BOOLEAN NOT NULL DEFAULT FALSE,
    error_code            TEXT NOT NULL DEFAULT '',
    source_sha256         TEXT NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_llm_trace_logs_company_created
    ON llm_trace_logs (company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS approval_workflow_tickets (
    ticket_id              TEXT PRIMARY KEY,
    ticket_code            TEXT NOT NULL UNIQUE,
    thread_id              TEXT NOT NULL UNIQUE,
    company_id             TEXT NOT NULL,
    entity_id              TEXT NOT NULL,
    cycle                  TEXT NOT NULL,
    period_id              TEXT NOT NULL,
    action_type            TEXT NOT NULL CHECK (action_type IN ('approve_correction', 'publish_report')),
    payload_json           JSONB NOT NULL DEFAULT '{}'::jsonb,
    expected_revision      INTEGER NOT NULL,
    expected_source_sha256 TEXT NOT NULL,
    status                 TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'stale_cancelled', 'expired')),
    requested_by           TEXT NOT NULL,
    decided_by             TEXT NULL,
    decision_channel       TEXT NULL CHECK (decision_channel IS NULL OR decision_channel IN ('web', 'whatsapp', 'system')),
    decision_note          TEXT NOT NULL DEFAULT '',
    expires_at             TIMESTAMPTZ NOT NULL,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at             TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_approval_workflow_tickets_lookup
    ON approval_workflow_tickets (company_id, status, expires_at);

CREATE TABLE IF NOT EXISTS wa_webhook_dedup_events (
    event_id    TEXT PRIMARY KEY,
    company_id  TEXT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_webhook_dedup_events_received
    ON wa_webhook_dedup_events (received_at);

ALTER TABLE admin_audit_logs
    DROP CONSTRAINT IF EXISTS admin_audit_logs_resource_type_check;

ALTER TABLE admin_audit_logs
    ADD CONSTRAINT admin_audit_logs_resource_type_check CHECK (
        resource_type IN ('user', 'entity', 'llm_profile', 'alert_rule', 'wa_binding', 'scheduler', 'company_context')
    );
