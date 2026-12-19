import type { PayableInvoiceItem, PayablesStatusFilter } from "../api/types";
import { renderCashflowChartHtml } from "../components/charts";
import { bindInteractiveCharts } from "../components/chart_interact";
import { renderMonitoringSkeleton, renderTableRowsSkeleton } from "../components/skeleton";
import {
  bindInteractiveKpiSplit6040,
  renderInteractiveKpiSplit6040,
  resolveKpiSlotKeys,
  type KpiMetricOption,
} from "../components/kpi_picker";
import type { AppState } from "../state";
import {
  bandLabel,
  esc,
  fmtCompactPercent,
  fmtDateId,
  fmtDays,
  fmtMoney,
  parseNumeric,
  versusClass,
} from "../utils/format";

export interface MonitoringHandlers {
  onReload: () => Promise<void>;
  onDateRangeChange: (start: string, end: string) => Promise<void>;
  onDateValidationError: (message: string) => void;
  onChartModeChange: (mode: "monthly" | "weekly" | "daily") => void | Promise<void>;
  onSelectChartIdx: (idx: number) => void;
  onFilterPayables: (status: PayablesStatusFilter, search: string) => Promise<void>;
  onSelectInvoice: (invoiceId: string) => void;
  onCloseInvoiceDrawer: () => void;
  onChangeKpiSlots: (scopeKey: string, nextKeys: string[] | null) => void;
  onDecideInvoiceDraft?: (draftId: string, action: "approve" | "reject", note?: string) => Promise<void>;
  onSelectMonOpsTab?: (tab: "ap" | "ar" | "bank") => void;
  onImportBankStatement?: (contentText: string, format: "auto" | "csv" | "mt940") => Promise<void>;
  onConfirmBankMatch?: (lineId: string, status: "confirmed" | "unmatched", targetRef: string) => Promise<void>;
}

function shiftIsoDate(isoDate: string, offsetDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return "2026-01-01";
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offsetDays));
  const minDt = new Date(Date.UTC(2026, 0, 1));
  const maxDt = new Date(Date.UTC(2026, 11, 31));
  const clamped = dt < minDt ? minDt : dt > maxDt ? maxDt : dt;
  const y = clamped.getUTCFullYear();
  const mo = String(clamped.getUTCMonth() + 1).padStart(2, "0");
  const d = String(clamped.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

function agingBadge(bucket: string, daysOverdue: number): { label: string; cls: string } {
  if (bucket === "overdue") {
    return { label: `Lewat Tempo (${daysOverdue} hari)`, cls: "is-danger" };
  }
  if (bucket === "due_7d") {
    return { label: "Jatuh Tempo 7 Hari", cls: "is-warn" };
  }
  if (bucket === "paid") {
    return { label: "Lunas", cls: "is-ok" };
  }
  return { label: "Terjadwal", cls: "" };
}

function buildInvoiceDrawerBody(inv: PayableInvoiceItem | null): string {
  if (!inv) {
    return `<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>`;
  }
  const ab = agingBadge(inv.aging_bucket, inv.days_overdue);
  return `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${esc(inv.supplier_name)}</p>
      <span class="badge ${ab.cls}">${esc(ab.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${esc(inv.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${esc(fmtMoney(inv.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${esc(fmtDateId(inv.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${esc(fmtDateId(inv.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${esc(inv.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${inv.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${esc(inv.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${esc(inv.entity_name)}</p>
    ${inv.paid_date ? `<p class="subline"><strong>Tanggal Bayar:</strong> ${esc(fmtDateId(inv.paid_date))}</p>` : ""}
  `;
}

/**
 * Perbarui state laci inspeksi faktur secara terarah tanpa merender ulang seluruh tabel/halaman,
 * sehingga transisi slide-over 200 ms berjalan mulus dan posisi scroll tabel tetap terjaga.
 */
export function syncMonitoringDrawerDom(state: AppState): boolean {
  const drawer = document.getElementById("mon-drawer");
  const backdrop = document.getElementById("mon-drawer-backdrop");
  const bodyEl = document.getElementById("mon-drawer-body");
  if (!drawer || !backdrop || !bodyEl) return false;

  const invoices = state.monPayables?.invoices ?? [];
  const selectedInv =
    invoices.find((inv) => inv.invoice_id === state.monSelectedInvoiceId) ?? invoices[0] ?? null;

  bodyEl.innerHTML = buildInvoiceDrawerBody(selectedInv);
  drawer.classList.toggle("is-open", state.monDrawerOpen);
  drawer.setAttribute("aria-hidden", String(!state.monDrawerOpen));
  backdrop.classList.toggle("is-open", state.monDrawerOpen);
  backdrop.setAttribute("aria-hidden", String(!state.monDrawerOpen));

  document.querySelectorAll<HTMLButtonElement>("[data-inv-id]").forEach((btn) => {
    const tr = btn.closest("tr");
    if (tr) {
      const isSel = state.monDrawerOpen && btn.dataset.invId === selectedInv?.invoice_id;
      tr.classList.toggle("is-selected", isSel);
    }
  });
  return true;
}

export function renderMonitoringView(
  slot: HTMLElement,
  state: AppState,
  handlers: MonitoringHandlers,
): void {
  if (state.monLoading && !state.monOverview) {
    slot.innerHTML = renderMonitoringSkeleton();
    return;
  }

  if (state.monError && !state.monOverview) {
    slot.innerHTML = `
      <div class="state-box" role="alert">
        <p>${esc(state.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `;
    slot.querySelector("#btn-mon-retry")?.addEventListener("click", () => void handlers.onReload());
    return;
  }

  const ov = state.monOverview;
  const pay = state.monPayables;
  if (!ov || !pay) {
    slot.innerHTML = `
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `;
    slot.querySelector("#btn-mon-reload")?.addEventListener("click", () => void handlers.onReload());
    return;
  }

  const s = ov.summary;
  const ps = pay.summary;
  const band = bandLabel(s.cash_band);

  const liquidVal = parseNumeric(s.liquid_cash_idr);
  const floorVal = parseNumeric(s.cash_floor_14d_idr);
  const bufferVal = parseNumeric(s.buffer_above_floor_idr);
  const peakBurnVal = parseNumeric(s.peak_daily_burn_idr);
  const cashInVal = parseNumeric(s.period_cash_in_idr);
  const cashOutVal = parseNumeric(s.period_cash_out_idr);
  const netCashVal = parseNumeric(s.period_net_cash_idr);
  const openVal = parseNumeric(ps.total_open_idr);
  const overdueVal = parseNumeric(ps.overdue_idr);
  const due7Val = parseNumeric(ps.due_7d_idr);
  const paidVal = parseNumeric(ps.paid_idr);

  const bufferPct =
    liquidVal !== null && floorVal !== null && floorVal > 0
      ? ((liquidVal - floorVal) / floorVal) * 100
      : null;
  const bufferPctCls = versusClass(bufferPct, true, true);
  const bufferFootHtml =
    bufferPct === null
      ? `Selisih dari batas aman kas: <span class="val-na">n.a.</span>`
      : `<span class="${bufferPctCls}">${esc(fmtCompactPercent(bufferPct, true))}</span> ${bufferPct >= 0 ? "di atas batas aman kas" : "di bawah batas aman kas"}`;

  const openOfCashPct =
    openVal !== null && liquidVal !== null && liquidVal > 0 ? (openVal / liquidVal) * 100 : null;
  const overdueOfOpenPct =
    overdueVal !== null && openVal !== null ? (openVal > 0 ? (overdueVal / openVal) * 100 : 0) : null;
  const due7OfOpenPct =
    due7Val !== null && openVal !== null ? (openVal > 0 ? (due7Val / openVal) * 100 : 0) : null;
  const floorOfCashPct =
    floorVal !== null && liquidVal !== null && liquidVal > 0 ? (floorVal / liquidVal) * 100 : null;
  const inOfOutPct =
    cashInVal !== null && cashOutVal !== null && cashOutVal > 0 ? (cashInVal / cashOutVal) * 100 : null;
  const outOfInPct =
    cashOutVal !== null && cashInVal !== null && cashInVal > 0 ? (cashOutVal / cashInVal) * 100 : null;
  const netOfInPct =
    netCashVal !== null && cashInVal !== null && cashInVal > 0 ? (netCashVal / cashInVal) * 100 : null;
  const peakOfFloorPct =
    peakBurnVal !== null && floorVal !== null && floorVal > 0 ? (peakBurnVal / floorVal) * 100 : null;
  const totalApSum = (openVal ?? 0) + (paidVal ?? 0);
  const paidOfTotalApPct =
    paidVal !== null ? (totalApSum > 0 ? (paidVal / totalApSum) * 100 : 0) : null;

  const monDefaultKeys = ["liquid_cash", "open_ap", "overdue_ap", "due_7d_ap"];
  const monKpiCatalog: KpiMetricOption[] = [
    {
      key: "liquid_cash",
      title: `Total Kas Likuid (per ${fmtDateId(ov.as_of)})`,
      shortTitle: "Total Kas Likuid",
      badgeText: `${band.text} (${fmtDays(s.runway_days)})`,
      badgeClass: band.badgeClass,
      valueText: fmtMoney(s.liquid_cash_idr),
      footHtml: bufferFootHtml,
    },
    {
      key: "open_ap",
      title: "Tagihan Belum Dibayar",
      badgeText: `${ps.total_open_count} faktur`,
      valueText: fmtMoney(ps.total_open_idr),
      footHtml: `${esc(fmtCompactPercent(openOfCashPct))} dari kas likuid`,
    },
    {
      key: "overdue_ap",
      title: "Tagihan Lewat Tempo",
      badgeText: `${ps.overdue_count} faktur`,
      badgeClass: ps.overdue_count > 0 ? "is-danger" : "is-ok",
      valueText: fmtMoney(ps.overdue_idr),
      footHtml: `${esc(fmtCompactPercent(overdueOfOpenPct))} dari total tagihan`,
    },
    {
      key: "due_7d_ap",
      title: "Jatuh Tempo 7 Hari",
      badgeText: `${ps.due_7d_count} faktur`,
      badgeClass: ps.due_7d_count > 0 ? "is-warn" : "",
      valueText: fmtMoney(ps.due_7d_idr),
      footHtml: `${esc(fmtCompactPercent(due7OfOpenPct))} dari total tagihan`,
    },
    {
      key: "cash_floor",
      title: "Batas Aman Kas 14 Hari",
      badgeText: "14 hari",
      valueText: fmtMoney(s.cash_floor_14d_idr),
      footHtml: `${esc(fmtCompactPercent(floorOfCashPct))} dari kas likuid`,
    },
    {
      key: "cash_buffer",
      title: "Selisih dari Batas Aman",
      badgeText: (bufferVal ?? 0) >= 0 ? "Aman" : "Defisit",
      badgeClass: (bufferVal ?? 0) >= 0 ? "is-ok" : "is-danger",
      valueText: fmtMoney(s.buffer_above_floor_idr),
      footHtml: bufferFootHtml,
    },
    {
      key: "period_in",
      title: "Kas Masuk Periode",
      badgeText: "Masuk",
      valueText: fmtMoney(s.period_cash_in_idr),
      footHtml: `${esc(fmtCompactPercent(inOfOutPct))} terhadap kas keluar`,
    },
    {
      key: "period_out",
      title: "Kas Keluar Periode",
      badgeText: "Keluar",
      valueText: fmtMoney(s.period_cash_out_idr),
      footHtml: `${esc(fmtCompactPercent(outOfInPct))} dari kas masuk`,
    },
    {
      key: "period_net",
      title: "Arus Kas Bersih Periode",
      badgeText: (netCashVal ?? 0) >= 0 ? "Surplus" : "Defisit",
      badgeClass: (netCashVal ?? 0) >= 0 ? "is-ok" : "is-warn",
      valueText: fmtMoney(s.period_net_cash_idr),
      footHtml: `${esc(fmtCompactPercent(netOfInPct))} dari kas masuk`,
    },
    {
      key: "peak_burn",
      title: "Pengeluaran Harian Tertinggi",
      badgeText: "Puncak",
      valueText: fmtMoney(s.peak_daily_burn_idr),
      footHtml: `${esc(fmtCompactPercent(peakOfFloorPct))} dari batas aman`,
    },
    {
      key: "paid_ap",
      title: "Tagihan Lunas Periode",
      badgeText: `${ps.paid_count} faktur`,
      badgeClass: "is-ok",
      valueText: fmtMoney(ps.paid_idr),
      footHtml: `${esc(fmtCompactPercent(paidOfTotalApPct))} dari total tagihan`,
    },
  ];
  const monActiveKeys = resolveKpiSlotKeys(state.kpiSlots, "monitoring", monKpiCatalog, monDefaultKeys, 4);
  const monKpiHtml = renderInteractiveKpiSplit6040("monitoring", monKpiCatalog, monActiveKeys);

  const unitPulseHeading = ov.units.length > 1
    ? ov.is_group
      ? `<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>`
      : `<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>`
    : "";

  const unitPulseHtml =
    ov.units.length > 1
      ? `${unitPulseHeading}<div class="unit-pulse-strip" aria-label="${ov.is_group ? "Ringkasan likuiditas per unit bisnis" : "Ringkasan likuiditas per cabang"}">${ov.units
          .map((u) => {
            const ub = bandLabel(u.cash_band);
            return `
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${esc(u.entity_name)}</span>
                  <span class="badge ${ub.badgeClass}">${esc(ub.text)} (${esc(fmtDays(u.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${esc(fmtMoney(u.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${esc(fmtMoney(u.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `;
          })
          .join("")}</div>`
      : "";

  const anchorDate = /^2026-\d{2}-\d{2}$/.test(ov.as_of) ? ov.as_of : "2026-12-31";
  const presets = [
    { id: "7d", label: "7 Hari", start: shiftIsoDate(anchorDate, -6), end: anchorDate },
    { id: "30d", label: "30 Hari", start: shiftIsoDate(anchorDate, -29), end: anchorDate },
    { id: "q4", label: "Q4 2026", start: "2026-10-01", end: "2026-12-31" },
    { id: "fy", label: "Setahun 2026", start: "2026-01-01", end: "2026-12-31" },
  ];
  const presetButtonsHtml = presets
    .map((p) => {
      const pressed = state.monStartDate === p.start && state.monEndDate === p.end;
      return `<button type="button" class="seg-btn" data-date-preset="${p.id}" data-start="${p.start}" data-end="${p.end}" aria-pressed="${pressed}">${esc(p.label)}</button>`;
    })
    .join("");

  const chartTitle =
    state.monChartMode === "monthly"
      ? "Tren Saldo Kas Bulanan"
      : state.monChartMode === "daily"
        ? "Tren Saldo Kas Harian"
        : "Tren Saldo Kas Mingguan";
  const chartSubline =
    state.monChartMode === "monthly"
      ? "Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari."
      : state.monChartMode === "daily"
        ? "Perbandingan saldo kas harian terhadap batas aman 14 hari."
        : "Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.";

  const chartHtml = renderCashflowChartHtml({
    mode: state.monChartMode,
    monthly: ov.monthly_series ?? [],
    weekly: ov.weekly_series,
    daily: ov.daily_series,
    floor14dIdr: s.cash_floor_14d_idr,
    selectedIdx: state.monChartIdx,
  });

  const invoices = pay.invoices;
  const selectedInv =
    invoices.find((inv) => inv.invoice_id === state.monSelectedInvoiceId) ?? invoices[0] ?? null;

  const invTableHtml =
    invoices.length === 0
      ? `<div class="state-box">
          <p>Tidak ada faktur pemasok yang cocok dengan filter status atau kata kunci saat ini.</p>
          <button type="button" class="btn btn-primary" id="btn-reset-payables">Atur Ulang Filter Tagihan</button>
        </div>`
      : `<div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pemasok dan Nomor Faktur</th>
                <th scope="col">Unit Bisnis</th>
                <th scope="col">Jatuh Tempo</th>
                <th scope="col">Status</th>
                <th scope="col" class="num">Nominal (Rp)</th>
              </tr>
            </thead>
            <tbody>
              ${invoices
                .map((inv) => {
                  const ab = agingBadge(inv.aging_bucket, inv.days_overdue);
                  const isSel = state.monDrawerOpen && selectedInv?.invoice_id === inv.invoice_id;
                  return `
                    <tr class="${isSel ? "is-selected" : ""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${esc(inv.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${esc(inv.supplier_name)}</span>
                            <span class="row-sub">${esc(inv.invoice_id)} | ${esc(inv.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${esc(inv.entity_name)}</td>
                      <td style="white-space:nowrap;">${esc(fmtDateId(inv.due_date))}</td>
                      <td><span class="badge ${ab.cls}">${esc(ab.label)}</span></td>
                      <td class="num">${esc(fmtMoney(inv.amount_idr))}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>`;

  slot.innerHTML = `
    ${state.monError ? `<div class="feedback-banner is-warn" role="alert"><span>${esc(state.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>` : ""}
    ${unitPulseHtml}

    ${monKpiHtml}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${esc(chartTitle)}</h2>
          <p class="subline">${esc(chartSubline)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${state.monChartMode === "monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${state.monChartMode === "weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${state.monChartMode === "daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${presetButtonsHtml}
        </div>
      </div>
      ${state.monDateError ? `<div class="feedback-banner is-error" role="alert">${esc(state.monDateError)}</div>` : ""}
      <form class="filter-bar" id="form-date-range">
        <div class="field">
          <label for="mon-start">Tanggal Awal (2026)</label>
          <input id="mon-start" type="date" min="2026-01-01" max="2026-12-31" value="${esc(state.monStartDate)}">
        </div>
        <div class="field">
          <label for="mon-end">Tanggal Akhir (2026)</label>
          <input id="mon-end" type="date" min="2026-01-01" max="2026-12-31" value="${esc(state.monEndDate)}">
        </div>
        <button type="submit" class="btn btn-primary" ${state.monLoading ? "disabled" : ""}>Terapkan</button>
      </form>
      ${chartHtml}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${state.monOpsTab === "ap"}">Utang Usaha (${invoices.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${state.monOpsTab === "ar"}">Piutang AR (${state.monArAging?.summary.open_count ?? 0})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="bank" aria-selected="${state.monOpsTab === "bank"}">Rekonsiliasi Bank (${state.monBankRecon?.summary.total_lines ?? 0})</button>
        </div>
      </div>
      ${
        state.monOpsTab === "ap"
          ? `<form class="filter-bar" id="form-payables-filter">
              <div class="field">
                <label for="flt-pay-status">Status Tagihan</label>
                <select id="flt-pay-status">
                  <option value="all" ${state.monStatusFilter === "all" ? "selected" : ""}>Semua Status</option>
                  <option value="open" ${state.monStatusFilter === "open" ? "selected" : ""}>Belum Dibayar</option>
                  <option value="overdue" ${state.monStatusFilter === "overdue" ? "selected" : ""}>Lewat Tempo</option>
                  <option value="due_7d" ${state.monStatusFilter === "due_7d" ? "selected" : ""}>Jatuh Tempo 7 Hari</option>
                  <option value="paid" ${state.monStatusFilter === "paid" ? "selected" : ""}>Lunas</option>
                </select>
              </div>
              <div class="field" style="flex:1; min-width:190px;">
                <label for="flt-pay-search">Cari Pemasok atau Faktur</label>
                <input id="flt-pay-search" type="text" maxlength="100" value="${esc(state.monSearch)}" placeholder="Nama pemasok, nomor faktur, atau uraian...">
              </div>
              <button type="submit" class="btn btn-primary" ${state.monLoading ? "disabled" : ""}>Saring</button>
            </form>
            ${invTableHtml}`
          : state.monOpsTab === "ar"
            ? (() => {
                const ar = state.monArAging;
                if (!ar) return renderTableRowsSkeleton(4, 5, "Memuat data umur Piutang Usaha...");
                const bucketCards = ar.summary.buckets
                  .map(
                    (b) => `
                  <div class="kv-cell">
                    <span>${esc(b.label)} (${b.count})</span>
                    <strong>${esc(fmtMoney(b.amount_idr))}</strong>
                  </div>`,
                  )
                  .join("");
                const rowsHtml = ar.invoices
                  .map(
                    (inv) => `
                  <tr>
                    <td><strong>${esc(inv.customer_name)}</strong><div class="subline">${esc(inv.invoice_id)}</div></td>
                    <td>${esc(inv.entity_name)}</td>
                    <td style="white-space:nowrap;">${esc(fmtDateId(inv.due_date))}</td>
                    <td><span class="badge ${inv.days_overdue > 30 ? "is-danger" : inv.days_overdue > 0 ? "is-warn" : "is-ok"}">${esc(inv.aging_label)}</span></td>
                    <td class="num">${esc(fmtMoney(inv.outstanding_idr))}</td>
                  </tr>`,
                  )
                  .join("");
                return `
                  <div class="kv-mini" style="margin-bottom:14px;">${bucketCards}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${rowsHtml || `<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>`}</tbody>
                    </table>
                  </div>`;
              })()
            : (() => {
                const recon = state.monBankRecon;
                const isGroup = state.companyId === state.entityId;
                const isDemo = Boolean(state.session?.is_demo);
                const summaryHtml = recon
                  ? `<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${esc(fmtMoney(recon.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${recon.summary.bank_balance_idr ? esc(fmtMoney(recon.summary.bank_balance_idr)) : "n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${recon.summary.variance_idr ? esc(fmtMoney(recon.summary.variance_idr)) : "n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${recon.summary.matched_count} / ${recon.summary.unmatched_count}</strong></div>
                     </div>`
                  : "";
                const importForm = !isGroup && !isDemo
                  ? `<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
                       <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end;">
                         <div class="field">
                           <label for="sel-bank-fmt">Format Mutasi</label>
                           <select id="sel-bank-fmt">
                             <option value="auto">Deteksi Otomatis (CSV / MT940)</option>
                             <option value="csv">CSV Bank Lokal</option>
                             <option value="mt940">SWIFT MT940</option>
                           </select>
                         </div>
                         <button type="submit" class="btn btn-primary">Impor &amp; Cocokkan Otomatis</button>
                       </div>
                       <textarea id="txt-bank-statement" rows="3" placeholder="Tempel isi CSV (tanggal,credit,debit,referensi,uraian,saldo) atau blok MT940 (:61: / :86:)..." style="width:100%; border-radius:12px; padding:10px; border:1px solid var(--border); font-family:monospace; font-size:0.8rem;"></textarea>
                     </form>`
                  : `<p class="subline" style="margin-bottom:12px;">${isGroup ? "Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank." : "Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`;
                const linesHtml = (recon?.lines ?? [])
                  .map(
                    (ln) => `
                  <tr>
                    <td style="white-space:nowrap;">${esc(fmtDateId(ln.txn_date))}</td>
                    <td><span class="badge ${ln.direction === "credit" ? "is-ok" : "is-warn"}">${ln.direction === "credit" ? "Masuk (AR)" : "Keluar (AP)"}</span></td>
                    <td><strong>${esc(ln.reference || "-")}</strong><div class="subline">${esc(ln.counterparty || "-")}</div></td>
                    <td class="num">${esc(fmtMoney(ln.amount_idr))}</td>
                    <td><span class="badge ${ln.match_status === "unmatched" ? "is-warn" : "is-ok"}">${ln.match_status === "confirmed" ? "Terkonfirmasi" : ln.match_status === "auto_matched" ? `Cocok (${ln.target_ref})` : "Perlu Tinjauan"}</span></td>
                    <td>${
                      !isDemo && ln.match_status !== "confirmed"
                        ? `<button type="button" class="btn" data-bank-confirm="${esc(ln.id)}" data-bank-ref="${esc(ln.target_ref || ln.reference || "MANUAL")}">Konfirmasi</button>`
                        : `<span class="subline">${esc(ln.matched_by || "-")}</span>`
                    }</td>
                  </tr>`,
                  )
                  .join("");
                return `
                  ${summaryHtml}
                  ${importForm}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${linesHtml || `<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>`}</tbody>
                    </table>
                  </div>`;
              })()
      }
    </article>

    ${(() => {
      const drafts = state.monInvoiceDrafts?.drafts ?? [];
      if (drafts.length === 0) return "";
      const pendingCnt = state.monInvoiceDrafts?.pending_count ?? 0;
      const canApproveDraft = Boolean(
        state.session &&
          state.session.scopes.some(
            (s) =>
              s.company_id === state.companyId &&
              (s.entity_id === state.entityId || s.entity_id === "*") &&
              s.permissions.includes("approve"),
          ),
      );
      return `
    <article class="card" id="card-wa-ocr-drafts">
      <div class="card-head">
        <div>
          <h2>Antrean Draf Faktur WhatsApp (OCR)</h2>
          <p class="subline">Faktur tempo dari bot WhatsApp yang menunggu persetujuan masuk ke daftar tagihan resmi.</p>
        </div>
        <span class="badge ${pendingCnt > 0 ? "is-warn" : "is-ok"}">${pendingCnt} menunggu tinjauan</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nomor &amp; Pemasok</th>
              <th>Unit</th>
              <th>Jatuh Tempo</th>
              <th class="num">Nominal</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${drafts
              .map((d) => {
                const stBadge =
                  d.status === "approved"
                    ? `<span class="badge is-ok">Disetujui</span>`
                    : d.status === "rejected"
                      ? `<span class="badge is-danger">Ditolak</span>`
                      : `<span class="badge is-warn">Menunggu</span>`;
                const actionHtml =
                  d.status === "pending_review" && canApproveDraft
                    ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${esc(d.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${esc(d.id)}">Tolak</button>
                       </div>`
                    : `<span class="subline">${esc(d.reviewed_by || "Selesai")}</span>`;
                return `
                  <tr>
                    <td>
                      <strong>${esc(d.invoice_number)}</strong>
                      <div class="subline">${esc(d.supplier_name)} (${esc(d.item_name)})</div>
                    </td>
                    <td>${esc(d.entity_name)}</td>
                    <td style="white-space:nowrap;">${esc(fmtDateId(d.due_date))}</td>
                    <td class="num">${esc(fmtMoney(d.amount_idr))}</td>
                    <td>${stBadge}</td>
                    <td>${actionHtml}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </article>`;
    })()}

    <div class="drawer-backdrop ${state.monDrawerOpen ? "is-open" : ""}" id="mon-drawer-backdrop" aria-hidden="${!state.monDrawerOpen}"></div>
    <aside
      class="drawer-panel ${state.monDrawerOpen ? "is-open" : ""}"
      id="mon-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mon-drawer-title"
      aria-hidden="${!state.monDrawerOpen}"
    >
      <div class="card-head" style="margin-bottom:4px;">
        <h2 id="mon-drawer-title">Rincian Faktur Pemasok</h2>
        <button type="button" class="btn" id="btn-close-mon-drawer">Tutup</button>
      </div>
      <div id="mon-drawer-body" style="display:flex; flex-direction:column; gap:12px;">
        ${buildInvoiceDrawerBody(selectedInv)}
      </div>
    </aside>
  `;

  bindInteractiveKpiSplit6040({
    root: slot,
    scopeKey: "monitoring",
    catalog: monKpiCatalog,
    defaultKeys: monDefaultKeys,
    activeKeys: monActiveKeys,
    onChangeSlots: handlers.onChangeKpiSlots,
  });

  slot.querySelector("#btn-mon-retry-inline")?.addEventListener("click", () => void handlers.onReload());
  slot.querySelector("#btn-cf-monthly")?.addEventListener("click", () => void handlers.onChartModeChange("monthly"));
  slot.querySelector("#btn-cf-weekly")?.addEventListener("click", () => void handlers.onChartModeChange("weekly"));
  slot.querySelector("#btn-cf-daily")?.addEventListener("click", () => void handlers.onChartModeChange("daily"));

  slot.querySelectorAll<SVGGElement>("[data-cf-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      handlers.onSelectChartIdx(Number(el.dataset.cfIdx ?? 0));
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-date-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const start = btn.dataset.start || "2026-01-01";
      const end = btn.dataset.end || "2026-12-31";
      void handlers.onDateRangeChange(start, end);
    });
  });

  slot.querySelector<HTMLFormElement>("#form-date-range")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const start = slot.querySelector<HTMLInputElement>("#mon-start")?.value || "2026-01-01";
    const end = slot.querySelector<HTMLInputElement>("#mon-end")?.value || "2026-12-31";
    if (start > end) {
      handlers.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");
      return;
    }
    void handlers.onDateRangeChange(start, end);
  });

  slot.querySelector<HTMLFormElement>("#form-payables-filter")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const status = (slot.querySelector<HTMLSelectElement>("#flt-pay-status")?.value ?? "all") as PayablesStatusFilter;
    const search = slot.querySelector<HTMLInputElement>("#flt-pay-search")?.value.trim() ?? "";
    void handlers.onFilterPayables(status, search);
  });

  slot.querySelector("#btn-reset-payables")?.addEventListener("click", () => {
    void handlers.onFilterPayables("all", "");
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-inv-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.invId;
      if (id) handlers.onSelectInvoice(id);
    });
  });

  slot.querySelector("#btn-close-mon-drawer")?.addEventListener("click", () => handlers.onCloseInvoiceDrawer());
  slot.querySelector("#mon-drawer-backdrop")?.addEventListener("click", () => handlers.onCloseInvoiceDrawer());

  slot.querySelectorAll<HTMLButtonElement>("[data-wa-draft-approve]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.waDraftApprove;
      if (id && handlers.onDecideInvoiceDraft) {
        void handlers.onDecideInvoiceDraft(id, "approve", "Disetujui melalui Monitoring Harian.");
      }
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-wa-draft-reject]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.waDraftReject;
      if (id && handlers.onDecideInvoiceDraft) {
        void handlers.onDecideInvoiceDraft(id, "reject", "Ditolak oleh operator keuangan.");
      }
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-mon-ops-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.monOpsTab as "ap" | "ar" | "bank";
      if (tab && handlers.onSelectMonOpsTab) handlers.onSelectMonOpsTab(tab);
    });
  });

  slot.querySelector<HTMLFormElement>("#form-bank-import")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fmt = (slot.querySelector<HTMLSelectElement>("#sel-bank-fmt")?.value ?? "auto") as "auto" | "csv" | "mt940";
    const text = slot.querySelector<HTMLTextAreaElement>("#txt-bank-statement")?.value.trim() ?? "";
    if (text && handlers.onImportBankStatement) {
      void handlers.onImportBankStatement(text, fmt);
    }
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-bank-confirm]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lineId = btn.dataset.bankConfirm;
      const ref = btn.dataset.bankRef || "MANUAL";
      if (lineId && handlers.onConfirmBankMatch) {
        void handlers.onConfirmBankMatch(lineId, "confirmed", ref);
      }
    });
  });

  bindInteractiveCharts(slot);
}
