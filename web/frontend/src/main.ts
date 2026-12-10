import "./styles/tokens.css";
import "./styles/layout.css";
import "./styles/motion.css";
import "./styles/print.css";

import { ApiError, api, setAuthToken } from "./api/client";
import type {
  CorrectionItem,
  Cycle,
  FindingCandidate,
  PayablesStatusFilter,
  PortfolioAssumptions,
  SectionKey,
  UnitAssumptions,
} from "./api/types";
import { saveKpiSlots } from "./components/kpi_picker";
import {
  renderAppShell,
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
  type PrintOrientation,
  type ReportingChapter,
  type WorkspaceTab,
} from "./state";
import {
  renderAnalystView,
  syncAnalystDrawerDom,
  type AnalystHandlers,
} from "./views/analyst";
import { renderMonitoringView, syncMonitoringDrawerDom } from "./views/monitoring";
import { populatePrintDocument, renderReportingView, type PrintMode } from "./views/reporting";
import { snapPeriodForCycle } from "./utils/format";

const rootEl = document.getElementById("app") as HTMLElement;
const state = createInitialState();
let monReqSeq = 0;
let workReqSeq = 0;
let pubReqSeq = 0;
let lastRenderedTab: WorkspaceTab | null = null;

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

function handleAuthFailure(err: unknown): boolean {
  if (err instanceof ApiError && err.status === 401) {
    setAuthToken(null);
    state.session = null;
    state.workspace = null;
    state.draft = null;
    state.monOverview = null;
    state.monPayables = null;
    state.repPublication = null;
    state.unitPopoverOpen = false;
    state.monDrawerOpen = false;
    state.analystDrawerOpen = false;
    lastRenderedTab = null;
    const printHost = document.getElementById("print-report");
    if (printHost) printHost.innerHTML = "";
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
    const [overview, payables] = await Promise.all([
      api.getMonitoringOverview(state.companyId, state.entityId, {
        start_date: state.monStartDate,
        end_date: state.monEndDate,
      }),
      api.getMonitoringPayables(state.companyId, state.entityId, {
        status: state.monStatusFilter,
        search: state.monSearch || undefined,
      }),
    ]);
    if (seq !== monReqSeq) return;
    state.monOverview = overview;
    state.monPayables = payables;
    const seriesLen =
      state.monChartMode === "daily" ? overview.daily_series.length : overview.weekly_series.length;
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

async function loadWorkspace(forceDiscard = false): Promise<void> {
  if (!state.session || !state.companyId || !state.entityId) return;
  if (state.draftDirty && !forceDiscard) {
    setFeedback("warn", "Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");
  }
  const seq = ++workReqSeq;
  state.workLoading = true;
  state.workError = null;
  render();

  try {
    const work = await api.getWorkspace(state.companyId, state.entityId, state.cycle, state.period);
    if (seq !== workReqSeq) return;
    state.workspace = work;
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

async function loadActiveTabData(): Promise<void> {
  if (state.activeTab === "monitoring") {
    await loadMonitoring();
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
      btn.focus();
      return;
    }
  }
  document.getElementById("konten-utama")?.focus();
}

function restoreAnalystDrawerFocus(): void {
  const rk = state.selectedRowKey;
  if (rk) {
    const btn = rootEl.querySelector<HTMLButtonElement>(`[data-select-row="${CSS.escape(rk)}"]`);
    if (btn) {
      btn.focus();
      return;
    }
  }
  document.getElementById("btn-open-analyst-drawer")?.focus();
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
      state.activeTab = "monitoring";
      lastRenderedTab = null;
      setFeedback("ok", `Selamat datang, ${res.session.full_name}.`);
      render();
      await loadActiveTabData();
    } catch (err) {
      setFeedback("error", err instanceof Error ? err.message : "Gagal masuk ke sistem.");
      render();
    }
  },

  async onLogout() {
    try {
      await api.logout();
    } catch {
      // Abaikan galat jaringan saat mencabut sesi; bersihkan memori lokal
    }
    setAuthToken(null);
    Object.assign(state, createInitialState());
    lastRenderedTab = null;
    const printHost = document.getElementById("print-report");
    if (printHost) printHost.innerHTML = "";
    setFeedback("info", "Anda telah keluar dari sesi veriFAT Web.");
    render();
  },

  onSelectTab(tab: WorkspaceTab) {
    state.activeTab = tab;
    state.unitPopoverOpen = false;
    state.monDrawerOpen = false;
    state.analystDrawerOpen = false;
    state.feedback = null;
    render();
    if (tab === "monitoring" && !state.monOverview) {
      void loadMonitoring();
    } else if ((tab === "analyst" || tab === "reporting") && !state.workspace) {
      void loadWorkspace(true);
    }
  },

  onSelectEntity(companyId: string, entityId: string) {
    state.companyId = companyId;
    state.entityId = entityId;
    state.unitPopoverOpen = false;
    state.monDrawerOpen = false;
    state.analystDrawerOpen = false;
    syncCycleAndPeriodForCurrentScope();
    state.monOverview = null;
    state.monPayables = null;
    state.workspace = null;
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    state.feedback = null;
    render();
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
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    render();
    if (state.activeTab !== "monitoring") {
      void loadWorkspace(true);
    }
  },

  onSelectPeriod(period: string) {
    state.period = period;
    state.analystDrawerOpen = false;
    state.workspace = null;
    state.draft = null;
    state.repPublication = null;
    state.repSelectedPubId = null;
    render();
    if (state.activeTab !== "monitoring") {
      void loadWorkspace(true);
    }
  },

  onToggleUnitPopover(open: boolean) {
    state.unitPopoverOpen = open;
    syncUnitPopoverDom(open);
    if (!open) {
      document.getElementById("btn-unit-popover")?.focus();
    }
  },

  onToggleMobileSheet(open: boolean) {
    state.mobileSheetOpen = open;
    syncMobileSheetDom(open);
    if (open) {
      document.getElementById("btn-close-sheet")?.focus();
    } else {
      document.getElementById("btn-mob-sheet")?.focus();
    }
  },
};

const analystHandlers: AnalystHandlers = {
  onReloadWorkspace: loadWorkspace,
  onSelectSubTab(sub: AnalystSubTab) {
    state.analystSubTab = sub;
    state.analystDrawerOpen = false;
    const sec = state.workspace?.report.sections.find((s) => s.key === sub);
    if (sec) state.selectedRowKey = sec.rows[0]?.key ?? null;
    render();
  },
  onSelectComparator(cmp: ComparatorKey) {
    state.comparator = cmp;
    render();
  },
  onSelectRow(rowKey: string) {
    state.selectedRowKey = rowKey;
    state.analystDrawerOpen = true;
    if (!syncAnalystDrawerDom(state, analystHandlers, true)) {
      render();
    }
    document.getElementById("btn-close-analyst-drawer")?.focus();
  },
  onOpenAnalystDrawer() {
    state.analystDrawerOpen = true;
    if (!syncAnalystDrawerDom(state, analystHandlers, true)) {
      render();
    }
    document.getElementById("btn-close-analyst-drawer")?.focus();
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
  onUpdateGeneralNotes(text: string) {
    if (!state.draft) return;
    state.draft.notes = text;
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
  async onRunSimulation(assumptions: UnitAssumptions | PortfolioAssumptions) {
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
      await loadWorkspace(true);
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
      onChartModeChange(mode) {
        state.monChartMode = mode;
        const len =
          mode === "daily"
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
        document.getElementById("btn-close-mon-drawer")?.focus();
      },
      onCloseInvoiceDrawer() {
        state.monDrawerOpen = false;
        if (!syncMonitoringDrawerDom(state)) {
          render();
        }
        restoreMonitoringDrawerFocus();
      },
      onChangeKpiSlots: handleChangeKpiSlots,
    });
    return;
  }

  if (state.activeTab === "analyst") {
    renderAnalystView(slot, state, analystHandlers);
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
        await loadWorkspace(true);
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
  });
}

function render(): void {
  const animateEnter = Boolean(state.session) && lastRenderedTab !== state.activeTab;
  lastRenderedTab = state.session ? state.activeTab : null;
  renderAppShell(rootEl, state, shellHandlers, renderWorkspace, animateEnter);
}

document.addEventListener("click", (e) => {
  if (!state.unitPopoverOpen) return;
  const wrap = document.getElementById("unit-menu-wrap");
  if (wrap && !wrap.contains(e.target as Node)) {
    state.unitPopoverOpen = false;
    syncUnitPopoverDom(false);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (state.unitPopoverOpen) {
    shellHandlers.onToggleUnitPopover(false);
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
  if (state.mobileSheetOpen) {
    shellHandlers.onToggleMobileSheet(false);
  }
});

window.addEventListener("afterprint", () => {
  clearPrintFitStyles();
});

syncPrintOrientationStyle(state.printOrientation);
render();
