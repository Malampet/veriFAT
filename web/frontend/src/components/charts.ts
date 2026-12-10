import type {
  DailyCashPoint,
  ProfitFlowStep,
  TrendSeriesData,
  WeeklyCashPoint,
} from "../api/types";
import { esc, fmtDateId, fmtMoney, fmtPercent, parseNumeric, versusClass } from "../utils/format";

export interface CashChartProps {
  mode: "weekly" | "daily";
  weekly: WeeklyCashPoint[];
  daily: DailyCashPoint[];
  floor14dIdr: string;
  selectedIdx: number;
}

export function renderCashflowChartHtml(props: CashChartProps): string {
  const floorVal = parseNumeric(props.floor14dIdr) ?? 0;
  const points =
    props.mode === "daily"
      ? props.daily.slice(-21).map((d) => ({
          shortLabel: d.date.slice(5),
          fullLabel: fmtDateId(d.date),
          balance: parseNumeric(d.closing_balance) ?? 0,
          inflow: parseNumeric(d.cash_in) ?? 0,
          outflow: parseNumeric(d.cash_out) ?? 0,
          net: parseNumeric(d.net_cash) ?? 0,
        }))
      : props.weekly.slice(-16).map((w) => ({
          shortLabel: w.week_end_date.slice(5),
          fullLabel: `${fmtDateId(w.week_start_date)} s.d. ${fmtDateId(w.week_end_date)}`,
          balance: parseNumeric(w.closing_balance) ?? 0,
          inflow: parseNumeric(w.cash_in) ?? 0,
          outflow: parseNumeric(w.cash_out) ?? 0,
          net: parseNumeric(w.net_cash) ?? 0,
        }));

  if (points.length === 0) {
    return `<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>`;
  }

  const safeIdx = Math.min(Math.max(0, props.selectedIdx), points.length - 1);
  const maxBalance = Math.max(floorVal * 1.15, ...points.map((p) => p.balance), 1) * 1.08;
  const w = 780;
  const h = 215;
  const padL = 68;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = plotW / points.length;
  const barW = Math.max(10, Math.min(34, Math.floor(slot * 0.6)));
  const floorY = padT + plotH - (floorVal / maxBalance) * plotH;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;
  for (const tick of [0, 0.5, 1]) {
    const y = padT + plotH - tick * plotH;
    const jt = Math.round((maxBalance * tick) / 1_000_000);
    svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#D2DCE8"/>`;
    svg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#475569">${jt} jt</text>`;
  }

  points.forEach((pt, idx) => {
    const cx = padL + (idx + 0.5) * slot;
    const bh = Math.max(3, (Math.max(0, pt.balance) / maxBalance) * plotH);
    const by = padT + plotH - bh;
    const isSel = idx === safeIdx;
    const fill = isSel ? "#2563EB" : pt.balance < floorVal ? "#D97706" : "#64748B";
    svg += `<g data-cf-idx="${idx}" style="cursor:pointer;">`;
    svg += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="2" fill="${fill}"/>`;
    if (points.length <= 14 || idx % 2 === 0 || idx === points.length - 1) {
      svg += `<text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10.5" font-weight="${isSel ? "700" : "400"}" fill="#0F172A">${esc(pt.shortLabel)}</text>`;
    }
    svg += `</g>`;
  });

  if (floorVal > 0) {
    svg += `<line x1="${padL}" y1="${floorY.toFixed(1)}" x2="${w - padR}" y2="${floorY.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4"/>`;
    svg += `<text x="${w - padR}" y="${Math.max(14, floorY - 6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(floorVal / 1_000_000)} jt)</text>`;
  }
  svg += `</svg>`;

  const sel = points[safeIdx];
  const diffFloor = sel.balance - floorVal;
  const diffCls = versusClass(diffFloor, true);

  const tableRows = points
    .slice(-8)
    .map(
      (p) => `<tr><td>${esc(p.fullLabel)}</td><td class="num">${fmtMoney(p.inflow)}</td><td class="num">${fmtMoney(p.outflow)}</td><td class="num">${fmtMoney(p.balance)}</td></tr>`,
    )
    .join("");

  return `
    <div class="chart-wrap">${svg}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${esc(sel.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${fmtMoney(sel.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${fmtMoney(sel.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${fmtMoney(sel.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${diffCls}">${fmtMoney(diffFloor, true)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </details>
  `;
}

export function renderProfitFlowChartHtml(
  steps: ProfitFlowStep[],
  selectedIdx = 0,
  forPrint = false,
): string {
  const rawSteps = steps.map((s, idx) => {
    const val = parseNumeric(s.value);
    const kind: "total" | "delta" =
      s.kind ?? (idx === 0 || idx === steps.length - 1 ? "total" : "delta");
    return { key: s.key, label: s.label, val, kind };
  });

  const numericVals = rawSteps.map((p) => p.val).filter((v): v is number => v !== null);
  if (numericVals.length === 0) {
    return `<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>`;
  }

  let running = 0;
  const computed = rawSteps.map((st, idx) => {
    if (st.val === null) {
      return { ...st, idx, start: null as number | null, end: null as number | null };
    }
    if (st.kind === "total") {
      running = st.val;
      return { ...st, idx, start: 0, end: st.val };
    }
    const start = running;
    const end = running + st.val;
    running = end;
    return { ...st, idx, start, end };
  });

  const allLevels: number[] = [0];
  computed.forEach((c) => {
    if (c.start !== null) allLevels.push(c.start);
    if (c.end !== null) allLevels.push(c.end);
  });

  const rawMax = Math.max(...allLevels);
  const rawMin = Math.min(...allLevels);
  const span = Math.max(rawMax - rawMin, 1);
  const padFactor = forPrint ? 0.22 : 0.16;
  const yMax = rawMax + span * padFactor;
  const yMin = rawMin < 0 ? rawMin - span * padFactor : 0;
  const totalSpan = Math.max(yMax - yMin, 1);

  const w = 560;
  const h = forPrint ? 248 : 236;
  const padL = forPrint ? 64 : 56;
  const padR = 16;
  const padT = forPrint ? 28 : 22;
  const padB = forPrint ? 48 : 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = plotW / computed.length;
  const barW = Math.min(54, Math.max(24, slot * 0.56));
  const toY = (v: number): number => padT + ((yMax - v) / totalSpan) * plotH;
  const yZero = toY(0);
  const axisFont = forPrint ? "12.5" : "10";
  const valFont = forPrint ? "14.5" : "10";
  const catFont = forPrint ? "12.5" : "10";

  const safeIdx = Math.min(Math.max(0, selectedIdx), computed.length - 1);
  const salesVal = computed[0]?.val ?? null;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;

  const gridTicks = yMin < 0 ? [yMax * 0.85, 0, yMin * 0.85] : [yMax * 0.85, yMax * 0.425, 0];
  for (const tv of gridTicks) {
    const gy = toY(tv);
    const isZero = Math.abs(tv) < 0.001;
    svg += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}" stroke="${isZero ? "#64748B" : "#E2E8F0"}" stroke-width="${isZero ? "1.4" : "1"}" ${isZero ? 'stroke-dasharray="4 3"' : ""}/>`;
    svg += `<text x="${padL - 8}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="${axisFont}" fill="#475569">${isZero ? "0" : `${Math.round(tv / 1_000_000)} jt`}</text>`;
  }

  // Garis penghubung horizontal putus-putus antar batang waterfall
  for (let i = 0; i < computed.length - 1; i++) {
    const cur = computed[i];
    const next = computed[i + 1];
    if (cur.end === null || next.start === null) continue;
    const x1 = padL + (i + 0.5) * slot + barW / 2;
    const x2 = padL + (i + 1.5) * slot - barW / 2;
    const cy = toY(cur.end);
    svg += `<line class="wf-connector" x1="${x1.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  }

  computed.forEach((st, idx) => {
    const cx = padL + (idx + 0.5) * slot;
    const bx = cx - barW / 2;
    const isSel = idx === safeIdx;
    svg += `<g class="wf-bar" data-wf-idx="${idx}" style="cursor:pointer;">`;

    if (st.val === null || st.start === null || st.end === null) {
      svg += `<text x="${cx.toFixed(1)}" y="${(yZero - 10).toFixed(1)}" text-anchor="middle" font-size="${catFont}" font-style="italic" fill="#475569">n.a.</text>`;
    } else {
      const yTop = toY(Math.max(st.start, st.end));
      const yBot = toY(Math.min(st.start, st.end));
      const isZeroDelta = st.kind === "delta" && Math.abs(st.val) < 0.5;
      const bh = isZeroDelta ? 3 : Math.max(4, yBot - yTop);
      const drawY = isZeroDelta ? yTop - 1.5 : yTop;

      let fill = "#1E3A5F";
      if (st.kind === "total") {
        fill = idx === 0 ? "#1E3A5F" : st.val >= 0 ? "#0F6B43" : "#B42318";
      } else if (isZeroDelta) {
        fill = "#64748B";
      } else {
        fill = st.val < 0 ? "#B42318" : "#0F6B43";
      }

      const selStroke = !forPrint && isSel;
      svg += `<rect x="${bx.toFixed(1)}" y="${drawY.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${fill}" stroke="${selStroke ? "#2563EB" : "none"}" stroke-width="${selStroke ? "2.2" : "0"}"/>`;

      const jt = Math.round(st.val / 1_000_000);
      const jtText = st.kind === "delta" && jt > 0 ? `+${jt} jt` : `${jt} jt`;
      const labelAbove = st.val >= 0 || st.kind === "delta";
      const labelY = labelAbove
        ? Math.max(forPrint ? 17 : 13, drawY - (forPrint ? 7 : 6))
        : Math.min(padT + plotH + (forPrint ? 16 : 12), drawY + bh + (forPrint ? 15 : 12));
      svg += `<text class="${forPrint ? "wf-print-val" : ""}" x="${cx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="${valFont}" font-weight="${forPrint || isSel ? "700" : "600"}" fill="#0F172A">${esc(jtText)}</text>`;
    }

    const words = st.label.split(" ");
    const catWeight = !forPrint && isSel ? "700" : forPrint ? "500" : "400";
    if (words.length > 1 && st.label.length > 10) {
      svg += `<text x="${cx.toFixed(1)}" y="${h - (forPrint ? 24 : 20)}" text-anchor="middle" font-size="${catFont}" font-weight="${catWeight}" fill="#334155">${esc(words[0])}</text>`;
      svg += `<text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="${catFont}" font-weight="${catWeight}" fill="#334155">${esc(words.slice(1).join(" "))}</text>`;
    } else {
      svg += `<text x="${cx.toFixed(1)}" y="${h - (forPrint ? 14 : 12)}" text-anchor="middle" font-size="${catFont}" font-weight="${catWeight}" fill="#334155">${esc(st.label)}</text>`;
    }
    svg += `</g>`;
  });

  svg += `</svg>`;

  const sel = computed[safeIdx];
  const sharePct =
    sel.val !== null && salesVal !== null && Math.abs(salesVal) > 0.01
      ? (Math.abs(sel.val) / Math.abs(salesVal)) * 100
      : null;

  return `
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${svg}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${esc(sel.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${esc(fmtMoney(sel.val, sel.kind === "delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${esc(fmtPercent(sharePct))}</strong></span>
      <span>Posisi berjalan: <strong>${esc(fmtMoney(sel.end))}</strong></span>
    </div>
  `;
}

export function renderTrendDualChartHtml(
  trend: TrendSeriesData | undefined,
  selectedIdx: number,
  metricMode: "pnl" | "cfo",
  forPrint = false,
): string {
  if (!trend || !trend.labels.length) {
    return `<div class="state-box"><p>Data tren historis belum tersedia.</p></div>`;
  }

  const primary = metricMode === "pnl" ? trend.rev_jt : trend.cfo_jt;
  const secondary = metricMode === "pnl" ? trend.ni_jt : trend.conv_pct;
  const primaryLabel = metricMode === "pnl" ? "Pendapatan (Rp jt)" : "Arus Kas Operasi (Rp jt)";
  const secondaryLabel = metricMode === "pnl" ? "Laba Bersih (Rp jt)" : "Konversi Kas (%)";
  const printPrimaryLegend = metricMode === "pnl" ? "Pendapatan (Rp juta)" : "Arus Kas Operasi (Rp juta)";
  const printSecondaryLegend = metricMode === "pnl" ? "Laba Bersih (Rp juta)" : "Konversi Kas (%)";
  const safeIdx = Math.min(Math.max(0, selectedIdx), trend.labels.length - 1);

  const vals = [...primary, ...(metricMode === "pnl" ? secondary : [])].filter(
    (v): v is number => v !== null && Number.isFinite(v),
  );
  const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 1) * (forPrint ? 1.28 : 1.15);
  const w = forPrint ? 540 : 480;
  const h = forPrint ? 225 : 215;
  const padL = forPrint ? 18 : 44;
  const padR = 16;
  const padT = forPrint ? 30 : 22;
  const padB = forPrint ? 30 : 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = plotW / trend.labels.length;
  const barW = forPrint ? 24 : 12;
  const barGap = forPrint ? 8 : 4;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik tren ${esc(trend.title_suffix)}">`;
  svg += `<line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#B6C5D8"/>`;

  trend.labels.forEach((lbl, idx) => {
    const cx = padL + (idx + 0.5) * slot;
    const pVal = primary[idx] ?? null;
    const sVal = secondary[idx] ?? null;
    const isSel = idx === safeIdx;
    const x1 = cx - barW - barGap / 2;
    const x2 = cx + barGap / 2;
    svg += `<g data-trend-idx="${idx}" style="cursor:pointer;">`;
    if (pVal === null && sVal === null) {
      svg += `<text x="${cx.toFixed(1)}" y="${(padT + plotH / 2).toFixed(1)}" text-anchor="middle" font-size="${forPrint ? "12.5" : "11"}" font-style="italic" fill="#475569">n.a.</text>`;
    } else {
      if (pVal !== null) {
        const bh = Math.abs(pVal) < 0.001 ? 2 : Math.max(4, (Math.abs(pVal) / maxAbs) * plotH);
        const y = padT + plotH - bh;
        const fill = forPrint ? "#1E3A5F" : isSel ? "#2563EB" : "#64748B";
        svg += `<rect x="${x1.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="2" fill="${fill}"/>`;
        if (forPrint) {
          const valY = Math.max(17, y - 6);
          svg += `<text class="trend-print-val" x="${(x1 + barW / 2).toFixed(1)}" y="${valY.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(pVal)}</text>`;
        }
      }
      if (sVal !== null) {
        const scaled = metricMode === "pnl" ? Math.abs(sVal) / maxAbs : Math.min(1, Math.abs(sVal) / 100);
        const bh = Math.abs(sVal) < 0.001 ? 2 : Math.max(4, scaled * plotH);
        const y = padT + plotH - bh;
        const fill = forPrint ? "#2563EB" : isSel ? "#1E3A5F" : "#94A3B8";
        svg += `<rect x="${x2.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="2" fill="${fill}"/>`;
        if (forPrint) {
          const valY = Math.max(17, y - 6);
          const lblTxt = metricMode === "pnl" ? `${Math.round(sVal)}` : `${Math.round(sVal)}%`;
          svg += `<text class="trend-print-val" x="${(x2 + barW / 2).toFixed(1)}" y="${valY.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${lblTxt}</text>`;
        }
      }
    }
    svg += `<text x="${cx.toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="${forPrint ? "13" : "10.5"}" font-weight="${!forPrint && isSel ? "700" : "500"}" fill="#0F172A">${esc(lbl)}</text>`;
    svg += `</g>`;
  });
  svg += `</svg>`;

  const pSel = primary[safeIdx];
  const sSel = secondary[safeIdx];
  const pText = pSel === null || pSel === undefined ? '<span class="val-na">n.a.</span>' : `<strong>${pSel.toFixed(1).replace(".", ",")} jt</strong>`;
  const sText =
    sSel === null || sSel === undefined
      ? '<span class="val-na">n.a.</span>'
      : metricMode === "pnl"
        ? `<strong>${sSel.toFixed(1).replace(".", ",")} jt</strong>`
        : `<strong>${fmtPercent(sSel)}</strong>`;

  const printLegendHtml = forPrint
    ? `<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${esc(printPrimaryLegend)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${esc(printSecondaryLegend)}</span>
      </div>`
    : "";

  return `
    ${printLegendHtml}
    <div class="chart-wrap">${svg}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${esc(trend.labels[safeIdx])}</strong></span>
      <span>${esc(primaryLabel)}: ${pText}</span>
      <span>${esc(secondaryLabel)}: ${sText}</span>
    </div>
  `;
}

export function renderProjectionChartHtml(
  periodIds: string[],
  closingSeries: Array<string | null>,
  floorSeries: Array<string | null>,
  forPrint = false,
): string {
  if (!periodIds.length) {
    return `<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>`;
  }
  const vals = closingSeries.map((v) => parseNumeric(v));
  const floors = floorSeries.map((v) => parseNumeric(v));
  const allNums = [...vals, ...floors].filter((v): v is number => v !== null);
  if (!allNums.length) {
    return `<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>`;
  }

  const maxV = Math.max(...allNums.map((v) => Math.abs(v)), 1) * (forPrint ? 1.24 : 1.15);
  const w = 640;
  const h = forPrint ? 228 : 210;
  const padL = forPrint ? 68 : 64;
  const padR = 18;
  const padT = forPrint ? 28 : 22;
  const padB = forPrint ? 36 : 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = plotW / periodIds.length;
  const barW = Math.min(48, slot * 0.52);
  const axisFont = forPrint ? "12.5" : "10.5";
  const valFont = forPrint ? "14.5" : "10";

  let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;
  for (const t of [0, 0.5, 1]) {
    const y = padT + plotH - t * plotH;
    svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#D2DCE8"/>`;
    svg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="${axisFont}" fill="#475569">${Math.round((maxV * t) / 1_000_000)} jt</text>`;
  }

  periodIds.forEach((pid, idx) => {
    const cx = padL + (idx + 0.5) * slot;
    const v = vals[idx];
    const fl = floors[idx];
    if (v === null) {
      svg += `<text x="${cx.toFixed(1)}" y="${(padT + plotH / 2).toFixed(1)}" text-anchor="middle" font-size="${axisFont}" font-style="italic" fill="#475569">n.a.</text>`;
    } else {
      const bh = Math.max(4, (Math.max(0, v) / maxV) * plotH);
      const by = padT + plotH - bh;
      const below = fl !== null && v < fl;
      svg += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${below ? "#D97706" : "#1E3A5F"}"/>`;
      const valY = Math.max(forPrint ? 17 : 12, by - (forPrint ? 7 : 5));
      svg += `<text class="${forPrint ? "proj-print-val" : ""}" x="${cx.toFixed(1)}" y="${valY.toFixed(1)}" text-anchor="middle" font-size="${valFont}" font-weight="${forPrint ? "700" : "600"}" fill="#0F172A">${Math.round(v / 1_000_000)} jt</text>`;
    }
    svg += `<text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="${axisFont}" fill="#475569">${esc(pid)}</text>`;
  });

  const floorRef = floors.find((f): f is number => f !== null && f > 0);
  if (floorRef) {
    const fy = padT + plotH - (floorRef / maxV) * plotH;
    svg += `<line x1="${padL}" y1="${fy.toFixed(1)}" x2="${w - padR}" y2="${fy.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4"/>`;
  }
  svg += `</svg>`;
  return `<div class="chart-wrap">${svg}</div>`;
}
