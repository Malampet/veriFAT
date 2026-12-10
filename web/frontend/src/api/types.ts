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
