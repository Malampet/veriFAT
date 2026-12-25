import "./styles/tokens.css";
import "./styles/layout.css";
import "./styles/motion.css";
import "./styles/print.css";

import { ApiError, api, setAuthToken } from "./api/client";
import type {
  AdminCreateLlmProfileRequest,
  AdminSchedulerSettingsRequest,
  AdminUpdateEntityRequest,
  AdminUpdateLlmProfileRequest,
  AdminWhatsappPreferencesRequest,
  AlertRuleItemInput,
  ApprovalActionType,
  ApprovalDecision,
  AutoFillStrategy,
  CloseChecklistResponse,
  CompanyContextEntryCreateRequest,
  CompanyContextEntryUpdateRequest,
  CorrectionItem,
  Cycle,
  EntityContextNoteCreateRequest,
  EntityContextNoteUpdateRequest,
  FindingCandidate,
  KnowledgeDocCreateRequest,
  NotificationActionRequest,
  NotificationFilterCategory,
  NotificationFilterStatus,
  PayablesStatusFilter,
  PlanCadence,
  PlanMode,
  PlanningBasisType,
  PlanningDrivers,
  PlanningMethod,
  PlanningMethodConfig,
  PlanningMonthOverride,
  PlanningScenarioDetail,
  PlanningScenarioKey,
  PortfolioAssumptions,
  SavePlanningScenarioRequest,
  SchedulerJobType,
  SectionKey,
  SourceModeType,
  TrendsBridgeMode,
  TrendsEarningsSupplementResponse,
  TrendsMetricKey,
  TrendsMixMode,
  TrendsMobBridgeView,
  TrendsMobSuppView,
  TrendsRangeMonths,
  UnitAssumptions,
  UpdateSourceModeRequest,
  UploadSourceFormat,
  WorkspaceResponse,
} from "./api/types";
import { syncAssistantDockDom } from "./components/assistant_chatbox";
import { saveKpiSlots } from "./components/kpi_picker";
import { syncNotificationDrawerDom } from "./components/notification_bell";
import {
  renderAppShell,
  syncAnalystDropdownDom,
  syncMobileAnalystSheetDom,
  syncMobileSheetDom,
  syncUnitPopoverDom,
  type ShellHandlers,
} from "./components/shell";
import {
  activeScope,
  allowedCyclesForScope,
  cloneDraft,
  createInitialState,
  type AnalystSubTab,
  type ComparatorKey,
  type PlanSubView,
  type PrintOrientation,
  type ReportingChapter,
  type TrendsDrawerMeta,
  type WorkspaceTab,
} from "./state";
import { renderAdminView } from "./views/admin";
import {
  renderAnalystView,
  syncAnalystComparatorDom,
  syncAnalystDrawerDom,
  syncAnalystSubTabDom,
  syncCloseChecklistCollapseDom,
  syncEntityNotesCollapseDom,
  syncEntityNotesSlotDom,
  type AnalystHandlers,
} from "./views/analyst";
import { renderMonitoringView, syncMonitoringDrawerDom } from "./views/monitoring";
import { renderPlanningView, resolveFourScoredDrivers } from "./views/planning";
import { populatePrintDocument, renderReportingView, type PrintMode } from "./views/reporting";
import { renderTrendsView, syncTrendsDrawerDom, syncTrendsRangeButtons, syncTrendsViewDom, type TrendsHandlers } from "./views/trends";
import { parseNumeric, snapPeriodForCycle } from "./utils/format";

const rootEl = document.getElementById("app") as HTMLElement;
const state = createInitialState();
let monReqSeq = 0;
let planReqSeq = 0;
let srcReqSeq = 0;
let workReqSeq = 0;
let pubReqSeq = 0;
let notifReqSeq = 0;
let approvalsReqSeq = 0;
let entityNotesReqSeq = 0;
let trendsReqSeq = 0;
let trendsDrillReqSeq = 0;
let workspaceScopeKey: string | null = null;
let assistantCloseTimer: number | null = null;
let lastRenderedTab: WorkspaceTab | null = null;
let lastAdminFocusId: string | null = null;
let preservedScrollY: number | null = null;
let preservedSlotMinHeight = 0;
let userScrolledDuringLoad = false;
let restoringScroll = false;

window.addEventListener(
  "scroll",
  () => {
    if (!restoringScroll && preservedScrollY !== null) {
      userScrolledDuringLoad = true;
    }
  },
  { passive: true },
);

function isActiveTabLoading(): boolean {
  switch (state.activeTab) {
    case "monitoring":
      return state.monLoading;
    case "planning":
      return state.planLoading || (state.planSubView === "whatif" && (state.workLoading || state.simLoading));
    case "analyst":
      return state.workLoading;
    case "trends":
      return state.trendsLoading;
    case "reporting":
      return state.workLoading || state.repPubLoading;
    case "admin":
      return state.adminLoading;
  }
}

function finishPreservedScroll(): void {
  const slotEl = document.getElementById("workspace-slot");
  if (slotEl) slotEl.style.minHeight = "";
  const targetY = !userScrolledDuringLoad && preservedScrollY !== null ? preservedScrollY : window.scrollY;
  if (preservedScrollY !== null && window.scrollY !== targetY) {
    restoringScroll = true;
    try {
      window.scrollTo(0, targetY);
    } finally {
      restoringScroll = false;
    }
  }
  preservedScrollY = null;
  preservedSlotMinHeight = 0;
  userScrolledDuringLoad = false;
}

function stopAssistantCloseTimer(): void {
  if (assistantCloseTimer !== null) {
    window.clearTimeout(assistantCloseTimer);
    assistantCloseTimer = null;
  }
}

function fmtClockShort(): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
  } catch {
    return "";
  }
}

function setFeedback(tone: "info" | "ok" | "warn" | "error", text: string): void {
  state.feedback = { tone, text };
}

function syncPrintOrientationStyle(orientation: PrintOrientation): void {
  document.body.dataset.printOrientation = orientation;
  let styleEl = document.getElementById("vf-print-page-style") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "vf-print-page-style";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent =
    orientation === "landscape"
      ? "@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }"
      : "@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }";
}

function clearPrintFitStyles(): void {
  document.body.classList.remove("is-measuring-print");
  const printHost = document.getElementById("print-report");
  if (!printHost) return;
  printHost.querySelectorAll<HTMLElement>(".print-chapter").forEach((ch) => {
    ch.style.height = "";
    ch.style.maxHeight = "";
    ch.style.overflow = "";
    delete ch.dataset.printScale;
  });
  printHost.querySelectorAll<HTMLElement>(".print-chapter-fit").forEach((fit) => {
    fit.style.transform = "";
    fit.style.transformOrigin = "";
    fit.style.width = "";
  });
}

function fitPrintChaptersToOnePage(orientation: PrintOrientation): void {
  const printHost = document.getElementById("print-report");
  if (!printHost) return;
  clearPrintFitStyles();

  const probe = document.createElement("div");
  probe.style.position = "fixed";
  probe.style.left = "-9999px";
  probe.style.top = "0";
  probe.style.width = "100mm";
  probe.style.height = "1px";
  probe.style.visibility = "hidden";
  document.body.appendChild(probe);
  const pxPerMm = probe.getBoundingClientRect().width / 100 || 96 / 25.4;
  probe.remove();

  const safeMm = orientation === "landscape" ? 193 : 280;
  const maxPx = safeMm * pxPerMm;

  document.body.dataset.printOrientation = orientation;
  document.body.classList.add("is-measuring-print");

  try {
    printHost.querySelectorAll<HTMLElement>(".print-chapter").forEach((ch) => {
      const fit = ch.querySelector<HTMLElement>(".print-chapter-fit");
      if (!fit) return;
      const actualH = Math.max(fit.scrollHeight, fit.getBoundingClientRect().height);
      if (actualH > maxPx && actualH > 0) {
        const scale = Math.max(0.48, Math.min(1, (maxPx - 2) / actualH));
        fit.style.transform = `scale(${scale.toFixed(4)})`;
        fit.style.transformOrigin = "top left";
        fit.style.width = `${(100 / scale).toFixed(3)}%`;
        ch.style.height = `${safeMm}mm`;
        ch.style.overflow = "hidden";
        ch.dataset.printScale = scale.toFixed(4);
      } else {
        ch.style.maxHeight = `${safeMm}mm`;
        ch.style.overflow = "hidden";
        ch.dataset.printScale = "1.0000";
      }
    });
  } finally {
    document.body.classList.remove("is-measuring-print");
  }
}

function handleChangeKpiSlots(scopeKey: string, nextKeys: string[] | null): void {
  if (!nextKeys) {
    delete state.kpiSlots[scopeKey];
  } else {
    state.kpiSlots[scopeKey] = nextKeys;
  }
  saveKpiSlots(state.kpiSlots);
}

function resetSessionState(): void {
  stopAssistantCloseTimer();
  setAuthToken(null);
  clearWorkspaceCache();
  const prevDemo = state.demoStatus;
  const prevOnb = state.onboardingStatus;
  Object.assign(state, createInitialState());
  state.demoStatus = prevDemo;
  state.onboardingStatus = prevOnb;
  lastRenderedTab = null;
  const printHost = document.getElementById("print-report");
  if (printHost) printHost.innerHTML = "";
}

function handleAuthFailure(err: unknown): boolean {
  if (err instanceof ApiError && err.status === 401) {
    resetSessionState();
    setFeedback("error", err.detail);
    render();
    return true;
  }
  return false;
}

function syncCycleAndPeriodForCurrentScope(): void {
  const scope = activeScope(state);
  if (!scope) return;
  const allowed = allowedCyclesForScope(scope);
  if (!allowed.includes(state.cycle)) {
    state.cycle = allowed[0];
  }
  if (scope.periods.length > 0) {
    state.period = snapPeriodForCycle(state.period, state.cycle, scope.periods);
  }
}

async function loadMonitoring(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  const seq = ++monReqSeq;
  state.monLoading = true;
  state.monError = null;
  render();

  try {
    const [overview, payables, invoiceDrafts, arAging, bankRecon] = await Promise.all([
      api.getMonitoringOverview(state.companyId, state.entityId, {
        start_date: state.monStartDate,
        end_date: state.monEndDate,
      }),
      api.getMonitoringPayables(state.companyId, state.entityId, {
        status: state.monStatusFilter,
        search: state.monSearch || undefined,
      }),
      api
        .getMonitoringInvoiceDrafts(state.companyId, state.entityId, "all")
        .catch(() => null),
      api.getMonitoringAr(state.companyId, state.entityId).catch(() => null),
      api.getBankRecon(state.companyId, state.entityId).catch(() => null),
    ]);
    if (seq !== monReqSeq) return;
    state.monOverview = overview;
    state.monPayables = payables;
    state.monInvoiceDrafts = invoiceDrafts;
    state.monArAging = arAging;
    state.monBankRecon = bankRecon;
    const seriesLen =
      state.monChartMode === "monthly"
        ? (overview.monthly_series?.length ?? 0)
        : state.monChartMode === "daily"
          ? overview.daily_series.length
          : overview.weekly_series.length;
    state.monChartIdx = Math.max(0, seriesLen - 1);
    if (
      payables.invoices.length > 0 &&
      !payables.invoices.some((i) => i.invoice_id === state.monSelectedInvoiceId)
    ) {
      state.monSelectedInvoiceId = payables.invoices[0].invoice_id;
    }
  } catch (err) {
    if (seq !== monReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.monError = err instanceof Error ? err.message : "Gagal memuat data pemantauan kas.";
  } finally {
    if (seq === monReqSeq) {
      state.monLoading = false;
      render();
    }
  }
}

interface WorkspaceCacheEntry {
  workspace: WorkspaceResponse;
  closeChecklist: CloseChecklistResponse | null;
}

const WORKSPACE_CACHE_MAX = 24;
const TRENDS_CACHE_MAX = 48;
const workspaceCache = new Map<string, WorkspaceCacheEntry>();
const trendsCache = new Map<string, TrendsEarningsSupplementResponse>();

function trendsCacheKey(): string {
  return `${state.companyId}|${state.entityId}|${state.cycle}|${state.period}|${state.trendsRange}|${state.trendsMetric}|${state.trendsBridgeMode}`;
}

function currentWorkspaceCacheKey(): string {
  return `${state.companyId}::${state.entityId}::${state.cycle}::${state.period}`;
}

function clearWorkspaceCache(): void {
  workspaceCache.clear();
  trendsCache.clear();
}

function storeWorkspaceCacheEntry(key: string, entry: WorkspaceCacheEntry): void {
  if (workspaceCache.has(key)) workspaceCache.delete(key);
  workspaceCache.set(key, entry);
  while (workspaceCache.size > WORKSPACE_CACHE_MAX) {
    const oldest = workspaceCache.keys().next().value;
    if (oldest === undefined) break;
    workspaceCache.delete(oldest);
  }
}

function storeTrendsCacheEntry(key: string, entry: TrendsEarningsSupplementResponse): void {
  if (trendsCache.has(key)) trendsCache.delete(key);
  trendsCache.set(key, entry);
  while (trendsCache.size > TRENDS_CACHE_MAX) {
    const oldest = trendsCache.keys().next().value;
    if (oldest === undefined) break;
    trendsCache.delete(oldest);
  }
}

function applyWorkspaceToState(
  work: WorkspaceResponse,
  closeChk: CloseChecklistResponse | null,
): void {
  state.closeChecklist = closeChk;
  state.workspace = work;
  workspaceScopeKey = currentWorkspaceCacheKey();
  state.draft = cloneDraft(work.draft);
  state.draftDirty = false;
  state.conflict409 = null;
  state.simResult = null;
  state.simError = null;
  state.lastRun = null;
  state.repSelectedPubId = null;
  state.repPublication = null;
  state.repPubError = null;
  const trendLen = work.report.comparison?.trend_series?.labels.length ?? 0;
  state.repTrendIdx = Math.max(0, trendLen - 1);

  const hasGroup = work.report.sections.some((s) => s.key === "Ringkasan_Grup");
  if (state.analystSubTab === "Ringkasan_Grup" && !hasGroup) {
    state.analystSubTab = "Laba_Rugi";
  }
  const firstSec = work.report.sections.find((s) => s.key === state.analystSubTab) ?? work.report.sections[0];
  state.selectedRowKey = firstSec?.rows[0]?.key ?? null;
}

async function ensureAnalystExtrasLoaded(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId || state.activeTab !== "analyst") return;
  const key = currentWorkspaceCacheKey();
  const entry = workspaceCache.get(key);
  if (!state.closeChecklist) {
    if (entry?.closeChecklist) {
      state.closeChecklist = entry.closeChecklist;
      render();
    } else {
      const seq = workReqSeq;
      api
        .getCloseChecklist(state.companyId, state.entityId, state.cycle, state.period)
        .then((chk) => {
          if (seq !== workReqSeq || currentWorkspaceCacheKey() !== key) return;
          state.closeChecklist = chk;
          const cached = workspaceCache.get(key);
          if (cached) cached.closeChecklist = chk;
          if (state.activeTab === "analyst") render();
        })
        .catch(() => undefined);
    }
  }
  void loadEntityContextNotes();
}

function ensureWorkspaceForCurrentScope(): Promise<void> {
  if (state.workspace && workspaceScopeKey === currentWorkspaceCacheKey()) {
    return Promise.resolve();
  }
  return loadWorkspace(true, false);
}

async function loadWorkspace(forceDiscard = false, bypassCache = false): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  if (state.draftDirty && !forceDiscard) {
    setFeedback("warn", "Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");
  }
  const key = currentWorkspaceCacheKey();
  const seq = ++workReqSeq;
  if (!bypassCache) {
    const cached = workspaceCache.get(key);
    if (cached) {
      state.workLoading = false;
      state.workError = null;
      applyWorkspaceToState(cached.workspace, cached.closeChecklist);
      storeWorkspaceCacheEntry(key, cached);
      render();
      if (state.activeTab === "analyst") {
        void ensureAnalystExtrasLoaded();
      }
      return;
    }
  }

  state.workLoading = true;
  state.workError = null;
  render();

  const needAnalystExtras = state.activeTab === "analyst";
  try {
    const [work, closeChk] = await Promise.all([
      api.getWorkspace(state.companyId, state.entityId, state.cycle, state.period),
      needAnalystExtras
        ? api
            .getCloseChecklist(state.companyId, state.entityId, state.cycle, state.period)
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    if (seq !== workReqSeq) return;
    storeWorkspaceCacheEntry(key, {
      workspace: work,
      closeChecklist: closeChk,
    });
    applyWorkspaceToState(work, closeChk);
  } catch (err) {
    if (seq !== workReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.workError = err instanceof Error ? err.message : "Gagal memuat kertas kerja analis.";
  } finally {
    if (seq === workReqSeq) {
      state.workLoading = false;
      render();
    }
  }
}

async function loadPublication(pubId: string | null): Promise<void> {
  const seq = ++pubReqSeq;
  state.repSelectedPubId = pubId;
  state.repPubError = null;
  if (!pubId) {
    state.repPublication = null;
    state.repPubLoading = false;
    render();
    return;
  }
  state.repPubLoading = true;
  render();
  try {
    const detail = await api.getPublication(
      state.companyId,
      state.entityId,
      state.cycle,
      state.period,
      pubId,
    );
    if (seq !== pubReqSeq) return;
    state.repPublication = detail;
    const trendLen = detail.report.comparison?.trend_series?.labels.length ?? 0;
    state.repTrendIdx = Math.max(0, trendLen - 1);
  } catch (err) {
    if (seq !== pubReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.repPubError = err instanceof Error ? err.message : "Gagal memuat edisi terbitan.";
  } finally {
    if (seq === pubReqSeq) {
      state.repPubLoading = false;
      render();
    }
  }
}

function assignDriverValue(target: PlanningDrivers, key: string, value: string): void {
  const rec = target as Record<string, string | null | undefined>;
  rec[key] = value;
}

function mergeUpdatedScenario(
  updatedScenario: PlanningScenarioDetail,
  comparison: typeof state.planData extends infer T
    ? T extends { scenario_comparison: infer C }
      ? C
      : never
    : never,
): void {
  if (!state.planData) return;
  const idx = state.planData.scenarios.findIndex((s) => s.scenario_key === updatedScenario.scenario_key);
  if (idx >= 0) {
    state.planData.scenarios[idx] = updatedScenario;
  } else {
    state.planData.scenarios.push(updatedScenario);
  }
  if (Array.isArray(comparison) && comparison.length > 0) {
    state.planData.scenario_comparison = comparison;
  }
}

function cloneMethodConfig(cfg: PlanningMethodConfig | undefined): PlanningMethodConfig | null {
  if (!cfg) return null;
  return {
    budget_method: cfg.budget_method,
    forecast_method: cfg.forecast_method,
    zbb_packages: (cfg.zbb_packages ?? []).map((p) => ({ ...p })),
    flexible: { ...(cfg.flexible ?? { fixed_opex_monthly_idr: "0.00", variable_opex_pct: "0.00" }) },
    incremental: { ...(cfg.incremental ?? { revenue_uplift_pct: "5.00", opex_inflation_pct: "2.00" }) },
    zbb_total_monthly_idr: cfg.zbb_total_monthly_idr,
    zbb_vs_hist_pct: cfg.zbb_vs_hist_pct,
  };
}

function defaultMethodForMode(mode: PlanMode, raw?: PlanningMethod): PlanningMethod {
  const budgetKeys = new Set<PlanningMethod>(["driver_based", "incremental", "zero_based", "flexible"]);
  const forecastKeys = new Set<PlanningMethod>(["driver_based", "holt_winters", "hybrid", "linear_trend", "moving_average_3m"]);
  if (mode === "budget") {
    return raw && budgetKeys.has(raw) ? raw : "driver_based";
  }
  return raw && forecastKeys.has(raw) ? raw : "driver_based";
}

function syncPlanningDraftFromScenario(): void {
  const scen =
    state.planData?.scenarios.find((s) => s.scenario_key === state.planScenarioKey) ??
    state.planData?.scenarios[0];
  if (!scen) {
    state.planDraftDrivers = {};
    state.planDraftMethod = defaultMethodForMode(state.planMode);
    state.planDraftMethodConfig = null;
    state.planDraftOverrides = {};
    state.planDirty = false;
    return;
  }
  const scored = resolveFourScoredDrivers(scen, {}, state.planData?.scored_drivers);
  const nextDrivers: PlanningDrivers = { ...scen.drivers };
  for (const item of scored) {
    assignDriverValue(nextDrivers, item.key, item.value);
  }
  state.planDraftDrivers = nextDrivers;
  const clonedCfg = cloneMethodConfig(scen.method_config);
  state.planDraftMethodConfig = clonedCfg;
  const resolvedMethod =
    scen.active_method ??
    (state.planMode === "budget" ? clonedCfg?.budget_method : clonedCfg?.forecast_method) ??
    scen.method;
  state.planDraftMethod = defaultMethodForMode(state.planMode, resolvedMethod);
  const overridesCopy: Record<string, PlanningMonthOverride> = {};
  for (const [pid, ov] of Object.entries(scen.overrides ?? {})) {
    overridesCopy[pid] = { ...ov };
  }
  state.planDraftOverrides = overridesCopy;
  state.planDirty = false;
}

function buildSaveScenarioPayload(scenario: PlanningScenarioDetail): SavePlanningScenarioRequest {
  const usesScoredSchema =
    Boolean(scenario.scored_drivers && scenario.scored_drivers.length > 0) ||
    "revenue_growth_pct" in scenario.drivers;

  const revGrowth = parseNumeric(state.planDraftDrivers.revenue_growth_pct) ?? 0;
  const cogsPct = parseNumeric(state.planDraftDrivers.cogs_ratio_pct) ?? 40;
  const opexChange = parseNumeric(state.planDraftDrivers.opex_change_pct) ?? 2;
  const wcDays = Math.round(parseNumeric(state.planDraftDrivers.working_capital_days) ?? -6);

  const driversPayload: PlanningDrivers = {};
  const payloadRec = driversPayload as Record<string, string | null | undefined>;
  const sourceRec = scenario.drivers as Record<string, string | null | undefined>;

  for (const [k, v] of Object.entries(sourceRec)) {
    if (v !== undefined) payloadRec[k] = v;
  }

  if (usesScoredSchema) {
    driversPayload.revenue_growth_pct = revGrowth.toFixed(2);
    driversPayload.cogs_ratio_pct = cogsPct.toFixed(2);
    driversPayload.opex_change_pct = opexChange.toFixed(2);
    driversPayload.working_capital_days = String(wcDays);
    if ("volume_growth_pct" in sourceRec) {
      driversPayload.volume_growth_pct = revGrowth.toFixed(2);
    }
    if ("variable_cost_ratio" in sourceRec) {
      driversPayload.variable_cost_ratio = Math.max(0.05, Math.min(0.95, cogsPct / 100)).toFixed(4);
    }
    if ("fixed_cost_growth_pct" in sourceRec) {
      driversPayload.fixed_cost_growth_pct = opexChange.toFixed(2);
    }
  } else {
    if ("volume_growth_pct" in payloadRec) {
      driversPayload.volume_growth_pct = revGrowth.toFixed(2);
    }
    if ("variable_cost_ratio" in payloadRec) {
      driversPayload.variable_cost_ratio = Math.max(0.05, Math.min(0.95, cogsPct / 100)).toFixed(4);
    }
    if ("fixed_cost_growth_pct" in payloadRec) {
      driversPayload.fixed_cost_growth_pct = opexChange.toFixed(2);
    }
    if ("ar_days" in payloadRec && "ap_days" in payloadRec) {
      const apBase = Math.max(0, Math.round(parseNumeric(driversPayload.ap_days) ?? 24));
      const nextAr = Math.max(0, Math.min(180, apBase + wcDays));
      driversPayload.ar_days = String(nextAr);
    }
  }

  const body: SavePlanningScenarioRequest = {
    fiscal_year: state.planFiscalYear,
    cutoff_period: state.planMode === "forecast" ? state.planCutoffPeriod : `${state.planFiscalYear}-01`,
    method: state.planDraftMethod,
    drivers: driversPayload,
    overrides: state.planDraftOverrides,
  };
  if (state.planDraftMethodConfig) {
    const cleanCfg: Partial<PlanningMethodConfig> = {
      budget_method: state.planDraftMethodConfig.budget_method,
      forecast_method: state.planDraftMethodConfig.forecast_method,
      zbb_packages: state.planDraftMethodConfig.zbb_packages.map((p) => ({
        key: p.key,
        label: p.label,
        coa_code: p.coa_code,
        monthly_idr: p.monthly_idr,
        justification: p.justification,
      })),
      flexible: { ...state.planDraftMethodConfig.flexible },
      incremental: { ...state.planDraftMethodConfig.incremental },
    };
    body.method_config = cleanCfg;
  }
  if (usesScoredSchema) {
    body.plan_mode = state.planMode;
    body.cadence = state.planCadence;
  }
  return body;
}

async function loadPlanning(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  const seq = ++planReqSeq;
  state.planLoading = true;
  state.planError = null;
  render();

  try {
    const res = await api.getPlanning(state.companyId, state.entityId, {
      fiscal_year: state.planFiscalYear,
      cutoff_period: state.planMode === "forecast" ? state.planCutoffPeriod : undefined,
      plan_mode: state.planMode,
      cadence: state.planCadence,
    });
    if (seq !== planReqSeq) return;
    state.planData = res;
    if (res.fiscal_year) state.planFiscalYear = res.fiscal_year;
    if (state.planMode === "forecast" && res.cutoff_period) {
      state.planCutoffPeriod = res.cutoff_period;
    }
    if (!res.scenarios.some((s) => s.scenario_key === state.planScenarioKey) && res.scenarios[0]) {
      const firstKey = res.scenarios[0].scenario_key;
      if (firstKey === "base" || firstKey === "upside" || firstKey === "downside") {
        state.planScenarioKey = firstKey;
      }
    }
    syncPlanningDraftFromScenario();
  } catch (err) {
    if (seq !== planReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.planError = err instanceof Error ? err.message : "Gagal memuat ruang kerja Anggaran dan Prakiraan.";
  } finally {
    if (seq === planReqSeq) {
      state.planLoading = false;
      render();
    }
  }
}

async function loadSources(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  const seq = ++srcReqSeq;
  state.planSourceLoading = true;
  render();

  try {
    const res = await api.getSources(state.companyId, state.entityId);
    if (seq !== srcReqSeq) return;
    state.planSourceData = res;
  } catch (err) {
    if (seq !== srcReqSeq) return;
    if (handleAuthFailure(err)) return;
    setFeedback("warn", err instanceof Error ? err.message : "Gagal memuat status sumber data aktual.");
  } finally {
    if (seq === srcReqSeq) {
      state.planSourceLoading = false;
      render();
    }
  }
}

async function loadStartupStatuses(): Promise<void> {
  const [demoRes, onbRes] = await Promise.all([
    api.getDemoStatus().catch(() => ({ demo_enabled: false, roles: [] })),
    api.getOnboardingStatus().catch(() => null),
  ]);
  state.demoStatus = demoRes;
  if (onbRes) state.onboardingStatus = onbRes;
  if (!state.session) render();
}

async function loadNotifications(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  const seq = ++notifReqSeq;
  state.notifLoading = true;
  if (state.notifDrawerOpen) render();
  try {
    const res = await api.getNotifications(state.companyId, state.entityId, {
      status: state.notifStatusFilter,
      category: state.notifCategoryFilter,
    });
    if (seq !== notifReqSeq) return;
    state.notifUnreadCount = res.unread_count;
    state.notifItems = res.items;
  } catch (err) {
    if (seq !== notifReqSeq) return;
    if (handleAuthFailure(err)) return;
  } finally {
    if (seq === notifReqSeq) {
      state.notifLoading = false;
      render();
    }
  }
}

async function loadPendingApprovals(): Promise<void> {
  if (!state.session) return;
  const seq = ++approvalsReqSeq;
  state.approvalsLoading = true;
  if (state.notifDrawerOpen && state.pendingApprovals.length === 0) render();
  try {
    const res = await api.listPendingApprovals({ entity_id: "", status: "pending", limit: 50 });
    if (seq !== approvalsReqSeq) return;
    state.pendingApprovals = Array.isArray(res.items) ? res.items : [];
  } catch (err) {
    if (seq !== approvalsReqSeq) return;
    if (handleAuthFailure(err)) return;
  } finally {
    if (seq === approvalsReqSeq) {
      state.approvalsLoading = false;
      render();
    }
  }
}

async function handleDecideApproval(
  ticketCode: string,
  decision: ApprovalDecision,
  note: string,
): Promise<void> {
  if (!state.session || state.session.is_demo || state.approvalBusyCode) return;
  state.approvalBusyCode = ticketCode;
  render();
  try {
    const payload = note ? { decision, note } : { decision };
    const res = await api.decideApprovalTicket(ticketCode, payload);
    setFeedback(
      decision === "approve" ? "ok" : "info",
      res.message || `Tiket ${ticketCode} berhasil ${decision === "approve" ? "disetujui" : "ditolak"}.`,
    );
    clearWorkspaceCache();
    await loadPendingApprovals();
    if (state.workspace) {
      await loadWorkspace(true, true);
    }
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : `Gagal memproses keputusan untuk tiket ${ticketCode}.`);
  } finally {
    state.approvalBusyCode = null;
    render();
  }
}

async function loadAlertRules(targetEntityId?: string): Promise<void> {
  const ent = targetEntityId || state.adminAlertEntityId || state.entityId || state.companyId;
  if (!state.session || !state.companyId || !ent) return;
  state.adminAlertEntityId = ent;
  state.alertRulesLoading = true;
  render();
  try {
    const res = await api.getAlertRules(state.companyId, ent);
    state.alertRulesCanEdit = res.can_edit;
    state.alertRulesIsCustomized = Boolean(res.is_customized);
    state.alertRules = res.rules;
    state.waBinding = res.wa_binding;
  } catch (err) {
    if (handleAuthFailure(err)) return;
  } finally {
    state.alertRulesLoading = false;
    render();
  }
}

async function loadEntityContextNotes(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId || state.activeTab !== "analyst") return;
  const seq = ++entityNotesReqSeq;
  const reqCompany = state.companyId;
  const reqEntity = state.entityId;
  const reqPeriod = /^\d{4}-\d{2}$/.test(state.period) ? state.period : undefined;
  state.entityNotesLoading = true;
  state.entityNotesError = null;
  if (!(state.activeTab === "analyst" && syncEntityNotesSlotDom(state, analystHandlers))) {
    render();
  }
  try {
    const res = await api.listEntityContextNotes(reqCompany, reqEntity, {
      period_id: reqPeriod,
      include_inactive: false,
    });
    if (seq !== entityNotesReqSeq || state.companyId !== reqCompany || state.entityId !== reqEntity) return;
    state.entityContextNotes = res.notes;
  } catch (err) {
    if (seq !== entityNotesReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.entityNotesError = err instanceof Error ? err.message : "Gagal memuat catatan konteks unit.";
  } finally {
    if (seq === entityNotesReqSeq) {
      state.entityNotesLoading = false;
      if (!(state.activeTab === "analyst" && syncEntityNotesSlotDom(state, analystHandlers))) {
        render();
      }
    }
  }
}

async function loadAdminContextEntries(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminContextLoading = true;
  state.adminContextError = null;
  render();
  try {
    const res = await api.listAdminContext({ include_inactive: true });
    state.adminContextEntries = res.entries;
  } catch (err) {
    if (handleAuthFailure(err)) return;
    state.adminContextError = err instanceof Error ? err.message : "Gagal memuat entri konteks perusahaan.";
  } finally {
    state.adminContextLoading = false;
    render();
  }
}

async function loadAdminLlmTraces(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminTracesLoading = true;
  state.adminTracesError = null;
  render();
  try {
    state.adminLlmTraces = await api.listAdminLlmTraces(50);
    state.adminExpandedTraceId = null;
  } catch (err) {
    if (handleAuthFailure(err)) return;
    state.adminTracesError = err instanceof Error ? err.message : "Gagal memuat kuota dan jejak LLM.";
  } finally {
    state.adminTracesLoading = false;
    render();
  }
}

async function loadAdminKnowledge(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminKnowledgeLoading = true;
  state.adminSemanticLoading = true;
  state.adminKnowledgeError = null;
  state.adminSemanticError = null;
  render();
  try {
    const [docsRes, semRes] = await Promise.all([
      api.listKnowledgeDocs().catch((err: unknown) => {
        if (handleAuthFailure(err)) return null;
        state.adminKnowledgeError = err instanceof Error ? err.message : "Gagal memuat dokumen pengetahuan perusahaan.";
        return null;
      }),
      api.listSemanticMetrics().catch((err: unknown) => {
        if (handleAuthFailure(err)) return null;
        state.adminSemanticError = err instanceof Error ? err.message : "Gagal memuat kamus metrik resmi.";
        return null;
      }),
    ]);
    if (docsRes) state.adminKnowledgeDocs = Array.isArray(docsRes.items) ? docsRes.items : [];
    if (semRes) {
      state.adminSemanticVersion = semRes.version ?? "";
      state.adminSemanticMetrics = Array.isArray(semRes.metrics) ? semRes.metrics : [];
    }
  } finally {
    state.adminKnowledgeLoading = false;
    state.adminSemanticLoading = false;
    render();
  }
}

async function loadAdminLlmProfiles(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminLlmProfilesLoading = true;
  render();
  try {
    const [profRes, cfgRes] = await Promise.all([
      api.getAdminLlmProfiles(),
      api.getAdminLlmConfig().catch(() => null),
    ]);
    state.adminLlmProfiles = profRes.profiles;
    state.adminLlmChain = profRes.chain;
    if (cfgRes) state.adminLlmConfig = cfgRes;
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal memuat profil penyedia LLM.");
  } finally {
    state.adminLlmProfilesLoading = false;
    render();
  }
}

async function loadAdminScheduler(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminSchedulerLoading = true;
  render();
  try {
    state.adminScheduler = await api.getAdminScheduler();
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal memuat status penjadwal WIB.");
  } finally {
    state.adminSchedulerLoading = false;
    render();
  }
}

async function loadAdminBotStatus(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminBotStatusLoading = true;
  render();
  try {
    state.adminBotStatus = await api.getAdminBotStatus();
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal memeriksa status gateway WhatsApp.");
  } finally {
    state.adminBotStatusLoading = false;
    render();
  }
}

async function loadAdmin(): Promise<void> {
  if (!state.session?.is_admin) return;
  state.adminLoading = true;
  render();
  try {
    const [uRes, eRes, llmProfRes, llmRes, schedRes, botRes] = await Promise.all([
      api.getAdminUsers(),
      api.getAdminEntities(),
      api.getAdminLlmProfiles().catch(() => null),
      api.getAdminLlmConfig().catch(() => null),
      api.getAdminScheduler().catch(() => null),
      api.getAdminBotStatus().catch(() => null),
    ]);
    state.adminUsers = uRes.users;
    state.adminEntities = eRes.entities;
    if (llmProfRes) {
      state.adminLlmProfiles = llmProfRes.profiles;
      state.adminLlmChain = llmProfRes.chain;
    }
    if (llmRes) state.adminLlmConfig = llmRes;
    if (schedRes) state.adminScheduler = schedRes;
    if (botRes) state.adminBotStatus = botRes;
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal memuat data Admin.");
  } finally {
    state.adminLoading = false;
    render();
  }
}

async function loadTrends(bypassCache = false): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  const cacheKey = trendsCacheKey();
  if (!bypassCache) {
    const cached = trendsCache.get(cacheKey);
    if (cached) {
      storeTrendsCacheEntry(cacheKey, cached);
      ++trendsReqSeq;
      state.trendsData = cached;
      state.trendsLoading = false;
      state.trendsError = null;
      const len = cached.period_labels.length;
      if (len > 0 && (state.trendsFocusedIdx === null || state.trendsFocusedIdx >= len)) {
        state.trendsFocusedIdx = len - 1;
      }
      if (!syncTrendsViewDom(state, trendsHandlers)) {
        render();
      } else {
        finishPreservedScroll();
      }
      return;
    }
  }
  const seq = ++trendsReqSeq;
  state.trendsLoading = true;
  state.trendsError = null;
  if (!syncTrendsViewDom(state, trendsHandlers)) {
    render();
  }
  try {
    const res = await api.getTrendsEarningsSupplement({
      company_id: state.companyId,
      entity_id: state.entityId,
      cycle: state.cycle,
      period_id: state.period || undefined,
      range_months: state.trendsRange,
      metric: state.trendsMetric,
      bridge_mode: state.trendsBridgeMode,
    });
    if (seq !== trendsReqSeq) return;
    storeTrendsCacheEntry(cacheKey, res);
    state.trendsData = res;
    const len = res.period_labels.length;
    if (len > 0 && (state.trendsFocusedIdx === null || state.trendsFocusedIdx >= len)) {
      state.trendsFocusedIdx = len - 1;
    }
  } catch (err) {
    if (seq !== trendsReqSeq) return;
    if (handleAuthFailure(err)) return;
    state.trendsError = err instanceof Error ? err.message : "Gagal memuat data tren perubahan kinerja.";
  } finally {
    if (seq === trendsReqSeq) {
      state.trendsLoading = false;
      if (!syncTrendsViewDom(state, trendsHandlers)) {
        render();
      } else {
        finishPreservedScroll();
      }
    }
  }
}

async function openTrendsDrilldown(meta: TrendsDrawerMeta): Promise<void> {
  const seq = ++trendsDrillReqSeq;
  state.trendsDrawerMeta = meta;
  state.trendsDrawerOpen = true;
  state.trendsDrilldownLoading = true;
  state.trendsDrilldownData = null;
  if (!syncTrendsDrawerDom(state, trendsHandlers)) {
    render();
  }
  document.getElementById("workspace-slot")?.classList.remove("ws-enter");
  document.getElementById("btn-close-trends-drawer")?.focus({ preventScroll: true });
  try {
    const res = await api.getAccountDrilldown(
      state.companyId,
      meta.entityId || state.entityId,
      state.cycle,
      meta.periodId || state.period,
      meta.accountKey,
    );
    if (seq !== trendsDrillReqSeq) return;
    state.trendsDrilldownData = res;
  } catch (err) {
    if (seq !== trendsDrillReqSeq) return;
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal memuat rincian jurnal sumber.");
  } finally {
    if (seq === trendsDrillReqSeq) {
      state.trendsDrilldownLoading = false;
      if (!syncTrendsDrawerDom(state, trendsHandlers)) {
        render();
      }
    }
  }
}

async function exportTrendsXlsx(): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId || state.trendsExporting) return;
  state.trendsExporting = true;
  render();
  try {
    const fname = `veriFAT_Tren_${state.entityId}_${state.period}_${state.trendsMetric}.xlsx`;
    await api.downloadTrendsSupplementXlsx(
      {
        company_id: state.companyId,
        entity_id: state.entityId,
        cycle: state.cycle,
        period_id: state.period || undefined,
        range_months: state.trendsRange,
        metric: state.trendsMetric,
        bridge_mode: state.trendsBridgeMode,
      },
      fname,
    );
    setFeedback("ok", `Berkas Excel (${fname}) berhasil diunduh.`);
  } catch (err) {
    if (handleAuthFailure(err)) return;
    setFeedback("error", err instanceof Error ? err.message : "Gagal mengekspor suplemen tren perubahan.");
  } finally {
    state.trendsExporting = false;
    render();
  }
}

async function loadActiveTabData(): Promise<void> {
  if (state.activeTab === "monitoring") {
    await loadMonitoring();
  } else if (state.activeTab === "planning") {
    if (state.planSubView === "whatif") {
      await ensureWorkspaceForCurrentScope();
    } else {
      await Promise.all([loadPlanning(), loadSources()]);
    }
  } else if (state.activeTab === "trends") {
    await loadTrends();
  } else if (state.activeTab === "admin") {
    await loadAdmin();
  } else {
    await loadWorkspace(true);
  }
}

function markDraftDirtyInline(): void {
  if (!state.draftDirty) {
    state.draftDirty = true;
    const badges = rootEl.querySelectorAll(".badge");
    badges.forEach((b) => {
      if (b.textContent === "Tersimpan") {
        b.textContent = "Belum tersimpan";
        b.classList.add("is-warn");
      }
    });
  }
}

function restoreMonitoringDrawerFocus(): void {
  const invId = state.monSelectedInvoiceId;
  if (invId) {
    const btn = rootEl.querySelector<HTMLButtonElement>(`[data-inv-id="${CSS.escape(invId)}"]`);
    if (btn) {
      btn.focus({ preventScroll: true });
      return;
    }
  }
  document.getElementById("konten-utama")?.focus({ preventScroll: true });
}

function restoreAnalystDrawerFocus(): void {
  const rk = state.selectedRowKey;
  if (rk) {
    const btn = rootEl.querySelector<HTMLButtonElement>(`[data-select-row="${CSS.escape(rk)}"]`);
    if (btn) {
      btn.focus({ preventScroll: true });
      return;
    }
  }
  document.getElementById("btn-open-analyst-drawer")?.focus({ preventScroll: true });
}

function normalizeFourCandidates(raw: FindingCandidate[] | undefined): FindingCandidate[] {
  const out: FindingCandidate[] = [];
  for (let i = 0; i < 4; i++) {
    const item = raw?.[i];
    out.push({
      selected: Boolean(item?.selected),
      priority: item?.priority ?? "Pantau",
      topic: item?.topic ?? "",
      finding: item?.finding ?? "",
      recommendation: item?.recommendation ?? "",
      pic_target: item?.pic_target ?? "",
      evidence: item?.evidence ?? "",
    });
  }
  return out;
}

function syncAssistantContextFromScope(): void {
  const scope = activeScope(state);
  if (!scope) {
    state.assistantCycle = state.cycle;
    state.assistantPeriod = state.period;
    return;
  }
  const allowed = allowedCyclesForScope(scope);
  state.assistantCycle = allowed.includes(state.cycle) ? state.cycle : allowed[0];
  state.assistantPeriod =
    scope.periods.length > 0
      ? snapPeriodForCycle(state.period, state.assistantCycle, scope.periods)
      : state.period;
}

const shellHandlers: ShellHandlers = {
  async onLogin(username, password) {
    state.feedback = null;
    try {
      const res = await api.login({ username, password });
      state.session = res.session;
      const firstScope = res.session.scopes[0];
      if (!firstScope) {
        setFeedback("warn", "Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator.");
        render();
        return;
      }
      state.companyId = firstScope.company_id;
      state.entityId = firstScope.entity_id;
      syncCycleAndPeriodForCurrentScope();
      syncAssistantContextFromScope();
      state.activeTab = "monitoring";
      lastRenderedTab = null;
      setFeedback("ok", `Selamat datang, ${res.session.full_name}.`);
      render();
      void loadNotifications();
      void loadPendingApprovals();
      await loadActiveTabData();
    } catch (err) {
      setFeedback("error", err instanceof Error ? err.message : "Gagal masuk ke sistem.");
      render();
    }
  },

  async onDemoLogin(role: "cfo" | "analyst") {
    state.feedback = null;
    try {
      const res = await api.demoLogin(role);
      state.session = res.session;
      const firstScope = res.session.scopes[0];
      if (!firstScope) {
        setFeedback("warn", "Akun demo belum memiliki cakupan entitas.");
        render();
        return;
      }
      state.companyId = firstScope.company_id;
      state.entityId = firstScope.entity_id;
      syncCycleAndPeriodForCurrentScope();
      syncAssistantContextFromScope();
      state.activeTab = "monitoring";
      lastRenderedTab = null;
      setFeedback("info", `Masuk dalam Mode Demo (Baca Saja): ${res.session.full_name}.`);
      render();
      void loadNotifications();
      void loadPendingApprovals();
      await loadActiveTabData();
    } catch (err) {
      setFeedback("error", err instanceof Error ? err.message : "Gagal masuk ke mode demo.");
      render();
    }
  },

  async onBootstrapOnboarding(payload) {
    state.feedback = null;
    state.onboardingSubmitting = true;
    render();
    try {
      const res = await api.bootstrapOnboarding(payload);
      state.session = res.session;
      state.onboardingStatus = {
        initialized: true,
        demo_enabled: Boolean(state.demoStatus?.demo_enabled),
        has_admin_user: true,
        company_id: res.session.company_id,
        company_name: payload.company_name,
      };
      const firstScope = res.session.scopes[0];
      if (firstScope) {
        state.companyId = firstScope.company_id;
        state.entityId = firstScope.entity_id;
        syncCycleAndPeriodForCurrentScope();
        syncAssistantContextFromScope();
      }
      state.activeTab = "monitoring";
      lastRenderedTab = null;
      setFeedback("ok", `Perusahaan ${payload.company_name} berhasil diinisialisasi. Selamat datang, ${res.session.full_name}.`);
      render();
      void loadNotifications();
      void loadPendingApprovals();
      await loadActiveTabData();
    } catch (err) {
      setFeedback("error", err instanceof Error ? err.message : "Gagal melakukan aktivasi perusahaan baru.");
      render();
    } finally {
      state.onboardingSubmitting = false;
    }
  },

  async onLogout() {
    try {
      await api.logout();
    } catch {
      // Abaikan galat jaringan saat mencabut sesi; bersihkan memori lokal
    }
    resetSessionState();
    setFeedback("info", "Anda telah keluar dari sesi veriFAT Web.");
    render();
  },

  onSelectTab(tab: WorkspaceTab) {
    state.activeTab = tab;
    state.unitPopoverOpen = false;
    state.analystDropdownOpen = false;
    state.mobileAnalystSheetOpen = false;
    state.mobileSheetOpen = false;
    state.monDrawerOpen = false;
    state.analystDrawerOpen = false;
    state.trendsDrawerOpen = false;
    state.planCommitModalOpen = false;
    state.feedback = null;
    render();
    if (tab === "monitoring" && !state.monOverview) {
      void loadMonitoring();
    } else if (tab === "planning") {
      if (state.planSubView === "whatif") {
        void ensureWorkspaceForCurrentScope();
      } else {
        if (!state.planData) void loadPlanning();
        if (!state.planSourceData) void loadSources();
      }
    } else if (tab === "trends") {
      if (!state.trendsData) void loadTrends();
    } else if (tab === "admin") {
      void loadAdmin();
    } else if (tab === "analyst" || tab === "reporting") {
      if (!state.workspace) {
        void loadWorkspace(true, false);
      } else if (tab === "analyst") {
        void ensureAnalystExtrasLoaded();
      }
    }
  },

  onSelectEntity(companyId: string, entityId: string) {
    if (companyId !== state.companyId) {
      trendsCache.clear();
    }
    state.companyId = companyId;
    state.entityId = entityId;
    state.unitPopoverOpen = false;
    state.analystDropdownOpen = false;
    state.mobileAnalystSheetOpen = false;
    state.monDrawerOpen = false;
    state.analystDrawerOpen = false;
    state.trendsDrawerOpen = false;
    state.planCommitModalOpen = false;
    syncCycleAndPeriodForCurrentScope();
    syncAssistantContextFromScope();
    state.monOverview = null;
    state.monPayables = null;
    state.trendsData = null;
    state.trendsError = null;
    state.trendsFocusedIdx = null;
    state.trendsDrilldownData = null;
    state.trendsDrawerMeta = null;
    state.planData = null;
    state.planSourceData = null;
    state.planUploadPreview = null;
    state.planErpResult = null;
    state.planDirty = false;
    state.workspace = null;
    workspaceScopeKey = null;
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    state.notifItems = [];
    state.alertRules = [];
    state.entityContextNotes = [];
    state.entityNoteEditingId = null;
    state.entityNotesError = null;
    state.assistantError = null;
    state.feedback = null;
    if (state.activeTab === "monitoring") state.monLoading = true;
    else if (state.activeTab === "planning") {
      state.planLoading = true;
      if (state.planSubView === "whatif") state.workLoading = true;
    } else if (state.activeTab === "analyst" || state.activeTab === "reporting") {
      state.workLoading = true;
    } else if (state.activeTab === "trends") {
      state.trendsLoading = true;
    } else if (state.activeTab === "admin") {
      state.adminLoading = true;
    }
    render();
    syncAssistantDockDom(state, { scrollBottom: false });
    void loadNotifications();
    void loadPendingApprovals();
    void loadActiveTabData();
  },

  onSelectCycle(cycle: Cycle) {
    state.cycle = cycle;
    state.unitPopoverOpen = false;
    state.analystDrawerOpen = false;
    const scope = activeScope(state);
    if (scope && scope.periods.length > 0) {
      state.period = snapPeriodForCycle(state.period, cycle, scope.periods);
    }
    state.workspace = null;
    workspaceScopeKey = null;
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    state.trendsData = null;
    state.trendsFocusedIdx = null;
    state.trendsDrawerOpen = false;
    if (state.activeTab === "trends") {
      state.trendsLoading = true;
    } else if (state.activeTab === "analyst" || state.activeTab === "reporting" || (state.activeTab === "planning" && state.planSubView === "whatif")) {
      state.workLoading = true;
    }
    render();
    if (state.activeTab === "trends") {
      void loadTrends();
    } else if (state.activeTab === "analyst" || state.activeTab === "reporting" || (state.activeTab === "planning" && state.planSubView === "whatif")) {
      void loadWorkspace(true);
    }
  },

  onSelectPeriod(period: string) {
    state.period = period;
    state.analystDrawerOpen = false;
    state.workspace = null;
    workspaceScopeKey = null;
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    state.entityNoteEditingId = null;
    state.trendsData = null;
    state.trendsFocusedIdx = null;
    state.trendsDrawerOpen = false;
    if (state.activeTab === "trends") {
      state.trendsLoading = true;
    } else if (state.activeTab === "analyst" || state.activeTab === "reporting" || (state.activeTab === "planning" && state.planSubView === "whatif")) {
      state.workLoading = true;
    }
    render();
    if (state.activeTab === "trends") {
      void loadTrends();
    } else if (state.activeTab === "analyst" || state.activeTab === "reporting" || (state.activeTab === "planning" && state.planSubView === "whatif")) {
      void loadWorkspace(true);
    }
  },

  onSelectTrendsRange(range: TrendsRangeMonths) {
    if (state.trendsRange === range) return;
    state.trendsRange = range;
    state.trendsFocusedIdx = null;
    syncTrendsRangeButtons(range);
    void loadTrends();
  },

  onToggleUnitPopover(open: boolean) {
    state.unitPopoverOpen = open;
    if (open) {
      state.analystDropdownOpen = false;
      syncAnalystDropdownDom(false);
    }
    syncUnitPopoverDom(open);
    if (!open) {
      document.getElementById("btn-unit-popover")?.focus({ preventScroll: true });
    }
  },

  onToggleAnalystDropdown(open: boolean) {
    state.analystDropdownOpen = open;
    if (open) {
      state.unitPopoverOpen = false;
      syncUnitPopoverDom(false);
    }
    syncAnalystDropdownDom(open);
    if (!open) {
      document.getElementById("btn-analyst-dropdown")?.focus({ preventScroll: true });
    }
  },

  onToggleMobileSheet(open: boolean) {
    state.mobileSheetOpen = open;
    if (open) {
      state.mobileAnalystSheetOpen = false;
      syncMobileAnalystSheetDom(false);
    }
    syncMobileSheetDom(open);
    if (open) {
      document.getElementById("btn-close-sheet")?.focus({ preventScroll: true });
    } else {
      document.getElementById("btn-mob-sheet")?.focus({ preventScroll: true });
    }
  },

  onToggleMobileAnalystSheet(open: boolean) {
    state.mobileAnalystSheetOpen = open;
    if (open) {
      state.mobileSheetOpen = false;
      syncMobileSheetDom(false);
    }
    syncMobileAnalystSheetDom(open);
    if (open) {
      document.getElementById("btn-close-analyst-sheet")?.focus({ preventScroll: true });
    } else {
      document.getElementById("btn-mob-analyst")?.focus({ preventScroll: true });
    }
  },

  onToggleNotifDrawer(open: boolean) {
    state.notifDrawerOpen = open;
    if (open) {
      state.unitPopoverOpen = false;
      state.mobileSheetOpen = false;
    }
    syncNotificationDrawerDom(open);
    if (open) {
      void loadNotifications();
      void loadPendingApprovals();
      document.getElementById("btn-close-notif")?.focus({ preventScroll: true });
    } else {
      document.getElementById("btn-notif-bell")?.focus({ preventScroll: true });
    }
  },

  onToggleAssistant(open: boolean) {
    stopAssistantCloseTimer();
    if (open) {
      state.assistantClosing = false;
      state.assistantOpen = true;
      state.unitPopoverOpen = false;
      state.mobileSheetOpen = false;
      state.notifDrawerOpen = false;
      syncNotificationDrawerDom(false);
      if (!syncAssistantDockDom(state, { forceScrollBottom: true })) {
        render();
      }
      window.setTimeout(() => {
        const input = document.getElementById("assistant-input") as HTMLTextAreaElement | null;
        if (input && !input.disabled) input.focus({ preventScroll: true });
      }, 40);
      return;
    }

    state.assistantOpen = false;
    state.assistantClosing = true;
    if (!syncAssistantDockDom(state, { scrollBottom: false })) {
      state.assistantClosing = false;
      render();
    } else {
      assistantCloseTimer = window.setTimeout(() => {
        state.assistantClosing = false;
        syncAssistantDockDom(state, { scrollBottom: false });
        assistantCloseTimer = null;
      }, 220);
    }
    document.getElementById("assistant-launcher")?.focus({ preventScroll: true });
  },

  onToggleAssistantExpand(expanded: boolean) {
    state.assistantExpanded = expanded;
    if (!syncAssistantDockDom(state, { scrollBottom: false })) {
      render();
    }
  },

  onToggleAssistantQuickPrompts(open: boolean) {
    state.assistantQuickPromptsOpen = open;
    if (!syncAssistantDockDom(state, { scrollBottom: false })) {
      render();
    }
  },

  onChangeAssistantCycle(cycle: Cycle) {
    const scope = activeScope(state);
    state.assistantCycle = cycle;
    if (scope && scope.periods.length > 0) {
      state.assistantPeriod = snapPeriodForCycle(state.assistantPeriod, cycle, scope.periods);
    }
    syncAssistantDockDom(state, { scrollBottom: false });
  },

  onChangeAssistantPeriod(period: string) {
    state.assistantPeriod = period;
    syncAssistantDockDom(state, { scrollBottom: false });
  },

  async onSendAssistantMessage(message: string) {
    if (state.assistantSending || !state.session) return;
    const trimmed = message.trim();
    if (!trimmed) return;

    const reqCompanyId = state.companyId;
    const reqEntityId = state.entityId;
    const reqCycle = state.assistantCycle;
    const reqPeriod = state.assistantPeriod;

    state.assistantThread.push({
      kind: "message",
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      text: trimmed,
      timestamp: fmtClockShort(),
      entity_id: reqEntityId,
      period_id: reqPeriod,
    });
    state.assistantSending = true;
    state.assistantError = null;
    if (!syncAssistantDockDom(state, { forceScrollBottom: true })) {
      render();
    }

    try {
      const res = await api.sendAssistantChat({
        message: trimmed,
        company_id: reqCompanyId,
        entity_id: reqEntityId,
        cycle: reqCycle,
        period_id: reqPeriod,
      });
      if (!state.session) return;
      state.assistantThread.push({
        kind: "message",
        id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "bot",
        text: res.reply_text,
        timestamp: fmtClockShort(),
        entity_id: res.entity_id || reqEntityId,
        period_id: res.period_id || reqPeriod,
        llm_mode: res.llm_mode,
        graph_used: res.graph_used,
        tools_called: res.tools_called,
        citations: Array.isArray(res.citations) ? res.citations : [],
        entities_analyzed: Array.isArray(res.entities_analyzed) ? res.entities_analyzed : [],
        source_sha256: res.source_sha256,
        audit_status: res.audit_status,
        blocked: res.blocked,
        security_category: res.security_category,
      });
    } catch (err) {
      if (handleAuthFailure(err)) return;
      if (err instanceof ApiError && err.status === 429) {
        state.assistantError = err.detail || "Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.";
      } else {
        state.assistantError = err instanceof Error ? err.message : "Gagal memperoleh jawaban dari Fiannce.";
      }
    } finally {
      state.assistantSending = false;
      if (state.session) {
        if (!syncAssistantDockDom(state)) {
          render();
        }
      }
    }
  },

  async onChangeNotifFilter(status: NotificationFilterStatus, category: NotificationFilterCategory) {
    state.notifStatusFilter = status;
    state.notifCategoryFilter = category;
    await loadNotifications();
  },

  async onActNotification(notificationId: string, payload: NotificationActionRequest) {
    try {
      await api.actOnNotification(state.companyId, state.entityId, notificationId, payload);
      setFeedback(
        "ok",
        payload.action === "resolve"
          ? "Notifikasi ditandai selesai."
          : payload.action === "snooze"
            ? "Notifikasi ditunda selama 24 jam."
            : "Notifikasi ditandai sudah dibaca.",
      );
      await loadNotifications();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui status notifikasi.");
      render();
    }
  },

  async onEvaluateAlerts() {
    if (state.session?.is_demo) return;
    state.notifEvaluating = true;
    render();
    try {
      const res = await api.evaluateAlerts(state.companyId, state.entityId, {});
      const created = res.created_notifications ?? 0;
      setFeedback("ok", res.message || `Evaluasi pengingat selesai (${created} notifikasi baru).`);
      await loadNotifications();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Gagal menjalankan evaluasi pengingat.");
    } finally {
      state.notifEvaluating = false;
      render();
    }
  },

  onDecideApproval: handleDecideApproval,

  onToggleAssistantCitation(msgId: string) {
    state.assistantExpandedCitationMsgId =
      state.assistantExpandedCitationMsgId === msgId ? null : msgId;
    if (!syncAssistantDockDom(state, { scrollBottom: false })) {
      render();
    }
  },
};

async function runSimulation(assumptions: UnitAssumptions | PortfolioAssumptions): Promise<void> {
  if (state.session?.is_demo) return;
  state.simLoading = true;
  state.simError = null;
  render();
  try {
    const res = await api.simulate(state.companyId, state.entityId, state.cycle, state.period, {
      assumptions,
    });
    state.simResult = res;
    if (state.draft) {
      state.draft.simulation = { ...assumptions };
      state.draftDirty = true;
    }
    setFeedback("ok", `Simulasi untuk cakupan ${res.scope} selesai dihitung.`);
  } catch (err) {
    if (handleAuthFailure(err)) return;
    state.simError = err instanceof Error ? err.message : "Gagal menjalankan simulasi.";
  } finally {
    state.simLoading = false;
    render();
  }
}

const analystHandlers: AnalystHandlers = {
  onReloadWorkspace: (forceDiscard = false) => {
    if (forceDiscard || !state.draftDirty) clearWorkspaceCache();
    return loadWorkspace(forceDiscard, true);
  },
  onSelectSubTab(sub: AnalystSubTab) {
    state.analystSubTab = sub;
    state.analystDrawerOpen = false;
    const sec = state.workspace?.report.sections.find((s) => s.key === sub);
    if (sec) state.selectedRowKey = sec.rows[0]?.key ?? null;
    if (!syncAnalystSubTabDom(state, analystHandlers)) {
      render();
    }
  },
  onToggleCloseChecklist(collapsed: boolean) {
    state.closeChecklistCollapsed = collapsed;
    if (!syncCloseChecklistCollapseDom(collapsed)) {
      render();
    }
  },
  onToggleEntityNotes(collapsed: boolean) {
    state.entityNotesCollapsed = collapsed;
    if (!syncEntityNotesCollapseDom(collapsed)) {
      render();
    }
    if (!collapsed && state.entityContextNotes.length === 0 && !state.entityNotesLoading) {
      void loadEntityContextNotes();
    }
  },
  onReloadEntityNotes: loadEntityContextNotes,
  onStartEditEntityNote(noteId: string | null) {
    state.entityNoteEditingId = noteId;
    if (!syncEntityNotesSlotDom(state, analystHandlers)) {
      render();
    }
    if (noteId) {
      document.getElementById("en-content")?.focus({ preventScroll: true });
    }
  },
  async onCreateEntityNote(payload: EntityContextNoteCreateRequest) {
    state.entityNotesSaving = true;
    state.entityNotesError = null;
    if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    try {
      await api.createEntityContextNote(state.companyId, state.entityId, payload);
      state.entityNoteEditingId = null;
      setFeedback("ok", "Catatan konteks unit berhasil ditambahkan.");
      await loadEntityContextNotes();
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      state.entityNotesError = err instanceof Error ? err.message : "Gagal menyimpan catatan konteks unit.";
    } finally {
      state.entityNotesSaving = false;
      if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    }
  },
  async onUpdateEntityNote(noteId: string, payload: EntityContextNoteUpdateRequest) {
    state.entityNotesSaving = true;
    state.entityNotesError = null;
    if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    try {
      await api.updateEntityContextNote(state.companyId, state.entityId, noteId, payload);
      state.entityNoteEditingId = null;
      setFeedback("ok", "Catatan konteks unit berhasil diperbarui.");
      await loadEntityContextNotes();
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      state.entityNotesError = err instanceof Error ? err.message : "Gagal memperbarui catatan konteks unit.";
    } finally {
      state.entityNotesSaving = false;
      if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    }
  },
  async onDeleteEntityNote(noteId: string) {
    state.entityNotesSaving = true;
    state.entityNotesError = null;
    if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    try {
      await api.deleteEntityContextNote(state.companyId, state.entityId, noteId);
      if (state.entityNoteEditingId === noteId) state.entityNoteEditingId = null;
      setFeedback("ok", "Catatan konteks unit berhasil dihapus.");
      await loadEntityContextNotes();
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      state.entityNotesError = err instanceof Error ? err.message : "Gagal menghapus catatan konteks unit.";
    } finally {
      state.entityNotesSaving = false;
      if (!syncEntityNotesSlotDom(state, analystHandlers)) render();
    }
  },
  onSelectComparator(cmp: ComparatorKey) {
    state.comparator = cmp;
    if (!syncAnalystComparatorDom(state, analystHandlers)) {
      render();
    }
  },
  onSelectOpenPeriodBasis(basis) {
    state.openPeriodBasis = basis;
    if (!syncAnalystComparatorDom(state, analystHandlers)) {
      render();
    }
  },
  async onOpenDrilldown(accountKey: string) {
    state.drilldownOpen = true;
    state.drilldownLoading = true;
    state.drilldownData = null;
    render();
    try {
      state.drilldownData = await api.getAccountDrilldown(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        accountKey,
      );
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Gagal memuat penelusuran varians.");
    } finally {
      state.drilldownLoading = false;
      render();
    }
  },
  onCloseDrilldown() {
    state.drilldownOpen = false;
    render();
  },
  async onUpdateCloseStep(targetEntity: string, stepKey: string, nextStatus: "pending" | "done") {
    try {
      state.closeChecklist = await api.updateCloseChecklistStep(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        targetEntity,
        stepKey,
        { status: nextStatus },
      );
      const cached = workspaceCache.get(currentWorkspaceCacheKey());
      if (cached) cached.closeChecklist = state.closeChecklist;
      setFeedback("ok", "Status daftar periksa tutup buku diperbarui.");
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui daftar periksa tutup buku.");
      render();
    }
  },
  onSelectRow(rowKey: string) {
    state.selectedRowKey = rowKey;
    state.analystDrawerOpen = true;
    if (!syncAnalystDrawerDom(state, analystHandlers, true)) {
      render();
    }
    document.getElementById("btn-close-analyst-drawer")?.focus({ preventScroll: true });
  },
  onOpenAnalystDrawer() {
    state.analystDrawerOpen = true;
    if (!syncAnalystDrawerDom(state, analystHandlers, true)) {
      render();
    }
    document.getElementById("btn-close-analyst-drawer")?.focus({ preventScroll: true });
  },
  onCloseAnalystDrawer() {
    state.analystDrawerOpen = false;
    if (!syncAnalystDrawerDom(state, analystHandlers, false)) {
      render();
    }
    restoreAnalystDrawerFocus();
  },
  onSelectLedgerIdx(idx: number) {
    state.selectedLedgerIdx = idx;
    if (!syncAnalystDrawerDom(state, analystHandlers, true)) {
      render();
    }
  },
  onUpdateRowNote(section: SectionKey, rowKey: string, text: string) {
    if (!state.draft) return;
    const bucket = state.draft.row_notes[section] ?? {};
    if (text.trim() === "") {
      delete bucket[rowKey];
    } else {
      bucket[rowKey] = text;
    }
    state.draft.row_notes[section] = bucket;
    markDraftDirtyInline();
  },
  onAddCorrection(item: CorrectionItem) {
    if (!state.draft) return;
    const idx = state.draft.corrections.findIndex(
      (c) => c.account === item.account && c.party === item.party,
    );
    if (idx >= 0) {
      state.draft.corrections[idx] = item;
    } else {
      state.draft.corrections.push(item);
    }
    state.draftDirty = true;
    setFeedback("info", `Usulan koreksi akun ${item.account} ditambahkan ke draf.`);
    render();
  },
  onRemoveCorrection(index: number) {
    if (!state.draft) return;
    state.draft.corrections.splice(index, 1);
    state.draftDirty = true;
    render();
  },
  onUpdateCandidate(section: SectionKey, idx: number, patch: Partial<FindingCandidate>) {
    if (!state.draft) return;
    const existing = state.draft.findings[section] ?? [];
    while (existing.length < 4) {
      existing.push({
        selected: false,
        priority: "Pantau",
        topic: "",
        finding: "",
        recommendation: "",
        pic_target: "",
        evidence: "",
      });
    }
    existing[idx] = { ...existing[idx], ...patch };
    state.draft.findings[section] = existing;
    if ("selected" in patch || "priority" in patch || "evidence" in patch) {
      state.draftDirty = true;
      render();
    } else {
      markDraftDirtyInline();
    }
  },
  async onAnalyzeFindings(section: SectionKey | null) {
    if (!state.workspace || !state.draft) return;
    if (section) state.analyzingFindings = true;
    else state.analyzingAllFindings = true;
    render();

    try {
      const res = await api.analyzeFindings(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        section,
      );
      let updatedCount = 0;
      if (res.findings) {
        for (const [secKey, list] of Object.entries(res.findings)) {
          if (Array.isArray(list)) {
            state.draft.findings[secKey as SectionKey] = normalizeFourCandidates(list);
            updatedCount += 1;
          }
        }
      } else if (res.section && Array.isArray(res.candidates)) {
        state.draft.findings[res.section] = normalizeFourCandidates(res.candidates);
        updatedCount = 1;
      } else if (section && Array.isArray(res.candidates)) {
        state.draft.findings[section] = normalizeFourCandidates(res.candidates);
        updatedCount = 1;
      }

      if (updatedCount > 0) {
        state.draftDirty = true;
        setFeedback(
          "ok",
          section
            ? `4 kandidat temuan untuk ${section.replace("_", " ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`
            : `Kandidat temuan untuk ${updatedCount} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`,
        );
      } else {
        setFeedback("warn", "Analis tidak mengembalikan kandidat temuan baru untuk periode ini.");
      }
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Gagal menyusun kandidat temuan otomatis.");
    } finally {
      state.analyzingFindings = false;
      state.analyzingAllFindings = false;
      render();
    }
  },
  async onSaveDraft() {
    if (!state.workspace || !state.draft) return;
    try {
      const res = await api.saveDraft(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        {
          expected_revision: state.workspace.revision,
          source_stamp: state.workspace.source_stamp,
          draft: state.draft,
        },
      );
      state.workspace.revision = res.revision;
      state.draftDirty = false;
      state.conflict409 = null;
      clearWorkspaceCache();
      setFeedback("ok", `Draf revisi ${res.revision} tersimpan.`);
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      if (err instanceof ApiError && err.status === 409) {
        state.conflict409 = err.detail;
        setFeedback("error", err.detail);
        render();
        return;
      }
      setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan draf.");
      render();
    }
  },
  onTogglePdf(enabled: boolean) {
    state.pdfPref = enabled;
    setFeedback(
      "info",
      enabled
        ? "Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini."
        : "Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini.",
    );
    render();
  },
  async onApproveCorrections() {
    if (!state.workspace) return;
    try {
      const res = await api.approveCorrections(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        {
          expected_revision: state.workspace.revision,
          source_stamp: state.workspace.source_stamp,
        },
      );
      setFeedback("ok", `Koreksi telah disahkan (${res.approved_count} pos, revisi ${res.revision}).`);
      clearWorkspaceCache();
      await loadWorkspace(true, true);
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Pengesahan paket koreksi gagal.");
      render();
    }
  },
  async onRunChecks() {
    if (!state.workspace) return;
    try {
      const res = await api.runChecks(
        state.companyId,
        state.entityId,
        state.cycle,
        state.period,
        {
          expected_revision: state.workspace.revision,
          pdf: state.pdfPref,
          source_stamp: state.workspace.source_stamp,
        },
      );
      state.lastRun = res;
      state.workspace.report = res.report;
      clearWorkspaceCache();
      setFeedback(
        res.ready ? "ok" : "warn",
        res.ready
          ? `Pemeriksaan ${res.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`
          : `Pemeriksaan selesai dengan ${res.issues.length} catatan yang perlu dilengkapi.`,
      );
      render();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Pemeriksaan kesiapan gagal dijalankan.");
      render();
    }
  },
  onOpenReporting() {
    shellHandlers.onSelectTab("reporting");
  },
  async onSubmitApproval(actionType: ApprovalActionType, runId?: string | null) {
    if (!state.workspace || state.session?.is_demo || state.approvalSubmitting) return;
    if (state.draftDirty || state.conflict409) return;
    state.approvalSubmitting = true;
    render();
    try {
      const res = await api.submitApprovalTicket({
        company_id: state.companyId,
        entity_id: state.entityId,
        cycle: state.cycle,
        period_id: state.period,
        action_type: actionType,
        expected_revision: state.workspace.revision,
        ...(runId ? { run_id: runId } : {}),
      });
      const label =
        actionType === "publish_report"
          ? "penerbitan laporan resmi"
          : "pengesahan koreksi";
      setFeedback(
        "ok",
        `Tiket persetujuan ${res.ticket.ticket_code} untuk ${label} berhasil diajukan (${res.wa_notified_count} penerima WhatsApp diberitahu).`,
      );
      await loadPendingApprovals();
    } catch (err) {
      if (handleAuthFailure(err)) return;
      setFeedback("error", err instanceof Error ? err.message : "Pengajuan persetujuan gagal dikirim.");
    } finally {
      state.approvalSubmitting = false;
      render();
    }
  },
};

const trendsHandlers: TrendsHandlers = {
  onReloadTrends: () => loadTrends(true),
  async onSelectMetric(metric: TrendsMetricKey) {
    state.trendsMetric = metric;
    state.trendsFocusedIdx = null;
    await loadTrends();
  },
  onSelectMixMode(mode: TrendsMixMode) {
    state.trendsMixMode = mode;
    if (!syncTrendsViewDom(state, trendsHandlers)) {
      render();
    }
  },
  async onSelectBridgeMode(mode: TrendsBridgeMode) {
    state.trendsBridgeMode = mode;
    await loadTrends();
  },
  onSelectMobSuppView(view: TrendsMobSuppView) {
    state.trendsMobSuppView = view;
    if (!syncTrendsViewDom(state, trendsHandlers)) {
      render();
    }
  },
  onSelectMobBridgeView(view: TrendsMobBridgeView) {
    state.trendsMobBridgeView = view;
    if (!syncTrendsViewDom(state, trendsHandlers)) {
      render();
    }
  },
  onSelectFocusedIdx(idx: number) {
    state.trendsFocusedIdx = idx;
    if (!syncTrendsViewDom(state, trendsHandlers)) {
      render();
    }
  },
  onExportXlsx: exportTrendsXlsx,
  onOpenDrilldown: openTrendsDrilldown,
  onCloseDrilldown() {
    state.trendsDrawerOpen = false;
    if (!syncTrendsDrawerDom(state, trendsHandlers)) {
      render();
    }
  },
  onAskFiannce(meta: TrendsDrawerMeta) {
    state.trendsDrawerOpen = false;
    syncTrendsDrawerDom(state, trendsHandlers);
    syncAssistantContextFromScope();
    shellHandlers.onToggleAssistant(true);
    const prompt = `Jelaskan rincian dan penyebab perubahan untuk ${meta.title} (${meta.accountKey}) pada ${meta.subtitle}.`;
    void shellHandlers.onSendAssistantMessage(prompt);
  },
};

function renderWorkspace(slot: HTMLElement): void {
  if (state.activeTab === "monitoring") {
    renderMonitoringView(slot, state, {
      onReload: loadMonitoring,
      async onDateRangeChange(start, end) {
        state.monDateError = null;
        state.monStartDate = start;
        state.monEndDate = end;
        await loadMonitoring();
      },
      onDateValidationError(message) {
        state.monDateError = message;
        render();
      },
      async onChartModeChange(mode) {
        state.monChartMode = mode;
        if (mode === "monthly") {
          const startMs = Date.parse(`${state.monStartDate}T00:00:00Z`);
          const endMs = Date.parse(`${state.monEndDate}T00:00:00Z`);
          const daysSpan = Number.isFinite(startMs) && Number.isFinite(endMs) ? (endMs - startMs) / 86_400_000 : 0;
          if (daysSpan < 58 && (state.monStartDate !== "2026-01-01" || state.monEndDate !== "2026-12-31")) {
            state.monDateError = null;
            state.monStartDate = "2026-01-01";
            state.monEndDate = "2026-12-31";
            await loadMonitoring();
            return;
          }
        }
        const len =
          mode === "monthly"
            ? (state.monOverview?.monthly_series?.length ?? 0)
            : mode === "daily"
              ? (state.monOverview?.daily_series.length ?? 0)
              : (state.monOverview?.weekly_series.length ?? 0);
        state.monChartIdx = Math.max(0, len - 1);
        render();
      },
      onSelectChartIdx(idx) {
        state.monChartIdx = idx;
        render();
      },
      async onFilterPayables(status: PayablesStatusFilter, search: string) {
        state.monStatusFilter = status;
        state.monSearch = search;
        await loadMonitoring();
      },
      onSelectInvoice(invoiceId: string) {
        state.monSelectedInvoiceId = invoiceId;
        state.monDrawerOpen = true;
        if (!syncMonitoringDrawerDom(state)) {
          render();
        }
        document.getElementById("btn-close-mon-drawer")?.focus({ preventScroll: true });
      },
      onCloseInvoiceDrawer() {
        state.monDrawerOpen = false;
        if (!syncMonitoringDrawerDom(state)) {
          render();
        }
        restoreMonitoringDrawerFocus();
      },
      onChangeKpiSlots: handleChangeKpiSlots,
      async onDecideInvoiceDraft(draftId: string, action: "approve" | "reject", note?: string) {
        try {
          await api.decideMonitoringInvoiceDraft(state.companyId, state.entityId, draftId, { action, note });
          setFeedback(
            "ok",
            action === "approve"
              ? "Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan."
              : "Draf faktur WhatsApp telah ditolak.",
          );
          await loadMonitoring();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memproses keputusan draf faktur.");
          render();
        }
      },
      onSelectMonOpsTab(tab) {
        state.monOpsTab = tab;
        render();
      },
      async onImportBankStatement(contentText: string, format: "auto" | "csv" | "mt940") {
        try {
          const res = await api.importBankStatements(state.companyId, state.entityId, {
            source_format: format,
            content_text: contentText,
          });
          setFeedback(
            "ok",
            `Mutasi ${res.source_format.toUpperCase()}: ${res.inserted_count} baris diimpor, ${res.auto_matched_count} cocok otomatis, ${res.skipped_duplicate_count} duplikat dilewati.`,
          );
          await loadMonitoring();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mengimpor mutasi bank.");
          render();
        }
      },
      async onConfirmBankMatch(lineId: string, status: "confirmed" | "unmatched", targetRef: string) {
        try {
          await api.confirmBankMatch(state.companyId, state.entityId, {
            statement_line_id: lineId,
            target_type: "manual",
            target_ref: targetRef,
            status,
          });
          setFeedback("ok", "Status rekonsiliasi mutasi bank berhasil diperbarui.");
          await loadMonitoring();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui rekonsiliasi bank.");
          render();
        }
      },
    });
    return;
  }

  if (state.activeTab === "admin") {
    const restoreAdminFocus = () => {
      if (lastAdminFocusId) {
        const el = document.getElementById(lastAdminFocusId);
        lastAdminFocusId = null;
        el?.focus({ preventScroll: true });
      }
    };
    renderAdminView(slot, state, {
      onSelectAdminTab(tab) {
        state.adminTab = tab;
        state.adminDrawer = null;
        state.adminModal = null;
        render();
        if (tab === "llm") {
          if (state.adminLlmSubTab === "profiles" && state.adminLlmProfiles.length === 0) {
            void loadAdminLlmProfiles();
          } else if (state.adminLlmSubTab === "context" && state.adminContextEntries.length === 0) {
            void loadAdminContextEntries();
          } else if (state.adminLlmSubTab === "traces" && !state.adminLlmTraces) {
            void loadAdminLlmTraces();
          } else if (state.adminLlmSubTab === "knowledge" && (state.adminKnowledgeDocs.length === 0 || state.adminSemanticMetrics.length === 0)) {
            void loadAdminKnowledge();
          }
        } else if (tab === "alerts") {
          const targetEnt =
            state.adminAlertEntityId || state.adminEntities[0]?.entity_id || state.entityId || state.companyId;
          void loadAlertRules(targetEnt);
          void loadAdminScheduler();
          void loadAdminBotStatus();
        }
      },
      onSelectAdminLlmSubTab(subTab) {
        state.adminLlmSubTab = subTab;
        state.adminContextEditingId = null;
        state.adminExpandedTraceId = null;
        render();
        if (subTab === "profiles" && state.adminLlmProfiles.length === 0) {
          void loadAdminLlmProfiles();
        } else if (subTab === "context" && state.adminContextEntries.length === 0) {
          void loadAdminContextEntries();
        } else if (subTab === "traces") {
          void loadAdminLlmTraces();
        } else if (subTab === "knowledge") {
          void loadAdminKnowledge();
        }
      },
      onReloadAdminContext: loadAdminContextEntries,
      onStartEditAdminContext(entryId: string | null) {
        state.adminContextEditingId = entryId;
        render();
        if (entryId) {
          document.getElementById("adm-ctx-title")?.focus({ preventScroll: true });
        }
      },
      async onCreateAdminContext(payload: CompanyContextEntryCreateRequest) {
        state.adminContextSaving = true;
        state.adminContextError = null;
        render();
        try {
          await api.createAdminContext(payload);
          state.adminContextEditingId = null;
          setFeedback("ok", "Entri konteks perusahaan berhasil ditambahkan.");
          await loadAdminContextEntries();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminContextError = err instanceof Error ? err.message : "Gagal menambah konteks perusahaan.";
          setFeedback("error", state.adminContextError);
        } finally {
          state.adminContextSaving = false;
          render();
        }
      },
      async onUpdateAdminContext(entryId: string, payload: CompanyContextEntryUpdateRequest) {
        state.adminContextSaving = true;
        state.adminContextError = null;
        render();
        try {
          await api.updateAdminContext(entryId, payload);
          state.adminContextEditingId = null;
          setFeedback("ok", "Entri konteks perusahaan berhasil diperbarui.");
          await loadAdminContextEntries();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminContextError = err instanceof Error ? err.message : "Gagal memperbarui konteks perusahaan.";
          setFeedback("error", state.adminContextError);
        } finally {
          state.adminContextSaving = false;
          render();
        }
      },
      async onDeleteAdminContext(entryId: string) {
        state.adminContextSaving = true;
        state.adminContextError = null;
        render();
        try {
          await api.deleteAdminContext(entryId);
          if (state.adminContextEditingId === entryId) state.adminContextEditingId = null;
          setFeedback("ok", "Entri konteks perusahaan berhasil dihapus.");
          await loadAdminContextEntries();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminContextError = err instanceof Error ? err.message : "Gagal menghapus konteks perusahaan.";
          setFeedback("error", state.adminContextError);
        } finally {
          state.adminContextSaving = false;
          render();
        }
      },
      onReloadAdminTraces: loadAdminLlmTraces,
      onToggleTraceExpand(traceId: string) {
        state.adminExpandedTraceId = state.adminExpandedTraceId === traceId ? null : traceId;
        render();
      },
      onReloadAdminKnowledge: loadAdminKnowledge,
      async onCreateKnowledgeDoc(payload: KnowledgeDocCreateRequest) {
        state.adminKnowledgeSaving = true;
        state.adminKnowledgeError = null;
        render();
        try {
          const res = await api.createKnowledgeDoc(payload);
          setFeedback("ok", `Dokumen "${res.doc.title}" berhasil disimpan (${res.chunk_count} potongan terindeks).`);
          await loadAdminKnowledge();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminKnowledgeError = err instanceof Error ? err.message : "Gagal menambah dokumen pengetahuan.";
          setFeedback("error", state.adminKnowledgeError);
        } finally {
          state.adminKnowledgeSaving = false;
          render();
        }
      },
      async onDeleteKnowledgeDoc(docId: string) {
        state.adminKnowledgeSaving = true;
        state.adminKnowledgeError = null;
        render();
        try {
          await api.deleteKnowledgeDoc(docId);
          setFeedback("ok", "Dokumen pengetahuan perusahaan berhasil dihapus.");
          await loadAdminKnowledge();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminKnowledgeError = err instanceof Error ? err.message : "Gagal menghapus dokumen pengetahuan.";
          setFeedback("error", state.adminKnowledgeError);
        } finally {
          state.adminKnowledgeSaving = false;
          render();
        }
      },
      onSelectAdminAlertsSubTab(subTab) {
        state.adminAlertsSubTab = subTab;
        render();
        if (subTab === "rules") {
          const targetEnt =
            state.adminAlertEntityId || state.adminEntities[0]?.entity_id || state.entityId || state.companyId;
          if (state.alertRules.length === 0) void loadAlertRules(targetEnt);
        } else if (subTab === "gateway_scheduler") {
          if (!state.adminScheduler) void loadAdminScheduler();
          if (!state.adminBotStatus) void loadAdminBotStatus();
        }
      },
      onReloadAdmin: loadAdmin,
      onReloadBotStatus: loadAdminBotStatus,
      onFilterUsers(patch) {
        const activeEl = document.activeElement as HTMLInputElement | null;
        const focusId = activeEl?.id;
        const selStart = activeEl?.selectionStart ?? null;
        if (patch.q !== undefined) state.adminUserSearch = patch.q;
        if (patch.status !== undefined) state.adminUserStatusFilter = patch.status;
        if (patch.entity_id !== undefined) state.adminUserEntityFilter = patch.entity_id;
        render();
        if (focusId) {
          const next = document.getElementById(focusId) as HTMLInputElement | null;
          next?.focus({ preventScroll: true });
          if (next && selStart !== null && next.type === "search") {
            next.setSelectionRange(selStart, selStart);
          }
        }
      },
      onFilterEntities(patch) {
        const activeEl = document.activeElement as HTMLInputElement | null;
        const focusId = activeEl?.id;
        const selStart = activeEl?.selectionStart ?? null;
        if (patch.q !== undefined) state.adminEntitySearch = patch.q;
        if (patch.level !== undefined) state.adminEntityLevelFilter = patch.level;
        if (patch.status !== undefined) state.adminEntityStatusFilter = patch.status;
        render();
        if (focusId) {
          const next = document.getElementById(focusId) as HTMLInputElement | null;
          next?.focus({ preventScroll: true });
          if (next && selStart !== null && next.type === "search") {
            next.setSelectionRange(selStart, selStart);
          }
        }
      },
      onOpenDrawer(drawer, triggerId) {
        if (triggerId) lastAdminFocusId = triggerId;
        state.adminDrawer = drawer;
        render();
      },
      onCloseDrawer() {
        state.adminDrawer = null;
        render();
        restoreAdminFocus();
      },
      onOpenModal(modal, triggerId) {
        if (triggerId) lastAdminFocusId = triggerId;
        state.adminModal = modal;
        render();
      },
      onCloseModal() {
        state.adminModal = null;
        render();
        restoreAdminFocus();
      },
      async onCreateUser(payload) {
        try {
          await api.createAdminUser(payload);
          state.adminDrawer = null;
          setFeedback("ok", `Operator ${payload.username} berhasil ditambahkan.`);
          await loadAdmin();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menambahkan operator.");
          render();
        }
      },
      async onUpdateUser(userId, payload) {
        state.adminUserSavingId = userId;
        render();
        try {
          const res = await api.updateAdminUser(userId, payload);
          state.adminUsers = state.adminUsers.map((u) => (u.user_id === userId ? res.user : u));
          state.adminDrawer = null;
          state.adminModal = null;
          setFeedback("ok", `Data operator ${res.user.username} berhasil diperbarui.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui operator.");
        } finally {
          state.adminUserSavingId = null;
          render();
        }
      },
      async onDeleteUser(userId) {
        try {
          const res = await api.deleteAdminUser(userId);
          state.adminUsers = state.adminUsers.filter((u) => u.user_id !== userId);
          state.adminModal = null;
          setFeedback("ok", `Operator ${res.username} berhasil dihapus permanen.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menghapus operator.");
        } finally {
          render();
        }
      },
      async onCreateEntity(payload) {
        try {
          await api.upsertAdminEntity(payload);
          state.adminDrawer = null;
          clearWorkspaceCache();
          const freshSession = await api.getSession().catch(() => null);
          if (freshSession) state.session = freshSession;
          setFeedback("ok", `Entitas ${payload.entity_name} berhasil ditambahkan.`);
          await loadAdmin();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menambahkan entitas.");
          render();
        }
      },
      async onUpdateEntity(entityId, payload: AdminUpdateEntityRequest) {
        try {
          await api.updateAdminEntity(entityId, payload);
          state.adminDrawer = null;
          state.adminModal = null;
          clearWorkspaceCache();
          const freshSession = await api.getSession().catch(() => null);
          if (freshSession) state.session = freshSession;
          setFeedback("ok", `Entitas ${entityId} berhasil diperbarui.`);
          await loadAdmin();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui entitas.");
          render();
        }
      },
      async onDeleteEntity(entityId) {
        try {
          const res = await api.deleteAdminEntity(entityId);
          state.adminModal = null;
          clearWorkspaceCache();
          const freshSession = await api.getSession().catch(() => null);
          if (freshSession) state.session = freshSession;
          setFeedback("ok", `Entitas ${res.entity_name} berhasil dihapus permanen.`);
          await loadAdmin();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menghapus entitas.");
          render();
        }
      },
      async onCreateLlmProfile(payload: AdminCreateLlmProfileRequest) {
        state.adminLlmSaving = true;
        render();
        try {
          const res = await api.createAdminLlmProfile(payload);
          state.adminDrawer = null;
          setFeedback("ok", `Profil LLM ${res.profile.profile_name} berhasil ditambahkan.`);
          await loadAdminLlmProfiles();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menambahkan profil LLM.");
        } finally {
          state.adminLlmSaving = false;
          render();
        }
      },
      async onUpdateLlmProfile(profileId: string, payload: AdminUpdateLlmProfileRequest) {
        state.adminLlmSaving = true;
        render();
        try {
          const res = await api.updateAdminLlmProfile(profileId, payload);
          state.adminDrawer = null;
          setFeedback("ok", `Profil LLM ${res.profile.profile_name} berhasil diperbarui.`);
          await loadAdminLlmProfiles();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memperbarui profil LLM.");
        } finally {
          state.adminLlmSaving = false;
          render();
        }
      },
      async onDeleteLlmProfile(profileId: string) {
        try {
          await api.deleteAdminLlmProfile(profileId);
          state.adminModal = null;
          setFeedback("ok", "Profil LLM berhasil dihapus.");
          await loadAdminLlmProfiles();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menghapus profil LLM.");
          render();
        }
      },
      async onTestLlmProfile(profileId: string) {
        state.adminLlmTestingProfileId = profileId;
        render();
        try {
          const res = await api.testAdminLlmProfile(profileId);
          setFeedback(res.ok ? "ok" : "warn", res.message);
          await loadAdminLlmProfiles();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menguji koneksi profil LLM.");
        } finally {
          state.adminLlmTestingProfileId = null;
          render();
        }
      },
      async onResetLlmDeterministic() {
        try {
          const res = await api.resetAdminLlmProfilesDeterministic();
          state.adminLlmProfiles = res.profiles;
          state.adminLlmChain = res.chain;
          state.adminModal = null;
          setFeedback("ok", "Penyedia LLM aktif dikembalikan ke Mode Deterministik.");
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mereset penyedia LLM.");
        } finally {
          render();
        }
      },
      async onSelectAdminAlertEntity(entityId: string) {
        state.adminAlertEntityId = entityId;
        await loadAlertRules(entityId);
      },
      async onSaveAlertRules(entityId: string, rules: AlertRuleItemInput[]) {
        state.alertRulesSaving = true;
        render();
        try {
          const res = await api.updateAlertRules(state.companyId, entityId, { rules });
          state.alertRulesCanEdit = res.can_edit ?? state.alertRulesCanEdit;
          state.alertRulesIsCustomized = Boolean(res.is_customized ?? true);
          state.alertRules = res.rules;
          if (res.wa_binding) state.waBinding = res.wa_binding;
          setFeedback("ok", `Pengaturan 5 aturan pengingat untuk ${entityId} berhasil disimpan.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan pengaturan pengingat.");
        } finally {
          state.alertRulesSaving = false;
          render();
        }
      },
      async onResetAlertRules(entityId: string) {
        try {
          const res = await api.resetAlertRules(state.companyId, entityId);
          state.alertRulesIsCustomized = Boolean(res.is_customized ?? false);
          state.alertRules = res.rules;
          state.adminModal = null;
          setFeedback("ok", `Aturan pengingat ${entityId} dikembalikan ke bawaan sistem.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mereset aturan pengingat.");
        } finally {
          render();
        }
      },
      async onCloneAlertRules(sourceEntityId: string, targetEntityIds: string[]) {
        try {
          const res = await api.cloneAlertRules(state.companyId, sourceEntityId, targetEntityIds);
          state.adminModal = null;
          setFeedback("ok", `Aturan pengingat berhasil disalin ke ${res.count} entitas.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyalin aturan pengingat.");
        } finally {
          render();
        }
      },
      async onBindAdminUserWa(userId: string, whatsappE164: string, prefs?: AdminWhatsappPreferencesRequest) {
        state.adminWaSavingUserId = userId;
        render();
        try {
          const res = await api.bindAdminUserWhatsapp(userId, {
            whatsapp_e164: whatsappE164,
            ...(prefs ?? {}),
          });
          state.adminUsers = state.adminUsers.map((u) =>
            u.user_id === userId
              ? {
                  ...u,
                  wa_bound: res.bound,
                  wa_masked_number: res.masked_number,
                  wa_preferences: res.wa_preferences ?? u.wa_preferences,
                }
              : u,
          );
          state.adminDrawer = null;
          setFeedback("ok", `Nomor WhatsApp ${res.masked_number ?? ""} berhasil ditautkan untuk operator.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menautkan nomor WhatsApp operator.");
        } finally {
          state.adminWaSavingUserId = null;
          render();
        }
      },
      async onUpdateAdminUserWaPrefs(userId: string, prefs: AdminWhatsappPreferencesRequest) {
        state.adminWaSavingUserId = userId;
        render();
        try {
          const res = await api.updateAdminUserWhatsappPreferences(userId, prefs);
          state.adminUsers = state.adminUsers.map((u) =>
            u.user_id === userId
              ? {
                  ...u,
                  wa_bound: res.bound,
                  wa_masked_number: res.masked_number,
                  wa_preferences: res.wa_preferences ?? u.wa_preferences,
                }
              : u,
          );
          state.adminDrawer = null;
          setFeedback("ok", "Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.");
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan preferensi pesan otonom WhatsApp.");
        } finally {
          state.adminWaSavingUserId = null;
          render();
        }
      },
      async onUnbindAdminUserWa(userId: string) {
        state.adminWaSavingUserId = userId;
        render();
        try {
          await api.unbindAdminUserWhatsapp(userId);
          state.adminUsers = state.adminUsers.map((u) =>
            u.user_id === userId ? { ...u, wa_bound: false, wa_masked_number: null } : u,
          );
          state.adminModal = null;
          setFeedback("info", "Tautan nomor WhatsApp operator telah dicabut.");
        } catch (err) {
          if (handleAuthFailure(err)) return;
          state.adminModal = null;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mencabut tautan WhatsApp operator.");
        } finally {
          state.adminWaSavingUserId = null;
          render();
        }
      },
      async onTestAdminUserWa(userId: string) {
        state.adminWaTestingUserId = userId;
        render();
        try {
          const res = await api.testAdminUserWhatsapp(userId);
          setFeedback(res.ok ? "ok" : "warn", res.message);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mengirim pesan uji WhatsApp.");
        } finally {
          state.adminWaTestingUserId = null;
          render();
        }
      },
      async onSaveScheduler(payload: AdminSchedulerSettingsRequest) {
        state.adminSchedulerSaving = true;
        render();
        try {
          state.adminScheduler = await api.updateAdminScheduler(payload);
          setFeedback("ok", "Pengaturan penjadwal otomatis WIB berhasil disimpan.");
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan pengaturan penjadwal WIB.");
        } finally {
          state.adminSchedulerSaving = false;
          render();
        }
      },
      async onRunSchedulerNow(jobType: SchedulerJobType, dryRun: boolean, entityId?: string | null) {
        state.adminSchedulerRunningJob = jobType;
        render();
        try {
          const res = await api.runAdminSchedulerNow({
            job_type: jobType,
            entity_id: entityId ?? null,
            dry_run: dryRun,
          });
          setFeedback(res.status === "ok" ? "ok" : "warn", res.summary);
          await loadAdminScheduler();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menjalankan pekerjaan penjadwal.");
        } finally {
          state.adminSchedulerRunningJob = null;
          render();
        }
      },
      onToggleSchedulerDryRun(dryRun: boolean) {
        state.adminSchedulerDryRun = dryRun;
      },
      onReloadScheduler: loadAdminScheduler,
    });
    return;
  }

  if (state.activeTab === "planning") {
    renderPlanningView(slot, state, {
      onReload: async () => {
        await Promise.all([loadPlanning(), loadSources()]);
      },
      async onSelectMode(mode: PlanMode) {
        state.planMode = mode;
        state.planSubView = mode;
        state.planCommitModalOpen = false;
        state.feedback = null;
        await loadPlanning();
      },
      onSelectSubView(view: PlanSubView) {
        state.planCommitModalOpen = false;
        state.feedback = null;
        if (view === "whatif") {
          state.planSubView = "whatif";
          render();
          void ensureWorkspaceForCurrentScope();
          return;
        }
        const modeChanged = state.planMode !== view;
        state.planSubView = view;
        state.planMode = view;
        if (modeChanged || !state.planData) {
          void loadPlanning();
        } else {
          render();
        }
      },
      onRunSimulation: runSimulation,
      onReloadWorkspace: () => {
        clearWorkspaceCache();
        return loadWorkspace(true, true);
      },
      async onSelectFiscalYear(year: number) {
        state.planFiscalYear = year;
        const mm = state.planCutoffPeriod.slice(5, 7) || "09";
        state.planCutoffPeriod = `${year}-${mm}`;
        state.planCommitModalOpen = false;
        await loadPlanning();
      },
      async onSelectCutoff(cutoff: string) {
        state.planCutoffPeriod = cutoff;
        await loadPlanning();
      },
      async onSelectCadence(cadence: PlanCadence) {
        state.planCadence = cadence;
        await loadPlanning();
      },
      onSelectScenario(key: PlanningScenarioKey) {
        state.planScenarioKey = key;
        syncPlanningDraftFromScenario();
        render();
      },
      onToggleDock(open: boolean) {
        state.planDockOpen = open;
        render();
      },
      onSelectDockTab(tab) {
        state.planDockTab = tab;
        render();
        if (tab === "sources" && !state.planSourceData) {
          void loadSources();
        }
      },
      onToggleGroup(groupKey: string) {
        state.planCollapsedGroups[groupKey] = !state.planCollapsedGroups[groupKey];
        render();
      },
      onChangeDriver(key: string, value: string) {
        assignDriverValue(state.planDraftDrivers, key, value);
        state.planDirty = true;
      },
      onSelectMethod(method: PlanningMethod) {
        state.planDraftMethod = method;
        if (state.planDraftMethodConfig) {
          if (state.planMode === "budget") {
            state.planDraftMethodConfig.budget_method = method as PlanningMethodConfig["budget_method"];
          } else {
            state.planDraftMethodConfig.forecast_method = method as PlanningMethodConfig["forecast_method"];
          }
        }
        state.planDirty = true;
        render();
      },
      onChangeZbbPackage(pkgKey: string, field: "monthly_idr" | "justification", value: string) {
        if (!state.planDraftMethodConfig) return;
        const pkg = state.planDraftMethodConfig.zbb_packages.find((p) => p.key === pkgKey);
        if (!pkg) return;
        if (field === "monthly_idr") {
          const numJt = parseNumeric(value);
          if (numJt === null) return;
          pkg.monthly_idr = Math.max(0, numJt * 1_000_000).toFixed(2);
          const total = state.planDraftMethodConfig.zbb_packages.reduce(
            (acc, item) => acc + (parseNumeric(item.monthly_idr) ?? 0),
            0,
          );
          state.planDraftMethodConfig.zbb_total_monthly_idr = total.toFixed(2);
        } else {
          pkg.justification = value.slice(0, 180);
        }
        state.planDirty = true;
      },
      onChangeFlexibleConfig(field: "fixed_opex_monthly_idr" | "variable_opex_pct", value: string) {
        if (!state.planDraftMethodConfig) return;
        const num = parseNumeric(value);
        if (num === null) return;
        if (field === "fixed_opex_monthly_idr") {
          state.planDraftMethodConfig.flexible.fixed_opex_monthly_idr = Math.max(0, num * 1_000_000).toFixed(2);
        } else {
          state.planDraftMethodConfig.flexible.variable_opex_pct = Math.max(0, Math.min(75, num)).toFixed(2);
        }
        state.planDirty = true;
      },
      onChangeIncrementalConfig(field: "revenue_uplift_pct" | "opex_inflation_pct", value: string) {
        if (!state.planDraftMethodConfig) return;
        const num = parseNumeric(value);
        if (num === null) return;
        state.planDraftMethodConfig.incremental[field] = Math.max(-50, Math.min(100, num)).toFixed(2);
        state.planDirty = true;
      },
      onChangeCellOverride(periodId: string, field: keyof PlanningMonthOverride, millionsValue: string) {
        const numJt = parseNumeric(millionsValue);
        if (numJt === null) return;
        const fullIdr = (numJt * 1_000_000).toFixed(2);
        const existing = state.planDraftOverrides[periodId] ?? {};
        state.planDraftOverrides[periodId] = { ...existing, [field]: fullIdr };
        state.planDirty = true;
        render();
      },
      async onSaveScenario() {
        const scenario =
          state.planData?.scenarios.find((s) => s.scenario_key === state.planScenarioKey) ??
          state.planData?.scenarios[0];
        if (!scenario) return;
        state.planSaving = true;
        render();
        try {
          const payload = buildSaveScenarioPayload(scenario);
          const res = await api.savePlanningScenario(
            state.companyId,
            state.entityId,
            state.planScenarioKey,
            payload,
          );
          mergeUpdatedScenario(res.scenario, res.scenario_comparison);
          syncPlanningDraftFromScenario();
          setFeedback("ok", `Draf skenario ${scenario.scenario_name} berhasil disimpan dan dihitung ulang.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan draf perencanaan.");
        } finally {
          state.planSaving = false;
          render();
        }
      },
      async onAutoFill(strategy: AutoFillStrategy, growthPct: string, opexGrowthPct: string) {
        state.planSaving = true;
        render();
        try {
          const usesScored = Boolean(state.planData?.scored_drivers?.length || state.planData?.plan_mode);
          const autoReq: {
            fiscal_year: number;
            cutoff_period: string;
            plan_mode?: PlanMode;
            cadence?: PlanCadence;
            strategy: AutoFillStrategy;
            growth_pct: string;
            opex_growth_pct: string;
            method_config?: Partial<PlanningMethodConfig>;
          } = {
            fiscal_year: state.planFiscalYear,
            cutoff_period: state.planMode === "forecast" ? state.planCutoffPeriod : `${state.planFiscalYear}-01`,
            strategy,
            growth_pct: growthPct,
            opex_growth_pct: opexGrowthPct,
          };
          if (usesScored) {
            autoReq.plan_mode = state.planMode;
            autoReq.cadence = state.planCadence;
          }
          if (state.planDraftMethodConfig) {
            autoReq.method_config = {
              budget_method: state.planDraftMethodConfig.budget_method,
              forecast_method: state.planDraftMethodConfig.forecast_method,
              zbb_packages: state.planDraftMethodConfig.zbb_packages.map((p) => ({
                key: p.key,
                label: p.label,
                coa_code: p.coa_code,
                monthly_idr: p.monthly_idr,
                justification: p.justification,
              })),
              flexible: { ...state.planDraftMethodConfig.flexible },
              incremental: { ...state.planDraftMethodConfig.incremental },
            };
          }
          const res = await api.autoFillPlanningScenario(
            state.companyId,
            state.entityId,
            state.planScenarioKey,
            autoReq,
          );
          mergeUpdatedScenario(res.scenario, res.scenario_comparison);
          syncPlanningDraftFromScenario();
          const activeMonths = res.scenario.summary.active_forecast_months;
          setFeedback("ok", `Isi cepat (${res.strategy}) selesai diterapkan pada ${activeMonths} bulan.`);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menjalankan isi cepat.");
        } finally {
          state.planSaving = false;
          render();
        }
      },
      onToggleCommitModal(open: boolean) {
        state.planCommitModalOpen = open;
        render();
        if (open) {
          document.getElementById("inp-commit-note")?.focus({ preventScroll: true });
        }
      },
      async onCommitVersion(basisType: PlanningBasisType, note: string) {
        state.planSaving = true;
        render();
        try {
          const res = await api.commitPlanningScenario(
            state.companyId,
            state.entityId,
            state.planScenarioKey,
            {
              fiscal_year: state.planFiscalYear,
              cutoff_period: state.planMode === "forecast" ? state.planCutoffPeriod : `${state.planFiscalYear}-01`,
              basis_type: basisType,
              note: note || undefined,
            },
          );
          state.planCommitModalOpen = false;
          state.workspace = null;
          clearWorkspaceCache();
          setFeedback(
            "ok",
            basisType === "budget"
              ? `Anggaran Resmi FY ${state.planFiscalYear} Versi ${res.version_no} ditetapkan (${res.rows_written} pos).`
              : `Prakiraan Resmi Versi ${res.version_no} ditetapkan (${res.rows_written} pos).`,
          );
          await loadPlanning();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menetapkan versi resmi.");
        } finally {
          state.planSaving = false;
          render();
        }
      },
      async onUpdateSourceMode(sourceType: SourceModeType, extra?: Partial<UpdateSourceModeRequest>) {
        try {
          await api.updateSourceMode(state.companyId, state.entityId, {
            source_type: sourceType,
            ...(extra ?? {}),
          });
          setFeedback("ok", `Pengaturan sumber data (${sourceType}) berhasil disimpan.`);
          await loadSources();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan pengaturan sumber data.");
          render();
        }
      },
      async onTriggerLiveSync(sourceType: "google_sheets_live" | "local_folder_sync", testOnly: boolean) {
        state.planLiveSyncBusy = true;
        render();
        try {
          const res = await api.syncLiveSource(state.companyId, state.entityId, {
            source_type: sourceType,
            test_only: testOnly,
          });
          state.planLiveSyncResult = res;
          if (res.status === "preview_ready" && res.preview) {
            state.planUploadPreview = res.preview;
          }
          if (!testOnly && res.ok) clearWorkspaceCache();
          setFeedback(res.ok ? "ok" : "warn", res.message);
          await loadSources();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menjalankan sinkronisasi sumber data live.");
        } finally {
          state.planLiveSyncBusy = false;
          render();
        }
      },
      async onUploadPreview(
        filename: string,
        sourceFormat: UploadSourceFormat,
        defaultPeriodId: string,
        contentText: string | null,
        contentBase64: string | null,
      ) {
        try {
          const res = await api.uploadSourcePreview(state.companyId, state.entityId, {
            filename,
            source_format: sourceFormat,
            default_period_id: defaultPeriodId,
            content_text: contentText,
            content_base64: contentBase64,
          });
          state.planUploadPreview = res;
          setFeedback(
            res.ready_to_commit ? "ok" : "warn",
            `Pratinjau ${res.filename}: ${res.valid_row_count} baris valid, ${res.unmapped_row_count} belum terpetakan.`,
          );
          render();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memproses pratinjau berkas.");
          render();
        }
      },
      async onCommitUpload(batchId: string) {
        try {
          const res = await api.commitSourceUpload(state.companyId, state.entityId, batchId, {
            allow_partial: false,
          });
          state.planUploadPreview = null;
          clearWorkspaceCache();
          const rowsCount = res.rows_written ?? res.valid_row_count ?? 0;
          setFeedback("ok", `Berkas aktual disimpan (${rowsCount} baris ke DuckDB).`);
          await Promise.all([loadSources(), loadPlanning()]);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menyimpan berkas aktual.");
          render();
        }
      },
      async onSyncErp(sourceType: "accurate_online" | "mekari_jurnal") {
        try {
          const oauthSt = state.planSourceData?.oauth_connections?.[sourceType];
          const action = oauthSt?.connected ? "fetch_trial_balance" : "check_connection";
          const res = await api.syncErpSource(state.companyId, state.entityId, {
            source_type: sourceType,
            action,
            period_id: state.period.length === 7 ? state.period : "2026-09",
          });
          state.planErpResult = res;
          if (action === "fetch_trial_balance") clearWorkspaceCache();
          setFeedback("info", res.message);
          render();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal menguji koneksi ERP.");
          render();
        }
      },
      async onConnectErpSandbox(sourceType: "accurate_online" | "mekari_jurnal") {
        try {
          const st = await api.startErpOAuth(state.companyId, state.entityId, sourceType, "sandbox");
          const done = await api.completeErpOAuth(state.companyId, state.entityId, sourceType, st.state, "sandbox-code");
          setFeedback("ok", done.message);
          await loadSources();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal mengaktifkan Mode Sandbox ERP.");
          render();
        }
      },
      async onDisconnectErpOAuth(sourceType: "accurate_online" | "mekari_jurnal") {
        try {
          await api.disconnectErpOAuth(state.companyId, state.entityId, sourceType);
          setFeedback("info", "Koneksi OAuth ERP telah diputuskan.");
          await loadSources();
        } catch (err) {
          if (handleAuthFailure(err)) return;
          setFeedback("error", err instanceof Error ? err.message : "Gagal memutuskan koneksi OAuth ERP.");
          render();
        }
      },
    });
    return;
  }

  if (state.activeTab === "analyst") {
    renderAnalystView(slot, state, analystHandlers);
    return;
  }

  if (state.activeTab === "trends") {
    renderTrendsView(slot, state, trendsHandlers);
    return;
  }

  renderReportingView(slot, state, {
    onSelectChapter(chapter: ReportingChapter) {
      state.repChapter = chapter;
      render();
    },
    onSelectNeracaView(view: "posisi" | "anggaran") {
      state.repNeracaView = view;
      render();
    },
    onSelectPrintOrientation(orientation: PrintOrientation) {
      state.printOrientation = orientation;
      syncPrintOrientationStyle(orientation);
      render();
    },
    onChangeKpiSlots: handleChangeKpiSlots,
    onSelectPublication: loadPublication,
    async onPublish(runId: string) {
      if (!state.workspace) return;
      try {
        const res = await api.publish(
          state.companyId,
          state.entityId,
          state.cycle,
          state.period,
          {
            expected_revision: state.workspace.revision,
            run_id: runId,
          },
        );
        clearWorkspaceCache();
        await loadWorkspace(true, true);
        await loadPublication(res.id);
        setFeedback("ok", `Laporan resmi Versi ${res.version} berhasil diterbitkan dan terkunci permanen.`);
        render();
      } catch (err) {
        if (handleAuthFailure(err)) return;
        setFeedback("error", err instanceof Error ? err.message : "Gagal menerbitkan laporan resmi.");
        render();
      }
    },
    onSelectTrendIdx(idx: number) {
      state.repTrendIdx = idx;
      render();
    },
    onSelectWaterfallIdx(idx: number) {
      state.repWaterfallIdx = idx;
      render();
    },
    onTriggerPrint(mode: PrintMode) {
      syncPrintOrientationStyle(state.printOrientation);
      if (populatePrintDocument(state, mode)) {
        fitPrintChaptersToOnePage(state.printOrientation);
        window.print();
      }
    },
    onToggleWaPanel() {
      state.repWaPanelOpen = !state.repWaPanelOpen;
      render();
    },
    onToggleWaApproved(checked: boolean) {
      state.repWaApproved = checked;
      render();
    },
    async onNotifyWa(pubId: string, dryRun: boolean) {
      try {
        const res = await api.notifyPublicationWa(
          state.companyId,
          state.entityId,
          state.cycle,
          state.period,
          pubId,
          { wa_distribution_approved: state.repWaApproved, dry_run: dryRun },
        );
        state.repWaPreview = res;
        setFeedback(
          res.mode === "blocked" ? "warn" : "ok",
          dryRun
            ? "Pratinjau pesan WhatsApp bebas PII berhasil dibuat."
            : res.mode === "sent"
              ? "Ringkasan laporan resmi berhasil dikirim via WhatsApp."
              : `Pengiriman WhatsApp tertahan (${res.gateway_status}).`,
        );
        render();
      } catch (err) {
        if (handleAuthFailure(err)) return;
        setFeedback("error", err instanceof Error ? err.message : "Gagal memproses notifikasi WhatsApp.");
        render();
      }
    },
    async onDownloadXlsx(pubId: string, version: number) {
      try {
        const fname = `veriFAT_${state.entityId}_${state.period}_v${version}.xlsx`;
        await api.downloadPublicationXlsx(
          state.companyId,
          state.entityId,
          state.cycle,
          state.period,
          pubId,
          fname,
        );
        setFeedback("ok", `Berkas Excel (${fname}) berhasil diunduh.`);
        render();
      } catch (err) {
        if (handleAuthFailure(err)) return;
        setFeedback("error", err instanceof Error ? err.message : "Gagal mengunduh berkas Excel.");
        render();
      }
    },
    async onOpenDrilldown(accountKey: string) {
      state.drilldownOpen = true;
      state.drilldownLoading = true;
      state.drilldownData = null;
      render();
      try {
        state.drilldownData = await api.getAccountDrilldown(
          state.companyId,
          state.entityId,
          state.cycle,
          state.period,
          accountKey,
        );
      } catch (err) {
        if (handleAuthFailure(err)) return;
        setFeedback("error", err instanceof Error ? err.message : "Gagal memuat penelusuran varians.");
      } finally {
        state.drilldownLoading = false;
        render();
      }
    },
    onCloseDrilldown() {
      state.drilldownOpen = false;
      render();
    },
  });
}

function render(): void {
  const isSameTab = Boolean(state.session) && lastRenderedTab === state.activeTab;
  const animateEnter = Boolean(state.session) && lastRenderedTab !== state.activeTab;
  lastRenderedTab = state.session ? state.activeTab : null;

  if (!isSameTab) {
    preservedScrollY = null;
    preservedSlotMinHeight = 0;
    userScrolledDuringLoad = false;
    renderAppShell(rootEl, state, shellHandlers, renderWorkspace, animateEnter);
    if (state.session && window.scrollY > 0) {
      restoringScroll = true;
      try {
        window.scrollTo(0, 0);
      } finally {
        restoringScroll = false;
      }
    }
    return;
  }

  const currentY = window.scrollY;
  const prevSlotH = document.getElementById("workspace-slot")?.getBoundingClientRect().height ?? 0;
  const horizScrolls = Array.from(document.querySelectorAll<HTMLElement>(".unit-pulse-strip, .table-scroll")).map((el) => el.scrollLeft);
  const astMsgs = document.getElementById("assistant-messages");
  const astScrollTop = astMsgs ? astMsgs.scrollTop : null;
  const astAtBottom = astMsgs ? astMsgs.scrollHeight - astMsgs.scrollTop - astMsgs.clientHeight <= 80 : true;
  const astInput = document.getElementById("assistant-input") as HTMLTextAreaElement | null;
  const astInputState = astInput
    ? {
        value: astInput.value,
        start: astInput.selectionStart,
        end: astInput.selectionEnd,
        focused: document.activeElement === astInput,
      }
    : null;

  const loadingNow = isActiveTabLoading();
  if (loadingNow) {
    if (preservedScrollY === null) preservedScrollY = currentY;
    preservedSlotMinHeight = Math.max(preservedSlotMinHeight, Math.round(prevSlotH));
  }
  const targetY = !userScrolledDuringLoad && preservedScrollY !== null ? preservedScrollY : currentY;

  renderAppShell(rootEl, state, shellHandlers, renderWorkspace, animateEnter);

  const newSlot = document.getElementById("workspace-slot");
  if (loadingNow) {
    if (newSlot && preservedSlotMinHeight > 0) {
      newSlot.style.minHeight = `${preservedSlotMinHeight}px`;
    }
  } else {
    if (newSlot) newSlot.style.minHeight = "";
    preservedScrollY = null;
    preservedSlotMinHeight = 0;
    userScrolledDuringLoad = false;
  }

  if (targetY > 0 || window.scrollY !== targetY) {
    restoringScroll = true;
    try {
      window.scrollTo(0, targetY);
    } finally {
      restoringScroll = false;
    }
  }

  const nextHoriz = document.querySelectorAll<HTMLElement>(".unit-pulse-strip, .table-scroll");
  horizScrolls.forEach((val, idx) => {
    const el = nextHoriz[idx];
    if (el && val > 0) el.scrollLeft = val;
  });

  if (!astAtBottom && astScrollTop !== null) {
    const nextAstMsgs = document.getElementById("assistant-messages");
    if (nextAstMsgs) nextAstMsgs.scrollTop = astScrollTop;
  }

  if (astInputState) {
    const nextAstInput = document.getElementById("assistant-input") as HTMLTextAreaElement | null;
    if (nextAstInput) {
      if (nextAstInput.value !== astInputState.value) nextAstInput.value = astInputState.value;
      if (astInputState.focused && !nextAstInput.disabled) {
        nextAstInput.focus({ preventScroll: true });
        if (astInputState.start !== null && astInputState.end !== null) {
          try {
            nextAstInput.setSelectionRange(astInputState.start, astInputState.end);
          } catch {
            // abaikan tipe input yang tidak mendukung selection range
          }
        }
      }
    }
  }
}

document.addEventListener("click", (e) => {
  if (state.unitPopoverOpen) {
    const wrap = document.getElementById("unit-menu-wrap");
    if (wrap && !wrap.contains(e.target as Node)) {
      state.unitPopoverOpen = false;
      syncUnitPopoverDom(false);
    }
  }
  if (state.analystDropdownOpen) {
    const aWrap = document.getElementById("analyst-menu-wrap");
    if (aWrap && !aWrap.contains(e.target as Node)) {
      state.analystDropdownOpen = false;
      syncAnalystDropdownDom(false);
    }
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (state.adminModal) {
    state.adminModal = null;
    render();
    if (lastAdminFocusId) {
      const el = document.getElementById(lastAdminFocusId);
      lastAdminFocusId = null;
      el?.focus({ preventScroll: true });
    }
    return;
  }
  if (state.adminDrawer) {
    state.adminDrawer = null;
    render();
    if (lastAdminFocusId) {
      const el = document.getElementById(lastAdminFocusId);
      lastAdminFocusId = null;
      el?.focus({ preventScroll: true });
    }
    return;
  }
  if (state.assistantOpen) {
    shellHandlers.onToggleAssistant(false);
    return;
  }
  if (state.notifDrawerOpen) {
    shellHandlers.onToggleNotifDrawer(false);
    return;
  }
  if (state.analystDropdownOpen) {
    shellHandlers.onToggleAnalystDropdown(false);
    return;
  }
  if (state.unitPopoverOpen) {
    shellHandlers.onToggleUnitPopover(false);
    return;
  }
  if (state.trendsDrawerOpen) {
    trendsHandlers.onCloseDrilldown();
    return;
  }
  if (state.mobileAnalystSheetOpen) {
    shellHandlers.onToggleMobileAnalystSheet(false);
    return;
  }
  if (state.monDrawerOpen) {
    state.monDrawerOpen = false;
    if (!syncMonitoringDrawerDom(state)) {
      render();
    }
    restoreMonitoringDrawerFocus();
    return;
  }
  if (state.analystDrawerOpen) {
    state.analystDrawerOpen = false;
    if (!syncAnalystDrawerDom(state, analystHandlers, false)) {
      render();
    }
    restoreAnalystDrawerFocus();
    return;
  }
  if (state.planCommitModalOpen) {
    state.planCommitModalOpen = false;
    render();
    document.getElementById("btn-open-plan-commit")?.focus({ preventScroll: true });
    return;
  }
  if (state.planDockOpen) {
    state.planDockOpen = false;
    render();
    document.getElementById("btn-toggle-plan-dock")?.focus({ preventScroll: true });
    return;
  }
  if (state.drilldownOpen) {
    state.drilldownOpen = false;
    render();
    return;
  }
  if (state.mobileSheetOpen) {
    shellHandlers.onToggleMobileSheet(false);
  }
});

window.addEventListener("afterprint", () => {
  clearPrintFitStyles();
});

syncPrintOrientationStyle(state.printOrientation);
render();
void loadStartupStatuses();
