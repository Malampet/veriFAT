import type { Cycle } from "../api/types";
import type { AppState, WorkspaceTab } from "../state";
import { activeScope, allowedCyclesForScope } from "../state";
import {
  esc,
  fmtCycleLabel,
  fmtCyclePeriodLabel,
  fmtDateId,
  periodOptionsForCycle,
} from "../utils/format";

export interface ShellHandlers {
  onLogin: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSelectEntity: (companyId: string, entityId: string) => void;
  onSelectCycle: (cycle: Cycle) => void;
  onSelectPeriod: (period: string) => void;
  onToggleUnitPopover: (open: boolean) => void;
  onToggleMobileSheet: (open: boolean) => void;
}

const DEFAULT_PERIODS = [
  "2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07",
  "2026-06", "2026-05", "2026-04", "2026-03", "2026-02", "2026-01",
];

export function syncUnitPopoverDom(open: boolean): void {
  const trigger = document.getElementById("btn-unit-popover");
  const menu = document.getElementById("unit-popover-menu");
  if (trigger) trigger.setAttribute("aria-expanded", String(open));
  if (menu) menu.classList.toggle("is-open", open);
}

export function syncMobileSheetDom(open: boolean): void {
  const trigger = document.getElementById("btn-mob-sheet");
  const backdrop = document.getElementById("sheet-backdrop");
  const sheet = document.getElementById("mobile-unit-sheet");
  if (trigger) trigger.setAttribute("aria-expanded", String(open));
  if (backdrop) {
    backdrop.classList.toggle("is-open", open);
    backdrop.setAttribute("aria-hidden", String(!open));
  }
  if (sheet) {
    sheet.classList.toggle("is-open", open);
    sheet.setAttribute("aria-hidden", String(!open));
  }
}

export function renderLoginScreen(
  container: HTMLElement,
  state: AppState,
  handlers: ShellHandlers,
): void {
  const feedbackHtml = state.feedback
    ? `<div class="feedback-banner is-${state.feedback.tone}" role="alert">${esc(state.feedback.text)}</div>`
    : "";

  container.innerHTML = `
    <main id="konten-utama" class="login-page" tabindex="-1">
      <section class="login-card" aria-labelledby="login-title">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">vF</div>
          <div>
            <strong>veriFAT Web</strong>
            <span>Ruang Kerja Keuangan Perusahaan</span>
          </div>
        </div>
        <h1 id="login-title">Masuk Ruang Kerja Operator</h1>
        <p class="subline">Gunakan akun operator perusahaan Anda untuk membuka pemantauan kas, kertas kerja 5 FAT, dan Laporan Resmi Direksi.</p>
        ${feedbackHtml}
        <form id="login-form" class="login-form" novalidate>
          <div class="field">
            <label for="inp-username">Nama Pengguna</label>
            <input id="inp-username" name="username" type="text" autocomplete="username" required minlength="2" maxlength="80" placeholder="Contoh: analis_keuangan">
          </div>
          <div class="field">
            <label for="inp-password">Kata Sandi</label>
            <input id="inp-password" name="password" type="password" autocomplete="current-password" required minlength="6" maxlength="128" placeholder="Masukkan kata sandi">
          </div>
          <button type="submit" class="btn btn-primary" id="btn-login-submit">Masuk ke Ruang Kerja</button>
        </form>
      </section>
    </main>
  `;

  const form = container.querySelector<HTMLFormElement>("#login-form");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const userInput = container.querySelector<HTMLInputElement>("#inp-username");
    const passInput = container.querySelector<HTMLInputElement>("#inp-password");
    const submitBtn = container.querySelector<HTMLButtonElement>("#btn-login-submit");
    const username = userInput?.value.trim() ?? "";
    const password = passInput?.value ?? "";

    if (username.length < 2 || password.length < 6) {
      const existing = container.querySelector(".feedback-banner");
      if (existing) {
        existing.textContent = "Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";
      } else {
        const div = document.createElement("div");
        div.className = "feedback-banner is-error";
        div.setAttribute("role", "alert");
        div.textContent = "Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";
        form.before(div);
      }
      userInput?.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi sesi...";
    }
    await handlers.onLogin(username, password);
  });
}

export function renderAppShell(
  container: HTMLElement,
  state: AppState,
  handlers: ShellHandlers,
  renderWorkspaceContent: (slot: HTMLElement) => void,
  animateEnter = false,
): void {
  const session = state.session;
  if (!session) {
    renderLoginScreen(container, state, handlers);
    return;
  }

  const scope = activeScope(state);
  const cycles = allowedCyclesForScope(scope);
  const availablePeriods = scope && scope.periods.length > 0 ? scope.periods : DEFAULT_PERIODS;
  const periodOptionsList = periodOptionsForCycle(availablePeriods, state.cycle);
  const isMonitoring = state.activeTab === "monitoring";
  const isPlanning = state.activeTab === "planning";

  const tieChecks = state.workspace?.report.checks ?? [];
  const passedCount = tieChecks.filter((c) => c.passed).length;
  const statusChipHtml = isMonitoring
    ? `<span class="badge is-ok">Rentang aktif: ${esc(fmtDateId(state.monStartDate))} s.d. ${esc(fmtDateId(state.monEndDate))}</span>`
    : isPlanning
      ? `<span class="badge is-ok">FY ${state.planFiscalYear} | ${state.planMode === "budget" ? "Anggaran 12 Bulan" : state.planCadence === "quarterly" ? "Prakiraan Triwulanan" : "Prakiraan Bulanan"}</span>`
      : tieChecks.length > 0
        ? `<span class="badge ${state.workspace?.report.ready ? "is-ok" : "is-warn"}">Rekonsiliasi ${passedCount}/${tieChecks.length}${state.workspace?.report.ready ? " Cocok" : ""}</span>`
        : `<span class="badge">${esc(fmtCycleLabel(state.cycle))}</span>`;

  const popoverItemsHtml = session.scopes
    .map((s) => {
      const isActive = s.company_id === state.companyId && s.entity_id === state.entityId;
      return `
        <button type="button" class="unit-opt" role="menuitemradio" data-popover-scope="${esc(s.company_id)}::${esc(s.entity_id)}" aria-checked="${isActive}">
          <span>${esc(s.entity_name)}</span>
          <span class="badge ${isActive ? "is-ok" : ""}">${s.is_group ? "Grup" : "Unit"}</span>
        </button>
      `;
    })
    .join("");

  const periodOptions = periodOptionsList
    .map(
      (opt) =>
        `<option value="${esc(opt.value)}" ${opt.value === state.period ? "selected" : ""}>${esc(opt.label)}</option>`,
    )
    .join("");

  const cycleButtons = cycles
    .map(
      (c) =>
        `<button type="button" class="seg-btn" data-ctx-cycle="${c}" aria-pressed="${c === state.cycle}">${esc(fmtCycleLabel(c))}</button>`,
    )
    .join("");

  const contextualControlsHtml = isMonitoring || isPlanning
    ? `<div class="ctx-right">${statusChipHtml}</div>`
    : `
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${cycleButtons}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${periodOptions}</select>
        </div>
        <div class="ctx-right">${statusChipHtml}</div>
      </div>
    `;

  const subtitleText = isMonitoring
    ? `${scope?.entity_name ?? state.entityId} | Rentang ${fmtDateId(state.monStartDate)} s.d. ${fmtDateId(state.monEndDate)}`
    : isPlanning
      ? `${scope?.entity_name ?? state.entityId} | Tahun Fiskal ${state.planFiscalYear} | ${state.planMode === "budget" ? "Anggaran 12 Bulan" : state.planCadence === "quarterly" ? "Prakiraan Triwulanan" : "Prakiraan Bergulir Bulanan"}`
      : `${scope?.entity_name ?? state.entityId} | ${fmtCyclePeriodLabel(state.period, state.cycle)} | Siklus ${fmtCycleLabel(state.cycle)}`;

  const feedbackClass = state.feedback ? `is-${state.feedback.tone}` : "";
  const feedbackHtml = state.feedback
    ? `<div class="feedback-banner ${feedbackClass}" role="status" aria-live="polite" aria-atomic="true"><span>${esc(state.feedback.text)}</span></div>`
    : `<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>`;

  const titles: Record<WorkspaceTab, string> = {
    monitoring: "Ikhtisar dan Monitoring Harian",
    planning: "Anggaran dan Prakiraan",
    analyst: "Ruang Analis 5 Laporan FAT",
    reporting: "Laporan Resmi Direksi",
  };

  const sheetUnitButtons = session.scopes
    .map((s) => {
      const isActive = s.company_id === state.companyId && s.entity_id === state.entityId;
      return `<button type="button" class="btn ${isActive ? "btn-primary" : ""}" style="width:100%; justify-content:space-between;" data-sheet-scope="${esc(s.company_id)}::${esc(s.entity_id)}"><span>${esc(s.entity_name)}</span><span>${s.is_group ? "Grup" : "Unit"}</span></button>`;
    })
    .join("");

  container.innerHTML = `
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div>
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${esc(session.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${state.activeTab === "monitoring"}">Monitoring Harian</button>
            <button type="button" role="tab" class="nav-tab" data-ws="planning" aria-selected="${state.activeTab === "planning"}">Anggaran &amp; Prakiraan</button>
            <button type="button" role="tab" class="nav-tab" data-ws="analyst" aria-selected="${state.activeTab === "analyst"}">Ruang Analis</button>
            <button type="button" role="tab" class="nav-tab" data-ws="reporting" aria-selected="${state.activeTab === "reporting"}">Laporan Resmi</button>
          </nav>

          <div class="nav-actions">
            <div class="unit-menu-wrap" id="unit-menu-wrap">
              <button
                type="button"
                class="unit-trigger"
                id="btn-unit-popover"
                aria-expanded="${state.unitPopoverOpen}"
                aria-haspopup="menu"
                aria-controls="unit-popover-menu"
                title="${esc(scope?.entity_name ?? state.entityId)}"
              >
                <span class="unit-trigger-text">${esc(scope?.entity_name ?? state.entityId)}</span>
                <span class="unit-caret" aria-hidden="true">&#9662;</span>
              </button>
              <div class="unit-popover ${state.unitPopoverOpen ? "is-open" : ""}" id="unit-popover-menu" role="menu" aria-label="Pemilih entitas bisnis">
                ${popoverItemsHtml}
              </div>
            </div>
            <span class="nav-user" title="${esc(session.full_name)}">${esc(session.full_name)}</span>
            <button type="button" class="btn" id="btn-logout">Keluar</button>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${esc(titles[state.activeTab])}</h1>
            <p class="subline">${esc(subtitleText)}</p>
          </div>
          ${contextualControlsHtml}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${feedbackHtml}
        <div id="workspace-slot" class="${animateEnter ? "ws-enter" : ""}"></div>
      </main>

      <footer class="foot">
        <span>veriFAT Web | ${esc(session.company_id)}</span>
        <span>Warna hijau menunjukkan kinerja membaik, merah menunjukkan penurunan. Tanda "n.a." berarti data pembanding belum tersedia.</span>
      </footer>
    </div>

    <nav class="mobile-bottom-bar" aria-label="Navigasi ponsel">
      <button type="button" class="mob-btn" data-ws="monitoring" aria-selected="${state.activeTab === "monitoring"}">Monitoring</button>
      <button type="button" class="mob-btn" data-ws="planning" aria-selected="${state.activeTab === "planning"}">Anggaran</button>
      <button type="button" class="mob-btn" data-ws="analyst" aria-selected="${state.activeTab === "analyst"}">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${state.activeTab === "reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${state.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    <div class="sheet-backdrop ${state.mobileSheetOpen ? "is-open" : ""}" id="sheet-backdrop" aria-hidden="${!state.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${state.mobileSheetOpen ? "is-open" : ""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!state.mobileSheetOpen}">
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${sheetUnitButtons}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${esc(session.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `;

  container.querySelector("#btn-unit-popover")?.addEventListener("click", (e) => {
    e.stopPropagation();
    handlers.onToggleUnitPopover(!state.unitPopoverOpen);
  });

  container.querySelector("#btn-logout")?.addEventListener("click", () => void handlers.onLogout());
  container.querySelector("#btn-mob-logout")?.addEventListener("click", () => void handlers.onLogout());

  container.querySelectorAll<HTMLButtonElement>("[data-ws]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.ws as WorkspaceTab;
      handlers.onSelectTab(tab);
    });
  });

  container.querySelectorAll<HTMLButtonElement>("[data-popover-scope], [data-sheet-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const raw = btn.dataset.popoverScope ?? btn.dataset.sheetScope ?? "";
      const [cid, eid] = raw.split("::");
      if (cid && eid) {
        handlers.onToggleUnitPopover(false);
        handlers.onToggleMobileSheet(false);
        handlers.onSelectEntity(cid, eid);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>("[data-ctx-cycle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cyc = btn.dataset.ctxCycle as Cycle;
      if (cyc) handlers.onSelectCycle(cyc);
    });
  });

  container.querySelector<HTMLSelectElement>("#ctx-period")?.addEventListener("change", (e) => {
    handlers.onSelectPeriod((e.target as HTMLSelectElement).value);
  });

  container.querySelector("#btn-mob-sheet")?.addEventListener("click", () => {
    handlers.onToggleMobileSheet(!state.mobileSheetOpen);
  });
  container.querySelector("#btn-close-sheet")?.addEventListener("click", () => {
    handlers.onToggleMobileSheet(false);
  });
  container.querySelector("#sheet-backdrop")?.addEventListener("click", () => {
    handlers.onToggleMobileSheet(false);
  });

  const slot = container.querySelector<HTMLElement>("#workspace-slot");
  if (slot) {
    renderWorkspaceContent(slot);
  }
}
