import { esc } from "../utils/format";

export interface KpiMetricOption {
  key: string;
  title: string;
  shortTitle?: string;
  valueText: string;
  badgeText?: string;
  badgeClass?: string;
  footHtml: string;
}

const KPI_STORAGE_KEY = "verifat_kpi_slots_v1";

const CLOSE_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const RESET_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function loadSavedKpiSlots(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(KPI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [scope, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        const clean = list.filter((x): x is string => typeof x === "string" && x.length > 0);
        if (clean.length > 0) out[scope] = clean;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveKpiSlots(slots: Record<string, string[]>): void {
  try {
    const keys = Object.keys(slots);
    if (keys.length === 0) {
      window.localStorage.removeItem(KPI_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(KPI_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi peramban
  }
}

export function resolveKpiSlotKeys(
  saved: Record<string, string[]>,
  scopeKey: string,
  catalog: KpiMetricOption[],
  defaultKeys: string[],
  slotCount = 4,
): string[] {
  const validKeys = new Set(catalog.map((c) => c.key));
  const targetLen = Math.min(slotCount, catalog.length);
  const picked: string[] = [];

  const pushUnique = (k: string): void => {
    if (picked.length < targetLen && validKeys.has(k) && !picked.includes(k)) {
      picked.push(k);
    }
  };

  for (const k of saved[scopeKey] ?? []) pushUnique(k);
  for (const k of defaultKeys) pushUnique(k);
  for (const item of catalog) pushUnique(item.key);
  return picked;
}

export function applyKpiSlotSelection(
  currentKeys: string[],
  slotIdx: number,
  chosenKey: string,
): { nextKeys: string[]; swappedIdx: number | null } {
  const nextKeys = [...currentKeys];
  if (slotIdx < 0 || slotIdx >= nextKeys.length) {
    return { nextKeys, swappedIdx: null };
  }
  const prevKey = nextKeys[slotIdx];
  if (prevKey === chosenKey) {
    return { nextKeys, swappedIdx: null };
  }
  const existingIdx = nextKeys.indexOf(chosenKey);
  if (existingIdx >= 0) {
    nextKeys[slotIdx] = chosenKey;
    nextKeys[existingIdx] = prevKey;
    return { nextKeys, swappedIdx: existingIdx };
  }
  nextKeys[slotIdx] = chosenKey;
  return { nextKeys, swappedIdx: null };
}

function renderHeroFrontInner(item: KpiMetricOption): string {
  return `
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${esc(item.title)}</span>
      ${item.badgeText ? `<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${item.badgeClass ?? ""}">${esc(item.badgeText)}</span></div>` : ""}
    </div>
    <div class="kpi-num kpi-hero-num">${esc(item.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${item.footHtml}</div>
  `;
}

function renderHeroBackOptions(catalog: KpiMetricOption[], activeKeys: string[]): string {
  const heroKey = activeKeys[0];
  return catalog
    .map((opt) => {
      const isCurrent = opt.key === heroKey;
      const inOtherSlot = !isCurrent && activeKeys.includes(opt.key);
      const tag = isCurrent ? "Aktif" : inOtherSlot ? "Tukar" : "";
      return `
        <button
          type="button"
          class="kpi-back-opt ${isCurrent ? "is-active" : ""}"
          role="option"
          aria-selected="${isCurrent}"
          data-kpi-back-pick="${esc(opt.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${esc(opt.shortTitle ?? opt.title)}</span>
            ${tag ? `<span class="kpi-back-opt-tag ${isCurrent ? "is-active" : ""}">${tag}</span>` : ""}
          </span>
          <span class="kpi-back-opt-val">${esc(opt.valueText)}</span>
        </button>
      `;
    })
    .join("");
}

function renderCompactRowInner(item: KpiMetricOption): string {
  const displayTitle = item.shortTitle ?? item.title;
  return `
    <div class="kpi-compact-meta">
      <div class="kpi-compact-top">
        <span class="kpi-compact-title">${esc(displayTitle)}</span>
        ${item.badgeText ? `<span class="badge kpi-compact-badge ${item.badgeClass ?? ""}">${esc(item.badgeText)}</span>` : ""}
      </div>
      <div class="kpi-foot kpi-compact-foot">${item.footHtml}</div>
    </div>
    <div class="kpi-compact-right">
      <div class="kpi-num kpi-compact-val">${esc(item.valueText)}</div>
    </div>
  `;
}

export function renderInteractiveKpiSplit6040(
  scopeKey: string,
  catalog: KpiMetricOption[],
  activeKeys: string[],
): string {
  const byKey = new Map(catalog.map((c) => [c.key, c]));
  const items = activeKeys.map((k) => byKey.get(k)).filter((x): x is KpiMetricOption => Boolean(x));
  if (items.length === 0) return "";
  const [hero, ...rightItems] = items;

  return `
    <div class="kpi-split-60-40" data-kpi-scope="${esc(scopeKey)}">
      <div class="hero-flip-scene" data-kpi-hero-scene="${esc(scopeKey)}">
        <div class="hero-flip-inner" data-kpi-hero-inner>
          <div
            class="kpi-hero-card hero-flip-face hero-flip-front"
            role="button"
            tabindex="0"
            aria-expanded="false"
            aria-label="Ubah metrik utama: ${esc(hero.title)}"
            data-kpi-slot="0"
          >
            ${renderHeroFrontInner(hero)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${renderHeroBackOptions(catalog, activeKeys)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${CLOSE_ICON_SVG}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${RESET_ICON_SVG}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${rightItems
          .map((it, idx) => {
            const slotIdx = idx + 1;
            return `
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${slotIdx}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${slotIdx}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${esc(it.shortTitle ?? it.title)}"
                >
                  ${renderCompactRowInner(it)}
                </button>
              </div>
            `;
          })
          .join("")}
      </div>
    </div>
  `;
}

export interface KpiPickerBindOptions {
  root: HTMLElement;
  scopeKey: string;
  catalog: KpiMetricOption[];
  defaultKeys: string[];
  activeKeys: string[];
  onChangeSlots: (scopeKey: string, nextKeys: string[] | null) => void;
}

let activeDismissCleanup: (() => void) | null = null;

export function bindInteractiveKpiSplit6040(opts: KpiPickerBindOptions): void {
  if (activeDismissCleanup) {
    activeDismissCleanup();
    activeDismissCleanup = null;
  }

  const container = opts.root.querySelector<HTMLElement>(`[data-kpi-scope="${CSS.escape(opts.scopeKey)}"]`);
  if (!container) return;

  const byKey = new Map(opts.catalog.map((c) => [c.key, c]));
  let currentKeys = [...opts.activeKeys];
  let openPopoverSlot: number | null = null;
  let popoverEl: HTMLElement | null = null;
  let backdropEl: HTMLElement | null = null;

  const heroInner = container.querySelector<HTMLElement>("[data-kpi-hero-inner]");
  const heroFront = container.querySelector<HTMLElement>('[data-kpi-slot="0"]');
  const heroBack = container.querySelector<HTMLElement>(".kpi-hero-back");
  const heroBackGrid = container.querySelector<HTMLElement>("[data-kpi-back-grid]");

  const flashSwapped = (el: HTMLElement | null): void => {
    if (!el) return;
    el.classList.remove("is-swapped");
    void el.offsetWidth;
    el.classList.add("is-swapped");
    window.setTimeout(() => el.classList.remove("is-swapped"), 480);
  };

  const setHeroFlipped = (flipped: boolean): void => {
    if (!heroInner || !heroFront || !heroBack) return;
    heroInner.classList.toggle("is-flipped", flipped);
    heroFront.setAttribute("aria-expanded", String(flipped));
    heroBack.setAttribute("aria-hidden", String(!flipped));
  };

  const closePopover = (): void => {
    if (openPopoverSlot !== null) {
      const btn = container.querySelector<HTMLButtonElement>(`[data-kpi-slot="${openPopoverSlot}"]`);
      btn?.setAttribute("aria-expanded", "false");
    }
    openPopoverSlot = null;
    if (popoverEl) {
      popoverEl.remove();
      popoverEl = null;
    }
    if (backdropEl) {
      backdropEl.remove();
      backdropEl = null;
    }
  };

  const syncDomInPlace = (changedSlots: number[]): void => {
    const heroOpt = byKey.get(currentKeys[0]);
    if (heroFront && heroOpt) {
      heroFront.innerHTML = renderHeroFrontInner(heroOpt);
      heroFront.setAttribute("aria-label", `Ubah metrik utama: ${heroOpt.title}`);
    }
    if (heroBackGrid) {
      heroBackGrid.innerHTML = renderHeroBackOptions(opts.catalog, currentKeys);
    }

    for (let slotIdx = 1; slotIdx < currentKeys.length; slotIdx += 1) {
      const btn = container.querySelector<HTMLButtonElement>(`[data-kpi-slot="${slotIdx}"]`);
      const opt = byKey.get(currentKeys[slotIdx]);
      if (btn && opt) {
        btn.innerHTML = renderCompactRowInner(opt);
        btn.setAttribute("aria-label", `Ubah metrik: ${opt.shortTitle ?? opt.title}`);
      }
    }

    for (const sIdx of changedSlots) {
      if (sIdx === 0) flashSwapped(heroFront);
      else flashSwapped(container.querySelector<HTMLElement>(`[data-kpi-slot="${sIdx}"]`));
    }
  };

  const commitSelection = (slotIdx: number, chosenKey: string, fromHero: boolean): void => {
    const { nextKeys, swappedIdx } = applyKpiSlotSelection(currentKeys, slotIdx, chosenKey);
    const changed = nextKeys.some((k, i) => k !== currentKeys[i]);
    currentKeys = nextKeys;
    if (changed) {
      opts.onChangeSlots(opts.scopeKey, [...currentKeys]);
      const affected = swappedIdx !== null ? [slotIdx, swappedIdx] : [slotIdx];
      syncDomInPlace(affected);
    }
    if (fromHero) {
      setHeroFlipped(false);
    } else {
      closePopover();
    }
  };

  const resetToDefaults = (fromHero: boolean): void => {
    const defaults = resolveKpiSlotKeys({}, opts.scopeKey, opts.catalog, opts.defaultKeys, currentKeys.length);
    currentKeys = defaults;
    opts.onChangeSlots(opts.scopeKey, null);
    syncDomInPlace(defaults.map((_, idx) => idx));
    if (fromHero) {
      setHeroFlipped(false);
    } else {
      closePopover();
    }
  };

  const openPopoverForSlot = (slotIdx: number): void => {
    setHeroFlipped(false);
    if (openPopoverSlot === slotIdx) {
      closePopover();
      return;
    }
    closePopover();

    const wrap = container.querySelector<HTMLElement>(`[data-kpi-slot-wrap="${slotIdx}"]`);
    const triggerBtn = container.querySelector<HTMLButtonElement>(`[data-kpi-slot="${slotIdx}"]`);
    if (!wrap || !triggerBtn) return;

    openPopoverSlot = slotIdx;
    triggerBtn.setAttribute("aria-expanded", "true");

    const curKey = currentKeys[slotIdx];
    const itemsHtml = opts.catalog
      .map((opt) => {
        const isCurrent = opt.key === curKey;
        const inOtherSlot = !isCurrent && currentKeys.includes(opt.key);
        const tag = isCurrent ? "Aktif" : inOtherSlot ? "Tukar" : "";
        return `
          <button
            type="button"
            class="kpi-pop-opt ${isCurrent ? "is-active" : ""}"
            role="option"
            aria-selected="${isCurrent}"
            data-kpi-pop-pick="${esc(opt.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${esc(opt.shortTitle ?? opt.title)}</span>
              ${tag ? `<span class="kpi-pop-tag ${isCurrent ? "is-active" : ""}">${tag}</span>` : ""}
            </span>
            <span class="kpi-pop-opt-val">${esc(opt.valueText)}</span>
          </button>
        `;
      })
      .join("");

    backdropEl = document.createElement("div");
    backdropEl.className = "kpi-popover-backdrop";
    backdropEl.addEventListener("click", () => closePopover());
    document.body.appendChild(backdropEl);

    popoverEl = document.createElement("div");
    popoverEl.className = "kpi-popover";
    popoverEl.setAttribute("role", "dialog");
    popoverEl.setAttribute("aria-label", "Pilih variabel kartu");
    popoverEl.innerHTML = `
      <div class="kpi-pop-head">
        <span class="kpi-pop-title">Pilih Variabel</span>
        <div class="kpi-pop-head-actions">
          <button type="button" class="kpi-pop-reset" data-kpi-reset="pop">Atur Ulang Bawaan</button>
          <button type="button" class="kpi-pop-close" data-kpi-close="pop" aria-label="Tutup menu variabel">Tutup</button>
        </div>
      </div>
      <div class="kpi-pop-list" role="listbox" aria-label="Daftar variabel cakupan aktif">
        ${itemsHtml}
      </div>
    `;

    popoverEl.addEventListener("click", (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      const pickBtn = target.closest<HTMLButtonElement>("[data-kpi-pop-pick]");
      if (pickBtn?.dataset.kpiPopPick) {
        commitSelection(slotIdx, pickBtn.dataset.kpiPopPick, false);
        triggerBtn.focus({ preventScroll: true });
        return;
      }
      if (target.closest('[data-kpi-reset="pop"]')) {
        resetToDefaults(false);
        triggerBtn.focus({ preventScroll: true });
        return;
      }
      if (target.closest('[data-kpi-close="pop"]')) {
        closePopover();
        triggerBtn.focus({ preventScroll: true });
      }
    });

    wrap.appendChild(popoverEl);
  };

  heroFront?.addEventListener("click", () => {
    closePopover();
    setHeroFlipped(true);
  });

  heroFront?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      closePopover();
      setHeroFlipped(true);
    }
  });

  heroBack?.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const pickBtn = target.closest<HTMLButtonElement>("[data-kpi-back-pick]");
    if (pickBtn?.dataset.kpiBackPick) {
      commitSelection(0, pickBtn.dataset.kpiBackPick, true);
      heroFront?.focus({ preventScroll: true });
      return;
    }
    if (target.closest('[data-kpi-reset="hero"]')) {
      resetToDefaults(true);
      heroFront?.focus({ preventScroll: true });
      return;
    }
    if (target.closest('[data-kpi-close="hero"]')) {
      setHeroFlipped(false);
      heroFront?.focus({ preventScroll: true });
    }
  });

  container.querySelectorAll<HTMLButtonElement>(".kpi-compact-row[data-kpi-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slotIdx = Number(btn.dataset.kpiSlot ?? 0);
      if (slotIdx >= 1) openPopoverForSlot(slotIdx);
    });
  });

  const onDocClick = (ev: MouseEvent): void => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    const target = ev.target as Node | null;
    if (!target) return;
    if (openPopoverSlot !== null && popoverEl && !popoverEl.contains(target)) {
      const wrap = container.querySelector(`[data-kpi-slot-wrap="${openPopoverSlot}"]`);
      if (!wrap?.contains(target)) closePopover();
    }
    if (heroInner?.classList.contains("is-flipped") && !heroInner.contains(target)) {
      setHeroFlipped(false);
    }
  };

  const onDocKeydown = (ev: KeyboardEvent): void => {
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (ev.key !== "Escape") return;
    if (openPopoverSlot !== null) {
      const slotIdx = openPopoverSlot;
      closePopover();
      container.querySelector<HTMLButtonElement>(`[data-kpi-slot="${slotIdx}"]`)?.focus({ preventScroll: true });
    } else if (heroInner?.classList.contains("is-flipped")) {
      setHeroFlipped(false);
      heroFront?.focus({ preventScroll: true });
    }
  };

  const cleanup = (): void => {
    closePopover();
    document.removeEventListener("click", onDocClick);
    document.removeEventListener("keydown", onDocKeydown);
    if (activeDismissCleanup === cleanup) activeDismissCleanup = null;
  };

  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onDocKeydown);
  activeDismissCleanup = cleanup;
}
