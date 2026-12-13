import type {
  DraftPayload,
  FindingCandidate,
  GroupMatrixRow,
  ProfitFlowStep,
  PublicationDetailResponse,
  ReportPayload,
  ReportRow,
  ReportSection,
  SectionKey,
} from "../api/types";
import {
  renderProfitFlowChartHtml,
  renderProjectionChartHtml,
  renderTrendDualChartHtml,
} from "../components/charts";
import { bindInteractiveCharts } from "../components/chart_interact";
import {
  bindInteractiveKpiSplit6040,
  renderInteractiveKpiSplit6040,
  resolveKpiSlotKeys,
  type KpiMetricOption,
} from "../components/kpi_picker";
import type { AppState, PrintOrientation, ReportingChapter } from "../state";
import { activeScope, hasPerm } from "../state";
import {
  esc,
  fmtCompactPercent,
  fmtCycleLabel,
  fmtCyclePeriodLabel,
  fmtDateId,
  fmtMoney,
  fmtValue,
  isHigherBetter,
  parseNumeric,
  versusClass,
} from "../utils/format";
import { resolveNeracaRowLabel } from "./analyst";

export type PrintMode = "chapter" | "all";

export interface ReportingHandlers {
  onSelectChapter: (chapter: ReportingChapter) => void;
  onSelectNeracaView: (view: "posisi" | "anggaran") => void;
  onSelectPrintOrientation: (orientation: PrintOrientation) => void;
  onChangeKpiSlots: (scopeKey: string, nextKeys: string[] | null) => void;
  onSelectPublication: (pubId: string | null) => Promise<void>;
  onPublish: (runId: string) => Promise<void>;
  onSelectTrendIdx: (idx: number) => void;
  onSelectWaterfallIdx: (idx: number) => void;
  onTriggerPrint: (mode: PrintMode) => void;
}

const CHAPTERS: Array<{ key: ReportingChapter; label: string }> = [
  { key: "Ringkasan", label: "1. Ringkasan Laporan" },
  { key: "Laba_Rugi", label: "2. Laporan Laba Rugi" },
  { key: "Arus_Kas", label: "3. Laporan Arus Kas" },
  { key: "Neraca", label: "4. Neraca" },
  { key: "Proyeksi_Kas", label: "5. Proyeksi Kas" },
  { key: "Pajak", label: "6. Laporan Pajak" },
];

const PRIORITY_RANK: Record<string, number> = {
  Tinggi: 0,
  Sedang: 1,
  Pantau: 2,
};

const SECTION_SHORT_TITLE: Record<SectionKey, string> = {
  Ringkasan_Grup: "Konsolidasi Grup",
  Laba_Rugi: "Laba Rugi",
  Arus_Kas: "Arus Kas",
  Neraca: "Neraca",
  Proyeksi_Kas: "Proyeksi Kas",
  Pajak: "Pajak",
};

function findSection(report: ReportPayload, key: SectionKey): ReportSection | undefined {
  return report.sections.find((s) => s.key === key);
}

function findRow(section: ReportSection | undefined, code: string): ReportRow | undefined {
  return section?.rows.find((r) => r.key === code);
}

function findFirstRow(section: ReportSection | undefined, codes: string[]): ReportRow | undefined {
  for (const code of codes) {
    const found = findRow(section, code);
    if (found) return found;
  }
  return undefined;
}

function selectedFindings(draft: DraftPayload, key: SectionKey): FindingCandidate[] {
  return (draft.findings?.[key] ?? []).filter((c) => c.selected);
}

function negateExpenseValue(raw: string | null | undefined): string | null {
  const n = parseNumeric(raw);
  if (n === null) return null;
  if (Math.abs(n) < 0.005) return "0.00";
  return (-Math.abs(n)).toFixed(2);
}

function deriveProfitFlow(report: ReportPayload, pub: PublicationDetailResponse | null): ProfitFlowStep[] {
  if (
    pub?.profit_flow?.length === 6 &&
    pub.profit_flow.every((s) => s.kind === "total" || s.kind === "delta")
  ) {
    return pub.profit_flow;
  }
  const lr = findSection(report, "Laba_Rugi");
  return [
    { key: "GRP-4100", label: "Penjualan", value: findRow(lr, "GRP-4100")?.value ?? null, kind: "total" },
    { key: "GRP-5100", label: "HPP Eksternal", value: negateExpenseValue(findRow(lr, "GRP-5100")?.value), kind: "delta" },
    { key: "GRP-5900", label: "HPP Antarunit", value: negateExpenseValue(findRow(lr, "GRP-5900")?.value), kind: "delta" },
    { key: "GRP-6100", label: "OpEx", value: negateExpenseValue(findRow(lr, "GRP-6100")?.value), kind: "delta" },
    { key: "GRP-7100", label: "Pajak", value: negateExpenseValue(findRow(lr, "GRP-7100")?.value), kind: "delta" },
    { key: "GRP-NI", label: "Laba Bersih", value: findRow(lr, "GRP-NI")?.value ?? null, kind: "total" },
  ];
}

function resolveProjectionRowVal(row: ReportRow | undefined): string | null {
  if (!row) return null;
  return row.series?.[0] ?? row.value ?? null;
}

function computeProjectionPct(row: ReportRow | undefined): number | null {
  if (!row) return null;
  const bva = parseNumeric(row.bva_pct);
  if (bva !== null) return bva;
  const val = parseNumeric(resolveProjectionRowVal(row));
  const fof = parseNumeric(row.fof_series?.[0]);
  if (val !== null && fof !== null) {
    const base = val - fof;
    if (Math.abs(base) > 0.01) return (fof / Math.abs(base)) * 100;
  }
  return null;
}

function buildRowKpiOption(
  key: string,
  title: string,
  row: ReportRow | undefined,
  unitFallback = "IDR",
  options?: {
    shortTitle?: string;
    badgeText?: string;
    badgeClass?: string;
    overrideVal?: string | number | null;
    overridePct?: string | number | null;
    pctPrefix?: string;
  },
): KpiMetricOption {
  const val = options && "overrideVal" in options ? options.overrideVal : (row?.value ?? null);
  const unit = row?.unit ?? unitFallback;
  const pctVal = options && "overridePct" in options ? options.overridePct : (row?.bva_pct ?? null);
  const pctUnit = row?.bva_pct_unit ?? (unit === "%" ? "pp" : "%");
  const higherBetter = isHigherBetter(row);
  const pctCls = versusClass(pctVal, true, higherBetter);
  const prefix = options?.pctPrefix ?? "BvA";

  return {
    key,
    title,
    shortTitle: options?.shortTitle,
    valueText: fmtValue(val, unit),
    badgeText: options?.badgeText,
    badgeClass: options?.badgeClass,
    footHtml: `${esc(prefix)} <span class="${pctCls}">${esc(fmtCompactPercent(pctVal, true, pctUnit))}</span>`,
  };
}

function renderPrintKpiSplit6040(hero: KpiMetricOption, items: KpiMetricOption[]): string {
  return `
    <div class="print-kpi-split-60-40">
      <div class="print-kpi-hero">
        <div class="print-kpi-hero-head">
          <span class="print-kpi-hero-title">${esc(hero.title)}</span>
          ${hero.badgeText ? `<span class="print-kpi-hero-badge">${esc(hero.badgeText)}</span>` : ""}
        </div>
        <div class="print-kpi-hero-num">${esc(hero.valueText)}</div>
        <div class="print-kpi-hero-foot">${hero.footHtml}</div>
      </div>
      <div class="print-kpi-stack">
        ${items
          .map(
            (it) => `
          <div class="print-kpi-row-item">
            <div class="print-kpi-item-meta">
              <div class="print-kpi-item-top">
                <span class="print-kpi-item-title">${esc(it.shortTitle ?? it.title)}</span>
                ${it.badgeText ? `<span class="print-kpi-item-badge">${esc(it.badgeText)}</span>` : ""}
              </div>
              <div class="print-kpi-item-foot">${it.footHtml}</div>
            </div>
            <div class="print-kpi-item-val">${esc(it.valueText)}</div>
          </div>
        `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function buildChapterKpiCatalog(
  chapter: ReportingChapter,
  report: ReportPayload,
  isGroup: boolean,
): { defaultKeys: string[]; catalog: KpiMetricOption[] } {
  const pushIfUnique = (list: KpiMetricOption[], opt: KpiMetricOption): void => {
    if (!list.some((x) => x.key === opt.key)) list.push(opt);
  };

  if (chapter === "Ringkasan") {
    const lr = findSection(report, "Laba_Rugi");
    const ak = findSection(report, "Arus_Kas");
    const nr = findSection(report, "Neraca");
    const pj = findSection(report, "Pajak");
    const n3 = report.comparison?.neraca_3p;
    const marginRow = findFirstRow(lr, ["GRP-NM", "GRP-NPM"]);
    const marginBadge =
      marginRow?.value && marginRow.value !== "n.a."
        ? `Margin ${fmtCompactPercent(marginRow.value)}`
        : undefined;

    const catalog: KpiMetricOption[] = [];
    pushIfUnique(
      catalog,
      buildRowKpiOption("GRP-4100", "Pendapatan Usaha", findRow(lr, "GRP-4100"), "IDR", {
        badgeText: isGroup ? "Konsolidasi" : "Utama",
        badgeClass: "is-ok",
      }),
    );
    pushIfUnique(
      catalog,
      buildRowKpiOption("GRP-NI", "Laba Bersih", findRow(lr, "GRP-NI"), "IDR", {
        badgeText: marginBadge,
        badgeClass: "is-ok",
      }),
    );
    pushIfUnique(
      catalog,
      buildRowKpiOption("CF-END", "Kas Akhir", findRow(ak, "CF-END"), "IDR", {
        badgeText: "Likuid",
      }),
    );
    pushIfUnique(
      catalog,
      buildRowKpiOption("BS-TA", "Total Aset", findRow(nr, "BS-TA"), "IDR", {
        badgeText: "Neraca",
      }),
    );

    const extras: Array<[string, string, ReportRow | undefined, string]> = [
      ["GRP-GP", "Laba Kotor", findRow(lr, "GRP-GP"), "IDR"],
      ["GRP-EBITDA", "EBITDA", findRow(lr, "GRP-EBITDA"), "IDR"],
      ["GRP-EBIT", "Laba Usaha (EBIT)", findRow(lr, "GRP-EBIT"), "IDR"],
      ["GRP-NM", "Margin Laba Bersih", marginRow, "%"],
      ["CF-CFO", "Arus Kas Operasi (CFO)", findRow(ak, "CF-CFO"), "IDR"],
      ["BS-TL", "Total Liabilitas", findFirstRow(nr, ["BS-TL", "GRP-2000"]), "IDR"],
      ["BS-TE", "Total Ekuitas", findFirstRow(nr, ["BS-TE", "GRP-3000"]), "IDR"],
      ["TX-TTC", "Total Kontribusi Pajak", findRow(pj, "TX-TTC"), "IDR"],
    ];
    for (const [k, lbl, row, unit] of extras) {
      if (row) {
        pushIfUnique(catalog, buildRowKpiOption(k, lbl, row, unit));
      } else if (n3 && (k === "BS-TL" || k === "BS-TE")) {
        const n3Code = k === "BS-TL" ? "GRP-2000" : "GRP-3000";
        const series = n3.rows[n3Code];
        if (series && series.length > 0) {
          pushIfUnique(
            catalog,
            buildRowKpiOption(k, lbl, undefined, "IDR", {
              overrideVal: series[series.length - 1],
              overridePct: null,
            }),
          );
        }
      }
    }

    return {
      defaultKeys: ["GRP-4100", "GRP-NI", "CF-END", "BS-TA"],
      catalog,
    };
  }

  if (chapter === "Laba_Rugi") {
    const lr = findSection(report, "Laba_Rugi");
    const marginRow = findFirstRow(lr, ["GRP-NM", "GRP-NPM"]);
    const marginKey = marginRow?.key ?? "GRP-NM";
    const catalog: KpiMetricOption[] = [];

    for (const r of lr?.rows ?? []) {
      const isRev = r.key === "GRP-4100";
      const lbl =
        r.key === "GRP-4100"
          ? "Pendapatan Usaha"
          : r.key === "GRP-EBIT"
            ? "Laba Usaha (EBIT)"
            : r.key === "GRP-NI"
              ? "Laba Bersih"
              : r.key === "GRP-NM" || r.key === "GRP-NPM"
                ? "Margin Laba Bersih"
                : r.label;
      pushIfUnique(
        catalog,
        buildRowKpiOption(r.key, lbl, r, r.unit, {
          badgeText: isRev ? "Utama" : undefined,
          badgeClass: isRev ? "is-ok" : undefined,
        }),
      );
    }

    return {
      defaultKeys: ["GRP-4100", "GRP-EBIT", "GRP-NI", marginKey],
      catalog,
    };
  }

  if (chapter === "Arus_Kas") {
    const ak = findSection(report, "Arus_Kas");
    const catalog: KpiMetricOption[] = [];

    for (const r of ak?.rows ?? []) {
      const lbl =
        r.key === "CF-CFO"
          ? "Arus Kas Operasi (CFO)"
          : r.key === "CF-CFI"
            ? "Arus Kas Investasi (CFI)"
            : r.key === "CF-CFF"
              ? "Arus Kas Pendanaan (CFF)"
              : r.key === "CF-END"
                ? "Saldo Kas Akhir"
                : r.label;
      pushIfUnique(
        catalog,
        buildRowKpiOption(r.key, lbl, r, r.unit, {
          badgeText: r.key === "CF-CFO" ? "Operasi" : undefined,
          badgeClass: r.key === "CF-CFO" ? "is-ok" : undefined,
        }),
      );
    }

    return {
      defaultKeys: ["CF-CFO", "CF-CFI", "CF-CFF", "CF-END"],
      catalog,
    };
  }

  if (chapter === "Neraca") {
    const nr = findSection(report, "Neraca");
    const n3 = report.comparison?.neraca_3p;
    const ta = parseNumeric(findRow(nr, "BS-TA")?.value);
    const tle = parseNumeric(findRow(nr, "BS-TLE")?.value);
    const diff = ta !== null && tle !== null ? ta - tle : null;
    const balanced = diff !== null && Math.abs(diff) < 0.01;
    const diffPctOfTa =
      diff !== null && ta !== null && Math.abs(ta) > 0.01 ? (diff / Math.abs(ta)) * 100 : null;

    const catalog: KpiMetricOption[] = [];
    pushIfUnique(
      catalog,
      buildRowKpiOption("BS-TA", "Total Aset", findRow(nr, "BS-TA"), "IDR", {
        badgeText: balanced ? "Seimbang" : "Perlu Cek",
        badgeClass: balanced ? "is-ok" : "is-warn",
      }),
    );
    pushIfUnique(
      catalog,
      buildRowKpiOption("BS-TLE", "Total Liabilitas dan Ekuitas", findRow(nr, "BS-TLE"), "IDR"),
    );

    const eqRow = findFirstRow(nr, ["BS-TE", "GRP-3000"]);
    let eqKey = "";
    if (eqRow) {
      eqKey = eqRow.key;
      pushIfUnique(catalog, buildRowKpiOption(eqRow.key, "Total Ekuitas", eqRow, eqRow.unit));
    } else if (n3?.rows["GRP-3000"]?.length) {
      eqKey = "GRP-3000";
      const vals = n3.rows["GRP-3000"];
      pushIfUnique(
        catalog,
        buildRowKpiOption("GRP-3000", "Total Ekuitas", undefined, "IDR", {
          overrideVal: vals[vals.length - 1],
          overridePct: null,
        }),
      );
    }

    pushIfUnique(catalog, {
      key: "BS-DIFF",
      title: "Selisih Keseimbangan Neraca",
      shortTitle: "Selisih Neraca",
      valueText: fmtMoney(diff),
      badgeText: balanced ? "Cocok" : "Selisih",
      badgeClass: balanced ? "is-ok" : "is-warn",
      footHtml: `${esc(fmtCompactPercent(diffPctOfTa))} dari total aset`,
    });

    for (const r of nr?.rows ?? []) {
      const labelClean = resolveNeracaRowLabel(r.key, nr, n3?.row_labels);
      pushIfUnique(catalog, buildRowKpiOption(r.key, labelClean, r, r.unit));
    }

    if (n3) {
      for (const [code, vals] of Object.entries(n3.rows)) {
        if (code === "GRP-1000" || code === "GRP-2300" || code === "BS-TA" || code === "BS-TLE") continue;
        if (code === "GRP-1110" && catalog.some((c) => c.key === "BS-CASH")) continue;
        const labelClean = resolveNeracaRowLabel(code, nr, n3.row_labels);
        const lastVal = vals.length > 0 ? vals[vals.length - 1] : null;
        const prevVal = vals.length > 1 ? parseNumeric(vals[vals.length - 2]) : null;
        const curNum = parseNumeric(lastVal);
        const pctDiff =
          curNum !== null && prevVal !== null && Math.abs(prevVal) > 0.01
            ? ((curNum - prevVal) / Math.abs(prevVal)) * 100
            : null;
        pushIfUnique(
          catalog,
          buildRowKpiOption(code, labelClean, undefined, "IDR", {
            overrideVal: lastVal,
            overridePct: pctDiff,
            pctPrefix: "Periode",
          }),
        );
      }
    }

    const defaults = eqKey ? ["BS-TA", "BS-TLE", eqKey, "BS-DIFF"] : ["BS-TA", "BS-TLE", "BS-DIFF"];
    return {
      defaultKeys: defaults,
      catalog,
    };
  }

  if (chapter === "Proyeksi_Kas") {
    const pk = findSection(report, "Proyeksi_Kas");
    const closeRow =
      findFirstRow(pk, ["CP-END", "CP-CLOSE"]) ??
      pk?.rows.find((r) => /akhir|close|end/i.test(r.key) || /akhir/i.test(r.label));
    const floorRow =
      findFirstRow(pk, ["CP-FLR", "CP-FLOOR"]) ??
      pk?.rows.find((r) => /floor|flr|lantai|aman/i.test(r.key) || /lantai|batas aman/i.test(r.label));
    const bufRow =
      findFirstRow(pk, ["CP-BUF"]) ??
      pk?.rows.find((r) => /buf|penyangga|selisih/i.test(r.key) || /penyangga|selisih/i.test(r.label));

    const closeVal = resolveProjectionRowVal(closeRow);
    const floorVal = resolveProjectionRowVal(floorRow);
    const bufVal = resolveProjectionRowVal(bufRow);
    const bufPctOverFloor =
      parseNumeric(bufVal) !== null && parseNumeric(floorVal) !== null && (parseNumeric(floorVal) ?? 0) > 0
        ? ((parseNumeric(bufVal) ?? 0) / (parseNumeric(floorVal) ?? 1)) * 100
        : null;
    const isSafe = (parseNumeric(bufVal) ?? 0) >= 0;

    const catalog: KpiMetricOption[] = [];
    const defaultKeys: string[] = [];

    if (closeRow) {
      defaultKeys.push(closeRow.key);
      pushIfUnique(
        catalog,
        buildRowKpiOption(closeRow.key, "Proyeksi Kas Akhir (Bulan +1)", closeRow, "IDR", {
          shortTitle: "Proyeksi Kas Akhir",
          badgeText: isSafe ? "Aman" : "Waspada",
          badgeClass: isSafe ? "is-ok" : "is-warn",
          overrideVal: closeVal,
          overridePct: computeProjectionPct(closeRow),
          pctPrefix: "FoF",
        }),
      );
    }
    if (floorRow) {
      defaultKeys.push(floorRow.key);
      pushIfUnique(
        catalog,
        buildRowKpiOption(floorRow.key, "Batas Aman Kas 14 Hari", floorRow, "IDR", {
          overrideVal: floorVal,
          overridePct: computeProjectionPct(floorRow),
          pctPrefix: "FoF",
        }),
      );
    }
    if (bufRow) {
      defaultKeys.push(bufRow.key);
      pushIfUnique(
        catalog,
        buildRowKpiOption(bufRow.key, "Selisih dari Batas Aman", bufRow, "IDR", {
          overrideVal: bufVal,
          overridePct: bufPctOverFloor,
          pctPrefix: isSafe ? "Di atas batas aman" : "Di bawah batas aman",
        }),
      );
    }

    for (const r of pk?.rows ?? []) {
      const cleanLbl = r.label
        .replace(/lantai kas 14 hari/gi, "Batas Aman Kas 14 Hari")
        .replace(/penyangga di atas lantai/gi, "Selisih dari Batas Aman");
      pushIfUnique(
        catalog,
        buildRowKpiOption(r.key, cleanLbl, r, r.unit, {
          overrideVal: resolveProjectionRowVal(r),
          overridePct: computeProjectionPct(r),
          pctPrefix: "FoF",
        }),
      );
      if (defaultKeys.length < 4 && !defaultKeys.includes(r.key)) {
        defaultKeys.push(r.key);
      }
    }

    return { defaultKeys, catalog };
  }

  const pj = findSection(report, "Pajak");
  const catalog: KpiMetricOption[] = [];
  const defaultKeys: string[] = [];
  const preferred = ["TX-TTC", "TX-PPH", "TX-PPN-NET"];

  for (const r of pj?.rows ?? []) {
    const lbl =
      r.key === "TX-TTC"
        ? "Total Kontribusi Pajak"
        : r.key === "TX-PPH"
          ? "Estimasi PPh Badan"
          : r.key === "TX-PPN-NET"
            ? "PPN Neto"
            : r.label;
    pushIfUnique(
      catalog,
      buildRowKpiOption(r.key, lbl, r, r.unit, {
        badgeText: r.key === "TX-TTC" ? "Estimasi Internal" : r.filing_status ?? undefined,
      }),
    );
  }
  for (const k of preferred) {
    if (catalog.some((c) => c.key === k)) defaultKeys.push(k);
  }
  for (const c of catalog) {
    if (defaultKeys.length < 4 && !defaultKeys.includes(c.key)) defaultKeys.push(c.key);
  }

  return { defaultKeys, catalog };
}

function resolveChapterKpiSelection(
  state: AppState,
  chapter: ReportingChapter,
  report: ReportPayload,
  isGroup: boolean,
): { catalog: KpiMetricOption[]; defaultKeys: string[]; activeKeys: string[]; items: KpiMetricOption[] } {
  const { defaultKeys, catalog } = buildChapterKpiCatalog(chapter, report, isGroup);
  const slotCount = Math.min(4, catalog.length);
  const activeKeys = resolveKpiSlotKeys(state.kpiSlots, chapter, catalog, defaultKeys, slotCount);
  const byKey = new Map(catalog.map((c) => [c.key, c]));
  const items = activeKeys.map((k) => byKey.get(k)).filter((x): x is KpiMetricOption => Boolean(x));
  return { catalog, defaultKeys, activeKeys, items };
}

/**
 * Mengambil matriks kontribusi unit & eliminasi tepat 5 baris dari report.group_matrix,
 * atau menyusunnya secara aman dari seksi Ringkasan_Grup bila edisi arsip lama belum memiliki group_matrix.
 */
function resolveGroupMatrix(report: ReportPayload): GroupMatrixRow[] {
  if (report.group_matrix && report.group_matrix.length > 0) {
    return report.group_matrix;
  }

  const grp = findSection(report, "Ringkasan_Grup");
  const lr = findSection(report, "Laba_Rugi");
  const ak = findSection(report, "Arus_Kas");
  if (!grp || grp.rows.length === 0) return [];

  const unitMap = new Map<string, { label: string; rev: number | null; ni: number | null; cash: number | null }>();
  let elimRev: number | null = null;

  for (const r of grp.rows) {
    const val = parseNumeric(r.value);
    if (/eliminasi/i.test(r.key) || /eliminasi/i.test(r.label)) {
      if (/pendapatan|revenue|rev|intercompany_elim/i.test(r.key) || /pendapatan/i.test(r.label)) {
        elimRev = val !== null ? -Math.abs(val) : null;
      }
      continue;
    }
    if (/consolidated|konsolidasi|total/i.test(r.key)) continue;

    const splitLabel = r.label.split(/\s*[-:|]\s*/);
    const unitName = splitLabel[0]?.trim() || r.label;
    const entry = unitMap.get(unitName) ?? { label: unitName, rev: null, ni: null, cash: null };
    if (/pendapatan|revenue|4100/i.test(r.key) || /pendapatan/i.test(r.label)) entry.rev = val;
    else if (/laba|net|ni/i.test(r.key) || /laba bersih/i.test(r.label)) entry.ni = val;
    else if (/kas|cash/i.test(r.key) || /kas akhir/i.test(r.label)) entry.cash = val;
    unitMap.set(unitName, entry);
  }

  const units = Array.from(unitMap.values());
  if (units.length === 0) return [];

  const grossRevSum = units.reduce((acc, u) => acc + (u.rev ?? 0), 0);
  const totalRev =
    parseNumeric(findRow(lr, "GRP-4100")?.value) ??
    parseNumeric(findRow(grp, "consolidated_revenue")?.value) ??
    (grossRevSum + (elimRev ?? 0));
  const totalNi =
    parseNumeric(findRow(lr, "GRP-NI")?.value) ??
    units.reduce((acc, u) => acc + (u.ni ?? 0), 0);
  const totalCash =
    parseNumeric(findRow(ak, "CF-END")?.value) ??
    units.reduce((acc, u) => acc + (u.cash ?? 0), 0);

  const shareDenom = grossRevSum > 0 ? grossRevSum : totalRev > 0 ? totalRev : null;
  const rows: GroupMatrixRow[] = units.map((u, idx) => ({
    key: `unit_${idx + 1}`,
    label: u.label,
    kind: "unit",
    revenue: u.rev !== null ? u.rev.toFixed(2) : null,
    revenue_share_pct: u.rev !== null && shareDenom ? ((u.rev / shareDenom) * 100).toFixed(2) : null,
    net_income: u.ni !== null ? u.ni.toFixed(2) : null,
    net_margin_pct: u.ni !== null && u.rev && Math.abs(u.rev) > 0.01 ? ((u.ni / u.rev) * 100).toFixed(2) : null,
    ending_cash: u.cash !== null ? u.cash.toFixed(2) : null,
  }));

  rows.push({
    key: "eliminasi",
    label: "Eliminasi Antarunit",
    kind: "elimination",
    revenue: elimRev !== null ? elimRev.toFixed(2) : "0.00",
    revenue_share_pct: null,
    net_income: "0.00",
    net_margin_pct: null,
    ending_cash: "0.00",
  });

  rows.push({
    key: "total_konsolidasi",
    label: "Total Konsolidasi",
    kind: "total",
    revenue: totalRev.toFixed(2),
    revenue_share_pct: "100.00",
    net_income: totalNi.toFixed(2),
    net_margin_pct: Math.abs(totalRev) > 0.01 ? ((totalNi / totalRev) * 100).toFixed(2) : null,
    ending_cash: totalCash.toFixed(2),
  });

  return rows;
}

function renderGroupMatrixTable(rows: GroupMatrixRow[], isPrint = false): string {
  const tableCls = isPrint ? `class="print-table"` : "";
  const bodyHtml = rows
    .map((r) => {
      const trCls = r.kind === "total" ? "is-total" : "";
      const shareCell =
        r.revenue_share_pct === null
          ? `<td class="num val-na">n.a.</td>`
          : `<td class="num">${esc(fmtCompactPercent(r.revenue_share_pct))}</td>`;
      const marginCell =
        r.net_margin_pct === null
          ? `<td class="num val-na">n.a.</td>`
          : `<td class="num">${esc(fmtCompactPercent(r.net_margin_pct))}</td>`;
      return `
        <tr class="${trCls}">
          <th scope="row" class="${isPrint ? "" : "sticky-col"}">${esc(r.label)}</th>
          <td class="num">${esc(fmtMoney(r.revenue))}</td>
          ${shareCell}
          <td class="num">${esc(fmtMoney(r.net_income))}</td>
          ${marginCell}
          <td class="num">${esc(fmtMoney(r.ending_cash))}</td>
        </tr>
      `;
    })
    .join("");

  const tbl = `
    <table ${tableCls} aria-label="Matriks Kontribusi Unit dan Eliminasi">
      <thead>
        <tr>
          <th scope="col" class="${isPrint ? "" : "sticky-col"}">Unit / Pos</th>
          <th scope="col" class="num">Pendapatan</th>
          <th scope="col" class="num">Porsi (%)</th>
          <th scope="col" class="num">Laba Bersih</th>
          <th scope="col" class="num">Margin (%)</th>
          <th scope="col" class="num">Kas Akhir</th>
        </tr>
      </thead>
      <tbody>${bodyHtml}</tbody>
    </table>
  `;

  if (isPrint) return tbl;
  return `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kontribusi Unit Bisnis dan Eliminasi Grup</h2>
          <p class="subline">Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.</p>
        </div>
        <span class="badge">Konsolidasi Grup</span>
      </div>
      <div class="table-scroll">${tbl}</div>
    </article>
  `;
}

function renderFindingsTwoCol(draft: DraftPayload, section: ReportSection | undefined, key: SectionKey): string {
  const items = selectedFindings(draft, key);
  const rowMap = new Map((section?.rows ?? []).map((r) => [r.key, r]));

  if (items.length === 0) {
    return `
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>Temuan utama</h2>
          <p class="subline" style="margin-top:8px;">Belum ada temuan terkurasi untuk bab ini. Pilih 1 sampai 3 kandidat temuan di Ruang Analis.</p>
        </article>
        <article class="card" style="margin-bottom:0;">
          <h2>Rekomendasi tindakan</h2>
          <p class="subline" style="margin-top:8px;">Rekomendasi tindakan akan tampil sesuai temuan yang dipilih di Ruang Analis.</p>
        </article>
      </div>
    `;
  }

  return `
    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Temuan utama</h2>
        ${items
          .map((it) => {
            const ref = rowMap.get(it.evidence);
            const evText = ref ? `${ref.label}: ${fmtValue(ref.value, ref.unit)}` : it.evidence || "Rujukan belum dipilih";
            return `
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${esc(it.topic || "Temuan")}</h3>
                  <span class="badge ${it.priority === "Tinggi" ? "is-danger" : it.priority === "Sedang" ? "is-warn" : ""}">${esc(it.priority)}</span>
                </div>
                <p class="subline">${esc(it.finding)}</p>
                <span class="evidence-chip">Bukti: ${esc(evText)}</span>
              </div>
            `;
          })
          .join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Rekomendasi tindakan</h2>
        ${items
          .map(
            (it) => `
            <div class="decision-row">
              <h3>${esc(it.pic_target || "Penanggung jawab belum diisi")}</h3>
              <p class="subline">${esc(it.recommendation)}</p>
            </div>
          `,
          )
          .join("")}
      </article>
    </div>
  `;
}

function collectTopExecutiveFindings(
  draft: DraftPayload,
  report: ReportPayload,
): Array<{ sectionKey: SectionKey; item: FindingCandidate; evidenceText: string }> {
  const order: SectionKey[] = ["Ringkasan_Grup", "Laba_Rugi", "Arus_Kas", "Neraca", "Proyeksi_Kas", "Pajak"];
  const all: Array<{ sectionKey: SectionKey; item: FindingCandidate; evidenceText: string }> = [];

  for (const sk of order) {
    const sec = findSection(report, sk);
    const rowMap = new Map((sec?.rows ?? []).map((r) => [r.key, r]));
    for (const item of selectedFindings(draft, sk)) {
      const ref = rowMap.get(item.evidence);
      const evidenceText = ref
        ? `${ref.label}: ${fmtValue(ref.value, ref.unit)}`
        : item.evidence || "Rujukan belum dipilih";
      all.push({ sectionKey: sk, item, evidenceText });
    }
  }

  all.sort((a, b) => (PRIORITY_RANK[a.item.priority] ?? 9) - (PRIORITY_RANK[b.item.priority] ?? 9));
  return all.slice(0, 3);
}

function renderExecutiveHighlights(draft: DraftPayload, report: ReportPayload, isGroup: boolean): string {
  const top = collectTopExecutiveFindings(draft, report);
  const heading = isGroup ? "Temuan Utama dan Tindak Lanjut Grup" : "Temuan Utama dan Tindak Lanjut";
  if (top.length === 0) {
    return `
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>${esc(heading)}</h2>
          <p class="subline" style="margin-top:8px;">Belum ada temuan terkurasi lintas bab. Pilih 1 sampai 3 kandidat temuan di Ruang Analis.</p>
        </article>
        <article class="card" style="margin-bottom:0;">
          <h2>Rekomendasi tindakan</h2>
          <p class="subline" style="margin-top:8px;">Rekomendasi tindakan tampil otomatis dari temuan prioritas tertinggi lintas laporan.</p>
        </article>
      </div>
    `;
  }

  return `
    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>${esc(heading)}</h2>
          <span class="badge">${top.length} poin prioritas</span>
        </div>
        ${top
          .map(
            ({ sectionKey, item, evidenceText }) => `
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${esc(item.topic || "Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${esc(SECTION_SHORT_TITLE[sectionKey])}</span>
                  <span class="badge ${item.priority === "Tinggi" ? "is-danger" : item.priority === "Sedang" ? "is-warn" : ""}">${esc(item.priority)}</span>
                </div>
              </div>
              <p class="subline">${esc(item.finding)}</p>
              <span class="evidence-chip">Bukti: ${esc(evidenceText)}</span>
            </div>
          `,
          )
          .join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>Rekomendasi tindakan</h2>
        </div>
        ${top
          .map(
            ({ item }) => `
            <div class="decision-row">
              <h3>${esc(item.pic_target || "Penanggung jawab belum diisi")}</h3>
              <p class="subline">${esc(item.recommendation)}</p>
            </div>
          `,
          )
          .join("")}
      </article>
    </div>
  `;
}

function renderSectionDetailTable(section: ReportSection | undefined): string {
  if (!section || section.rows.length === 0) {
    return `<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>`;
  }

  if (section.key === "Proyeksi_Kas" && section.period_ids && section.period_ids.length > 0) {
    const horizon = section.period_ids;
    return `
      <div class="table-scroll">
        <table aria-label="Rincian ${esc(section.title)}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${horizon.map((p) => `<th scope="col" class="num">${esc(p)}</th>`).join("")}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>
            ${section.rows
              .map((r) => {
                const fof0 = r.fof_series?.[0] ?? null;
                const fofCls = versusClass(fof0, true, isHigherBetter(r));
                return `
                  <tr>
                    <th scope="row" class="sticky-col">${esc(r.label)}</th>
                    ${horizon.map((_, i) => `<td class="num">${esc(fmtValue(r.series?.[i] ?? null, r.unit))}</td>`).join("")}
                    <td class="num ${fofCls}">${esc(fmtValue(fof0, r.unit, true))}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  const isPajak = section.key === "Pajak";
  const isGroupSummary = section.key === "Ringkasan_Grup";
  return `
    <div class="table-scroll">
      <table aria-label="Rincian ${esc(section.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Laporan</th>
            <th scope="col" class="num">Aktual</th>
            ${isGroupSummary ? "" : `<th scope="col" class="num">Anggaran</th><th scope="col" class="num">BvA</th><th scope="col" class="num">BvA (%)</th><th scope="col" class="num">YoY (%)</th>`}
            ${isPajak ? `<th scope="col">Status SPT</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${section.rows
            .map((r) => {
              const higherBetter = isHigherBetter(r);
              const dCls = versusClass(r.delta, true, higherBetter);
              const bpCls = versusClass(r.bva_pct, true, higherBetter);
              const yoyCls = versusClass(r.yoy_pct, true, higherBetter);
              const pctUnit = r.bva_pct_unit ?? (r.unit === "%" ? "poin persentase" : "%");
              return `
                <tr>
                  <th scope="row" class="sticky-col">${esc(r.label)}</th>
                  <td class="num">${esc(fmtValue(r.value, r.unit))}</td>
                  ${
                    isGroupSummary
                      ? ""
                      : `<td class="num">${esc(fmtValue(r.budget ?? null, r.unit))}</td>
                         <td class="num ${dCls}">${esc(fmtValue(r.delta ?? null, r.unit, true))}</td>
                         <td class="num ${bpCls}">${esc(fmtValue(r.bva_pct ?? null, pctUnit, true))}</td>
                         <td class="num ${yoyCls}">${esc(fmtValue(r.yoy_pct ?? null, pctUnit, true))}</td>`
                  }
                  ${isPajak ? `<td>${r.filing_status ? `<span class="badge">${esc(r.filing_status)}</span>` : `<span class="val-na">n.a.</span>`}</td>` : ""}
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

const SHORT_MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const ARUS_KAS_PRINT_ORDER = ["CF-CFO", "CF-CFI", "CF-CFF", "CF-FCF", "CF-NET", "CF-BEGIN", "CF-END"];
const ARUS_KAS_TOTAL_KEYS = new Set(["CF-CFO", "CF-NET", "CF-END"]);
const PROYEKSI_TOTAL_KEYS = new Set(["CP-NET", "CP-END", "CP-CLOSE", "CP-BUF"]);

function fmtShortPeriodId(pid: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(pid.trim());
  if (!m) return pid;
  const name = SHORT_MONTHS_ID[Number(m[2]) - 1];
  return name ? `${name} '${m[1].slice(2)}` : pid;
}

function fmtMoneyMillionsPrint(raw: string | number | null | undefined): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  const jt = Math.round(n / 1_000_000);
  if (jt === 0) return "0";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(jt);
}

function normalizeProjectionPrintLabel(r: ReportRow): string {
  if (r.key === "CP-FLR" || r.key === "CP-FLOOR") return "Batas Aman Kas 14 Hari";
  if (r.key === "CP-BUF") return "Selisih dari Batas Aman 14 Hari";
  return r.label
    .replace(/lantai kas minimum\s*14h/gi, "Batas Aman Kas 14 Hari")
    .replace(/lantai kas 14 hari/gi, "Batas Aman Kas 14 Hari")
    .replace(/buffer di atas batas minimum\s*14h/gi, "Selisih dari Batas Aman 14 Hari")
    .replace(/penyangga di atas lantai/gi, "Selisih dari Batas Aman 14 Hari");
}

function buildPrintSectionTable(
  sec: ReportSection | undefined,
  report: ReportPayload,
): string {
  if (!sec || sec.rows.length === 0) {
    return `<p>Belum ada baris rincian untuk bab laporan ini.</p>`;
  }

  if (sec.key === "Neraca") {
    const n3 = report.comparison?.neraca_3p;
    if (n3 && n3.labels.length > 0) {
      return `
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${n3.labels.map((l) => `<th class="num">${esc(l)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(n3.rows)
              .map(
                ([code, vals]) =>
                  `<tr class="${code === "GRP-1000" || code === "GRP-2000" || code === "GRP-3000" || code === "GRP-2300" || code === "BS-TA" || code === "BS-TLE" ? "is-total" : ""}"><th>${esc(resolveNeracaRowLabel(code, sec, n3.row_labels))}</th>${vals
                    .map((v) => `<td class="num ${v === null ? "val-na" : ""}">${esc(fmtMoney(v))}</td>`)
                    .join("")}</tr>`,
              )
              .join("")}
          </tbody>
        </table>
      `;
    }
  }

  if (sec.key === "Proyeksi_Kas" && sec.period_ids && sec.period_ids.length > 0) {
    const horizon = sec.period_ids;
    return `
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${horizon.map((pid) => `<th class="num">${esc(fmtShortPeriodId(pid))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${sec.rows
            .map((r) => {
              const label = normalizeProjectionPrintLabel(r);
              const trCls = PROYEKSI_TOTAL_KEYS.has(r.key) ? "is-total" : "";
              const cells = horizon
                .map((_, i) => {
                  const raw = r.series?.[i] ?? null;
                  if (r.unit === "IDR") {
                    const txt = fmtMoneyMillionsPrint(raw);
                    return `<td class="num ${raw === null ? "val-na" : ""}">${esc(txt)}</td>`;
                  }
                  return `<td class="num ${raw === null ? "val-na" : ""}">${esc(fmtValue(raw, r.unit))}</td>`;
                })
                .join("");
              return `<tr class="${trCls}"><td>${esc(label)}</td>${cells}</tr>`;
            })
            .join("")}
        </tbody>
      </table>
    `;
  }

  if (sec.key === "Arus_Kas") {
    const byKey = new Map(sec.rows.map((r) => [r.key, r]));
    const coreRows = ARUS_KAS_PRINT_ORDER.map((k) => byKey.get(k)).filter(
      (r): r is ReportRow => Boolean(r),
    );
    const rowsToPrint = coreRows.length > 0 ? coreRows : sec.rows;
    return `
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Arus Kas</th>
            <th class="num">Aktual</th>
            <th class="num">Anggaran</th>
            <th class="num">BvA (%)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsToPrint
            .map((r) => {
              const pctUnit = r.bva_pct_unit ?? (r.unit === "%" ? "pp" : "%");
              const cls = versusClass(r.bva_pct ?? null, true, isHigherBetter(r));
              const trCls = ARUS_KAS_TOTAL_KEYS.has(r.key) ? "is-total" : "";
              return `<tr class="${trCls}"><td>${esc(r.label)}</td><td class="num">${esc(fmtValue(r.value, r.unit))}</td><td class="num">${esc(fmtValue(r.budget ?? null, r.unit))}</td><td class="num ${cls}">${esc(fmtCompactPercent(r.bva_pct ?? null, true, pctUnit))}</td></tr>`;
            })
            .join("")}
        </tbody>
      </table>
    `;
  }

  const isPajak = sec.key === "Pajak";
  return `
    <table class="print-table">
      <thead>
        <tr>
          <th>Pos Laporan</th>
          <th class="num">Aktual</th>
          <th class="num">Anggaran</th>
          <th class="num">BvA (%)</th>
          ${isPajak ? `<th>Status SPT</th>` : ""}
        </tr>
      </thead>
      <tbody>
        ${sec.rows
          .map((r) => {
            const pctUnit = r.bva_pct_unit ?? (r.unit === "%" ? "pp" : "%");
            const cls = versusClass(r.bva_pct ?? null, true, isHigherBetter(r));
            return `<tr><td>${esc(r.label)}</td><td class="num">${esc(fmtValue(r.value, r.unit))}</td><td class="num">${esc(fmtValue(r.budget ?? null, r.unit))}</td><td class="num ${cls}">${esc(fmtCompactPercent(r.bva_pct ?? null, true, pctUnit))}</td>${isPajak ? `<td>${r.filing_status ? esc(r.filing_status) : `<span class="val-na">n.a.</span>`}</td>` : ""}</tr>`;
          })
          .join("")}
      </tbody>
    </table>
  `;
}

export function buildPrintDocumentHtml(
  state: AppState,
  report: ReportPayload,
  draft: DraftPayload,
  pub: PublicationDetailResponse | null,
  mode: PrintMode = "all",
): string {
  const scope = activeScope(state);
  const titleHead = pub
    ? `Laporan Resmi Direksi (Versi ${pub.version})`
    : `Pratinjau Laporan Resmi (Revisi ${state.workspace?.revision ?? 0})`;
  const subtitle = `${scope?.entity_name ?? state.entityId} | ${fmtCyclePeriodLabel(state.period, state.cycle)} | Siklus ${fmtCycleLabel(state.cycle)}`;

  const allChapters: Array<{ chapter: ReportingChapter; title: string; key: SectionKey | "Ringkasan" }> = [
    { chapter: "Ringkasan", title: "1. Ringkasan Laporan", key: "Ringkasan" },
    { chapter: "Laba_Rugi", title: "2. Laporan Laba Rugi", key: "Laba_Rugi" },
    { chapter: "Arus_Kas", title: "3. Laporan Arus Kas", key: "Arus_Kas" },
    { chapter: "Neraca", title: "4. Neraca", key: "Neraca" },
    { chapter: "Proyeksi_Kas", title: "5. Proyeksi Kas", key: "Proyeksi_Kas" },
    { chapter: "Pajak", title: "6. Laporan Pajak", key: "Pajak" },
  ];

  const isGroup = Boolean(scope?.is_group);
  const targetChapters =
    mode === "chapter" ? allChapters.filter((c) => c.chapter === state.repChapter) : allChapters;

  return targetChapters
    .map((ch) => {
      const kpiSel = resolveChapterKpiSelection(state, ch.chapter, report, isGroup);
      const printKpiHtml =
        kpiSel.items.length > 0
          ? renderPrintKpiSplit6040(kpiSel.items[0], kpiSel.items.slice(1))
          : "";

      if (ch.key === "Ringkasan") {
        const top = collectTopExecutiveFindings(draft, report);
        const groupMatrix = isGroup ? resolveGroupMatrix(report) : [];
        const flow = deriveProfitFlow(report, pub);
        const trend = report.comparison?.trend_series;

        const middleBlock = isGroup
          ? groupMatrix.length > 0
            ? `<h3 class="print-section-title">Kontribusi Unit Bisnis dan Eliminasi Grup</h3>${renderGroupMatrixTable(groupMatrix, true)}`
            : ""
          : `<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${renderProfitFlowChartHtml(flow, state.repWaterfallIdx, true)}
              </div>
              ${trend ? `<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${esc(trend.title_suffix)})</h3>${renderTrendDualChartHtml(trend, state.repTrendIdx, "pnl", true)}</div>` : ""}
            </div>`;

        return `
          <section class="print-chapter ${isGroup ? "is-compact-chapter" : ""}" data-print-chapter="${ch.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${esc(ch.title)}</h2><div class="print-meta">${esc(subtitle)}</div></div>
                <div class="print-meta">${esc(titleHead)}</div>
              </div>
              ${printKpiHtml}
              ${middleBlock}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${isGroup ? "Temuan Utama dan Tindak Lanjut Grup" : "Temuan Utama dan Tindak Lanjut"}</h3>
                  ${top.length ? `<ul>${top.map((t) => `<li><strong>${esc(t.item.topic)}:</strong> ${esc(t.item.finding)}</li>`).join("")}</ul>` : `<p>Belum ada temuan terkurasi.</p>`}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${top.length ? `<ul>${top.map((t) => `<li><strong>${esc(t.item.pic_target)}:</strong> ${esc(t.item.recommendation)}</li>`).join("")}</ul>` : `<p>Belum ada rekomendasi.</p>`}
                </div>
              </div>
            </div>
          </section>
        `;
      }

      const sec = findSection(report, ch.key);
      const findings = selectedFindings(draft, ch.key);
      let chartBlock = "";
      if (ch.key === "Laba_Rugi") {
        const flow = deriveProfitFlow(report, pub);
        const trend = report.comparison?.trend_series;
        chartBlock = `
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${renderProfitFlowChartHtml(flow, state.repWaterfallIdx, true)}
            </div>
            ${trend ? `<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${esc(trend.title_suffix)})</h3>${renderTrendDualChartHtml(trend, state.repTrendIdx, "pnl", true)}</div>` : ""}
          </div>
        `;
      } else if (ch.key === "Arus_Kas") {
        const trend = report.comparison?.trend_series;
        if (trend) {
          chartBlock = `<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${esc(trend.title_suffix)})</h3>${renderTrendDualChartHtml(trend, state.repTrendIdx, "cfo", true)}</div>`;
        }
      } else if (ch.key === "Proyeksi_Kas") {
        const horizon = sec?.period_ids ?? [];
        const closeRow = findFirstRow(sec, ["CP-END", "CP-CLOSE"]);
        const floorRow = findFirstRow(sec, ["CP-FLR", "CP-FLOOR"]);
        chartBlock = `<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${renderProjectionChartHtml(horizon, closeRow?.series ?? [], floorRow?.series ?? [], true)}</div>`;
      }

      const findingsBlock = `
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${findings.length ? `<ul>${findings.map((f) => `<li><strong>${esc(f.topic)}:</strong> ${esc(f.finding)}</li>`).join("")}</ul>` : `<p>Belum ada temuan terkurasi.</p>`}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${findings.length ? `<ul>${findings.map((f) => `<li><strong>${esc(f.pic_target)}:</strong> ${esc(f.recommendation)}</li>`).join("")}</ul>` : `<p>Belum ada rekomendasi.</p>`}
          </div>
        </div>
      `;

      if (ch.key === "Proyeksi_Kas") {
        return `
          <section class="print-chapter" data-print-chapter="${ch.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${esc(ch.title)}</h2><div class="print-meta">${esc(subtitle)}</div></div>
                <div class="print-meta">${esc(titleHead)}</div>
              </div>
              ${printKpiHtml}
              <div class="print-projection-body">
                <div class="print-projection-table">${buildPrintSectionTable(sec, report)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${chartBlock}</div>
                  <div class="print-projection-findings">${findingsBlock}</div>
                </div>
              </div>
            </div>
          </section>
        `;
      }

      const hasChart = chartBlock.trim().length > 0;
      const isCompactChapter = ch.key === "Neraca" || ch.key === "Pajak";

      if (hasChart) {
        return `
          <section class="print-chapter" data-print-chapter="${ch.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${esc(ch.title)}</h2><div class="print-meta">${esc(subtitle)}</div></div>
                <div class="print-meta">${esc(titleHead)}</div>
              </div>
              ${printKpiHtml}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${buildPrintSectionTable(sec, report)}
                  ${findingsBlock}
                </div>
                <div class="print-col-side">
                  ${chartBlock}
                </div>
              </div>
            </div>
          </section>
        `;
      }

      return `
        <section class="print-chapter ${isCompactChapter ? "is-compact-chapter" : ""}" data-print-chapter="${ch.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${esc(ch.title)}</h2><div class="print-meta">${esc(subtitle)}</div></div>
              <div class="print-meta">${esc(titleHead)}</div>
            </div>
            ${printKpiHtml}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${buildPrintSectionTable(sec, report)}</div>
              <div class="print-col-side">${findingsBlock}</div>
            </div>
          </div>
        </section>
      `;
    })
    .join("");
}

/**
 * Bangun dokumen cetak secara lazy hanya saat operator mengklik tombol cetak PDF.
 */
export function populatePrintDocument(state: AppState, mode: PrintMode): boolean {
  const printHost = document.getElementById("print-report");
  const work = state.workspace;
  if (!printHost || !work || !state.draft) return false;
  const pub = state.repSelectedPubId ? state.repPublication : null;
  const pdfAllowed = pub ? pub.pdf : state.pdfPref;
  if (!pdfAllowed) {
    printHost.innerHTML = "";
    return false;
  }
  const activeReport: ReportPayload = pub ? pub.report : work.report;
  const activeDraft: DraftPayload = pub ? pub.draft : state.draft;
  printHost.innerHTML = buildPrintDocumentHtml(state, activeReport, activeDraft, pub, mode);
  return true;
}

export function renderReportingView(
  slot: HTMLElement,
  state: AppState,
  handlers: ReportingHandlers,
): void {
  const work = state.workspace;

  if (state.workLoading && !work) {
    slot.innerHTML = `<div class="state-box" role="status"><p>Memuat paket Laporan Resmi Direksi...</p></div>`;
    return;
  }

  if (!work || !state.draft) {
    slot.innerHTML = `<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>`;
    return;
  }

  const pub = state.repSelectedPubId ? state.repPublication : null;
  const activeReport: ReportPayload = pub ? pub.report : work.report;
  const activeDraft: DraftPayload = pub ? pub.draft : state.draft;
  const scope = activeScope(state);
  const isGroup = Boolean(scope?.is_group);

  const canPublish = hasPerm(state, "publish");
  const matchingRun =
    (state.lastRun && state.lastRun.revision === work.revision && state.lastRun.pdf === state.pdfPref && state.lastRun.ready
      ? state.lastRun
      : work.latest_runs.find((r) => r.revision === work.revision && r.pdf === state.pdfPref && r.ready)) ?? null;

  const publishBlockedReason =
    work.report.status === "blocked_mismatch"
      ? "Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit."
      : state.draftDirty
        ? "Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan."
        : !matchingRun
          ? "Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif."
          : null;

  const pdfAllowed = pub ? pub.pdf : state.pdfPref;

  const editionButtons = [
    `<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${state.repSelectedPubId === null}">Pratinjau Draf (Rev ${work.revision})</button>`,
    ...work.publications.map(
      (p) =>
        `<button type="button" class="seg-btn" data-pub-id="${esc(p.id)}" aria-pressed="${state.repSelectedPubId === p.id}">Versi ${p.version}${p.needs_review ? " (Perlu ditinjau ulang)" : ""}</button>`,
    ),
  ].join("");

  const chapterTabs = CHAPTERS.map(
    (c) =>
      `<button type="button" role="tab" class="seg-btn" data-rep-ch="${c.key}" aria-selected="${state.repChapter === c.key}">${esc(c.label)}</button>`,
  ).join("");

  const needsReviewWarning = pub?.needs_review
    ? `<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${pub.version} diterbitkan pada ${esc(fmtDateId(pub.verified_at))}.</div>`
    : "";

  const pdfBlockedBanner = !pdfAllowed
    ? `<div class="feedback-banner is-warn">
        ${
          pub && !pub.pdf
            ? "Edisi terbit ini dibuat tanpa izin cetak PDF."
            : "Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."
        }
      </div>`
    : "";

  let chapterHtml = "";
  let activeKpiBinding: {
    scopeKey: ReportingChapter;
    catalog: KpiMetricOption[];
    defaultKeys: string[];
    activeKeys: string[];
  } | null = null;

  if (state.repPubLoading) {
    chapterHtml = `<div class="state-box" role="status"><p>Memuat arsip laporan resmi...</p></div>`;
  } else if (state.repPubError) {
    chapterHtml = `<div class="state-box" role="alert"><p>${esc(state.repPubError)}</p></div>`;
  } else {
    const kpiSel = resolveChapterKpiSelection(state, state.repChapter, activeReport, isGroup);
    activeKpiBinding = {
      scopeKey: state.repChapter,
      catalog: kpiSel.catalog,
      defaultKeys: kpiSel.defaultKeys,
      activeKeys: kpiSel.activeKeys,
    };
    const kpiHtml = renderInteractiveKpiSplit6040(state.repChapter, kpiSel.catalog, kpiSel.activeKeys);

    if (state.repChapter === "Ringkasan") {
      if (isGroup) {
        const groupMatrix = resolveGroupMatrix(activeReport);
        chapterHtml = `
          ${kpiHtml}
          ${groupMatrix.length > 0 ? renderGroupMatrixTable(groupMatrix, false) : ""}
          ${renderExecutiveHighlights(activeDraft, activeReport, true)}
        `;
      } else {
        const flow = deriveProfitFlow(activeReport, pub);
        const trend = activeReport.comparison?.trend_series;
        chapterHtml = `
          ${kpiHtml}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${renderProfitFlowChartHtml(flow, state.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${esc(trend?.title_suffix ?? "Historis")}</p>
                </div>
              </div>
              ${renderTrendDualChartHtml(trend, state.repTrendIdx, "pnl")}
            </article>
          </div>
          ${renderExecutiveHighlights(activeDraft, activeReport, false)}
        `;
      }
    } else if (state.repChapter === "Laba_Rugi") {
      const lr = findSection(activeReport, "Laba_Rugi");
      const flow = deriveProfitFlow(activeReport, pub);
      const trend = activeReport.comparison?.trend_series;

      chapterHtml = `
        ${kpiHtml}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${renderProfitFlowChartHtml(flow, state.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${esc(trend?.title_suffix ?? "Historis")}</p>
              </div>
            </div>
            ${renderTrendDualChartHtml(trend, state.repTrendIdx, "pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${renderSectionDetailTable(lr)}
        </article>

        ${renderFindingsTwoCol(activeDraft, lr, "Laba_Rugi")}
      `;
    } else if (state.repChapter === "Arus_Kas") {
      const ak = findSection(activeReport, "Arus_Kas");
      const trend = activeReport.comparison?.trend_series;

      chapterHtml = `
        ${kpiHtml}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${esc(trend?.title_suffix ?? "Historis")}</p>
            </div>
          </div>
          ${renderTrendDualChartHtml(trend, state.repTrendIdx, "cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${renderSectionDetailTable(ak)}
        </article>

        ${renderFindingsTwoCol(activeDraft, ak, "Arus_Kas")}
      `;
    } else if (state.repChapter === "Neraca") {
      const nr = findSection(activeReport, "Neraca");
      const n3 = activeReport.comparison?.neraca_3p;
      const hasN3 = Boolean(n3 && n3.labels.length > 0);
      const showPosTable = hasN3 && state.repNeracaView === "posisi";

      const neracaTableBody =
        showPosTable && n3
          ? `<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${n3.labels.map((l) => `<th scope="col" class="num">${esc(l)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(n3.rows)
                    .map(
                      ([code, vals]) => `
                      <tr class="${code === "GRP-1000" || code === "GRP-2000" || code === "GRP-3000" || code === "GRP-2300" || code === "BS-TA" || code === "BS-TLE" ? "is-total" : ""}">
                        <th scope="row" class="sticky-col">${esc(resolveNeracaRowLabel(code, nr, n3.row_labels))}</th>
                        ${vals.map((v) => `<td class="num ${v === null ? "val-na" : ""}">${esc(fmtMoney(v))}</td>`).join("")}
                      </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : renderSectionDetailTable(nr);

      chapterHtml = `
        ${kpiHtml}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${showPosTable ? "Posisi aset, liabilitas, dan ekuitas antar periode." : "Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${
              hasN3
                ? `<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${state.repNeracaView === "posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${state.repNeracaView === "anggaran"}">Perbandingan Anggaran</button>
                  </div>`
                : ""
            }
          </div>
          ${neracaTableBody}
        </article>

        ${renderFindingsTwoCol(activeDraft, nr, "Neraca")}
      `;
    } else if (state.repChapter === "Proyeksi_Kas") {
      const pk = findSection(activeReport, "Proyeksi_Kas");
      const horizon = pk?.period_ids ?? [];
      const closeRow =
        findFirstRow(pk, ["CP-END", "CP-CLOSE"]) ??
        pk?.rows.find((r) => /akhir|close|end/i.test(r.key) || /akhir/i.test(r.label));
      const floorRow =
        findFirstRow(pk, ["CP-FLR", "CP-FLOOR"]) ??
        pk?.rows.find((r) => /floor|flr|lantai|aman/i.test(r.key) || /lantai|batas aman/i.test(r.label));

      chapterHtml = `
        ${kpiHtml}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${renderProjectionChartHtml(horizon, closeRow?.series ?? [], floorRow?.series ?? [])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${renderSectionDetailTable(pk)}
        </article>

        ${renderFindingsTwoCol(activeDraft, pk, "Proyeksi_Kas")}
      `;
    } else {
      const pj = findSection(activeReport, "Pajak");
      const taxPaidRows = (pj?.rows ?? []).filter((r) => r.key.startsWith("PAID-"));

      chapterHtml = `
        ${kpiHtml}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${renderSectionDetailTable(pj)}
          ${
            taxPaidRows.length > 0
              ? `<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${taxPaidRows.length} jenis pajak).</p>`
              : ""
          }
        </article>

        ${renderFindingsTwoCol(activeDraft, pj, "Pajak")}
      `;
    }
  }

  slot.innerHTML = `
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${editionButtons}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${
            canPublish
              ? `<button type="button" class="btn btn-primary" id="btn-publish-report" ${publishBlockedReason ? "disabled" : ""}>Terbitkan Versi Resmi</button>`
              : ""
          }
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${state.printOrientation === "portrait"}" ${!pdfAllowed ? "disabled" : ""}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${state.printOrientation === "landscape"}" ${!pdfAllowed ? "disabled" : ""}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${!pdfAllowed ? "disabled" : ""}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${!pdfAllowed ? "disabled" : ""}>Cetak Paket 6 Bab</button>
        </div>
      </div>
      ${canPublish && publishBlockedReason ? `<p class="subline" style="margin-top:8px;">${esc(publishBlockedReason)}</p>` : ""}
    </div>

    ${needsReviewWarning}
    ${pdfBlockedBanner}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${chapterTabs}
      </div>
    </nav>

    ${chapterHtml}
  `;

  if (activeKpiBinding) {
    bindInteractiveKpiSplit6040({
      root: slot,
      scopeKey: activeKpiBinding.scopeKey,
      catalog: activeKpiBinding.catalog,
      defaultKeys: activeKpiBinding.defaultKeys,
      activeKeys: activeKpiBinding.activeKeys,
      onChangeSlots: handlers.onChangeKpiSlots,
    });
  }

  slot.querySelectorAll<HTMLButtonElement>("[data-pub-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.pubId || null;
      void handlers.onSelectPublication(id);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-rep-ch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.repCh as ReportingChapter;
      if (target) handlers.onSelectChapter(target);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-neraca-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.neracaView as "posisi" | "anggaran";
      if (v) handlers.onSelectNeracaView(v);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-print-orient]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const o = btn.dataset.printOrient as PrintOrientation;
      if (o && pdfAllowed) handlers.onSelectPrintOrientation(o);
    });
  });

  const activeChBtn = slot.querySelector<HTMLButtonElement>('[data-rep-ch][aria-selected="true"]');
  if (activeChBtn && typeof activeChBtn.scrollIntoView === "function") {
    activeChBtn.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  slot.querySelectorAll<SVGGElement>("[data-trend-idx]").forEach((g) => {
    g.addEventListener("click", () => {
      handlers.onSelectTrendIdx(Number(g.dataset.trendIdx ?? 0));
    });
  });

  slot.querySelectorAll<SVGGElement>("[data-wf-idx]").forEach((g) => {
    g.addEventListener("click", () => {
      handlers.onSelectWaterfallIdx(Number(g.dataset.wfIdx ?? 0));
    });
  });

  slot.querySelector("#btn-publish-report")?.addEventListener("click", () => {
    if (matchingRun) void handlers.onPublish(matchingRun.id);
  });

  slot.querySelector("#btn-print-chapter")?.addEventListener("click", () => {
    if (pdfAllowed) handlers.onTriggerPrint("chapter");
  });

  slot.querySelector("#btn-print-all")?.addEventListener("click", () => {
    if (pdfAllowed) handlers.onTriggerPrint("all");
  });

  bindInteractiveCharts(slot);
}
