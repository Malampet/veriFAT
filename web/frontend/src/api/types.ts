export type Permission = "read" | "edit" | "approve" | "run" | "publish";
export type Cycle = "monthly" | "quarterly" | "annual";
export type CashBand = "green" | "amber" | "red";
export type PayablesStatusFilter = "all" | "open" | "overdue" | "due_7d" | "paid";
export type AgingBucket = "overdue" | "due_7d" | "due_later" | "paid";
export type FindingPriority = "Tinggi" | "Sedang" | "Pantau";
export type SectionKey = "Ringkasan_Grup" | "Laba_Rugi" | "Arus_Kas" | "Proyeksi_Kas" | "Neraca" | "Pajak";

export type MoneyString = string;
export type NullableMoneyString = string | null;

export interface ErrorResponse {
  detail: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface ScopeItem {
  company_id: string;
  entity_id: string;
  entity_name: string;
  is_group: boolean;
  permissions: Permission[];
  periods: string[];
}

export interface SessionResponse {
  user_id: string;
  username: string;
  full_name: string;
  company_id: string;
  permissions: Permission[];
  scopes: ScopeItem[];
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  expires_at: string;
  session: SessionResponse;
}

export interface LogoutResponse {
  revoked: boolean;
}

export interface MonitoringSummary {
  liquid_cash_idr: MoneyString;
  cash_floor_14d_idr: MoneyString;
  buffer_above_floor_idr: MoneyString;
  peak_daily_burn_idr: MoneyString;
  runway_days: MoneyString;
  cash_band: CashBand;
  period_cash_in_idr: MoneyString;
  period_cash_out_idr: MoneyString;
  period_net_cash_idr: MoneyString;
}

export interface MonitoringUnitCard {
  entity_id: string;
  entity_name: string;
  liquid_cash_idr: MoneyString;
  cash_floor_14d_idr: MoneyString;
  runway_days: MoneyString;
  cash_band: CashBand;
}

export interface WeeklyCashPoint {
  week_start_date: string;
  week_end_date: string;
  period_id: string;
  opening_balance: MoneyString;
  cash_in: MoneyString;
  cash_out: MoneyString;
  net_cash: MoneyString;
  closing_balance: MoneyString;
  peak_daily_burn: MoneyString;
  runway_days: MoneyString;
}

export interface DailyCashPoint {
  date: string;
  opening_balance: MoneyString;
  cash_in: MoneyString;
  cash_out: MoneyString;
  net_cash: MoneyString;
  closing_balance: MoneyString;
}

export interface MonitoringOverviewResponse {
  company_id: string;
  entity_id: string;
  entity_name: string;
  is_group: boolean;
  as_of: string;
  start_date: string;
  end_date: string;
  summary: MonitoringSummary;
  units: MonitoringUnitCard[];
  weekly_series: WeeklyCashPoint[];
  daily_series: DailyCashPoint[];
}

export interface PayablesSummary {
  total_open_idr: MoneyString;
  total_open_count: number;
  overdue_idr: MoneyString;
  overdue_count: number;
  due_7d_idr: MoneyString;
  due_7d_count: number;
  paid_idr: MoneyString;
  paid_count: number;
  ledger_open_ap_idr: MoneyString;
  ledger_overdue_ap_idr: MoneyString;
}

export interface MonthlySpendApPoint {
  period_id: string;
  total_spend_idr: MoneyString;
  open_ap_idr: MoneyString;
  overdue_ap_idr: MoneyString;
}

export interface PayableInvoiceItem {
  invoice_id: string;
  entity_id: string;
  entity_name: string;
  purchase_date: string;
  supplier_name: string;
  item_category: string;
  item_name: string;
  amount_idr: MoneyString;
  term_days: number;
  due_date: string;
  status: "open" | "paid";
  aging_bucket: AgingBucket;
  days_overdue: number;
  paid_date: string | null;
}

export interface MonitoringPayablesResponse {
  company_id: string;
  entity_id: string;
  entity_name: string;
  is_group: boolean;
  as_of: string;
  status_filter: PayablesStatusFilter;
  search_query: string;
  summary: PayablesSummary;
  monthly_spend_ap: MonthlySpendApPoint[];
  invoices: PayableInvoiceItem[];
}

export interface ColumnMeta {
  key: string;
  label: string;
  is_versus: boolean;
}

export interface ReportRow {
  key: string;
  label: string;
  unit: string;
  value: NullableMoneyString;
  higher_is_better?: boolean;
  prior?: NullableMoneyString;
  budget?: NullableMoneyString;
  delta?: NullableMoneyString;
  bva_pct?: NullableMoneyString;
  bva_pct_unit?: string;
  forecast?: NullableMoneyString;
  fva?: NullableMoneyString;
  fva_pct?: NullableMoneyString;
  fva_pct_unit?: string;
  prior_year?: NullableMoneyString;
  yoy?: NullableMoneyString;
  yoy_pct?: NullableMoneyString;
  period_delta?: NullableMoneyString;
  period_delta_pct?: NullableMoneyString;
  ytd_actual?: NullableMoneyString;
  ytd_budget?: NullableMoneyString;
  ytd_py?: NullableMoneyString;
  ytd_bva?: NullableMoneyString;
  ytd_bva_pct?: NullableMoneyString;
  ytd_yoy_pct?: NullableMoneyString;
  fy_estimate?: NullableMoneyString;
  fy_forecast?: NullableMoneyString;
  fof?: NullableMoneyString;
  fof_pct?: NullableMoneyString;
  series?: NullableMoneyString[];
  prior_forecast_series?: NullableMoneyString[];
  fof_series?: NullableMoneyString[];
  filing_status?: string | null;
}

export interface ReportSection {
  key: SectionKey;
  title: string;
  columns: ColumnMeta[];
  rows: ReportRow[];
  period_ids?: string[];
}

export interface TieOutCheck {
  label: string;
  left_idr: NullableMoneyString;
  right_idr: NullableMoneyString;
  diff_idr: NullableMoneyString;
  passed: boolean;
  entity_id?: string;
  period_id?: string;
}

export interface Neraca3PData {
  labels: string[];
  period_ids?: string[];
  row_labels?: Record<string, string>;
  rows: Record<string, NullableMoneyString[]>;
}

export interface GroupMatrixRow {
  key?: string;
  entity_id?: string;
  label: string;
  kind: "unit" | "elimination" | "total";
  revenue: NullableMoneyString;
  revenue_share_pct: NullableMoneyString;
  net_income: NullableMoneyString;
  net_margin_pct: NullableMoneyString;
  ending_cash: NullableMoneyString;
}

export interface TrendSeriesData {
  title_suffix: string;
  labels: string[];
  rev_jt: Array<number | null>;
  ni_jt: Array<number | null>;
  ebitda_margin: Array<number | null>;
  cfo_jt: Array<number | null>;
  conv_pct: Array<number | null>;
}

export interface ReportComparison {
  flow_prior_label?: string;
  flow_prior_short?: string;
  neraca_3p?: Neraca3PData;
  trend_series?: TrendSeriesData;
}

export interface AnalystTable {
  title: string;
  columns: string[];
  rows: Array<Array<string | null>>;
}

export interface UnitSimulationInputs {
  kind?: "unit";
  scopes: string[];
  default_scope: string;
}

export interface PortfolioSimulationInputs {
  kind: "portfolio";
  scopes: string[];
  default_scope: string;
  recipient?: string;
  contributors?: string[];
}

export interface ReportPayload {
  sections: ReportSection[];
  checks: TieOutCheck[];
  ready: boolean;
  status: "ready" | "blocked_mismatch" | "incomplete";
  comparison?: ReportComparison;
  group_matrix?: GroupMatrixRow[];
  analyst_tables?: AnalystTable[];
  simulation_inputs?: UnitSimulationInputs | PortfolioSimulationInputs;
}

export interface LedgerEntry {
  account: string;
  party: string;
  label: string;
  source: MoneyString;
  effective: MoneyString;
}

export interface CorrectionItem {
  account: string;
  party: string;
  source: MoneyString;
  effective: MoneyString;
  value: MoneyString;
  reason: string;
  evidence: string;
}

export interface ApprovedAdjustment extends CorrectionItem {
  approver?: string;
  approved_at?: string;
}

export interface FindingCandidate {
  selected: boolean;
  priority: FindingPriority;
  topic: string;
  finding: string;
  recommendation: string;
  pic_target: string;
  evidence: string;
}

export interface DraftPayload {
  notes: string;
  row_notes: Partial<Record<SectionKey, Record<string, string>>>;
  findings: Partial<Record<SectionKey, FindingCandidate[]>>;
  corrections: CorrectionItem[];
  simulation: Record<string, unknown>;
}

export interface SaveDraftRequest {
  expected_revision: number;
  source_stamp?: string | null;
  draft: DraftPayload;
}

export interface RevisionResponse {
  revision: number;
}

export interface ApproveRequest {
  expected_revision: number;
  source_stamp?: string | null;
}

export interface ApproveResponse {
  revision: number;
  approved_count: number;
}

export interface UnitAssumptions {
  scope: string;
  harga_pct: number;
  volume_pct: number;
  hpp_pct: number;
  opex_pct: number;
}

export interface PortfolioAssumptions {
  scope: string;
  talangan_idr: string;
  omzet_top_pct: number;
  efisiensi_opex_pct: number;
  lantai_hari: number;
}

export interface SimulationRequest {
  assumptions: UnitAssumptions | PortfolioAssumptions;
}

export interface SimulationRow {
  key: string;
  label: string;
  unit: string;
  baseline: NullableMoneyString;
  adjusted: NullableMoneyString;
  delta: NullableMoneyString;
  delta_pct?: NullableMoneyString;
  delta_pct_unit?: string;
  projections?: NullableMoneyString[];
  status?: string;
}

export interface SimulationResponse {
  label: "Simulasi";
  is_simulation: true;
  kind?: "unit" | "portfolio";
  scope: string;
  rows: SimulationRow[];
  sensitivity?: {
    harga_pct: number[];
    volume_pct: number[];
    net_income_idr: Array<Array<NullableMoneyString>>;
  };
  portfolio_sensitivity?: {
    omzet_top_pct: number[];
    efisiensi_opex_pct: number[];
    net_income_idr: Array<Array<NullableMoneyString>>;
  };
  projection_scopes?: string[];
  scenario_tax_pct?: string;
}

export interface RunRequest {
  expected_revision: number;
  pdf: boolean;
  source_stamp?: string | null;
}

export interface RunSummary {
  id: string;
  revision: number;
  ready: boolean;
  pdf: boolean;
  issues: string[];
  created_at?: string;
}

export interface RunResponse extends RunSummary {
  report: ReportPayload;
}

export interface PublishRequest {
  expected_revision: number;
  run_id: string;
}

export interface PublishResponse {
  id: string;
  version: number;
  verified_at: string;
}

export interface PublicationSummaryItem {
  id: string;
  version: number;
  verified_at: string;
  needs_review: boolean;
}

export interface DependencyItem {
  period_id: string;
  cycle: string;
  title: string;
  entity_id?: string;
}

export interface WorkspaceResponse {
  revision: number;
  draft: DraftPayload;
  report: ReportPayload;
  source_stamp: string;
  ledger: LedgerEntry[];
  adjustments: ApprovedAdjustment[];
  publications: PublicationSummaryItem[];
  dependencies: DependencyItem[];
  latest_runs: RunSummary[];
}

export interface PublicationKpi {
  key: string;
  label: string;
  value: NullableMoneyString;
  unit: string;
  delta: NullableMoneyString;
  delta_pct: NullableMoneyString;
  is_versus_delta: boolean;
  higher_is_better?: boolean;
}

export interface AnalyzeFindingsRequest {
  section?: SectionKey | null;
}

export interface AnalyzeFindingsResponse {
  findings?: Partial<Record<SectionKey, FindingCandidate[]>>;
  section?: SectionKey;
  candidates?: FindingCandidate[];
  generated_sections?: SectionKey[];
  source?: string;
}

export interface ProfitFlowStep {
  key: string;
  label: string;
  value: NullableMoneyString;
  kind?: "total" | "delta";
}

export interface PublicationDetailResponse {
  id: string;
  version: number;
  verified_at: string;
  needs_review: boolean;
  pdf: boolean;
  kpis: PublicationKpi[];
  profit_flow: ProfitFlowStep[];
  report: ReportPayload;
  draft: DraftPayload;
  receipt: Record<string, unknown>;
}

// --- Anggaran dan Prakiraan (Planning) & Sumber Data Aktual (Sources) ---

export type PlanMode = "budget" | "forecast";
export type PlanCadence = "monthly" | "quarterly";
export type PlanningScenarioKey = "base" | "upside" | "downside";
export type PlanningMethod =
  | "driver_based"
  | "incremental"
  | "zero_based"
  | "flexible"
  | "hybrid"
  | "holt_winters"
  | "linear_trend"
  | "moving_average_3m"
  | "historical_growth";
export type AutoFillStrategy =
  | "historical_trend"
  | "holt_winters"
  | "target_growth"
  | "driver_based"
  | "incremental"
  | "zero_based"
  | "flexible"
  | "hybrid"
  | "linear_trend"
  | "moving_average_3m";
export type PlanningBasisType = "budget" | "forecast";
export type SourceModeType = "dummy_seeded" | "spreadsheet_upload" | "accurate_online" | "mekari_jurnal";
export type UploadSourceFormat = "auto" | "spreadsheet" | "accurate" | "jurnal";

export interface PlanningMethodCatalogItem {
  key: PlanningMethod;
  label: string;
  score: number;
  recommended: boolean;
  summary: string;
}

export interface ZbbPackageItem {
  key: string;
  label: string;
  coa_code: string;
  monthly_idr: MoneyString;
  justification: string;
}

export interface FlexibleMethodConfig {
  fixed_opex_monthly_idr: MoneyString;
  variable_opex_pct: string;
}

export interface IncrementalMethodConfig {
  revenue_uplift_pct: string;
  opex_inflation_pct: string;
}

export interface PlanningMethodConfig {
  budget_method: "driver_based" | "incremental" | "zero_based" | "flexible";
  forecast_method: "driver_based" | "holt_winters" | "hybrid" | "linear_trend" | "moving_average_3m";
  zbb_packages: ZbbPackageItem[];
  flexible: FlexibleMethodConfig;
  incremental: IncrementalMethodConfig;
  zbb_total_monthly_idr?: MoneyString;
  zbb_vs_hist_pct?: NullableMoneyString;
}

export interface ScoredDriverItem {
  key: "revenue_growth_pct" | "cogs_ratio_pct" | "opex_change_pct" | "working_capital_days" | string;
  label: string;
  unit: string;
  value: string;
  min?: number;
  max?: number;
  step?: number;
  impact_score: number;
  rationale: string;
}

export interface PlanningDrivers {
  volume?: NullableMoneyString;
  price?: NullableMoneyString;
  volume_growth_pct?: string;
  price_growth_pct?: string;
  variable_cost_ratio?: string | null;
  fixed_cost_growth_pct?: string;
  tax_rate_pct?: string | null;
  ar_days?: string | null;
  ap_days?: string | null;
  seasonal_uplift_pct?: string;
  cash_floor_days?: string;
  // 4 indikator berskor utama
  revenue_growth_pct?: string;
  cogs_ratio_pct?: string;
  opex_change_pct?: string;
  working_capital_days?: string;
}

export interface PlanningMonthOverride {
  revenue_idr?: NullableMoneyString;
  cogs_idr?: NullableMoneyString;
  opex_idr?: NullableMoneyString;
  tax_idr?: NullableMoneyString;
  capex_idr?: NullableMoneyString;
}

export interface PlanningMonthRow {
  period_id: string;
  month_no: number;
  is_peak_month: boolean;
  is_locked_actual: boolean;
  row_origin: "actual_locked" | "forecast_active" | "manual_override";
  revenue_idr: MoneyString;
  cogs_idr: MoneyString;
  gross_profit_idr: MoneyString;
  opex_idr: MoneyString;
  ebitda_idr: MoneyString;
  ebit_idr: MoneyString;
  tax_idr: MoneyString;
  net_income_idr: MoneyString;
  net_margin_pct: string;
  opening_cash_idr: MoneyString;
  net_cash_flow_idr: MoneyString;
  ending_cash_idr: MoneyString;
  cash_floor_14d_idr: MoneyString;
  cash_buffer_idr: MoneyString;
  cash_status: "aman" | "waspada" | "di_bawah_batas_aman";
  planned_revenue_idr?: MoneyString;
  planned_cogs_idr?: MoneyString;
  planned_opex_idr?: MoneyString;
  planned_tax_idr?: MoneyString;
  planned_net_income_idr?: MoneyString;
  budget_revenue_idr?: NullableMoneyString;
  budget_net_income_idr?: NullableMoneyString;
  variance_revenue_idr?: NullableMoneyString;
  variance_net_income_idr?: NullableMoneyString;
}

export interface PlanningQuarterRow {
  quarter: string;
  label?: string;
  period_ids?: string[];
  is_locked_actual?: boolean;
  revenue_idr: MoneyString;
  cogs_idr: MoneyString;
  gross_profit_idr: MoneyString;
  opex_idr: MoneyString;
  ebitda_idr: MoneyString;
  tax_idr: MoneyString;
  net_income_idr: MoneyString;
  ending_cash_idr: MoneyString;
  budget_revenue_idr?: NullableMoneyString;
  budget_net_income_idr?: NullableMoneyString;
  variance_revenue_idr?: NullableMoneyString;
  variance_net_income_idr?: NullableMoneyString;
}

export interface PlanningScenarioSummary {
  annual_revenue_idr: MoneyString;
  annual_cogs_idr: MoneyString;
  annual_gross_profit_idr: MoneyString;
  annual_opex_idr: MoneyString;
  annual_ebitda_idr: MoneyString;
  annual_tax_idr: MoneyString;
  annual_net_income_idr: MoneyString;
  net_margin_pct: string;
  ending_cash_idr: MoneyString;
  min_cash_idr: MoneyString;
  cash_floor_14d_idr: MoneyString;
  cash_buffer_idr: MoneyString;
  cash_status: "aman" | "waspada" | "di_bawah_batas_aman";
  locked_actual_months: number;
  active_forecast_months: number;
  budget_revenue_idr?: NullableMoneyString;
  budget_net_income_idr?: NullableMoneyString;
  fvb_revenue_pct?: NullableMoneyString;
  fvb_net_income_pct?: NullableMoneyString;
}

export interface PlanningScenarioDetail {
  id?: string | null;
  scenario_key: PlanningScenarioKey | string;
  scenario_name: string;
  method: PlanningMethod;
  active_method?: PlanningMethod;
  method_label?: string;
  method_score?: number;
  method_config?: PlanningMethodConfig;
  status: "draft" | "committed";
  revision: number;
  cutoff_period: string;
  updated_by?: string;
  updated_at?: string | null;
  drivers: PlanningDrivers;
  scored_drivers?: ScoredDriverItem[];
  overrides: Record<string, PlanningMonthOverride>;
  summary: PlanningScenarioSummary;
  months: PlanningMonthRow[];
  quarters?: PlanningQuarterRow[];
}

export interface PlanningScenarioComparisonItem {
  scenario_key: PlanningScenarioKey | string;
  scenario_name: string;
  method: string;
  status: string;
  annual_revenue_idr: MoneyString;
  annual_net_income_idr: MoneyString;
  net_margin_pct: string;
  ending_cash_idr: MoneyString;
  cash_floor_14d_idr: MoneyString;
  cash_buffer_idr: MoneyString;
  cash_status: "aman" | "waspada" | "di_bawah_batas_aman";
  delta_revenue_vs_base_idr: MoneyString;
  delta_net_income_vs_base_idr: MoneyString;
}

export interface PlanningVersionItem {
  id: string;
  basis_type: PlanningBasisType;
  version_no: number;
  scenario_id?: string;
  scenario_key: string;
  cutoff_period: string;
  snapshot_sha256?: string;
  summary?: Partial<PlanningScenarioSummary>;
  note?: string;
  committed_by?: string;
  committed_at?: string;
  duckdb_ingestion_run_id?: string;
}

export interface PlanningWorkspaceResponse {
  company_id: string;
  entity_id: string;
  entity_name: string;
  sector?: string;
  is_group: boolean;
  fiscal_year: number;
  cutoff_period: string;
  plan_mode?: PlanMode;
  cadence?: PlanCadence;
  available_fiscal_years?: number[];
  available_methods?: PlanningMethodCatalogItem[];
  driver_profile: Record<string, unknown>;
  scored_drivers?: ScoredDriverItem[];
  active_scenario_key: PlanningScenarioKey | string;
  scenarios: PlanningScenarioDetail[];
  scenario_comparison: PlanningScenarioComparisonItem[];
  versions: PlanningVersionItem[];
}

export interface SavePlanningScenarioRequest {
  fiscal_year: number;
  cutoff_period: string;
  plan_mode?: PlanMode;
  cadence?: PlanCadence;
  scenario_name?: string | null;
  method?: PlanningMethod;
  drivers: PlanningDrivers;
  method_config?: Partial<PlanningMethodConfig>;
  overrides: Record<string, PlanningMonthOverride>;
}

export interface SavePlanningScenarioResponse {
  scenario: PlanningScenarioDetail;
  scenario_comparison: PlanningScenarioComparisonItem[];
}

export interface AutoFillScenarioRequest {
  fiscal_year: number;
  cutoff_period: string;
  plan_mode?: PlanMode;
  cadence?: PlanCadence;
  strategy: AutoFillStrategy;
  growth_pct?: string;
  opex_growth_pct?: string;
  method_config?: Partial<PlanningMethodConfig>;
  preserve_overrides?: boolean;
}

export interface AutoFillScenarioResponse {
  strategy: string;
  scenario: PlanningScenarioDetail;
  scenario_comparison: PlanningScenarioComparisonItem[];
}

export interface CommitPlanningRequest {
  fiscal_year: number;
  cutoff_period: string;
  basis_type: PlanningBasisType;
  note?: string;
}

export interface CommitPlanningResponse {
  id: string;
  company_id: string;
  entity_id: string;
  fiscal_year: number;
  basis_type: PlanningBasisType;
  version_no: number;
  scenario_id: string;
  scenario_key: string;
  cutoff_period: string;
  snapshot_sha256: string;
  duckdb_ingestion_run_id: string;
  rows_written: number;
  summary: Partial<PlanningScenarioSummary>;
  note?: string;
  committed_by: string;
  committed_at: string;
}

export interface CoaMappingItem {
  local_account_code: string;
  local_account_name: string;
  group_account_code: string;
  statement_category: string;
  normal_sign: string;
  source?: string;
}

export interface AllowedGroupAccountItem {
  code: string;
  name: string;
  statement_category: string;
  normal_sign: string;
}

export interface SourceConnectorInfo {
  source_type: SourceModeType | string;
  provider?: string;
  label?: string;
  connection_status: "active" | "configured" | "pending_oauth" | "error" | string;
  message?: string;
  required_env_vars?: string[];
  missing_env_vars?: string[];
  mapped_accounts_count?: number;
}

export interface SourceBatchSummary {
  batch_id: string;
  filename: string;
  source_format?: string;
  status: string;
  valid_row_count: number;
  unmapped_row_count: number;
  error_row_count: number;
  committed_at?: string | null;
}

export interface SourceStatusResponse {
  company_id: string;
  entity_id: string;
  is_group: boolean;
  active_source: {
    source_type: SourceModeType;
    connection_status: string;
    profile_name: string;
    metadata?: Record<string, unknown>;
    last_sync_at?: string | null;
    mapped_accounts_count: number;
  };
  available_connectors: SourceConnectorInfo[];
  coa_mappings: CoaMappingItem[];
  allowed_group_accounts: AllowedGroupAccountItem[];
  recent_batches: SourceBatchSummary[];
}

export interface CoaMappingOverrideInput {
  local_account_code: string;
  local_account_name?: string;
  group_account_code: string;
  statement_category?: "laba_rugi" | "arus_kas" | "proyeksi_kas" | "neraca" | "pajak";
  normal_sign?: "debit" | "credit" | "positive" | "negative";
}

export interface UpdateSourceModeRequest {
  source_type: SourceModeType;
  profile_name?: string | null;
  metadata?: Record<string, unknown>;
  coa_overrides?: CoaMappingOverrideInput[];
}

export interface UploadPreviewRequest {
  filename: string;
  source_format?: UploadSourceFormat;
  default_period_id?: string | null;
  content_text?: string | null;
  content_base64?: string | null;
}

export interface UploadPreviewResponse {
  batch_id: string;
  status: "preview" | "committed" | "rejected";
  source_type: string;
  source_format: string;
  filename: string;
  source_sha256: string;
  periods: string[];
  valid_row_count: number;
  unmapped_row_count: number;
  error_row_count: number;
  ready_to_commit: boolean;
  valid_preview: Array<Record<string, unknown>>;
  unmapped_accounts: Array<Record<string, unknown>>;
  error_rows: Array<Record<string, unknown>>;
}

export interface CommitUploadRequest {
  allow_partial?: boolean;
}

export interface CommitUploadResponse {
  batch_id: string;
  status: "committed";
  periods?: string[];
  rows_written?: number;
  valid_row_count?: number;
  unmapped_row_count?: number;
  error_row_count?: number;
  duckdb_ingestion_run_id: string;
  committed_by?: string | null;
  committed_at?: string | null;
  already_committed: boolean;
}

export interface ErpSyncRequest {
  source_type?: "accurate_online" | "mekari_jurnal" | null;
  period_id?: string;
  action?: "check_connection" | "fetch_coa" | "fetch_trial_balance";
}

export interface ErpSyncResponse {
  source_type: string;
  connection_status: "active" | "configured" | "pending_oauth" | "error";
  synced: boolean;
  provider?: string;
  period_id?: string;
  required_env_vars?: string[];
  missing_env_vars?: string[];
  batch_id?: string;
  valid_row_count?: number;
  unmapped_row_count?: number;
  error_row_count?: number;
  message: string;
}
