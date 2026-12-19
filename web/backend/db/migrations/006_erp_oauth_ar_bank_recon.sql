-- Fase 3: Token OAuth 2.0 ERP terenkripsi, Piutang Usaha (AR Aging), dan Rekonsiliasi Mutasi Bank.

CREATE TABLE IF NOT EXISTS erp_oauth_states (
    state       TEXT PRIMARY KEY,
    company_id  TEXT NOT NULL,
    entity_id   TEXT NOT NULL,
    provider    TEXT NOT NULL CHECK (provider IN ('accurate_online', 'mekari_jurnal')),
    mode        TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'sandbox')),
    user_id     TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_oauth_tokens (
    company_id        TEXT NOT NULL,
    entity_id         TEXT NOT NULL,
    provider          TEXT NOT NULL CHECK (provider IN ('accurate_online', 'mekari_jurnal')),
    mode              TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'sandbox')),
    access_token_enc  TEXT NOT NULL,
    refresh_token_enc TEXT NOT NULL DEFAULT '',
    session_id_enc    TEXT NOT NULL DEFAULT '',
    api_base_url      TEXT NOT NULL DEFAULT '',
    token_expires_at  TIMESTAMPTZ,
    connected_by      TEXT NOT NULL,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (company_id, entity_id, provider)
);

CREATE TABLE IF NOT EXISTS monitoring_ar_invoices (
    id            TEXT PRIMARY KEY,
    company_id    TEXT NOT NULL,
    entity_id     TEXT NOT NULL,
    entity_name   TEXT NOT NULL,
    invoice_id    TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    invoice_date  DATE NOT NULL,
    due_date      DATE NOT NULL,
    amount_idr    NUMERIC(18, 2) NOT NULL CHECK (amount_idr > 0),
    paid_idr      NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (paid_idr >= 0),
    status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'partial', 'paid')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, entity_id, invoice_id)
);

CREATE INDEX IF NOT EXISTS idx_monitoring_ar_scope
    ON monitoring_ar_invoices (company_id, entity_id, status, due_date);

CREATE TABLE IF NOT EXISTS bank_statement_lines (
    id               TEXT PRIMARY KEY,
    company_id       TEXT NOT NULL,
    entity_id        TEXT NOT NULL,
    txn_date         DATE NOT NULL,
    direction        TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
    amount_idr       NUMERIC(18, 2) NOT NULL CHECK (amount_idr > 0),
    reference        TEXT NOT NULL DEFAULT '',
    counterparty     TEXT NOT NULL DEFAULT '',
    bank_balance_idr NUMERIC(18, 2),
    source_format    TEXT NOT NULL DEFAULT 'csv' CHECK (source_format IN ('csv', 'mt940')),
    line_sha256      TEXT NOT NULL UNIQUE CHECK (LENGTH(line_sha256) = 64),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_statement_scope
    ON bank_statement_lines (company_id, entity_id, txn_date DESC);

CREATE TABLE IF NOT EXISTS bank_recon_matches (
    statement_line_id TEXT PRIMARY KEY REFERENCES bank_statement_lines(id) ON DELETE CASCADE,
    target_type       TEXT NOT NULL CHECK (target_type IN ('ar', 'ap', 'manual')),
    target_ref        TEXT NOT NULL DEFAULT '',
    match_confidence  NUMERIC(5, 4) NOT NULL DEFAULT 0.0000,
    status            TEXT NOT NULL DEFAULT 'unmatched'
                      CHECK (status IN ('auto_matched', 'confirmed', 'unmatched')),
    matched_by        TEXT NOT NULL DEFAULT 'system',
    matched_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
