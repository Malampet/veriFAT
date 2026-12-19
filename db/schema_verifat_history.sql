-- ============================================================================
-- veriFAT_1 | Skema DDL Basis Data Historis Lokal DuckDB
-- Target Berkas: state/analytics/verifat_history.duckdb
-- Status: APPROVED (Fase 1 - Kunci Kontrak Data)
-- Aturan Isolasi: Berkas ini 100% lokal dan tidak pernah diunggah ke Drive.
-- ============================================================================

-- 1. Dimensi Entitas (Mendukung 1 perusahaan induk hingga 10+ unit bisnis dan cabang 3 tingkat)
CREATE TABLE IF NOT EXISTS dim_entity (
    entity_id               VARCHAR NOT NULL PRIMARY KEY,
    company_id              VARCHAR NOT NULL,
    entity_name             VARCHAR NOT NULL,
    sector                  VARCHAR NOT NULL,
    entity_level            VARCHAR NOT NULL DEFAULT 'unit' CHECK (entity_level IN ('group', 'unit', 'branch')),
    parent_entity_id        VARCHAR,
    reporting_scope         VARCHAR NOT NULL DEFAULT 'full_5_fat' CHECK (reporting_scope IN ('full_5_fat', 'pnl_cash_only')),
    currency_code           VARCHAR NOT NULL DEFAULT 'IDR',
    fiscal_year_start_month INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    config_version          VARCHAR NOT NULL,
    config_sha256           VARCHAR NOT NULL CHECK (LENGTH(config_sha256) = 64),
    created_at_utc          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at_utc          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Dimensi Pemetaan Bagan Akun Lokal Unit -> Bagan Akun Grup Induk
CREATE TABLE IF NOT EXISTS dim_coa_map (
    entity_id                VARCHAR NOT NULL,
    local_account_code       VARCHAR NOT NULL,
    local_account_name       VARCHAR NOT NULL,
    group_account_code       VARCHAR NOT NULL,
    group_account_name       VARCHAR NOT NULL,
    statement_category       VARCHAR NOT NULL CHECK (
        statement_category IN ('laba_rugi', 'arus_kas', 'proyeksi_kas', 'neraca', 'pajak')
    ),
    normal_sign              VARCHAR NOT NULL CHECK (
        normal_sign IN ('debit', 'credit', 'positive', 'negative')
    ),
    aggregation_rule         VARCHAR NOT NULL CHECK (
        aggregation_rule IN ('sum', 'ending_balance', 'derived')
    ),
    is_intercompany_eligible BOOLEAN NOT NULL DEFAULT FALSE,
    effective_from           DATE NOT NULL,
    effective_to             DATE,
    config_sha256            VARCHAR NOT NULL CHECK (LENGTH(config_sha256) = 64),
    PRIMARY KEY (entity_id, local_account_code, effective_from),
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id)
);

-- 3. Metadata Audit Ingesti dan Kunci Idempotensi
CREATE TABLE IF NOT EXISTS meta_ingestion_runs (
    ingestion_run_id        VARCHAR NOT NULL PRIMARY KEY,
    idempotency_key         VARCHAR NOT NULL UNIQUE,
    company_id              VARCHAR NOT NULL,
    entity_id               VARCHAR NOT NULL,
    source_domain           VARCHAR NOT NULL CHECK (
        source_domain IN ('treasury', 'spend_ap', 'fpa_reporting', 'source_book')
    ),
    period_id               VARCHAR NOT NULL,
    source_uri              VARCHAR NOT NULL,
    source_sha256           VARCHAR NOT NULL CHECK (LENGTH(source_sha256) = 64),
    pandera_status          VARCHAR NOT NULL CHECK (
        pandera_status IN ('passed', 'quarantined', 'failed')
    ),
    row_count_loaded        INTEGER NOT NULL DEFAULT 0 CHECK (row_count_loaded >= 0),
    row_count_quarantined   INTEGER NOT NULL DEFAULT 0 CHECK (row_count_quarantined >= 0),
    provisional_flag        BOOLEAN NOT NULL DEFAULT FALSE,
    ingested_at_utc         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id)
);

-- 4. Fakta Buku Besar Bulanan (Actual, Budget, Forecast per entity_id & period_id)
CREATE TABLE IF NOT EXISTS fact_ledger_monthly (
    entity_id               VARCHAR NOT NULL,
    period_id               VARCHAR NOT NULL,
    period_date             DATE NOT NULL,
    local_account_code      VARCHAR NOT NULL,
    group_account_code      VARCHAR NOT NULL,
    statement_category      VARCHAR NOT NULL CHECK (
        statement_category IN ('laba_rugi', 'arus_kas', 'proyeksi_kas', 'neraca', 'pajak')
    ),
    basis_type              VARCHAR NOT NULL CHECK (
        basis_type IN ('actual', 'budget', 'forecast')
    ),
    comparator_status       VARCHAR NOT NULL DEFAULT 'present' CHECK (
        comparator_status IN ('present', 'unavailable', 'not_applicable', 'deferred')
    ),
    amount_decimal          DECIMAL(18, 2) NOT NULL,
    currency_code           VARCHAR NOT NULL DEFAULT 'IDR',
    counterparty_entity_id  VARCHAR NOT NULL DEFAULT 'EXTERNAL',
    is_provisional          BOOLEAN NOT NULL DEFAULT FALSE,
    source_row_count        INTEGER NOT NULL DEFAULT 1 CHECK (source_row_count >= 0),
    ingestion_run_id        VARCHAR NOT NULL,
    PRIMARY KEY (
        entity_id,
        period_id,
        local_account_code,
        basis_type,
        counterparty_entity_id
    ),
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id),
    FOREIGN KEY (ingestion_run_id) REFERENCES meta_ingestion_runs(ingestion_run_id)
);

CREATE TABLE IF NOT EXISTS fact_ledger_plan_versions AS
SELECT *, CAST(NULL AS DATE) AS effective_from FROM fact_ledger_monthly WHERE FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS plan_version_key ON fact_ledger_plan_versions
(entity_id,period_id,local_account_code,basis_type,counterparty_entity_id,effective_from);
INSERT INTO fact_ledger_plan_versions
SELECT l.*, CAST(r.ingested_at_utc AS DATE)
FROM fact_ledger_monthly l JOIN meta_ingestion_runs r USING (ingestion_run_id)
WHERE basis_type IN ('forecast','budget') AND NOT EXISTS (
    SELECT 1 FROM fact_ledger_plan_versions v WHERE v.ingestion_run_id=l.ingestion_run_id
      AND v.entity_id=l.entity_id AND v.period_id=l.period_id AND v.basis_type=l.basis_type
      AND v.local_account_code=l.local_account_code AND v.counterparty_entity_id=l.counterparty_entity_id
);

CREATE TABLE IF NOT EXISTS fact_tax_evidence (
    company_id VARCHAR NOT NULL,
    entity_id VARCHAR NOT NULL REFERENCES dim_entity(entity_id),
    period_id VARCHAR NOT NULL,
    tax_type VARCHAR NOT NULL,
    kind VARCHAR NOT NULL CHECK (kind IN ('payment','filing')),
    document_reference VARCHAR NOT NULL,
    evidence_date DATE NOT NULL,
    paid_idr DECIMAL(18,2),
    filing_status VARCHAR,
    ingestion_run_id VARCHAR NOT NULL REFERENCES meta_ingestion_runs(ingestion_run_id),
    PRIMARY KEY(company_id,entity_id,period_id,tax_type,kind,document_reference)
);

-- 5. Fakta Arus Kas Mingguan (Umpan Treasury 13 Minggu & Runway per entity_id)
CREATE TABLE IF NOT EXISTS fact_cash_weekly (
    entity_id               VARCHAR NOT NULL,
    week_start_date         DATE NOT NULL,
    period_id               VARCHAR NOT NULL,
    data_status             VARCHAR NOT NULL CHECK (data_status IN ('actual', 'forecast')),
    opening_balance         DECIMAL(18, 2) NOT NULL,
    cash_in                 DECIMAL(18, 2) NOT NULL,
    cash_out                DECIMAL(18, 2) NOT NULL,
    net_cash                DECIMAL(18, 2) NOT NULL,
    closing_balance         DECIMAL(18, 2) NOT NULL,
    peak_daily_burn         DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (peak_daily_burn >= 0.00),
    runway_days             DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (runway_days >= 0.00),
    ingestion_run_id        VARCHAR NOT NULL,
    PRIMARY KEY (entity_id, week_start_date, data_status),
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id),
    FOREIGN KEY (ingestion_run_id) REFERENCES meta_ingestion_runs(ingestion_run_id)
);

-- 6. Fakta Belanja & Utang Usaha Bulanan (Umpan Spend-AP per entity_id)
CREATE TABLE IF NOT EXISTS fact_spend_monthly (
    entity_id               VARCHAR NOT NULL,
    period_id               VARCHAR NOT NULL,
    segment_id              VARCHAR NOT NULL,
    segment_name            VARCHAR NOT NULL,
    vendor_group            VARCHAR NOT NULL,
    total_spend             DECIMAL(18, 2) NOT NULL CHECK (total_spend >= 0.00),
    open_ap_amount          DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (open_ap_amount >= 0.00),
    overdue_ap_amount       DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (overdue_ap_amount >= 0.00),
    price_variance_pct      DECIMAL(18, 6),
    split_tx_flag_count     INTEGER NOT NULL DEFAULT 0 CHECK (split_tx_flag_count >= 0),
    ingestion_run_id        VARCHAR NOT NULL,
    PRIMARY KEY (entity_id, period_id, segment_id, vendor_group),
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id),
    FOREIGN KEY (ingestion_run_id) REFERENCES meta_ingestion_runs(ingestion_run_id)
);

-- 7. Fakta Eliminasi Antar-Unit (Intercompany 10x10)
CREATE TABLE IF NOT EXISTS fact_intercompany_elim (
    consolidation_run_id    VARCHAR NOT NULL,
    consolidation_period_id VARCHAR NOT NULL,
    rule_id                 VARCHAR NOT NULL,
    elim_type               VARCHAR NOT NULL CHECK (
        elim_type IN ('revenue_cogs', 'service_fee', 'ar_ap', 'loan_interest')
    ),
    seller_entity_id        VARCHAR NOT NULL,
    buyer_entity_id         VARCHAR NOT NULL,
    seller_group_account    VARCHAR NOT NULL,
    buyer_group_account     VARCHAR NOT NULL,
    seller_amount           DECIMAL(18, 2) NOT NULL,
    buyer_amount            DECIMAL(18, 2) NOT NULL,
    eliminated_amount       DECIMAL(18, 2) NOT NULL,
    mismatch_amount         DECIMAL(18, 2) NOT NULL,
    elim_status             VARCHAR NOT NULL CHECK (
        elim_status IN ('matched', 'mismatch_blocked', 'waived_within_tolerance')
    ),
    created_at_utc          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (consolidation_run_id, consolidation_period_id, rule_id),
    CHECK (seller_entity_id <> buyer_entity_id),
    FOREIGN KEY (seller_entity_id) REFERENCES dim_entity(entity_id),
    FOREIGN KEY (buyer_entity_id) REFERENCES dim_entity(entity_id)
);

-- 8. Fakta Faktur Piutang Klien (AR Aging & Pengingat ar_due_urgent per entity_id)
CREATE TABLE IF NOT EXISTS fact_ar_invoices (
    company_id              VARCHAR NOT NULL,
    entity_id               VARCHAR NOT NULL,
    invoice_number          VARCHAR NOT NULL,
    client_group            VARCHAR NOT NULL,
    issue_date              DATE NOT NULL,
    due_date                DATE NOT NULL,
    amount_decimal          DECIMAL(18, 2) NOT NULL CHECK (amount_decimal >= 0.00),
    status                  VARCHAR NOT NULL CHECK (status IN ('open', 'overdue', 'paid')),
    ingestion_run_id        VARCHAR NOT NULL,
    PRIMARY KEY (company_id, entity_id, invoice_number),
    FOREIGN KEY (entity_id) REFERENCES dim_entity(entity_id),
    FOREIGN KEY (ingestion_run_id) REFERENCES meta_ingestion_runs(ingestion_run_id)
);

-- ============================================================================
-- VIEW ANALITIK BACA SAJA (Digunakan oleh fpa_analytics_engine.py & Konsolidasi)
-- ============================================================================

-- View 1: Komparasi MoM, YoY, dan Rolling 12 Bulan per entity_id & group_account_code
CREATE OR REPLACE VIEW vw_entity_monthly_mom_yoy AS
WITH agg AS (
    SELECT entity_id,period_id,CAST(period_id || '-01' AS DATE) AS period_date,
           group_account_code,statement_category,SUM(amount_decimal) AS actual_amount,
           BOOL_OR(is_provisional) AS has_provisional
    FROM fact_ledger_monthly
    WHERE basis_type='actual' AND comparator_status='present'
      AND regexp_full_match(period_id, '[0-9]{4}-[0-9]{2}')
    GROUP BY ALL
)
SELECT a.*, m.actual_amount AS prev_month_amount, a.actual_amount-m.actual_amount AS mom_delta,
       CAST((a.actual_amount-m.actual_amount)/NULLIF(abs(m.actual_amount),0) AS DECIMAL(18,6)) AS mom_pct,
       y.actual_amount AS prev_year_amount, a.actual_amount-y.actual_amount AS yoy_delta,
       CAST((a.actual_amount-y.actual_amount)/NULLIF(abs(y.actual_amount),0) AS DECIMAL(18,6)) AS yoy_pct,
       CASE WHEN COUNT(*) OVER month_window=12 THEN SUM(a.actual_amount) OVER month_window END AS rolling_12m_sum,
       COUNT(*) OVER month_window AS rolling_12m_months_count
FROM agg a
LEFT JOIN agg m ON (a.entity_id,a.group_account_code,a.statement_category)=(m.entity_id,m.group_account_code,m.statement_category)
               AND m.period_date=a.period_date-INTERVAL '1 month'
LEFT JOIN agg y ON (a.entity_id,a.group_account_code,a.statement_category)=(y.entity_id,y.group_account_code,y.statement_category)
               AND y.period_date=a.period_date-INTERVAL '1 year'
WINDOW month_window AS (PARTITION BY a.entity_id,a.group_account_code,a.statement_category ORDER BY a.period_date
                    RANGE BETWEEN INTERVAL '11 months' PRECEDING AND CURRENT ROW);

-- View 2: Ringkasan Konsolidasi Grup dengan Kontrol Tie-Out Wajib
CREATE OR REPLACE VIEW vw_group_consolidated_summary AS
WITH unit_totals AS (
    SELECT
        period_id,
        group_account_code,
        statement_category,
        SUM(amount_decimal) AS sum_entities_amount,
        COUNT(DISTINCT entity_id) AS entity_count,
        BOOL_OR(is_provisional) AS any_unit_provisional
    FROM fact_ledger_monthly
    WHERE basis_type = 'actual'
      AND comparator_status = 'present'
    GROUP BY
        period_id,
        group_account_code,
        statement_category
),
elim_totals AS (
    SELECT
        consolidation_period_id AS period_id,
        seller_group_account AS group_account_code,
        SUM(eliminated_amount) AS total_eliminated_amount
    FROM fact_intercompany_elim
    WHERE elim_status IN ('matched', 'waived_within_tolerance')
    GROUP BY
        consolidation_period_id,
        seller_group_account
)
SELECT
    u.period_id,
    u.group_account_code,
    u.statement_category,
    u.entity_count,
    u.any_unit_provisional,
    u.sum_entities_amount,
    COALESCE(e.total_eliminated_amount, CAST(0.00 AS DECIMAL(18, 2))) AS total_eliminated_amount,
    u.sum_entities_amount - COALESCE(e.total_eliminated_amount, CAST(0.00 AS DECIMAL(18, 2))) AS consolidated_amount,
    (u.sum_entities_amount - COALESCE(e.total_eliminated_amount, CAST(0.00 AS DECIMAL(18, 2))))
        - (u.sum_entities_amount - COALESCE(e.total_eliminated_amount, CAST(0.00 AS DECIMAL(18, 2)))) AS tie_out_diff
FROM unit_totals u
LEFT JOIN elim_totals e
    ON u.period_id = e.period_id
   AND u.group_account_code = e.group_account_code;

-- View 3: Antrean Selisih Intercompany yang Menahan Publikasi Konsolidasi
CREATE OR REPLACE VIEW vw_intercompany_mismatch_queue AS
SELECT
    consolidation_run_id,
    consolidation_period_id,
    rule_id,
    elim_type,
    seller_entity_id,
    buyer_entity_id,
    seller_group_account,
    buyer_group_account,
    seller_amount,
    buyer_amount,
    mismatch_amount,
    elim_status,
    created_at_utc
FROM fact_intercompany_elim
WHERE elim_status = 'mismatch_blocked'
   OR ABS(mismatch_amount) > 0.00;
