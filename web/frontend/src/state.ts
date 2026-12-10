import { loadSavedKpiSlots } from "./components/kpi_picker";
import type {
  Cycle,
  DraftPayload,
  MonitoringOverviewResponse,
  MonitoringPayablesResponse,
  PayablesStatusFilter,
  PublicationDetailResponse,
  RunResponse,
  ScopeItem,
  SectionKey,
  SessionResponse,
  SimulationResponse,
  WorkspaceResponse,
} from "./api/types";

export type WorkspaceTab = "monitoring" | "analyst" | "reporting";
export type AnalystSubTab =
  | "Laba_Rugi"
  | "Arus_Kas"
  | "Proyeksi_Kas"
  | "Neraca"
  | "Pajak"
  | "Ringkasan_Grup"
  | "Analisis_Pendukung"
  | "Simulasi"
  | "Pemeriksaan";

export type ReportingChapter =
  | "Ringkasan"
  | "Laba_Rugi"
  | "Arus_Kas"
  | "Neraca"
  | "Proyeksi_Kas"
  | "Pajak";

export type ComparatorKey = "BvA" | "FvA" | "Periode" | "YoY" | "YTD" | "FoF";
export type PrintOrientation = "portrait" | "landscape";

export interface FeedbackBanner {
  tone: "info" | "ok" | "warn" | "error";
  text: string;
}

export interface AppState {
  session: SessionResponse | null;
  activeTab: WorkspaceTab;
  unitPopoverOpen: boolean;
  mobileSheetOpen: boolean;

  companyId: string;
  entityId: string;
  cycle: Cycle;
  period: string;
  pdfPref: boolean;

  feedback: FeedbackBanner | null;

  // Monitoring (Ruang 1)
  monStartDate: string;
  monEndDate: string;
  monChartMode: "weekly" | "daily";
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

  // Ruang Analis (Ruang 2)
  workLoading: boolean;
  workError: string | null;
  workspace: WorkspaceResponse | null;
  draft: DraftPayload | null;
  draftDirty: boolean;
  conflict409: string | null;
  analystSubTab: AnalystSubTab;
  comparator: ComparatorKey;
  selectedRowKey: string | null;
  analystDrawerOpen: boolean;
  selectedLedgerIdx: number;
  simResult: SimulationResponse | null;
  simError: string | null;
  simLoading: boolean;
  analyzingFindings: boolean;
  analyzingAllFindings: boolean;
  lastRun: RunResponse | null;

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
}

export function createInitialState(): AppState {
  return {
    session: null,
    activeTab: "monitoring",
    unitPopoverOpen: false,
    mobileSheetOpen: false,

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

    workLoading: false,
    workError: null,
    workspace: null,
    draft: null,
    draftDirty: false,
    conflict409: null,
    analystSubTab: "Laba_Rugi",
    comparator: "BvA",
    selectedRowKey: null,
    analystDrawerOpen: false,
    selectedLedgerIdx: 0,
    simResult: null,
    simError: null,
    simLoading: false,
    analyzingFindings: false,
    analyzingAllFindings: false,
    lastRun: null,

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

export function allowedCyclesForScope(scope: ScopeItem | undefined): Cycle[] {
  if (scope?.is_group) return ["quarterly", "annual"];
  return ["monthly", "quarterly", "annual"];
}
