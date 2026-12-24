-- Migrasi 014: Basis pengetahuan Hybrid RAG (pgvector + FTS + pg_trgm) dan kolom steps_json pada llm_trace_logs.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
        CREATE EXTENSION IF NOT EXISTS vector;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS company_knowledge_docs (
    doc_id      TEXT PRIMARY KEY,
    company_id  TEXT NOT NULL,
    entity_id   TEXT NULL,
    title       TEXT NOT NULL,
    doc_type    TEXT NOT NULL CHECK (doc_type IN ('sop', 'policy', 'kpi_target', 'meeting_note', 'contract')),
    source_ref  TEXT NOT NULL DEFAULT '',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_by  TEXT NOT NULL,
    updated_by  TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_company_knowledge_docs_lookup
    ON company_knowledge_docs (company_id, is_active, entity_id);

CREATE TABLE IF NOT EXISTS company_knowledge_chunks (
    chunk_id       TEXT PRIMARY KEY,
    doc_id         TEXT NOT NULL REFERENCES company_knowledge_docs(doc_id) ON DELETE CASCADE,
    company_id     TEXT NOT NULL,
    entity_id      TEXT NULL,
    chunk_index    INTEGER NOT NULL,
    content        TEXT NOT NULL,
    content_sha256 TEXT NOT NULL,
    search_tsv     TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(content, ''))) STORED,
    embedding_vec  DOUBLE PRECISION[] NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_tsv
    ON company_knowledge_chunks USING GIN (search_tsv);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_rbac
    ON company_knowledge_chunks (company_id, entity_id);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'company_knowledge_chunks'
              AND column_name = 'embedding'
        ) THEN
            ALTER TABLE company_knowledge_chunks ADD COLUMN embedding vector(768);
        END IF;
        CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw
            ON company_knowledge_chunks USING hnsw (embedding vector_cosine_ops)
            WITH (m = 16, ef_construction = 64);
    END IF;
END $$;

ALTER TABLE llm_trace_logs
    ADD COLUMN IF NOT EXISTS steps_json JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE admin_audit_logs
    DROP CONSTRAINT IF EXISTS admin_audit_logs_resource_type_check;

ALTER TABLE admin_audit_logs
    ADD CONSTRAINT admin_audit_logs_resource_type_check CHECK (
        resource_type IN (
            'user',
            'entity',
            'llm_profile',
            'alert_rule',
            'wa_binding',
            'scheduler',
            'company_context',
            'company_knowledge'
        )
    );
