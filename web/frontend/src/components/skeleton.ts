import { esc } from "../utils/format";

function bars(count: number, widths: string[] = []): string {
  return Array.from({ length: count }, (_, idx) => {
    const w = widths[idx % widths.length] ?? "100%";
    return `<div class="skel skel-line" style="width:${w};"></div>`;
  }).join("");
}

function split6040KpiSkeleton(): string {
  return `
    <div class="kpi-split-60-40">
      <div class="skel-hero-card">
        <div class="skel skel-line skel-on-dark" style="width:42%; height:14px;"></div>
        <div class="skel skel-line skel-on-dark" style="width:68%; height:36px; margin-top:12px;"></div>
        <div class="skel skel-line skel-on-dark" style="width:34%; height:12px; margin-top:10px;"></div>
      </div>
      <div class="skel-stack">
        ${Array.from(
          { length: 3 },
          () => `
          <div class="skel-compact-card">
            <div class="skel skel-line" style="width:46%; height:12px;"></div>
            <div class="skel skel-line" style="width:34%; height:18px;"></div>
          </div>`,
        ).join("")}
      </div>
    </div>
  `;
}

export function renderTableRowsSkeleton(
  rowCount = 4,
  colCount = 4,
  label = "Memuat data tabel...",
): string {
  const safeRows = Math.max(1, Math.min(12, rowCount));
  const safeCols = Math.max(2, Math.min(8, colCount));
  const rowsHtml = Array.from({ length: safeRows }, (_, rIdx) => {
    const colsHtml = Array.from({ length: safeCols }, (_, cIdx) => {
      const w = cIdx === 0 ? "78%" : (rIdx + cIdx) % 2 === 0 ? "62%" : "48%";
      return `<div class="skel skel-line" style="width:${w};"></div>`;
    }).join("");
    return `<div class="skel-table-row" style="grid-template-columns:repeat(${safeCols}, minmax(0, 1fr));">${colsHtml}</div>`;
  }).join("");
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${esc(label)}</span>
      <div class="skel-table">${rowsHtml}</div>
    </div>
  `;
}

export function renderCardBlockSkeleton(
  lines = 3,
  label = "Memuat data...",
): string {
  const widths = ["54%", "92%", "78%", "86%", "64%"];
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${esc(label)}</span>
      <div class="card skel-card-pad">
        ${bars(Math.max(1, Math.min(8, lines)), widths)}
      </div>
    </div>
  `;
}

export function renderContextSummarySkeleton(sectionTitle = "Ringkasan"): string {
  return `
    <div class="skel-ctx-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Menyusun ringkasan konteks teraudit untuk ${esc(sectionTitle)}...</span>
      <div class="skel skel-line" style="width:62%; height:14px; margin-bottom:12px;"></div>
      <div class="ctx-summary-grid">
        ${Array.from(
          { length: 3 },
          () => `
          <div class="ctx-summary-item">
            <div class="skel skel-line" style="width:55%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:22px; margin-top:8px;"></div>
            <div class="skel skel-line" style="width:88%; height:11px; margin-top:8px;"></div>
          </div>`,
        ).join("")}
      </div>
    </div>
  `;
}

export function renderReportingChapterSkeleton(): string {
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${split6040KpiSkeleton()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${renderTableRowsSkeleton(4, 5, "Memuat baris laporan...")}
      </div>
    </div>
  `;
}

export function renderReportingSkeleton(): string {
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({ length: 6 }, (_, i) => `<div class="skel skel-pill" style="width:${i === 0 ? 112 : 96}px;"></div>`).join("")}
      </div>
      ${split6040KpiSkeleton()}
      <div class="skel-grid-2">
        <div class="card skel-card-pad">
          <div class="skel skel-line" style="width:48%; height:16px; margin-bottom:12px;"></div>
          <div class="skel skel-chart-box"></div>
        </div>
        <div class="card skel-card-pad">
          <div class="skel skel-line" style="width:52%; height:16px; margin-bottom:12px;"></div>
          <div class="skel skel-chart-box"></div>
        </div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:34%; height:16px; margin-bottom:12px;"></div>
        <div class="skel-table">
          ${Array.from(
            { length: 4 },
            () => `
            <div class="skel-table-row" style="grid-template-columns:repeat(5, minmax(0, 1fr));">
              <div class="skel skel-line" style="width:82%;"></div>
              <div class="skel skel-line" style="width:62%;"></div>
              <div class="skel skel-line" style="width:48%;"></div>
              <div class="skel skel-line" style="width:58%;"></div>
              <div class="skel skel-line" style="width:64%;"></div>
            </div>`,
          ).join("")}
        </div>
      </div>
    </div>
  `;
}

export function renderAnalystSkeleton(): string {
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat kertas kerja 5 Laporan FAT, buku besar, dan draf analis...</span>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:38%; height:16px;"></div>
        <div class="skel skel-line" style="width:72%; height:12px; margin-top:8px;"></div>
      </div>
      <div class="skel-tabs">
        ${Array.from({ length: 6 }, () => `<div class="skel skel-pill" style="width:104px;"></div>`).join("")}
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:54%; height:14px; margin-bottom:12px;"></div>
        <div class="ctx-summary-grid">
          ${Array.from(
            { length: 3 },
            () => `
            <div class="ctx-summary-item">
              <div class="skel skel-line" style="width:50%; height:12px;"></div>
              <div class="skel skel-line" style="width:68%; height:22px; margin-top:8px;"></div>
              <div class="skel skel-line" style="width:84%; height:11px; margin-top:8px;"></div>
            </div>`,
          ).join("")}
        </div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:40%; height:16px; margin-bottom:14px;"></div>
        <div class="skel-table">
          ${Array.from(
            { length: 6 },
            () => `
            <div class="skel-table-row" style="grid-template-columns:2fr repeat(4, minmax(0, 1fr));">
              <div class="skel skel-line" style="width:76%;"></div>
              <div class="skel skel-line" style="width:60%;"></div>
              <div class="skel skel-line" style="width:56%;"></div>
              <div class="skel skel-line" style="width:52%;"></div>
              <div class="skel skel-line" style="width:48%;"></div>
            </div>`,
          ).join("")}
        </div>
      </div>
    </div>
  `;
}

export function renderMonitoringSkeleton(): string {
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from(
          { length: 4 },
          () => `
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`,
        ).join("")}
      </div>
      ${split6040KpiSkeleton()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${renderTableRowsSkeleton(4, 5, "Memuat daftar tagihan...")}
      </div>
    </div>
  `;
}

export function renderPlanningSkeleton(): string {
  return `
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat ruang kerja Anggaran dan Prakiraan...</span>
      <div class="card skel-card-pad">
        <div class="skel-tabs" style="margin-bottom:0;">
          ${Array.from({ length: 4 }, () => `<div class="skel skel-pill" style="width:128px; height:38px;"></div>`).join("")}
        </div>
      </div>
      <div class="skel-kpi-4">
        ${Array.from(
          { length: 4 },
          () => `
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:52%; height:12px;"></div>
            <div class="skel skel-line" style="width:74%; height:24px; margin-top:8px;"></div>
          </div>`,
        ).join("")}
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:42%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:38%; height:16px; margin-bottom:12px;"></div>
        ${renderTableRowsSkeleton(5, 6, "Memuat matriks 12 bulan...")}
      </div>
    </div>
  `;
}
