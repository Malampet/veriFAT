import type {
  Cycle,
  OnboardingBootstrapRequest,
  OnboardingEntityInput,
  ReportingScope,
  ScopeItem,
  TrendsRangeMonths,
} from "../api/types";
import type { AppState, WorkspaceTab } from "../state";
import { activeScope, allowedCyclesForScope } from "../state";
import {
  esc,
  fmtCycleLabel,
  fmtCyclePeriodLabel,
  fmtDateId,
  periodOptionsForCycle,
} from "../utils/format";

import {
  bindAssistantDock,
  renderAssistantDockHtml,
  type AssistantHandlers,
} from "./assistant_chatbox";
import {
  bindNotificationDrawer,
  renderNotificationBellButtonHtml,
  renderNotificationDrawerHtml,
  type NotificationHandlers,
} from "./notification_bell";

export interface ShellHandlers extends NotificationHandlers, AssistantHandlers {
  onLogin: (username: string, password: string) => Promise<void>;
  onDemoLogin?: (role: "cfo" | "analyst") => Promise<void>;
  onBootstrapOnboarding?: (payload: OnboardingBootstrapRequest) => Promise<void>;
  onLogout: () => Promise<void>;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSelectEntity: (companyId: string, entityId: string) => void;
  onSelectCycle: (cycle: Cycle) => void;
  onSelectPeriod: (period: string) => void;
  onSelectTrendsRange: (range: TrendsRangeMonths) => void;
  onToggleUnitPopover: (open: boolean) => void;
  onToggleAnalystDropdown: (open: boolean) => void;
  onToggleMobileSheet: (open: boolean) => void;
  onToggleMobileAnalystSheet: (open: boolean) => void;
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

export function syncAnalystDropdownDom(open: boolean): void {
  const trigger = document.getElementById("btn-analyst-dropdown");
  const menu = document.getElementById("analyst-dropdown");
  if (trigger) trigger.setAttribute("aria-expanded", String(open));
  if (menu) menu.classList.toggle("is-open", open);
}

export function syncMobileAnalystSheetDom(open: boolean): void {
  const trigger = document.getElementById("btn-mob-analyst");
  const backdrop = document.getElementById("analyst-sheet-backdrop");
  const sheet = document.getElementById("mobile-analyst-sheet");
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

export function renderOnboardingWizard(
  container: HTMLElement,
  state: AppState,
  handlers: ShellHandlers,
): void {
  const feedbackHtml = state.feedback
    ? `<div class="feedback-banner is-${state.feedback.tone}" role="alert">${esc(state.feedback.text)}</div>`
    : "";

  container.innerHTML = `
    <main id="konten-utama" class="login-page" tabindex="-1">
      <section class="login-card onboarding-card" id="onboarding-wizard" aria-labelledby="onboarding-title">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">vF</div>
          <div>
            <strong>veriFAT Web</strong>
            <span>Aktivasi Perusahaan Baru (Produksi Bersih)</span>
          </div>
        </div>
        <h1 id="onboarding-title">Inisialisasi Ruang Kerja Perusahaan</h1>
        <p class="subline">Server ini berjalan dalam mode produksi bersih tanpa data contoh. Lengkapi 3 langkah di bawah untuk membuat perusahaan, akun administrator pertama, dan unit/cabang awal.</p>
        <div class="onboarding-steps" role="list">
          <div class="onboarding-step-pill is-active" data-wiz-pill="1" role="listitem">1. Perusahaan &amp; Admin</div>
          <div class="onboarding-step-pill" data-wiz-pill="2" role="listitem">2. Unit &amp; Cabang</div>
          <div class="onboarding-step-pill" data-wiz-pill="3" role="listitem">3. Konfirmasi</div>
        </div>
        ${feedbackHtml}
        <form id="onboarding-form" novalidate>
          <div data-wiz-panel="1">
            <div class="grid-2" style="gap:12px;">
              <div class="field">
                <label for="onb-company-id">Kode Perusahaan (huruf kecil)</label>
                <input id="onb-company-id" type="text" required pattern="[a-z][a-z0-9_]{2,63}" value="pt_grup_utama" placeholder="contoh: pt_grup_utama">
              </div>
              <div class="field">
                <label for="onb-company-name">Nama Perusahaan / Grup</label>
                <input id="onb-company-name" type="text" required minlength="2" maxlength="120" value="PT Grup Utama" placeholder="Nama resmi perusahaan">
              </div>
              <div class="field">
                <label for="onb-admin-user">Nama Pengguna Admin</label>
                <input id="onb-admin-user" type="text" required minlength="2" maxlength="80" placeholder="contoh: admin_keuangan">
              </div>
              <div class="field">
                <label for="onb-admin-name">Nama Lengkap Admin</label>
                <input id="onb-admin-name" type="text" required minlength="2" maxlength="120" placeholder="Nama lengkap administrator">
              </div>
              <div class="field">
                <label for="onb-admin-pass">Kata Sandi Admin (min. 6 karakter)</label>
                <input id="onb-admin-pass" type="password" required minlength="6" maxlength="128" placeholder="Minimal 6 karakter">
              </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
              <button type="button" class="btn btn-primary" id="btn-onb-next-1">Lanjut ke Unit &amp; Cabang</button>
            </div>
          </div>

          <div data-wiz-panel="2" style="display:none;">
            <p class="subline" style="margin-top:0;">Tambahkan unit bisnis dan cabang opsional di bawahnya. Anda dapat menambah atau mengubah unit kapan saja di menu Admin.</p>
            <div id="onb-entities-list">
              <div class="onboarding-entity-row" data-onb-row="0">
                <div class="field">
                  <label>Kode Entitas</label>
                  <input type="text" data-onb-f="entity_id" value="unit_utama" placeholder="contoh: unit_kopi">
                </div>
                <div class="field">
                  <label>Nama Entitas</label>
                  <input type="text" data-onb-f="entity_name" value="Unit Bisnis Utama" placeholder="Nama unit bisnis">
                </div>
                <div class="field">
                  <label>Sektor Usaha</label>
                  <select data-onb-f="sector">
                    <option value="fnb_hospitality">Kuliner &amp; F&amp;B</option>
                    <option value="retail_trading">Perdagangan Ritel</option>
                    <option value="services_b2b">Jasa B2B</option>
                    <option value="logistics_distribution">Logistik &amp; Distribusi</option>
                    <option value="other_sector">Lainnya</option>
                  </select>
                </div>
                <div class="field">
                  <label>Jenjang &amp; Induk</label>
                  <select data-onb-f="entity_level">
                    <option value="unit" selected>Unit Bisnis</option>
                    <option value="branch">Cabang (di bawah Unit)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Unit Induk (jika Cabang)</label>
                  <input type="text" data-onb-f="parent_entity_id" placeholder="Kosongkan bila Unit Bisnis">
                </div>
                <div class="field">
                  <label>Cakupan Laporan</label>
                  <select data-onb-f="reporting_scope">
                    <option value="full_5_fat" selected>5 Laporan FAT Penuh</option>
                    <option value="pnl_cash_only">Laba Rugi &amp; Kas Saja</option>
                  </select>
                </div>
                <div class="field">
                  <label>Kode Cabang ERP (Opsional)</label>
                  <input type="text" data-onb-f="erp_branch_code" placeholder="contoh: OUTLET-01">
                </div>
                <div class="field">
                  <label>Alias Bot WhatsApp (koma)</label>
                  <input type="text" data-onb-f="wa_aliases" placeholder="contoh: utama, unit satu">
                </div>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:12px;">
              <button type="button" class="btn" id="btn-onb-add-entity">+ Tambah Baris Entitas</button>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn" id="btn-onb-back-2">Kembali</button>
                <button type="button" class="btn btn-primary" id="btn-onb-next-2">Tinjau Aktivasi</button>
              </div>
            </div>
          </div>

          <div data-wiz-panel="3" style="display:none;">
            <div class="tonal-card" id="onb-review-summary" style="margin-bottom:12px;"></div>
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <button type="button" class="btn" id="btn-onb-back-3">Kembali</button>
              <button type="submit" class="btn btn-primary" id="btn-onb-submit" ${state.onboardingSubmitting ? "disabled" : ""}>${state.onboardingSubmitting ? "Mengaktifkan Perusahaan..." : "Aktifkan Perusahaan & Masuk"}</button>
            </div>
          </div>
        </form>
      </section>
    </main>
  `;

  const setStep = (step: 1 | 2 | 3): void => {
    container.querySelectorAll<HTMLElement>("[data-wiz-panel]").forEach((p) => {
      p.style.display = Number(p.dataset.wizPanel) === step ? "" : "none";
    });
    container.querySelectorAll<HTMLElement>("[data-wiz-pill]").forEach((pill) => {
      const n = Number(pill.dataset.wizPill);
      pill.classList.toggle("is-active", n === step);
      pill.classList.toggle("is-done", n < step);
    });
  };

  const collectEntities = (): OnboardingEntityInput[] => {
    const out: OnboardingEntityInput[] = [];
    container.querySelectorAll<HTMLElement>("[data-onb-row]").forEach((row) => {
      const val = (f: string): string =>
        row.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-onb-f="${f}"]`)?.value.trim() ?? "";
      const eid = val("entity_id");
      const ename = val("entity_name");
      if (!eid || !ename) return;
      const lvl = (val("entity_level") === "branch" ? "branch" : "unit") as "unit" | "branch";
      const parentId = lvl === "branch" ? (val("parent_entity_id") || null) : null;
      const scope = (val("reporting_scope") === "pnl_cash_only" ? "pnl_cash_only" : "full_5_fat") as ReportingScope;
      const aliases = val("wa_aliases")
        .split(",")
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean);
      out.push({
        entity_id: eid,
        entity_name: ename,
        sector: val("sector") || "other_sector",
        entity_level: lvl,
        parent_entity_id: parentId,
        reporting_scope: scope,
        min_cash_floor_days: 14,
        wa_aliases: aliases,
        erp_branch_code: val("erp_branch_code") || null,
      });
    });
    return out;
  };

  container.querySelector("#btn-onb-next-1")?.addEventListener("click", () => {
    setStep(2);
  });
  container.querySelector("#btn-onb-back-2")?.addEventListener("click", () => setStep(1));
  container.querySelector("#btn-onb-next-2")?.addEventListener("click", () => {
    const cid = container.querySelector<HTMLInputElement>("#onb-company-id")?.value.trim() ?? "";
    const cname = container.querySelector<HTMLInputElement>("#onb-company-name")?.value.trim() ?? "";
    const auser = container.querySelector<HTMLInputElement>("#onb-admin-user")?.value.trim() ?? "";
    const ents = collectEntities();
    const sumEl = container.querySelector<HTMLElement>("#onb-review-summary");
    if (sumEl) {
      sumEl.innerHTML = `
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${esc(cname)} (${esc(cid)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${esc(auser)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${ents.length}):</strong> ${ents.map((e) => `${esc(e.entity_name)} [${e.entity_level === "branch" ? "Cabang" : "Unit"}]`).join(", ") || "Belum ada entitas"}</p>
      `;
    }
    setStep(3);
  });
  container.querySelector("#btn-onb-back-3")?.addEventListener("click", () => setStep(2));

  container.querySelector("#btn-onb-add-entity")?.addEventListener("click", () => {
    const list = container.querySelector<HTMLElement>("#onb-entities-list");
    const first = list?.querySelector<HTMLElement>("[data-onb-row]");
    if (!list || !first) return;
    const clone = first.cloneNode(true) as HTMLElement;
    const nextIdx = list.querySelectorAll("[data-onb-row]").length;
    clone.dataset.onbRow = String(nextIdx);
    clone.querySelectorAll<HTMLInputElement>("[data-onb-f]").forEach((inp) => {
      if (inp.tagName === "INPUT") inp.value = "";
    });
    list.appendChild(clone);
  });

  container.querySelector<HTMLFormElement>("#onboarding-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const company_id = container.querySelector<HTMLInputElement>("#onb-company-id")?.value.trim() ?? "";
    const company_name = container.querySelector<HTMLInputElement>("#onb-company-name")?.value.trim() ?? "";
    const admin_username = container.querySelector<HTMLInputElement>("#onb-admin-user")?.value.trim() ?? "";
    const admin_full_name = container.querySelector<HTMLInputElement>("#onb-admin-name")?.value.trim() ?? "";
    const admin_password = container.querySelector<HTMLInputElement>("#onb-admin-pass")?.value ?? "";
    const entities = collectEntities();
    await handlers.onBootstrapOnboarding?.({
      company_id,
      company_name,
      currency_code: "IDR",
      fiscal_year_start_month: 1,
      admin_username,
      admin_full_name,
      admin_password,
      entities,
    });
  });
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
        ${
          state.demoStatus?.demo_enabled
            ? `<div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:8px;">
                 <p class="subline" style="margin:0; font-weight:600; color:var(--ink);">Coba Demo (Baca Saja)</p>
                 <div style="display:flex; gap:8px; flex-wrap:wrap;">
                   <button type="button" class="btn" id="btn-demo-cfo">Direktur Keuangan</button>
                   <button type="button" class="btn" id="btn-demo-analyst">Analis Unit</button>
                 </div>
               </div>`
            : ""
        }
      </section>
    </main>
  `;

  container.querySelector("#btn-demo-cfo")?.addEventListener("click", () => {
    void handlers.onDemoLogin?.("cfo");
  });
  container.querySelector("#btn-demo-analyst")?.addEventListener("click", () => {
    void handlers.onDemoLogin?.("analyst");
  });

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
    if (state.onboardingStatus && !state.onboardingStatus.initialized && !state.demoStatus?.demo_enabled) {
      renderOnboardingWizard(container, state, handlers);
      return;
    }
    renderLoginScreen(container, state, handlers);
    return;
  }

  const scope = activeScope(state);
  const cycles = allowedCyclesForScope(scope);
  const availablePeriods = scope && scope.periods.length > 0 ? scope.periods : DEFAULT_PERIODS;
  const periodOptionsList = periodOptionsForCycle(availablePeriods, state.cycle);
  const isMonitoring = state.activeTab === "monitoring";
  const isPlanning = state.activeTab === "planning";
  const isTrends = state.activeTab === "trends";
  const isAdminTab = state.activeTab === "admin";
  const isAnalystFamily = state.activeTab === "analyst" || isTrends;

  const tieChecks = state.workspace?.report.checks ?? [];
  const passedCount = tieChecks.filter((c) => c.passed).length;
  const trendsTie = state.trendsData?.tie_out;
  const statusChipHtml = isMonitoring
    ? `<span class="badge is-ok">Rentang aktif: ${esc(fmtDateId(state.monStartDate))} s.d. ${esc(fmtDateId(state.monEndDate))}</span>`
    : isPlanning
      ? `<span class="badge is-ok">FY ${state.planFiscalYear} | ${state.planMode === "budget" ? "Anggaran 12 Bulan" : state.planCadence === "quarterly" ? "Prakiraan Triwulanan" : "Prakiraan Bulanan"}</span>`
      : isTrends
        ? trendsTie
          ? `<span class="badge ${trendsTie.is_balanced ? "is-ok" : "is-warn"} tabular">Rekonsiliasi ${trendsTie.passed_count}/${trendsTie.total_count}${trendsTie.is_balanced ? " Cocok (Rp 0)" : ""}</span>`
          : `<span class="badge">${esc(fmtCycleLabel(state.cycle))}</span>`
        : tieChecks.length > 0
          ? `<span class="badge ${state.workspace?.report.ready ? "is-ok" : "is-warn"}">Rekonsiliasi ${passedCount}/${tieChecks.length}${state.workspace?.report.ready ? " Cocok" : ""}</span>`
          : `<span class="badge">${esc(fmtCycleLabel(state.cycle))}</span>`;

  const scopeBadgeText = (s: ScopeItem): string => {
    if (s.is_group || s.entity_level === "group") return "Grup";
    if (s.entity_level === "branch") {
      return s.reporting_scope === "pnl_cash_only" ? "Cabang | L/R & Kas" : "Cabang";
    }
    if (s.has_children && (s.children_count ?? 0) > 0) {
      return `Unit | ${s.children_count} Cabang`;
    }
    return "Unit";
  };

  const popoverItemsHtml = session.scopes
    .map((s) => {
      const isActive = s.company_id === state.companyId && s.entity_id === state.entityId;
      const isBranch = s.entity_level === "branch";
      return `
        <button type="button" class="unit-opt${isBranch ? " is-branch" : ""}" role="menuitemradio" data-popover-scope="${esc(s.company_id)}::${esc(s.entity_id)}" aria-checked="${isActive}">
          <span class="unit-opt-name">${esc(s.entity_name)}</span>
          <span class="badge ${isActive ? "is-ok" : ""}">${esc(scopeBadgeText(s))}</span>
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

  const trendsRangeFieldHtml =
    isTrends && state.cycle === "monthly"
      ? `<div class="field">
          <span class="field-label" id="lbl-trends-range">Rentang Periode</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-range">
            ${([3, 6, 12] as TrendsRangeMonths[])
              .map(
                (r) =>
                  `<button type="button" class="seg-btn" data-trends-range="${r}" aria-pressed="${state.trendsRange === r}">${r} Bulan</button>`,
              )
              .join("")}
          </div>
        </div>`
      : "";

  const contextualControlsHtml = isMonitoring || isPlanning || isAdminTab
    ? `<div class="ctx-right">${statusChipHtml}</div>`
    : `
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${cycleButtons}</div>
        </div>
        ${trendsRangeFieldHtml}
        <div class="field">
          <label for="ctx-period">${isTrends ? "Periode Akhir" : "Periode"}</label>
          <select id="ctx-period">${periodOptions}</select>
        </div>
        <div class="ctx-right">${statusChipHtml}</div>
      </div>
    `;

  const subtitleText = isAdminTab
    ? `Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${session.company_id}`
    : isMonitoring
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
    trends: "Tren Perubahan Kinerja",
    reporting: "Laporan Resmi Direksi",
    admin: "Pengaturan Admin dan Entitas",
  };

  const sheetUnitButtons = session.scopes
    .map((s) => {
      const isActive = s.company_id === state.companyId && s.entity_id === state.entityId;
      const isBranch = s.entity_level === "branch";
      return `<button type="button" class="btn ${isActive ? "btn-primary" : ""}${isBranch ? " is-branch" : ""}" style="width:100%; justify-content:space-between;${isBranch ? " padding-left:24px;" : ""}" data-sheet-scope="${esc(s.company_id)}::${esc(s.entity_id)}"><span>${esc(s.entity_name)}</span><span>${esc(scopeBadgeText(s))}</span></button>`;
    })
    .join("");

  container.innerHTML = `
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div class="brand-copy">
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${esc(session.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${state.activeTab === "monitoring"}">Monitoring Harian</button>
            <button type="button" role="tab" class="nav-tab" data-ws="planning" aria-selected="${state.activeTab === "planning"}">Anggaran &amp; Prakiraan</button>
            <div class="nav-tab-wrap" id="analyst-menu-wrap">
              <button
                type="button"
                role="tab"
                class="nav-tab"
                id="btn-analyst-dropdown"
                aria-selected="${isAnalystFamily}"
                aria-expanded="${state.analystDropdownOpen}"
                aria-haspopup="menu"
                aria-controls="analyst-dropdown"
              >Ruang Analis <span class="nav-caret" aria-hidden="true">&#9662;</span></button>
              <div class="nav-dropdown ${state.analystDropdownOpen ? "is-open" : ""}" id="analyst-dropdown" role="menu" aria-label="Menu Ruang Analis">
                <button type="button" class="nav-dd-item ${state.activeTab === "analyst" ? "is-active" : ""}" role="menuitem" data-ws="analyst">
                  <strong>Kertas Kerja 5 FAT</strong>
                  <span>Tutup buku, 5 laporan, rekonsiliasi, dan temuan</span>
                </button>
                <button type="button" class="nav-dd-item ${isTrends ? "is-active" : ""}" role="menuitem" data-ws="trends">
                  <strong>Tren Perubahan</strong>
                  <span>Komposisi segmen, jembatan pendorong, dan neraca 3 periode</span>
                </button>
              </div>
            </div>
            <button type="button" role="tab" class="nav-tab" data-ws="reporting" aria-selected="${state.activeTab === "reporting"}">Laporan Resmi</button>
            ${
              session.is_admin && !session.is_demo
                ? `<button type="button" role="tab" class="nav-tab" data-ws="admin" aria-selected="${state.activeTab === "admin"}">Admin</button>`
                : ""
            }
          </nav>

          <div class="nav-right-cluster">
            <button
              type="button"
              class="mob-top-unit-btn"
              id="btn-mob-top-unit"
              aria-expanded="${state.mobileSheetOpen}"
              aria-controls="mobile-unit-sheet"
              title="${esc(scope?.entity_name ?? state.entityId)}"
            >
              <span>${esc(scope?.entity_name ?? state.entityId)}</span>
              <span aria-hidden="true">&#9662;</span>
            </button>
            ${renderNotificationBellButtonHtml(state)}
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
              ${session.is_demo ? `<span class="badge is-warn" id="badge-demo-readonly">Mode Demo (Baca Saja)</span>` : ""}
              <span class="nav-user" title="${esc(session.full_name)}">${esc(session.full_name)}</span>
              <button type="button" class="btn" id="btn-logout">Keluar</button>
            </div>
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
      <button type="button" class="mob-btn" id="btn-mob-analyst" aria-selected="${isAnalystFamily}" aria-expanded="${state.mobileAnalystSheetOpen}" aria-controls="mobile-analyst-sheet">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${state.activeTab === "reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${state.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${renderNotificationDrawerHtml(state)}
    ${renderAssistantDockHtml(state)}

    <div class="sheet-backdrop ${state.mobileAnalystSheetOpen ? "is-open" : ""}" id="analyst-sheet-backdrop" aria-hidden="${!state.mobileAnalystSheetOpen}"></div>
    <div class="mobile-sheet ${state.mobileAnalystSheetOpen ? "is-open" : ""}" id="mobile-analyst-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-analyst-sheet-title" aria-hidden="${!state.mobileAnalystSheetOpen}">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="card-head">
        <h2 id="mob-analyst-sheet-title">Ruang Analis</h2>
        <button type="button" class="btn" id="btn-close-analyst-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        <button type="button" class="btn ${state.activeTab === "analyst" ? "btn-primary" : ""}" style="width:100%; justify-content:space-between;" data-ws="analyst">
          <span>Kertas Kerja 5 FAT</span>
          <span>Laporan</span>
        </button>
        <button type="button" class="btn ${isTrends ? "btn-primary" : ""}" style="width:100%; justify-content:space-between;" data-ws="trends">
          <span>Tren Perubahan</span>
          <span>Suplemen</span>
        </button>
      </div>
    </div>

    <div class="sheet-backdrop ${state.mobileSheetOpen ? "is-open" : ""}" id="sheet-backdrop" aria-hidden="${!state.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${state.mobileSheetOpen ? "is-open" : ""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!state.mobileSheetOpen}">
      <div class="sheet-handle" aria-hidden="true"></div>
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

  container.querySelector("#btn-analyst-dropdown")?.addEventListener("click", (e) => {
    e.stopPropagation();
    handlers.onToggleAnalystDropdown(!state.analystDropdownOpen);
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

  container.querySelectorAll<HTMLButtonElement>("[data-trends-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = Number(btn.dataset.trendsRange) as TrendsRangeMonths;
      if (r === 3 || r === 6 || r === 12) handlers.onSelectTrendsRange(r);
    });
  });

  container.querySelector<HTMLSelectElement>("#ctx-period")?.addEventListener("change", (e) => {
    handlers.onSelectPeriod((e.target as HTMLSelectElement).value);
  });

  container.querySelector("#btn-mob-top-unit")?.addEventListener("click", () => {
    handlers.onToggleMobileSheet(!state.mobileSheetOpen);
  });
  container.querySelector("#btn-mob-analyst")?.addEventListener("click", () => {
    handlers.onToggleMobileAnalystSheet(!state.mobileAnalystSheetOpen);
  });
  container.querySelector("#btn-close-analyst-sheet")?.addEventListener("click", () => {
    handlers.onToggleMobileAnalystSheet(false);
  });
  container.querySelector("#analyst-sheet-backdrop")?.addEventListener("click", () => {
    handlers.onToggleMobileAnalystSheet(false);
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

  bindNotificationDrawer(container, state, handlers);
  bindAssistantDock(container, state, handlers);

  const slot = container.querySelector<HTMLElement>("#workspace-slot");
  if (slot) {
    renderWorkspaceContent(slot);
  }
}
