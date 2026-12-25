import { loadSavedKpiSlots } from "./components/kpi_picker";
import type {
  AccountDrilldownResponse,
  AdminBotStatusResponse,
  AdminEntityItem,
  AdminLlmChainStep,
  AdminLlmConfigResponse,
  AdminLlmProfileItem,
  AdminLlmTestResponse,
  AdminLlmTracesResponse,
  AdminSchedulerResponse,
  AdminUserItem,
  AlertRuleItem,
  AnomalyInvestigationResponse,
  ApprovalTicketItem,
  AssistantThreadEntry,
  CloseChecklistResponse,
  CompanyContextEntry,
  ContextSummaryResponse,
  Cycle,
  DemoStatusResponse,
  DraftPayload,
  EntityContextNote,
  ErpSyncResponse,
  KnowledgeDocItem,
  LiveSourceSyncResponse,
  MonitoringArAgingResponse,
  MonitoringBankReconResponse,
  MonitoringInvoiceDraftsResponse,
  MonitoringOverviewResponse,
  MonitoringPayablesResponse,
  NotificationFilterCategory,
  NotificationFilterStatus,
  OnboardingStatusResponse,
  PayablesStatusFilter,
  PlanCadence,
  PlanMode,
  PlanningDrivers,
  PlanningMethod,
  PlanningMethodConfig,
  PlanningMonthOverride,
  PlanningScenarioKey,
  PlanningWorkspaceResponse,
  PublicationDetailResponse,
  PublicationWaNotifyResponse,
  RunResponse,
  ScopeItem,
  SectionKey,
  SemanticMetricItem,
  SessionResponse,
  SimulationResponse,
  SourceStatusResponse,
  TrendsBridgeMode,
  TrendsEarningsSupplementResponse,
  TrendsMetricKey,
  TrendsMixMode,
  TrendsMobBridgeView,
  TrendsMobSuppView,
  TrendsRangeMonths,
  TrendsSuppTab,
  UploadPreviewResponse,
  WebNotificationItem,
  WhatsappBindingResponse,
  WorkspaceResponse,
} from "./api/types";

export type AdminAlertsSubTab = "rules" | "wa_bindings" | "gateway_scheduler";
export type AdminLlmSubTab = "profiles" | "context" | "traces" | "knowledge";

export interface AdminDrawerState {
  kind:
    | "user_create"
    | "user_edit"
    | "entity_create"
    | "entity_edit"
    | "llm_create"
    | "llm_edit"
    | "wa_bind";
  targetId: string | null;
}

export interface AdminModalState {
  kind:
    | "user_deactivate"
    | "user_reactivate"
    | "user_delete"
    | "entity_archive"
    | "entity_reactivate"
    | "entity_delete"
    | "llm_delete"
    | "llm_reset"
    | "alert_reset"
    | "alert_clone"
    | "wa_unbind";
  targetId: string;
  title: string;
  label: string;
}

export type WorkspaceTab = "monitoring" | "planning" | "analyst" | "trends" | "reporting" | "admin";

export interface TrendsDrawerMeta {
  title: string;
  subtitle: string;
  amount: string | null;
  detail: string;
  entityId: string;
  accountKey: string;
}
export type PlanningDockTab = "drivers" | "sources";
export type PlanSubView = "budget" | "forecast" | "whatif";
export type AnalystSubTab =
  | "Laba_Rugi"
  | "Arus_Kas"
  | "Neraca"
  | "Pajak"
  | "Proyeksi_Kas"
  | "Pemeriksaan"
  | "Ringkasan_Grup";

export type ReportingChapter =
  | "Ringkasan"
  | "Laba_Rugi"
  | "Arus_Kas"
  | "Neraca"
  | "Proyeksi_Kas"
  | "Pajak";

export type ComparatorKey = "BvA" | "FvA" | "Periode" | "YoY" | "YTD" | "FoF";
export type OpenPeriodBasis = "prorata" | "full";
export type PrintOrientation = "portrait" | "landscape";

export interface FeedbackBanner {
  tone: "info" | "ok" | "warn" | "error";
  text: string;
}

export interface AppState {
  session: SessionResponse | null;
  activeTab: WorkspaceTab;
  unitPopoverOpen: boolean;
  analystDropdownOpen: boolean;
  mobileSheetOpen: boolean;
  mobileAnalystSheetOpen: boolean;

  companyId: string;
  entityId: string;
  cycle: Cycle;
  period: string;
  pdfPref: boolean;

  feedback: FeedbackBanner | null;

  // Monitoring (Ruang 1)
  monStartDate: string;
  monEndDate: string;
  monChartMode: "monthly" | "weekly" | "daily";
  monChartIdx: number;
  monStatusFilter: PayablesStatusFilter;
  monSearch: string;
  monSelectedInvoiceId: string | null;
  monDrawerOpen: boolean;
  monDateError: string | null;
  monLoading: boolean;
  monError: string | null;
  monOverview: MonitoringOverviewResponse | null;
  monPayables: MonitoringPayablesResponse | null;
  monInvoiceDrafts: MonitoringInvoiceDraftsResponse | null;
  monOpsTab: "ap" | "ar" | "bank";
  monArAging: MonitoringArAgingResponse | null;
  monBankRecon: MonitoringBankReconResponse | null;

  // Anggaran & Prakiraan (Ruang 2 / Opsi 2 Matriks Kerja Bergulir)
  planMode: PlanMode;
  planSubView: PlanSubView;
  planFiscalYear: number;
  planCutoffPeriod: string;
  planCadence: PlanCadence;
  planScenarioKey: PlanningScenarioKey;
  planDockOpen: boolean;
  planDockTab: PlanningDockTab;
  planCollapsedGroups: Record<string, boolean>;
  planLoading: boolean;
  planSaving: boolean;
  planError: string | null;
  planData: PlanningWorkspaceResponse | null;
  planDraftDrivers: PlanningDrivers;
  planDraftMethod: PlanningMethod;
  planDraftMethodConfig: PlanningMethodConfig | null;
  planDraftOverrides: Record<string, PlanningMonthOverride>;
  planDirty: boolean;
  planCommitModalOpen: boolean;
  planSourceLoading: boolean;
  planSourceData: SourceStatusResponse | null;
  planUploadPreview: UploadPreviewResponse | null;
  planErpResult: ErpSyncResponse | null;
  planLiveSyncResult: LiveSourceSyncResponse | null;
  planLiveSyncBusy: boolean;

  // Ruang Analis (Ruang 2)
  workLoading: boolean;
  workError: string | null;
  workspace: WorkspaceResponse | null;
  draft: DraftPayload | null;
  draftDirty: boolean;
  conflict409: string | null;
  analystSubTab: AnalystSubTab;
  comparator: ComparatorKey;
  openPeriodBasis: OpenPeriodBasis;
  selectedRowKey: string | null;
  analystDrawerOpen: boolean;
  selectedLedgerIdx: number;
  simResult: SimulationResponse | null;
  simError: string | null;
  simLoading: boolean;
  analyzingFindings: boolean;
  analyzingAllFindings: boolean;
  lastRun: RunResponse | null;

  // Tren Perubahan (Opsi 3: Earnings Supplement)
  trendsRange: TrendsRangeMonths;
  trendsMetric: TrendsMetricKey;
  trendsMixMode: TrendsMixMode;
  trendsBridgeMode: TrendsBridgeMode;
  trendsSuppTab: TrendsSuppTab;
  trendsMobSuppView: TrendsMobSuppView;
  trendsMobBridgeView: TrendsMobBridgeView;
  trendsFocusedIdx: number | null;
  trendsData: TrendsEarningsSupplementResponse | null;
  trendsLoading: boolean;
  trendsError: string | null;
  trendsDrawerOpen: boolean;
  trendsDrawerMeta: TrendsDrawerMeta | null;
  trendsDrilldownLoading: boolean;
  trendsDrilldownData: AccountDrilldownResponse | null;
  trendsExporting: boolean;

  // Laporan Resmi / Reporting (Ruang 3)
  repChapter: ReportingChapter;
  repNeracaView: "posisi" | "anggaran";
  printOrientation: PrintOrientation;
  kpiSlots: Record<string, string[]>;
  repSelectedPubId: string | null;
  repPubLoading: boolean;
  repPubError: string | null;
  repPublication: PublicationDetailResponse | null;
  repTrendIdx: number;
  repWaterfallIdx: number;
  repWaPanelOpen: boolean;
  repWaApproved: boolean;
  repWaPreview: PublicationWaNotifyResponse | null;
  demoStatus: DemoStatusResponse | null;
  onboardingStatus: OnboardingStatusResponse | null;
  onboardingSubmitting: boolean;
  adminTab: "users" | "entities" | "llm" | "alerts";
  adminAlertsSubTab: AdminAlertsSubTab;
  adminLlmSubTab: AdminLlmSubTab;
  adminContextEntries: CompanyContextEntry[];
  adminContextLoading: boolean;
  adminContextSaving: boolean;
  adminContextError: string | null;
  adminContextEditingId: string | null;
  adminLlmTraces: AdminLlmTracesResponse | null;
  adminTracesLoading: boolean;
  adminTracesError: string | null;
  adminExpandedTraceId: string | null;
  adminKnowledgeDocs: KnowledgeDocItem[];
  adminKnowledgeLoading: boolean;
  adminKnowledgeSaving: boolean;
  adminKnowledgeError: string | null;
  adminSemanticVersion: string;
  adminSemanticMetrics: SemanticMetricItem[];
  adminSemanticLoading: boolean;
  adminSemanticError: string | null;
  adminUsers: AdminUserItem[];
  adminEntities: AdminEntityItem[];
  adminLoading: boolean;
  adminUserSearch: string;
  adminUserStatusFilter: "all" | "active" | "inactive";
  adminUserEntityFilter: string;
  adminEntitySearch: string;
  adminEntityLevelFilter: "all" | "unit" | "branch";
  adminEntityStatusFilter: "all" | "active" | "archived";
  adminLlmConfig: AdminLlmConfigResponse | null;
  adminLlmProfiles: AdminLlmProfileItem[];
  adminLlmChain: AdminLlmChainStep[];
  adminLlmProfilesLoading: boolean;
  adminLlmTestingProfileId: string | null;
  adminLlmLoading: boolean;
  adminLlmSaving: boolean;
  adminLlmTesting: boolean;
  adminLlmTestResult: AdminLlmTestResponse | null;
  adminAlertEntityId: string;
  adminWaSavingUserId: string | null;
  adminWaTestingUserId: string | null;
  adminUserSavingId: string | null;
  adminEditingScopeUserId: string | null;
  adminDrawer: AdminDrawerState | null;
  adminModal: AdminModalState | null;
  adminScheduler: AdminSchedulerResponse | null;
  adminSchedulerLoading: boolean;
  adminSchedulerSaving: boolean;
  adminSchedulerRunningJob: string | null;
  adminSchedulerDryRun: boolean;
  adminBotStatus: AdminBotStatusResponse | null;
  adminBotStatusLoading: boolean;

  // Lonceng Notifikasi (Kotak Masuk Murni) & Aturan Pengingat (Admin)
  notifDrawerOpen: boolean;
  notifStatusFilter: NotificationFilterStatus;
  notifCategoryFilter: NotificationFilterCategory;
  notifUnreadCount: number;
  notifItems: WebNotificationItem[];
  notifLoading: boolean;
  notifEvaluating: boolean;
  alertRulesCanEdit: boolean;
  alertRulesIsCustomized: boolean;
  alertRules: AlertRuleItem[];
  alertRulesLoading: boolean;
  alertRulesSaving: boolean;
  waBinding: WhatsappBindingResponse | null;

  // Kartu Ringkasan Konteks Ruang Analis
  contextSummary: ContextSummaryResponse | null;
  contextSummaryLoading: boolean;
  contextSummaryCollapsed: boolean;
  closeChecklistCollapsed: boolean;

  drilldownOpen: boolean;
  drilldownLoading: boolean;
  drilldownData: AccountDrilldownResponse | null;
  closeChecklist: CloseChecklistResponse | null;

  // Penelusuran anomali dan Catatan Konteks Unit (Lapis 2) di Ruang Analis
  investigatingAnomaly: boolean;
  investigationResult: AnomalyInvestigationResponse | null;
  investigationError: string | null;
  entityContextNotes: EntityContextNote[];
  entityNotesCollapsed: boolean;
  entityNotesLoading: boolean;
  entityNotesSaving: boolean;
  entityNotesError: string | null;
  entityNoteEditingId: string | null;

  // Kotak obrolan produksi Fiannce
  assistantOpen: boolean;
  assistantClosing: boolean;
  assistantExpanded: boolean;
  assistantQuickPromptsOpen: boolean;
  assistantSending: boolean;
  assistantCycle: Cycle;
  assistantPeriod: string;
  assistantThread: AssistantThreadEntry[];
  assistantExpandedCitationMsgId: string | null;
  assistantError: string | null;

  pendingApprovals: ApprovalTicketItem[];
  approvalsLoading: boolean;
  approvalBusyCode: string | null;
  approvalSubmitting: boolean;
}

export function createInitialState(): AppState {
  return {
    session: null,
    activeTab: "monitoring",
    unitPopoverOpen: false,
    analystDropdownOpen: false,
    mobileSheetOpen: false,
    mobileAnalystSheetOpen: false,

    companyId: "",
    entityId: "",
    cycle: "monthly",
    period: "2026-12",
    pdfPref: true,

    feedback: null,

    monStartDate: "2026-01-01",
    monEndDate: "2026-12-31",
    monChartMode: "weekly",
    monChartIdx: 0,
    monStatusFilter: "all",
    monSearch: "",
    monSelectedInvoiceId: null,
    monDrawerOpen: false,
    monDateError: null,
    monLoading: false,
    monError: null,
    monOverview: null,
    monPayables: null,
    monInvoiceDrafts: null,
    monOpsTab: "ap",
    monArAging: null,
    monBankRecon: null,

    planMode: "forecast",
    planSubView: "budget",
    planFiscalYear: 2026,
    planCutoffPeriod: "2026-09",
    planCadence: "monthly",
    planScenarioKey: "base",
    planDockOpen: false,
    planDockTab: "drivers",
    planCollapsedGroups: {},
    planLoading: false,
    planSaving: false,
    planError: null,
    planData: null,
    planDraftDrivers: {},
    planDraftMethod: "driver_based",
    planDraftMethodConfig: null,
    planDraftOverrides: {},
    planDirty: false,
    planCommitModalOpen: false,
    planSourceLoading: false,
    planSourceData: null,
    planUploadPreview: null,
    planErpResult: null,
    planLiveSyncResult: null,
    planLiveSyncBusy: false,

    workLoading: false,
    workError: null,
    workspace: null,
    draft: null,
    draftDirty: false,
    conflict409: null,
    analystSubTab: "Laba_Rugi",
    comparator: "BvA",
    openPeriodBasis: "prorata",
    selectedRowKey: null,
    analystDrawerOpen: false,
    selectedLedgerIdx: 0,
    simResult: null,
    simError: null,
    simLoading: false,
    analyzingFindings: false,
    analyzingAllFindings: false,
    lastRun: null,

    trendsRange: 6,
    trendsMetric: "revenue",
    trendsMixMode: "rp",
    trendsBridgeMode: "span",
    trendsSuppTab: "segments",
    trendsMobSuppView: "cards",
    trendsMobBridgeView: "chart",
    trendsFocusedIdx: null,
    trendsData: null,
    trendsLoading: false,
    trendsError: null,
    trendsDrawerOpen: false,
    trendsDrawerMeta: null,
    trendsDrilldownLoading: false,
    trendsDrilldownData: null,
    trendsExporting: false,

    repChapter: "Ringkasan",
    repNeracaView: "posisi",
    printOrientation: "portrait",
    kpiSlots: loadSavedKpiSlots(),
    repSelectedPubId: null,
    repPubLoading: false,
    repPubError: null,
    repPublication: null,
    repTrendIdx: 0,
    repWaterfallIdx: 0,
    repWaPanelOpen: false,
    repWaApproved: false,
    repWaPreview: null,
    demoStatus: null,
    onboardingStatus: null,
    onboardingSubmitting: false,
    adminTab: "users",
    adminAlertsSubTab: "rules",
    adminLlmSubTab: "profiles",
    adminContextEntries: [],
    adminContextLoading: false,
    adminContextSaving: false,
    adminContextError: null,
    adminContextEditingId: null,
    adminLlmTraces: null,
    adminTracesLoading: false,
    adminTracesError: null,
    adminExpandedTraceId: null,
    adminKnowledgeDocs: [],
    adminKnowledgeLoading: false,
    adminKnowledgeSaving: false,
    adminKnowledgeError: null,
    adminSemanticVersion: "",
    adminSemanticMetrics: [],
    adminSemanticLoading: false,
    adminSemanticError: null,
    adminUsers: [],
    adminEntities: [],
    adminLoading: false,
    adminUserSearch: "",
    adminUserStatusFilter: "all",
    adminUserEntityFilter: "all",
    adminEntitySearch: "",
    adminEntityLevelFilter: "all",
    adminEntityStatusFilter: "all",
    adminLlmConfig: null,
    adminLlmProfiles: [],
    adminLlmChain: [],
    adminLlmProfilesLoading: false,
    adminLlmTestingProfileId: null,
    adminLlmLoading: false,
    adminLlmSaving: false,
    adminLlmTesting: false,
    adminLlmTestResult: null,
    adminAlertEntityId: "",
    adminWaSavingUserId: null,
    adminWaTestingUserId: null,
    adminUserSavingId: null,
    adminEditingScopeUserId: null,
    adminDrawer: null,
    adminModal: null,
    adminScheduler: null,
    adminSchedulerLoading: false,
    adminSchedulerSaving: false,
    adminSchedulerRunningJob: null,
    adminSchedulerDryRun: true,
    adminBotStatus: null,
    adminBotStatusLoading: false,

    notifDrawerOpen: false,
    notifStatusFilter: "unread",
    notifCategoryFilter: "all",
    notifUnreadCount: 0,
    notifItems: [],
    notifLoading: false,
    notifEvaluating: false,
    alertRulesCanEdit: false,
    alertRulesIsCustomized: false,
    alertRules: [],
    alertRulesLoading: false,
    alertRulesSaving: false,
    waBinding: null,

    contextSummary: null,
    contextSummaryLoading: false,
    contextSummaryCollapsed: false,
    closeChecklistCollapsed: false,

    drilldownOpen: false,
    drilldownLoading: false,
    drilldownData: null,
    closeChecklist: null,

    investigatingAnomaly: false,
    investigationResult: null,
    investigationError: null,
    entityContextNotes: [],
    entityNotesCollapsed: true,
    entityNotesLoading: false,
    entityNotesSaving: false,
    entityNotesError: null,
    entityNoteEditingId: null,

    assistantOpen: false,
    assistantClosing: false,
    assistantExpanded: false,
    assistantQuickPromptsOpen: false,
    assistantSending: false,
    assistantCycle: "monthly",
    assistantPeriod: "2026-12",
    assistantThread: [],
    assistantExpandedCitationMsgId: null,
    assistantError: null,

    pendingApprovals: [],
    approvalsLoading: false,
    approvalBusyCode: null,
    approvalSubmitting: false,
  };
}

export function activeScope(state: AppState): ScopeItem | undefined {
  return state.session?.scopes.find(
    (s) => s.company_id === state.companyId && s.entity_id === state.entityId,
  );
}

export function hasPerm(state: AppState, perm: "read" | "edit" | "approve" | "run" | "publish"): boolean {
  const scope = activeScope(state);
  if (scope) return scope.permissions.includes(perm);
  return Boolean(state.session?.permissions.includes(perm));
}

export function cloneDraft(raw: DraftPayload | undefined | null): DraftPayload {
  return {
    notes: raw?.notes ?? "",
    row_notes: JSON.parse(JSON.stringify(raw?.row_notes ?? {})) as Partial<Record<SectionKey, Record<string, string>>>,
    findings: JSON.parse(JSON.stringify(raw?.findings ?? {})) as Partial<Record<SectionKey, DraftPayload["findings"][SectionKey]>>,
    corrections: JSON.parse(JSON.stringify(raw?.corrections ?? [])),
    simulation: JSON.parse(JSON.stringify(raw?.simulation ?? {})),
  };
}

export function allowedCyclesForScope(_scope: ScopeItem | undefined): Cycle[] {
  return ["monthly", "quarterly", "annual"];
}
