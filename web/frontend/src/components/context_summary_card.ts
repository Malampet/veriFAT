import type { AppState } from "../state";
import { esc, fmtCompactPercent, fmtMoney, parseNumeric, versusClass } from "../utils/format";
import { renderContextSummarySkeleton } from "./skeleton";

export interface ContextSummaryHandlers {
  onToggleContextSummary: (collapsed: boolean) => void;
}

export const CHEVRON_TOGGLE_SVG = `<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function renderContextSummaryCardHtml(state: AppState, sectionTitle: string): string {
  const cs = state.contextSummary;
  const collapsed = state.contextSummaryCollapsed;

  if (!cs && !state.contextSummaryLoading) {
    return "";
  }

  const shaShort = cs?.source_sha256 ? cs.source_sha256.slice(0, 8) : "";
  const ariaLabel = collapsed
    ? `Buka Ringkasan Konteks (${sectionTitle})`
    : `Lipat Ringkasan Konteks (${sectionTitle})`;

  let bodyHtml = "";
  if (state.contextSummaryLoading && !cs) {
    bodyHtml = renderContextSummarySkeleton(sectionTitle);
  } else if (cs) {
    const highlights = (cs.highlights ?? []).slice(0, 3);
    const cardsHtml = highlights
      .map((h) => {
        const dVal = parseNumeric(h.delta_idr ?? null);
        const dPct = parseNumeric(h.delta_pct ?? null);
        let vsContent = `<span class="val-na">n.a.</span>`;
        if (dVal !== null || dPct !== null) {
          const signRef = dVal !== null ? dVal : (dPct ?? 0);
          const cls = versusClass(signRef, true, h.higher_is_better);
          const parts: string[] = [];
          if (dVal !== null) {
            const prefix = dVal > 0 ? "+" : "";
            parts.push(`${prefix}${fmtMoney(h.delta_idr ?? null)}`);
          }
          if (dPct !== null) {
            parts.push(`(${fmtCompactPercent(dPct, true)})`);
          }
          vsContent = `<span class="${cls}">${esc(parts.join(" "))}</span>`;
        }

        return `
          <div class="ctx-summary-item">
            <div class="ctx-summary-item-top">
              <span class="ctx-summary-lbl">${esc(h.label)}</span>
              <span class="badge">${esc(h.comparator_basis)}</span>
            </div>
            <div class="ctx-summary-val">${esc(fmtMoney(h.value_idr))}</div>
            <div class="ctx-summary-vs">
              <span>${esc(h.comparator_basis)}:</span>
              ${vsContent}
            </div>
            <p class="ctx-summary-exp">${esc(h.explanation)}</p>
          </div>
        `;
      })
      .join("");

    bodyHtml = `
      <p class="ctx-summary-headline">${esc(cs.headline)}</p>
      ${cardsHtml ? `<div class="ctx-summary-grid">${cardsHtml}</div>` : ""}
    `;
  }

  return `
    <section class="ctx-summary-card no-print ${collapsed ? "is-collapsed" : ""}" id="card-context-summary" aria-labelledby="ctx-summary-title">
      <div class="ctx-summary-head">
        <div class="ctx-summary-title-wrap">
          <span class="ctx-summary-kicker" id="ctx-summary-title">Ringkasan Konteks (${esc(sectionTitle)})</span>
          ${
            cs
              ? `<span class="badge is-ok" title="Hash sumber ${esc(cs.source_sha256)}">Terverifikasi SHA-256${shaShort ? ` (${esc(shaShort)})` : ""}</span>`
              : ""
          }
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-ctx-summary"
          aria-expanded="${!collapsed}"
          aria-controls="ctx-summary-body"
          aria-label="${esc(ariaLabel)}"
          title="${esc(ariaLabel)}"
        >
          ${CHEVRON_TOGGLE_SVG}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="ctx-summary-body" aria-hidden="${collapsed}">
        <div class="collapse-panel-inner">${bodyHtml}</div>
      </div>
    </section>
  `;
}

export function syncContextSummaryCollapseDom(collapsed: boolean, sectionTitle = ""): boolean {
  const card = document.getElementById("card-context-summary");
  const btn = document.getElementById("btn-toggle-ctx-summary");
  const body = document.getElementById("ctx-summary-body");
  if (!card || !btn || !body) return false;
  card.classList.toggle("is-collapsed", collapsed);
  btn.setAttribute("aria-expanded", String(!collapsed));
  body.setAttribute("aria-hidden", String(collapsed));
  const label = collapsed
    ? `Buka Ringkasan Konteks${sectionTitle ? ` (${sectionTitle})` : ""}`
    : `Lipat Ringkasan Konteks${sectionTitle ? ` (${sectionTitle})` : ""}`;
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", label);
  return true;
}

export function bindContextSummaryCard(
  container: HTMLElement,
  state: AppState,
  handlers: ContextSummaryHandlers,
): void {
  container.querySelector("#btn-toggle-ctx-summary")?.addEventListener("click", () => {
    handlers.onToggleContextSummary(!state.contextSummaryCollapsed);
  });
}
