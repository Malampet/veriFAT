import type { PayableInvoiceItem, PayablesStatusFilter } from "../api/types";
import { renderCashflowChartHtml } from "../components/charts";
import { bindInteractiveCharts } from "../components/chart_interact";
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
  onChartModeChange: (mode: "weekly" | "daily") => void;
  onSelectChartIdx: (idx: number) => void;
  onFilterPayables: (status: PayablesStatusFilter, search: string) => Promise<void>;
  onSelectInvoice: (invoiceId: string) => void;
  onCloseInvoiceDrawer: () => void;
  onChangeKpiSlots: (scopeKey: string, nextKeys: string[] | null) => void;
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
    slot.innerHTML = `<div class="state-box" role="status"><p>Memuat data kas likuid dan daftar tagihan pemasok...</p></div>`;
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

  const unitPulseHtml =
    ov.units.length > 1
      ? `<div class="unit-pulse-strip" aria-label="Ringkasan likuiditas per unit bisnis">${ov.units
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
    state.monChartMode === "daily" ? "Tren Saldo Kas Harian" : "Tren Saldo Kas Mingguan";
  const chartSubline =
    state.monChartMode === "daily"
      ? "Perbandingan saldo kas harian terhadap batas aman 14 hari."
      : "Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.";

  const chartHtml = renderCashflowChartHtml({
    mode: state.monChartMode,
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
          <h2>Daftar Tagihan Belum Dibayar dan Riwayat Pemasok</h2>
          <p class="subline">Pilih nama pemasok untuk melihat rincian faktur dan jadwal jatuh tempo.</p>
        </div>
        <span class="badge">${invoices.length} faktur ditampilkan</span>
      </div>
      <form class="filter-bar" id="form-payables-filter">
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
      ${invTableHtml}
    </article>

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
  slot.querySelector("#btn-cf-weekly")?.addEventListener("click", () => handlers.onChartModeChange("weekly"));
  slot.querySelector("#btn-cf-daily")?.addEventListener("click", () => handlers.onChartModeChange("daily"));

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

  bindInteractiveCharts(slot);
}
