-- Fase 1: Jembatan antrean draf faktur OCR WhatsApp ke Monitoring Harian
-- dan pencatatan pengiriman notifikasi WhatsApp untuk edisi Laporan Resmi.

CREATE TABLE IF NOT EXISTS monitoring_invoice_drafts (
    id              TEXT PRIMARY KEY,
    company_id      TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    entity_name     TEXT NOT NULL,
    invoice_number  TEXT NOT NULL,
    supplier_name   TEXT NOT NULL,
    item_name       TEXT NOT NULL,
    item_category   TEXT NOT NULL DEFAULT 'Bahan Baku',
    purchase_date   DATE NOT NULL,
    term_days       INTEGER NOT NULL DEFAULT 14 CHECK (term_days >= 0),
    due_date        DATE NOT NULL,
    amount_idr      NUMERIC(18, 2) NOT NULL CHECK (amount_idr > 0),
    confidence      NUMERIC(5, 4) NOT NULL DEFAULT 0.0000 CHECK (confidence >= 0 AND confidence <= 1),
    status          TEXT NOT NULL DEFAULT 'pending_review'
                    CHECK (status IN ('pending_review', 'approved', 'rejected')),
    source_channel  TEXT NOT NULL DEFAULT 'whatsapp_ocr',
    delivery_key    TEXT UNIQUE,
    reviewed_by     TEXT,
    review_note     TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_monitoring_invoice_drafts_scope
    ON monitoring_invoice_drafts (company_id, entity_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS publication_wa_dispatches (
    id                      TEXT PRIMARY KEY,
    publication_id          TEXT NOT NULL REFERENCES publications(id) ON DELETE RESTRICT,
    company_id              TEXT NOT NULL,
    entity_id               TEXT NOT NULL,
    mode                    TEXT NOT NULL CHECK (mode IN ('dry_run', 'sent', 'blocked')),
    wa_distribution_approved BOOLEAN NOT NULL DEFAULT FALSE,
    recipient_mask          TEXT NOT NULL DEFAULT '',
    approval_actor          TEXT NOT NULL,
    message_sha256          TEXT NOT NULL CHECK (LENGTH(message_sha256) = 64),
    message_preview         TEXT NOT NULL,
    gateway_status          TEXT NOT NULL DEFAULT '',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publication_wa_dispatches_pub
    ON publication_wa_dispatches (publication_id, created_at DESC);
