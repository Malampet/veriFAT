import type { PortfolioAssumptions, PortfolioSimulationInputs, UnitAssumptions } from "../api/types";
import { renderCardBlockSkeleton } from "../components/skeleton";
import type { AppState } from "../state";
import { esc, fmtMoney, fmtValue, isHigherBetter, versusClass } from "../utils/format";

export interface SimulationHandlers {
  onRunSimulation: (assumptions: UnitAssumptions | PortfolioAssumptions) => Promise<void>;
  onReloadWorkspace?: () => Promise<void>;
}

export function renderSimulationSection(
  container: HTMLElement,
  state: AppState,
  handlers: SimulationHandlers,
): void {
  if (state.workLoading && !state.workspace) {
    container.innerHTML = renderCardBlockSkeleton(
      4,
      "Memuat Simulasi What-If dan menyiapkan dasar aktual terbaru.",
    );
    return;
  }

  if (state.workError && !state.workspace) {
    container.innerHTML = `
      <article class="card">
        <div class="state-box" role="alert">
          <p>${esc(state.workError)}</p>
          ${
            handlers.onReloadWorkspace
              ? `<button type="button" class="btn btn-primary" id="btn-sim-retry">Coba Muat Ulang</button>`
              : ""
          }
        </div>
      </article>
    `;
    container.querySelector("#btn-sim-retry")?.addEventListener("click", () => {
      void handlers.onReloadWorkspace?.();
    });
    return;
  }

  const work = state.workspace;
  if (!work) {
    container.innerHTML = `
      <article class="card">
        <div class="state-box">
          <p>Data dasar periode aktif belum dimuat untuk menjalankan Simulasi What-If.</p>
          ${
            handlers.onReloadWorkspace
              ? `<button type="button" class="btn btn-primary" id="btn-sim-retry">Muat Data Dasar</button>`
              : ""
          }
        </div>
      </article>
    `;
    container.querySelector("#btn-sim-retry")?.addEventListener("click", () => {
      void handlers.onReloadWorkspace?.();
    });
    return;
  }

  const isDemo = Boolean(state.session?.is_demo);
  const submitDisabled = state.simLoading || isDemo;
  const demoNoteHtml = isDemo
    ? `<div class="feedback-banner is-info" role="status">Mode Demo baca-saja: perhitungan simulasi interaktif memerlukan akun operator.</div>`
    : "";
  const inputs = work.report.simulation_inputs;
  const isPortfolio = inputs?.kind === "portfolio";
  const saved = (state.draft?.simulation ?? {}) as Record<string, unknown>;
  const scopes = inputs?.scopes?.length ? inputs.scopes : [state.period];
  const defaultScope = String(saved.scope ?? inputs?.default_scope ?? scopes[0]);

  const formHtml = isPortfolio
    ? (() => {
        const pInputs = inputs as PortfolioSimulationInputs;
        const talangan = String(saved.talangan_idr ?? "0");
        const omzetTop = Number(saved.omzet_top_pct ?? -5);
        const effOpex = Number(saved.efisiensi_opex_pct ?? 3);
        const lantai = Number(saved.lantai_hari ?? 14);
        return `
          <div class="subline" style="margin-bottom:12px;">
            ${pInputs.recipient ? `Penerima talangan: <strong>${esc(pInputs.recipient)}</strong> | ` : ""}
            ${pInputs.contributors?.length ? `Kontributor omzet utama: <strong>${esc(pInputs.contributors.join(", "))}</strong>` : ""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${scopes.map((sc) => `<option value="${esc(sc)}" ${sc === defaultScope ? "selected" : ""}>${esc(sc)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${esc(talangan)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${omzetTop}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${effOpex}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${lantai}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-portfolio" ${submitDisabled ? "disabled" : ""}>${state.simLoading ? "Menghitung..." : "Hitung Simulasi"}</button>
            </div>
          </form>
        `;
      })()
    : (() => {
        const harga = Number(saved.harga_pct ?? 0);
        const volume = Number(saved.volume_pct ?? 0);
        const hpp = Number(saved.hpp_pct ?? 0);
        const opex = Number(saved.opex_pct ?? 0);
        return `
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${scopes.map((sc) => `<option value="${esc(sc)}" ${sc === defaultScope ? "selected" : ""}>${esc(sc)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${harga}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${volume}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${hpp}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${opex}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-unit" ${submitDisabled ? "disabled" : ""}>${state.simLoading ? "Menghitung..." : "Hitung Simulasi"}</button>
            </div>
          </form>
        `;
      })();

  const res = state.simResult;
  let resultHtml = `<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>`;

  if (res) {
    const projHeaders = (res.projection_scopes ?? []).map((p) => `<th scope="col" class="num">${esc(p)}</th>`).join("");
    const hasStatus = res.rows.some((r) => Boolean(r.status));
    const rowsHtml = res.rows
      .map((r) => {
        const higherBetter = isHigherBetter(r);
        const dCls = versusClass(r.delta, true, higherBetter);
        const dpCls = versusClass(r.delta_pct, true, higherBetter);
        const pctUnit = r.delta_pct_unit ?? "%";
        const projCells = (res.projection_scopes ?? [])
          .map((_, idx) => `<td class="num">${esc(fmtValue(r.projections?.[idx] ?? null, r.unit))}</td>`)
          .join("");
        return `
          <tr>
            <th scope="row" class="sticky-col">${esc(r.label)}</th>
            <td class="num">${esc(fmtValue(r.baseline, r.unit))}</td>
            <td class="num">${esc(fmtValue(r.adjusted, r.unit))}</td>
            <td class="num ${dCls}">${esc(fmtValue(r.delta, r.unit, true))}</td>
            <td class="num ${dpCls}">${esc(fmtValue(r.delta_pct ?? null, pctUnit, true))}</td>
            ${projCells}
            ${hasStatus ? `<td><span class="badge ${r.status === "AMAN" ? "is-ok" : "is-warn"}">${esc(r.status ?? "n.a.")}</span></td>` : ""}
          </tr>
        `;
      })
      .join("");

    let sensHtml = "";
    if (res.sensitivity) {
      const s = res.sensitivity;
      sensHtml = `
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${s.volume_pct.map((v) => `<th scope="col" class="num">Vol ${v > 0 ? `+${v}` : v}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${s.harga_pct
                .map(
                  (hp, rIdx) => `
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${hp > 0 ? `+${hp}` : hp}%</th>
                    ${(s.net_income_idr[rIdx] ?? []).map((cell) => `<td class="num">${esc(fmtMoney(cell))}</td>`).join("")}
                  </tr>
                `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    } else if (res.portfolio_sensitivity) {
      const ps = res.portfolio_sensitivity;
      sensHtml = `
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${ps.efisiensi_opex_pct.map((v) => `<th scope="col" class="num">Opex -${v}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${ps.omzet_top_pct
                .map(
                  (om, rIdx) => `
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${om > 0 ? `+${om}` : om}%</th>
                    ${(ps.net_income_idr[rIdx] ?? []).map((cell) => `<td class="num">${esc(fmtMoney(cell))}</td>`).join("")}
                  </tr>
                `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    resultHtml = `
      <div class="table-scroll">
        <table aria-label="${isPortfolio ? "Dampak simulasi portofolio" : "Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${esc(res.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${projHeaders}
              ${hasStatus ? `<th scope="col">Status</th>` : ""}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      ${sensHtml}
    `;
  }

  container.innerHTML = `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${isPortfolio ? "Simulasi Portofolio Grup" : "Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${demoNoteHtml}
      ${state.simError ? `<div class="feedback-banner is-error" role="alert">${esc(state.simError)}</div>` : ""}
      ${formHtml}
      ${resultHtml}
    </article>
  `;

  if (isPortfolio) {
    container.querySelector<HTMLFormElement>("#form-sim-portfolio")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (submitDisabled) return;
      const assumptions: PortfolioAssumptions = {
        scope: container.querySelector<HTMLSelectElement>("#sim-scope")?.value ?? defaultScope,
        talangan_idr: (container.querySelector<HTMLInputElement>("#sim-talangan")?.value ?? "0").trim() || "0",
        omzet_top_pct: Number(container.querySelector<HTMLInputElement>("#sim-omzet-top")?.value ?? 0),
        efisiensi_opex_pct: Number(container.querySelector<HTMLInputElement>("#sim-eff-opex")?.value ?? 0),
        lantai_hari: Number(container.querySelector<HTMLInputElement>("#sim-lantai")?.value ?? 14),
      };
      void handlers.onRunSimulation(assumptions);
    });
  } else {
    container.querySelector<HTMLFormElement>("#form-sim-unit")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (submitDisabled) return;
      const assumptions: UnitAssumptions = {
        scope: container.querySelector<HTMLSelectElement>("#sim-scope")?.value ?? defaultScope,
        harga_pct: Number(container.querySelector<HTMLInputElement>("#sim-harga")?.value ?? 0),
        volume_pct: Number(container.querySelector<HTMLInputElement>("#sim-volume")?.value ?? 0),
        hpp_pct: Number(container.querySelector<HTMLInputElement>("#sim-hpp")?.value ?? 0),
        opex_pct: Number(container.querySelector<HTMLInputElement>("#sim-opex")?.value ?? 0),
      };
      void handlers.onRunSimulation(assumptions);
    });
  }
}
