import type { ApprovalActionType } from "../api/types";
import type { AppState } from "../state";
import { hasPerm } from "../state";
import { esc, fmtMoney, versusClass } from "../utils/format";

export interface ChecksHandlers {
  onTogglePdf: (enabled: boolean) => void;
  onApproveCorrections: () => Promise<void>;
  onRunChecks: () => Promise<void>;
  onOpenReporting: () => void;
  onSubmitApproval: (actionType: ApprovalActionType, runId?: string | null) => Promise<void>;
}

export function renderChecksSection(
  container: HTMLElement,
  state: AppState,
  handlers: ChecksHandlers,
): void {
  const work = state.workspace;
  if (!work) return;

  const checks = state.lastRun?.report.checks ?? work.report.checks ?? [];
  const deps = work.dependencies ?? [];
  const pendingCorr = state.draft?.corrections ?? [];
  const approvedAdj = work.adjustments ?? [];
  const isDemo = Boolean(state.session?.is_demo);
  const canEdit = hasPerm(state, "edit");
  const canApprove = hasPerm(state, "approve");
  const canRun = hasPerm(state, "run");
  const canSubmitApproval = !isDemo && (canEdit || canRun);
  const submitDisabled = state.draftDirty || Boolean(state.conflict409) || state.approvalSubmitting;
  const issues = state.lastRun?.issues ?? [];

  const matchingRun =
    (state.lastRun && state.lastRun.revision === work.revision && state.lastRun.pdf === state.pdfPref
      ? state.lastRun
      : work.latest_runs.find((r) => r.revision === work.revision && r.pdf === state.pdfPref && r.ready)) ?? null;

  const checkRows =
    checks.length === 0
      ? `<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>`
      : checks
          .map((c) => {
            const diffCls = versusClass(c.diff_idr, !c.passed, true);
            return `
              <tr>
                <th scope="row" class="sticky-col">
                  ${esc(c.label)}
                  ${c.period_id ? `<div class="row-sub">${esc(c.entity_id ?? "")} | ${esc(c.period_id)}</div>` : ""}
                </th>
                <td class="num">${esc(fmtMoney(c.left_idr))}</td>
                <td class="num">${esc(fmtMoney(c.right_idr))}</td>
                <td class="num ${diffCls}">${esc(fmtMoney(c.diff_idr))}</td>
                <td><span class="badge ${c.passed ? "is-ok" : "is-danger"}">${c.passed ? "COCOK" : "Belum cocok"}</span></td>
              </tr>
            `;
          })
          .join("");

  const depsHtml =
    deps.length > 0
      ? `<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${deps.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${deps.map((d) => `<li><strong>${esc(d.title)}</strong> (${esc(d.cycle)} | ${esc(d.period_id)})</li>`).join("")}
          </ul>
        </div>`
      : "";

  const issuesHtml =
    issues.length > 0
      ? `<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${issues.map((it) => `<li>${esc(it)}</li>`).join("")}
            </ul>
          </div>
        </div>`
      : "";

  container.innerHTML = `
    ${issuesHtml}
    ${depsHtml}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${work.revision}</strong>${matchingRun ? ` | Lulus: <strong>${esc(matchingRun.id)}</strong>` : ""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${state.pdfPref ? "checked" : ""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${canRun ? `<button type="button" class="btn btn-primary" id="btn-run-checks" ${state.draftDirty || Boolean(state.conflict409) ? "disabled" : ""}>Jalankan Rekonsiliasi</button>` : ""}
          ${matchingRun && matchingRun.ready && canSubmitApproval ? `<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${submitDisabled ? "disabled" : ""} ${state.approvalSubmitting ? 'aria-busy="true"' : ""}>${state.approvalSubmitting ? "Mengajukan..." : "Ajukan Penerbitan (Web & WA)"}</button>` : ""}
          <button type="button" class="btn" id="btn-go-reporting">Buka Laporan Resmi</button>
        </div>
      </div>
      ${state.draftDirty ? `<div class="feedback-banner is-warn">Simpan perubahan draf terlebih dahulu sebelum menjalankan rekonsiliasi laporan.</div>` : ""}
      <div class="table-scroll">
        <table aria-label="Rekonsiliasi silang 6 titik laporan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Titik Pemeriksaan</th>
              <th scope="col" class="num">Sisi Kiri (Rp)</th>
              <th scope="col" class="num">Sisi Kanan (Rp)</th>
              <th scope="col" class="num">Selisih (Delta)</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>${checkRows}</tbody>
        </table>
      </div>
    </article>

    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <div class="card-head">
          <h2>Paket Koreksi Menunggu Pengesahan</h2>
          <span class="badge">${pendingCorr.length} usulan</span>
        </div>
        ${
          pendingCorr.length === 0
            ? `<p class="subline">Tidak ada usulan koreksi saldo yang menunggu pengesahan pada revisi ini.</p>`
            : `<div class="table-scroll" style="margin-bottom:12px;">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Sumber</th><th scope="col" class="num">Usulan</th><th scope="col">Alasan</th></tr></thead>
                  <tbody>
                    ${pendingCorr
                      .map(
                        (c) => `<tr><td>${esc(c.account)} (${esc(c.party)})</td><td class="num">${esc(fmtMoney(c.source))}</td><td class="num">${esc(fmtMoney(c.value))}</td><td>${esc(c.reason)}</td></tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${canApprove ? `<button type="button" class="btn btn-primary" id="btn-approve-corr" ${state.draftDirty || Boolean(state.conflict409) ? "disabled" : ""}>Sahkan Paket Koreksi</button>` : ""}
                ${canSubmitApproval ? `<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${submitDisabled ? "disabled" : ""} ${state.approvalSubmitting ? 'aria-busy="true"' : ""}>${state.approvalSubmitting ? "Mengajukan..." : "Ajukan Persetujuan (Web & WA)"}</button>` : ""}
                ${!canApprove && !canSubmitApproval ? `<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>` : ""}
              </div>`
        }
      </article>

      <article class="card" style="margin-bottom:0;">
        <div class="card-head">
          <h2>Riwayat Koreksi Resmi Disahkan</h2>
          <span class="badge is-ok">${approvedAdj.length} disahkan</span>
        </div>
        ${
          approvedAdj.length === 0
            ? `<p class="subline">Belum ada koreksi saldo yang disahkan pada periode ini.</p>`
            : `<div class="table-scroll">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Saldo Resmi</th><th scope="col">Pengesah</th></tr></thead>
                  <tbody>
                    ${approvedAdj
                      .map(
                        (a) => `<tr><td>${esc(a.account)}</td><td class="num">${esc(fmtMoney(a.value))}</td><td>${esc(a.approver ?? "Operator")}</td></tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </article>
    </div>
  `;

  container.querySelector<HTMLInputElement>("#chk-allow-pdf")?.addEventListener("change", (e) => {
    handlers.onTogglePdf((e.target as HTMLInputElement).checked);
  });
  container.querySelector("#btn-approve-corr")?.addEventListener("click", () => void handlers.onApproveCorrections());
  container.querySelector("#btn-submit-corr-approval")?.addEventListener("click", () => {
    void handlers.onSubmitApproval("approve_correction", null);
  });
  container.querySelector("#btn-run-checks")?.addEventListener("click", () => void handlers.onRunChecks());
  container.querySelector("#btn-submit-pub-approval")?.addEventListener("click", () => {
    if (matchingRun) void handlers.onSubmitApproval("publish_report", matchingRun.id);
  });
  container.querySelector("#btn-go-reporting")?.addEventListener("click", () => handlers.onOpenReporting());
}
