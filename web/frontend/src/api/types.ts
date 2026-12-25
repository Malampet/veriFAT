export type Permission = "read" | "edit" | "approve" | "run" | "publish";
export type Cycle = "monthly" | "quarterly" | "annual";
export type CashBand = "green" | "amber" | "red";
export type EntityLevel = "group" | "unit" | "branch";
export type ReportingScope = "full_5_fat" | "pnl_cash_only";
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
  entity_level?: EntityLevel;
  parent_entity_id?: string | null;
  reporting_scope?: ReportingScope;
  has_children?: boolean;
  children_count?: number;
  permissions: Permission[];
  periods: string[];
}

export interface SessionResponse {
  user_id: string;
  username: string;
  full_name: string;
  company_id: string;
  is_demo?: boolean;
  is_admin?: boolean;
  permissions: Permission[];
  scopes: ScopeItem[];
}

export interface DemoRoleOption {
  role: "cfo" | "analyst";
  label: string;
  description: string;
}

export interface OnboardingStatusResponse {
  initialized: boolean;
  demo_enabled: boolean;
  has_admin_user: boolean;
  company_id: string | null;
  company_name: string | null;
}

export interface OnboardingEntityInput {
  entity_id: string;
  entity_name: string;
  sector: string;
  entity_level: "unit" | "branch";
  parent_entity_id?: string | null;
  reporting_scope: ReportingScope;
  min_cash_floor_days?: number;
  wa_aliases?: string[];
  erp_branch_code?: string | null;
}

export interface OnboardingBootstrapRequest {
  company_id: string;
  company_name: string;
  currency_code?: string;
  fiscal_year_start_month?: number;
  admin_username: string;
  admin_full_name: string;
  admin_password: string;
  entities: OnboardingEntityInput[];
}

export interface DemoStatusResponse {
  demo_enabled: boolean;
  roles: DemoRoleOption[];
}

export type WaRecipientRoleProfile = "auto" | "executive" | "unit_manager" | "branch_head";

export interface AdminWaPreferences {
  recipient_role_profile: WaRecipientRoleProfile;
  digest_daily_cash: boolean;
  digest_urgent_bills: boolean;
  digest_weekly_cash: boolean;
  digest_monthly_report: boolean;
  effective_mode: "multi" | "single";
  effective_entity_count: number;
}

export interface AdminScopeGrantInput {
  entity_id: string;
  is_group_scope: boolean;
  permissions: Permission[];
}

export type AdminEntitySector =
  | "fnb_hospitality"
  | "retail_trading"
  | "services_b2b"
  | "logistics_distribution"
  | "property_leasing"
  | "manufacturing_light"
  | "agriculture_processing"
  | "digital_commerce"
  | "healthcare_clinic"
  | "other_sector";

export interface AdminUserItem {
  user_id: string;
  username: string;
  full_name: string;
  company_id: string;
  is_active: boolean;
  is_demo: boolean;
  wa_bound?: boolean;
  wa_masked_number?: string | null;
  wa_preferences?: AdminWaPreferences;
  has_audit_history?: boolean;
  archived_at?: string | null;
  archived_by?: string | null;
  scopes: AdminScopeGrantInput[];
  created_at: string;
}

export interface AdminWhatsappTestResponse {
  ok: boolean;
  user_id: string;
  masked_number: string;
  transport: string;
  message: string;
}

export interface AdminWhatsappPreferencesRequest {
  recipient_role_profile?: WaRecipientRoleProfile;
  digest_daily_cash?: boolean;
  digest_urgent_bills?: boolean;
  digest_weekly_cash?: boolean;
  digest_monthly_report?: boolean;
}

export interface AdminWhatsappBindingRequest extends AdminWhatsappPreferencesRequest {
  whatsapp_e164: string;
}

export interface AdminUserWaBindingResponse {
  user_id: string;
  bound: boolean;
  masked_number: string | null;
  allowed_entities: string[];
  wa_preferences?: AdminWaPreferences;
}

export interface AdminUserWaUnbindResponse {
  user_id: string;
  unbound: boolean;
}

export interface AdminEntityItem {
  entity_id: string;
  company_id: string;
  entity_name: string;
  sector: string;
  currency_code: string;
  min_cash_floor_days: number;
  entity_level?: "unit" | "branch";
  parent_entity_id?: string | null;
  reporting_scope?: ReportingScope;
  wa_aliases?: string[];
  erp_branch_code?: string | null;
  is_active: boolean;
  config_on_disk: boolean;
  has_financial_data?: boolean;
  has_children?: boolean;
  children_count?: number;
  archived_at?: string | null;
  archived_by?: string | null;
  updated_by: string;
}

export interface AdminUpdateEntityRequest {
  entity_name?: string;
  sector?: AdminEntitySector;
  min_cash_floor_days?: number;
  entity_level?: "unit" | "branch";
  parent_entity_id?: string | null;
  reporting_scope?: ReportingScope;
  wa_aliases?: string[];
  erp_branch_code?: string | null;
  is_active?: boolean;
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

export interface MonthlyCashPoint {
  period_id: string;
  month_label: string;
  opening_balance: MoneyString;
  cash_in: MoneyString;
  cash_out: MoneyString;
  net_cash: MoneyString;
  closing_balance: MoneyString;
  peak_daily_burn: MoneyString;
  runway_days: MoneyString;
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
  monthly_series?: MonthlyCashPoint[];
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
  prorata_budget?: NullableMoneyString;
  prorata_bva?: NullableMoneyString;
  prorata_bva_pct?: NullableMoneyString;
  prorata_forecast?: NullableMoneyString;
  prorata_fva?: NullableMoneyString;
  prorata_fva_pct?: NullableMoneyString;
  eac?: NullableMoneyString;
  is_provisional_accrual?: boolean;
}

export interface PeriodProgressMeta {
  is_open: boolean;
  mode: "FINAL" | "MTD" | "QTD" | "YTD";
  as_of: string;
  period_start: string;
  period_end: string;
  elapsed_days: number;
  total_days: number;
  progress_ratio: string;
  publish_blocked: boolean;
  message: string;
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
  row_key: string;
  label: string;
  row_type: "unit" | "elimination" | "total";
  revenue_idr: NullableMoneyString;
  revenue_share_pct: NullableMoneyString;
  net_income_idr: NullableMoneyString;
  net_margin_pct: NullableMoneyString;
  ending_cash_idr: NullableMoneyString;
  key?: string;
  entity_id?: string;
  kind?: "unit" | "elimination" | "total";
  revenue?: NullableMoneyString;
  net_income?: NullableMoneyString;
  ending_cash?: NullableMoneyString;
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
  entity_level?: EntityLevel;
  parent_entity_id?: string | null;
  parent_entity_name?: string | null;
  reporting_scope?: ReportingScope;
  has_children?: boolean;
  consolidated_sections?: string[];
  period_progress?: PeriodProgressMeta;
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
export type SourceModeType =
  | "dummy_seeded"
  | "spreadsheet_upload"
  | "google_sheets_live"
  | "local_folder_sync"
  | "accurate_online"
  | "mekari_jurnal";
export type LiveSourceDataKind = "daily_cash" | "trial_balance";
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

export interface OAuthProviderStatus {
  provider: "accurate_online" | "mekari_jurnal" | string;
  provider_label: string;
  connected: boolean;
  mode: "live" | "sandbox" | null;
  token_expires_at: string | null;
  connected_by: string | null;
}

export interface LiveCredentialsInfo {
  has_credentials: boolean;
  client_email: string | null;
  source: "database" | "environment" | "none" | string;
}

export interface SourceStatusResponse {
  company_id: string;
  entity_id: string;
  is_group: boolean;
  oauth_connections?: Record<string, OAuthProviderStatus>;
  active_source: {
    source_type: SourceModeType;
    connection_status: string;
    profile_name: string;
    metadata?: Record<string, unknown>;
    last_sync_at?: string | null;
    mapped_accounts_count: number;
    live_credentials?: LiveCredentialsInfo;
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
  service_account_json?: string | null;
  coa_overrides?: CoaMappingOverrideInput[];
}

export interface LiveSourceSyncRequest {
  source_type?: "google_sheets_live" | "local_folder_sync" | null;
  test_only?: boolean;
}

export interface LiveSourceSyncResponse {
  ok: boolean;
  status: "connected" | "committed" | "skipped" | "preview_ready" | "warning" | string;
  source_type: string;
  data_kind?: LiveSourceDataKind | string;
  inserted_count?: number;
  skipped_duplicate_count?: number;
  error_count?: number;
  errors?: string[];
  updated_weeks?: number;
  latest_date?: string | null;
  source_sha256?: string | null;
  batch_id?: string | null;
  preview?: UploadPreviewResponse | null;
  message: string;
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

export interface BotInvoiceDraftItem {
  id: string;
  company_id: string;
  entity_id: string;
  entity_name: string;
  invoice_number: string;
  supplier_name: string;
  item_name: string;
  item_category: string;
  purchase_date: string;
  term_days: number;
  due_date: string;
  amount_idr: MoneyString;
  confidence: number;
  status: "pending_review" | "approved" | "rejected";
  source_channel: string;
  delivery_key: string | null;
  reviewed_by: string | null;
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface MonitoringInvoiceDraftsResponse {
  company_id: string;
  entity_id: string;
  pending_count: number;
  drafts: BotInvoiceDraftItem[];
}

export interface PublicationWaNotifyRequest {
  wa_distribution_approved: boolean;
  dry_run: boolean;
  recipient_phone?: string | null;
}

export interface PublicationWaNotifyResponse {
  dispatch_id: string;
  publication_id: string;
  mode: "dry_run" | "sent" | "blocked";
  wa_distribution_approved: boolean;
  recipient_mask: string;
  gateway_status: string;
  message_sha256: string;
  message_preview: string;
  created_at: string;
}

export interface ArAgingBucket {
  key: string;
  label: string;
  amount_idr: MoneyString;
  count: number;
}

export interface ArInvoiceItem {
  id: string;
  entity_id: string;
  entity_name: string;
  invoice_id: string;
  customer_name: string;
  invoice_date: string;
  due_date: string;
  amount_idr: MoneyString;
  paid_idr: MoneyString;
  outstanding_idr: MoneyString;
  status: "open" | "partial" | "paid";
  aging_bucket: string;
  aging_label: string;
  days_overdue: number;
}

export interface MonitoringArAgingResponse {
  company_id: string;
  entity_id: string;
  as_of: string;
  summary: {
    total_open_ar_idr: MoneyString;
    total_overdue_ar_idr: MoneyString;
    open_count: number;
    buckets: ArAgingBucket[];
  };
  invoices: ArInvoiceItem[];
}

export interface BankStatementLineItem {
  id: string;
  entity_id: string;
  txn_date: string;
  direction: "credit" | "debit";
  amount_idr: MoneyString;
  reference: string;
  counterparty: string;
  bank_balance_idr: NullableMoneyString;
  source_format: "csv" | "mt940";
  target_type: "ar" | "ap" | "manual";
  target_ref: string;
  match_confidence: number;
  match_status: "auto_matched" | "confirmed" | "unmatched";
  matched_by: string;
}

export interface MonitoringBankReconResponse {
  company_id: string;
  entity_id: string;
  summary: {
    book_cash_idr: MoneyString;
    bank_balance_idr: NullableMoneyString;
    variance_idr: NullableMoneyString;
    total_lines: number;
    matched_count: number;
    unmatched_count: number;
  };
  lines: BankStatementLineItem[];
}

export interface DrilldownVarianceStep {
  key: string;
  label: string;
  amount_idr: MoneyString;
}

export interface DrilldownJournalLine {
  id: string;
  entity_id: string;
  entity_name: string;
  period_id: string;
  group_account_code: string;
  txn_date: string;
  doc_ref: string;
  counterparty: string;
  description: string;
  amount_idr: MoneyString;
  unit_volume: string;
  unit_price_idr: MoneyString;
  source_type: string;
}

export interface AccountDrilldownResponse {
  company_id: string;
  entity_id: string;
  cycle: string;
  period_id: string;
  account_key: string;
  group_codes: string[];
  summary: {
    ledger_actual_idr: MoneyString;
    budget_idr: MoneyString;
    variance_idr: MoneyString;
    lines_sum_idr: MoneyString;
    reconciliation_diff_idr: MoneyString;
    reconciled: boolean;
    line_count: number;
  };
  variance_bridge: DrilldownVarianceStep[];
  lines: DrilldownJournalLine[];
}

export interface CloseChecklistStep {
  step_key: "actuals_uploaded" | "tieouts_passed" | "analyst_reviewed" | "ready_for_consolidation";
  label: string;
  is_auto: boolean;
  status: "pending" | "done" | "blocked";
  updated_by: string;
  note: string;
}

export interface CloseChecklistUnit {
  entity_id: string;
  entity_name: string;
  unit_ready: boolean;
  steps: CloseChecklistStep[];
}

export interface CloseChecklistResponse {
  company_id: string;
  period_id: string;
  group_ready: boolean;
  blocking_units: string[];
  units: CloseChecklistUnit[];
}

// --- Notifikasi Web, Pengingat AP/AR/Kas, Ringkasan Konteks & Konfigurasi LLM ---

export type NotificationStatus = "unread" | "read" | "snoozed" | "resolved";
export type NotificationFilterStatus = "all" | "unread" | "read" | "snoozed" | "resolved";
export type NotificationCategory =
  | "ap_due"
  | "ar_due"
  | "cash_floor"
  | "cost_spike"
  | "consolidation"
  | "daily_digest"
  | "weekly_digest"
  | "monthly_digest"
  | "sync_warning";
export type NotificationFilterCategory = "all" | NotificationCategory;

export interface WebNotificationItem {
  id: string;
  company_id?: string;
  entity_id?: string;
  category: NotificationCategory | string;
  severity: "high" | "medium" | "low" | string;
  title: string;
  summary: string;
  amount_idr?: NullableMoneyString;
  due_date?: string | null;
  target_route?: string | null;
  status: NotificationStatus | string;
  snoozed_until?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface NotificationListResponse {
  company_id: string;
  entity_id: string;
  unread_count: number;
  items: WebNotificationItem[];
}

export interface NotificationActionRequest {
  action: "mark_read" | "resolve" | "snooze";
  snooze_hours?: number;
}

export interface NotificationActionResponse {
  id: string;
  status: NotificationStatus | string;
  snoozed_until?: string | null;
  updated_at?: string | null;
}

export type AlertRuleKey =
  | "ap_due_urgent"
  | "ar_due_urgent"
  | "cash_floor_warning"
  | "spend_price_spike"
  | "daily_digest";

export type AlertChannel = "web" | "whatsapp";

export interface AlertRuleItem {
  rule_key: AlertRuleKey;
  label?: string;
  description?: string;
  enabled: boolean;
  schedule_wib: string;
  threshold_days?: number | null;
  threshold_pct?: string | null;
  channels: AlertChannel[];
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface AlertRuleItemInput {
  rule_key: AlertRuleKey;
  enabled: boolean;
  schedule_wib: string;
  threshold_days?: number | null;
  threshold_pct?: string | null;
  channels: AlertChannel[];
}

export interface AlertRulesUpdateRequest {
  rules: AlertRuleItemInput[];
}

export interface WhatsappBindingRequest {
  whatsapp_e164: string;
}

export interface WhatsappBindingResponse {
  bound: boolean;
  masked_number: string | null;
  allowed_entities: string[];
}

export interface AlertRulesResponse {
  company_id: string;
  entity_id: string;
  is_customized?: boolean;
  can_edit: boolean;
  rules: AlertRuleItem[];
  wa_binding: WhatsappBindingResponse;
}

export interface AlertRulesCloneResponse {
  company_id: string;
  source_entity_id: string;
  cloned_to: string[];
  count: number;
  updated_by: string;
  updated_at: string;
}

export interface AlertEvaluateRequest {
  dispatch_date?: string | null;
}

export interface AlertEvaluateResponse {
  evaluated_rules?: number;
  created_notifications?: number;
  wa_dispatched?: number;
  unread_count?: number;
  message?: string;
}

export interface ContextSummaryHighlight {
  metric_key: string;
  label: string;
  value_idr: MoneyString;
  comparator_basis: string;
  delta_idr?: NullableMoneyString;
  delta_pct?: string | null;
  higher_is_better: boolean;
  explanation: string;
}

export interface ContextSummaryResponse {
  section_key: string;
  headline: string;
  highlights: ContextSummaryHighlight[];
  source_sha256: string;
  audit_status: "verified" | string;
}

export type LlmProviderKey = "gemini" | "ollama" | "deterministic";

export interface AdminLlmConfigRequest {
  provider: LlmProviderKey;
  model_name?: string | null;
  api_key?: string | null;
  clear_api_key?: boolean;
  base_url?: string;
  timeout_sec?: number;
  max_daily_calls?: number;
}

export interface AdminLlmConfigResponse {
  company_id: string;
  provider: LlmProviderKey;
  model_name: string;
  base_url?: string;
  timeout_sec?: number;
  max_daily_calls?: number;
  has_api_key: boolean;
  api_key_source?: string;
  api_key_masked: string;
  updated_by?: string;
  updated_at?: string | null;
}

export interface AdminLlmTestRequest {
  provider?: LlmProviderKey | null;
  model_name?: string | null;
  api_key?: string | null;
  base_url?: string | null;
  timeout_sec?: number | null;
}

export interface AdminLlmTestResponse {
  ok: boolean;
  provider: string;
  model_name: string;
  latency_ms: number;
  message: string;
}

export type SchedulerJobType = "sync" | "daily_alerts" | "weekly_digest" | "monthly_digest";

export interface AdminSchedulerSettings {
  company_id: string;
  enabled: boolean;
  send_whatsapp_live: boolean;
  sync_interval_minutes: number;
  weekly_enabled: boolean;
  weekly_day_of_week: number;
  weekly_time_wib: string;
  monthly_enabled: boolean;
  monthly_day_of_month: number;
  monthly_time_wib: string;
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface AdminSchedulerSettingsRequest {
  enabled: boolean;
  send_whatsapp_live: boolean;
  sync_interval_minutes: number;
  weekly_enabled: boolean;
  weekly_day_of_week: number;
  weekly_time_wib: string;
  monthly_enabled: boolean;
  monthly_day_of_month: number;
  monthly_time_wib: string;
}

export interface AdminSchedulerRunLogItem {
  id: string;
  job_type: SchedulerJobType | string;
  entity_id?: string | null;
  trigger_mode: "scheduled" | "manual" | string;
  status: "ok" | "skipped" | "warning" | "error" | string;
  summary: string;
  details?: Record<string, unknown>;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface AdminSyncWorkerStatus {
  scheduler_enabled: boolean;
  interval_minutes: number;
  running: boolean;
  total_runs: number;
  last_run_at?: string | null;
  last_duration_ms?: number | null;
  last_status: string;
  last_label?: string;
  last_error?: string | null;
  duckdb_exists?: boolean;
  wal_active?: boolean;
}

export interface AdminSchedulerResponse {
  company_id: string;
  timezone: string;
  now_wib: string;
  scheduler_enabled_env: boolean;
  scheduler_running: boolean;
  board_delivery_enabled: boolean;
  settings: AdminSchedulerSettings;
  schedule_summary: {
    sync: string;
    daily_alerts: string;
    weekly_digest: string;
    monthly_digest: string;
  };
  sync_worker: AdminSyncWorkerStatus;
  recent_logs: AdminSchedulerRunLogItem[];
}

export interface AdminSchedulerRunNowRequest {
  job_type: SchedulerJobType;
  entity_id?: string | null;
  dry_run?: boolean;
}

export interface AdminSchedulerRunNowResponse {
  ok: boolean;
  job_type: SchedulerJobType | string;
  status: string;
  log_id?: string | null;
  summary: string;
}

export type BotGatewayStatusCode =
  | "active"
  | "disconnected"
  | "unreachable"
  | "auth_error"
  | "misconfigured";

export type LlmProfileRole = "primary" | "fallback" | "standby";

export interface AdminLlmProfileItem {
  profile_id: string;
  company_id: string;
  profile_name: string;
  provider: LlmProviderKey;
  model_name: string;
  base_url: string;
  timeout_sec: number;
  max_daily_calls: number;
  calls_today: number;
  role: LlmProfileRole;
  is_system_default: boolean;
  has_api_key: boolean;
  api_key_source: string;
  api_key_masked: string;
  last_test_ok: boolean | null;
  last_test_at: string | null;
  last_test_latency_ms: number | null;
  last_test_message: string;
  updated_by: string;
  updated_at: string | null;
}

export interface AdminLlmChainStep {
  role: "primary" | "fallback" | "deterministic";
  profile_id: string;
  profile_name: string;
  provider: LlmProviderKey;
  model_name: string;
}

export interface AdminLlmProfilesResponse {
  company_id: string;
  chain: AdminLlmChainStep[];
  profiles: AdminLlmProfileItem[];
}

export interface AdminCreateLlmProfileRequest {
  profile_name: string;
  provider: LlmProviderKey;
  model_name?: string | null;
  api_key?: string | null;
  base_url?: string;
  timeout_sec?: number;
  max_daily_calls?: number;
  role?: LlmProfileRole;
}

export interface AdminUpdateLlmProfileRequest {
  profile_name?: string;
  provider?: LlmProviderKey;
  model_name?: string;
  api_key?: string | null;
  clear_api_key?: boolean;
  base_url?: string;
  timeout_sec?: number;
  max_daily_calls?: number;
  role?: LlmProfileRole;
}

export interface AdminLlmProfileTestResponse extends AdminLlmTestResponse {
  profile_id: string;
  tested_at?: string | null;
}

export interface AdminAuditLogItem {
  id: string;
  company_id: string;
  actor_user_id: string | null;
  actor_username: string;
  resource_type: string;
  resource_id: string;
  action: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminAuditLogsResponse {
  company_id: string;
  logs: AdminAuditLogItem[];
}

export interface AdminBotStatusResponse {
  company_id: string;
  transport: "gowa" | "meta_cloud" | string;
  status: BotGatewayStatusCode;
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  device_connected: boolean;
  endpoint_host?: string | null;
  device_id?: string | null;
  device_name?: string | null;
  masked_bot_phone?: string | null;
  webhook_secret_configured: boolean;
  latency_ms: number;
  checked_at: string;
  message: string;
}

export interface AssistantCitationItem {
  tool: string;
  entity_id: string;
  period_id: string;
  label: string;
  source_sha256: string | null;
}

export interface AssistantChatRequest {
  message: string;
  company_id: string;
  entity_id: string;
  cycle: Cycle;
  period_id: string;
}

export interface AssistantChatResponse {
  reply_text: string;
  llm_mode: string;
  graph_used: string;
  tools_called: string[];
  citations: AssistantCitationItem[];
  entities_analyzed: string[];
  source_sha256: string | null;
  audit_status: string;
  entity_id: string;
  period_id: string;
  blocked: boolean;
  security_category: string | null;
  memory_turns_count: number;
}

export interface AssistantMessageItem {
  id: string;
  role: "user" | "bot";
  text: string;
  timestamp: string;
  entity_id: string;
  period_id: string;
  llm_mode?: string;
  graph_used?: string;
  tools_called?: string[];
  citations?: AssistantCitationItem[];
  entities_analyzed?: string[];
  source_sha256?: string | null;
  audit_status?: string;
  blocked?: boolean;
  security_category?: string | null;
}

export type AssistantThreadEntry = { kind: "message" } & AssistantMessageItem;

export interface AnomalyInvestigationRequest {
  company_id: string;
  entity_id: string;
  cycle: Cycle;
  period_id: string;
  question?: string;
  focus_metric?: string;
}

export interface InvestigationFindingItem {
  section_key: string;
  label: string;
  value_idr: NullableMoneyString;
  delta_idr: NullableMoneyString;
  delta_pct: NullableMoneyString;
  explanation: string;
}

export interface AnomalyInvestigationResponse {
  summary_text: string;
  findings_used: InvestigationFindingItem[];
  tools_called: string[];
  source_sha256: string | null;
  llm_mode: string;
  audit_status: string;
  entity_id: string;
  period_id: string;
  cycle: Cycle;
}

export type CompanyContextCategory = "company_profile" | "policy" | "glossary" | "business_rule";

export interface CompanyContextEntry {
  entry_id: string;
  company_id: string;
  category: CompanyContextCategory;
  title: string;
  content: string;
  sort_order: number;
  is_active: boolean;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyContextEntryCreateRequest {
  category: CompanyContextCategory;
  title: string;
  content: string;
  sort_order?: number;
  is_active?: boolean;
}

export interface CompanyContextEntryUpdateRequest {
  category?: CompanyContextCategory | null;
  title?: string | null;
  content?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
}

export interface CompanyContextListResponse {
  company_id: string;
  entries: CompanyContextEntry[];
}

export interface CompanyContextEntryResponse {
  entry: CompanyContextEntry;
}

export interface CompanyContextDeleteResponse {
  deleted: boolean;
  entry_id: string;
}

export type EntityContextNoteType = "operational" | "variance" | "policy" | "event";

export interface EntityContextNote {
  note_id: string;
  company_id: string;
  entity_id: string;
  period_id: string | null;
  note_type: EntityContextNoteType;
  content: string;
  is_active: boolean;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface EntityContextNoteCreateRequest {
  note_type: EntityContextNoteType;
  content: string;
  period_id?: string | null;
  is_active?: boolean;
}

export interface EntityContextNoteUpdateRequest {
  note_type?: EntityContextNoteType | null;
  content?: string | null;
  period_id?: string | null;
  is_active?: boolean | null;
}

export interface EntityContextNotesListResponse {
  company_id: string;
  entity_id: string;
  notes: EntityContextNote[];
}

export interface EntityContextNoteResponse {
  note: EntityContextNote;
}

export interface EntityContextNoteDeleteResponse {
  deleted: boolean;
  note_id: string;
}

export interface AdminLlmTraceStep {
  step_index: number;
  node: string;
  tool_name: string;
  entity_id: string;
  latency_ms: number;
  status: string;
  error_code: string;
}

export interface LlmTraceItem {
  trace_id: string;
  company_id: string;
  entity_id: string | null;
  channel: string;
  provider: string;
  model_name: string;
  graph_name: string;
  latency_ms: number;
  prompt_tokens_est: number;
  completion_tokens_est: number;
  audit_passed: boolean;
  fallback_used: boolean;
  error_code: string;
  source_sha256: string | null;
  created_at: string;
  steps?: AdminLlmTraceStep[];
}

export interface AdminLlmTracesResponse {
  company_id: string;
  quota: {
    timezone: string;
    used_today: number;
    daily_limit: number;
    remaining: number;
    allowed: boolean;
  };
  summary: {
    total_traces: number;
    audit_pass_rate_pct: number;
    fallback_rate_pct: number;
    avg_latency_ms: number;
  };
  traces: LlmTraceItem[];
}

export type ApprovalActionType = "approve_correction" | "publish_report";
export type ApprovalTicketStatus = "pending" | "approved" | "rejected" | "expired" | "failed";
export type ApprovalDecision = "approve" | "reject";

export interface ApprovalTicketItem {
  ticket_id: string;
  ticket_code: string;
  thread_id: string | null;
  company_id: string;
  entity_id: string;
  cycle: Cycle;
  period_id: string;
  action_type: ApprovalActionType;
  expected_revision: number;
  expected_source_sha256: string | null;
  status: ApprovalTicketStatus;
  requested_by: string;
  decided_by: string | null;
  decision_channel: string | null;
  decision_note: string | null;
  expires_at: string;
  created_at: string;
  decided_at: string | null;
  summary_label: string;
  can_decide: boolean;
  cannot_decide_reason: string | null;
}

export interface ApprovalSubmitRequest {
  company_id: string;
  entity_id: string;
  cycle: Cycle;
  period_id: string;
  action_type: ApprovalActionType;
  expected_revision: number;
  run_id?: string | null;
  note?: string | null;
}

export interface ApprovalSubmitResponse {
  ticket: ApprovalTicketItem;
  wa_notified_count: number;
}

export interface ApprovalPendingListResponse {
  items: ApprovalTicketItem[];
  pending_count: number;
}

export interface ApprovalDecisionRequest {
  decision: ApprovalDecision;
  note?: string | null;
}

export interface ApprovalDecisionResponse {
  ticket: ApprovalTicketItem;
  execution_result: Record<string, unknown> | null;
  message: string;
}

export type KnowledgeDocType = "sop" | "policy" | "kpi_target" | "meeting_note" | "contract";

export interface KnowledgeDocItem {
  doc_id: string;
  company_id: string;
  entity_id: string | null;
  title: string;
  doc_type: KnowledgeDocType;
  source_ref: string;
  chunk_count: number;
  is_active: boolean;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocListResponse {
  items: KnowledgeDocItem[];
}

export interface KnowledgeDocCreateRequest {
  title: string;
  doc_type: KnowledgeDocType;
  entity_id?: string | null;
  source_ref?: string;
  content: string;
}

export interface KnowledgeDocCreateResponse {
  doc: KnowledgeDocItem;
  chunk_count: number;
}

export interface KnowledgeDocDeleteResponse {
  deleted: boolean;
  doc_id: string;
}

export interface SemanticMetricItem {
  key: string;
  label: string;
  group_account_codes: string[];
  formula: string;
  unit: string;
  higher_is_better: boolean;
  synonyms: string[];
}

export interface SemanticMetricsResponse {
  version: string;
  metrics: SemanticMetricItem[];
}

export type TrendsRangeMonths = 3 | 6 | 12;
export type TrendsMetricGroup = "laba_rugi" | "arus_kas" | "neraca";
export type TrendsMetricKey =
  | "revenue"
  | "gross_profit"
  | "cogs"
  | "opex"
  | "ebitda"
  | "ebit"
  | "net_income"
  | "ocf"
  | "fcf"
  | "cash"
  | "total_assets"
  | "ar"
  | "inventory"
  | "ap"
  | "total_liabilities"
  | "total_equity";
export type TrendsBridgeMode = "span" | "mom" | "budget";
export type TrendsMixMode = "rp" | "pct";
export type TrendsSuppTab = "segments" | "balance3p";
export type TrendsMobSuppView = "cards" | "table";
export type TrendsMobBridgeView = "chart" | "list";

export interface TrendsQueryParams {
  company_id: string;
  entity_id: string;
  cycle: Cycle;
  period_id?: string | null;
  range_months?: TrendsRangeMonths;
  metric?: TrendsMetricKey;
  bridge_mode?: TrendsBridgeMode;
}

export interface TrendsTieOutMeta {
  passed_count: number;
  total_count: number;
  is_balanced: boolean;
  diff_idr: MoneyString;
}

export interface TrendsSegmentItem {
  key: string;
  label: string;
  tag: string;
  entity_id: string;
  drilldown_account_key: string;
  values_idr: MoneyString[];
  share_latest_pct: NullableMoneyString;
  overhead_ratio_pct: NullableMoneyString;
  prior_change_pct: NullableMoneyString;
  yoy_change_pct: NullableMoneyString;
  span_change_pct: NullableMoneyString;
  is_elimination: boolean;
}

export interface TrendsTotalsRow {
  label: string;
  values_idr: MoneyString[];
  overhead_ratio_pct: NullableMoneyString;
  prior_change_pct: NullableMoneyString;
  yoy_change_pct: NullableMoneyString;
  span_change_pct: NullableMoneyString;
}

export interface TrendsBridgeFactor {
  key: string;
  label: string;
  delta_idr: MoneyString;
  detail: string;
  entity_id: string;
  drilldown_account_key: string;
  is_other: boolean;
}

export interface TrendsBridgeData {
  start_label: string;
  end_label: string;
  start_idr: NullableMoneyString;
  end_idr: NullableMoneyString;
  net_delta_idr: NullableMoneyString;
  tie_out_diff_idr: MoneyString;
  available: boolean;
  unavailable_reason: string | null;
  factors: TrendsBridgeFactor[];
}

export interface TrendsBalance3PRow {
  code: string;
  label: string;
  values_idr: NullableMoneyString[];
  delta_3p_pct: NullableMoneyString;
  higher_better: boolean;
  is_total: boolean;
}

export interface TrendsBalance3PData {
  available: boolean;
  unavailable_reason: string | null;
  labels: string[];
  period_ids: string[];
  rows: TrendsBalance3PRow[];
}

export interface TrendsLiquidityRatioItem {
  key: "cash_runway" | "current_ratio" | "ocf_to_ebitda" | "debt_to_equity";
  label: string;
  subtitle: string;
  value_display: string;
  status_label: string;
  status_tone: "ok" | "warn" | "danger" | "neutral" | "blue";
}

export interface TrendsEarningsSupplementResponse {
  company_id: string;
  entity_id: string;
  entity_name: string;
  entity_level: EntityLevel;
  reporting_scope: ReportingScope;
  cycle: Cycle;
  period_id: string;
  range_months: TrendsRangeMonths;
  metric: TrendsMetricKey;
  metric_label: string;
  metric_group: TrendsMetricGroup;
  higher_better: boolean;
  metric_available: boolean;
  metric_unavailable_reason: string | null;
  bridge_mode: TrendsBridgeMode;
  source_sha256: string | null;
  tie_out: TrendsTieOutMeta;
  period_labels: string[];
  period_ids: string[];
  totals_idr: MoneyString[];
  span_change_idr: NullableMoneyString;
  span_change_pct: NullableMoneyString;
  segment_type_label: "Unit Bisnis" | "Cabang" | "Pos Akun";
  segments: TrendsSegmentItem[];
  totals_row: TrendsTotalsRow;
  bridge: TrendsBridgeData;
  balance_3p: TrendsBalance3PData;
  liquidity_ratios: TrendsLiquidityRatioItem[];
  analyst_tables: AnalystTable[];
}
