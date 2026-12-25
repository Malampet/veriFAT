import type {
  CorrectionItem,
  EntityContextNoteCreateRequest,
  EntityContextNoteType,
  EntityContextNoteUpdateRequest,
  FindingCandidate,
  FindingPriority,
  PeriodProgressMeta,
  ReportRow,
  ReportSection,
  SectionKey,
} from "../api/types";
import {
  CHEVRON_TOGGLE_SVG,
  bindContextSummaryCard,
  renderContextSummaryCardHtml,
  type ContextSummaryHandlers,
} from "../components/context_summary_card";
import { bindDrilldownDrawer, renderDrilldownDrawerHtml } from "../components/drilldown_drawer";
import { renderAnalystSkeleton } from "../components/skeleton";
import type { AnalystSubTab, AppState, ComparatorKey, OpenPeriodBasis } from "../state";
import { hasPerm } from "../state";
import { esc, fmtCompactPercent, fmtDateId, fmtMoney, fmtValue, isHigherBetter, parseNumeric, versusClass } from "../utils/format";
import { type ChecksHandlers, renderChecksSection } from "./checks";
import { type SimulationHandlers, renderSimulationSection } from "./simulation";

export interface AnalystHandlers extends SimulationHandlers, ChecksHandlers, ContextSummaryHandlers {
  onReloadWorkspace: (forceDiscard?: boolean) => Promise<void>;
  onSelectSubTab: (sub: AnalystSubTab) => void;
  onSelectComparator: (cmp: ComparatorKey) => void;
  onSelectOpenPeriodBasis?: (basis: OpenPeriodBasis) => void;
  onSelectRow: (rowKey: string) => void;
  onOpenAnalystDrawer: () => void;
  onCloseAnalystDrawer: () => void;
  onSelectLedgerIdx: (idx: number) => void;
  onUpdateRowNote: (section: SectionKey, rowKey: string, text: string) => void;
  onUpdateGeneralNotes: (text: string) => void;
  onAddCorrection: (item: CorrectionItem) => void;
  onRemoveCorrection: (index: number) => void;
  onUpdateCandidate: (section: SectionKey, idx: number, patch: Partial<FindingCandidate>) => void;
  onAnalyzeFindings: (section: SectionKey | null) => Promise<void>;
  onSaveDraft: () => Promise<void>;
  onOpenDrilldown?: (accountKey: string) => Promise<void>;
  onCloseDrilldown?: () => void;
  onUpdateCloseStep?: (targetEntity: string, stepKey: string, nextStatus: "pending" | "done") => Promise<void>;
  onToggleCloseChecklist?: (collapsed: boolean) => void;
  onInvestigateAnomaly?: () => Promise<void>;
  onCloseInvestigation?: () => void;
  onToggleEntityNotes?: (collapsed: boolean) => void;
  onReloadEntityNotes?: () => Promise<void>;
  onStartEditEntityNote?: (noteId: string | null) => void;
  onCreateEntityNote?: (payload: EntityContextNoteCreateRequest) => Promise<void>;
  onUpdateEntityNote?: (noteId: string, payload: EntityContextNoteUpdateRequest) => Promise<void>;
  onDeleteEntityNote?: (noteId: string) => Promise<void>;
}

const NOTE_TYPE_LABELS: Record<EntityContextNoteType, string> = {
  operational: "Operasional",
  variance: "Varians",
  policy: "Kebijakan Unit",
  event: "Kejadian Khusus",
};

const INVESTIGATION_TOOL_LABELS: Record<string, string> = {
  get_financial_statement_summary: "Ringkasan 5 Laporan",
  get_variance_findings: "Temuan Varians",
  get_account_drilldown_lines: "Rincian Jurnal Akun",
  get_cash_and_payables_status: "Kas & Utang Pemasok",
  get_ar_and_bank_recon_status: "Piutang & Rekonsiliasi Bank",
  get_entity_context_packet: "Konteks Entitas",
  compute_financial_metrics: "Kalkulator Metrik Decimal",
  compare_entities_metrics: "Bandingkan Antarunit",
  get_multi_period_trend: "Tren Multi-Periode",
  search_company_knowledge: "Pengetahuan Perusahaan",
};

function renderInvestigationPanelHtml(state: AppState): string {
  if (!state.investigatingAnomaly && !state.investigationResult && !state.investigationError) {
    return "";
  }

  if (state.investigatingAnomaly) {
    return `
      <article class="card investigation-card no-print" id="card-investigation-result" aria-busy="true" aria-live="polite">
        <div class="card-head">
          <div>
            <h2>Penelusuran Anomali</h2>
            <p class="subline">Membaca laporan Decimal, memeriksa varians utama, dan memverifikasi catatan unit.</p>
          </div>
          <span class="badge">Memproses...</span>
        </div>
        <div class="skel-stack" aria-hidden="true">
          <div class="skel skel-line w-85"></div>
          <div class="skel skel-line w-65"></div>
          <div class="skel skel-block"></div>
        </div>
      </article>
    `;
  }

  if (state.investigationError) {
    return `
      <article class="card investigation-card is-error no-print" id="card-investigation-result" role="alert">
        <div class="card-head">
          <div>
            <h2>Penelusuran Anomali Gagal</h2>
            <p class="subline">${esc(state.investigationError)}</p>
          </div>
          <div class="investigation-actions">
            <button type="button" class="btn btn-primary" id="btn-retry-investigation">Coba Lagi</button>
            <button type="button" class="btn" id="btn-close-investigation">Tutup</button>
          </div>
        </div>
      </article>
    `;
  }

  const res = state.investigationResult;
  if (!res) return "";

  const auditBadge =
    res.audit_status === "verified"
      ? `<span class="badge is-ok">Teraudit Decimal</span>`
      : `<span class="badge is-warn">${esc(res.audit_status || "Perlu Tinjauan")}</span>`;

  const toolsHtml =
    res.tools_called && res.tools_called.length > 0
      ? `<div class="investigation-tools" aria-label="Alat penelusuran yang dipanggil">
          <span class="investigation-tools-lbl">Alat dipanggil:</span>
          ${res.tools_called
            .map((t) => `<span class="badge is-accent">${esc(INVESTIGATION_TOOL_LABELS[t] ?? t.replace(/_/g, " "))}</span>`)
            .join("")}
        </div>`
      : "";

  const findingsHtml =
    res.findings_used && res.findings_used.length > 0
      ? `<div class="table-wrap" style="margin-top:10px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bagian & Pos</th>
                <th class="num">Nilai Aktual</th>
                <th class="num">Selisih (Rp)</th>
                <th class="num">Selisih (%)</th>
                <th>Penjelasan</th>
              </tr>
            </thead>
            <tbody>
              ${res.findings_used
                .map((f) => {
                  const dVal = parseNumeric(f.delta_idr);
                  const dPct = parseNumeric(f.delta_pct);
                  const ref = dVal !== null ? dVal : dPct;
                  const cls = ref !== null ? versusClass(ref, true, true) : "";
                  const deltaMoney = dVal !== null ? `${dVal > 0 ? "+" : ""}${fmtMoney(f.delta_idr)}` : "n.a.";
                  const deltaPct = dPct !== null ? fmtCompactPercent(dPct, true) : "n.a.";
                  return `
                    <tr>
                      <td>
                        <strong>${esc(f.label)}</strong>
                        <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${esc(f.section_key.replace(/_/g, " "))}</div>
                      </td>
                      <td class="num">${f.value_idr !== null ? esc(fmtMoney(f.value_idr)) : `<span class="val-na">n.a.</span>`}</td>
                      <td class="num ${dVal !== null ? cls : "val-na"}">${esc(deltaMoney)}</td>
                      <td class="num ${dPct !== null ? cls : "val-na"}">${esc(deltaPct)}</td>
                      <td>${esc(f.explanation)}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<p class="subline" style="margin-top:8px;">Tidak ada anomali signifikan yang tercatat pada periode ini.</p>`;

  const shaShort = res.source_sha256 ? res.source_sha256.slice(0, 8) : "";

  return `
    <article class="card investigation-card no-print" id="card-investigation-result" aria-labelledby="inv-result-title">
      <div class="card-head">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
            <h2 id="inv-result-title">Hasil Penelusuran Anomali</h2>
            ${auditBadge}
            ${shaShort ? `<span class="badge tabular" title="Hash sumber ${esc(res.source_sha256 ?? "")}">SHA-256: ${esc(shaShort)}</span>` : ""}
          </div>
          <p class="subline">Periode ${esc(res.period_id)} | Mode: ${esc(res.llm_mode || "deterministic")}</p>
        </div>
        <div class="investigation-actions">
          <button type="button" class="btn" id="btn-retry-investigation">Muat Ulang</button>
          <button type="button" class="btn" id="btn-close-investigation">Tutup</button>
        </div>
      </div>
      <p class="investigation-summary tabular">${esc(res.summary_text)}</p>
      ${toolsHtml}
      ${findingsHtml}
    </article>
  `;
}

function bindInvestigationSlotEvents(host: HTMLElement, handlers: AnalystHandlers): void {
  host.querySelector("#btn-retry-investigation")?.addEventListener("click", () => {
    void handlers.onInvestigateAnomaly?.();
  });
  host.querySelector("#btn-close-investigation")?.addEventListener("click", () => {
    handlers.onCloseInvestigation?.();
  });
}

export function syncInvestigationSlotDom(state: AppState, handlers: AnalystHandlers): boolean {
  const host = document.getElementById("analyst-investigation-slot");
  const triggerBtn = document.getElementById("btn-investigate-anomaly") as HTMLButtonElement | null;
  if (triggerBtn) {
    triggerBtn.disabled = state.investigatingAnomaly;
    triggerBtn.textContent = state.investigatingAnomaly ? "Menelusuri..." : "Telusuri Anomali";
  }
  if (!host) return false;
  host.innerHTML = renderInvestigationPanelHtml(state);
  bindInvestigationSlotEvents(host, handlers);
  return true;
}

function renderEntityNotesCardHtml(state: AppState): string {
  const canEdit = hasPerm(state, "edit") && !state.session?.is_demo;
  const collapsed = state.entityNotesCollapsed;
  const notes = state.entityContextNotes;
  const editingNote = state.entityNoteEditingId
    ? notes.find((n) => n.note_id === state.entityNoteEditingId) ?? null
    : null;
  const activePeriod = /^\d{4}-\d{2}$/.test(state.period) ? state.period : "";
  const toggleLabel = collapsed ? "Buka Catatan Konteks Unit" : "Lipat Catatan Konteks Unit";

  const formHtml = canEdit
    ? `
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${esc(editingNote?.note_id ?? "")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${(Object.keys(NOTE_TYPE_LABELS) as EntityContextNoteType[])
                .map(
                  (k) =>
                    `<option value="${k}" ${(editingNote?.note_type ?? "operational") === k ? "selected" : ""}>${esc(NOTE_TYPE_LABELS[k])}</option>`,
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label for="en-period-id">Periode (Kosongkan untuk semua periode)</label>
            <input id="en-period-id" name="period_id" type="text" placeholder="YYYY-MM" pattern="^[1-9]\\d{3}-(0[1-9]|1[0-2])$" value="${esc(editingNote ? editingNote.period_id ?? "" : activePeriod)}">
          </div>
        </div>
        <div class="field" style="margin-top:10px;">
          <label for="en-content">Isi Catatan Konteks Unit</label>
          <textarea id="en-content" name="content" maxlength="2000" required placeholder="Contoh: Renovasi dapur pusat menyebabkan penutupan sementara 3 hari pada minggu kedua.">${esc(editingNote?.content ?? "")}</textarea>
        </div>
        <div class="entity-note-form-actions">
          ${editingNote ? `<button type="button" class="btn" id="btn-cancel-entity-note">Batal Ubah</button>` : ""}
          <button type="submit" class="btn btn-primary" id="btn-submit-entity-note" ${state.entityNotesSaving ? "disabled" : ""}>${state.entityNotesSaving ? "Menyimpan..." : editingNote ? "Simpan Perubahan" : "Tambah Catatan Unit"}</button>
        </div>
      </form>
    `
    : `<p class="subline" style="margin:0 0 12px;">Mode baca saja. Catatan konteks operasional hanya dapat ditambah atau diubah oleh operator berwenang di luar Mode Demo.</p>`;

  const listHtml = state.entityNotesLoading && notes.length === 0
    ? `<div class="skel-stack" aria-busy="true"><div class="skel skel-line w-85"></div><div class="skel skel-line w-65"></div></div>`
    : state.entityNotesError
      ? `<div class="feedback-banner is-error" role="alert"><span>${esc(state.entityNotesError)}</span><button type="button" class="btn" id="btn-reload-entity-notes">Muat Ulang</button></div>`
      : notes.length === 0
        ? `<div class="state-box"><p>Belum ada catatan konteks unit aktif untuk entitas dan periode ini.</p></div>`
        : `<div class="entity-notes-list">
            ${notes
              .map(
                (n) => `
                  <div class="entity-note-item" data-entity-note-id="${esc(n.note_id)}">
                    <div class="entity-note-item-head">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                        <span class="badge is-accent">${esc(NOTE_TYPE_LABELS[n.note_type] ?? n.note_type)}</span>
                        <span class="badge tabular">${n.period_id ? esc(n.period_id) : "Semua Periode"}</span>
                        ${!n.is_active ? `<span class="badge is-warn">Nonaktif</span>` : ""}
                      </div>
                      ${
                        canEdit
                          ? `<div class="entity-note-item-actions">
                              <button type="button" class="btn" data-edit-entity-note="${esc(n.note_id)}">Ubah</button>
                              <button type="button" class="btn admin-btn-danger" data-delete-entity-note="${esc(n.note_id)}">Hapus</button>
                            </div>`
                          : ""
                      }
                    </div>
                    <p class="entity-note-content">${esc(n.content)}</p>
                    <p class="subline" style="margin:4px 0 0; font-size:0.74rem;">Diperbarui oleh ${esc(n.updated_by)}</p>
                  </div>
                `,
              )
              .join("")}
          </div>`;

  return `
    <article class="card entity-notes-card no-print ${collapsed ? "is-collapsed" : ""}" id="card-entity-notes" style="margin-top:16px;" aria-labelledby="entity-notes-title">
      <div class="card-head">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
            <h2 id="entity-notes-title">Catatan Konteks Unit (Lapis 2)</h2>
            <span class="badge tabular">${notes.length} catatan</span>
          </div>
          <p class="subline">Catatan operasional dan kejadian khusus untuk memperkaya jawaban Asisten veriFAT dan Penelusuran Anomali.</p>
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-entity-notes"
          aria-expanded="${!collapsed}"
          aria-controls="entity-notes-body"
          aria-label="${toggleLabel}"
          title="${toggleLabel}"
        >
          ${CHEVRON_TOGGLE_SVG}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${collapsed}">
        <div class="collapse-panel-inner">
          ${formHtml}
          ${listHtml}
        </div>
      </div>
    </article>
  `;
}

function bindEntityNotesEvents(host: HTMLElement, state: AppState, handlers: AnalystHandlers): void {
  host.querySelector("#btn-toggle-entity-notes")?.addEventListener("click", () => {
    const next = !state.entityNotesCollapsed;
    if (handlers.onToggleEntityNotes) {
      handlers.onToggleEntityNotes(next);
    } else {
      state.entityNotesCollapsed = next;
      syncEntityNotesCollapseDom(next);
    }
  });

  host.querySelector("#btn-reload-entity-notes")?.addEventListener("click", () => {
    void handlers.onReloadEntityNotes?.();
  });

  host.querySelector("#btn-cancel-entity-note")?.addEventListener("click", () => {
    handlers.onStartEditEntityNote?.(null);
  });

  host.querySelectorAll<HTMLButtonElement>("[data-edit-entity-note]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nid = btn.dataset.editEntityNote ?? null;
      handlers.onStartEditEntityNote?.(nid);
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-delete-entity-note]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nid = btn.dataset.deleteEntityNote;
      if (nid) void handlers.onDeleteEntityNote?.(nid);
    });
  });

  const form = host.querySelector<HTMLFormElement>("#entity-note-form");
  form?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const content = String(fd.get("content") ?? "").trim();
    if (!content) return;
    const noteType = String(fd.get("note_type") ?? "operational") as EntityContextNoteType;
    const rawPeriod = String(fd.get("period_id") ?? "").trim();
    const periodId = rawPeriod ? rawPeriod : null;
    const editingId = form.dataset.editingId ?? "";
    if (editingId) {
      void handlers.onUpdateEntityNote?.(editingId, {
        note_type: noteType,
        period_id: periodId,
        content,
      });
    } else {
      void handlers.onCreateEntityNote?.({
        note_type: noteType,
        period_id: periodId,
        content,
        is_active: true,
      });
    }
  });
}

export function syncEntityNotesCollapseDom(collapsed: boolean): boolean {
  const card = document.getElementById("card-entity-notes");
  const btn = document.getElementById("btn-toggle-entity-notes");
  const body = document.getElementById("entity-notes-body");
  if (!card || !btn || !body) return false;
  card.classList.toggle("is-collapsed", collapsed);
  btn.setAttribute("aria-expanded", String(!collapsed));
  body.setAttribute("aria-hidden", String(collapsed));
  const label = collapsed ? "Buka Catatan Konteks Unit" : "Lipat Catatan Konteks Unit";
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", label);
  return true;
}

export function syncEntityNotesSlotDom(state: AppState, handlers: AnalystHandlers): boolean {
  const host = document.getElementById("analyst-entity-notes-slot");
  if (!host) return false;
  host.innerHTML = renderEntityNotesCardHtml(state);
  bindEntityNotesEvents(host, state, handlers);
  return true;
}

const REPORT_SECTION_TABS: Array<{ key: AnalystSubTab; label: string }> = [
  { key: "Laba_Rugi", label: "Laba Rugi" },
  { key: "Arus_Kas", label: "Arus Kas" },
  { key: "Neraca", label: "Neraca" },
  { key: "Pajak", label: "Pajak" },
  { key: "Proyeksi_Kas", label: "Proyeksi Kas" },
];

const NERACA_FALLBACK_LABELS: Record<string, string> = {
  "GRP-1110": "Kas dan Setara Kas",
  "GRP-1120": "Piutang Usaha",
  "GRP-1130": "Persediaan",
  "GRP-1100": "Total Aset Lancar",
  "GRP-1200": "Aset Tetap Neto",
  "GRP-1000": "Total Aset",
  "GRP-2110": "Utang Usaha",
  "GRP-2120": "Utang Pajak",
  "GRP-2100": "Total Liabilitas Lancar",
  "GRP-2200": "Utang Jangka Panjang",
  "GRP-2000": "Total Liabilitas",
  "GRP-3000": "Total Ekuitas",
  "GRP-2300": "Total Liabilitas dan Ekuitas",
  "BS-CASH": "Kas dan Setara Kas",
  "BS-AR": "Piutang Usaha",
  "BS-AR-EXT": "Piutang Usaha Eksternal",
  "BS-AR-IC": "Piutang Antarunit",
  "BS-INV": "Persediaan",
  "BS-PREPAID": "Biaya Dibayar di Muka",
  "BS-CA": "Total Aset Lancar",
  "BS-FA": "Aset Tetap Neto",
  "BS-NCA": "Total Aset Tidak Lancar",
  "BS-TA": "Total Aset",
  "BS-AP": "Utang Usaha",
  "BS-AP-EXT": "Utang Usaha Eksternal",
  "BS-AP-IC": "Utang Antarunit",
  "BS-TAX": "Utang Pajak",
  "BS-CL": "Total Liabilitas Lancar",
  "BS-LTD": "Utang Jangka Panjang",
  "BS-TL": "Total Liabilitas",
  "BS-EQ": "Total Ekuitas",
  "BS-RE": "Saldo Laba Ditahan",
  "BS-TLE": "Total Liabilitas dan Ekuitas",
  "GRP-3100": "Modal Disetor",
  "GRP-3200": "Saldo Laba",
};

export function resolveNeracaRowLabel(
  code: string,
  section: ReportSection | undefined,
  rowLabels?: Record<string, string>,
): string {
  if (rowLabels?.[code]) return rowLabels[code];
  const matched = section?.rows.find((r) => r.key === code);
  if (matched?.label) return matched.label;
  return NERACA_FALLBACK_LABELS[code] ?? code;
}

function ensureFourCandidates(list: FindingCandidate[] | undefined): FindingCandidate[] {
  const out: FindingCandidate[] = [];
  for (let i = 0; i < 4; i++) {
    const existing = list?.[i];
    out.push({
      selected: existing?.selected ?? false,
      priority: existing?.priority ?? "Pantau",
      topic: existing?.topic ?? "",
      finding: existing?.finding ?? "",
      recommendation: existing?.recommendation ?? "",
      pic_target: existing?.pic_target ?? "",
      evidence: existing?.evidence ?? "",
    });
  }
  return out;
}

function renderOpenPeriodBannerHtml(pp: PeriodProgressMeta | undefined): string {
  if (!pp || !pp.is_open) return "";
  const pct = Math.min(100, Math.max(0, Math.round((Number(pp.progress_ratio) || 0) * 100)));
  const asOfText = fmtDateId(pp.as_of);
  return `
    <div class="open-period-banner" id="analyst-open-period-banner" role="status">
      <div class="open-period-banner-main">
        <div class="open-period-banner-title">
          <span class="badge is-warn">Sementara (${esc(pp.mode)})</span>
          <span>Periode Belum Tutup Buku s.d. ${esc(asOfText)}</span>
        </div>
        <p class="open-period-banner-sub">${esc(pp.message || "Aktual berjalan dibandingkan secara adil dengan target pro-rata. Terbitan resmi terkunci hingga tutup buku.")}</p>
      </div>
      <div class="open-period-progress" aria-label="Progres hari periode berjalan">
        <div class="open-period-progress-meta">
          <span>${esc(pp.mode)} Berjalan</span>
          <span>${pp.elapsed_days}/${pp.total_days} hari (${pct}%)</span>
        </div>
        <div class="open-period-bar">
          <div class="open-period-bar-fill" style="width:${pct}%;"></div>
        </div>
      </div>
    </div>
  `;
}

function getColumnDefsForComparator(
  section: ReportSection,
  cmp: ComparatorKey,
  priorLabel: string,
  pp?: PeriodProgressMeta,
  openBasis: OpenPeriodBasis = "prorata",
): Array<{ key: string; label: string; isVersus: boolean; isPct?: boolean; pctUnitKey?: keyof ReportRow }> {
  const colMeta = new Map(section.columns.map((c) => [c.key, c]));
  const isVs = (key: string, fallback: boolean): boolean => colMeta.get(key)?.is_versus ?? fallback;
  const useProrata = Boolean(pp?.is_open && openBasis === "prorata");
  const modeTag = pp?.is_open ? ` (${pp.mode})` : "";

  if (section.key === "Ringkasan_Grup") {
    return [{ key: "value", label: "Nilai (Rp)", isVersus: false }];
  }

  if (cmp === "BvA") {
    if (useProrata) {
      return [
        { key: "value", label: `Aktual${modeTag}`, isVersus: isVs("value", false) },
        { key: "prorata_budget", label: "Anggaran Pro-Rata", isVersus: false },
        { key: "prorata_bva", label: "BvA Pro-Rata", isVersus: true },
        { key: "prorata_bva_pct", label: "BvA (%)", isVersus: true, isPct: true, pctUnitKey: "bva_pct_unit" },
        { key: "eac", label: "Estimasi Akhir (EAC)", isVersus: false },
      ];
    }
    return [
      { key: "value", label: `Aktual${modeTag}`, isVersus: isVs("value", false) },
      { key: "budget", label: "Anggaran", isVersus: isVs("budget", false) },
      { key: "delta", label: "BvA", isVersus: isVs("delta", true) },
      { key: "bva_pct", label: "BvA (%)", isVersus: isVs("bva_pct", true), isPct: true, pctUnitKey: "bva_pct_unit" },
    ];
  }
  if (cmp === "FvA") {
    if (useProrata) {
      return [
        { key: "value", label: `Aktual${modeTag}`, isVersus: isVs("value", false) },
        { key: "prorata_forecast", label: "Prakiraan Pro-Rata", isVersus: false },
        { key: "prorata_fva", label: "FvA Pro-Rata", isVersus: true },
        { key: "prorata_fva_pct", label: "FvA (%)", isVersus: true, isPct: true, pctUnitKey: "fva_pct_unit" },
        { key: "eac", label: "Estimasi Akhir (EAC)", isVersus: false },
      ];
    }
    return [
      { key: "value", label: `Aktual${modeTag}`, isVersus: isVs("value", false) },
      { key: "forecast", label: "Prakiraan", isVersus: isVs("forecast", false) },
      { key: "fva", label: "FvA", isVersus: isVs("fva", true) },
      { key: "fva_pct", label: "FvA (%)", isVersus: isVs("fva_pct", true), isPct: true, pctUnitKey: "fva_pct_unit" },
    ];
  }
  if (cmp === "Periode") {
    return [
      { key: "value", label: "Aktual", isVersus: isVs("value", false) },
      { key: "prior", label: priorLabel, isVersus: isVs("prior", false) },
      { key: "period_delta", label: "Delta", isVersus: isVs("period_delta", true) },
      { key: "period_delta_pct", label: "Delta (%)", isVersus: isVs("period_delta_pct", true), isPct: true },
    ];
  }
  if (cmp === "YoY") {
    return [
      { key: "value", label: "Aktual", isVersus: isVs("value", false) },
      { key: "prior_year", label: "Tahun Lalu", isVersus: isVs("prior_year", false) },
      { key: "yoy", label: "YoY", isVersus: isVs("yoy", true) },
      { key: "yoy_pct", label: "YoY (%)", isVersus: isVs("yoy_pct", true), isPct: true },
    ];
  }
  if (cmp === "YTD") {
    return [
      { key: "ytd_actual", label: "YTD Aktual", isVersus: isVs("ytd_actual", false) },
      { key: "ytd_budget", label: "YTD Anggaran", isVersus: isVs("ytd_budget", false) },
      { key: "ytd_bva", label: "YTD BvA", isVersus: isVs("ytd_bva", true) },
      { key: "ytd_yoy_pct", label: "YTD YoY (%)", isVersus: isVs("ytd_yoy_pct", true), isPct: true },
    ];
  }
  return [
    { key: "fy_estimate", label: "Estimasi FY", isVersus: isVs("fy_estimate", false) },
    { key: "fy_forecast", label: "Prakiraan FY Lalu", isVersus: isVs("fy_forecast", false) },
    { key: "fof", label: "FoF", isVersus: isVs("fof", true) },
    { key: "fof_pct", label: "FoF (%)", isVersus: isVs("fof_pct", true), isPct: true },
  ];
}

function renderStandardFatTable(
  section: ReportSection,
  state: AppState,
  priorLabel: string,
): string {
  const draft = state.draft;
  if (section.key === "Proyeksi_Kas" && section.period_ids && section.period_ids.length > 0) {
    const horizon = section.period_ids;
    const headers = horizon.map((pid) => `<th scope="col" class="num">${esc(pid)}</th>`).join("");
    const rowsHtml = section.rows
      .map((r) => {
        const isSel = state.analystDrawerOpen && r.key === state.selectedRowKey;
        const hasNote = Boolean(draft?.row_notes?.[section.key]?.[r.key]);
        const cells = horizon
          .map((_, i) => `<td class="num">${esc(fmtValue(r.series?.[i] ?? null, r.unit))}</td>`)
          .join("");
        const fof0 = r.fof_series?.[0] ?? null;
        const fofCls = versusClass(fof0, true, isHigherBetter(r));
        return `
          <tr class="${isSel ? "is-selected" : ""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${esc(r.key)}">
                <span class="row-btn-main">
                  <span>${esc(r.label)}</span>
                  <span class="row-sub">${esc(r.key)}${hasNote ? " | Ada catatan" : ""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${cells}
            <td class="num ${fofCls}">${esc(fmtValue(fof0, r.unit, true))}</td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${headers}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  const pp = state.workspace?.report.period_progress;
  const isOpenPeriod = Boolean(pp?.is_open);
  const cols = getColumnDefsForComparator(section, state.comparator, priorLabel, pp, state.openPeriodBasis);
  const neraca3p = section.key === "Neraca" ? state.workspace?.report.comparison?.neraca_3p : undefined;
  const hasFiling = section.key === "Pajak";

  const rowsHtml = section.rows
    .map((row) => {
      const isSel = state.analystDrawerOpen && row.key === state.selectedRowKey;
      const hasNote = Boolean(draft?.row_notes?.[section.key]?.[row.key]);
      const higherBetter = isHigherBetter(row);
      const isTotal =
        row.key.endsWith("-NI") ||
        row.key.endsWith("-GP") ||
        row.key.endsWith("-EBITDA") ||
        row.key === "BS-TA" ||
        row.key === "BS-TLE" ||
        row.key === "CF-END" ||
        row.key === "TX-TTC" ||
        row.key === "consolidated_revenue";

      const cells = cols
        .map((c) => {
          const rawVal = (row as unknown as Record<string, string | null | undefined>)[c.key] ?? null;
          let unit = row.unit;
          if (c.isPct) {
            const customUnit = c.pctUnitKey ? (row[c.pctUnitKey] as string | undefined) : undefined;
            unit = customUnit ?? (row.unit === "%" ? "poin persentase" : row.unit === "hari" ? "hari" : "%");
          }
          const cls = versusClass(rawVal, c.isVersus, higherBetter);
          const formatted = fmtValue(rawVal, unit, c.isVersus);
          return `<td class="num ${cls}">${esc(formatted)}</td>`;
        })
        .join("");

      const filingCell = hasFiling
        ? `<td>${row.filing_status ? `<span class="badge">${esc(row.filing_status)}</span>` : `<span class="val-na">n.a.</span>`}</td>`
        : "";

      return `
        <tr class="${isTotal ? "is-total " : ""}${isSel ? "is-selected" : ""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${esc(row.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${esc(row.label)}</span>
                  <span class="row-sub">${esc(row.key)}${hasNote ? " | Ada catatan" : ""}${isOpenPeriod && row.is_provisional_accrual ? `<span class="provisional-tag">Estimasi Sementara</span>` : ""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${
                section.key === "Laba_Rugi" || section.key === "Arus_Kas"
                  ? `<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${esc(row.key)}">Telusuri</button>`
                  : ""
              }
            </div>
          </th>
          ${cells}
          ${filingCell}
        </tr>
      `;
    })
    .join("");

  let neraca3pHtml = "";
  if (neraca3p && neraca3p.labels.length > 0) {
    const n3Rows = Object.entries(neraca3p.rows)
      .map(
        ([code, vals]) => `
        <tr class="${code === "GRP-1000" || code === "GRP-2000" || code === "GRP-3000" || code === "GRP-2300" || code === "BS-TA" || code === "BS-TLE" ? "is-total" : ""}">
          <th scope="row" class="sticky-col">${esc(resolveNeracaRowLabel(code, section, neraca3p.row_labels))}</th>
          ${vals.map((v) => `<td class="num ${v === null ? "val-na" : ""}">${esc(fmtMoney(v))}</td>`).join("")}
        </tr>
      `,
      )
      .join("");
    neraca3pHtml = `
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${neraca3p.labels.map((l) => `<th scope="col" class="num">${esc(l)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${n3Rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  return `
    <div class="table-scroll">
      <table aria-label="Tabel ${esc(section.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${cols.map((c) => `<th scope="col" class="num">${esc(c.label)}</th>`).join("")}
            ${hasFiling ? `<th scope="col">Status SPT</th>` : ""}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    ${neraca3pHtml}
  `;
}

function buildAnalystDrawerInnerHtml(
  section: ReportSection,
  state: AppState,
): string {
  const work = state.workspace;
  const draft = state.draft;
  if (!work || !draft) return "";

  const canEdit = hasPerm(state, "edit");
  const activeRow =
    section.rows.find((r) => r.key === state.selectedRowKey) ?? section.rows[0] ?? null;
  const activeRowKey = activeRow?.key ?? "";
  const rowNoteVal = activeRowKey ? draft.row_notes?.[section.key]?.[activeRowKey] ?? "" : "";

  const ledger = work.ledger ?? [];
  const ledgerIdx = Math.min(Math.max(0, state.selectedLedgerIdx), Math.max(0, ledger.length - 1));
  const curLedger = ledger[ledgerIdx] ?? null;

  return `
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${esc(activeRow?.label ?? "Inspektor Pos Akun")}</h2>
        ${activeRow ? `<span class="badge" style="margin-top:4px;">${esc(activeRow.key)}</span>` : ""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${
      activeRow
        ? `<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${esc(fmtValue(activeRow.value, activeRow.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${esc(fmtValue(activeRow.budget ?? null, activeRow.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${esc(activeRow.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${!canEdit ? "disabled" : ""}>${esc(rowNoteVal)}</textarea>
          </div>`
        : `<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>`
    }

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${
        ledger.length === 0
          ? `<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>`
          : `<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${ledger.map((l, i) => `<option value="${i}" ${i === ledgerIdx ? "selected" : ""}>${esc(l.label)} (${esc(l.account)} | ${esc(l.party)})</option>`).join("")}
              </select>
            </div>
            ${
              curLedger
                ? `<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${esc(fmtMoney(curLedger.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${esc(fmtMoney(curLedger.effective))}</strong></div>
                  </div>
                  ${
                    canEdit
                      ? `<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${esc(curLedger.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`
                      : ""
                  }`
                : ""
            }`
      }
      ${
        draft.corrections.length > 0
          ? `<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${draft.corrections.length}):</strong></p>
              ${draft.corrections
                .map(
                  (c, i) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${esc(c.account)}: <strong>${esc(fmtMoney(c.value))}</strong></span>
                    ${canEdit ? `<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${i}">Hapus</button>` : ""}
                  </div>`,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
  `;
}

function bindAnalystDrawerEvents(
  drawerEl: HTMLElement,
  section: ReportSection,
  state: AppState,
  handlers: AnalystHandlers,
): void {
  const activeRow =
    section.rows.find((r) => r.key === state.selectedRowKey) ?? section.rows[0] ?? null;
  const activeRowKey = activeRow?.key ?? "";
  const ledger = state.workspace?.ledger ?? [];
  const ledgerIdx = Math.min(Math.max(0, state.selectedLedgerIdx), Math.max(0, ledger.length - 1));
  const curLedger = ledger[ledgerIdx] ?? null;

  drawerEl.querySelector("#btn-close-analyst-drawer")?.addEventListener("click", () => handlers.onCloseAnalystDrawer());

  drawerEl.querySelector<HTMLTextAreaElement>("#inp-row-note")?.addEventListener("input", (e) => {
    if (activeRowKey) handlers.onUpdateRowNote(section.key, activeRowKey, (e.target as HTMLTextAreaElement).value);
  });

  drawerEl.querySelector<HTMLSelectElement>("#sel-ledger-row")?.addEventListener("change", (e) => {
    handlers.onSelectLedgerIdx(Number((e.target as HTMLSelectElement).value));
  });

  drawerEl.querySelector<HTMLFormElement>("#form-propose-corr")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!curLedger) return;
    const val = (drawerEl.querySelector<HTMLInputElement>("#corr-val")?.value ?? "").trim();
    const reason = (drawerEl.querySelector<HTMLInputElement>("#corr-reason")?.value ?? "").trim();
    const evidence = (drawerEl.querySelector<HTMLInputElement>("#corr-evidence")?.value ?? "").trim();
    if (!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(val) || !reason || !evidence) return;
    handlers.onAddCorrection({
      account: curLedger.account,
      party: curLedger.party,
      source: curLedger.source,
      effective: curLedger.effective,
      value: val,
      reason,
      evidence,
    });
  });

  drawerEl.querySelectorAll<HTMLButtonElement>("[data-del-corr]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onRemoveCorrection(Number(btn.dataset.delCorr ?? 0)));
  });
}

/**
 * Perbarui isi dan kelas laci inspeksi akun secara terarah tanpa merender ulang seluruh halaman,
 * agar transisi slide-over 200 ms berjalan mulus dan posisi scroll tabel tetap terjaga.
 */
export function syncAnalystDrawerDom(
  state: AppState,
  handlers: AnalystHandlers,
  updateContent = true,
): boolean {
  const drawer = document.getElementById("analyst-drawer");
  const backdrop = document.getElementById("analyst-drawer-backdrop");
  if (!drawer || !backdrop) return false;

  const work = state.workspace;
  const section =
    work?.report.sections.find((s) => s.key === state.analystSubTab) ?? work?.report.sections[0];
  if (updateContent && section) {
    drawer.innerHTML = buildAnalystDrawerInnerHtml(section, state);
    bindAnalystDrawerEvents(drawer, section, state, handlers);
  }

  drawer.classList.toggle("is-open", state.analystDrawerOpen);
  drawer.setAttribute("aria-hidden", String(!state.analystDrawerOpen));
  backdrop.classList.toggle("is-open", state.analystDrawerOpen);
  backdrop.setAttribute("aria-hidden", String(!state.analystDrawerOpen));

  document.querySelectorAll<HTMLButtonElement>("[data-select-row]").forEach((btn) => {
    const tr = btn.closest("tr");
    if (tr) {
      const isSel = state.analystDrawerOpen && btn.dataset.selectRow === state.selectedRowKey;
      tr.classList.toggle("is-selected", isSel);
    }
  });
  return true;
}

export function syncCloseChecklistCollapseDom(collapsed: boolean): boolean {
  const card = document.getElementById("card-close-checklist");
  const btn = document.getElementById("btn-toggle-close-checklist");
  const body = document.getElementById("close-checklist-body");
  if (!card || !btn || !body) return false;
  card.classList.toggle("is-collapsed", collapsed);
  btn.setAttribute("aria-expanded", String(!collapsed));
  body.setAttribute("aria-hidden", String(collapsed));
  const label = collapsed ? "Buka Daftar Periksa Tutup Buku" : "Lipat Daftar Periksa Tutup Buku";
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", label);
  return true;
}

export function syncContextSummarySlotDom(state: AppState, handlers: AnalystHandlers): boolean {
  const host = document.getElementById("analyst-ctx-summary-slot");
  const work = state.workspace;
  if (!host || !work) return false;
  const section = work.report.sections.find((s) => s.key === state.analystSubTab);
  if (!section) return false;
  host.innerHTML = renderContextSummaryCardHtml(state, section.title);
  bindContextSummaryCard(host, state, handlers);
  return true;
}

function replayMotionClass(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function syncAnalystComparatorDom(state: AppState, handlers: AnalystHandlers): boolean {
  const stage = document.getElementById("analyst-table-stage");
  const work = state.workspace;
  if (!stage || !work) return false;
  const section =
    work.report.sections.find((s) => s.key === state.analystSubTab) ?? work.report.sections[0];
  if (!section) return false;
  const priorLabel = work.report.comparison?.flow_prior_label ?? "Periode Lalu";

  document.querySelectorAll<HTMLButtonElement>("[data-cmp]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.cmp === state.comparator));
  });

  const basisWrap = document.getElementById("open-period-basis-wrap");
  if (basisWrap) {
    const showBasis =
      Boolean(work.report.period_progress?.is_open) &&
      (state.comparator === "BvA" || state.comparator === "FvA");
    basisWrap.style.display = showBasis ? "" : "none";
  }
  document.querySelectorAll<HTMLButtonElement>("[data-open-basis]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.openBasis === state.openPeriodBasis));
  });

  stage.innerHTML = renderStandardFatTable(section, state, priorLabel);
  replayMotionClass(stage, "is-table-swap");

  stage.querySelectorAll<HTMLButtonElement>("[data-select-row]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rk = btn.dataset.selectRow;
      if (rk) handlers.onSelectRow(rk);
    });
  });

  bindDrilldownDrawer(stage, handlers.onOpenDrilldown, handlers.onCloseDrilldown);

  const activeCmpBtn = document.querySelector<HTMLButtonElement>('[data-cmp][aria-pressed="true"]');
  if (activeCmpBtn && typeof activeCmpBtn.scrollIntoView === "function") {
    activeCmpBtn.scrollIntoView({ inline: "nearest", block: "nearest" });
  }
  return true;
}

const ANALYST_VALUE_LABELS: Record<string, string> = {
  net_revenue: "Pendapatan Bersih",
  variable_cost: "Biaya Variabel (HPP)",
  fixed_operating_cost: "Beban Operasional Tetap",
  linear_trend: "Tren Linier",
  ets_damped: "Pemulusan Eksponensial",
  holt_winters: "Holt-Winters",
  moving_average: "Rata-rata Bergerak",
  base: "Dasar",
  upside: "Optimistis",
  downside: "Konservatif",
  matched: "Cocok (Rp 0)",
  mismatch: "Selisih",
  fnb_hospitality: "Kuliner & Perhotelan",
  retail_trading: "Perdagangan Ritel",
  services_b2b: "Jasa B2B",
  logistics_distribution: "Logistik & Distribusi",
  property_leasing: "Properti & Sewa",
  manufacturing_light: "Manufaktur Ringan",
  agriculture_processing: "Agribisnis & Olahan",
  digital_commerce: "Niaga Digital",
  healthcare_clinic: "Kesehatan & Klinik",
  other_sector: "Sektor Lainnya",
};

export function formatAnalystCell(
  rawCell: string | null,
  colHeader: string,
  colIdx: number,
  columns: string[],
  row: Array<string | null>,
): string {
  if (rawCell === null || rawCell === "") return "n.a.";
  const mapped = ANALYST_VALUE_LABELS[rawCell];
  if (mapped) return mapped;

  const hasUnitCol = columns[2] === "Satuan";
  const unitTag = hasUnitCol ? (row[2] ?? "") : "";
  const isRpCol = /\(Rp\)/i.test(colHeader) || (hasUnitCol && unitTag === "Rp" && colIdx >= 3);
  if (isRpCol) {
    return fmtMoney(rawCell);
  }
  const isPctCol = /\(%\)|poin persentase/i.test(colHeader);
  if (isPctCol) {
    return fmtCompactPercent(rawCell);
  }
  const isDaysHeader = /\(hari\)/i.test(colHeader);
  if (isDaysHeader || (hasUnitCol && unitTag === "hari" && colIdx >= 3)) {
    const n = parseNumeric(rawCell);
    if (n !== null) {
      const formatted = n.toFixed(1).replace(".", ",");
      return isDaysHeader ? `${formatted} hari` : formatted;
    }
  }
  if (colHeader === "R2") {
    const n = parseNumeric(rawCell);
    if (n !== null) return n.toFixed(4).replace(".", ",");
  }
  return rawCell;
}

function renderAnalystBodySlot(
  bodySlot: HTMLElement,
  state: AppState,
  handlers: AnalystHandlers,
  animate = false,
): void {
  const work = state.workspace;
  const draft = state.draft;
  if (!work || !draft) return;

  const canEdit = hasPerm(state, "edit");
  if (animate) {
    replayMotionClass(bodySlot, "is-tab-swap");
  }

  if (state.analystSubTab === "Simulasi") {
    renderSimulationSection(bodySlot, state, handlers);
    return;
  }

  if (state.analystSubTab === "Pemeriksaan") {
    renderChecksSection(bodySlot, state, handlers);
    return;
  }

  if (state.analystSubTab === "Analisis_Pendukung") {
    const tables = work.report.analyst_tables ?? [];
    if (tables.length === 0) {
      bodySlot.innerHTML = `<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>`;
      return;
    }
    bodySlot.innerHTML = tables
      .map(
        (tbl) => `
        <article class="card">
          <div class="card-head"><h2>${esc(tbl.title)}</h2></div>
          ${
            tbl.rows.length === 0
              ? `<p class="subline">Belum ada data untuk tabel ini.</p>`
              : `<div class="table-scroll">
                  <table aria-label="${esc(tbl.title)}">
                    <thead><tr>${tbl.columns.map((c, idx) => `<th scope="col" class="${idx > 1 ? "num" : ""}">${esc(c)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${tbl.rows
                        .map(
                          (r) =>
                            `<tr>${r
                              .map((cell, idx) => {
                                const text = formatAnalystCell(cell, tbl.columns[idx] ?? "", idx, tbl.columns, r);
                                const naCls = text === "n.a." ? "val-na" : "";
                                return idx === 0
                                  ? `<th scope="row">${esc(text)}</th>`
                                  : `<td class="${idx > 1 ? "num " : ""}${naCls}">${esc(text)}</td>`;
                              })
                              .join("")}</tr>`,
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </article>
      `,
      )
      .join("");
    return;
  }

  const section =
    work.report.sections.find((s) => s.key === state.analystSubTab) ?? work.report.sections[0];
  if (!section) {
    bodySlot.innerHTML = `<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>`;
    return;
  }

  const priorShort =
    work.report.comparison?.flow_prior_short ?? (state.cycle === "quarterly" ? "QoQ" : state.cycle === "annual" ? "YoY" : "MoM");
  const priorLabel = work.report.comparison?.flow_prior_label ?? "Periode Lalu";
  const hasFof = section.columns.some((c) => c.key === "fof");
  const cmpButtons: Array<{ key: ComparatorKey; label: string }> = [
    { key: "BvA", label: "BvA" },
    { key: "FvA", label: "FvA" },
    { key: "Periode", label: priorShort },
    { key: "YoY", label: "YoY" },
    { key: "YTD", label: "YTD" },
    ...(hasFof ? [{ key: "FoF" as ComparatorKey, label: "FoF" }] : []),
  ];

  const showCmpSelector = section.key !== "Proyeksi_Kas" && section.key !== "Ringkasan_Grup";
  const candidates = ensureFourCandidates(draft.findings?.[section.key]);
  const selectedCount = candidates.filter((c) => c.selected).length;
  const evidenceOptions = section.rows
    .filter((r) => r.value !== null && r.value !== "n.a.")
    .map((r) => ({ key: r.key, label: `${r.label} (${fmtValue(r.value, r.unit)})` }));
  const isAnalyzingAny = state.analyzingFindings || state.analyzingAllFindings;

  const pp = work.report.period_progress;
  const isOpenPeriod = Boolean(pp?.is_open);
  const isPnlCashOnlyBranch =
    work.report.reporting_scope === "pnl_cash_only" &&
    (section.key === "Neraca" || section.key === "Pajak");
  const showOpenBasisToggle =
    !isPnlCashOnlyBranch && showCmpSelector && isOpenPeriod && (state.comparator === "BvA" || state.comparator === "FvA");

  const tableStageInnerHtml = isPnlCashOnlyBranch
    ? `<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${work.report.parent_entity_name ? ` (${esc(work.report.parent_entity_name)})` : ""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${section.key === "Neraca" ? "Neraca" : "estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`
    : renderStandardFatTable(section, state, priorLabel);

  bodySlot.innerHTML = `
    <div id="analyst-ctx-summary-slot">${renderContextSummaryCardHtml(state, section.title)}</div>
    ${renderOpenPeriodBannerHtml(pp)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${esc(section.title)}</h2>
          <p class="subline">${isPnlCashOnlyBranch ? "Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas." : "Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${
          showCmpSelector && !isPnlCashOnlyBranch
            ? `<div class="analyst-cmp-controls">
                ${
                  isOpenPeriod
                    ? `<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${showOpenBasisToggle ? "" : "display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${state.openPeriodBasis === "prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${state.openPeriodBasis === "full"}">Periode Penuh</button>
                      </div>`
                    : ""
                }
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${cmpButtons
                      .map(
                        (b) =>
                          `<button type="button" class="seg-btn" data-cmp="${b.key}" aria-pressed="${state.comparator === b.key}">${esc(b.label)}</button>`,
                      )
                      .join("")}
                  </div>
                </div>
              </div>`
            : ""
        }
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${tableStageInnerHtml}
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Catatan Kerja Internal Operator</h2>
          <p class="subline">Catatan kerja internal tersimpan pada draf analis dan tidak ikut terbit ke Laporan Resmi Direksi.</p>
        </div>
      </div>
      <div class="field">
        <label for="inp-general-notes">Catatan Internal Periode</label>
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${!canEdit ? "disabled" : ""}>${esc(draft.notes)}</textarea>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${esc(section.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${selectedCount >= 1 && selectedCount <= 3 ? "is-ok" : "is-warn"}">${selectedCount} dari 4 dipilih</span>
          ${
            canEdit
              ? `<button type="button" class="btn btn-primary" id="btn-analyze-section" ${isAnalyzingAny ? "disabled" : ""}>${state.analyzingFindings ? "Menyusun 4 Kandidat..." : "Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${isAnalyzingAny ? "disabled" : ""}>${state.analyzingAllFindings ? "Menyusun Semua Laporan..." : "Isi Semua 5 Laporan"}</button>`
              : ""
          }
        </div>
      </div>
      <div class="curation-grid">
        ${candidates
          .map(
            (cand, idx) => `
          <div class="cur-card ${cand.selected ? "is-picked" : ""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${idx}" ${cand.selected ? "checked" : ""} ${!canEdit ? "disabled" : ""}>
                <span>Kandidat ${idx + 1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${idx + 1}" data-cand-prio="${idx}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${!canEdit ? "disabled" : ""}>
                ${(["Tinggi", "Sedang", "Pantau"] as FindingPriority[]).map((p) => `<option value="${p}" ${cand.priority === p ? "selected" : ""}>${p}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${idx}">Topik</label>
              <input id="cand-topic-${idx}" type="text" maxlength="60" data-cand-field="${idx}:topic" value="${esc(cand.topic)}" placeholder="Judul singkat temuan" ${!canEdit ? "disabled" : ""}>
            </div>
            <div class="field">
              <label for="cand-finding-${idx}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${idx}" maxlength="260" data-cand-field="${idx}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${!canEdit ? "disabled" : ""}>${esc(cand.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${idx}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${idx}" maxlength="240" data-cand-field="${idx}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${!canEdit ? "disabled" : ""}>${esc(cand.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${idx}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${idx}" type="text" maxlength="60" data-cand-field="${idx}:pic_target" value="${esc(cand.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${!canEdit ? "disabled" : ""}>
              </div>
              <div class="field">
                <label for="cand-ev-${idx}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${idx}" data-cand-ev="${idx}" ${!canEdit ? "disabled" : ""}>
                  <option value="">Pilih baris angka...</option>
                  ${evidenceOptions.map((o) => `<option value="${esc(o.key)}" ${cand.evidence === o.key ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>
        `,
          )
          .join("")}
      </div>
    </article>

    <div class="drawer-backdrop ${state.analystDrawerOpen ? "is-open" : ""}" id="analyst-drawer-backdrop" aria-hidden="${!state.analystDrawerOpen}"></div>
    <aside
      class="drawer-panel ${state.analystDrawerOpen ? "is-open" : ""}"
      id="analyst-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyst-drawer-title"
      aria-hidden="${!state.analystDrawerOpen}"
    >
      ${buildAnalystDrawerInnerHtml(section, state)}
    </aside>
  `;

  bindContextSummaryCard(bodySlot, state, handlers);

  bodySlot.querySelectorAll<HTMLButtonElement>("[data-cmp]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSelectComparator(btn.dataset.cmp as ComparatorKey));
  });

  bodySlot.querySelectorAll<HTMLButtonElement>("[data-open-basis]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextBasis = btn.dataset.openBasis as OpenPeriodBasis;
      if (!nextBasis) return;
      if (handlers.onSelectOpenPeriodBasis) {
        handlers.onSelectOpenPeriodBasis(nextBasis);
      } else {
        state.openPeriodBasis = nextBasis;
        syncAnalystComparatorDom(state, handlers);
      }
    });
  });

  bindDrilldownDrawer(bodySlot, handlers.onOpenDrilldown, handlers.onCloseDrilldown);

  const activeCmpBtn = bodySlot.querySelector<HTMLButtonElement>('[data-cmp][aria-pressed="true"]');
  if (activeCmpBtn && typeof activeCmpBtn.scrollIntoView === "function") {
    activeCmpBtn.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  bodySlot.querySelectorAll<HTMLButtonElement>("[data-select-row]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rk = btn.dataset.selectRow;
      if (rk) handlers.onSelectRow(rk);
    });
  });

  const drawerEl = bodySlot.querySelector<HTMLElement>("#analyst-drawer");
  if (drawerEl) {
    bindAnalystDrawerEvents(drawerEl, section, state, handlers);
  }
  bodySlot.querySelector("#analyst-drawer-backdrop")?.addEventListener("click", () => handlers.onCloseAnalystDrawer());

  bodySlot.querySelector<HTMLTextAreaElement>("#inp-general-notes")?.addEventListener("input", (e) => {
    handlers.onUpdateGeneralNotes((e.target as HTMLTextAreaElement).value);
  });

  bodySlot.querySelector("#btn-analyze-section")?.addEventListener("click", () => {
    void handlers.onAnalyzeFindings(section.key);
  });
  bodySlot.querySelector("#btn-analyze-all")?.addEventListener("click", () => {
    void handlers.onAnalyzeFindings(null);
  });

  bodySlot.querySelectorAll<HTMLInputElement>("[data-cand-sel]").forEach((cb) => {
    cb.addEventListener("change", () => {
      handlers.onUpdateCandidate(section.key, Number(cb.dataset.candSel ?? 0), { selected: cb.checked });
    });
  });

  bodySlot.querySelectorAll<HTMLSelectElement>("[data-cand-prio]").forEach((sel) => {
    sel.addEventListener("change", () => {
      handlers.onUpdateCandidate(section.key, Number(sel.dataset.candPrio ?? 0), {
        priority: sel.value as FindingPriority,
      });
    });
  });

  bodySlot.querySelectorAll<HTMLSelectElement>("[data-cand-ev]").forEach((sel) => {
    sel.addEventListener("change", () => {
      handlers.onUpdateCandidate(section.key, Number(sel.dataset.candEv ?? 0), { evidence: sel.value });
    });
  });

  bodySlot.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-cand-field]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const [idxStr, field] = (inp.dataset.candField ?? "").split(":");
      handlers.onUpdateCandidate(section.key, Number(idxStr), { [field]: inp.value });
    });
  });
}

export function syncAnalystSubTabDom(state: AppState, handlers: AnalystHandlers): boolean {
  const bodySlot = document.getElementById("analyst-body-slot");
  if (!bodySlot || !state.workspace || !state.draft) return false;

  document.querySelectorAll<HTMLButtonElement>("[data-an-sub]").forEach((btn) => {
    const active = btn.dataset.anSub === state.analystSubTab;
    btn.setAttribute("aria-selected", String(active));
    if (active && typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  });

  const isFatTableTab =
    state.analystSubTab !== "Simulasi" &&
    state.analystSubTab !== "Pemeriksaan" &&
    state.analystSubTab !== "Analisis_Pendukung";
  const drawerBtn = document.getElementById("btn-open-analyst-drawer");
  if (drawerBtn) {
    drawerBtn.style.display = isFatTableTab ? "" : "none";
  }

  renderAnalystBodySlot(bodySlot, state, handlers, true);
  return true;
}

export function renderAnalystView(
  slot: HTMLElement,
  state: AppState,
  handlers: AnalystHandlers,
): void {
  if (state.workLoading && !state.workspace) {
    slot.innerHTML = renderAnalystSkeleton();
    return;
  }

  if (state.workError && !state.workspace) {
    slot.innerHTML = `
      <div class="state-box" role="alert">
        <p>${esc(state.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `;
    slot.querySelector("#btn-work-retry")?.addEventListener("click", () => void handlers.onReloadWorkspace(false));
    return;
  }

  const work = state.workspace;
  const draft = state.draft;
  if (!work || !draft) {
    slot.innerHTML = `<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>`;
    return;
  }

  const canEdit = hasPerm(state, "edit");
  const hasGroupSummary = work.report.sections.some((s) => s.key === "Ringkasan_Grup");
  const isBranchParentMatrix = Boolean(work.report.has_children && !hasGroupSummary);
  const subTabs: Array<{ key: AnalystSubTab; label: string }> = [
    ...(hasGroupSummary
      ? [{ key: "Ringkasan_Grup" as AnalystSubTab, label: isBranchParentMatrix ? "Kontribusi Cabang" : "Ringkasan Grup" }]
      : []),
    ...REPORT_SECTION_TABS,
    { key: "Analisis_Pendukung", label: "Analisis Pendukung" },
    { key: "Simulasi", label: "Simulasi What-If" },
    { key: "Pemeriksaan", label: "Rekonsiliasi Laporan" },
  ];

  const isFatTableTab =
    state.analystSubTab !== "Simulasi" &&
    state.analystSubTab !== "Pemeriksaan" &&
    state.analystSubTab !== "Analisis_Pendukung";

  const conflictHtml = state.conflict409
    ? `<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${esc(state.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`
    : "";

  const statusBadge =
    work.report.status === "ready"
      ? `<span class="badge is-ok">Siap</span>`
      : work.report.status === "blocked_mismatch"
        ? `<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>`
        : `<span class="badge is-warn">Data Belum Lengkap</span>`;

  const actionToolbar = `
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${work.revision}</span>
          ${statusBadge}
          ${work.report.reporting_scope === "pnl_cash_only" ? `<span class="badge" id="badge-scope-pnl-cash">Cakupan: Laba Rugi dan Kas</span>` : ""}
          ${work.report.has_children ? `<span class="badge is-accent" id="badge-unit-subconsol">Sub-Konsolidasi Unit</span>` : ""}
          ${state.draftDirty ? `<span class="badge is-warn">Belum tersimpan</span>` : `<span class="badge">Tersimpan</span>`}
          ${!canEdit ? `<span class="badge">Mode Baca Saja</span>` : ""}
        </div>
        <div class="analyst-toolbar-actions">
          ${canEdit ? `<button type="button" class="btn btn-primary" id="btn-save-draft" ${Boolean(state.conflict409) ? "disabled" : ""}>Simpan Draf</button>` : ""}
          <button type="button" class="btn btn-soft" id="btn-investigate-anomaly" ${state.investigatingAnomaly ? "disabled aria-busy=\"true\"" : ""}>${state.investigatingAnomaly ? "Menelusuri..." : "Telusuri Anomali"}</button>
          <button type="button" class="btn" id="btn-open-analyst-drawer" style="${isFatTableTab ? "" : "display:none;"}">Inspeksi</button>
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `;

  const subTabsHtml = `
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${subTabs
          .map(
            (t) =>
              `<button type="button" role="tab" class="seg-btn" data-an-sub="${t.key}" aria-selected="${state.analystSubTab === t.key}">${esc(t.label)}</button>`,
          )
          .join("")}
      </div>
    </div>
  `;

  const closeBoardHtml = (() => {
    const cc = state.closeChecklist;
    if (!cc || cc.units.length === 0) return "";
    const canApproveClose = hasPerm(state, "approve") && !state.session?.is_demo;
    const ccCollapsed = state.closeChecklistCollapsed;
    const ccToggleLabel = ccCollapsed ? "Buka Daftar Periksa Tutup Buku" : "Lipat Daftar Periksa Tutup Buku";
    return `
      <article class="card close-checklist-card ${ccCollapsed ? "is-collapsed" : ""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${esc(cc.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${cc.group_ready ? "is-ok" : "is-warn"}">${cc.group_ready ? "Siap Konsolidasi Grup" : `Menunggu ${cc.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!ccCollapsed}"
              aria-controls="close-checklist-body"
              aria-label="${ccToggleLabel}"
              title="${ccToggleLabel}"
            >
              ${CHEVRON_TOGGLE_SVG}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${ccCollapsed}">
          <div class="collapse-panel-inner">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Unit Bisnis</th>
                    <th>1. Unggah Aktual</th>
                    <th>2. Rekonsiliasi</th>
                    <th>3. Tinjau Analis</th>
                    <th>4. Siap Konsolidasi</th>
                  </tr>
                </thead>
                <tbody>
                  ${cc.units
                    .map(
                      (u) => `
                    <tr>
                      <td><strong>${esc(u.entity_name)}</strong></td>
                      ${u.steps
                        .map((st) => {
                          const cls = st.status === "done" ? "is-ok" : st.status === "blocked" ? "is-danger" : "is-warn";
                          const lbl = st.status === "done" ? "Selesai" : st.status === "blocked" ? "Tertahan" : "Menunggu";
                          if (!st.is_auto && canApproveClose) {
                            const next = st.status === "done" ? "pending" : "done";
                            return `<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${esc(u.entity_id)}" data-close-step="${esc(st.step_key)}" data-close-next="${next}"><span class="badge ${cls}" style="border:none; padding:0;">${lbl}</span></button></td>`;
                          }
                          return `<td><span class="badge ${cls}">${lbl}</span></td>`;
                        })
                        .join("")}
                    </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `;
  })();

  slot.innerHTML = `
    ${conflictHtml}
    ${closeBoardHtml}
    ${actionToolbar}
    <div id="analyst-investigation-slot">${renderInvestigationPanelHtml(state)}</div>
    ${subTabsHtml}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${renderEntityNotesCardHtml(state)}</div>
    ${renderDrilldownDrawerHtml(state)}
  `;

  slot.querySelector("#btn-toggle-close-checklist")?.addEventListener("click", () => {
    const next = !state.closeChecklistCollapsed;
    if (handlers.onToggleCloseChecklist) {
      handlers.onToggleCloseChecklist(next);
    } else {
      state.closeChecklistCollapsed = next;
      syncCloseChecklistCollapseDom(next);
    }
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-close-ent]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ent = btn.dataset.closeEnt;
      const step = btn.dataset.closeStep;
      const next = btn.dataset.closeNext as "pending" | "done";
      if (ent && step && next && handlers.onUpdateCloseStep) {
        void handlers.onUpdateCloseStep(ent, step, next);
      }
    });
  });

  slot.querySelector("#btn-save-draft")?.addEventListener("click", () => void handlers.onSaveDraft());
  slot.querySelector("#btn-investigate-anomaly")?.addEventListener("click", () => {
    if (state.investigatingAnomaly) return;
    void handlers.onInvestigateAnomaly?.();
  });
  slot.querySelector("#btn-reload-work")?.addEventListener("click", () => void handlers.onReloadWorkspace(false));
  slot.querySelector("#btn-reload-conflict")?.addEventListener("click", () => void handlers.onReloadWorkspace(true));
  slot.querySelector("#btn-open-analyst-drawer")?.addEventListener("click", () => handlers.onOpenAnalystDrawer());
  slot.querySelectorAll<HTMLButtonElement>("[data-an-sub]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSelectSubTab(btn.dataset.anSub as AnalystSubTab));
  });

  const invSlot = slot.querySelector<HTMLElement>("#analyst-investigation-slot");
  if (invSlot) {
    bindInvestigationSlotEvents(invSlot, handlers);
  }

  const notesSlot = slot.querySelector<HTMLElement>("#analyst-entity-notes-slot");
  if (notesSlot) {
    bindEntityNotesEvents(notesSlot, state, handlers);
  }

  const activeSubBtn = slot.querySelector<HTMLButtonElement>('[data-an-sub][aria-selected="true"]');
  if (activeSubBtn && typeof activeSubBtn.scrollIntoView === "function") {
    activeSubBtn.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  const bodySlot = slot.querySelector<HTMLElement>("#analyst-body-slot");
  if (!bodySlot) return;

  renderAnalystBodySlot(bodySlot, state, handlers, false);
  bindDrilldownDrawer(slot, handlers.onOpenDrilldown, handlers.onCloseDrilldown);
}
