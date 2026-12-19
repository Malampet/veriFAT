-- Fase 4: Rincian jurnal/faktur untuk penelusuran varians (drill-down) dan Daftar Periksa Tutup Buku.

CREATE TABLE IF NOT EXISTS journal_entry_lines (
    id                 TEXT PRIMARY KEY,
    company_id         TEXT NOT NULL,
    entity_id          TEXT NOT NULL,
    period_id          TEXT NOT NULL,
    group_account_code TEXT NOT NULL,
    local_account_code TEXT NOT NULL DEFAULT '',
    txn_date           DATE NOT NULL,
    doc_ref            TEXT NOT NULL,
    counterparty       TEXT NOT NULL,
    description        TEXT NOT NULL,
    amount_decimal     NUMERIC(18, 2) NOT NULL,
    unit_volume        NUMERIC(18, 4) NOT NULL DEFAULT 1.0000,
    unit_price         NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    source_type        TEXT NOT NULL DEFAULT 'ledger_reconciled',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_lines_lookup
    ON journal_entry_lines (company_id, entity_id, period_id, group_account_code);

CREATE TABLE IF NOT EXISTS close_checklist_items (
    company_id  TEXT NOT NULL,
    entity_id   TEXT NOT NULL,
    period_id   TEXT NOT NULL,
    step_key    TEXT NOT NULL CHECK (
        step_key IN ('actuals_uploaded', 'tieouts_passed', 'analyst_reviewed', 'ready_for_consolidation')
    ),
    status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'blocked')),
    updated_by  TEXT NOT NULL DEFAULT 'system',
    note        TEXT NOT NULL DEFAULT '',
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (company_id, entity_id, period_id, step_key)
);
