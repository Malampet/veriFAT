import type {
  CorrectionItem,
  FindingCandidate,
  FindingPriority,
  ReportRow,
  ReportSection,
  SectionKey,
} from "../api/types";
import type { AnalystSubTab, AppState, ComparatorKey } from "../state";
import { hasPerm } from "../state";
import { esc, fmtMoney, fmtValue, isHigherBetter, versusClass } from "../utils/format";
import { type ChecksHandlers, renderChecksSection } from "./checks";
import { type SimulationHandlers, renderSimulationSection } from "./simulation";

export interface AnalystHandlers extends SimulationHandlers, ChecksHandlers {
  onReloadWorkspace: (forceDiscard?: boolean) => Promise<void>;
  onSelectSubTab: (sub: AnalystSubTab) => void;
  onSelectComparator: (cmp: ComparatorKey) => void;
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
}

const REPORT_SECTION_TABS: Array<{ key: AnalystSubTab; label: string }> = [
  { key: "Laba_Rugi", label: "Laba Rugi" },
  { key: "Arus_Kas", label: "Arus Kas" },
  { key: "Proyeksi_Kas", label: "Proyeksi Kas" },
  { key: "Neraca", label: "Neraca" },
  { key: "Pajak", label: "Pajak" },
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

function getColumnDefsForComparator(
  section: ReportSection,
  cmp: ComparatorKey,
  priorLabel: string,
): Array<{ key: string; label: string; isVersus: boolean; isPct?: boolean; pctUnitKey?: keyof ReportRow }> {
  const colMeta = new Map(section.columns.map((c) => [c.key, c]));
  const isVs = (key: string, fallback: boolean): boolean => colMeta.get(key)?.is_versus ?? fallback;

  if (section.key === "Ringkasan_Grup") {
    return [{ key: "value", label: "Nilai (Rp)", isVersus: false }];
  }

  if (cmp === "BvA") {
    return [
      { key: "value", label: "Aktual", isVersus: isVs("value", false) },
      { key: "budget", label: "Anggaran", isVersus: isVs("budget", false) },
      { key: "delta", label: "BvA", isVersus: isVs("delta", true) },
      { key: "bva_pct", label: "BvA (%)", isVersus: isVs("bva_pct", true), isPct: true, pctUnitKey: "bva_pct_unit" },
    ];
  }
  if (cmp === "FvA") {
    return [
      { key: "value", label: "Aktual", isVersus: isVs("value", false) },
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

  const cols = getColumnDefsForComparator(section, state.comparator, priorLabel);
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
            <button type="button" class="row-btn" data-select-row="${esc(row.key)}">
              <span class="row-btn-main">
                <span>${esc(row.label)}</span>
                <span class="row-sub">${esc(row.key)}${hasNote ? " | Ada catatan" : ""}</span>
              </span>
              <span class="row-chevron" aria-hidden="true">&#8250;</span>
            </button>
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

export function renderAnalystView(
  slot: HTMLElement,
  state: AppState,
  handlers: AnalystHandlers,
): void {
  if (state.workLoading && !state.workspace) {
    slot.innerHTML = `<div class="state-box" role="status"><p>Memuat kertas kerja 5 Laporan FAT, buku besar, dan draf analis...</p></div>`;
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
  const subTabs: Array<{ key: AnalystSubTab; label: string }> = [
    ...(hasGroupSummary ? [{ key: "Ringkasan_Grup" as AnalystSubTab, label: "Ringkasan Grup" }] : []),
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
          ${state.draftDirty ? `<span class="badge is-warn">Belum tersimpan</span>` : `<span class="badge">Tersimpan</span>`}
          ${!canEdit ? `<span class="badge">Mode Baca Saja</span>` : ""}
        </div>
        <div class="analyst-toolbar-actions">
          ${canEdit ? `<button type="button" class="btn btn-primary" id="btn-save-draft" ${Boolean(state.conflict409) ? "disabled" : ""}>Simpan Draf</button>` : ""}
          ${isFatTableTab ? `<button type="button" class="btn" id="btn-open-analyst-drawer">Inspeksi</button>` : ""}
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

  slot.innerHTML = `
    ${conflictHtml}
    ${actionToolbar}
    ${subTabsHtml}
    <div id="analyst-body-slot"></div>
  `;

  slot.querySelector("#btn-save-draft")?.addEventListener("click", () => void handlers.onSaveDraft());
  slot.querySelector("#btn-reload-work")?.addEventListener("click", () => void handlers.onReloadWorkspace(false));
  slot.querySelector("#btn-reload-conflict")?.addEventListener("click", () => void handlers.onReloadWorkspace(true));
  slot.querySelector("#btn-open-analyst-drawer")?.addEventListener("click", () => handlers.onOpenAnalystDrawer());
  slot.querySelectorAll<HTMLButtonElement>("[data-an-sub]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSelectSubTab(btn.dataset.anSub as AnalystSubTab));
  });

  const activeSubBtn = slot.querySelector<HTMLButtonElement>('[data-an-sub][aria-selected="true"]');
  if (activeSubBtn && typeof activeSubBtn.scrollIntoView === "function") {
    activeSubBtn.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  const bodySlot = slot.querySelector<HTMLElement>("#analyst-body-slot");
  if (!bodySlot) return;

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
                                const text = cell === null || cell === "" ? "n.a." : cell;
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

  bodySlot.innerHTML = `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${esc(section.title)}</h2>
          <p class="subline">Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo.</p>
        </div>
        ${
          showCmpSelector
            ? `<div class="seg-scroll-rail">
                <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                  ${cmpButtons
                    .map(
                      (b) =>
                        `<button type="button" class="seg-btn" data-cmp="${b.key}" aria-pressed="${state.comparator === b.key}">${esc(b.label)}</button>`,
                    )
                    .join("")}
                </div>
              </div>`
            : ""
        }
      </div>
      ${renderStandardFatTable(section, state, priorLabel)}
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

  bodySlot.querySelectorAll<HTMLButtonElement>("[data-cmp]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSelectComparator(btn.dataset.cmp as ComparatorKey));
  });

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
