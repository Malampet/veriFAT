import type {
  AutoFillStrategy,
  PlanCadence,
  PlanMode,
  PlanningBasisType,
  PlanningDrivers,
  PlanningMethod,
  PlanningMethodCatalogItem,
  PlanningMonthOverride,
  PlanningMonthRow,
  PlanningQuarterRow,
  PlanningScenarioDetail,
  PlanningScenarioKey,
  ScoredDriverItem,
  SourceModeType,
  UpdateSourceModeRequest,
  UploadSourceFormat,
} from "../api/types";
import { renderCardBlockSkeleton, renderPlanningSkeleton } from "../components/skeleton";
import type { AppState, PlanSubView, PlanningDockTab } from "../state";
import { hasPerm } from "../state";
import { bindInteractiveCharts, encodeChartTip } from "../components/chart_interact";
import {
  esc,
  fmtCompactPercent,
  fmtMoney,
  parseNumeric,
  versusClass,
} from "../utils/format";
import { renderSimulationSection, type SimulationHandlers } from "./simulation";

export interface PlanningHandlers extends SimulationHandlers {
  onReload: () => Promise<void>;
  onSelectMode: (mode: PlanMode) => Promise<void>;
  onSelectSubView: (view: PlanSubView) => void;
  onSelectFiscalYear: (year: number) => Promise<void>;
  onSelectCutoff: (cutoff: string) => Promise<void>;
  onSelectCadence: (cadence: PlanCadence) => Promise<void>;
  onSelectScenario: (key: PlanningScenarioKey) => void;
  onToggleDock: (open: boolean) => void;
  onSelectDockTab: (tab: PlanningDockTab) => void;
  onToggleGroup: (groupKey: string) => void;
  onChangeDriver: (key: string, value: string) => void;
  onSelectMethod: (method: PlanningMethod) => void;
  onChangeZbbPackage: (pkgKey: string, field: "monthly_idr" | "justification", value: string) => void;
  onChangeFlexibleConfig: (field: "fixed_opex_monthly_idr" | "variable_opex_pct", value: string) => void;
  onChangeIncrementalConfig: (field: "revenue_uplift_pct" | "opex_inflation_pct", value: string) => void;
  onChangeCellOverride: (periodId: string, field: keyof PlanningMonthOverride, millionsValue: string) => void;
  onSaveScenario: () => Promise<void>;
  onAutoFill: (strategy: AutoFillStrategy, growthPct: string, opexGrowthPct: string) => Promise<void>;
  onToggleCommitModal: (open: boolean) => void;
  onCommitVersion: (basisType: PlanningBasisType, note: string) => Promise<void>;
  onUpdateSourceMode: (sourceType: SourceModeType, extra?: Partial<UpdateSourceModeRequest>) => Promise<void>;
  onTriggerLiveSync?: (sourceType: "google_sheets_live" | "local_folder_sync", testOnly: boolean) => Promise<void>;
  onUploadPreview: (
    filename: string,
    sourceFormat: UploadSourceFormat,
    defaultPeriodId: string,
    contentText: string | null,
    contentBase64: string | null,
  ) => Promise<void>;
  onCommitUpload: (batchId: string) => Promise<void>;
  onSyncErp: (sourceType: "accurate_online" | "mekari_jurnal") => Promise<void>;
  onConnectErpSandbox?: (sourceType: "accurate_online" | "mekari_jurnal") => Promise<void>;
  onDisconnectErpOAuth?: (sourceType: "accurate_online" | "mekari_jurnal") => Promise<void>;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const FISCAL_YEARS = [2025, 2026, 2027, 2028];
const LOCK_ICON_SVG = `<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const CHEV_ICON_SVG = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const SCENARIO_TITLES: Record<string, string> = {
  base: "Dasar",
  upside: "Optimis",
  downside: "Konservatif",
};

const FALLBACK_BUDGET_METHODS: PlanningMethodCatalogItem[] = [
  {
    key: "driver_based",
    label: "Driver-Based Budgeting",
    score: 94,
    recommended: true,
    summary: "Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha.",
  },
  {
    key: "incremental",
    label: "Incremental Budgeting",
    score: 86,
    recommended: false,
    summary: "Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi.",
  },
  {
    key: "zero_based",
    label: "Zero-Based Budgeting (ZBB)",
    score: 84,
    recommended: false,
    summary: "Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi.",
  },
  {
    key: "flexible",
    label: "Flexible Budgeting",
    score: 81,
    recommended: false,
    summary: "Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan.",
  },
];

const FALLBACK_FORECAST_METHODS: PlanningMethodCatalogItem[] = [
  {
    key: "driver_based",
    label: "Driver-Based Rolling Forecast",
    score: 95,
    recommended: true,
    summary: "Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor.",
  },
  {
    key: "holt_winters",
    label: "Holt-Winters Musiman",
    score: 87,
    recommended: false,
    summary: "Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual.",
  },
  {
    key: "hybrid",
    label: "Hibrida (50% Pendorong + 50% Tren)",
    score: 85,
    recommended: false,
    summary: "Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis.",
  },
  {
    key: "linear_trend",
    label: "Regresi Tren Linear",
    score: 82,
    recommended: false,
    summary: "Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis.",
  },
  {
    key: "moving_average_3m",
    label: "Rata-Rata Bergerak 3 Bulan",
    score: 79,
    recommended: false,
    summary: "Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat.",
  },
];

function resolveMethodCatalog(state: AppState): PlanningMethodCatalogItem[] {
  const fromApi = state.planData?.available_methods;
  if (fromApi && fromApi.length > 0) return fromApi;
  return state.planMode === "budget" ? FALLBACK_BUDGET_METHODS : FALLBACK_FORECAST_METHODS;
}

const SOURCE_LABELS: Record<SourceModeType, { title: string; desc: string }> = {
  dummy_seeded: {
    title: "Data Simulasi 2026",
    desc: "Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis.",
  },
  spreadsheet_upload: {
    title: "Unggah CSV / Excel",
    desc: "Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*.",
  },
  google_sheets_live: {
    title: "Google Sheets Privat (Live)",
    desc: "Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account.",
  },
  local_folder_sync: {
    title: "Folder Sinkronisasi Lokal",
    desc: "Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256.",
  },
  accurate_online: {
    title: "Accurate Online",
    desc: "Penarikan data aktual melalui konektor API OAuth Accurate Online.",
  },
  mekari_jurnal: {
    title: "Mekari Jurnal",
    desc: "Penarikan data aktual melalui konektor API OAuth Mekari Jurnal.",
  },
};

function fmtMillionsCell(raw: string | null | undefined): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  const jt = Math.round(n / 1_000_000);
  if (jt === 0) return "0";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(jt);
}

function toMillionsInput(raw: string | null | undefined): string {
  const n = parseNumeric(raw);
  if (n === null) return "0";
  return String(Math.round(n / 1_000_000));
}

function cashStatusMeta(status: string): { label: string; cls: string } {
  if (status === "aman") return { label: "Aman", cls: "is-ok" };
  if (status === "waspada") return { label: "Waspada", cls: "is-warn" };
  return { label: "Di Bawah Batas", cls: "is-danger" };
}

function formatScenarioName(key: string, fallback?: string): string {
  if (SCENARIO_TITLES[key]) return SCENARIO_TITLES[key];
  return fallback || key;
}

/**
 * Mengembalikan tepat 4 indikator pendorong berskor (total skor 100):
 * Pertumbuhan Pendapatan (35), Rasio HPP (25), Perubahan Beban Operasional (20), Siklus Kas Bersih (20).
 */
export function resolveFourScoredDrivers(
  scenario: PlanningScenarioDetail,
  draftDrivers: PlanningDrivers,
  workspaceScored?: ScoredDriverItem[],
): ScoredDriverItem[] {
  const srcList = scenario.scored_drivers ?? workspaceScored;
  const byKey = new Map((srcList ?? []).map((item) => [item.key, item]));

  const pickNum = (val: string | undefined | null, fallback: number): number => {
    const n = parseNumeric(val);
    return n === null ? fallback : n;
  };

  const revGrowthVal =
    draftDrivers.revenue_growth_pct ??
    byKey.get("revenue_growth_pct")?.value ??
    draftDrivers.volume_growth_pct ??
    scenario.drivers.revenue_growth_pct ??
    scenario.drivers.volume_growth_pct ??
    "0.00";

  const rawVcr = draftDrivers.variable_cost_ratio ?? scenario.drivers.variable_cost_ratio;
  const derivedCogsPct = rawVcr != null ? (pickNum(rawVcr, 0.4) * 100).toFixed(1) : "40.0";
  const cogsRatioVal =
    draftDrivers.cogs_ratio_pct ??
    byKey.get("cogs_ratio_pct")?.value ??
    scenario.drivers.cogs_ratio_pct ??
    derivedCogsPct;

  const opexChangeVal =
    draftDrivers.opex_change_pct ??
    byKey.get("opex_change_pct")?.value ??
    draftDrivers.fixed_cost_growth_pct ??
    scenario.drivers.opex_change_pct ??
    scenario.drivers.fixed_cost_growth_pct ??
    "2.00";

  const arVal = pickNum(draftDrivers.ar_days ?? scenario.drivers.ar_days, 18);
  const apVal = pickNum(draftDrivers.ap_days ?? scenario.drivers.ap_days, 24);
  const derivedWcDays = String(Math.round(arVal - apVal));
  const wcDaysVal =
    draftDrivers.working_capital_days ??
    byKey.get("working_capital_days")?.value ??
    scenario.drivers.working_capital_days ??
    derivedWcDays;

  return [
    {
      key: "revenue_growth_pct",
      label: byKey.get("revenue_growth_pct")?.label ?? "Pertumbuhan Pendapatan",
      unit: "%",
      value: Number(pickNum(revGrowthVal, 0)).toFixed(1),
      min: byKey.get("revenue_growth_pct")?.min ?? -30,
      max: byKey.get("revenue_growth_pct")?.max ?? 50,
      step: byKey.get("revenue_growth_pct")?.step ?? 0.5,
      impact_score: byKey.get("revenue_growth_pct")?.impact_score ?? 35,
      rationale:
        byKey.get("revenue_growth_pct")?.rationale ??
        "Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual.",
    },
    {
      key: "cogs_ratio_pct",
      label: byKey.get("cogs_ratio_pct")?.label ?? "Rasio HPP terhadap Pendapatan",
      unit: "%",
      value: Number(pickNum(cogsRatioVal, 40)).toFixed(1),
      min: byKey.get("cogs_ratio_pct")?.min ?? 10,
      max: byKey.get("cogs_ratio_pct")?.max ?? 85,
      step: byKey.get("cogs_ratio_pct")?.step ?? 0.5,
      impact_score: byKey.get("cogs_ratio_pct")?.impact_score ?? 25,
      rationale:
        byKey.get("cogs_ratio_pct")?.rationale ??
        "Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku.",
    },
    {
      key: "opex_change_pct",
      label: byKey.get("opex_change_pct")?.label ?? "Perubahan Beban Operasional",
      unit: "%",
      value: Number(pickNum(opexChangeVal, 2)).toFixed(1),
      min: byKey.get("opex_change_pct")?.min ?? -20,
      max: byKey.get("opex_change_pct")?.max ?? 30,
      step: byKey.get("opex_change_pct")?.step ?? 0.5,
      impact_score: byKey.get("opex_change_pct")?.impact_score ?? 20,
      rationale:
        byKey.get("opex_change_pct")?.rationale ??
        "Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih.",
    },
    {
      key: "working_capital_days",
      label: byKey.get("working_capital_days")?.label ?? "Siklus Kas Bersih",
      unit: "hari",
      value: String(Math.round(pickNum(wcDaysVal, -6))),
      min: byKey.get("working_capital_days")?.min ?? -30,
      max: byKey.get("working_capital_days")?.max ?? 60,
      step: byKey.get("working_capital_days")?.step ?? 1,
      impact_score: byKey.get("working_capital_days")?.impact_score ?? 20,
      rationale:
        byKey.get("working_capital_days")?.rationale ??
        "Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari.",
    },
  ];
}

function buildQuarterRows(scenario: PlanningScenarioDetail): PlanningQuarterRow[] {
  if (scenario.quarters && scenario.quarters.length === 4) {
    return scenario.quarters;
  }
  const out: PlanningQuarterRow[] = [];
  for (let q = 0; q < 4; q += 1) {
    const slice = scenario.months.slice(q * 3, q * 3 + 3);
    const sumField = (fn: (m: PlanningMonthRow) => string | null | undefined): string =>
      slice.reduce((acc, m) => acc + (parseNumeric(fn(m)) ?? 0), 0).toFixed(2);
    const hasBudget = slice.some((m) => parseNumeric(m.budget_revenue_idr) !== null);
    const rev = sumField((m) => m.revenue_idr);
    const ni = sumField((m) => m.net_income_idr);
    const bRev = hasBudget ? sumField((m) => m.budget_revenue_idr) : null;
    const bNi = hasBudget ? sumField((m) => m.budget_net_income_idr) : null;
    const vRev = bRev !== null ? ((parseNumeric(rev) ?? 0) - (parseNumeric(bRev) ?? 0)).toFixed(2) : null;
    const vNi = bNi !== null ? ((parseNumeric(ni) ?? 0) - (parseNumeric(bNi) ?? 0)).toFixed(2) : null;
    const last = slice[slice.length - 1];
    out.push({
      quarter: `Q${q + 1}`,
      label: `Q${q + 1}`,
      period_ids: slice.map((m) => m.period_id),
      is_locked_actual: slice.length > 0 && slice.every((m) => m.is_locked_actual),
      revenue_idr: rev,
      cogs_idr: sumField((m) => m.cogs_idr),
      gross_profit_idr: sumField((m) => m.gross_profit_idr),
      opex_idr: sumField((m) => m.opex_idr),
      ebitda_idr: sumField((m) => m.ebitda_idr),
      tax_idr: sumField((m) => m.tax_idr),
      net_income_idr: ni,
      ending_cash_idr: last?.ending_cash_idr ?? "0.00",
      budget_revenue_idr: bRev,
      budget_net_income_idr: bNi,
      variance_revenue_idr: vRev,
      variance_net_income_idr: vNi,
    });
  }
  return out;
}

function renderPlanningChartSvg(months: PlanningMonthRow[], isBudgetMode: boolean): string {
  if (!months.length) return "";
  const w = 720;
  const h = 242;
  const padL = 58;
  const padR = 16;
  const padT = 28;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = plotW / months.length;

  const revJt = months.map((m) => (parseNumeric(m.revenue_idr) ?? 0) / 1_000_000);
  const cashJt = months.map((m) => (parseNumeric(m.ending_cash_idr) ?? 0) / 1_000_000);
  const floorJt = (parseNumeric(months[months.length - 1]?.cash_floor_14d_idr) ?? 0) / 1_000_000;
  const maxVal = Math.max(...revJt, ...cashJt, floorJt, 50) * 1.18;
  const toY = (v: number): number => padT + plotH - (Math.max(0, v) / maxVal) * plotH;
  const baseBottomY = padT + plotH;

  const lockedCount = isBudgetMode ? 0 : months.filter((m) => m.is_locked_actual).length;
  const splitX = padL + lockedCount * slot;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;
  svg += `
    <defs>
      <linearGradient id="vf-plan-bar-locked" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#64748B" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.52"/>
      </linearGradient>
      <linearGradient id="vf-plan-bar-active" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5266EB" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#141D2E" stop-opacity="0.88"/>
      </linearGradient>
      <linearGradient id="vf-plan-cash-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5266EB" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#5266EB" stop-opacity="0.00"/>
      </linearGradient>
    </defs>
  `;

  if (lockedCount > 0) {
    svg += `<rect x="${padL}" y="${padT}" width="${(splitX - padL).toFixed(1)}" height="${plotH}" fill="#F2F4FB" rx="4"/>`;
    svg += `<text x="${(padL + (splitX - padL) / 2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`;
  }
  if (lockedCount < months.length) {
    svg += `<rect x="${splitX.toFixed(1)}" y="${padT}" width="${(w - padR - splitX).toFixed(1)}" height="${plotH}" fill="#F8FAFF" rx="4"/>`;
    svg += `<text x="${(splitX + (w - padR - splitX) / 2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${isBudgetMode ? "TARGET ANGGARAN 12 BULAN" : "PROYEKSI KE DEPAN"}</text>`;
  }

  for (const t of [0, 0.5, 1]) {
    const val = maxVal * t;
    const y = toY(val);
    svg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#E4E8F2"/>`;
    svg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(val)} jt</text>`;
  }

  if (lockedCount > 0 && lockedCount < months.length) {
    svg += `<line x1="${splitX.toFixed(1)}" y1="${padT}" x2="${splitX.toFixed(1)}" y2="${baseBottomY}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`;
  }

  // Sapuan area kas lembut di belakang garis saldo kas
  const firstCx = padL + 0.5 * slot;
  const lastCx = padL + (months.length - 0.5) * slot;
  const linePts = cashJt
    .map((v, idx) => `${idx === 0 ? "M" : "L"}${(padL + (idx + 0.5) * slot).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePts} L${lastCx.toFixed(1)} ${baseBottomY.toFixed(1)} L${firstCx.toFixed(1)} ${baseBottomY.toFixed(1)} Z`;
  svg += `<path d="${areaPath}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`;

  // Garis panduan vertikal crosshair (berpindah ke kolom aktif saat hover)
  svg += `<line class="vf-crosshair" x1="${firstCx.toFixed(1)}" y1="${padT}" x2="${firstCx.toFixed(1)}" y2="${baseBottomY}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`;

  if (floorJt > 0) {
    const fy = toY(floorJt);
    svg += `<line x1="${padL}" y1="${fy.toFixed(1)}" x2="${w - padR}" y2="${fy.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`;
  }

  // Garis saldo kas utama
  svg += `<path d="${linePts}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;

  const barW = Math.min(28, slot * 0.54);
  months.forEach((m, idx) => {
    const cx = padL + (idx + 0.5) * slot;
    const hitX = padL + idx * slot;
    const y = toY(revJt[idx]);
    const bh = Math.max(3, baseBottomY - y);
    const cy = toY(cashJt[idx]);
    const locked = !isBudgetMode && m.is_locked_actual;
    const lbl = MONTHS_SHORT[(m.month_no - 1) % 12] ?? m.period_id.slice(5);
    const yearStr = m.period_id.slice(0, 4);
    const bufVal = parseNumeric(m.cash_buffer_idr) ?? 0;

    const tipData = encodeChartTip({
      title: `${lbl} ${yearStr}`,
      badge: locked ? "Aktual Terkunci" : isBudgetMode ? "Target Anggaran" : "Prakiraan",
      badgeTone: locked ? "ok" : "accent",
      rows: [
        { label: "Pendapatan", value: fmtMoney(m.revenue_idr), dot: locked ? "#94A3B8" : "#5266EB" },
        { label: "Laba Bersih", value: fmtMoney(m.net_income_idr), dot: "#0F6B43" },
        { label: "Saldo Kas Akhir", value: fmtMoney(m.ending_cash_idr), dot: "#9CB4E8" },
        {
          label: "Selisih Batas Aman",
          value: fmtMoney(m.cash_buffer_idr, true),
          tone: bufVal >= 0 ? "pos" : "neg",
        },
      ],
    });

    svg += `<g class="vf-chart-col" data-chart-slot="${idx}" data-cx="${cx.toFixed(1)}" data-vf-tip="${tipData}" tabindex="0">`;
    svg += `<rect class="vf-hit-zone" x="${hitX.toFixed(1)}" y="${padT}" width="${slot.toFixed(1)}" height="${plotH}" fill="transparent"/>`;
    svg += `<rect class="vf-chart-bar" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="url(#${locked ? "vf-plan-bar-locked" : "vf-plan-bar-active"})"/>`;
    svg += `<circle class="vf-dot-halo" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`;
    svg += `<circle class="vf-dot-core" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`;
    svg += `<text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10.5" font-weight="${locked ? "500" : "700"}" fill="#1C1B29">${esc(lbl)}</text>`;
    svg += `</g>`;
  });

  svg += `</svg>`;
  return `
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${isBudgetMode ? "Anggaran" : "Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${esc(fmtMoney(months[months.length - 1]?.cash_floor_14d_idr ?? null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${svg}</div></div>
  `;
}

function renderPlanningKpi6040(
  state: AppState,
  scenario: PlanningScenarioDetail,
  baseScenario: PlanningScenarioDetail,
): string {
  const sm = scenario.summary;
  const rev = parseNumeric(sm.annual_revenue_idr);
  const ni = parseNumeric(sm.annual_net_income_idr);
  const cash = parseNumeric(sm.ending_cash_idr);
  const floor = parseNumeric(sm.cash_floor_14d_idr);
  const ebitda = parseNumeric(sm.annual_ebitda_idr);
  const baseRev = parseNumeric(baseScenario.summary.annual_revenue_idr);
  const baseNi = parseNumeric(baseScenario.summary.annual_net_income_idr);

  const isBase = scenario.scenario_key === "base";
  const revVsBasePct = !isBase && rev !== null && baseRev && Math.abs(baseRev) > 0.01 ? ((rev - baseRev) / Math.abs(baseRev)) * 100 : null;
  const niVsBasePct = !isBase && ni !== null && baseNi && Math.abs(baseNi) > 0.01 ? ((ni - baseNi) / Math.abs(baseNi)) * 100 : null;
  const floorDiffPct = cash !== null && floor !== null && floor > 0 ? ((cash - floor) / floor) * 100 : null;
  const ebitdaMarginPct = ebitda !== null && rev && Math.abs(rev) > 0.01 ? (ebitda / Math.abs(rev)) * 100 : null;

  // Hitung FvB (Prakiraan vs Anggaran) dari summary atau agregasi bulan
  const budgetRevSum =
    parseNumeric(sm.budget_revenue_idr) ??
    (scenario.months.some((m) => parseNumeric(m.budget_revenue_idr) !== null)
      ? scenario.months.reduce((acc, m) => acc + (parseNumeric(m.budget_revenue_idr) ?? 0), 0)
      : null);
  const fvbRevPct =
    parseNumeric(sm.fvb_revenue_pct) ??
    (rev !== null && budgetRevSum !== null && Math.abs(budgetRevSum) > 0.01
      ? ((rev - budgetRevSum) / Math.abs(budgetRevSum)) * 100
      : null);

  const cashBadge = cashStatusMeta(sm.cash_status);
  const heroTitle =
    state.planMode === "budget"
      ? `Target Pendapatan FY ${state.planFiscalYear} (${formatScenarioName(scenario.scenario_key, scenario.scenario_name)})`
      : `Proyeksi Pendapatan FY ${state.planFiscalYear} (${formatScenarioName(scenario.scenario_key, scenario.scenario_name)})`;

  const heroFoot =
    state.planMode === "forecast" && fvbRevPct !== null
      ? `Prakiraan vs Anggaran (FvB) <span class="${versusClass(fvbRevPct, true)}">${esc(fmtCompactPercent(fvbRevPct, true))}</span>`
      : !isBase && revVsBasePct !== null
        ? `Selisih vs Skenario Dasar <span class="${versusClass(revVsBasePct, true)}">${esc(fmtCompactPercent(revVsBasePct, true))}</span>`
        : `${sm.locked_actual_months} bulan aktual dan ${sm.active_forecast_months} bulan ${state.planMode === "budget" ? "target anggaran" : "proyeksi"}`;

  const niFoot =
    !isBase && niVsBasePct !== null
      ? `Selisih vs Dasar <span class="${versusClass(niVsBasePct, true)}">${esc(fmtCompactPercent(niVsBasePct, true))}</span>`
      : `Margin bersih ${esc(fmtCompactPercent(sm.net_margin_pct))}`;

  const cashFoot =
    floorDiffPct === null
      ? `Batas aman kas 14 hari: <span class="val-na">n.a.</span>`
      : `<span class="${versusClass(floorDiffPct, true)}">${esc(fmtCompactPercent(floorDiffPct, true))}</span> ${floorDiffPct >= 0 ? "di atas batas aman kas" : "di bawah batas aman kas"}`;

  const fourthCard =
    state.planMode === "forecast"
      ? {
          title: "Prakiraan vs Anggaran (FvB)",
          badge: fvbRevPct === null ? "Belum Ada Anggaran" : fvbRevPct >= 0 ? "Di Atas Target" : "Di Bawah Target",
          badgeCls: fvbRevPct === null ? "" : fvbRevPct >= 0 ? "is-ok" : "is-warn",
          val: fvbRevPct === null ? "n.a." : fmtCompactPercent(fvbRevPct, true),
          valCls: versusClass(fvbRevPct, true),
          foot: fvbRevPct === null ? "Tetapkan Anggaran Resmi terlebih dahulu" : "Perbandingan pendapatan tahunan terhadap anggaran",
        }
      : {
          title: "Target EBITDA Tahunan",
          badge: "Operasi",
          badgeCls: "",
          val: fmtMoney(sm.annual_ebitda_idr),
          valCls: "",
          foot: `${esc(fmtCompactPercent(ebitdaMarginPct))} dari target pendapatan`,
        };

  return `
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${esc(heroTitle)}</span>
          <span class="kpi-hero-badge is-ok">FY ${state.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${esc(fmtMoney(sm.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${heroFoot}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${esc(fmtCompactPercent(sm.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${niFoot}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${esc(fmtMoney(sm.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${state.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${cashBadge.cls}">${esc(cashBadge.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${cashFoot}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${esc(fmtMoney(sm.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${esc(fourthCard.title)}</span>
              <span class="badge kpi-compact-badge ${fourthCard.badgeCls}">${esc(fourthCard.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${fourthCard.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${fourthCard.valCls}">${esc(fourthCard.val)}</div>
        </div>
      </div>
    </div>
  `;
}

function renderMatrixTableHtml(
  state: AppState,
  scenario: PlanningScenarioDetail,
  canEdit: boolean,
  isGroup: boolean,
): string {
  const isBudgetMode = state.planMode === "budget";
  const isQuarterly = state.planMode === "forecast" && state.planCadence === "quarterly";
  const editable = canEdit && !isGroup && !isQuarterly;

  const revCollapsed = Boolean(state.planCollapsedGroups.rev);
  const costCollapsed = Boolean(state.planCollapsedGroups.cost);

  if (isQuarterly) {
    const quarters = buildQuarterRows(scenario);
    const totalRev = parseNumeric(scenario.summary.annual_revenue_idr);
    const totalBudgetRev = quarters.some((q) => parseNumeric(q.budget_revenue_idr) !== null)
      ? quarters.reduce((acc, q) => acc + (parseNumeric(q.budget_revenue_idr) ?? 0), 0)
      : null;
    const totalFvbRevPct =
      totalRev !== null && totalBudgetRev !== null && Math.abs(totalBudgetRev) > 0.01
        ? ((totalRev - totalBudgetRev) / Math.abs(totalBudgetRev)) * 100
        : null;

    const totalNi = parseNumeric(scenario.summary.annual_net_income_idr);
    const totalBudgetNi = quarters.some((q) => parseNumeric(q.budget_net_income_idr) !== null)
      ? quarters.reduce((acc, q) => acc + (parseNumeric(q.budget_net_income_idr) ?? 0), 0)
      : null;
    const totalFvbNiPct =
      totalNi !== null && totalBudgetNi !== null && Math.abs(totalBudgetNi) > 0.01
        ? ((totalNi - totalBudgetNi) / Math.abs(totalBudgetNi)) * 100
        : null;

    const rowsSpec: Array<{
      label: string;
      values: string[];
      total: string;
      fvbPct: number | null;
      higherBetter?: boolean;
      cls?: string;
    }> = [
      {
        label: "Pendapatan Usaha",
        values: quarters.map((q) => fmtMillionsCell(q.revenue_idr)),
        total: fmtMillionsCell(scenario.summary.annual_revenue_idr),
        fvbPct: totalFvbRevPct,
        higherBetter: true,
        cls: "is-group-row",
      },
      {
        label: "Harga Pokok Penjualan (HPP)",
        values: quarters.map((q) => fmtMillionsCell(q.cogs_idr)),
        total: fmtMillionsCell(scenario.summary.annual_cogs_idr),
        fvbPct: null,
        higherBetter: false,
      },
      {
        label: "Laba Kotor",
        values: quarters.map((q) => fmtMillionsCell(q.gross_profit_idr)),
        total: fmtMillionsCell(scenario.summary.annual_gross_profit_idr),
        fvbPct: null,
        cls: "is-group-row",
      },
      {
        label: "Beban Operasional (OpEx)",
        values: quarters.map((q) => fmtMillionsCell(q.opex_idr)),
        total: fmtMillionsCell(scenario.summary.annual_opex_idr),
        fvbPct: null,
        higherBetter: false,
      },
      {
        label: "EBITDA",
        values: quarters.map((q) => fmtMillionsCell(q.ebitda_idr)),
        total: fmtMillionsCell(scenario.summary.annual_ebitda_idr),
        fvbPct: null,
      },
      {
        label: "Estimasi Pajak",
        values: quarters.map((q) => fmtMillionsCell(q.tax_idr)),
        total: fmtMillionsCell(scenario.summary.annual_tax_idr),
        fvbPct: null,
        higherBetter: false,
      },
      {
        label: "Laba Bersih",
        values: quarters.map((q) => fmtMillionsCell(q.net_income_idr)),
        total: fmtMillionsCell(scenario.summary.annual_net_income_idr),
        fvbPct: totalFvbNiPct,
        higherBetter: true,
        cls: "is-total",
      },
      {
        label: "Saldo Kas Akhir Kuartal",
        values: quarters.map((q) => fmtMillionsCell(q.ending_cash_idr)),
        total: fmtMillionsCell(scenario.summary.ending_cash_idr),
        fvbPct: null,
        cls: "is-total",
      },
    ];

    return `
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${quarters
                .map(
                  (q) =>
                    `<th scope="col" class="num ${q.is_locked_actual ? "col-locked" : "col-edit"}">${q.is_locked_actual ? `${LOCK_ICON_SVG} ` : ""}${esc(q.label ?? q.quarter)} ${state.planFiscalYear}</th>`,
                )
                .join("")}
              <th scope="col" class="num">Total FY ${state.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsSpec
              .map(
                (r) => `
              <tr class="${r.cls ?? ""}">
                <th scope="row" class="sticky-col">${esc(r.label)}</th>
                ${r.values.map((v, i) => `<td class="num ${quarters[i]?.is_locked_actual ? "col-locked" : ""}">${esc(v)}</td>`).join("")}
                <td class="num" style="font-weight:700;">${esc(r.total)}</td>
                <td class="num ${versusClass(r.fvbPct, true, r.higherBetter ?? true)}">${esc(fmtCompactPercent(r.fvbPct, true))}</td>
              </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `;
  }

  const months = scenario.months;
  const hasAnyBudget =
    !isBudgetMode && months.some((m) => parseNumeric(m.budget_revenue_idr) !== null);
  const totalBudgetRev = hasAnyBudget
    ? months.reduce((acc, m) => acc + (parseNumeric(m.budget_revenue_idr) ?? 0), 0)
    : null;
  const totalRev = parseNumeric(scenario.summary.annual_revenue_idr);
  const fvbRevPct =
    totalRev !== null && totalBudgetRev !== null && Math.abs(totalBudgetRev) > 0.01
      ? ((totalRev - totalBudgetRev) / Math.abs(totalBudgetRev)) * 100
      : null;

  const totalBudgetNi = hasAnyBudget
    ? months.reduce((acc, m) => acc + (parseNumeric(m.budget_net_income_idr) ?? 0), 0)
    : null;
  const totalNi = parseNumeric(scenario.summary.annual_net_income_idr);
  const fvbNiPct =
    totalNi !== null && totalBudgetNi !== null && Math.abs(totalBudgetNi) > 0.01
      ? ((totalNi - totalBudgetNi) / Math.abs(totalBudgetNi)) * 100
      : null;

  const renderEditRow = (
    label: string,
    field: keyof PlanningMonthOverride,
    getVal: (m: PlanningMonthRow) => string,
    totalVal: string,
    groupKey: string,
    hidden: boolean,
  ): string => {
    const cells = months
      .map((m) => {
        const locked = !isBudgetMode && m.is_locked_actual;
        const ovVal = state.planDraftOverrides[m.period_id]?.[field];
        const effectiveRaw = ovVal !== undefined && ovVal !== null ? ovVal : getVal(m);
        if (locked || !editable) {
          return `<td class="num ${locked ? "col-locked" : ""}">${esc(fmtMillionsCell(effectiveRaw))}</td>`;
        }
        const isMod = ovVal !== undefined && ovVal !== null;
        return `
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${isMod ? "is-modified" : ""}"
              value="${esc(toMillionsInput(effectiveRaw))}"
              step="1"
              data-plan-period="${esc(m.period_id)}"
              data-plan-field="${esc(field)}"
              aria-label="${esc(`${label} ${m.period_id} (Rp juta)`)}"
            >
          </td>
        `;
      })
      .join("");
    return `
      <tr class="${hidden ? "is-child-hidden" : ""}" data-plan-child="${esc(groupKey)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${esc(label)}</th>
        ${cells}
        <td class="num" style="font-weight:700;">${esc(fmtMillionsCell(totalVal))}</td>
        ${!isBudgetMode ? `<td class="num val-na">n.a.</td>` : ""}
      </tr>
    `;
  };

  const renderSummaryRow = (
    label: string,
    getVal: (m: PlanningMonthRow) => string,
    totalVal: string,
    fvbPct: number | null,
    cls: string,
    groupToggle?: string,
  ): string => {
    const firstCell = groupToggle
      ? `<button type="button" class="plan-row-toggle" data-plan-group="${esc(groupToggle)}" aria-expanded="${!state.planCollapsedGroups[groupToggle]}">${CHEV_ICON_SVG}<span>${esc(label)}</span></button>`
      : esc(label);
    const cells = months
      .map((m) => {
        const locked = !isBudgetMode && m.is_locked_actual;
        return `<td class="num ${locked ? "col-locked" : ""}">${esc(fmtMillionsCell(getVal(m)))}</td>`;
      })
      .join("");
    const fvbCell = !isBudgetMode
      ? `<td class="num ${versusClass(fvbPct, true, true)}">${esc(fmtCompactPercent(fvbPct, true))}</td>`
      : "";
    return `
      <tr class="${cls}">
        <th scope="row" class="sticky-col">${firstCell}</th>
        ${cells}
        <td class="num">${esc(fmtMillionsCell(totalVal))}</td>
        ${fvbCell}
      </tr>
    `;
  };

  return `
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${months
              .map((m) => {
                const locked = !isBudgetMode && m.is_locked_actual;
                const moLbl = MONTHS_SHORT[(m.month_no - 1) % 12] ?? m.period_id.slice(5);
                const yrShort = String(state.planFiscalYear).slice(2);
                return `<th scope="col" class="num ${locked ? "col-locked" : "col-edit"}">${locked ? `${LOCK_ICON_SVG} ` : ""}${esc(moLbl)} '${yrShort}</th>`;
              })
              .join("")}
            <th scope="col" class="num">Total FY '${String(state.planFiscalYear).slice(2)}</th>
            ${!isBudgetMode ? `<th scope="col" class="num">FvB (%)</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${renderSummaryRow("Pendapatan Usaha", (m) => m.revenue_idr, scenario.summary.annual_revenue_idr, fvbRevPct, "is-group-row", "rev")}
          ${renderEditRow("Pendapatan Utama Unit", "revenue_idr", (m) => m.revenue_idr, scenario.summary.annual_revenue_idr, "rev", revCollapsed)}
          ${renderSummaryRow(
            "HPP dan Beban Operasional",
            (m) => ((parseNumeric(m.cogs_idr) ?? 0) + (parseNumeric(m.opex_idr) ?? 0)).toFixed(2),
            ((parseNumeric(scenario.summary.annual_cogs_idr) ?? 0) + (parseNumeric(scenario.summary.annual_opex_idr) ?? 0)).toFixed(2),
            null,
            "is-group-row",
            "cost",
          )}
          ${renderEditRow("Harga Pokok Penjualan (HPP)", "cogs_idr", (m) => m.cogs_idr, scenario.summary.annual_cogs_idr, "cost", costCollapsed)}
          ${renderEditRow("Beban Operasional (OpEx)", "opex_idr", (m) => m.opex_idr, scenario.summary.annual_opex_idr, "cost", costCollapsed)}
          ${renderSummaryRow("Laba Kotor", (m) => m.gross_profit_idr, scenario.summary.annual_gross_profit_idr, null, "")}
          ${renderSummaryRow("EBITDA", (m) => m.ebitda_idr, scenario.summary.annual_ebitda_idr, null, "")}
          ${renderSummaryRow("Estimasi Pajak", (m) => m.tax_idr, scenario.summary.annual_tax_idr, null, "")}
          ${renderSummaryRow("Laba Bersih", (m) => m.net_income_idr, scenario.summary.annual_net_income_idr, fvbNiPct, "is-total")}
          ${renderSummaryRow("Saldo Kas Akhir", (m) => m.ending_cash_idr, scenario.summary.ending_cash_idr, null, "is-total")}
        </tbody>
      </table>
    </div>
  `;
}

function renderMethodParamsHtml(
  state: AppState,
  activeMethod: PlanningMethod,
  disabled: boolean,
): string {
  const mcfg = state.planDraftMethodConfig;
  if (!mcfg) return "";

  if (activeMethod === "zero_based") {
    const pkgs = mcfg.zbb_packages ?? [];
    const totalVal = pkgs.reduce((acc, p) => acc + (parseNumeric(p.monthly_idr) ?? 0), 0);
    return `
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${esc(fmtMoney(totalVal.toFixed(2)))}/bln</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Isi alokasi bulanan (Rp juta) dan alasan pengajuan untuk setiap pos agar total beban operasional terhitung otomatis.</p>
        <div class="plan-zbb-list">
          ${pkgs
            .map(
              (pkg) => `
            <div class="plan-zbb-card" data-zbb-pkg="${esc(pkg.key)}">
              <div class="plan-driver-head">
                <label class="plan-driver-lbl" for="zbb-amt-${esc(pkg.key)}">${esc(pkg.label)}</label>
                <span class="badge">${esc(pkg.coa_code)}</span>
              </div>
              <div class="plan-zbb-row">
                <input
                  id="zbb-amt-${esc(pkg.key)}"
                  type="number"
                  min="0"
                  step="1"
                  class="plan-driver-num"
                  style="width:104px;"
                  value="${esc(toMillionsInput(pkg.monthly_idr))}"
                  data-zbb-amt="${esc(pkg.key)}"
                  aria-label="Nominal bulanan ${esc(pkg.label)} dalam Rp juta"
                  ${disabled ? "disabled" : ""}
                >
                <span class="plan-driver-unit">Rp jt/bln</span>
              </div>
              <input
                type="text"
                class="plan-zbb-just"
                maxlength="180"
                value="${esc(pkg.justification)}"
                placeholder="Alasan pengajuan pos ini"
                data-zbb-just="${esc(pkg.key)}"
                aria-label="Alasan ${esc(pkg.label)}"
                ${disabled ? "disabled" : ""}
              >
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `;
  }

  if (activeMethod === "flexible") {
    return `
      <div class="plan-method-box" id="box-method-flexible">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">Struktur Biaya Tetap dan Variabel</strong>
          <span class="badge is-accent">Flexible</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Biaya tetap konstan setiap bulan, sedangkan biaya variabel otomatis menyesuaikan persentase pendapatan berjalan.</p>
        <div class="field" style="margin-bottom:8px;">
          <label for="inp-flex-fixed">Biaya Operasional Tetap per Bulan (Rp juta)</label>
          <input
            id="inp-flex-fixed"
            type="number"
            min="0"
            step="1"
            value="${esc(toMillionsInput(mcfg.flexible.fixed_opex_monthly_idr))}"
            data-flex-field="fixed_opex_monthly_idr"
            ${disabled ? "disabled" : ""}
          >
        </div>
        <div class="field">
          <label for="inp-flex-var">Beban Operasional Variabel (% Pendapatan)</label>
          <input
            id="inp-flex-var"
            type="number"
            min="0"
            max="75"
            step="0.5"
            value="${esc(mcfg.flexible.variable_opex_pct)}"
            data-flex-field="variable_opex_pct"
            ${disabled ? "disabled" : ""}
          >
        </div>
      </div>
    `;
  }

  if (activeMethod === "incremental") {
    return `
      <div class="plan-method-box" id="box-method-incremental">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">Penyesuaian Berbasis Realisasi Aktual</strong>
          <span class="badge is-accent">Incremental</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Mengambil realisasi aktual tahun referensi bulan per bulan lalu menerapkan persentase berikut.</p>
        <div class="field" style="margin-bottom:8px;">
          <label for="inp-inc-rev">Kenaikan Pendapatan dari Aktual (%)</label>
          <input
            id="inp-inc-rev"
            type="number"
            min="-50"
            max="100"
            step="0.5"
            value="${esc(mcfg.incremental.revenue_uplift_pct)}"
            data-inc-field="revenue_uplift_pct"
            ${disabled ? "disabled" : ""}
          >
        </div>
        <div class="field">
          <label for="inp-inc-opex">Penyesuaian Inflasi Beban (%)</label>
          <input
            id="inp-inc-opex"
            type="number"
            min="-50"
            max="100"
            step="0.5"
            value="${esc(mcfg.incremental.opex_inflation_pct)}"
            data-inc-field="opex_inflation_pct"
            ${disabled ? "disabled" : ""}
          >
        </div>
      </div>
    `;
  }

  return "";
}

function renderDockDriversHtml(
  state: AppState,
  scenario: PlanningScenarioDetail,
  canEdit: boolean,
  isGroup: boolean,
): string {
  const drivers = resolveFourScoredDrivers(scenario, state.planDraftDrivers, state.planData?.scored_drivers);
  const disabled = !canEdit || isGroup || state.planSaving;
  const methodParamsHtml = renderMethodParamsHtml(state, state.planDraftMethod, disabled);

  return `
    ${methodParamsHtml}
    <p class="subline" style="margin-bottom:10px;">Empat indikator pemicu utama berbasis skor dampak (total skor 100) untuk menghitung ulang proyeksi secara proporsional.</p>
    <div class="plan-driver-list">
      ${drivers
        .map(
          (drv) => `
        <div class="plan-driver-card" data-scored-driver="${esc(drv.key)}">
          <div class="plan-driver-head">
            <label class="plan-driver-lbl" for="drv-inp-${esc(drv.key)}">${esc(drv.label)}</label>
            <span class="badge is-accent">Skor ${drv.impact_score}</span>
          </div>
          <div class="plan-driver-controls">
            <input
              type="range"
              class="plan-driver-range"
              min="${drv.min ?? -30}"
              max="${drv.max ?? 50}"
              step="${drv.step ?? 0.5}"
              value="${esc(drv.value)}"
              data-plan-drv="${esc(drv.key)}"
              aria-label="${esc(drv.label)}"
              ${disabled ? "disabled" : ""}
            >
            <div class="plan-driver-num-wrap">
              <input
                id="drv-inp-${esc(drv.key)}"
                type="number"
                class="plan-driver-num"
                min="${drv.min ?? -30}"
                max="${drv.max ?? 50}"
                step="${drv.step ?? 0.5}"
                value="${esc(drv.value)}"
                data-plan-drv="${esc(drv.key)}"
                ${disabled ? "disabled" : ""}
              >
              <span class="plan-driver-unit">${esc(drv.unit)}</span>
            </div>
          </div>
          <p class="plan-driver-why">${esc(drv.rationale)}</p>
        </div>
      `,
        )
        .join("")}
    </div>
    ${
      !isGroup && canEdit
        ? `<div style="margin-top:12px; display:flex; gap:8px;">
            <button type="button" class="btn btn-primary" id="btn-save-plan-drivers" style="width:100%;" ${state.planSaving ? "disabled" : ""}>
              ${state.planSaving ? "Menyimpan..." : "Simpan dan Hitung Ulang"}
            </button>
          </div>`
        : ""
    }
  `;
}

function renderDockSourcesHtml(state: AppState, canEdit: boolean, canApprove: boolean, isGroup: boolean): string {
  if (state.planSourceLoading && !state.planSourceData) {
    return renderCardBlockSkeleton(4, "Memuat status sumber data aktual...");
  }
  const src = state.planSourceData;
  const activeType: SourceModeType = src?.active_source.source_type ?? "dummy_seeded";
  const modes: SourceModeType[] = [
    "dummy_seeded",
    "spreadsheet_upload",
    "google_sheets_live",
    "local_folder_sync",
    "accurate_online",
    "mekari_jurnal",
  ];
  const preview = state.planUploadPreview;
  const erp = state.planErpResult;
  const liveRes = state.planLiveSyncResult;
  const activeMeta = (src?.active_source.metadata ?? {}) as Record<string, unknown>;
  const liveCreds = src?.active_source.live_credentials;

  const modeCardsHtml = modes
    .map((m) => {
      const info = SOURCE_LABELS[m];
      const conn = src?.available_connectors.find((c) => c.source_type === m);
      const isAct = activeType === m;
      const statusText =
        conn?.connection_status === "active"
          ? "Aktif"
          : conn?.connection_status === "configured"
            ? "Siap"
            : conn?.connection_status === "pending_oauth"
              ? "Perlu Token"
              : isAct
                ? "Aktif"
                : "Tersedia";
      return `
        <div class="plan-source-card ${isAct ? "is-active" : ""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${esc(info.title)}</strong>
            <span class="badge ${conn?.connection_status === "active" || isAct ? "is-ok" : "is-warn"}">${esc(statusText)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${esc(info.desc)}</p>
          <button
            type="button"
            class="btn ${isAct ? "btn-primary" : ""}"
            style="width:100%;"
            data-src-mode="${m}"
            ${!canEdit || isGroup || isAct ? "disabled" : ""}
          >
            ${isAct ? "Sumber Aktif" : "Aktifkan Mode Ini"}
          </button>
        </div>
      `;
    })
    .join("");

  const uploadBlock = !isGroup && canEdit
    ? `
      <div class="plan-source-subbox">
        <h3>Unggah Berkas Aktual (CSV / XLSX)</h3>
        <p class="subline" style="margin-bottom:8px;">Pratinjau pemetaan COA lokal ke kode standar GRP-* sebelum disimpan ke basis data.</p>
        <form id="form-plan-upload" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-upload-format">Format Sumber</label>
            <select id="inp-upload-format">
              <option value="auto">Deteksi Otomatis</option>
              <option value="accurate">Ekspor Accurate</option>
              <option value="jurnal">Ekspor Mekari Jurnal</option>
              <option value="spreadsheet">Spreadsheet Umum</option>
            </select>
          </div>
          <div class="field">
            <label for="inp-upload-file">Pilih Berkas (.csv atau .xlsx)</label>
            <input id="inp-upload-file" type="file" accept=".csv,.xlsx,.xls,text/csv" style="min-height:44px; padding:8px;">
          </div>
          <button type="submit" class="btn btn-primary" id="btn-upload-preview">Pratinjau Pemetaan COA</button>
        </form>
        ${
          preview
            ? `<div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border-subtle);">
                <p class="subline"><strong>${esc(preview.filename)}</strong>: ${preview.valid_row_count} baris valid, ${preview.unmapped_row_count} belum terpetakan, ${preview.error_row_count} galat.</p>
                ${
                  preview.valid_preview.length > 0
                    ? `<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${preview.valid_preview
                              .slice(0, 6)
                              .map(
                                (r) =>
                                  `<tr><td>${esc(String(r.local_account_name ?? r.local_account_code ?? ""))}</td><td>${esc(String(r.group_account_code ?? ""))}</td><td class="num">${esc(fmtMoney(String(r.amount_idr ?? "0")))}</td></tr>`,
                              )
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                    : ""
                }
                ${
                  canApprove && preview.ready_to_commit
                    ? `<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${esc(preview.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`
                    : ""
                }
              </div>`
            : ""
        }
      </div>
    `
    : "";

  const oauthMap = src?.oauth_connections ?? {};
  const erpBlock = !isGroup && canEdit
    ? `
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${(["accurate_online", "mekari_jurnal"] as const)
          .map((prov) => {
            const st = oauthMap[prov];
            const label = prov === "accurate_online" ? "Accurate Online" : "Mekari Jurnal";
            const badge = st?.connected
              ? `<span class="badge is-ok">${st.mode === "sandbox" ? "Sandbox Aktif" : "OAuth Aktif"}</span>`
              : `<span class="badge">Belum Tersambung</span>`;
            return `
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${label}</strong>
                  ${badge}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${
                    st?.connected
                      ? `<button type="button" class="btn btn-primary" data-erp-check="${prov}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${prov}">Putuskan</button>`
                      : `<button type="button" class="btn btn-soft" data-erp-sandbox="${prov}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${prov}">Uji Koneksi</button>`
                  }
                </div>
              </div>`;
          })
          .join("")}
        ${
          erp
            ? `<p class="subline" style="margin-top:8px;"><strong>${esc(erp.provider ?? erp.source_type)} (${esc(erp.connection_status)}):</strong> ${esc(erp.message)}</p>`
            : ""
        }
      </div>
    `
    : "";

  const mappingsSummary =
    src && src.coa_mappings.length > 0
      ? `<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${src.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${src.coa_mappings
                  .slice(0, 8)
                  .map(
                    (m) =>
                      `<tr><td>${esc(m.local_account_code)} ${esc(m.local_account_name)}</td><td><strong>${esc(m.group_account_code)}</strong></td></tr>`,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>`
      : "";

  const liveBusy = state.planLiveSyncBusy;
  const metaDataKind = String(activeMeta.data_kind ?? "daily_cash") === "trial_balance" ? "trial_balance" : "daily_cash";
  const gsheetsBlock =
    !isGroup && canEdit && activeType === "google_sheets_live"
      ? `
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${liveCreds?.has_credentials ? "is-ok" : "is-warn"}">
            ${liveCreds?.has_credentials ? "Kredensial Tersimpan" : "Belum Ada Kredensial"}
          </span>
        </div>
        ${
          liveCreds?.client_email
            ? `<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${esc(liveCreds.client_email)}</strong></p>`
            : `<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>`
        }
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(String(activeMeta.spreadsheet_url ?? activeMeta.spreadsheet_id ?? ""))}" ${liveBusy ? "disabled" : ""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${esc(String(activeMeta.sheet_range ?? "KasHarian!A1:F500"))}" ${liveBusy ? "disabled" : ""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${liveBusy ? "disabled" : ""}>
              <option value="daily_cash" ${metaDataKind === "daily_cash" ? "selected" : ""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${metaDataKind === "trial_balance" ? "selected" : ""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${liveBusy ? "disabled" : ""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${liveBusy ? "disabled" : ""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${liveBusy ? "disabled" : ""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${liveBusy ? "disabled" : ""}>${liveBusy ? "Menarik..." : "Tarik Sekarang"}</button>
          </div>
        </form>
        ${
          liveRes && liveRes.source_type === "google_sheets_live"
            ? `<p class="subline" style="margin-top:8px;"><strong>Status (${esc(liveRes.status)}):</strong> ${esc(liveRes.message)}</p>`
            : ""
        }
      </div>
    `
      : "";

  const localFolderBlock =
    !isGroup && canEdit && activeType === "local_folder_sync"
      ? `
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${esc(String(activeMeta.folder_path ?? state.entityId))}" ${liveBusy ? "disabled" : ""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${liveBusy ? "disabled" : ""}>
              <option value="daily_cash" ${metaDataKind === "daily_cash" ? "selected" : ""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${metaDataKind === "trial_balance" ? "selected" : ""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${liveBusy ? "disabled" : ""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${liveBusy ? "disabled" : ""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${liveBusy ? "disabled" : ""}>${liveBusy ? "Menarik..." : "Tarik Sekarang"}</button>
          </div>
        </form>
        ${
          liveRes && liveRes.source_type === "local_folder_sync"
            ? `<p class="subline" style="margin-top:8px;"><strong>Status (${esc(liveRes.status)}):</strong> ${esc(liveRes.message)}</p>`
            : ""
        }
      </div>
    `
      : "";

  return `
    ${isGroup ? `<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>` : ""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${modeCardsHtml}
      ${gsheetsBlock}
      ${localFolderBlock}
      ${uploadBlock}
      ${erpBlock}
      ${mappingsSummary}
    </div>
  `;
}

function renderPlanModeTabsHtml(state: AppState): string {
  const isWhatIf = state.planSubView === "whatif";
  const isBudgetSelected = !isWhatIf && state.planMode === "budget";
  const isForecastSelected = !isWhatIf && state.planMode === "forecast";
  return `
    <div class="seg-scroll-rail plan-mode-tabs-rail">
      <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
        <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-subview="budget" aria-selected="${isBudgetSelected}">Anggaran (Budget)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-subview="forecast" aria-selected="${isForecastSelected}">Prakiraan (Forecast)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-whatif" data-plan-subview="whatif" aria-selected="${isWhatIf}">Simulasi What-If</button>
      </div>
    </div>
  `;
}

function bindPlanModeTabs(slot: HTMLElement, handlers: PlanningHandlers): void {
  slot.querySelectorAll<HTMLButtonElement>("[data-plan-subview]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.planSubview as PlanSubView | undefined;
      if (next) handlers.onSelectSubView(next);
    });
  });
}

export function renderPlanningView(
  slot: HTMLElement,
  state: AppState,
  handlers: PlanningHandlers,
): void {
  if (state.planSubView === "whatif") {
    const scopeName =
      state.session?.scopes.find(
        (s) => s.company_id === state.companyId && s.entity_id === state.entityId,
      )?.entity_name ?? state.entityId;
    slot.innerHTML = `
      <div class="tonal-card">
        <div class="plan-top-toolbar">
          ${renderPlanModeTabsHtml(state)}
          <div class="plan-top-actions">
            <span class="badge is-sim">Cakupan: ${esc(scopeName)} | ${esc(state.period)}</span>
            ${
              handlers.onReloadWorkspace
                ? `<button type="button" class="btn" id="btn-plan-whatif-reload">Muat Ulang Data</button>`
                : ""
            }
          </div>
        </div>
      </div>
      <div id="plan-whatif-slot"></div>
    `;
    bindPlanModeTabs(slot, handlers);
    slot.querySelector("#btn-plan-whatif-reload")?.addEventListener("click", () => {
      void handlers.onReloadWorkspace?.();
    });
    const whatifSlot = slot.querySelector<HTMLElement>("#plan-whatif-slot");
    if (whatifSlot) {
      renderSimulationSection(whatifSlot, state, handlers);
    }
    return;
  }

  if (state.planLoading && !state.planData) {
    slot.innerHTML = renderPlanningSkeleton();
    return;
  }

  if (state.planError && !state.planData) {
    slot.innerHTML = `
      <div class="state-box" role="alert">
        <p>${esc(state.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `;
    slot.querySelector("#btn-plan-retry")?.addEventListener("click", () => void handlers.onReload());
    return;
  }

  const data = state.planData;
  if (!data || data.scenarios.length === 0) {
    slot.innerHTML = `
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `;
    slot.querySelector("#btn-plan-reload")?.addEventListener("click", () => void handlers.onReload());
    return;
  }

  const canEdit = hasPerm(state, "edit");
  const canApprove = hasPerm(state, "approve");
  const isGroup = data.is_group;
  const isBudgetMode = state.planMode === "budget";

  const scenario =
    data.scenarios.find((s) => s.scenario_key === state.planScenarioKey) ?? data.scenarios[0];
  const baseScenario = data.scenarios.find((s) => s.scenario_key === "base") ?? scenario;

  const years = data.available_fiscal_years && data.available_fiscal_years.length > 0
    ? data.available_fiscal_years
    : FISCAL_YEARS;
  const cutoffOptions = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    return `${state.planFiscalYear}-${mm}`;
  });

  const latestBudget = data.versions.find((v) => v.basis_type === "budget");
  const latestForecast = data.versions.find((v) => v.basis_type === "forecast");

  const versionChipText = isBudgetMode
    ? latestBudget
      ? `Anggaran Resmi V${latestBudget.version_no} (${formatScenarioName(latestBudget.scenario_key)})`
      : `Belum Ada Anggaran Resmi ${state.planFiscalYear}`
    : latestForecast
      ? `Prakiraan Resmi V${latestForecast.version_no} (${formatScenarioName(latestForecast.scenario_key)})`
      : "Belum Ada Prakiraan Resmi";

  const dockContent =
    state.planDockTab === "drivers"
      ? renderDockDriversHtml(state, scenario, canEdit, isGroup)
      : renderDockSourcesHtml(state, canEdit, canApprove, isGroup);

  const methodCatalog = resolveMethodCatalog(state);
  const activeMethodItem =
    methodCatalog.find((m) => m.key === state.planDraftMethod) ?? methodCatalog[0];
  const needsMethodParamBtn =
    state.planDraftMethod === "zero_based" ||
    state.planDraftMethod === "flexible" ||
    state.planDraftMethod === "incremental";
  const methodParamBtnLabel =
    state.planDraftMethod === "zero_based"
      ? "Atur 4 Pos ZBB"
      : state.planDraftMethod === "flexible"
        ? "Atur Tetap & Variabel"
        : "Atur Persentase";

  const commitTitle = isBudgetMode
    ? `Tetapkan Anggaran Resmi ${state.planFiscalYear}`
    : "Tetapkan Prakiraan Resmi";

  const commitDesc = isBudgetMode
    ? `Menetapkan skenario ${formatScenarioName(scenario.scenario_key, scenario.scenario_name)} dengan metode ${activeMethodItem.label} sebagai Anggaran Resmi tahun ${state.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`
    : `Menetapkan skenario ${formatScenarioName(scenario.scenario_key, scenario.scenario_name)} dengan metode ${activeMethodItem.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;

  slot.innerHTML = `
    ${state.planError ? `<div class="feedback-banner is-warn" role="alert"><span>${esc(state.planError)}</span></div>` : ""}
    ${isGroup ? `<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>` : ""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        ${renderPlanModeTabsHtml(state)}

        <div class="plan-mode-controls">
          ${
            isBudgetMode
              ? `<div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-year" style="margin:0;">Tahun Fiskal</label>
                  <select id="sel-plan-year">
                    ${years.map((yr) => `<option value="${yr}" ${yr === state.planFiscalYear ? "selected" : ""}>FY ${yr}</option>`).join("")}
                  </select>
                </div>`
              : `<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${state.planCadence === "monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${state.planCadence === "quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${cutoffOptions.map((pid) => `<option value="${pid}" ${pid === state.planCutoffPeriod ? "selected" : ""}>${pid}</option>`).join("")}
                  </select>
                </div>`
          }
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${(["base", "upside", "downside"] as PlanningScenarioKey[])
              .map(
                (sk) =>
                  `<button type="button" class="seg-btn" data-plan-scen="${sk}" aria-pressed="${state.planScenarioKey === sk}">${esc(SCENARIO_TITLES[sk])}</button>`,
              )
              .join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${state.planDockOpen}">
            ${state.planDockOpen ? "Tutup Panel" : "4 Pendorong & Sumber Data"}
          </button>
          ${
            !isGroup && canApprove
              ? `<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${state.planSaving ? "disabled" : ""}>${esc(commitTitle)}</button>`
              : ""
          }
        </div>
      </div>
    </div>

    ${renderPlanningKpi6040(state, scenario, baseScenario)}

    <div class="plan-workspace-grid ${state.planDockOpen ? "" : "is-dock-collapsed"}">
      <div class="plan-main-col">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>${isBudgetMode ? `Matriks Anggaran 12 Bulan (FY ${state.planFiscalYear})` : state.planCadence === "quarterly" ? `Matriks Prakiraan Triwulanan (FY ${state.planFiscalYear})` : `Matriks Prakiraan Bergulir 12 Bulan (FY ${state.planFiscalYear})`}</h2>
              <p class="subline">
                ${
                  isBudgetMode
                    ? "Seluruh 12 bulan dapat disunting dalam satuan Rp juta sebagai target anggaran resmi."
                    : state.planCadence === "quarterly"
                      ? "Agregasi 4 kuartal dibandingkan terhadap Anggaran Resmi (FvB)."
                      : "Kolom abu-abu terkunci dari realisasi aktual. Kolom biru dapat disunting langsung dalam Rp juta."
                }
              </p>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              <span class="badge is-accent" id="badge-plan-method-active">${esc(activeMethodItem.label)} (Skor ${activeMethodItem.score})</span>
              <span class="badge">${esc(versionChipText)}</span>
              ${state.planDirty ? `<span class="badge is-warn">Belum tersimpan</span>` : ""}
            </div>
          </div>

          ${
            !isGroup && canEdit && !(state.planMode === "forecast" && state.planCadence === "quarterly")
              ? `<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${isBudgetMode ? "Metode Anggaran" : "Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${methodCatalog
                        .map(
                          (m) =>
                            `<option value="${esc(m.key)}" ${m.key === activeMethodItem.key ? "selected" : ""}>${esc(m.label)} (Skor ${m.score}${m.recommended ? " - Rekomendasi" : ""})</option>`,
                        )
                        .join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${state.planSaving ? "disabled" : ""}>Terapkan Metode</button>
                    ${
                      needsMethodParamBtn
                        ? `<button type="button" class="btn btn-soft" id="btn-open-method-params">${esc(methodParamBtnLabel)}</button>`
                        : ""
                    }
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${state.planSaving ? "disabled" : ""}>
                    ${state.planSaving ? "Menyimpan..." : "Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${esc(activeMethodItem.summary)}</p>
                </div>`
              : ""
          }

          ${renderMatrixTableHtml(state, scenario, canEdit, isGroup)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${esc(formatScenarioName(scenario.scenario_key, scenario.scenario_name))}</span>
          </div>
          ${renderPlanningChartSvg(scenario.months, isBudgetMode)}
        </article>
      </div>

      <div class="plan-dock-backdrop ${state.planDockOpen ? "is-open" : ""}" id="plan-dock-backdrop" aria-hidden="${!state.planDockOpen}"></div>
      <aside class="plan-side-dock" id="plan-side-dock" role="dialog" aria-modal="false" aria-label="Panel kontrol perencanaan" aria-hidden="${!state.planDockOpen}">
        <div class="plan-dock-head">
          <strong>Pengaturan Perencanaan</strong>
          <button type="button" class="btn" id="btn-close-plan-dock">Tutup</button>
        </div>
        <div class="seg-group" role="tablist" style="width:100%; margin-bottom:12px;">
          <button type="button" role="tab" class="seg-btn" style="flex:1;" data-dock-tab="drivers" aria-selected="${state.planDockTab === "drivers"}">Metode &amp; 4 Pendorong</button>
          <button type="button" role="tab" class="seg-btn" style="flex:1;" data-dock-tab="sources" aria-selected="${state.planDockTab === "sources"}">Sumber Data</button>
        </div>
        <div id="plan-dock-body">${dockContent}</div>
      </aside>
    </div>

    <div class="drawer-backdrop ${state.planCommitModalOpen ? "is-open" : ""}" id="plan-commit-backdrop" aria-hidden="${!state.planCommitModalOpen}"></div>
    <div
      class="plan-modal ${state.planCommitModalOpen ? "is-open" : ""}"
      id="plan-commit-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-commit-title"
      aria-hidden="${!state.planCommitModalOpen}"
    >
      <div class="card-head">
        <h2 id="plan-commit-title">${esc(commitTitle)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${esc(commitDesc)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${state.planFiscalYear}</span><strong>${esc(fmtMoney(scenario.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${esc(fmtMoney(scenario.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${esc(fmtCompactPercent(scenario.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${esc(fmtMoney(scenario.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${state.planSaving ? "disabled" : ""}>
            ${state.planSaving ? "Menetapkan..." : esc(commitTitle)}
          </button>
        </div>
      </form>
    </div>
  `;

  // Bind events
  bindPlanModeTabs(slot, handlers);

  slot.querySelector<HTMLSelectElement>("#sel-plan-year")?.addEventListener("change", (e) => {
    const yr = Number((e.target as HTMLSelectElement).value);
    if (yr) void handlers.onSelectFiscalYear(yr);
  });

  slot.querySelector<HTMLSelectElement>("#sel-plan-cutoff")?.addEventListener("change", (e) => {
    const c = (e.target as HTMLSelectElement).value;
    if (c) void handlers.onSelectCutoff(c);
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-plan-cadence]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cad = btn.dataset.planCadence as PlanCadence;
      if (cad && cad !== state.planCadence) void handlers.onSelectCadence(cad);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-plan-scen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sk = btn.dataset.planScen as PlanningScenarioKey;
      if (sk) handlers.onSelectScenario(sk);
    });
  });

  slot.querySelector("#btn-toggle-plan-dock")?.addEventListener("click", () => {
    handlers.onToggleDock(!state.planDockOpen);
  });

  slot.querySelector("#btn-close-plan-dock")?.addEventListener("click", () => {
    handlers.onToggleDock(false);
  });

  slot.querySelector("#plan-dock-backdrop")?.addEventListener("click", () => {
    handlers.onToggleDock(false);
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-dock-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.dockTab as PlanningDockTab;
      if (t) handlers.onSelectDockTab(t);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-plan-group]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = btn.dataset.planGroup;
      if (g) handlers.onToggleGroup(g);
    });
  });

  slot.querySelectorAll<HTMLInputElement>("[data-plan-drv]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const key = inp.dataset.planDrv;
      if (!key) return;
      slot.querySelectorAll<HTMLInputElement>(`[data-plan-drv="${key}"]`).forEach((peer) => {
        if (peer !== inp) peer.value = inp.value;
      });
      handlers.onChangeDriver(key, inp.value);
    });
  });

  slot.querySelectorAll<HTMLInputElement>("[data-plan-period]").forEach((inp) => {
    inp.addEventListener("change", () => {
      const pid = inp.dataset.planPeriod;
      const field = inp.dataset.planField as keyof PlanningMonthOverride;
      if (pid && field) handlers.onChangeCellOverride(pid, field, inp.value);
    });
  });

  slot.querySelector<HTMLSelectElement>("#sel-plan-method")?.addEventListener("change", (e) => {
    const m = (e.target as HTMLSelectElement).value as PlanningMethod;
    if (m) handlers.onSelectMethod(m);
  });

  slot.querySelector("#btn-apply-plan-method")?.addEventListener("click", () => {
    const strat = (slot.querySelector<HTMLSelectElement>("#sel-plan-method")?.value ??
      state.planDraftMethod) as AutoFillStrategy;
    const inc = state.planDraftMethodConfig?.incremental;
    void handlers.onAutoFill(strat, inc?.revenue_uplift_pct ?? "5.00", inc?.opex_inflation_pct ?? "2.00");
  });

  slot.querySelector("#btn-open-method-params")?.addEventListener("click", () => {
    handlers.onSelectDockTab("drivers");
    handlers.onToggleDock(true);
  });

  slot.querySelectorAll<HTMLInputElement>("[data-zbb-amt]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const k = inp.dataset.zbbAmt;
      if (!k) return;
      handlers.onChangeZbbPackage(k, "monthly_idr", inp.value);
      const liveEl = slot.querySelector("#zbb-total-live");
      if (liveEl && state.planDraftMethodConfig?.zbb_total_monthly_idr) {
        liveEl.textContent = `${fmtMoney(state.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`;
      }
    });
  });

  slot.querySelectorAll<HTMLInputElement>("[data-zbb-just]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const k = inp.dataset.zbbJust;
      if (k) handlers.onChangeZbbPackage(k, "justification", inp.value);
    });
  });

  slot.querySelectorAll<HTMLInputElement>("[data-flex-field]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const f = inp.dataset.flexField as "fixed_opex_monthly_idr" | "variable_opex_pct" | undefined;
      if (f) handlers.onChangeFlexibleConfig(f, inp.value);
    });
  });

  slot.querySelectorAll<HTMLInputElement>("[data-inc-field]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const f = inp.dataset.incField as "revenue_uplift_pct" | "opex_inflation_pct" | undefined;
      if (f) handlers.onChangeIncrementalConfig(f, inp.value);
    });
  });

  slot.querySelector("#btn-plan-save")?.addEventListener("click", () => void handlers.onSaveScenario());
  slot.querySelector("#btn-save-plan-drivers")?.addEventListener("click", () => void handlers.onSaveScenario());

  slot.querySelector("#btn-open-plan-commit")?.addEventListener("click", () => handlers.onToggleCommitModal(true));
  slot.querySelector("#btn-close-plan-commit")?.addEventListener("click", () => handlers.onToggleCommitModal(false));
  slot.querySelector("#btn-cancel-plan-commit")?.addEventListener("click", () => handlers.onToggleCommitModal(false));
  slot.querySelector("#plan-commit-backdrop")?.addEventListener("click", () => handlers.onToggleCommitModal(false));

  slot.querySelector<HTMLFormElement>("#form-plan-commit")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const note = slot.querySelector<HTMLInputElement>("#inp-commit-note")?.value.trim() ?? "";
    const basis: PlanningBasisType = isBudgetMode ? "budget" : "forecast";
    void handlers.onCommitVersion(basis, note);
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-src-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.srcMode as SourceModeType;
      if (m) void handlers.onUpdateSourceMode(m);
    });
  });

  slot.querySelector<HTMLFormElement>("#form-live-gsheets")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const spreadsheetUrl = slot.querySelector<HTMLInputElement>("#inp-gsheets-url")?.value.trim() ?? "";
    const sheetRange = slot.querySelector<HTMLInputElement>("#inp-gsheets-range")?.value.trim() || "KasHarian!A1:F500";
    const dataKind = slot.querySelector<HTMLSelectElement>("#inp-gsheets-kind")?.value || "daily_cash";
    const saJson = slot.querySelector<HTMLTextAreaElement>("#inp-gsheets-sa")?.value.trim() || null;
    void handlers.onUpdateSourceMode("google_sheets_live", {
      metadata: {
        spreadsheet_url: spreadsheetUrl,
        sheet_range: sheetRange,
        data_kind: dataKind,
      },
      service_account_json: saJson,
    });
  });

  slot.querySelector<HTMLFormElement>("#form-live-local")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const folderPath = slot.querySelector<HTMLInputElement>("#inp-local-folder")?.value.trim() ?? "";
    const dataKind = slot.querySelector<HTMLSelectElement>("#inp-local-kind")?.value || "daily_cash";
    void handlers.onUpdateSourceMode("local_folder_sync", {
      metadata: {
        folder_path: folderPath,
        data_kind: dataKind,
      },
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-live-sync]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = btn.dataset.liveSync as "google_sheets_live" | "local_folder_sync" | undefined;
      const testOnly = btn.dataset.liveTest === "1";
      if (st && handlers.onTriggerLiveSync) void handlers.onTriggerLiveSync(st, testOnly);
    });
  });

  slot.querySelector<HTMLFormElement>("#form-plan-upload")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fileInp = slot.querySelector<HTMLInputElement>("#inp-upload-file");
    const fmt = (slot.querySelector<HTMLSelectElement>("#inp-upload-format")?.value ??
      "auto") as UploadSourceFormat;
    const file = fileInp?.files?.[0];
    if (!file) {
      // Fallback aman bila operator ingin menguji contoh teks tanpa file picker
      void handlers.onUploadPreview(
        `contoh_neraca_${state.entityId}_${state.planFiscalYear}.csv`,
        fmt,
        state.planCutoffPeriod,
        "period_id,account_code,account_name,amount_idr\n" + `${state.planCutoffPeriod},4100,Pendapatan Usaha,1480000000\n`,
        null,
      );
      return;
    }
    const isBinary = /\.xlsx?$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (isBinary) {
        const res = String(reader.result ?? "");
        const b64 = res.includes(",") ? res.split(",")[1] : res;
        void handlers.onUploadPreview(file.name, fmt, state.planCutoffPeriod, null, b64);
      } else {
        void handlers.onUploadPreview(file.name, fmt, state.planCutoffPeriod, String(reader.result ?? ""), null);
      }
    };
    if (isBinary) reader.readAsDataURL(file);
    else reader.readAsText(file);
  });

  slot.querySelector<HTMLButtonElement>("#btn-commit-upload")?.addEventListener("click", (e) => {
    const batchId = (e.currentTarget as HTMLButtonElement).dataset.batchId;
    if (batchId) void handlers.onCommitUpload(batchId);
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-erp-check]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const vendor = btn.dataset.erpCheck as "accurate_online" | "mekari_jurnal";
      if (vendor) void handlers.onSyncErp(vendor);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-erp-sandbox]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const vendor = btn.dataset.erpSandbox as "accurate_online" | "mekari_jurnal";
      if (vendor && handlers.onConnectErpSandbox) void handlers.onConnectErpSandbox(vendor);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-erp-disconnect]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const vendor = btn.dataset.erpDisconnect as "accurate_online" | "mekari_jurnal";
      if (vendor && handlers.onDisconnectErpOAuth) void handlers.onDisconnectErpOAuth(vendor);
    });
  });

  bindInteractiveCharts(slot);
}
