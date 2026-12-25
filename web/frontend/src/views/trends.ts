import type {
  TrendsBridgeFactor,
  TrendsBridgeMode,
  TrendsEarningsSupplementResponse,
  TrendsMetricKey,
  TrendsMixMode,
  TrendsMobBridgeView,
  TrendsMobSuppView,
  TrendsSegmentItem,
  TrendsSuppTab,
} from "../api/types";
import { renderCardBlockSkeleton } from "../components/skeleton";
import type { AppState, TrendsDrawerMeta } from "../state";
import { esc, fmtCompactPercent, fmtDateId, fmtMoney, parseNumeric, versusClass } from "../utils/format";
import { formatAnalystCell } from "./analyst";

export interface TrendsHandlers {
  onReloadTrends: () => Promise<void>;
  onSelectMetric: (metric: TrendsMetricKey) => Promise<void>;
  onSelectMixMode: (mode: TrendsMixMode) => void;
  onSelectBridgeMode: (mode: TrendsBridgeMode) => Promise<void>;
  onSelectSuppTab: (tab: TrendsSuppTab) => void;
  onSelectMobSuppView: (view: TrendsMobSuppView) => void;
  onSelectMobBridgeView: (view: TrendsMobBridgeView) => void;
  onSelectFocusedIdx: (idx: number) => void;
  onExportXlsx: () => Promise<void>;
  onOpenDrilldown: (meta: TrendsDrawerMeta) => Promise<void>;
  onCloseDrilldown: () => void;
  onAskFiannce: (meta: TrendsDrawerMeta) => void;
}

const METRIC_OPTIONS: Array<{ key: TrendsMetricKey; label: string }> = [
  { key: "revenue", label: "Pendapatan Bersih" },
  { key: "ebitda", label: "EBITDA" },
  { key: "ebit", label: "Laba Usaha" },
  { key: "ocf", label: "Arus Kas Operasi" },
];

const METRIC_MORE_GROUPS: Array<{
  label: string;
  items: Array<{ key: TrendsMetricKey; label: string }>;
}> = [
  {
    label: "Laba Rugi",
    items: [
      { key: "gross_profit", label: "Laba Kotor" },
      { key: "cogs", label: "Harga Pokok Penjualan" },
      { key: "opex", label: "Beban Operasional" },
      { key: "net_income", label: "Laba Bersih" },
    ],
  },
  {
    label: "Arus Kas",
    items: [
      { key: "cash", label: "Kas & Setara Kas" },
      { key: "fcf", label: "Arus Kas Bebas" },
    ],
  },
  {
    label: "Neraca",
    items: [
      { key: "total_assets", label: "Total Aset" },
      { key: "ar", label: "Piutang Usaha (AR)" },
      { key: "inventory", label: "Persediaan" },
      { key: "ap", label: "Utang Usaha (AP)" },
      { key: "total_liabilities", label: "Total Liabilitas" },
      { key: "total_equity", label: "Total Ekuitas" },
    ],
  },
];

const METRIC_QUICK_KEYS = new Set<TrendsMetricKey>(METRIC_OPTIONS.map((m) => m.key));

const METRIC_DEFAULT_ACCOUNT: Record<TrendsMetricKey, string> = {
  revenue: "GRP-4100",
  gross_profit: "GRP-GP",
  cogs: "GRP-5100",
  opex: "GRP-6100",
  ebitda: "GRP-EBITDA",
  ebit: "GRP-EBIT",
  net_income: "GRP-NI",
  ocf: "CF-CFO",
  fcf: "CF-FCF",
  cash: "GRP-1110",
  total_assets: "GRP-1000",
  ar: "GRP-1120",
  inventory: "GRP-1130",
  ap: "GRP-2110",
  total_liabilities: "GRP-2000",
  total_equity: "GRP-3000",
};

const SEGMENT_COLORS = ["#141D2E", "#5266EB", "#3E8E7E", "#8B95C9", "#C27803", "#64748B"];
const ELIMINATION_COLOR = "#94A3B8";

let activeMqCallback: (() => void) | null = null;
let mqRegistered = false;

function ensureViewportListeners(): void {
  if (mqRegistered || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  mqRegistered = true;
  const onChange = () => {
    activeMqCallback?.();
  };
  const mqCompact = window.matchMedia("(max-width: 640px)");
  const mqMobile = window.matchMedia("(max-width: 767px)");
  mqCompact.addEventListener("change", onChange);
  mqMobile.addEventListener("change", onChange);
}

function isCompactChartViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth <= 640;
}

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth <= 767;
}

function segmentColor(seg: TrendsSegmentItem, idx: number): string {
  if (seg.is_elimination) return ELIMINATION_COLOR;
  return SEGMENT_COLORS[idx % SEGMENT_COLORS.length];
}

function fmtShortAxis(raw: number): string {
  const abs = Math.abs(raw);
  const sign = raw < 0 ? "-" : "";
  if (abs >= 1_000_000_000_000) return `${sign}${(abs / 1_000_000_000_000).toFixed(1).replace(".", ",")}T`;
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2).replace(".", ",")}M`;
  if (abs >= 1_000_000) return `${sign}${Math.round(abs / 1_000_000)}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

function fmtCompactRp(raw: string | number | null | undefined, signed = false): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  if (Math.abs(n) < 0.005) return "Rp 0";
  return fmtMoney(n, signed);
}

function fmtPctNullable(raw: string | number | null | undefined, signed = true): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  return fmtCompactPercent(n, signed);
}

function fmtShortLabel(label: string, compact: boolean, totalCount: number): string {
  if (compact || totalCount > 6) {
    return label.replace(" 2026", "").replace(" 2025", "").replace(" 2024", "").replace(" 26", "").replace(" 25", "");
  }
  return label;
}

function statusBadgeClass(tone: string): string {
  if (tone === "ok") return "is-ok";
  if (tone === "warn") return "is-warn";
  if (tone === "danger") return "is-danger";
  if (tone === "blue") return "is-accent";
  return "";
}

function renderMixLegendAndStrip(
  data: TrendsEarningsSupplementResponse,
  focusIdx: number,
  mixMode: TrendsMixMode,
): { stripHtml: string; legendHtml: string } {
  const tot = parseNumeric(data.totals_idr[focusIdx]) ?? 0;
  const prevTot = focusIdx > 0 ? parseNumeric(data.totals_idr[focusIdx - 1]) : null;
  let momText = "n.a.";
  let momCls = "val-na";
  if (prevTot !== null && Math.abs(prevTot) >= 0.005) {
    const pct = ((tot - prevTot) / Math.abs(prevTot)) * 100;
    momText = fmtCompactPercent(pct, true);
    momCls = versusClass(pct, true, data.higher_better ?? true);
  }

  const absSum = data.segments.reduce((acc, s) => acc + Math.abs(parseNumeric(s.values_idr[focusIdx]) ?? 0), 0);
  const hasNeg = data.segments.some((s) => (parseNumeric(s.values_idr[focusIdx]) ?? 0) < 0);

  const chips = data.segments
    .map((seg, sIdx) => {
      const val = parseNumeric(seg.values_idr[focusIdx]) ?? 0;
      const denom = hasNeg ? absSum : tot;
      const share = Math.abs(denom) >= 0.005 ? Math.round((Math.abs(val) / Math.abs(denom)) * 100) : null;
      const shareText = share !== null ? ` (${val < 0 ? "-" : ""}${share}%)` : "";
      return `
        <div class="trends-tap-chip">
          <div class="trends-tap-chip-name">
            <span class="trends-legend-swatch" style="background:${segmentColor(seg, sIdx)};"></span>
            <span>${esc(seg.label)}</span>
          </div>
          <div class="trends-tap-chip-val tabular">
            ${esc(fmtCompactRp(val))}
            <span class="trends-tap-share">${esc(shareText)}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const noteHtml = hasNeg && mixMode === "pct"
    ? `<p class="trends-inline-note">Porsi dihitung terhadap total nilai absolut segmen karena terdapat angka negatif atau eliminasi.</p>`
    : "";

  const stripHtml = `
    <div class="trends-tap-strip" id="trends-tap-strip" aria-live="polite">
      <div class="trends-tap-head">
        <span>Periode dipilih: <strong>${esc(data.period_labels[focusIdx] ?? data.period_id)}</strong></span>
        <span class="tabular">Total <strong>${esc(fmtCompactRp(tot))}</strong> | <span class="${momCls}">${esc(momText)}</span> vs lalu</span>
      </div>
      <div class="trends-tap-chips">${chips}</div>
      ${noteHtml}
    </div>
  `;

  const legendHtml = data.segments
    .map((seg, idx) => {
      const val = parseNumeric(seg.values_idr[focusIdx]) ?? 0;
      const denom = hasNeg ? absSum : tot;
      const share = Math.abs(denom) >= 0.005 ? `${val < 0 ? "-" : ""}${Math.round((Math.abs(val) / Math.abs(denom)) * 100)}%` : "n.a.";
      return `<span class="trends-legend-item"><i class="trends-legend-swatch" style="background:${segmentColor(seg, idx)};"></i><strong>${esc(seg.label)}</strong> <span class="tabular">(${esc(share)})</span></span>`;
    })
    .join("");

  return { stripHtml, legendHtml };
}

function renderMixChartSvg(
  data: TrendsEarningsSupplementResponse,
  focusIdx: number,
  mixMode: TrendsMixMode,
): { svgHtml: string; needsSwipe: boolean; hasNegGlobal: boolean } {
  const n = data.period_labels.length;
  const compact = isCompactChartViewport();
  const needsSwipe = compact && n > 6;

  if (n === 0) {
    return {
      svgHtml: `<div class="state-box"><p>Belum ada data seri periode untuk grafik komposisi ini.</p></div>`,
      needsSwipe: false,
      hasNegGlobal: false,
    };
  }

  const W = needsSwipe ? 580 : compact ? 350 : 620;
  const H = compact ? 236 : 268;
  const padL = compact ? 44 : 54;
  const padR = 14;
  const padT = 26;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  let maxPos = 0;
  let minNeg = 0;
  let hasNegGlobal = false;

  for (let i = 0; i < n; i++) {
    let posSum = 0;
    let negSum = 0;
    const absSum = data.segments.reduce((acc, s) => acc + Math.abs(parseNumeric(s.values_idr[i]) ?? 0), 0);
    for (const seg of data.segments) {
      const raw = parseNumeric(seg.values_idr[i]) ?? 0;
      if (raw < 0) hasNegGlobal = true;
      const plotVal = mixMode === "pct"
        ? absSum >= 0.005
          ? (Math.abs(raw) / absSum) * 100
          : 0
        : raw;
      if (plotVal >= 0) posSum += plotVal;
      else negSum += plotVal;
    }
    if (posSum > maxPos) maxPos = posSum;
    if (negSum < minNeg) minNeg = negSum;
  }

  if (mixMode === "pct") {
    maxPos = 100;
    minNeg = 0;
  } else {
    if (maxPos <= 0 && minNeg === 0) maxPos = 100;
    maxPos = maxPos > 0 ? maxPos * 1.15 : 0;
    minNeg = minNeg < 0 ? minNeg * 1.18 : 0;
  }

  const span = Math.max(1, maxPos - minNeg);
  const scaleY = (v: number) => padT + ((maxPos - v) / span) * plotH;
  const zeroY = scaleY(0);

  const slotW = plotW / n;
  const barW = Math.min(compact ? 36 : 48, Math.max(18, slotW * 0.56));
  const fontAxis = compact ? 10.5 : 10;
  const fontVal = compact ? (n > 8 ? 9 : 10) : n > 8 ? 9 : 10;

  let gridSvg = "";
  for (let g = 0; g <= 4; g++) {
    const val = maxPos - (span * g) / 4;
    const y = scaleY(val);
    const lbl = mixMode === "pct" ? `${Math.round(val)}%` : fmtShortAxis(val);
    gridSvg +=
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E4E8F2" stroke-width="1"/>` +
      `<text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" font-size="${fontAxis}" fill="#5B5876" text-anchor="end">${esc(lbl)}</text>`;
  }
  gridSvg += `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;

  let colsSvg = "";
  for (let i = 0; i < n; i++) {
    const cx = padL + slotW * i + slotW / 2;
    const bx = cx - barW / 2;
    const tot = parseNumeric(data.totals_idr[i]) ?? 0;
    const absSum = data.segments.reduce((acc, s) => acc + Math.abs(parseNumeric(s.values_idr[i]) ?? 0), 0);

    let posRunning = 0;
    let negRunning = 0;
    let rects = "";

    for (let sIdx = 0; sIdx < data.segments.length; sIdx++) {
      const seg = data.segments[sIdx];
      const raw = parseNumeric(seg.values_idr[i]) ?? 0;
      const plotVal = mixMode === "pct"
        ? absSum >= 0.005
          ? (Math.abs(raw) / absSum) * 100
          : 0
        : raw;
      if (Math.abs(plotVal) < 0.0001) continue;

      let yTop: number;
      let yBot: number;
      if (plotVal >= 0) {
        yBot = scaleY(posRunning);
        posRunning += plotVal;
        yTop = scaleY(posRunning);
      } else {
        yTop = scaleY(negRunning);
        negRunning += plotVal;
        yBot = scaleY(negRunning);
      }
      const h = Math.max(1.5, yBot - yTop);
      const rTop = sIdx === data.segments.length - 1 && plotVal >= 0 ? 3 : 0;
      rects += `<rect x="${bx.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${rTop}" fill="${segmentColor(seg, sIdx)}"/>`;
    }

    const peakY = scaleY(posRunning);
    const topLabel = mixMode === "pct"
      ? absSum >= 0.005
        ? `${Math.round((Math.abs(parseNumeric(data.segments[0]?.values_idr[i]) ?? 0) / absSum) * 100)}%`
        : "n.a."
      : fmtShortAxis(tot);
    const isFocus = i === focusIdx;
    const xLabel = fmtShortLabel(data.period_labels[i] ?? "", compact, n);
    const topTextY = Math.max(13, peakY - 6);
    const highlightTop = Math.min(padT - 8, peakY - 12);
    const highlightBot = Math.max(zeroY, scaleY(negRunning)) + 4;

    colsSvg +=
      `<g class="trends-bar-col" data-trends-col="${i}" role="button" tabindex="0" aria-label="Pilih periode ${esc(data.period_labels[i])}, total ${esc(fmtCompactRp(tot))}">` +
      `<rect x="${(padL + slotW * i).toFixed(1)}" y="${padT - 12}" width="${slotW.toFixed(1)}" height="${plotH + 38}" fill="transparent"/>` +
      (isFocus
        ? `<rect x="${(bx - 4).toFixed(1)}" y="${highlightTop.toFixed(1)}" width="${(barW + 8).toFixed(1)}" height="${Math.max(16, highlightBot - highlightTop).toFixed(1)}" rx="8" fill="rgba(82,102,235,0.08)" stroke="rgba(82,102,235,0.34)" stroke-dasharray="3,2"/>`
        : "") +
      rects +
      `<text x="${cx.toFixed(1)}" y="${topTextY.toFixed(1)}" font-size="${fontVal}" font-weight="700" fill="${isFocus ? "#5266EB" : "#1C1B29"}" text-anchor="middle">${esc(topLabel)}</text>` +
      `<text x="${cx.toFixed(1)}" y="${H - 10}" font-size="${fontAxis}" font-weight="${isFocus ? "700" : "500"}" fill="${isFocus ? "#141D2E" : "#5B5876"}" text-anchor="middle">${esc(xLabel)}</text>` +
      `</g>`;
  }

  const svgStyle = needsSwipe ? `style="min-width:580px;"` : "";
  const svgHtml = `<svg class="trends-chart-svg" id="trends-mix-svg" ${svgStyle} viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik komposisi ${esc(data.metric_label)}">${gridSvg}${colsSvg}</svg>`;
  return { svgHtml, needsSwipe, hasNegGlobal };
}

interface WaterfallNode {
  label: string;
  short: string;
  type: "base" | "pos" | "neg" | "end";
  y0: number;
  y1: number;
  val: number;
  detail: string;
  entityId: string;
  accountKey: string;
}

function buildBridgeNodes(data: TrendsEarningsSupplementResponse): WaterfallNode[] {
  const b = data.bridge;
  const startVal = parseNumeric(b.start_idr) ?? 0;
  const endVal = parseNumeric(b.end_idr) ?? 0;
  const defaultKey = METRIC_DEFAULT_ACCOUNT[data.metric];

  const nodes: WaterfallNode[] = [
    {
      label: `Awal: ${b.start_label}`,
      short: b.start_label,
      type: "base",
      y0: Math.min(0, startVal),
      y1: Math.max(0, startVal),
      val: startVal,
      detail: `Posisi awal ${b.start_label} pada cakupan ${data.entity_name}.`,
      entityId: data.entity_id,
      accountKey: defaultKey,
    },
  ];

  let running = startVal;
  for (const f of b.factors as TrendsBridgeFactor[]) {
    const delta = parseNumeric(f.delta_idr) ?? 0;
    const next = running + delta;
    nodes.push({
      label: f.label,
      short: f.label,
      type: delta >= 0 ? "pos" : "neg",
      y0: Math.min(running, next),
      y1: Math.max(running, next),
      val: delta,
      detail: f.detail || `Kontribusi ${f.label} pada jembatan pendorong.`,
      entityId: f.entity_id || data.entity_id,
      accountKey: f.drilldown_account_key || defaultKey,
    });
    running = next;
  }

  nodes.push({
    label: `Akhir: ${b.end_label}`,
    short: b.end_label,
    type: "end",
    y0: Math.min(0, endVal),
    y1: Math.max(0, endVal),
    val: endVal,
    detail: `Posisi akhir ${b.end_label} pada cakupan ${data.entity_name}.`,
    entityId: data.entity_id,
    accountKey: defaultKey,
  });

  return nodes;
}

function renderBridgeBody(
  data: TrendsEarningsSupplementResponse,
  state: AppState,
): { html: string; nodes: WaterfallNode[] } {
  const b = data.bridge;
  if (!b.available) {
    return {
      html: `<div class="state-box trends-unavail-box" role="status"><p>${esc(b.unavailable_reason || "Jembatan pendorong belum tersedia untuk cakupan dan basis pembanding ini.")}</p></div>`,
      nodes: [],
    };
  }

  const higherBetter = data.higher_better ?? true;
  const isFavorable = (val: number) => (higherBetter ? val >= 0 : val <= 0);
  const nodes = buildBridgeNodes(data);
  const compact = isCompactChartViewport();

  if (compact && state.trendsMobBridgeView === "list") {
    const maxRef = Math.max(Math.abs(parseNumeric(b.start_idr) ?? 0), Math.abs(parseNumeric(b.end_idr) ?? 0), 1);
    const maxDrv = Math.max(...b.factors.map((f) => Math.abs(parseNumeric(f.delta_idr) ?? 0)), 1);

    const listHtml = nodes
      .map((it, idx) => {
        const isTotal = it.type === "base" || it.type === "end";
        const good = isFavorable(it.val);
        const pctWidth = Math.max(10, Math.min(100, Math.round((Math.abs(it.val) / (isTotal ? maxRef : maxDrv)) * 100)));
        const barColor =
          it.type === "base" ? "#475569" : it.type === "end" ? "#5266EB" : good ? "#0F6B43" : "#B42318";
        const valCls = isTotal ? "" : good ? "is-versus vs-pos" : "is-versus vs-neg";
        const valStr = fmtCompactRp(it.val, !isTotal);
        const rowCls = it.type === "base" ? " is-base" : it.type === "end" ? " is-end" : "";
        return `
          <button type="button" class="trends-mob-bridge-row${rowCls}" data-trends-bridge-idx="${idx}">
            <div class="trends-mob-bridge-top">
              <strong>${esc(it.label)}</strong>
              <span class="tabular ${valCls}" style="font-weight:700;">${esc(valStr)}</span>
            </div>
            <div class="trends-mob-bridge-track">
              <div class="trends-mob-bridge-fill" style="width:${pctWidth}%; background:${barColor};"></div>
            </div>
            <div class="trends-mob-bridge-detail">${esc(it.detail)}</div>
          </button>
        `;
      })
      .join("");

    return { html: `<div class="trends-mob-bridge-list">${listHtml}</div>`, nodes };
  }

  const W = 500;
  const H = 268;
  const padL = 16;
  const padR = 16;
  const padT = 32;
  const padB = 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minYRaw = Math.min(0, ...nodes.map((it) => it.y0));
  const maxYRaw = Math.max(0, ...nodes.map((it) => it.y1));
  const maxY = maxYRaw > 0 ? maxYRaw * 1.16 : 1;
  const minY = minYRaw < 0 ? minYRaw * 1.18 : 0;
  const span = Math.max(1, maxY - minY);
  const scaleY = (v: number) => padT + ((maxY - v) / span) * plotH;
  const zeroY = scaleY(0);

  const slotW = plotW / nodes.length;
  const barW = Math.min(54, Math.max(24, slotW * 0.62));

  let svgBody = `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;

  nodes.forEach((it, idx) => {
    const cx = padL + slotW * idx + slotW / 2;
    const bx = cx - barW / 2;
    const topY = scaleY(it.y1);
    const botY = scaleY(it.y0);
    const h = Math.max(4, botY - topY);
    const good = isFavorable(it.val);
    const fill =
      it.type === "base" ? "#475569" : it.type === "end" ? "#5266EB" : good ? "#0F6B43" : "#B42318";

    if (idx < nodes.length - 1) {
      const connVal = it.type === "base" ? (it.val >= 0 ? it.y1 : it.y0) : it.val >= 0 ? it.y1 : it.y0;
      const cy = scaleY(connVal);
      const nextBx = padL + slotW * (idx + 1) + slotW / 2 - barW / 2;
      svgBody += `<line x1="${(bx + barW).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${nextBx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>`;
    }

    const isTotal = it.type === "base" || it.type === "end";
    const valTxt = `${!isTotal && it.val > 0 ? "+" : ""}${fmtShortAxis(it.val)}`;
    const lblColor = isTotal ? "#141D2E" : good ? "#0F6B43" : "#B42318";
    const shortLbl = it.short.length > 11 ? `${it.short.slice(0, 10)}.` : it.short;

    svgBody +=
      `<g class="trends-bridge-bar" data-trends-bridge-idx="${idx}" role="button" tabindex="0" aria-label="${esc(it.label)} ${esc(fmtCompactRp(it.val, !isTotal))}">` +
      `<rect x="${bx.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${fill}"/>` +
      `<text x="${cx.toFixed(1)}" y="${Math.max(14, topY - 7).toFixed(1)}" font-size="10" font-weight="700" fill="${lblColor}" text-anchor="middle">${esc(valTxt)}</text>` +
      `<text x="${cx.toFixed(1)}" y="${H - 16}" font-size="9.5" font-weight="${it.type === "end" ? "700" : "500"}" fill="${it.type === "end" ? "#141D2E" : "#5B5876"}" text-anchor="middle">${esc(shortLbl)}</text>` +
      `</g>`;
  });

  const svgEl = `<svg class="trends-chart-svg" id="trends-bridge-svg"${compact ? ` style="min-width:480px;"` : ""} viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik jembatan pendorong kinerja">${svgBody}</svg>`;
  const html = compact
    ? `<div class="trends-swipe-cue">Geser grafik jembatan ke samping untuk membaca seluruh faktor.</div><div class="trends-chart-scroll-x">${svgEl}</div>`
    : svgEl;
  return { html, nodes };
}

function renderSupplementSegments(
  data: TrendsEarningsSupplementResponse,
  state: AppState,
): string {
  const mobile = isMobileViewport();
  const showCards = mobile && state.trendsMobSuppView === "cards";
  const lastIdx = Math.max(0, data.period_labels.length - 1);
  const higherBetter = data.higher_better ?? true;

  if (showCards) {
    const cards = data.segments
      .map((seg, idx) => {
        const latestVal = seg.values_idr[lastIdx] ?? null;
        const priorCls = versusClass(seg.prior_change_pct, true, higherBetter);
        const yoyCls = versusClass(seg.yoy_change_pct, true, higherBetter);
        const spanCls = versusClass(seg.span_change_pct, true, higherBetter);
        return `
          <button type="button" class="trends-mob-seg-card" data-trends-seg-idx="${idx}">
            <div class="trends-mob-seg-top">
              <span class="trends-mob-seg-name">
                <span class="trends-legend-swatch" style="background:${segmentColor(seg, idx)};"></span>
                <span>${esc(seg.label)}</span>
              </span>
              <span class="trends-mob-seg-val tabular">${esc(fmtCompactRp(latestVal))}</span>
            </div>
            <div class="trends-mob-seg-metrics">
              <div class="trends-mob-seg-m">
                <small>Overhead</small>
                <strong class="tabular ${seg.overhead_ratio_pct === null ? "val-na" : ""}">${esc(fmtPctNullable(seg.overhead_ratio_pct, false))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>Periode Lalu</small>
                <strong class="tabular ${priorCls}">${esc(fmtPctNullable(seg.prior_change_pct, true))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>YoY</small>
                <strong class="tabular ${yoyCls}">${esc(fmtPctNullable(seg.yoy_change_pct, true))}</strong>
              </div>
            </div>
            <div class="trends-mob-seg-foot">
              <span>${esc(seg.tag || data.segment_type_label)} | Tren rentang: <strong class="tabular ${spanCls}">${esc(fmtPctNullable(seg.span_change_pct, true))}</strong></span>
              <span>Rincian</span>
            </div>
          </button>
        `;
      })
      .join("");

    const tot = data.totals_row;
    const totVal = tot.values_idr[lastIdx] ?? null;
    const totCard = `
      <div class="trends-mob-seg-card is-total">
        <div class="trends-mob-seg-top">
          <span class="trends-mob-seg-name"><span>${esc(tot.label)}</span></span>
          <span class="trends-mob-seg-val tabular">${esc(fmtCompactRp(totVal))}</span>
        </div>
        <div class="trends-mob-seg-metrics">
          <div class="trends-mob-seg-m">
            <small>Overhead</small>
            <strong class="tabular ${tot.overhead_ratio_pct === null ? "val-na" : ""}">${esc(fmtPctNullable(tot.overhead_ratio_pct, false))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>Periode Lalu</small>
            <strong class="tabular ${versusClass(tot.prior_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.prior_change_pct, true))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>YoY</small>
            <strong class="tabular ${versusClass(tot.yoy_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.yoy_change_pct, true))}</strong>
          </div>
        </div>
        <div class="trends-mob-seg-foot">
          <span>Tren rentang: <strong class="tabular ${versusClass(tot.span_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.span_change_pct, true))}</strong></span>
          <span class="tabular">Porsi 100%</span>
        </div>
      </div>
    `;

    return `<div class="trends-mob-seg-cards">${cards}${totCard}</div>`;
  }

  const periodHeaders = data.period_labels
    .map((lbl, idx) => `<th scope="col" class="num${idx === lastIdx ? " col-focus" : ""}">${esc(fmtShortLabel(lbl, false, data.period_labels.length))}</th>`)
    .join("");

  const segRows = data.segments
    .map((seg, idx) => {
      const valCells = data.period_labels
        .map((_, pIdx) => {
          const val = seg.values_idr[pIdx] ?? null;
          return `<td class="num${pIdx === lastIdx ? " col-focus" : ""}${val === null ? " val-na" : ""}">${esc(fmtCompactRp(val))}</td>`;
        })
        .join("");

      return `
        <tr class="is-clickable" data-trends-seg-idx="${idx}" role="button" tabindex="0">
          <th scope="row" class="trends-sticky-col">
            <div class="trends-row-seg">
              <span class="trends-legend-swatch" style="background:${segmentColor(seg, idx)};"></span>
              <span>${esc(seg.label)}</span>
              ${seg.tag ? `<span class="trends-row-tag">${esc(seg.tag)}</span>` : ""}
            </div>
          </th>
          ${valCells}
          <td class="num ${seg.overhead_ratio_pct === null ? "val-na" : ""}">${esc(fmtPctNullable(seg.overhead_ratio_pct, false))}</td>
          <td class="num ${versusClass(seg.prior_change_pct, true, higherBetter)}">${esc(fmtPctNullable(seg.prior_change_pct, true))}</td>
          <td class="num ${versusClass(seg.yoy_change_pct, true, higherBetter)}">${esc(fmtPctNullable(seg.yoy_change_pct, true))}</td>
          <td class="num ${versusClass(seg.span_change_pct, true, higherBetter)}">${esc(fmtPctNullable(seg.span_change_pct, true))}</td>
        </tr>
      `;
    })
    .join("");

  const tot = data.totals_row;
  const totCells = data.period_labels
    .map((_, pIdx) => `<td class="num${pIdx === lastIdx ? " col-focus" : ""}">${esc(fmtCompactRp(tot.values_idr[pIdx] ?? null))}</td>`)
    .join("");

  return `
    <div class="table-scroll">
      <table class="trends-fin-table" aria-label="Suplemen kinerja per ${esc(data.segment_type_label)}">
        <thead>
          <tr>
            <th scope="col" class="trends-sticky-col">${esc(data.segment_type_label)}</th>
            ${periodHeaders}
            <th scope="col" class="num">Overhead</th>
            <th scope="col" class="num">Periode Lalu</th>
            <th scope="col" class="num">YoY</th>
            <th scope="col" class="num">Tren Rentang</th>
          </tr>
        </thead>
        <tbody>
          ${segRows}
          <tr class="is-total">
            <th scope="row" class="trends-sticky-col">${esc(tot.label)}</th>
            ${totCells}
            <td class="num ${tot.overhead_ratio_pct === null ? "val-na" : ""}">${esc(fmtPctNullable(tot.overhead_ratio_pct, false))}</td>
            <td class="num ${versusClass(tot.prior_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.prior_change_pct, true))}</td>
            <td class="num ${versusClass(tot.yoy_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.yoy_change_pct, true))}</td>
            <td class="num ${versusClass(tot.span_change_pct, true, higherBetter)}">${esc(fmtPctNullable(tot.span_change_pct, true))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderBalance3PAndSupport(data: TrendsEarningsSupplementResponse): string {
  const b3 = data.balance_3p;
  const ratiosHtml = data.liquidity_ratios
    .map(
      (r) => `
      <div class="trends-ratio-box">
        <div>
          <strong class="trends-ratio-title">${esc(r.label)}</strong>
          <small>${esc(r.subtitle)}</small>
        </div>
        <div class="trends-ratio-right">
          <strong class="tabular">${esc(r.value_display)}</strong>
          <span class="badge ${statusBadgeClass(r.status_tone)}">${esc(r.status_label)}</span>
        </div>
      </div>
    `,
    )
    .join("");

  const balanceTableHtml = b3.available
    ? `<div class="table-scroll">
        <table class="trends-fin-table" aria-label="Neraca 3 Periode">
          <thead>
            <tr>
              <th scope="col" class="trends-sticky-col">Pos Neraca</th>
              ${b3.labels.map((lbl) => `<th scope="col" class="num">${esc(lbl)}</th>`).join("")}
              <th scope="col" class="num">Perubahan 3P</th>
            </tr>
          </thead>
          <tbody>
            ${b3.rows
              .map((row) => {
                const cells = row.values_idr
                  .map((v) => `<td class="num ${v === null ? "val-na" : ""}">${esc(fmtMoney(v))}</td>`)
                  .join("");
                const chgCls = versusClass(row.delta_3p_pct, true, row.higher_better);
                return `
                  <tr class="${row.is_total ? "is-total" : ""}">
                    <th scope="row" class="trends-sticky-col">${esc(row.label)}</th>
                    ${cells}
                    <td class="num ${chgCls}">${esc(fmtPctNullable(row.delta_3p_pct, true))}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>`
    : `<div class="state-box trends-unavail-box" role="status"><p>${esc(b3.unavailable_reason || "Neraca 3 periode tidak tersedia untuk cakupan laporan ini.")}</p></div>`;

  const supportTablesHtml = (data.analyst_tables ?? [])
    .map(
      (tbl) => `
      <div class="trends-support-table-block">
        <h3 class="trends-support-title">${esc(tbl.title)}</h3>
        ${
          tbl.rows.length === 0
            ? `<p class="subline">Belum ada data pada tabel pendukung ini.</p>`
            : `<div class="table-scroll">
                <table class="trends-fin-table" aria-label="${esc(tbl.title)}">
                  <thead>
                    <tr>${tbl.columns.map((c, idx) => `<th scope="col" class="${idx > 1 ? "num" : ""}">${esc(c)}</th>`).join("")}</tr>
                  </thead>
                  <tbody>
                    ${tbl.rows
                      .map(
                        (r) =>
                          `<tr>${r
                            .map((cell, idx) => {
                              const text = formatAnalystCell(cell, tbl.columns[idx] ?? "", idx, tbl.columns, r);
                              return idx === 0
                                ? `<th scope="row">${esc(text)}</th>`
                                : `<td class="${idx > 1 ? "num " : ""}${text === "n.a." ? "val-na" : ""}">${esc(text)}</td>`;
                            })
                            .join("")}</tr>`,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `,
    )
    .join("");

  return `
    <div class="trends-bs-grid">
      <div>${balanceTableHtml}</div>
      <div class="trends-ratio-stack">${ratiosHtml}</div>
    </div>
    ${supportTablesHtml ? `<div class="trends-support-wrap">${supportTablesHtml}</div>` : ""}
  `;
}

function buildTrendsDrawerInnerHtml(state: AppState): string {
  const meta = state.trendsDrawerMeta;
  const data = state.trendsDrilldownData;

  let bodyHtml = `<p class="subline">Pilih segmen atau batang jembatan pendorong untuk memeriksa rincian jurnal sumber.</p>`;
  if (state.trendsDrilldownLoading) {
    bodyHtml = renderCardBlockSkeleton(5, "Memuat rincian jurnal sumber dan jembatan varians...");
  } else if (data) {
    const bridgeHtml = data.variance_bridge
      .map(
        (b) => `
        <div class="trends-drawer-stat">
          <small>${esc(b.label)}</small>
          <strong class="tabular">${esc(fmtMoney(b.amount_idr))}</strong>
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
            <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${esc(ln.counterparty)} | ${esc(ln.description)}</div>
          </td>
          <td class="num">${esc(fmtMoney(ln.amount_idr))}</td>
        </tr>`,
      )
      .join("");

    bodyHtml = `
      <div class="trends-tieout-banner ${data.summary.reconciled ? "is-ok" : "is-warn"}">
        <span>${data.summary.reconciled ? "Rekonsiliasi Sumber Cocok (Rp 0)" : `Selisih Rekonsiliasi: ${esc(fmtMoney(data.summary.reconciliation_diff_idr))}`}</span>
        <span class="tabular">${esc(data.account_key)}</span>
      </div>
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Aktual Buku Besar</small><strong class="tabular">${esc(fmtMoney(data.summary.ledger_actual_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Anggaran</small><strong class="tabular">${esc(fmtMoney(data.summary.budget_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Selisih (BvA)</small><strong class="tabular ${versusClass(data.summary.variance_idr, true, true)}">${esc(fmtMoney(data.summary.variance_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Jumlah Jurnal</small><strong class="tabular">${data.summary.line_count} baris</strong></div>
      </div>
      ${meta?.detail ? `<p class="subline" style="margin:0 0 12px;">${esc(meta.detail)}</p>` : ""}
      ${bridgeHtml ? `<h4 class="trends-drawer-subhead">Jembatan Varians Akun</h4><div class="trends-drawer-meta">${bridgeHtml}</div>` : ""}
      <div class="table-scroll">
        <table class="trends-fin-table" aria-label="Rincian jurnal sumber">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${rowsHtml || `<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>`}</tbody>
        </table>
      </div>
    `;
  } else if (meta) {
    bodyHtml = `
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Pos Terpilih</small><strong class="tabular">${esc(meta.accountKey)}</strong></div>
        <div class="trends-drawer-stat"><small>Nilai Ringkasan</small><strong class="tabular">${esc(fmtCompactRp(meta.amount))}</strong></div>
      </div>
      <p class="subline" style="margin:0;">${esc(meta.detail || "Rincian jurnal sumber belum tersedia pada periode ini.")}</p>
    `;
  }

  return `
    <div class="trends-drawer-head">
      <div style="min-width:0;">
        <h3 id="trends-drawer-title">${esc(meta?.title ?? "Laci Audit Drill-Down")}</h3>
        <p>${esc(meta?.subtitle ?? "Verifikasi sumber jurnal Rp 0")}</p>
      </div>
      <button type="button" class="trends-drawer-close" id="btn-close-trends-drawer" aria-label="Tutup laci audit">&times;</button>
    </div>
    <div class="trends-drawer-body">${bodyHtml}</div>
    <div class="trends-drawer-foot">
      <button type="button" class="btn btn-primary" id="btn-trends-ask-fiannce" ${!meta ? "disabled" : ""}>Tanya Fiannce tentang Pos Ini</button>
      <button type="button" class="btn" id="btn-trends-drawer-done">Tutup</button>
    </div>
  `;
}

export function syncTrendsDrawerDom(state: AppState, handlers: TrendsHandlers): boolean {
  const backdrop = document.getElementById("trends-drawer-backdrop");
  const drawer = document.getElementById("trends-audit-drawer");
  if (!backdrop || !drawer) return false;
  backdrop.classList.toggle("is-open", state.trendsDrawerOpen);
  backdrop.setAttribute("aria-hidden", String(!state.trendsDrawerOpen));
  drawer.classList.toggle("is-open", state.trendsDrawerOpen);
  drawer.setAttribute("aria-hidden", String(!state.trendsDrawerOpen));
  drawer.innerHTML = buildTrendsDrawerInnerHtml(state);
  bindTrendsDrawerEvents(drawer, state, handlers);
  return true;
}

function bindTrendsDrawerEvents(
  drawer: HTMLElement,
  state: AppState,
  handlers: TrendsHandlers,
): void {
  drawer.querySelector("#btn-close-trends-drawer")?.addEventListener("click", () => handlers.onCloseDrilldown());
  drawer.querySelector("#btn-trends-drawer-done")?.addEventListener("click", () => handlers.onCloseDrilldown());
  drawer.querySelector("#btn-trends-ask-fiannce")?.addEventListener("click", () => {
    if (state.trendsDrawerMeta) handlers.onAskFiannce(state.trendsDrawerMeta);
  });
}

function syncHeaderTieOutBadge(data: TrendsEarningsSupplementResponse | null): void {
  if (!data) return;
  const host = document.querySelector(".tonal-band .ctx-right");
  if (!host) return;
  const tie = data.tie_out;
  host.innerHTML = `<span class="badge ${tie.is_balanced ? "is-ok" : "is-warn"} tabular">Rekonsiliasi ${tie.passed_count}/${tie.total_count}${tie.is_balanced ? " Cocok (Rp 0)" : ""}</span>`;
}

export function syncTrendsViewDom(state: AppState, handlers: TrendsHandlers): boolean {
  if (state.activeTab !== "trends") return false;
  const slot = document.getElementById("workspace-slot");
  if (!slot) return false;
  const existingRoot = slot.querySelector<HTMLElement>("#trends-root");
  if (existingRoot && state.trendsLoading && state.trendsData) {
    existingRoot.classList.add("is-refreshing");
    existingRoot.setAttribute("aria-busy", "true");
    return true;
  }
  renderTrendsView(slot, state, handlers);
  syncHeaderTieOutBadge(state.trendsData);
  return true;
}

export function renderTrendsView(
  slot: HTMLElement,
  state: AppState,
  handlers: TrendsHandlers,
): void {
  ensureViewportListeners();
  activeMqCallback = () => {
    if (state.activeTab === "trends" && document.getElementById("trends-root")) {
      syncTrendsViewDom(state, handlers);
    }
  };

  if (state.trendsLoading && !state.trendsData) {
    slot.innerHTML = `
      <div class="card" aria-busy="true">
        ${renderCardBlockSkeleton(6, "Memuat data tren perubahan dan suplemen kinerja...")}
      </div>
    `;
    return;
  }

  if (state.trendsError && !state.trendsData) {
    slot.innerHTML = `
      <div class="state-box" role="alert">
        <p>${esc(state.trendsError)}</p>
        <button type="button" class="btn btn-primary" id="btn-trends-retry">Coba Muat Ulang</button>
      </div>
    `;
    slot.querySelector("#btn-trends-retry")?.addEventListener("click", () => void handlers.onReloadTrends());
    return;
  }

  const data = state.trendsData;
  if (!data) {
    slot.innerHTML = `<div class="state-box"><p>Belum ada data tren perubahan untuk cakupan dan periode ini.</p></div>`;
    return;
  }

  const higherBetter = data.higher_better ?? true;
  const metricAvailable = data.metric_available !== false;
  const selectedMoreVal = METRIC_QUICK_KEYS.has(state.trendsMetric) ? "" : state.trendsMetric;
  const metricMoreOptionsHtml =
    `<option value="" ${selectedMoreVal === "" ? "selected" : ""}>Pos Lainnya...</option>` +
    METRIC_MORE_GROUPS.map(
      (grp) =>
        `<optgroup label="${esc(grp.label)}">${grp.items
          .map(
            (item) =>
              `<option value="${esc(item.key)}" ${selectedMoreVal === item.key ? "selected" : ""}>${esc(item.label)}</option>`,
          )
          .join("")}</optgroup>`,
    ).join("");

  const n = data.period_labels.length;
  const focusIdx =
    state.trendsFocusedIdx !== null && state.trendsFocusedIdx >= 0 && state.trendsFocusedIdx < n
      ? state.trendsFocusedIdx
      : Math.max(0, n - 1);
  const latestTotal = n > 0 ? data.totals_idr[n - 1] : null;
  const latestLabel = n > 0 ? data.period_labels[n - 1] : data.period_id;
  const spanCls = versusClass(data.span_change_pct ?? data.span_change_idr, true, higherBetter);
  const spanSummary =
    data.span_change_idr === null && data.span_change_pct === null
      ? `<span class="val-na">n.a.</span>`
      : `<span class="tabular ${spanCls}">${esc(fmtCompactRp(data.span_change_idr, true))} (${esc(fmtPctNullable(data.span_change_pct, true))})</span>`;

  const mixChart = renderMixChartSvg(data, focusIdx, state.trendsMixMode);
  const mixMeta = renderMixLegendAndStrip(data, focusIdx, state.trendsMixMode);
  const bridge = renderBridgeBody(data, state);

  const bridgeNetCls = versusClass(data.bridge.net_delta_idr, true, higherBetter);
  const bridgeNetText = data.bridge.available
    ? `Selisih Bersih: ${fmtCompactRp(data.bridge.net_delta_idr, true)}`
    : "Basis belum tersedia";

  const bridgeTitles: Record<TrendsBridgeMode, string> = {
    span: `Jembatan Pendorong (${data.bridge.start_label} ke ${data.bridge.end_label})`,
    mom: `Jembatan Periode Terakhir (${data.bridge.start_label} ke ${data.bridge.end_label})`,
    budget: `Jembatan Deviasi vs Anggaran (${data.bridge.end_label})`,
  };

  const suppContentHtml =
    state.trendsSuppTab === "segments"
      ? renderSupplementSegments(data, state)
      : renderBalance3PAndSupport(data);

  const mainVisualsHtml = metricAvailable
    ? `<div class="trends-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Komposisi ${esc(data.metric_label)} per ${esc(data.segment_type_label)}</h2>
              <p class="subline">Ketuk atau pilih kolom periode untuk meninjau kontribusi rincian.</p>
            </div>
            <div class="seg-group" role="group" aria-label="Mode tampilan komposisi">
              <button type="button" class="seg-btn" data-trends-mix="rp" aria-pressed="${state.trendsMixMode === "rp"}">Nominal (Rp)</button>
              <button type="button" class="seg-btn" data-trends-mix="pct" aria-pressed="${state.trendsMixMode === "pct"}">Porsi (100%)</button>
            </div>
          </div>

          <div class="trends-chart-stage" id="trends-mix-stage">
            <div class="trends-dark-tooltip" id="trends-mix-tooltip" role="tooltip" aria-hidden="true"></div>
            ${mixChart.needsSwipe ? `<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh ${n} periode.</div>` : ""}
            <div class="trends-chart-scroll-x">
              ${mixChart.svgHtml}
            </div>
          </div>

          ${mixMeta.stripHtml}
          <div class="trends-chart-legend">${mixMeta.legendHtml}</div>
        </article>

        <article class="card">
          <div class="card-head">
            <div>
              <h2>${esc(bridgeTitles[state.trendsBridgeMode])}</h2>
              <p class="subline">Maksimal 5 faktor material utama; selisih kecil dikelompokkan ke Lainnya.</p>
            </div>
            <div class="trends-bridge-controls">
              <div class="seg-group" role="group" aria-label="Basis pembanding jembatan">
                <button type="button" class="seg-btn" data-trends-bridge="span" aria-pressed="${state.trendsBridgeMode === "span"}">Rentang</button>
                <button type="button" class="seg-btn" data-trends-bridge="mom" aria-pressed="${state.trendsBridgeMode === "mom"}">MoM</button>
                <button type="button" class="seg-btn" data-trends-bridge="budget" aria-pressed="${state.trendsBridgeMode === "budget"}">vs Anggaran</button>
              </div>
              <div class="trends-mob-bridge-switch seg-group" role="group" aria-label="Tampilan jembatan ponsel">
                <button type="button" class="seg-btn" data-trends-mob-bridge="chart" aria-pressed="${state.trendsMobBridgeView === "chart"}">Grafik</button>
                <button type="button" class="seg-btn" data-trends-mob-bridge="list" aria-pressed="${state.trendsMobBridgeView === "list"}">Daftar</button>
              </div>
            </div>
          </div>

          <div class="trends-bridge-slot">${bridge.html}</div>

          <div class="trends-bridge-hint">
            <span>Klik batang atau baris faktor untuk membuka laci audit jurnal sumber.</span>
            <span class="badge ${data.bridge.available ? (bridgeNetCls.includes("pos") ? "is-ok" : bridgeNetCls.includes("neg") ? "is-danger" : "") : ""}">
              <span class="tabular">${esc(bridgeNetText)}</span>
            </span>
          </div>
        </article>
      </div>`
    : `<article class="card" style="margin-bottom:18px;">
        <div class="state-box trends-unavail-box" id="trends-metric-unavail" role="status">
          <p><strong>${esc(data.metric_label)}</strong> belum tersedia pada cakupan entitas ini.</p>
          <p class="subline" style="margin:6px 0 0;">${esc(data.metric_unavailable_reason || "Pilih pos Laba Rugi atau Arus Kas, atau beralih ke Unit Induk untuk melihat data Neraca.")}</p>
        </div>
      </article>`;

  slot.innerHTML = `
    <div id="trends-root" class="trends-root ${state.trendsLoading ? "is-refreshing" : ""}" ${state.trendsLoading ? 'aria-busy="true"' : ""}>
      ${state.trendsError ? `<div class="feedback-banner is-error" role="alert"><span>${esc(state.trendsError)}</span><button type="button" class="btn" id="btn-trends-retry">Muat Ulang</button></div>` : ""}

      <div class="trends-toolbar" aria-label="Pemilih pos tren utama">
        <div class="trends-toolbar-left">
          <span class="trends-toolbar-label" id="lbl-trends-metric">Pos Tren Utama</span>
          <div class="trends-metric-controls">
            <div class="seg-group" role="group" aria-labelledby="lbl-trends-metric">
              ${METRIC_OPTIONS.map(
                (m) =>
                  `<button type="button" class="seg-btn" data-trends-metric="${m.key}" aria-pressed="${state.trendsMetric === m.key}">${esc(m.label)}</button>`,
              ).join("")}
            </div>
            <select id="trends-metric-more" class="trends-metric-select" aria-label="Pilih pos keuangan lainnya">
              ${metricMoreOptionsHtml}
            </select>
          </div>
        </div>
        <div class="trends-toolbar-right">
          <div class="trends-delta-pill">
            <span>${esc(latestLabel)}: <strong class="tabular">${metricAvailable ? esc(fmtCompactRp(latestTotal)) : `<span class="val-na">n.a.</span>`}</strong></span>
            <span>Rentang: ${metricAvailable ? spanSummary : `<span class="val-na">n.a.</span>`}</span>
          </div>
          <button
            type="button"
            class="btn btn-soft"
            id="btn-trends-export"
            ${state.trendsExporting ? 'disabled aria-busy="true"' : ""}
          >${state.trendsExporting ? "Mengekspor..." : "Ekspor Suplemen (.xlsx)"}</button>
        </div>
      </div>

      ${mainVisualsHtml}

      <article class="card">
        <div class="card-head">
          <div class="seg-group" role="tablist" aria-label="Tab suplemen kinerja dan neraca">
            <button type="button" role="tab" class="seg-btn" data-trends-supp="segments" aria-selected="${state.trendsSuppTab === "segments"}">Suplemen Segmen</button>
            <button type="button" role="tab" class="seg-btn" data-trends-supp="balance3p" aria-selected="${state.trendsSuppTab === "balance3p"}">Neraca 3 Periode</button>
          </div>
          ${
            state.trendsSuppTab === "segments" && metricAvailable
              ? `<div class="trends-mob-view-switch seg-group" role="group" aria-label="Tampilan suplemen ponsel">
                  <button type="button" class="seg-btn" data-trends-mob-view="cards" aria-pressed="${state.trendsMobSuppView === "cards"}">Kartu Ringkas</button>
                  <button type="button" class="seg-btn" data-trends-mob-view="table" aria-pressed="${state.trendsMobSuppView === "table"}">Tabel Penuh</button>
                </div>`
              : ""
          }
        </div>
        ${
          state.trendsSuppTab === "segments" && !metricAvailable
            ? `<div class="state-box trends-unavail-box" role="status"><p>${esc(data.metric_unavailable_reason || "Suplemen segmen belum tersedia untuk pos ini pada cakupan entitas aktif.")}</p></div>`
            : suppContentHtml
        }
        <div class="trends-supplement-foot">
          <span>Warna hijau/merah khusus kolom pembanding versus. Nilai kosong ditampilkan sebagai "n.a.".</span>
          ${data.source_sha256 ? `<span class="tabular">Sumber SHA-256: ${esc(data.source_sha256.slice(0, 8))}</span>` : ""}
        </div>
      </article>

      <div class="drawer-backdrop no-print ${state.trendsDrawerOpen ? "is-open" : ""}" id="trends-drawer-backdrop" aria-hidden="${!state.trendsDrawerOpen}"></div>
      <aside
        class="trends-audit-drawer no-print ${state.trendsDrawerOpen ? "is-open" : ""}"
        id="trends-audit-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trends-drawer-title"
        aria-hidden="${!state.trendsDrawerOpen}"
      >
        ${buildTrendsDrawerInnerHtml(state)}
      </aside>
    </div>
  `;

  slot.querySelector("#btn-trends-retry")?.addEventListener("click", () => void handlers.onReloadTrends());
  slot.querySelector("#btn-trends-export")?.addEventListener("click", () => void handlers.onExportXlsx());

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.trendsMetric as TrendsMetricKey;
      if (m && m !== state.trendsMetric) void handlers.onSelectMetric(m);
    });
  });

  slot.querySelector<HTMLSelectElement>("#trends-metric-more")?.addEventListener("change", (ev) => {
    const val = (ev.target as HTMLSelectElement).value as TrendsMetricKey | "";
    if (val && val !== state.trendsMetric) {
      void handlers.onSelectMetric(val);
    }
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-mix]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.trendsMix as TrendsMixMode;
      if (mode) handlers.onSelectMixMode(mode);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-bridge]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.trendsBridge as TrendsBridgeMode;
      if (mode && mode !== state.trendsBridgeMode) void handlers.onSelectBridgeMode(mode);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-mob-bridge]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.trendsMobBridge as TrendsMobBridgeView;
      if (view && view !== state.trendsMobBridgeView) handlers.onSelectMobBridgeView(view);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-supp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.trendsSupp as TrendsSuppTab;
      if (tab) handlers.onSelectSuppTab(tab);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-trends-mob-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.trendsMobView as TrendsMobSuppView;
      if (view) handlers.onSelectMobSuppView(view);
    });
  });

  const svgEl = slot.querySelector<SVGElement>("#trends-mix-svg");
  const tooltip = slot.querySelector<HTMLElement>("#trends-mix-tooltip");
  const stage = slot.querySelector<HTMLElement>("#trends-mix-stage");
  const hasFineHover = typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

  svgEl?.querySelectorAll<SVGElement>("[data-trends-col]").forEach((col) => {
    const idx = Number(col.dataset.trendsCol ?? 0);
    if (hasFineHover && tooltip && stage) {
      col.addEventListener("mouseenter", () => {
        svgEl.classList.add("has-hover");
        col.classList.add("is-hovered");
        const tot = parseNumeric(data.totals_idr[idx]) ?? 0;
        const prevTot = idx > 0 ? parseNumeric(data.totals_idr[idx - 1]) : null;
        const absSum = data.segments.reduce((acc, s) => acc + Math.abs(parseNumeric(s.values_idr[idx]) ?? 0), 0);
        let momTxt = "n.a.";
        let momColor = "#9CB4E8";
        if (prevTot !== null && Math.abs(prevTot) >= 0.005) {
          const pct = ((tot - prevTot) / Math.abs(prevTot)) * 100;
          momTxt = fmtCompactPercent(pct, true);
          momColor = pct > 0.004 ? "#86EFAC" : pct < -0.004 ? "#FCA5A5" : "#9CB4E8";
        }
        const rowsHtml = data.segments
          .map((seg, sIdx) => {
            const v = parseNumeric(seg.values_idr[idx]) ?? 0;
            const pctStr = absSum >= 0.005 ? `${((Math.abs(v) / absSum) * 100).toFixed(1).replace(".", ",")}%` : "n.a.";
            return `
              <div class="trends-tt-row">
                <span><i class="trends-tt-dot" style="background:${segmentColor(seg, sIdx)};"></i>${esc(seg.label)}</span>
                <strong class="tabular">${esc(fmtCompactRp(v))} (${esc(pctStr)})</strong>
              </div>
            `;
          })
          .join("");

        tooltip.innerHTML =
          `<div class="trends-tt-title"><span>${esc(data.period_labels[idx] ?? "")}</span><span class="tabular">${esc(fmtCompactRp(tot))}</span></div>` +
          rowsHtml +
          `<div class="trends-tt-foot"><span>vs Periode Lalu</span><strong style="color:${momColor};">${esc(momTxt)}</strong></div>`;

        const stageRect = stage.getBoundingClientRect();
        const colRect = col.getBoundingClientRect();
        const rawLeft = colRect.left - stageRect.left + colRect.width / 2 - 115;
        const clampedLeft = Math.max(8, Math.min(Math.max(8, stageRect.width - 240), rawLeft));
        tooltip.style.left = `${clampedLeft}px`;
        tooltip.style.top = "10px";
        tooltip.classList.add("is-visible");
        tooltip.setAttribute("aria-hidden", "false");
      });

      col.addEventListener("mouseleave", () => {
        svgEl.classList.remove("has-hover");
        col.classList.remove("is-hovered");
        tooltip.classList.remove("is-visible");
        tooltip.setAttribute("aria-hidden", "true");
      });
    }

    const selectCol = () => handlers.onSelectFocusedIdx(idx);
    col.addEventListener("click", selectCol);
    col.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        selectCol();
      }
    });
  });

  slot.querySelectorAll<HTMLElement>("[data-trends-bridge-idx]").forEach((el) => {
    const openFactor = () => {
      const idx = Number(el.dataset.trendsBridgeIdx ?? 0);
      const node = bridge.nodes[idx];
      if (!node) return;
      void handlers.onOpenDrilldown({
        title: `Faktor Pendorong: ${node.label}`,
        subtitle: `${data.metric_label} | ${data.entity_name}`,
        amount: String(node.val),
        detail: node.detail,
        entityId: node.entityId,
        accountKey: node.accountKey,
      });
    };
    el.addEventListener("click", openFactor);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openFactor();
      }
    });
  });

  slot.querySelectorAll<HTMLElement>("[data-trends-seg-idx]").forEach((el) => {
    const openSeg = () => {
      const idx = Number(el.dataset.trendsSegIdx ?? 0);
      const seg = data.segments[idx];
      if (!seg) return;
      const lastVal = seg.values_idr[Math.max(0, n - 1)] ?? null;
      void handlers.onOpenDrilldown({
        title: seg.label,
        subtitle: `${data.segment_type_label} | ${data.metric_label} | ${latestLabel}`,
        amount: lastVal,
        detail: seg.is_elimination
          ? "Baris eliminasi transaksi antarunit untuk menjaga konsolidasi grup seimbang Rp 0."
          : `Rincian sumber jurnal ${seg.label} untuk pos ${data.metric_label} periode ${latestLabel}.`,
        entityId: seg.entity_id || data.entity_id,
        accountKey: seg.drilldown_account_key || METRIC_DEFAULT_ACCOUNT[data.metric],
      });
    };
    el.addEventListener("click", openSeg);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openSeg();
      }
    });
  });

  slot.querySelector("#trends-drawer-backdrop")?.addEventListener("click", () => handlers.onCloseDrilldown());
  const drawerEl = slot.querySelector<HTMLElement>("#trends-audit-drawer");
  if (drawerEl) bindTrendsDrawerEvents(drawerEl, state, handlers);
}
