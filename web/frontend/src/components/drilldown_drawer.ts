import type { AppState } from "../state";
import { esc, fmtDateId, fmtMoney } from "../utils/format";
import { renderCardBlockSkeleton } from "./skeleton";

export function renderDrilldownDrawerHtml(state: AppState): string {
  const open = state.drilldownOpen;
  const loading = state.drilldownLoading;
  const data = state.drilldownData;

  let bodyHtml = `<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>`;
  if (loading) {
    bodyHtml = renderCardBlockSkeleton(5, "Memuat rincian jurnal sumber dan jembatan varians...");
  } else if (data) {
    const bridgeHtml = data.variance_bridge
      .map(
        (b) => `
      <div class="kv-cell">
        <span>${esc(b.label)}</span>
        <strong>${esc(fmtMoney(b.amount_idr))}</strong>
      </div>`,
      )
      .join("");
    const rowsHtml = data.lines
      .map(
        (ln) => `
      <tr>
        <td style="white-space:nowrap;">${esc(fmtDateId(ln.txn_date))}</td>
        <td>
          <strong>${esc(ln.doc_ref)}</strong>
          <div class="subline">${esc(ln.counterparty)} | ${esc(ln.description)}</div>
        </td>
        <td class="num">${esc(fmtMoney(ln.amount_idr))}</td>
      </tr>`,
      )
      .join("");
    bodyHtml = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${esc(data.account_key)} (${esc(data.group_codes.join(", "))})</strong>
        <span class="badge ${data.summary.reconciled ? "is-ok" : "is-danger"}">${data.summary.reconciled ? "Rekonsiliasi Rp 0" : `Selisih ${esc(fmtMoney(data.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${esc(fmtMoney(data.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${esc(fmtMoney(data.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${esc(fmtMoney(data.summary.variance_idr))}</strong></div>
        <div class="kv-cell"><span>Jumlah Jurnal</span><strong>${data.summary.line_count} baris</strong></div>
      </div>
      <div>
        <h3 style="margin:0 0 8px; font-size:0.86rem;">Jembatan Varians</h3>
        <div class="kv-mini">${bridgeHtml}</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${rowsHtml || `<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>`}</tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="drawer-backdrop no-print ${open ? "is-open" : ""}" id="drilldown-backdrop" aria-hidden="${!open}"></div>
    <aside
      class="drawer-panel no-print ${open ? "is-open" : ""}"
      id="drilldown-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drilldown-title"
      aria-hidden="${!open}"
    >
      <div class="card-head" style="margin-bottom:4px;">
        <h2 id="drilldown-title">Penelusuran Varians (Drill-Down)</h2>
        <button type="button" class="btn" id="btn-close-drilldown">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${bodyHtml}
      </div>
    </aside>
  `;
}

export function bindDrilldownDrawer(
  slot: HTMLElement,
  onOpen: ((accountKey: string) => Promise<void>) | undefined,
  onClose: (() => void) | undefined,
): void {
  slot.querySelectorAll<HTMLButtonElement>("[data-drilldown-key]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const key = btn.dataset.drilldownKey;
      if (key && onOpen) void onOpen(key);
    });
  });
  slot.querySelector("#btn-close-drilldown")?.addEventListener("click", () => onClose?.());
  slot.querySelector("#drilldown-backdrop")?.addEventListener("click", () => onClose?.());
}
