import { esc } from "../utils/format";

export interface ChartTooltipRow {
  label: string;
  value: string;
  dot?: string;
  tone?: "pos" | "neg" | "neutral";
}

export interface ChartTooltipPayload {
  title: string;
  badge?: string;
  badgeTone?: "ok" | "warn" | "danger" | "accent";
  rows: ChartTooltipRow[];
}

export function encodeChartTip(payload: ChartTooltipPayload): string {
  return encodeURIComponent(JSON.stringify(payload));
}

function decodeChartTip(raw: string | undefined): ChartTooltipPayload | null {
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as ChartTooltipPayload;
  } catch {
    return null;
  }
}

function renderTooltipInnerHtml(tip: ChartTooltipPayload): string {
  const badgeHtml = tip.badge
    ? `<span class="vf-tip-badge ${tip.badgeTone ? `is-${tip.badgeTone}` : ""}">${esc(tip.badge)}</span>`
    : "";
  const rowsHtml = tip.rows
    .map((r) => {
      const dotHtml = r.dot ? `<span class="vf-tip-dot" style="background:${esc(r.dot)};"></span>` : "";
      const valCls = r.tone === "pos" ? "is-pos" : r.tone === "neg" ? "is-neg" : "";
      return `
        <div class="vf-tip-row">
          <span class="vf-tip-lbl">${dotHtml}${esc(r.label)}</span>
          <strong class="vf-tip-val ${valCls}">${esc(r.value)}</strong>
        </div>
      `;
    })
    .join("");
  return `
    <div class="vf-tip-head">
      <span class="vf-tip-title">${esc(tip.title)}</span>
      ${badgeHtml}
    </div>
    <div class="vf-tip-rows">${rowsHtml}</div>
  `;
}

let activeClearFn: (() => void) | null = null;
let globalListenersAttached = false;

function ensureGlobalDismissListeners(): void {
  if (globalListenersAttached) return;
  globalListenersAttached = true;

  document.addEventListener("pointerdown", (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || !target.closest(".chart-stage")) {
      activeClearFn?.();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      activeClearFn?.();
    }
  });
}

export function bindInteractiveCharts(container: HTMLElement): void {
  ensureGlobalDismissListeners();

  container.querySelectorAll<HTMLElement>(".chart-stage").forEach((stage) => {
    if (stage.closest("#print-report")) return;
    const svg = stage.querySelector<SVGSVGElement>("svg.chart-svg");
    if (!svg) return;

    let tooltip = stage.querySelector<HTMLDivElement>(".vf-chart-tooltip");
    if (!tooltip) {
      tooltip = document.createElement("div");
      tooltip.className = "vf-chart-tooltip";
      tooltip.setAttribute("role", "tooltip");
      tooltip.setAttribute("aria-hidden", "true");
      stage.appendChild(tooltip);
    }

    const crosshair = svg.querySelector<SVGLineElement>(".vf-crosshair");
    const cols = Array.from(svg.querySelectorAll<SVGGElement>(".vf-chart-col"));
    if (cols.length === 0) return;

    let currentCol: SVGGElement | null = null;

    const clearHover = (): void => {
      svg.classList.remove("has-hover");
      cols.forEach((c) => c.classList.remove("is-hovered"));
      if (crosshair) crosshair.classList.remove("is-visible");
      tooltip.classList.remove("is-visible");
      tooltip.setAttribute("aria-hidden", "true");
      currentCol = null;
      if (activeClearFn === clearHover) {
        activeClearFn = null;
      }
    };

    const positionTooltip = (col: SVGGElement, clientY?: number): void => {
      const stageRect = stage.getBoundingClientRect();
      const colRect = col.getBoundingClientRect();
      const tipW = tooltip.offsetWidth || 220;
      const tipH = tooltip.offsetHeight || 110;
      const pad = 8;

      const colCenterX = colRect.left + colRect.width / 2 - stageRect.left;
      const placeLeft = colCenterX > stageRect.width * 0.56;
      const rawLeft = placeLeft ? colCenterX - tipW - 14 : colCenterX + 14;
      const clampedLeft = Math.max(pad, Math.min(stageRect.width - tipW - pad, rawLeft));

      const anchorY =
        clientY !== undefined
          ? clientY - stageRect.top - tipH * 0.55
          : colRect.top - stageRect.top + 6;
      const clampedTop = Math.max(pad, Math.min(Math.max(pad, stageRect.height - tipH - pad), anchorY));

      tooltip.style.setProperty("--tip-x", `${Math.round(clampedLeft)}px`);
      tooltip.style.setProperty("--tip-y", `${Math.round(clampedTop)}px`);
    };

    const activateCol = (col: SVGGElement, clientY?: number): void => {
      const tip = decodeChartTip(col.dataset.vfTip);
      if (!tip) return;

      if (activeClearFn && activeClearFn !== clearHover) {
        activeClearFn();
      }
      activeClearFn = clearHover;

      if (currentCol !== col) {
        currentCol = col;
        svg.classList.add("has-hover");
        cols.forEach((c) => c.classList.toggle("is-hovered", c === col));

        const cxAttr = col.dataset.cx;
        if (crosshair && cxAttr) {
          crosshair.setAttribute("x1", cxAttr);
          crosshair.setAttribute("x2", cxAttr);
          crosshair.classList.add("is-visible");
        }

        tooltip.innerHTML = renderTooltipInnerHtml(tip);
        tooltip.classList.add("is-visible");
        tooltip.setAttribute("aria-hidden", "false");
      }

      positionTooltip(col, clientY);
    };

    cols.forEach((col) => {
      col.addEventListener("pointerenter", (e) => {
        activateCol(col, e.pointerType === "mouse" ? e.clientY : undefined);
      });
      col.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse") {
          activateCol(col, e.clientY);
        }
      });
      col.addEventListener("focusin", () => {
        activateCol(col);
      });
      col.addEventListener("click", () => {
        activateCol(col);
      });
    });

    svg.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") {
        clearHover();
      }
    });

    stage.addEventListener("focusout", (e) => {
      const next = e.relatedTarget as Node | null;
      if (!next || !stage.contains(next)) {
        clearHover();
      }
    });
  });
}
