-- Perluasan metode Budgeting (Driver-Based, Incremental, Zero-Based, Flexible)
-- dan Forecasting (Driver-Based Rolling, Holt-Winters, Hibrida, Tren Linear, Moving Average 3M)
-- dengan kolom method_config_json terpisah agar mode Anggaran dan Prakiraan tidak saling menimpa.

ALTER TABLE planning_scenarios
    ADD COLUMN IF NOT EXISTS method_config_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE planning_scenarios
    DROP CONSTRAINT IF EXISTS planning_scenarios_method_check;

ALTER TABLE planning_scenarios
    ADD CONSTRAINT planning_scenarios_method_check
    CHECK (
        method IN (
            'driver_based',
            'incremental',
            'zero_based',
            'flexible',
            'hybrid',
            'holt_winters',
            'linear_trend',
            'moving_average_3m',
            'historical_growth'
        )
    );
