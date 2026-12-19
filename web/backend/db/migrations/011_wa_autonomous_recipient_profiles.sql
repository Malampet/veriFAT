-- Pengaturan profil tupoksi dan preferensi jenis pesan otonom WhatsApp per operator.

ALTER TABLE user_wa_bindings
    ADD COLUMN IF NOT EXISTS recipient_role_profile TEXT NOT NULL DEFAULT 'auto'
        CHECK (recipient_role_profile IN ('auto', 'executive', 'unit_manager', 'branch_head')),
    ADD COLUMN IF NOT EXISTS digest_daily_cash BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_urgent_bills BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_weekly_cash BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_monthly_report BOOLEAN NOT NULL DEFAULT TRUE;
