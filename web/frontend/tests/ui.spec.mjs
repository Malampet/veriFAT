import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.VERIFAT_TEST_BROWSER,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function buildMockFixtures() {
  const columns = [
    { key: "value", label: "Aktual", is_versus: false },
    { key: "prior", label: "Periode Lalu", is_versus: false },
    { key: "budget", label: "Anggaran", is_versus: false },
    { key: "forecast", label: "Prakiraan", is_versus: false },
    { key: "prior_year", label: "Tahun Lalu", is_versus: false },
    { key: "delta", label: "BvA", is_versus: true },
    { key: "bva_pct", label: "BvA (%)", is_versus: true },
    { key: "fva", label: "FvA", is_versus: true },
    { key: "fva_pct", label: "FvA (%)", is_versus: true },
    { key: "period_delta", label: "Delta Periode", is_versus: true },
    { key: "period_delta_pct", label: "Delta Periode (%)", is_versus: true },
    { key: "yoy", label: "YoY", is_versus: true },
    { key: "yoy_pct", label: "YoY (%)", is_versus: true },
    { key: "ytd_actual", label: "YTD Aktual", is_versus: false },
    { key: "ytd_budget", label: "YTD Anggaran", is_versus: false },
    { key: "ytd_bva", label: "YTD BvA", is_versus: true },
    { key: "ytd_yoy_pct", label: "YTD YoY (%)", is_versus: true },
  ];

  const report = {
    ready: true,
    status: "ready",
    checks: [
      { label: "Kas akhir neraca dan arus kas", left_idr: "685400000.00", right_idr: "685400000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
      { label: "Aset sama dengan liabilitas dan ekuitas", left_idr: "2400000000.00", right_idr: "2400000000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
      { label: "Laba bersih ke saldo laba", left_idr: "220272000.00", right_idr: "220272000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
      { label: "Arus kas operasi ke EBITDA", left_idr: "305000000.00", right_idr: "305000000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
      { label: "Kontribusi pajak internal", left_idr: "110500000.00", right_idr: "110500000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
      { label: "Kas awal dan kas akhir bulan lalu", left_idr: "610000000.00", right_idr: "610000000.00", diff_idr: "0.00", passed: true, entity_id: "unit_01", period_id: "2026-12" },
    ],
    sections: [
      {
        key: "Laba_Rugi",
        title: "Laba Rugi",
        columns,
        rows: [
          { key: "GRP-4100", label: "Pendapatan usaha", unit: "IDR", value: "1480000000.00", budget: "1400000000.00", delta: "80000000.00", bva_pct: "5.71", prior: "1420000000.00", period_delta: "60000000.00", period_delta_pct: "4.23", prior_year: null, yoy: null, yoy_pct: null, ytd_actual: "16200000000.00", ytd_budget: "15800000000.00", ytd_bva: "400000000.00", ytd_yoy_pct: "8.20" },
          { key: "GRP-5100", label: "HPP Eksternal", unit: "IDR", higher_is_better: false, value: "580000000.00", budget: "560000000.00", delta: "20000000.00", bva_pct: "3.57" },
          { key: "GRP-5900", label: "HPP Antarunit", unit: "IDR", higher_is_better: false, value: "41600000.00", budget: "42000000.00", delta: "-400000.00", bva_pct: "-0.95" },
          { key: "GRP-GP", label: "Laba kotor", unit: "IDR", value: "858400000.00", budget: "798000000.00", delta: "60400000.00", bva_pct: "7.57" },
          { key: "GRP-6100", label: "Beban operasional (OpEx)", unit: "IDR", higher_is_better: false, value: "576000000.00", budget: "533000000.00", delta: "43000000.00", bva_pct: "8.07" },
          { key: "GRP-EBIT", label: "Laba usaha (EBIT)", unit: "IDR", value: "282400000.00", budget: "265000000.00", delta: "17400000.00", bva_pct: "6.57" },
          { key: "GRP-INT", label: "Beban bunga pinjaman", unit: "IDR", value: "0.00", budget: "0.00", delta: "0.00", bva_pct: "0.00", prior_year: null, yoy: null, yoy_pct: null },
          { key: "GRP-7100", label: "Estimasi pajak", unit: "IDR", higher_is_better: false, value: "62128000.00", budget: "58300000.00", delta: "3828000.00", bva_pct: "6.57" },
          { key: "GRP-NI", label: "Laba bersih", unit: "IDR", value: "220272000.00", budget: "206700000.00", delta: "13572000.00", bva_pct: "6.57" },
          { key: "GRP-NM", label: "Margin laba bersih", unit: "%", value: "14.88", budget: "14.76", delta: "0.12", bva_pct: "0.12", bva_pct_unit: "poin persentase" },
        ],
      },
      {
        key: "Arus_Kas",
        title: "Arus Kas",
        columns,
        rows: [
          { key: "CF-IN", label: "Penerimaan kas dari pelanggan", unit: "IDR", value: "1450000000.00", budget: "1380000000.00", delta: "70000000.00", bva_pct: "5.07" },
          { key: "CF-HPP", label: "Pembayaran ke pemasok dan HPP", unit: "IDR", higher_is_better: false, value: "-590000000.00", budget: "-570000000.00", delta: "-20000000.00", bva_pct: "3.51" },
          { key: "CF-OPEX", label: "Pembayaran beban operasional", unit: "IDR", higher_is_better: false, value: "-495000000.00", budget: "-470000000.00", delta: "-25000000.00", bva_pct: "5.32" },
          { key: "CF-TAXWC", label: "Pembayaran pajak dan modal kerja", unit: "IDR", higher_is_better: false, value: "-60000000.00", budget: "-60000000.00", delta: "0.00", bva_pct: "0.00" },
          { key: "CF-CFO", label: "Arus kas bersih operasi (CFO)", unit: "IDR", value: "305000000.00", budget: "280000000.00", delta: "25000000.00", bva_pct: "8.93" },
          { key: "CF-CFI", label: "Aktivitas investasi (CapEx)", unit: "IDR", value: "-85000000.00", budget: "-90000000.00", delta: "5000000.00", bva_pct: "5.56" },
          { key: "CF-CFF", label: "Aktivitas pendanaan", unit: "IDR", value: "0.00", budget: "0.00", delta: "0.00", bva_pct: "0.00" },
          { key: "CF-FCF", label: "Arus kas bebas (FCF)", unit: "IDR", value: "220000000.00", budget: "190000000.00", delta: "30000000.00", bva_pct: "15.79" },
          { key: "CF-NET", label: "Kenaikan / (penurunan) bersih kas", unit: "IDR", value: "220000000.00", budget: "190000000.00", delta: "30000000.00", bva_pct: "15.79" },
          { key: "CF-BEGIN", label: "Saldo kas awal periode", unit: "IDR", value: "465400000.00", budget: "450000000.00", delta: "15400000.00", bva_pct: "3.42" },
          { key: "CF-END", label: "Saldo kas akhir periode", unit: "IDR", value: "685400000.00", budget: "640000000.00", delta: "45400000.00", bva_pct: "7.09" },
          { key: "CF-CONV", label: "Rasio konversi kas", unit: "%", value: "108.00", budget: "105.00", delta: "3.00", bva_pct: "3.00", bva_pct_unit: "poin persentase" },
          { key: "CF-RUN", label: "Ketahanan kas harian", unit: "hari", value: "23.0", budget: "20.0", delta: "3.0", bva_pct: "15.00" },
        ],
      },
      {
        key: "Proyeksi_Kas",
        title: "Proyeksi Kas",
        period_ids: ["2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"],
        columns: [
          { key: "value", label: "Bulan +1", is_versus: false },
          { key: "budget", label: "Anggaran", is_versus: false },
          { key: "delta", label: "BvA", is_versus: true },
          { key: "fof_series", label: "FoF", is_versus: true },
        ],
        rows: [
          { key: "CP-OPEN", label: "Saldo kas awal proyeksi", unit: "IDR", value: null, budget: "685400000.00", delta: "0.00", series: ["685400000.00", "720000000.00", "745000000.00", "760000000.00", "785000000.00", "1389011113.00"], fof_series: ["0.00"] },
          { key: "CP-IN", label: "Penerimaan kas proyeksi", unit: "IDR", value: null, budget: "1500000000.00", delta: "20000000.00", series: ["1520000000.00", "1550000000.00", "1580000000.00", "1610000000.00", "1640000000.00", "1690000000.00"], fof_series: ["20000000.00"] },
          { key: "CP-OUT", label: "Pengeluaran kas proyeksi", unit: "IDR", higher_is_better: false, value: null, budget: "-1485400000.00", delta: "0.00", series: ["-1485400000.00", "-1525000000.00", "-1565000000.00", "-1585000000.00", "-1615000000.00", "-1640000000.00"], fof_series: ["-5000000.00"] },
          { key: "CP-NET", label: "Arus kas bersih proyeksi", unit: "IDR", value: null, budget: "14600000.00", delta: "20000000.00", series: ["34600000.00", "25000000.00", "15000000.00", "25000000.00", "25000000.00", "50000000.00"], fof_series: ["15000000.00"] },
          { key: "CP-END", label: "Proyeksi kas akhir", unit: "IDR", value: null, budget: "690000000.00", delta: "30000000.00", series: ["720000000.00", "745000000.00", "760000000.00", "785000000.00", "1389011113.00", "1439011113.00"], fof_series: ["15000000.00"] },
          { key: "CP-FLR", label: "Lantai kas minimum 14H", unit: "IDR", value: null, budget: "420000000.00", delta: "0.00", series: ["420000000.00", "420000000.00", "425000000.00", "425000000.00", "430000000.00", "430000000.00"], fof_series: ["0.00"] },
          { key: "CP-BUF", label: "Buffer di atas batas minimum 14H", unit: "IDR", value: null, budget: "270000000.00", delta: "30000000.00", series: ["300000000.00", "325000000.00", "335000000.00", "360000000.00", "959011113.00", "1009011113.00"], fof_series: ["15000000.00"] },
        ],
      },
      {
        key: "Neraca",
        title: "Neraca",
        columns,
        rows: [
          { key: "BS-CASH", label: "Kas dan setara kas", unit: "IDR", value: "685400000.00", budget: "640000000.00", delta: "45400000.00", bva_pct: "7.09" },
          { key: "BS-TA", label: "Total aset", unit: "IDR", value: "2400000000.00", budget: "2350000000.00", delta: "50000000.00", bva_pct: "2.13" },
          { key: "BS-TLE", label: "Total liabilitas dan ekuitas", unit: "IDR", value: "2400000000.00", budget: "2350000000.00", delta: "50000000.00", bva_pct: "2.13" },
        ],
      },
      {
        key: "Pajak",
        title: "Pajak",
        columns,
        rows: [
          { key: "TX-TTC", label: "Total kontribusi pajak", unit: "IDR", value: "110500000.00", budget: "108000000.00", delta: "-2500000.00", bva_pct: "-2.31" },
          { key: "TX-PPH", label: "Estimasi PPh badan", unit: "IDR", value: "62128000.00", budget: "60000000.00", delta: "-2128000.00", bva_pct: "-3.55" },
          { key: "TX-PPN-NET", label: "PPN neto", unit: "IDR", value: "48372000.00", budget: "48000000.00", delta: "-372000.00", bva_pct: "-0.78" },
          { key: "PAID-PPH_BADAN", label: "Setoran PPh badan", unit: "IDR", value: "62128000.00", filing_status: "Tercatat internal" },
        ],
      },
    ],
    comparison: {
      flow_prior_label: "November 2026",
      flow_prior_short: "MoM",
      neraca_3p: {
        labels: ["2026-10", "2026-11", "2026-12"],
        rows: {
          "GRP-1110": [null, "610000000.00", "685400000.00"],
          "GRP-1000": ["2280000000.00", "2340000000.00", "2400000000.00"],
          "GRP-2300": ["2280000000.00", "2340000000.00", "2400000000.00"],
        },
      },
      trend_series: {
        title_suffix: "6 Bulan Aktual",
        labels: ["Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
        rev_jt: [1320, null, 1380, 1410, 1420, 1480],
        ni_jt: [185, null, 195, 205, 210, 220.3],
        ebitda_margin: [21.5, null, 22.1, 22.8, 23.0, 23.4],
        cfo_jt: [240, null, 260, 275, 290, 305],
        conv_pct: [82, null, 85, 86, 87, 88],
      },
    },
    analyst_tables: [
      {
        title: "Modal kerja dan belanja modal",
        columns: ["Unit", "Pos", "Satuan", "Aktual", "Anggaran", "Prakiraan"],
        rows: [
          ["Unit 01 Kuliner dan Restoran", "Days Sales Outstanding", "hari", "5.40", "5.40", "5.40"],
          ["Unit 01 Kuliner dan Restoran", "Total Belanja Modal (CapEx)", "Rp", "9250000.00", "9065000.00", "9342500.00"],
        ],
      },
      {
        title: "Tren historis",
        columns: ["Unit", "Metrik", "Periode", "Aktual (Rp)", "MoM (%)", "YoY (%)", "12 bulan (Rp)"],
        rows: [["Unit 01 Kuliner dan Restoran", "net_revenue", "2026-11", "912500000.00", "5.49", null, null]],
      },
      {
        title: "Akurasi prakiraan",
        columns: ["Unit", "Metode", "Bulan histori", "R2", "MAPE uji balik (%)"],
        rows: [["Unit 01 Kuliner dan Restoran", "linear_trend", "11", "0.5565", "2.51"]],
      },
    ],
    simulation_inputs: { kind: "unit", scopes: ["2026-12", "YTD"], default_scope: "2026-12" },
  };

  const draft = {
    notes: "",
    row_notes: {},
    findings: {
      Laba_Rugi: [
        { selected: true, priority: "Tinggi", topic: "Pendapatan melampaui anggaran", finding: "Pendapatan usaha mencapai Rp 1.480.000.000 atau unggul Rp 80.000.000 dari anggaran bulanan.", recommendation: "Pertahankan alokasi kapasitas katering akhir tahun pada kuartal pertama 2027.", pic_target: "Manajer Operasi · 20 Des", evidence: "GRP-4100" },
        { selected: false, priority: "Pantau", topic: "Beban bunga nol", finding: "Tidak terdapat beban bunga pinjaman pada periode Desember 2026.", recommendation: "Pertahankan pembiayaan operasional dari kas internal.", pic_target: "Tim Kas · 31 Des", evidence: "GRP-INT" },
        { selected: false, priority: "Pantau", topic: "Margin terjaga", finding: "Margin laba bersih tercatat sebesar 14,88% sesuai target.", recommendation: "Evaluasi biaya bahan baku secara berkala tiap bulan.", pic_target: "Tim Pengadaan · 15 Jan", evidence: "GRP-NPM" },
        { selected: false, priority: "Pantau", topic: "Laba usaha meningkat", finding: "Laba usaha mencapai Rp 282.400.000 pada bulan Desember.", recommendation: "Pertahankan pengendalian lembur operasional di seluruh gerai.", pic_target: "Kepala Gerai · 15 Jan", evidence: "GRP-EBIT" },
      ],
    },
    corrections: [],
    simulation: {},
  };

  const buildPlanWorkspace = ({ fiscalYear = 2026, cutoffPeriod = "2026-09", planMode = "forecast", cadence = "monthly", isGroup = false, versions = [] } = {}) => {
    const cutoffMonth = Number(String(cutoffPeriod).slice(5, 7)) || 9;
    const makeScoredDrivers = (revG, cogsP, opexC, wcD) => [
      { key: "revenue_growth_pct", label: "Pertumbuhan Pendapatan", unit: "%", value: String(revG), min: -30, max: 50, step: 0.5, impact_score: 35, rationale: "Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual." },
      { key: "cogs_ratio_pct", label: "Rasio HPP terhadap Pendapatan", unit: "%", value: String(cogsP), min: 10, max: 85, step: 0.5, impact_score: 25, rationale: "Menentukan margin kotor dan kebutuhan kas pembelian bahan baku bulanan." },
      { key: "opex_change_pct", label: "Perubahan Beban Operasional", unit: "%", value: String(opexC), min: -25, max: 40, step: 0.5, impact_score: 20, rationale: "Mengendalikan biaya tetap operasional seperti gaji, sewa, dan utilitas." },
      { key: "working_capital_days", label: "Siklus Kas Bersih", unit: "hari", value: String(wcD), min: -45, max: 60, step: 1, impact_score: 20, rationale: "Selisih hari piutang dikurangi hari utang usaha yang menentukan saldo kas akhir." },
    ];
    const makeScenario = (key, name, mult, revG, cogsP, opexC, wcD) => {
      const months = [];
      let cash = 610_000_000;
      let sumRev = 0, sumCogs = 0, sumGp = 0, sumOpex = 0, sumEbitda = 0, sumTax = 0, sumNi = 0, sumBRev = 0, sumBNi = 0;
      let lockedCount = 0;
      const floor = 420_000_000;
      for (let m = 1; m <= 12; m++) {
        const pid = `${fiscalYear}-${String(m).padStart(2, "0")}`;
        const locked = planMode === "forecast" && fiscalYear <= 2026 && m <= cutoffMonth;
        if (locked) lockedCount += 1;
        const baseRev = (1_320_000_000 + m * 15_000_000) * (fiscalYear >= 2027 ? 1.08 : 1);
        const rev = Math.round(locked ? baseRev : baseRev * mult);
        const cogs = Math.round(rev * (cogsP / 100));
        const gp = rev - cogs;
        const opex = Math.round(520_000_000 * (1 + opexC / 100));
        const ebitda = gp - opex;
        const tax = Math.max(0, Math.round(ebitda * 0.22));
        const ni = ebitda - tax;
        const bRev = Math.round(baseRev * 0.98);
        const bNi = Math.round(ni * 0.94);
        const openCash = cash;
        const netCash = Math.round(ni * 0.35);
        cash = openCash + netCash;
        sumRev += rev; sumCogs += cogs; sumGp += gp; sumOpex += opex; sumEbitda += ebitda; sumTax += tax; sumNi += ni; sumBRev += bRev; sumBNi += bNi;
        months.push({
          period_id: pid,
          month_no: m,
          is_peak_month: m === 12,
          is_locked_actual: locked,
          row_origin: locked ? "actual_locked" : "forecast_active",
          revenue_idr: rev.toFixed(2),
          cogs_idr: cogs.toFixed(2),
          gross_profit_idr: gp.toFixed(2),
          opex_idr: opex.toFixed(2),
          ebitda_idr: ebitda.toFixed(2),
          ebit_idr: ebitda.toFixed(2),
          tax_idr: tax.toFixed(2),
          net_income_idr: ni.toFixed(2),
          net_margin_pct: ((ni / rev) * 100).toFixed(2),
          opening_cash_idr: openCash.toFixed(2),
          net_cash_flow_idr: netCash.toFixed(2),
          ending_cash_idr: cash.toFixed(2),
          cash_floor_14d_idr: floor.toFixed(2),
          cash_buffer_idr: (cash - floor).toFixed(2),
          cash_status: cash >= floor * 1.15 ? "aman" : cash >= floor ? "waspada" : "di_bawah_batas_aman",
          budget_revenue_idr: bRev.toFixed(2),
          budget_net_income_idr: bNi.toFixed(2),
          variance_revenue_idr: (rev - bRev).toFixed(2),
          variance_net_income_idr: (ni - bNi).toFixed(2),
        });
      }
      return {
        id: `sc-${key}-${fiscalYear}`,
        scenario_key: key,
        scenario_name: name,
        method: "hybrid",
        status: "draft",
        revision: 1,
        cutoff_period: cutoffPeriod,
        active_method: planMode === "budget" ? "driver_based" : "driver_based",
        method_label: planMode === "budget" ? "Driver-Based Budgeting" : "Driver-Based Rolling Forecast",
        method_score: planMode === "budget" ? 94 : 95,
        method_config: {
          budget_method: "driver_based",
          forecast_method: "driver_based",
          zbb_packages: [
            { key: "sdm_gaji", label: "SDM & Gaji", coa_code: "GRP-6100", monthly_idr: "0.00", justification: "" },
            { key: "pemasaran", label: "Pemasaran", coa_code: "GRP-6200", monthly_idr: "0.00", justification: "" },
            { key: "sewa_operasional", label: "Sewa & Operasional", coa_code: "GRP-6300", monthly_idr: "0.00", justification: "" },
            { key: "umum_lainnya", label: "Umum & Lainnya", coa_code: "GRP-6400", monthly_idr: "0.00", justification: "" },
          ],
          flexible: { fixed_opex_monthly_idr: "110000000.00", variable_opex_pct: "5.50" },
          incremental: { revenue_uplift_pct: "5.00", opex_inflation_pct: "2.00" },
          zbb_total_monthly_idr: "0.00",
          zbb_vs_hist_pct: "-100.00",
        },
        drivers: {
          revenue_growth_pct: String(revG),
          cogs_ratio_pct: String(cogsP),
          opex_change_pct: String(opexC),
          working_capital_days: String(wcD),
          volume_growth_pct: String(revG),
          variable_cost_ratio: (cogsP / 100).toFixed(4),
          fixed_cost_growth_pct: String(opexC),
          ar_days: "18",
          ap_days: "24",
        },
        scored_drivers: makeScoredDrivers(revG, cogsP, opexC, wcD),
        overrides: {},
        summary: {
          annual_revenue_idr: sumRev.toFixed(2),
          annual_cogs_idr: sumCogs.toFixed(2),
          annual_gross_profit_idr: sumGp.toFixed(2),
          annual_opex_idr: sumOpex.toFixed(2),
          annual_ebitda_idr: sumEbitda.toFixed(2),
          annual_tax_idr: sumTax.toFixed(2),
          annual_net_income_idr: sumNi.toFixed(2),
          net_margin_pct: ((sumNi / sumRev) * 100).toFixed(2),
          ending_cash_idr: cash.toFixed(2),
          min_cash_idr: "630000000.00",
          cash_floor_14d_idr: floor.toFixed(2),
          cash_buffer_idr: (cash - floor).toFixed(2),
          cash_status: "aman",
          locked_actual_months: lockedCount,
          active_forecast_months: 12 - lockedCount,
          budget_revenue_idr: sumBRev.toFixed(2),
          budget_net_income_idr: sumBNi.toFixed(2),
          fvb_revenue_pct: (((sumRev - sumBRev) / sumBRev) * 100).toFixed(2),
          fvb_net_income_pct: (((sumNi - sumBNi) / Math.abs(sumBNi)) * 100).toFixed(2),
        },
        months,
      };
    };

    const sBase = makeScenario("base", "Dasar", 1.0, 5.0, 41.0, 2.0, -6);
    const sUp = makeScenario("upside", "Optimis", 1.12, 12.0, 39.5, 1.5, -9);
    const sDown = makeScenario("downside", "Konservatif", 0.9, -4.0, 43.0, 3.0, -2);
    const scenarios = [sBase, sUp, sDown];
    const baseRev = Number(sBase.summary.annual_revenue_idr);
    const baseNi = Number(sBase.summary.annual_net_income_idr);
    const scenario_comparison = scenarios.map((sc) => ({
      scenario_key: sc.scenario_key,
      scenario_name: sc.scenario_name,
      method: sc.method,
      status: sc.status,
      annual_revenue_idr: sc.summary.annual_revenue_idr,
      annual_net_income_idr: sc.summary.annual_net_income_idr,
      net_margin_pct: sc.summary.net_margin_pct,
      ending_cash_idr: sc.summary.ending_cash_idr,
      cash_floor_14d_idr: sc.summary.cash_floor_14d_idr,
      cash_buffer_idr: sc.summary.cash_buffer_idr,
      cash_status: sc.summary.cash_status,
      delta_revenue_vs_base_idr: (Number(sc.summary.annual_revenue_idr) - baseRev).toFixed(2),
      delta_net_income_vs_base_idr: (Number(sc.summary.annual_net_income_idr) - baseNi).toFixed(2),
    }));
    return {
      company_id: "induk_group_01",
      entity_id: isGroup ? "induk_group_01" : "unit_01",
      entity_name: isGroup ? "Konsolidasi Grup" : "Unit 01 Kuliner dan Restoran",
      sector: "fnb",
      is_group: isGroup,
      fiscal_year: fiscalYear,
      cutoff_period: cutoffPeriod,
      plan_mode: planMode,
      cadence,
      available_fiscal_years: [2025, 2026, 2027, 2028],
      driver_profile: {},
      scored_drivers: sBase.scored_drivers,
      active_scenario_key: "base",
      scenarios,
      scenario_comparison,
      versions,
    };
  };

  const state = {
    revision: 0,
    conflictNextDraft: false,
    idempotencyHeaders: [],
    planVersions: [],
    planSourceMode: "dummy_seeded",
    buildPlanWorkspace,
    notifications: [
      {
        id: "ntf-01",
        company_id: "induk_group_01",
        entity_id: "unit_01",
        category: "ap_due",
        severity: "high",
        title: "Faktur Bahan Baku Lewat Tempo",
        summary: "Tagihan PT Pangan Nusantara melewati jatuh tempo.",
        amount_idr: "148500000.00",
        due_date: "2026-12-10",
        status: "unread",
        snoozed_until: null,
        created_at: "2026-12-14T08:00:00Z",
      },
      {
        id: "ntf-02",
        company_id: "induk_group_01",
        entity_id: "unit_01",
        category: "ar_due",
        severity: "medium",
        title: "Piutang Klien Jatuh Tempo H-3",
        summary: "Tagihan katering korporasi mendekati jatuh tempo.",
        amount_idr: "96400000.00",
        due_date: "2026-12-17",
        status: "unread",
        snoozed_until: null,
        created_at: "2026-12-14T08:00:00Z",
      },
    ],
    alertRulesCanEdit: true,
    pendingApprovals: [],
    approvalSubmitBodies: [],
    approvalDecisionCalls: [],
    alertRules: [
      { rule_key: "ap_due_urgent", enabled: true, schedule_wib: "08:00", threshold_days: 7, threshold_pct: null, channels: ["web", "whatsapp"] },
      { rule_key: "ar_due_urgent", enabled: true, schedule_wib: "08:00", threshold_days: 7, threshold_pct: null, channels: ["web", "whatsapp"] },
      { rule_key: "cash_floor_warning", enabled: true, schedule_wib: "08:00", threshold_days: 14, threshold_pct: null, channels: ["web", "whatsapp"] },
      { rule_key: "spend_price_spike", enabled: true, schedule_wib: "17:30", threshold_days: null, threshold_pct: "5.00", channels: ["web", "whatsapp"] },
      { rule_key: "daily_digest", enabled: true, schedule_wib: "17:30", threshold_days: 1, threshold_pct: null, channels: ["web"] },
    ],
    waBinding: { bound: true, masked_number: "+628***890", allowed_entities: ["unit_01", "induk_group_01"] },
    waPreferences: {
      recipient_role_profile: "auto",
      digest_daily_cash: true,
      digest_urgent_bills: true,
      digest_weekly_cash: true,
      digest_monthly_report: true,
      effective_mode: "single",
      effective_entity_count: 1,
    },
    adminUsersList: [
      {
        user_id: "u1",
        username: "analis_uji",
        full_name: "Analis Uji",
        company_id: "induk_group_01",
        is_active: true,
        is_demo: false,
        scopes: [{ entity_id: "unit_01", is_group_scope: false, permissions: ["read", "edit", "approve", "run", "publish"] }],
        created_at: "2026-12-01T00:00:00Z",
      },
    ],
    adminLlm: {
      company_id: "induk_group_01",
      provider: "gemini",
      model_name: "gemini-2.5-flash-lite",
      base_url: "http://127.0.0.1:11434/v1",
      timeout_sec: 15,
      max_daily_calls: 250,
      has_api_key: true,
      api_key_source: "db",
      api_key_masked: "AIza***9012",
      updated_by: "analis_uji",
      updated_at: "2026-12-14T08:00:00Z",
    },
    session: {
      user_id: "u1",
      username: "analis_uji",
      full_name: "Analis Uji",
      company_id: "induk_group_01",
      is_admin: true,
      is_demo: false,
      permissions: ["read", "edit", "approve", "run", "publish"],
      scopes: [
        { company_id: "induk_group_01", entity_id: "unit_01", entity_name: "Unit 01 Kuliner dan Restoran", is_group: false, entity_level: "unit", parent_entity_id: null, reporting_scope: "full_5_fat", has_children: true, children_count: 1, permissions: ["read", "edit", "approve", "run", "publish"], periods: ["2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07", "2026-06", "2026-05", "2026-04", "2026-03", "2026-02", "2026-01"] },
        { company_id: "induk_group_01", entity_id: "unit_01_cabang_a", entity_name: "Cabang Kemang", is_group: false, entity_level: "branch", parent_entity_id: "unit_01", reporting_scope: "pnl_cash_only", has_children: false, children_count: 0, permissions: ["read", "edit", "approve", "run", "publish"], periods: ["2026-12", "2026-11", "2026-10", "2026-09"] },
        { company_id: "induk_group_01", entity_id: "induk_group_01", entity_name: "Konsolidasi Grup", is_group: true, entity_level: "group", parent_entity_id: null, reporting_scope: "full_5_fat", has_children: false, children_count: 0, permissions: ["read", "edit", "approve", "run", "publish"], periods: ["2026-12", "2026-09", "2026-06", "2026-03"] },
      ],
    },
    overview: {
      company_id: "induk_group_01",
      entity_id: "unit_01",
      entity_name: "Unit 01 Kuliner dan Restoran",
      is_group: false,
      as_of: "2026-12-31",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
      summary: {
        liquid_cash_idr: "685400000.00",
        cash_floor_14d_idr: "420000000.00",
        buffer_above_floor_idr: "265400000.00",
        peak_daily_burn_idr: "30000000.00",
        runway_days: "23.0",
        cash_band: "green",
        period_cash_in_idr: "1480000000.00",
        period_cash_out_idr: "1175000000.00",
        period_net_cash_idr: "305000000.00",
      },
      units: [
        { entity_id: "unit_01", entity_name: "Unit 01 Kuliner dan Restoran", liquid_cash_idr: "685400000.00", cash_floor_14d_idr: "420000000.00", runway_days: "23.0", cash_band: "green" },
        { entity_id: "unit_02", entity_name: "Unit 02 Perdagangan Ritel Modern", liquid_cash_idr: "412800000.00", cash_floor_14d_idr: "460000000.00", runway_days: "13.0", cash_band: "red" },
      ],
      weekly_series: [
        { week_start_date: "2026-12-15", week_end_date: "2026-12-21", period_id: "2026-12", opening_balance: "640000000.00", cash_in: "360000000.00", cash_out: "330000000.00", net_cash: "30000000.00", closing_balance: "670000000.00", peak_daily_burn: "30000000.00", runway_days: "22.3" },
        { week_start_date: "2026-12-22", week_end_date: "2026-12-28", period_id: "2026-12", opening_balance: "670000000.00", cash_in: "380000000.00", cash_out: "364600000.00", net_cash: "15400000.00", closing_balance: "685400000.00", peak_daily_burn: "30000000.00", runway_days: "23.0" },
      ],
      monthly_series: [
        { period_id: "2026-11", month_label: "Nov 2026", opening_balance: "610000000.00", cash_in: "1420000000.00", cash_out: "1390000000.00", net_cash: "30000000.00", closing_balance: "640000000.00", peak_daily_burn: "30000000.00", runway_days: "21.33" },
        { period_id: "2026-12", month_label: "Des 2026", opening_balance: "640000000.00", cash_in: "1480000000.00", cash_out: "1434600000.00", net_cash: "45400000.00", closing_balance: "685400000.00", peak_daily_burn: "30000000.00", runway_days: "22.85" },
      ],
      daily_series: [
        { date: "2026-12-30", opening_balance: "675000000.00", cash_in: "52000000.00", cash_out: "46000000.00", net_cash: "6000000.00", closing_balance: "681000000.00" },
        { date: "2026-12-31", opening_balance: "681000000.00", cash_in: "54400000.00", cash_out: "50000000.00", net_cash: "4400000.00", closing_balance: "685400000.00" },
      ],
    },
    payables: {
      company_id: "induk_group_01",
      entity_id: "unit_01",
      entity_name: "Unit 01 Kuliner dan Restoran",
      is_group: false,
      as_of: "2026-12-31",
      status_filter: "all",
      search_query: "",
      summary: {
        total_open_idr: "211300000.00",
        total_open_count: 2,
        overdue_idr: "148500000.00",
        overdue_count: 1,
        due_7d_idr: "62800000.00",
        due_7d_count: 1,
        paid_idr: "0.00",
        paid_count: 0,
        ledger_open_ap_idr: "211300000.00",
        ledger_overdue_ap_idr: "148500000.00",
      },
      monthly_spend_ap: [],
      invoices: [
        { invoice_id: "INV-01", entity_id: "unit_01", entity_name: "Unit 01 Kuliner dan Restoran", purchase_date: "2026-11-10", supplier_name: "PT Pangan Nusantara", item_category: "Bahan Baku", item_name: "Beras dan Minyak", amount_idr: "148500000.00", term_days: 30, due_date: "2026-12-10", status: "open", aging_bucket: "overdue", days_overdue: 21, paid_date: null },
        { invoice_id: "INV-02", entity_id: "unit_01", entity_name: "Unit 01 Kuliner dan Restoran", purchase_date: "2026-12-06", supplier_name: "PT Kemasan Lestari", item_category: "Kemasan", item_name: "Kotak Katering", amount_idr: "62800000.00", term_days: 30, due_date: "2027-01-05", status: "open", aging_bucket: "due_7d", days_overdue: 0, paid_date: null },
      ],
    },
    work: {
      revision: 0,
      source_stamp: "stamp-01",
      draft,
      report,
      ledger: [{ account: "KAS", party: "unit_01", label: "Kas Operasional", source: "685400000.00", effective: "685400000.00" }],
      adjustments: [],
      publications: [{ id: "pub-v1", version: 1, verified_at: "2026-12-28T10:00:00Z", needs_review: true }],
      dependencies: [],
      latest_runs: [{ id: "run-01", revision: 0, ready: true, pdf: true, issues: [] }],
    },
    publicationV1: {
      id: "pub-v1",
      version: 1,
      verified_at: "2026-12-28T10:00:00Z",
      needs_review: true,
      pdf: true,
      kpis: [
        { key: "GRP-4100", label: "Pendapatan usaha", value: "1480000000.00", unit: "IDR", delta: "80000000.00", delta_pct: "5.71", is_versus_delta: true },
        { key: "GRP-NI", label: "Laba bersih", value: "220272000.00", unit: "IDR", delta: "13572000.00", delta_pct: "6.57", is_versus_delta: true },
        { key: "CF-END", label: "Kas akhir", value: "685400000.00", unit: "IDR", delta: "45400000.00", delta_pct: "7.09", is_versus_delta: true },
        { key: "BS-TA", label: "Total aset", value: "2400000000.00", unit: "IDR", delta: "50000000.00", delta_pct: "2.13", is_versus_delta: true },
      ],
      profit_flow: [
        { key: "GRP-4100", label: "Penjualan", value: "1480000000.00", kind: "total" },
        { key: "GRP-5100", label: "HPP Eksternal", value: "-580000000.00", kind: "delta" },
        { key: "GRP-5900", label: "HPP Antarunit", value: "-41600000.00", kind: "delta" },
        { key: "GRP-6100", label: "OpEx", value: "-576000000.00", kind: "delta" },
        { key: "GRP-7100", label: "Pajak", value: "-62128000.00", kind: "delta" },
        { key: "GRP-NI", label: "Laba Bersih", value: "220272000.00", kind: "total" },
      ],
      report,
      draft,
      receipt: { status: "MATCHED" },
    },
  };
  return state;
}

class CDP {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res);
      this.ws.addEventListener("error", rej);
    });
    this.ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) rej(new Error(m.error.message));
        else res(m.result);
      } else if (m.method) {
        this.events.push(m);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJS(body) {
    const r = await this.send("Runtime.evaluate", {
      expression: `(async () => { ${body} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.text + " " + JSON.stringify(r.exceptionDetails.exception));
    }
    return r.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function waitPort(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Chrome CDP port failed to open");
}

function countPdfPages(base64Pdf) {
  const txt = Buffer.from(base64Pdf, "base64").toString("latin1");
  const matches = txt.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}

function collectFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

test("higiene bahasa dan anti-slop kode produksi (nol em/en dash, nol emoji, nol label PROTOTYPE)", () => {
  const files = [path.join(ROOT, "index.html"), ...collectFiles(path.join(ROOT, "src"), [".ts", ".css"])];
  const emojiRe = /\p{Extended_Pictographic}/u;
  for (const f of files) {
    const txt = fs.readFileSync(f, "utf8");
    assert.equal(txt.includes("\u2014"), false, `${f} mengandung em-dash`);
    assert.equal(txt.includes("\u2013"), false, `${f} mengandung en-dash`);
    assert.equal(emojiRe.test(txt), false, `${f} mengandung emoji`);
    assert.equal(txt.includes("PROTOTYPE"), false, `${f} masih mengandung teks PROTOTYPE`);
  }
});

test("uji peramban nyata 3 ukuran layar (1440, 768, 390): login, 3 ruang kerja, 6 bab Reporting, konflik 409, versus, PDF", async () => {
  const chromePath = findBrowser();
  assert.ok(chromePath, "Peramban Chrome/Edge tidak ditemukan");
  assert.ok(fs.existsSync(path.join(DIST, "index.html")), "dist/index.html belum dibangun");

  const fx = buildMockFixtures();
  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, "http://127.0.0.1");
    const pathname = urlObj.pathname;

    if (pathname.startsWith("/api/v1/")) {
      let bodyStr = "";
      for await (const chunk of req) bodyStr += chunk;
      const body = bodyStr ? JSON.parse(bodyStr) : null;
      const reply = (status, data) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };

      if (pathname === "/api/v1/auth/demo-status" && req.method === "GET") {
        return reply(200, { demo_enabled: false, roles: [] });
      }
      if (pathname === "/api/v1/onboarding/status" && req.method === "GET") {
        return reply(200, {
          initialized: !fx.uninitializedOnboardingMock,
          demo_enabled: false,
          has_admin_user: !fx.uninitializedOnboardingMock,
          company_id: fx.uninitializedOnboardingMock ? null : "induk_group_01",
          company_name: fx.uninitializedOnboardingMock ? null : "Grup Uji Nusantara",
        });
      }
      if (pathname === "/api/v1/onboarding/bootstrap" && req.method === "POST") {
        fx.onboardingBootstrapBodies = fx.onboardingBootstrapBodies || [];
        fx.onboardingBootstrapBodies.push(body);
        fx.uninitializedOnboardingMock = false;
        return reply(200, { access_token: "tok-uji", token_type: "bearer", expires_at: "2026-12-31T23:59:59Z", session: fx.session });
      }
      if (pathname === "/api/v1/session" && req.method === "GET") {
        return reply(200, fx.session);
      }
      if (pathname === "/api/v1/auth/login" && req.method === "POST") {
        if (body?.password === "salah123") return reply(401, { detail: "Nama pengguna atau kata sandi salah." });
        return reply(200, { access_token: "tok-uji", token_type: "bearer", expires_at: "2026-12-31T23:59:59Z", session: fx.session });
      }
      if (req.headers.authorization !== "Bearer tok-uji") {
        return reply(401, { detail: "Token tidak sah." });
      }
      if (pathname === "/api/v1/auth/logout") return reply(200, { revoked: true });
      if (pathname.endsWith("/overview")) return reply(200, fx.overview);
      if (pathname.endsWith("/payables")) {
        const search = (urlObj.searchParams.get("search") || "").toLowerCase();
        const filtered = fx.payables.invoices.filter((i) => !search || i.supplier_name.toLowerCase().includes(search));
        return reply(200, { ...fx.payables, search_query: search, invoices: filtered });
      }
      if (/\/work\/[^/]+\/[^/]+\/[^/]+\/[^/]+$/.test(pathname) && req.method === "GET") {
        fx.workGetUrls = fx.workGetUrls || [];
        fx.workGetUrls.push(pathname);
        const baseWork = fx.openPeriodMock
          ? {
              ...fx.work,
              report: {
                ...fx.work.report,
                period_progress: {
                  is_open: true,
                  mode: "MTD",
                  as_of: "2026-12-18",
                  period_start: "2026-12-01",
                  period_end: "2026-12-31",
                  elapsed_days: 18,
                  total_days: 31,
                  progress_ratio: "0.5806",
                  publish_blocked: true,
                  message: "Periode berjalan (MTD 18/31 hari s.d. 18 Desember 2026). Terbitan final terkunci hingga tutup buku.",
                },
                sections: fx.work.report.sections.map((sec) => ({
                  ...sec,
                  rows: sec.rows.map((r) => ({
                    ...r,
                    prorata_budget: r.budget ? (Number(r.budget) * 0.5806).toFixed(2) : null,
                    prorata_bva: r.delta ?? "10000000.00",
                    prorata_bva_pct: r.bva_pct ?? "1.20",
                    prorata_forecast: r.forecast ? (Number(r.forecast) * 0.5806).toFixed(2) : null,
                    prorata_fva: r.fva ?? "8000000.00",
                    prorata_fva_pct: r.fva_pct ?? "0.95",
                    eac: r.budget ?? r.value,
                    is_provisional_accrual: sec.key === "Pajak" || r.key === "BS-TAX",
                  })),
                })),
              },
            }
          : fx.work;
        if (pathname.includes("/induk_group_01/induk_group_01/")) {
          return reply(200, {
            ...baseWork,
            report: {
              ...baseWork.report,
              group_matrix: [
                { row_key: "unit_01", label: "Unit 01 Kuliner dan Restoran", row_type: "unit", revenue_idr: "1480000000.00", revenue_share_pct: "35.0", net_income_idr: "220272000.00", net_margin_pct: "14.9", ending_cash_idr: "685400000.00" },
                { row_key: "unit_02", label: "Unit 02 Perdagangan Ritel Modern", row_type: "unit", revenue_idr: "1800000000.00", revenue_share_pct: "42.6", net_income_idr: "180000000.00", net_margin_pct: "10.0", ending_cash_idr: "412800000.00" },
                { row_key: "unit_03", label: "Unit 03 Jasa Konsultasi", row_type: "unit", revenue_idr: "950000000.00", revenue_share_pct: "22.4", net_income_idr: "190000000.00", net_margin_pct: "20.0", ending_cash_idr: "520000000.00" },
                { row_key: "eliminations", label: "Eliminasi Antarunit", row_type: "elimination", revenue_idr: "-160000000.00", revenue_share_pct: null, net_income_idr: "0.00", net_margin_pct: null, ending_cash_idr: "0.00" },
                { row_key: "total_consolidated", label: "Total Konsolidasi", row_type: "total", revenue_idr: "4070000000.00", revenue_share_pct: "100.0", net_income_idr: "590272000.00", net_margin_pct: "14.5", ending_cash_idr: "1618200000.00" },
              ],
            },
          });
        }
        if (pathname.includes("/induk_group_01/unit_01_cabang_a/")) {
          return reply(200, {
            ...baseWork,
            report: {
              ...baseWork.report,
              entity_level: "branch",
              parent_entity_id: "unit_01",
              parent_entity_name: "Unit 01 Kuliner dan Restoran",
              reporting_scope: "pnl_cash_only",
              consolidated_sections: ["Neraca", "Pajak"],
            },
          });
        }
        return reply(200, baseWork);
      }
      if (pathname.endsWith("/draft") && req.method === "PUT") {
        if (fx.conflictNextDraft) {
          fx.conflictNextDraft = false;
          return reply(409, { detail: "Draf telah berubah di sesi lain." });
        }
        fx.work.draft = body.draft;
        fx.work.revision += 1;
        return reply(200, { revision: fx.work.revision });
      }
      if (pathname.endsWith("/simulate") && req.method === "POST") {
        return reply(200, {
          label: "Simulasi",
          is_simulation: true,
          kind: "unit",
          scope: body.assumptions.scope,
          rows: [{ key: "GRP-4100", label: "Pendapatan (Simulasi)", unit: "IDR", baseline: "1480000000.00", adjusted: "1628000000.00", delta: "148000000.00", delta_pct: "10.00" }],
          sensitivity: { harga_pct: [0, 10], volume_pct: [0, 5], net_income_idr: [["220272000.00", "235000000.00"], ["290000000.00", "310000000.00"]] },
        });
      }
      if (pathname.endsWith("/analyze-findings") && req.method === "POST") {
        const sec = body?.section || "Laba_Rugi";
        return reply(200, {
          findings: {
            [sec]: [
              { selected: true, priority: "Tinggi", topic: "Analisis otomatis pendapatan unggul", finding: "Pendapatan usaha melampaui anggaran bulanan sebesar 5,71% pada Desember 2026.", recommendation: "Pertahankan bauran produk dengan margin tertinggi pada kuartal berikutnya.", pic_target: "Kepala Operasi | 15 Jan", evidence: "GRP-4100" },
              { selected: true, priority: "Sedang", topic: "Pengendalian HPP Eksternal", finding: "HPP Eksternal naik 3,57% di atas anggaran sehingga perlu peninjauan kontrak pemasok.", recommendation: "Negosiasikan ulang harga bahan baku utama untuk periode 2027.", pic_target: "Tim Pengadaan | 20 Jan", evidence: "GRP-5100" },
              { selected: false, priority: "Pantau", topic: "Efisiensi HPP Antarunit", finding: "HPP Antarunit lebih rendah 0,95% dari anggaran yang ditetapkan.", recommendation: "Pertahankan jadwal pasokan antarunit saat ini.", pic_target: "Tim Logistik | 25 Jan", evidence: "GRP-5900" },
              { selected: false, priority: "Pantau", topic: "Margin bersih terjaga", finding: "Margin laba bersih tercatat sebesar 14,88% atau unggul 0,12 pp dari target.", recommendation: "Lanjutkan pengendalian beban operasional bulanan.", pic_target: "Tim Keuangan | 31 Jan", evidence: "GRP-NM" },
            ],
          },
          generated_sections: [sec],
          source: "mock-analyst",
        });
      }
      if (pathname.endsWith("/runs") && req.method === "POST") {
        fx.idempotencyHeaders.push(req.headers["idempotency-key"]);
        return reply(200, { id: "run-02", revision: fx.work.revision, ready: true, pdf: body.pdf, issues: [], report: fx.work.report });
      }
      if (pathname.includes("/publications/pub-v1")) {
        return reply(200, fx.publicationV1);
      }
      if (/^\/api\/v1\/planning\/[^/]+\/[^/]+$/.test(pathname) && req.method === "GET") {
        const fy = Number(urlObj.searchParams.get("fiscal_year") || "2026");
        const cutoff = urlObj.searchParams.get("cutoff_period") || `${fy}-09`;
        const planMode = urlObj.searchParams.get("plan_mode") || "forecast";
        const cadence = urlObj.searchParams.get("cadence") || "monthly";
        const isGroup = pathname.endsWith("/induk_group_01");
        return reply(200, fx.buildPlanWorkspace({ fiscalYear: fy, cutoffPeriod: cutoff, planMode, cadence, isGroup, versions: fx.planVersions }));
      }
      if (/^\/api\/v1\/planning\/[^/]+\/[^/]+\/scenarios\/[^/]+$/.test(pathname) && req.method === "PUT") {
        const scenKey = pathname.split("/").pop();
        const ws = fx.buildPlanWorkspace({ fiscalYear: body.fiscal_year || 2026, cutoffPeriod: body.cutoff_period || "2026-09", planMode: body.plan_mode || "forecast", cadence: body.cadence || "monthly", versions: fx.planVersions });
        const sc = ws.scenarios.find((s) => s.scenario_key === scenKey) || ws.scenarios[0];
        sc.drivers = { ...sc.drivers, ...(body.drivers || {}) };
        sc.overrides = body.overrides || {};
        return reply(200, { scenario: sc, scenario_comparison: ws.scenario_comparison });
      }
      if (/^\/api\/v1\/planning\/[^/]+\/[^/]+\/scenarios\/[^/]+\/auto-fill$/.test(pathname) && req.method === "POST") {
        const parts = pathname.split("/");
        const scenKey = parts[parts.length - 2];
        const ws = fx.buildPlanWorkspace({ fiscalYear: body.fiscal_year || 2026, cutoffPeriod: body.cutoff_period || "2026-09", planMode: body.plan_mode || "forecast", versions: fx.planVersions });
        const sc = ws.scenarios.find((s) => s.scenario_key === scenKey) || ws.scenarios[0];
        return reply(200, { strategy: body.strategy || "historical_trend", scenario: sc, scenario_comparison: ws.scenario_comparison });
      }
      if (/^\/api\/v1\/planning\/[^/]+\/[^/]+\/scenarios\/[^/]+\/commit$/.test(pathname) && req.method === "POST") {
        fx.idempotencyHeaders.push(req.headers["idempotency-key"]);
        const parts = pathname.split("/");
        const scenKey = parts[parts.length - 2];
        const verNo = fx.planVersions.filter((v) => v.basis_type === body.basis_type).length + 1;
        const ver = {
          id: `ver-${body.basis_type}-${verNo}`,
          company_id: "induk_group_01",
          entity_id: "unit_01",
          fiscal_year: body.fiscal_year || 2026,
          basis_type: body.basis_type,
          version_no: verNo,
          scenario_id: `sc-${scenKey}`,
          scenario_key: scenKey,
          cutoff_period: body.cutoff_period || "2026-09",
          snapshot_sha256: "sha256-mock-001",
          duckdb_ingestion_run_id: "ing-mock-001",
          rows_written: 60,
          summary: {},
          note: body.note || "",
          committed_by: "analis_uji",
          committed_at: "2026-12-31T10:00:00Z",
        };
        fx.planVersions.unshift(ver);
        return reply(200, ver);
      }
      if (/^\/api\/v1\/sources\/[^/]+\/[^/]+$/.test(pathname) && req.method === "GET") {
        const isGroup = pathname.endsWith("/induk_group_01");
        return reply(200, {
          company_id: "induk_group_01",
          entity_id: isGroup ? "induk_group_01" : "unit_01",
          is_group: isGroup,
          active_source: { source_type: fx.planSourceMode, connection_status: "active", profile_name: "Default", mapped_accounts_count: 13 },
          available_connectors: [
            { source_type: "dummy_seeded", provider: "veriFAT Dummy", connection_status: fx.planSourceMode === "dummy_seeded" ? "active" : "configured" },
            { source_type: "spreadsheet_upload", provider: "CSV / XLSX", connection_status: fx.planSourceMode === "spreadsheet_upload" ? "active" : "configured" },
            { source_type: "accurate_online", provider: "Accurate Online", connection_status: "pending_oauth" },
            { source_type: "mekari_jurnal", provider: "Mekari Jurnal", connection_status: "pending_oauth" },
          ],
          coa_mappings: [
            { local_account_code: "4100", local_account_name: "Pendapatan Utama", group_account_code: "GRP-4100", statement_category: "laba_rugi", normal_sign: "credit" },
            { local_account_code: "5100", local_account_name: "HPP Bahan Baku", group_account_code: "GRP-5100", statement_category: "laba_rugi", normal_sign: "debit" },
          ],
          allowed_group_accounts: [
            { code: "GRP-4100", name: "Pendapatan Usaha", statement_category: "laba_rugi", normal_sign: "credit" },
          ],
          recent_batches: [],
        });
      }
      if (/^\/api\/v1\/sources\/[^/]+\/[^/]+\/mode$/.test(pathname) && req.method === "PUT") {
        fx.planSourceMode = body.source_type || "dummy_seeded";
        return reply(200, { source_type: fx.planSourceMode, connection_status: "active" });
      }
      if (/^\/api\/v1\/sources\/[^/]+\/[^/]+\/upload-preview$/.test(pathname) && req.method === "POST") {
        return reply(200, {
          batch_id: "batch-mock-01",
          status: "preview",
          source_type: "spreadsheet_upload",
          source_format: body.source_format || "auto",
          filename: body.filename || "contoh.csv",
          source_sha256: "sha256-up-01",
          periods: ["2026-09"],
          valid_row_count: 2,
          unmapped_row_count: 0,
          error_row_count: 0,
          ready_to_commit: true,
          valid_preview: [
            { local_account_code: "4100", local_account_name: "Pendapatan Utama", group_account_code: "GRP-4100", amount_idr: "1480000000.00" },
          ],
          unmapped_accounts: [],
          error_rows: [],
        });
      }
      if (/^\/api\/v1\/sources\/[^/]+\/[^/]+\/upload-commit\/[^/]+$/.test(pathname) && req.method === "POST") {
        fx.idempotencyHeaders.push(req.headers["idempotency-key"]);
        return reply(200, {
          batch_id: pathname.split("/").pop(),
          status: "committed",
          rows_written: 2,
          valid_row_count: 2,
          duckdb_ingestion_run_id: "ing-up-01",
          already_committed: false,
        });
      }
      if (/^\/api\/v1\/sources\/[^/]+\/[^/]+\/erp-sync$/.test(pathname) && req.method === "POST") {
        return reply(200, {
          source_type: body.source_type || "accurate_online",
          provider: body.source_type === "mekari_jurnal" ? "Mekari Jurnal" : "Accurate Online",
          connection_status: "pending_oauth",
          synced: false,
          message: "Token OAuth ERP belum dikonfigurasi pada server.",
        });
      }
      if (pathname.endsWith("/close-checklist") && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", period_id: "2026-12", group_ready: true, blocking_units: [], units: [] });
      }
      if (pathname.endsWith("/context-summary") && req.method === "GET") {
        const secKey = urlObj.searchParams.get("section_key") || "Laba_Rugi";
        return reply(200, {
          section_key: secKey,
          headline: `Ringkasan teraudit ${secKey}: Pendapatan mencapai Rp 1.480.000.000 (+5,7% BvA) dengan laba bersih terjaga.`,
          highlights: [
            { metric_key: "GRP-4100", label: "Pendapatan Usaha", value_idr: "1480000000.00", comparator_basis: "BvA", delta_idr: "80000000.00", delta_pct: "5.71", higher_is_better: true, explanation: "Kenaikan volume katering korporasi." },
            { metric_key: "GRP-5100", label: "HPP Eksternal", value_idr: "580000000.00", comparator_basis: "BvA", delta_idr: "20000000.00", delta_pct: "3.57", higher_is_better: false, explanation: "Kenaikan harga bahan baku utama." },
            { metric_key: "GRP-NI", label: "Laba Bersih", value_idr: "220272000.00", comparator_basis: "BvA", delta_idr: "13572000.00", delta_pct: "6.57", higher_is_better: true, explanation: "Efisiensi operasional menutup beban bahan." },
          ],
          source_sha256: "8f4c91b2e07a9123456789abcdef",
          audit_status: "verified",
        });
      }
      if (pathname === "/api/v1/approvals/pending" && req.method === "GET") {
        const entFilter = urlObj.searchParams.get("entity_id") || "";
        const statusFilter = urlObj.searchParams.get("status") || "pending";
        const limit = Number(urlObj.searchParams.get("limit") || "50");
        const items = fx.pendingApprovals
          .filter((t) => (!statusFilter || t.status === statusFilter) && (!entFilter || t.entity_id === entFilter))
          .slice(0, limit);
        return reply(200, { items, pending_count: items.length });
      }
      if (pathname === "/api/v1/approvals/submit" && req.method === "POST") {
        fx.approvalSubmitBodies.push(body);
        const code = `APR-${1010 + fx.approvalSubmitBodies.length}`;
        const ticket = {
          ticket_id: `tid-${code}`,
          ticket_code: code,
          thread_id: null,
          company_id: body.company_id,
          entity_id: body.entity_id,
          cycle: body.cycle,
          period_id: body.period_id,
          action_type: body.action_type,
          expected_revision: body.expected_revision,
          expected_source_sha256: "sha256-mock-001",
          status: "pending",
          requested_by: "cfo_uji",
          decided_by: null,
          decision_channel: null,
          decision_note: null,
          expires_at: "2026-12-23T09:00:00Z",
          created_at: "2026-12-22T09:00:00Z",
          decided_at: null,
          summary_label: body.action_type === "publish_report" ? "Terbitkan edisi laporan resmi periode aktif" : "Sahkan paket koreksi saldo periode aktif",
          can_decide: false,
          cannot_decide_reason: "Pengaju tidak dapat mengesahkan tiket sendiri (maker-checker).",
        };
        fx.pendingApprovals.unshift(ticket);
        return reply(200, { ticket, wa_notified_count: 2 });
      }
      const aprDecideMatch = /^\/api\/v1\/approvals\/([^/]+)\/decision$/.exec(pathname);
      if (aprDecideMatch && req.method === "POST") {
        const ticketCode = decodeURIComponent(aprDecideMatch[1]);
        fx.approvalDecisionCalls.push({ ticketCode, body });
        const target = fx.pendingApprovals.find((t) => t.ticket_code === ticketCode);
        if (!target) return reply(404, { detail: "Tiket persetujuan tidak ditemukan." });
        target.status = body.decision === "approve" ? "approved" : "rejected";
        target.decided_by = "cfo_uji";
        target.decision_channel = "web";
        target.decision_note = body.note ?? null;
        target.decided_at = "2026-12-22T10:00:00Z";
        return reply(200, {
          ticket: target,
          execution_result: { ok: true },
          message: `Tiket ${ticketCode} berhasil ${body.decision === "approve" ? "disetujui" : "ditolak"}.`,
        });
      }
      if (/^\/api\/v1\/notifications\/[^/]+\/[^/]+$/.test(pathname) && req.method === "GET") {
        const st = urlObj.searchParams.get("status") || "all";
        const cat = urlObj.searchParams.get("category") || "all";
        const unread = fx.notifications.filter((n) => n.status === "unread").length;
        const items = fx.notifications.filter((n) => (st === "all" || n.status === st) && (cat === "all" || n.category === cat));
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", unread_count: unread, items });
      }
      if (/^\/api\/v1\/notifications\/[^/]+\/[^/]+\/[^/]+$/.test(pathname) && req.method === "PATCH") {
        const nid = pathname.split("/").pop();
        const target = fx.notifications.find((n) => n.id === nid);
        if (!target) return reply(404, { detail: "Notifikasi tidak ditemukan." });
        if (body.action === "resolve") target.status = "resolved";
        else if (body.action === "snooze") {
          target.status = "snoozed";
          target.snoozed_until = "2026-12-15T08:00:00Z";
        } else if (body.action === "mark_read") target.status = "read";
        return reply(200, { id: target.id, status: target.status, snoozed_until: target.snoozed_until, updated_at: "2026-12-14T09:00:00Z" });
      }
      if (/^\/api\/v1\/alerts\/rules\/[^/]+\/[^/]+$/.test(pathname) && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", can_edit: fx.alertRulesCanEdit, rules: fx.alertRules, wa_binding: fx.waBinding });
      }
      if (/^\/api\/v1\/alerts\/rules\/[^/]+\/[^/]+$/.test(pathname) && req.method === "PUT") {
        fx.alertRules = body.rules || fx.alertRules;
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", can_edit: fx.alertRulesCanEdit, rules: fx.alertRules, wa_binding: fx.waBinding });
      }
      if (/^\/api\/v1\/alerts\/evaluate\/[^/]+\/[^/]+$/.test(pathname) && req.method === "POST") {
        return reply(200, { evaluated_rules: 5, created_notifications: 0, wa_dispatched: 0, unread_count: fx.notifications.filter((n) => n.status === "unread").length, message: "Evaluasi 5 aturan pengingat selesai." });
      }
      if (pathname === "/api/v1/auth/me/whatsapp-binding" && req.method === "PUT") {
        const raw = String(body.whatsapp_e164 || "");
        fx.waBinding = { bound: true, masked_number: `${raw.slice(0, 4)}***${raw.slice(-3)}`, allowed_entities: ["unit_01", "induk_group_01"] };
        return reply(200, fx.waBinding);
      }
      if (pathname === "/api/v1/auth/me/whatsapp-binding" && req.method === "DELETE") {
        fx.waBinding = { bound: false, masked_number: null, allowed_entities: ["unit_01", "induk_group_01"] };
        return reply(200, fx.waBinding);
      }
      if (pathname === "/api/v1/admin/users" && req.method === "GET") {
        const users = (fx.adminUsersList || []).map((u) => {
          const isPrimary = u.user_id === "u1";
          const prefs = isPrimary
            ? fx.waPreferences
            : u.wa_preferences || {
                recipient_role_profile: "auto",
                digest_daily_cash: true,
                digest_urgent_bills: true,
                digest_weekly_cash: true,
                digest_monthly_report: true,
                effective_mode: u.scopes.some((s) => s.is_group_scope) || u.scopes.length > 1 ? "multi" : "single",
                effective_entity_count: u.scopes.length,
              };
          return {
            ...u,
            wa_bound: isPrimary ? fx.waBinding.bound : Boolean(u.wa_bound),
            wa_masked_number: isPrimary ? fx.waBinding.masked_number : (u.wa_masked_number ?? null),
            wa_preferences: {
              ...prefs,
              effective_mode:
                prefs.recipient_role_profile === "executive" ||
                u.scopes.some((s) => s.is_group_scope) ||
                u.scopes.length > 1
                  ? "multi"
                  : "single",
              effective_entity_count: u.scopes.filter((s) => !s.is_group_scope).length || u.scopes.length,
            },
          };
        });
        return reply(200, { company_id: "induk_group_01", users });
      }
      if (pathname === "/api/v1/admin/users" && req.method === "POST") {
        fx.lastUserCreatePayload = body;
        const created = {
          user_id: `u_${(fx.adminUsersList || []).length + 1}`,
          username: body.username,
          full_name: body.full_name,
          company_id: "induk_group_01",
          is_active: true,
          is_demo: false,
          wa_bound: false,
          wa_masked_number: null,
          scopes: body.scopes || [],
          created_at: "2026-12-19T00:00:00Z",
        };
        fx.adminUsersList.push(created);
        return reply(200, { user: created });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+$/.test(pathname) && req.method === "PATCH") {
        const uid = pathname.split("/")[5];
        fx.lastUserPatchPayload = body;
        const target = (fx.adminUsersList || []).find((u) => u.user_id === uid);
        if (!target) return reply(404, { detail: "Not found" });
        if (Array.isArray(body.scopes)) target.scopes = body.scopes;
        if (typeof body.is_active === "boolean") target.is_active = body.is_active;
        const updatedPrefs = {
          ...(uid === "u1" ? fx.waPreferences : {}),
          effective_mode:
            target.scopes.some((s) => s.is_group_scope) || target.scopes.length > 1 ? "multi" : "single",
          effective_entity_count: target.scopes.filter((s) => !s.is_group_scope).length || target.scopes.length,
        };
        return reply(200, {
          user: {
            ...target,
            wa_bound: uid === "u1" ? fx.waBinding.bound : Boolean(target.wa_bound),
            wa_masked_number: uid === "u1" ? fx.waBinding.masked_number : null,
            wa_preferences: updatedPrefs,
          },
        });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+\/whatsapp-binding$/.test(pathname) && req.method === "PUT") {
        const uid = pathname.split("/")[5];
        const raw = String(body.whatsapp_e164 || "");
        fx.waBinding = { bound: true, masked_number: `${raw.slice(0, 4)}***${raw.slice(-3)}`, allowed_entities: ["unit_01", "induk_group_01"] };
        const userRec = (fx.adminUsersList || []).find((u) => u.user_id === uid);
        const curScopes = userRec ? userRec.scopes : [];
        const prof = body.recipient_role_profile || fx.waPreferences.recipient_role_profile || "auto";
        fx.waPreferences = {
          recipient_role_profile: prof,
          digest_daily_cash: body.digest_daily_cash ?? fx.waPreferences.digest_daily_cash,
          digest_urgent_bills: body.digest_urgent_bills ?? fx.waPreferences.digest_urgent_bills,
          digest_weekly_cash: body.digest_weekly_cash ?? fx.waPreferences.digest_weekly_cash,
          digest_monthly_report: body.digest_monthly_report ?? fx.waPreferences.digest_monthly_report,
          effective_mode: prof === "executive" || curScopes.length > 1 ? "multi" : "single",
          effective_entity_count: curScopes.filter((s) => !s.is_group_scope).length || 1,
        };
        return reply(200, { user_id: uid, ...fx.waBinding, wa_preferences: fx.waPreferences });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+\/whatsapp-preferences$/.test(pathname) && req.method === "PATCH") {
        const uid = pathname.split("/")[5];
        fx.lastWaPrefsPayload = body;
        const userRec = (fx.adminUsersList || []).find((u) => u.user_id === uid);
        const curScopes = userRec ? userRec.scopes : [];
        const prof = body.recipient_role_profile || fx.waPreferences.recipient_role_profile || "auto";
        fx.waPreferences = {
          ...fx.waPreferences,
          ...body,
          recipient_role_profile: prof,
          effective_mode: prof === "executive" || curScopes.length > 1 ? "multi" : "single",
          effective_entity_count: curScopes.filter((s) => !s.is_group_scope).length || 1,
        };
        return reply(200, { user_id: uid, ...fx.waBinding, wa_preferences: fx.waPreferences });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+\/whatsapp-binding$/.test(pathname) && req.method === "DELETE") {
        const uid = pathname.split("/")[5];
        fx.waBinding = { bound: false, masked_number: null, allowed_entities: ["unit_01", "induk_group_01"] };
        return reply(200, { user_id: uid, unbound: true });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+\/whatsapp-test$/.test(pathname) && req.method === "POST") {
        const uid = pathname.split("/")[5];
        return reply(200, { ok: true, user_id: uid, masked_number: fx.waBinding.masked_number || "+628***777", transport: "gowa", message: "Pesan uji berhasil dikirim." });
      }
      if (/^\/api\/v1\/admin\/users\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const uid = pathname.split("/")[5];
        fx.adminUsersList = (fx.adminUsersList || []).filter((u) => u.user_id !== uid);
        return reply(200, { deleted: true, user_id: uid, username: uid });
      }
      if (pathname === "/api/v1/admin/entities" && req.method === "GET") {
        const list = fx.adminEntitiesList || [
          { entity_id: "unit_01", company_id: "induk_group_01", entity_name: "Unit 01 Kuliner dan Restoran", sector: "fnb_hospitality", currency_code: "IDR", min_cash_floor_days: 14, entity_level: "unit", parent_entity_id: null, reporting_scope: "full_5_fat", wa_aliases: ["kuliner"], erp_branch_code: null, is_active: true, config_on_disk: true, has_children: true, has_financial_data: true, updated_by: "system" },
          { entity_id: "unit_01_cabang_a", company_id: "induk_group_01", entity_name: "Cabang Kemang", sector: "fnb_hospitality", currency_code: "IDR", min_cash_floor_days: 14, entity_level: "branch", parent_entity_id: "unit_01", reporting_scope: "pnl_cash_only", wa_aliases: ["kemang"], erp_branch_code: "KMG-01", is_active: true, config_on_disk: true, has_children: false, has_financial_data: false, updated_by: "system" },
        ];
        fx.adminEntitiesList = list;
        return reply(200, { company_id: "induk_group_01", entities: list });
      }
      if (pathname === "/api/v1/admin/entities" && req.method === "POST") {
        fx.adminEntitiesList = fx.adminEntitiesList || [
          { entity_id: "unit_01", company_id: "induk_group_01", entity_name: "Unit 01 Kuliner dan Restoran", sector: "fnb_hospitality", currency_code: "IDR", min_cash_floor_days: 14, entity_level: "unit", parent_entity_id: null, reporting_scope: "full_5_fat", wa_aliases: ["kuliner"], erp_branch_code: null, is_active: true, config_on_disk: true, has_children: true, has_financial_data: true, updated_by: "system" },
          { entity_id: "unit_01_cabang_a", company_id: "induk_group_01", entity_name: "Cabang Kemang", sector: "fnb_hospitality", currency_code: "IDR", min_cash_floor_days: 14, entity_level: "branch", parent_entity_id: "unit_01", reporting_scope: "pnl_cash_only", wa_aliases: ["kemang"], erp_branch_code: "KMG-01", is_active: true, config_on_disk: true, has_children: false, has_financial_data: false, updated_by: "system" },
        ];
        const created = { company_id: "induk_group_01", currency_code: "IDR", config_on_disk: true, has_children: false, has_financial_data: false, updated_by: "analis_uji", ...body };
        fx.adminEntitiesList.push(created);
        fx.lastUpsertEntityPayload = body;
        return reply(200, { entity: created });
      }
      if (/^\/api\/v1\/admin\/entities\/[^/]+$/.test(pathname) && req.method === "PATCH") {
        const eid = pathname.split("/")[5];
        const list = fx.adminEntitiesList || [];
        const target = list.find((e) => e.entity_id === eid);
        if (!target) return reply(404, { detail: "Not found" });
        Object.assign(target, body);
        return reply(200, { entity: target });
      }
      if (/^\/api\/v1\/admin\/entities\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const eid = pathname.split("/")[5];
        fx.adminEntitiesList = (fx.adminEntitiesList || []).filter((e) => e.entity_id !== eid);
        return reply(200, { deleted: true, entity_id: eid, entity_name: eid });
      }
      if (pathname === "/api/v1/admin/llm-profiles" && req.method === "GET") {
        fx.adminLlmProfiles = fx.adminLlmProfiles || [
          { profile_id: "p_gem", company_id: "induk_group_01", profile_name: "Gemini Utama", provider: "gemini", model_name: "gemini-2.5-flash-lite", base_url: "", timeout_sec: 15, max_daily_calls: 250, calls_today: 12, role: "primary", is_system_default: false, has_api_key: true, api_key_source: "database", api_key_masked: "AIza****7890", last_test_ok: null, last_test_at: null, last_test_latency_ms: null, last_test_message: "", updated_by: "admin", updated_at: "2026-12-20T00:00:00Z" },
          { profile_id: "p_det", company_id: "induk_group_01", profile_name: "Mode Deterministik", provider: "deterministic", model_name: "deterministic", base_url: "", timeout_sec: 15, max_daily_calls: 0, calls_today: 0, role: "standby", is_system_default: true, has_api_key: false, api_key_source: "none", api_key_masked: "", last_test_ok: true, last_test_at: "2026-12-20T00:00:00Z", last_test_latency_ms: 0, last_test_message: "Siap", updated_by: "system", updated_at: "2026-12-20T00:00:00Z" },
        ];
        const primary = fx.adminLlmProfiles.find((p) => p.role === "primary");
        const fallback = fx.adminLlmProfiles.find((p) => p.role === "fallback");
        const det = fx.adminLlmProfiles.find((p) => p.is_system_default);
        const chain = [];
        if (primary) chain.push({ role: "primary", profile_id: primary.profile_id, profile_name: primary.profile_name, provider: primary.provider, model_name: primary.model_name });
        if (fallback && fallback.profile_id !== primary?.profile_id) chain.push({ role: "fallback", profile_id: fallback.profile_id, profile_name: fallback.profile_name, provider: fallback.provider, model_name: fallback.model_name });
        if (det && chain.every((c) => c.profile_id !== det.profile_id)) chain.push({ role: "deterministic", profile_id: det.profile_id, profile_name: det.profile_name, provider: "deterministic", model_name: "deterministic" });
        return reply(200, { company_id: "induk_group_01", chain, profiles: fx.adminLlmProfiles });
      }
      if (pathname === "/api/v1/admin/llm-profiles" && req.method === "POST") {
        const pid = `p_${Date.now()}`;
        const created = { profile_id: pid, company_id: "induk_group_01", calls_today: 0, is_system_default: false, has_api_key: Boolean(body.api_key), api_key_source: body.api_key ? "database" : "none", api_key_masked: body.api_key ? "****" : "", last_test_ok: null, last_test_at: null, last_test_latency_ms: null, last_test_message: "", updated_by: "admin", updated_at: "2026-12-20T00:00:00Z", ...body };
        fx.adminLlmProfiles.push(created);
        return reply(200, { profile: created });
      }
      if (/^\/api\/v1\/admin\/llm-profiles\/[^/]+\/test$/.test(pathname) && req.method === "POST") {
        const pid = pathname.split("/")[5];
        const target = (fx.adminLlmProfiles || []).find((p) => p.profile_id === pid);
        if (target) {
          target.last_test_ok = true;
          target.last_test_latency_ms = 142;
          target.last_test_at = "2026-12-20T01:00:00Z";
          target.last_test_message = "Koneksi penyedia LLM terverifikasi.";
        }
        return reply(200, { profile_id: pid, ok: true, provider: target?.provider || "gemini", model_name: target?.model_name || "gemini-2.5-flash-lite", latency_ms: 142, message: "Koneksi penyedia LLM terverifikasi dengan fallback deterministik siaga.", tested_at: "2026-12-20T01:00:00Z" });
      }
      if (/^\/api\/v1\/admin\/llm-profiles\/[^/]+$/.test(pathname) && req.method === "PATCH") {
        const pid = pathname.split("/")[5];
        const target = (fx.adminLlmProfiles || []).find((p) => p.profile_id === pid);
        if (!target) return reply(404, { detail: "Not found" });
        Object.assign(target, body);
        return reply(200, { profile: target });
      }
      if (/^\/api\/v1\/admin\/llm-profiles\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const pid = pathname.split("/")[5];
        fx.adminLlmProfiles = (fx.adminLlmProfiles || []).filter((p) => p.profile_id !== pid);
        return reply(200, { deleted: true, profile_id: pid });
      }
      if (pathname === "/api/v1/admin/llm-profiles/reset-deterministic" && req.method === "POST") {
        for (const p of fx.adminLlmProfiles || []) p.role = p.is_system_default ? "primary" : "standby";
        return reply(200, { company_id: "induk_group_01", chain: [{ role: "primary", profile_id: "p_det", profile_name: "Mode Deterministik", provider: "deterministic", model_name: "deterministic" }], profiles: fx.adminLlmProfiles || [] });
      }
      if (/^\/api\/v1\/alerts\/rules\/[^/]+\/[^/]+\/clone$/.test(pathname) && req.method === "POST") {
        return reply(200, { company_id: "induk_group_01", source_entity_id: "unit_01", cloned_to: body.target_entity_ids || [], count: (body.target_entity_ids || []).length, updated_by: "admin", updated_at: "2026-12-20T01:00:00Z" });
      }
      if (/^\/api\/v1\/alerts\/rules\/[^/]+\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        return reply(200, { company_id: "induk_group_01", entity_id: pathname.split("/")[6], is_customized: false, can_edit: true, rules: fx.alertRules || [], wa_binding: fx.waBinding });
      }
      if (pathname === "/api/v1/admin/audit-logs" && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", logs: [] });
      }
      if (pathname === "/api/v1/admin/llm-config" && req.method === "GET") {
        return reply(200, fx.adminLlm);
      }
      if (pathname === "/api/v1/admin/llm-config" && req.method === "PUT") {
        fx.adminLlm = {
          ...fx.adminLlm,
          provider: body.provider,
          model_name: body.model_name || fx.adminLlm.model_name,
          base_url: body.base_url ?? fx.adminLlm.base_url,
          timeout_sec: body.timeout_sec ?? fx.adminLlm.timeout_sec,
          max_daily_calls: body.max_daily_calls ?? fx.adminLlm.max_daily_calls,
          has_api_key: body.clear_api_key ? false : Boolean(body.api_key || fx.adminLlm.has_api_key),
        };
        return reply(200, fx.adminLlm);
      }
      if (pathname === "/api/v1/admin/llm-config/test" && req.method === "POST") {
        return reply(200, { ok: true, provider: body.provider || fx.adminLlm.provider, model_name: body.model_name || fx.adminLlm.model_name, latency_ms: 142, message: "Koneksi penyedia LLM terverifikasi dengan fallback deterministik siaga." });
      }
      if (pathname === "/api/v1/assistant/chat" && req.method === "POST") {
        fx.assistantRequests = (fx.assistantRequests || 0) + 1;
        fx.lastAssistantBody = body;
        const msg = String(body.message || "");
        if (msg.includes("__429__")) {
          return reply(429, { detail: "Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai." });
        }
        if (msg.includes("__DELAY__")) {
          await new Promise((r) => setTimeout(r, 650));
        }
        return reply(200, {
          reply_text: `Ringkasan untuk ${body.entity_id} (${body.period_id}): Laba usaha tercatat Rp 282.400.000 (+6,6% BvA).`,
          llm_mode: "deterministic",
          graph_used: "investigation_graph",
          tools_called: [
            "get_financial_statement_summary",
            "get_variance_findings",
            "get_account_drilldown_lines",
            "get_cash_and_payables_status",
            "get_ar_and_bank_recon_status",
            "get_entity_context_packet",
            "compute_financial_metrics",
            "compare_entities_metrics",
            "get_multi_period_trend",
            "search_company_knowledge",
          ],
          citations: [
            {
              tool: "get_financial_statement_summary",
              entity_id: body.entity_id,
              period_id: body.period_id,
              label: "Laba usaha Rp 282.400.000",
              source_sha256: "a1b2c3d4e5f67890",
            },
            {
              tool: "compare_entities_metrics",
              entity_id: body.entity_id,
              period_id: body.period_id,
              label: "Perbandingan margin usaha antarunit",
              source_sha256: "ff00112233445566",
            },
            {
              tool: "search_company_knowledge",
              entity_id: body.entity_id,
              period_id: body.period_id,
              label: "SOP Tutup Buku Bulanan",
              source_sha256: "1234567890abcdef",
            },
          ],
          entities_analyzed: [body.entity_id],
          source_sha256: "a1b2c3d4e5f67890",
          audit_status: "verified",
          entity_id: body.entity_id,
          period_id: body.period_id,
          blocked: false,
          security_category: null,
          memory_turns_count: fx.assistantRequests,
        });
      }
      if (pathname === "/api/v1/analysis/investigate" && req.method === "POST") {
        await new Promise((r) => setTimeout(r, 120));
        return reply(200, {
          summary_text: `Penelusuran selesai untuk ${body.entity_id} periode ${body.period_id}: beban operasional naik Rp 43.000.000 (+8,1% BvA), tetapi tertutup kenaikan pendapatan Rp 80.000.000.`,
          findings_used: [
            { section_key: "Laba_Rugi", label: "Pendapatan usaha", value_idr: "1480000000.00", delta_idr: "80000000.00", delta_pct: "5.71", explanation: "Kenaikan volume katering akhir tahun." },
            { section_key: "Laba_Rugi", label: "Beban operasional (OpEx)", value_idr: "576000000.00", delta_idr: "43000000.00", delta_pct: "8.07", explanation: "Lembur gerai dan biaya distribusi meningkat." },
          ],
          tools_called: [
            "get_financial_statement_summary",
            "get_entity_context_packet",
            "compute_financial_metrics",
          ],
          source_sha256: "deadbeef12345678",
          llm_mode: "deterministic",
          audit_status: "verified",
          entity_id: body.entity_id,
          period_id: body.period_id,
          cycle: body.cycle,
        });
      }
      if (/^\/api\/v1\/work\/[^/]+\/[^/]+\/context-notes$/.test(pathname) && req.method === "GET") {
        const parts = pathname.split("/");
        const entId = decodeURIComponent(parts[5]);
        fx.entityContextNotes = fx.entityContextNotes || [
          {
            note_id: "note_1",
            company_id: "induk_group_01",
            entity_id: "unit_01",
            period_id: "2026-12",
            note_type: "operational",
            content: "Penutupan parsial dapur utama selama 2 hari untuk perawatan alat.",
            is_active: true,
            created_by: "analis_uji",
            updated_by: "analis_uji",
            created_at: "2026-12-10T08:00:00Z",
            updated_at: "2026-12-10T08:00:00Z",
          },
        ];
        return reply(200, {
          company_id: "induk_group_01",
          entity_id: entId,
          notes: fx.entityContextNotes.filter((n) => n.entity_id === entId),
        });
      }
      if (/^\/api\/v1\/work\/[^/]+\/[^/]+\/context-notes$/.test(pathname) && req.method === "POST") {
        const parts = pathname.split("/");
        const entId = decodeURIComponent(parts[5]);
        fx.entityContextNotes = fx.entityContextNotes || [];
        const created = {
          note_id: `note_${Date.now()}`,
          company_id: "induk_group_01",
          entity_id: entId,
          period_id: body.period_id ?? null,
          note_type: body.note_type || "operational",
          content: body.content,
          is_active: body.is_active !== false,
          created_by: "analis_uji",
          updated_by: "analis_uji",
          created_at: "2026-12-15T08:00:00Z",
          updated_at: "2026-12-15T08:00:00Z",
        };
        fx.entityContextNotes.unshift(created);
        return reply(200, { note: created });
      }
      if (/^\/api\/v1\/work\/[^/]+\/[^/]+\/context-notes\/[^/]+$/.test(pathname) && req.method === "PUT") {
        const nid = decodeURIComponent(pathname.split("/").pop());
        const target = (fx.entityContextNotes || []).find((n) => n.note_id === nid);
        if (!target) return reply(404, { detail: "Catatan tidak ditemukan." });
        if (body.note_type !== undefined && body.note_type !== null) target.note_type = body.note_type;
        if (body.content !== undefined && body.content !== null) target.content = body.content;
        if (body.period_id !== undefined) target.period_id = body.period_id;
        target.updated_at = "2026-12-15T09:00:00Z";
        return reply(200, { note: target });
      }
      if (/^\/api\/v1\/work\/[^/]+\/[^/]+\/context-notes\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const nid = decodeURIComponent(pathname.split("/").pop());
        fx.entityContextNotes = (fx.entityContextNotes || []).filter((n) => n.note_id !== nid);
        return reply(200, { deleted: true, note_id: nid });
      }
      if (pathname === "/api/v1/admin/context" && req.method === "GET") {
        fx.adminContextEntries = fx.adminContextEntries || [
          {
            entry_id: "ctx_1",
            company_id: "induk_group_01",
            category: "policy",
            title: "Batas Aman Kas Grup",
            content: "Saldo kas likuid minimum setara 14 hari pengeluaran puncak.",
            sort_order: 10,
            is_active: true,
            updated_by: "admin",
            created_at: "2026-12-01T08:00:00Z",
            updated_at: "2026-12-01T08:00:00Z",
          },
        ];
        return reply(200, { company_id: "induk_group_01", entries: fx.adminContextEntries });
      }
      if (pathname === "/api/v1/admin/context" && req.method === "POST") {
        fx.adminContextEntries = fx.adminContextEntries || [];
        const created = {
          entry_id: `ctx_${Date.now()}`,
          company_id: "induk_group_01",
          category: body.category || "company_profile",
          title: body.title,
          content: body.content,
          sort_order: body.sort_order ?? 100,
          is_active: body.is_active !== false,
          updated_by: "admin",
          created_at: "2026-12-15T08:00:00Z",
          updated_at: "2026-12-15T08:00:00Z",
        };
        fx.adminContextEntries.push(created);
        return reply(200, { entry: created });
      }
      if (/^\/api\/v1\/admin\/context\/[^/]+$/.test(pathname) && req.method === "PUT") {
        const id = decodeURIComponent(pathname.split("/").pop());
        const target = (fx.adminContextEntries || []).find((e) => e.entry_id === id);
        if (!target) return reply(404, { detail: "Entri konteks tidak ditemukan." });
        Object.assign(target, body, { updated_at: "2026-12-15T09:00:00Z" });
        return reply(200, { entry: target });
      }
      if (/^\/api\/v1\/admin\/context\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const id = decodeURIComponent(pathname.split("/").pop());
        fx.adminContextEntries = (fx.adminContextEntries || []).filter((e) => e.entry_id !== id);
        return reply(200, { deleted: true, entry_id: id });
      }
      if (pathname === "/api/v1/admin/knowledge-docs" && req.method === "GET") {
        fx.adminKnowledgeDocs = fx.adminKnowledgeDocs || [
          {
            doc_id: "kdoc_1",
            company_id: "induk_group_01",
            entity_id: null,
            title: "Kebijakan Tutup Buku Grup",
            doc_type: "policy",
            source_ref: "SK-FIN-2026-01",
            chunk_count: 3,
            is_active: true,
            created_by: "admin",
            updated_by: "admin",
            created_at: "2026-12-10T08:00:00Z",
            updated_at: "2026-12-10T08:00:00Z",
          },
        ];
        const dt = urlObj.searchParams.get("doc_type") || "";
        const ent = urlObj.searchParams.get("entity_id") || "";
        const items = fx.adminKnowledgeDocs.filter((d) => (!dt || d.doc_type === dt) && (!ent || d.entity_id === ent));
        return reply(200, { items });
      }
      if (pathname === "/api/v1/admin/knowledge-docs" && req.method === "POST") {
        fx.adminKnowledgeDocs = fx.adminKnowledgeDocs || [];
        const created = {
          doc_id: `kdoc_${Date.now()}`,
          company_id: "induk_group_01",
          entity_id: body.entity_id || null,
          title: body.title,
          doc_type: body.doc_type || "sop",
          source_ref: body.source_ref || "",
          chunk_count: 2,
          is_active: true,
          created_by: "admin",
          updated_by: "admin",
          created_at: "2026-12-20T08:00:00Z",
          updated_at: "2026-12-20T08:00:00Z",
        };
        fx.adminKnowledgeDocs.unshift(created);
        return reply(200, { doc: created, chunk_count: 2 });
      }
      if (/^\/api\/v1\/admin\/knowledge-docs\/[^/]+$/.test(pathname) && req.method === "DELETE") {
        const docId = decodeURIComponent(pathname.split("/").pop());
        fx.adminKnowledgeDocs = (fx.adminKnowledgeDocs || []).filter((d) => d.doc_id !== docId);
        return reply(200, { deleted: true, doc_id: docId });
      }
      if (pathname === "/api/v1/admin/semantic-metrics" && req.method === "GET") {
        return reply(200, {
          version: "1.0.0",
          metrics: [
            {
              key: "net_margin_pct",
              label: "Margin Laba Bersih",
              group_account_codes: ["GRP-NI", "GRP-4100"],
              formula: "(GRP-NI / GRP-4100) * 100",
              unit: "%",
              higher_is_better: true,
              synonyms: ["NPM", "margin bersih", "laba bersih persen"],
            },
            {
              key: "ebit_idr",
              label: "Laba Usaha (EBIT)",
              group_account_codes: ["GRP-EBIT"],
              formula: "GRP-GP - GRP-6100",
              unit: "IDR",
              higher_is_better: true,
              synonyms: ["EBIT", "laba operasional"],
            },
          ],
        });
      }
      if (pathname === "/api/v1/admin/llm-traces" && req.method === "GET") {
        return reply(200, {
          company_id: "induk_group_01",
          quota: { timezone: "WIB", used_today: 18, daily_limit: 250, remaining: 232, allowed: true },
          summary: { total_traces: 2, audit_pass_rate_pct: 100.0, fallback_rate_pct: 50.0, avg_latency_ms: 215.5 },
          traces: [
            {
              trace_id: "tr_1",
              company_id: "induk_group_01",
              entity_id: "unit_01",
              channel: "web_assistant",
              provider: "gemini",
              model_name: "gemini-2.5-flash-lite",
              graph_name: "investigation_graph",
              latency_ms: 340,
              prompt_tokens_est: 420,
              completion_tokens_est: 180,
              audit_passed: true,
              fallback_used: false,
              error_code: "",
              source_sha256: "a1b2c3d4",
              created_at: "2026-12-20T09:00:00Z",
              steps: [
                {
                  step_index: 1,
                  node: "tool_exec",
                  tool_name: "compare_entities_metrics",
                  entity_id: "unit_01",
                  latency_ms: 145,
                  status: "ok",
                  error_code: "",
                },
                {
                  step_index: 2,
                  node: "tool_exec",
                  tool_name: "search_company_knowledge",
                  entity_id: "induk_group_01",
                  latency_ms: 82,
                  status: "ok",
                  error_code: "",
                },
              ],
            },
            {
              trace_id: "tr_2",
              company_id: "induk_group_01",
              entity_id: "unit_01",
              channel: "web_investigate",
              provider: "deterministic",
              model_name: "deterministic",
              graph_name: "investigation_graph",
              latency_ms: 91,
              prompt_tokens_est: 0,
              completion_tokens_est: 120,
              audit_passed: true,
              fallback_used: true,
              error_code: "timeout_fallback",
              source_sha256: "deadbeef",
              created_at: "2026-12-20T08:45:00Z",
              steps: [],
            },
          ],
        });
      }
      if (pathname.endsWith("/invoice-drafts") && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", pending_count: 0, drafts: [] });
      }
      if (pathname.endsWith("/ar") && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", as_of: "2026-12-31", summary: { total_open_ar_idr: "0.00", total_overdue_ar_idr: "0.00", open_count: 0, buckets: [] }, invoices: [] });
      }
      if (pathname === "/api/v1/trends/earnings-supplement.xlsx" && req.method === "GET") {
        res.writeHead(200, {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="suplemen_tren.xlsx"',
        });
        res.end(Buffer.from("PK-mock-xlsx"));
        return;
      }
      if (pathname === "/api/v1/trends/earnings-supplement" && req.method === "GET") {
        fx.trendsRequests = (fx.trendsRequests || 0) + 1;
        const entId = urlObj.searchParams.get("entity_id") || "unit_01";
        const cycle = urlObj.searchParams.get("cycle") || "monthly";
        const periodId = urlObj.searchParams.get("period_id") || "2026-12";
        const rangeMonths = Number(urlObj.searchParams.get("range_months") || "6");
        const metric = urlObj.searchParams.get("metric") || "revenue";
        const bridgeMode = urlObj.searchParams.get("bridge_mode") || "span";
        const metricLabels = {
          revenue: "Pendapatan Bersih",
          gross_profit: "Laba Kotor",
          cogs: "Harga Pokok Penjualan",
          opex: "Beban Operasional",
          ebitda: "EBITDA",
          ebit: "Laba Usaha",
          net_income: "Laba Bersih",
          ocf: "Arus Kas Operasi",
          fcf: "Arus Kas Bebas",
          cash: "Kas & Setara Kas",
          total_assets: "Total Aset",
          ar: "Piutang Usaha (AR)",
          inventory: "Persediaan",
          ap: "Utang Usaha (AP)",
          total_liabilities: "Total Liabilitas",
          total_equity: "Total Ekuitas",
        };
        const metricGroups = {
          revenue: "laba_rugi", gross_profit: "laba_rugi", cogs: "laba_rugi", opex: "laba_rugi", ebitda: "laba_rugi", ebit: "laba_rugi", net_income: "laba_rugi",
          ocf: "arus_kas", fcf: "arus_kas", cash: "arus_kas",
          total_assets: "neraca", ar: "neraca", inventory: "neraca", ap: "neraca", total_liabilities: "neraca", total_equity: "neraca",
        };
        const lowerIsBetter = new Set(["cogs", "opex", "ap", "total_liabilities"]);
        const metricGroup = metricGroups[metric] || "laba_rugi";
        const higherBetter = !lowerIsBetter.has(metric);
        const scale = metric === "revenue" ? 1 : metric === "total_assets" ? 1.7 : metric === "cash" ? 0.46 : metric === "ebitda" ? 0.25 : metric === "ebit" ? 0.19 : 0.16;
        const labels = cycle === "quarterly"
          ? ["Q1 2026", "Q2 2026", "Q3 2026", "Q4 2026"]
          : cycle === "annual"
            ? ["FY 2024", "FY 2025", "FY 2026"]
            : rangeMonths === 12
              ? ["Jan 26", "Feb 26", "Mar 26", "Apr 26", "Mei 26", "Jun 26", "Jul 26", "Agt 26", "Sep 26", "Okt 26", "Nov 26", "Des 26"]
              : rangeMonths === 3
                ? ["Okt 26", "Nov 26", "Des 26"]
                : ["Jul 26", "Agt 26", "Sep 26", "Okt 26", "Nov 26", "Des 26"];
        const startMonth = cycle === "monthly" ? (rangeMonths === 12 ? 1 : rangeMonths === 3 ? 10 : 7) : 1;
        const pids = labels.map((_, idx) => `${periodId.slice(0, 4)}-${String(Math.min(12, startMonth + idx)).padStart(2, "0")}`);
        const baseSeq = labels.map((_, idx) => Math.round((1250000000 + idx * 42000000) * scale));
        const segA = baseSeq.map((v) => Math.round(v * 0.62));
        const segB = baseSeq.map((v, i) => v - segA[i]);
        const startVal = baseSeq[0] || 0;
        const endVal = baseSeq[baseSeq.length - 1] || 0;
        const deltaVal = endVal - startVal;
        const f1 = Math.round(deltaVal * 0.55);
        const f2 = Math.round(deltaVal * 0.3);
        const f3 = deltaVal - f1 - f2;
        const isBranch = entId === "unit_01_cabang_a";
        const isSingleSeg = metric === "inventory";
        const metricAvailable = !(isBranch && metricGroup === "neraca");
        return reply(200, {
          company_id: urlObj.searchParams.get("company_id") || "induk_group_01",
          entity_id: entId,
          entity_name: isBranch ? "Cabang Kemang" : "Unit 01 Kuliner dan Restoran",
          entity_level: isBranch ? "branch" : "unit",
          reporting_scope: isBranch ? "pnl_cash_only" : "full_5_fat",
          cycle,
          period_id: periodId,
          range_months: rangeMonths,
          metric,
          metric_label: metricLabels[metric] || "Pendapatan Bersih",
          metric_group: metricGroup,
          higher_better: higherBetter,
          metric_available: metricAvailable,
          metric_unavailable_reason: metricAvailable ? null : "Pos Neraca dikonsolidasikan pada Unit Induk karena cabang ini bercakupan Laba Rugi dan Kas.",
          bridge_mode: bridgeMode,
          source_sha256: "abc12345def67890",
          tie_out: { passed_count: 6, total_count: 6, is_balanced: true, diff_idr: "0.00" },
          period_labels: labels,
          period_ids: pids,
          totals_idr: baseSeq.map((v) => v.toFixed(2)),
          span_change_idr: deltaVal.toFixed(2),
          span_change_pct: startVal ? ((deltaVal / startVal) * 100).toFixed(2) : null,
          segment_type_label: isBranch || isSingleSeg ? "Pos Akun" : "Cabang",
          segments: isSingleSeg
            ? [
                {
                  key: "seg_only",
                  label: "Persediaan Bahan Baku",
                  tag: "Tunggal",
                  entity_id: entId,
                  drilldown_account_key: "GRP-1130",
                  values_idr: baseSeq.map((v) => v.toFixed(2)),
                  share_latest_pct: "100.00",
                  overhead_ratio_pct: null,
                  prior_change_pct: "2.10",
                  yoy_change_pct: null,
                  span_change_pct: "9.40",
                  is_elimination: false,
                },
              ]
            : [
                {
                  key: "seg_a",
                  label: isBranch ? "Penjualan Gerai" : "Cabang Kemang",
                  tag: "Utama",
                  entity_id: entId,
                  drilldown_account_key: "GRP-4100",
                  values_idr: segA.map((v) => v.toFixed(2)),
                  share_latest_pct: "62.00",
                  overhead_ratio_pct: "14.20",
                  prior_change_pct: "4.10",
                  yoy_change_pct: null,
                  span_change_pct: "11.50",
                  is_elimination: false,
                },
                {
                  key: "seg_b",
                  label: isBranch ? "Katering Eksternal" : "Cabang Menteng",
                  tag: "Tumbuh",
                  entity_id: entId,
                  drilldown_account_key: "GRP-4100",
                  values_idr: segB.map((v) => v.toFixed(2)),
                  share_latest_pct: "38.00",
                  overhead_ratio_pct: "16.80",
                  prior_change_pct: "-1.20",
                  yoy_change_pct: "8.40",
                  span_change_pct: "6.20",
                  is_elimination: false,
                },
              ],
          totals_row: {
            label: "Total",
            values_idr: baseSeq.map((v) => v.toFixed(2)),
            overhead_ratio_pct: "15.19",
            prior_change_pct: "2.05",
            yoy_change_pct: "8.40",
            span_change_pct: startVal ? ((deltaVal / startVal) * 100).toFixed(2) : null,
          },
          bridge: {
            start_label: labels[0] || "Awal",
            end_label: labels[labels.length - 1] || "Akhir",
            start_idr: startVal.toFixed(2),
            end_idr: endVal.toFixed(2),
            net_delta_idr: deltaVal.toFixed(2),
            tie_out_diff_idr: "0.00",
            available: true,
            unavailable_reason: null,
            factors: [
              { key: "vol", label: "Volume Transaksi", delta_idr: f1.toFixed(2), detail: "Peningkatan pesanan katering korporat.", entity_id: entId, drilldown_account_key: "GRP-4100", is_other: false },
              { key: "price", label: "Harga dan Bauran", delta_idr: f2.toFixed(2), detail: "Peningkatan porsi menu margin tinggi.", entity_id: entId, drilldown_account_key: "GRP-4100", is_other: false },
              { key: "other", label: "Lainnya", delta_idr: f3.toFixed(2), detail: "Penyesuaian pembulatan dan pos kecil.", entity_id: entId, drilldown_account_key: "GRP-4100", is_other: true },
            ],
          },
          balance_3p: isBranch
            ? { available: false, unavailable_reason: "Neraca 3 periode dikonsolidasikan pada Unit Induk karena cabang ini bercakupan Laba Rugi dan Kas.", labels: [], period_ids: [], rows: [] }
            : {
                available: true,
                unavailable_reason: null,
                labels: ["Okt 2026", "Nov 2026", "Des 2026"],
                period_ids: ["2026-10", "2026-11", "2026-12"],
                rows: [
                  { code: "GRP-1110", label: "Kas dan Setara Kas", values_idr: ["620000000.00", "650000000.00", "685400000.00"], delta_3p_pct: "10.55", higher_better: true, is_total: false },
                  { code: "GRP-1000", label: "Total Aset", values_idr: ["2410000000.00", "2450000000.00", "2520000000.00"], delta_3p_pct: "4.56", higher_better: true, is_total: true },
                ],
              },
          liquidity_ratios: [
            { key: "cash_runway", label: "Ketahanan Kas", subtitle: "Cakupan biaya operasional harian", value_display: "42 hari", status_label: "Aman", status_tone: "ok" },
            { key: "current_ratio", label: "Rasio Lancar", subtitle: "Aset lancar dibanding liabilitas lancar", value_display: "2,15x", status_label: "Sehat", status_tone: "ok" },
            { key: "ocf_to_ebitda", label: "Konversi Kas Operasi", subtitle: "OCF dibanding EBITDA", value_display: "0,78x", status_label: "Baik", status_tone: "blue" },
            { key: "debt_to_equity", label: "Utang terhadap Ekuitas", subtitle: "Leverage neraca akhir periode", value_display: "0,34x", status_label: "Rendah", status_tone: "ok" },
          ],
          analyst_tables: fx.work.report.analyst_tables,
        });
      }
      if (pathname.endsWith("/drilldown") && req.method === "GET") {
        fx.lastDrilldownUrl = pathname;
        const parts = pathname.split("/");
        const pidFromPath = decodeURIComponent(parts[7] || "2026-12");
        const accountKey = urlObj.searchParams.get("account_key") || "GRP-4100";
        return reply(200, {
          company_id: "induk_group_01",
          entity_id: "unit_01",
          cycle: "monthly",
          period_id: pidFromPath,
          account_key: accountKey,
          group_codes: [accountKey],
          summary: {
            ledger_actual_idr: "1480000000.00",
            budget_idr: "1400000000.00",
            variance_idr: "80000000.00",
            reconciled: true,
            reconciliation_diff_idr: "0.00",
            line_count: 1,
          },
          variance_bridge: [
            { label: "Efek Volume", amount_idr: "52000000.00" },
            { label: "Efek Harga dan Bauran", amount_idr: "28000000.00" },
          ],
          lines: [
            {
              txn_date: "2026-12-20",
              doc_ref: "JRN-2026-019",
              description: "Penjualan katering korporat Desember",
              counterparty: "PT Klien Nusantara",
              amount_idr: "1480000000.00",
              unit_volume: "1",
              unit_price_idr: "1480000000.00",
              source_type: "journal",
            },
          ],
        });
      }
      if (pathname.endsWith("/bank-recon") && req.method === "GET") {
        return reply(200, { company_id: "induk_group_01", entity_id: "unit_01", summary: { book_cash_idr: "685400000.00", bank_balance_idr: null, variance_idr: null, total_lines: 0, matched_count: 0, unmatched_count: 0 }, lines: [] });
      }
      return reply(404, { detail: "Rute uji tidak ditemukan." });
    }

    const rel = pathname === "/" ? "index.html" : pathname.slice(1);
    const filePath = path.join(DIST, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    const ct = filePath.endsWith(".js")
      ? "application/javascript"
      : filePath.endsWith(".css")
        ? "text/css"
        : "text/html";
    res.writeHead(200, { "Content-Type": ct });
    res.end(fs.readFileSync(filePath));
  });

  await new Promise((res) => server.listen(0, "127.0.0.1", res));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const cdpPort = 9450 + Math.floor(Math.random() * 400);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "vf-ui-test-"));
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    const targets = await waitPort(cdpPort);
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const waitMs = (ms) => new Promise((r) => setTimeout(r, ms));

    const checkLayout = async () =>
      cdp.evalJS(`
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        const small = [];
        for (const el of document.querySelectorAll("button, a[href], select, input[type='text'], input[type='password'], input[type='number'], input[type='date']")) {
          const st = getComputedStyle(el);
          if (st.display === "none" || st.visibility === "hidden" || el.offsetParent === null) continue;
          if (el.classList.contains("skip-link")) continue;
          if (el.classList.contains("kpi-back-icon-btn") || el.classList.contains("kpi-back-opt")) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.height < 43.5 || r.width < 43.5) {
            small.push({ tag: el.tagName, id: el.id, text: (el.innerText || "").slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
          }
        }
        return { overflow, small, h1: document.querySelectorAll("h1").length };
      `);

    // 1. Desktop 1440x900: Login flow + full 3 workspaces + 6 chapters + 409 conflict + versus coloring + PDF gate
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.navigate", { url: origin });
    await waitMs(350);

    // Pastikan halaman masuk lebar penuh putih (#FFFFFF) tanpa celah kiri-kanan dan kartu glassy
    const loginVisualCheck = await cdp.evalJS(`
      const page = document.querySelector("main.login-page");
      const card = document.querySelector(".login-card");
      const pageRect = page ? page.getBoundingClientRect() : null;
      const pageStyle = page ? getComputedStyle(page) : null;
      const cardStyle = card ? getComputedStyle(card) : null;
      const bf = cardStyle ? (cardStyle.backdropFilter || cardStyle.webkitBackdropFilter || "") : "";
      return {
        fullWidth: Boolean(pageRect && Math.abs(pageRect.width - window.innerWidth) <= 1),
        whiteBg: pageStyle?.backgroundColor === "rgb(255, 255, 255)",
        glassyBlur: bf.includes("blur("),
        glassyAlpha: Boolean(cardStyle?.backgroundColor.startsWith("rgba(255, 255, 255,")),
      };
    `);
    assert.deepEqual(
      loginVisualCheck,
      { fullWidth: true, whiteBg: true, glassyBlur: true, glassyAlpha: true },
      "Halaman masuk wajib satu warna putih penuh selebar layar dengan kartu kaca buram (glassy)",
    );

    // Wrong password -> 401
    await cdp.evalJS(`
      document.getElementById("inp-username").value = "analis_uji";
      document.getElementById("inp-password").value = "salah123";
      document.getElementById("btn-login-submit").click();
    `);
    await waitMs(250);
    const loginErr = await cdp.evalJS(`return document.body.innerText.includes("kata sandi salah");`);
    assert.equal(loginErr, true, "Galat login 401 harus tampil");

    // Valid login
    await cdp.evalJS(`
      document.getElementById("inp-username").value = "analis_uji";
      document.getElementById("inp-password").value = "rahasia123";
      document.getElementById("btn-login-submit").click();
    `);
    await waitMs(450);

    const storageClean = await cdp.evalJS(`return localStorage.length === 0 && sessionStorage.length === 0;`);
    assert.equal(storageClean, true, "Token tidak boleh disimpan di localStorage/sessionStorage");

    // Verify Monitoring (Ruang 1): Opsi B 60:40, diksi batas aman kas 14 hari, kartu KPI persen saja tanpa nominal delta kedua
    const monOk = await cdp.evalJS(`
      const txt = document.querySelector("main").innerText;
      const noSidebar = document.querySelector("aside.nav-rail") === null;
      const noEntityDropdown = document.getElementById("ctx-entity") === null;
      const noCycleInMon = document.querySelector("[data-ctx-cycle]") === null && document.getElementById("ctx-period") === null && document.getElementById("btn-pdf-ya") === null;
      const hasUnitPopoverBtn = Boolean(document.getElementById("btn-unit-popover"));
      const noUnitButtonInPulse = document.querySelector("[data-mon-unit]") === null && document.querySelectorAll(".unit-pulse-card").length === 2;
      const kpiFoots = Array.from(document.querySelectorAll(".kpi-foot")).map((el) => el.innerText);
      const kpiPctOnly = kpiFoots.length === 4 && kpiFoots.every((f) => f.includes("%") && !f.includes("Rp "));
      const noRepetitiveHint = !txt.includes("Buka rincian") && !txt.includes("Buka laci rincian");
      const heroRect = document.querySelector(".kpi-hero-card")?.getBoundingClientRect();
      const stackRect = document.querySelector(".kpi-compact-stack")?.getBoundingClientRect();
      const split6040Ok = Boolean(heroRect && stackRect && heroRect.width > stackRect.width * 1.35);
      const heroNumColor = getComputedStyle(document.querySelector(".kpi-hero-num")).color;
      const heroNumWeight = getComputedStyle(document.querySelector(".kpi-hero-num")).fontWeight;
      const heroFootColor = getComputedStyle(document.querySelector(".kpi-hero-foot")).color;
      const compactValColor = getComputedStyle(document.querySelector(".kpi-compact-val")).color;
      const navBg = getComputedStyle(document.querySelector("header.focus-nav")).backgroundColor;
      const logoutColor = getComputedStyle(document.getElementById("btn-logout")).color;
      const cardRadius = getComputedStyle(document.querySelector(".card")).borderRadius;
      const inputRadius = getComputedStyle(document.querySelector(".field input, .field select")).borderRadius;
      const contrastOk =
        heroNumColor === "rgb(255, 255, 255)" &&
        heroNumWeight === "500" &&
        heroFootColor === "rgb(199, 212, 242)" &&
        compactValColor === "rgb(28, 27, 41)" &&
        navBg === "rgb(20, 29, 46)" &&
        logoutColor === "rgb(255, 255, 255)" &&
        cardRadius === "16px" &&
        inputRadius === "12px";
      const dictionClean = txt.includes("di atas batas aman kas") && txt.includes("Tren Saldo Kas Mingguan") && !txt.includes("lantai 14 hari") && !txt.includes("Bagaimana ");
      return {
        contentOk: txt.includes("Rp 685.400.000") && txt.includes("PT Pangan Nusantara") && Boolean(document.querySelector("svg.chart-svg")),
        noSidebar,
        noEntityDropdown,
        noCycleInMon,
        hasUnitPopoverBtn,
        noUnitButtonInPulse,
        kpiPctOnly,
        noRepetitiveHint,
        split6040Ok,
        contrastOk,
        dictionClean
      };
    `);
    assert.deepEqual(monOk, { contentOk: true, noSidebar: true, noEntityDropdown: true, noCycleInMon: true, hasUnitPopoverBtn: true, noUnitButtonInPulse: true, kpiPctOnly: true, noRepetitiveHint: true, split6040Ok: true, contrastOk: true, dictionClean: true });

    // Uji tombol grafik Bulanan di Monitoring Harian
    await cdp.evalJS(`document.getElementById("btn-cf-monthly").click();`);
    await waitMs(150);
    const monMonthlyChartOk = await cdp.evalJS(`
      const pressed = document.getElementById("btn-cf-monthly")?.getAttribute("aria-pressed") === "true";
      const txt = document.querySelector("main").innerText;
      return pressed && txt.includes("Tren Saldo Kas Bulanan") && txt.includes("Nov 2026") && txt.includes("Des 2026");
    `);
    assert.equal(monMonthlyChartOk, true, "Mode grafik Bulanan di Monitoring Kas wajib tampil dan berfungsi");

    // Uji Kartu KPI Interaktif Hibrida: 3D flip rotateX in-place kiri (Opsi B Rel Ikon Kanan, tinggi penuh, nol judul, 1 kolom lega), nol ikon tukar, popover + swap kanan, zero badge wrap 3 viewport, persistensi localStorage & reset
    const heroFlipCheck = await cdp.evalJS(`
      const noSwapIcons = document.querySelectorAll(".kpi-swap-pill, .kpi-swap-ico-wrap, .kpi-swap-ico").length === 0;
      const noBackTitleText = !document.body.innerHTML.includes("Pilih Metrik Utama") && document.querySelector(".kpi-back-head") === null;
      const cssHasRotateX = Array.from(document.styleSheets).some((ss) => {
        try {
          return Array.from(ss.cssRules).some((r) => r.cssText.includes("rotateX(180deg)"));
        } catch {
          return false;
        }
      });
      const sceneBefore = document.querySelector(".hero-flip-scene");
      const innerBefore = document.querySelector("[data-kpi-hero-inner]");
      const heightBefore = Math.round(sceneBefore.getBoundingClientRect().height);
      document.querySelector('[data-kpi-slot="0"]').click();
      const heightAfter = Math.round(sceneBefore.getBoundingClientRect().height);
      const backFace = document.querySelector(".kpi-hero-back");
      const backGrid = document.querySelector("[data-kpi-back-grid]");
      const backRail = document.querySelector(".kpi-back-rail");
      const closeIconBtn = backRail?.querySelector('[data-kpi-close="hero"].kpi-back-icon-btn');
      const resetIconBtn = backRail?.querySelector('[data-kpi-reset="hero"].kpi-back-icon-btn');
      const railOk = Boolean(backRail && closeIconBtn && resetIconBtn) &&
                     Math.round(closeIconBtn.getBoundingClientRect().width) === 26 &&
                     Math.round(closeIconBtn.getBoundingClientRect().height) === 26;
      const gridFullHeight = backGrid.getBoundingClientRect().height >= backFace.getBoundingClientRect().height - 20;
      const backCols = getComputedStyle(backGrid).gridTemplateColumns.trim().split(/\\s+/).length;
      const firstBackOpt = document.querySelector(".kpi-back-opt");
      const backOptRow = getComputedStyle(firstBackOpt).flexDirection === "row" && firstBackOpt.getBoundingClientRect().height >= 35.5;
      const flippedSameDom = document.querySelector(".hero-flip-scene") === sceneBefore &&
                             document.querySelector("[data-kpi-hero-inner]") === innerBefore &&
                             innerBefore.classList.contains("is-flipped");
      document.querySelector('[data-kpi-back-pick="cash_floor"]').click();
      const unflippedSameDom = document.querySelector(".hero-flip-scene") === sceneBefore &&
                               document.querySelector("[data-kpi-hero-inner]") === innerBefore &&
                               !innerBefore.classList.contains("is-flipped");
      const newHeroTitle = document.querySelector(".kpi-hero-title")?.innerText || "";
      const savedRaw = localStorage.getItem("verifat_kpi_slots_v1") || "";
      // Kembalikan ke bawaan lewat tombol ikon Bawaan di rel kanan belakang
      document.querySelector('[data-kpi-slot="0"]').click();
      document.querySelector('[data-kpi-reset="hero"]').click();
      const restoredTitle = document.querySelector(".kpi-hero-title")?.innerText || "";
      return {
        noSwapIcons,
        noBackTitleText,
        cssHasRotateX,
        railOk,
        gridFullHeight,
        sameHeightOnFlip: Math.abs(heightAfter - heightBefore) <= 1,
        backSingleColRow: backCols === 1 && backOptRow,
        flippedSameDom,
        unflippedSameDom,
        newHeroIsFloor: newHeroTitle.includes("Batas Aman Kas 14 Hari"),
        savedInStorage: savedRaw.includes("cash_floor"),
        restoredHeroIsLiquid: restoredTitle.includes("Total Kas Likuid"),
      };
    `);
    assert.deepEqual(heroFlipCheck, {
      noSwapIcons: true,
      noBackTitleText: true,
      cssHasRotateX: true,
      railOk: true,
      gridFullHeight: true,
      sameHeightOnFlip: true,
      backSingleColRow: true,
      flippedSameDom: true,
      unflippedSameDom: true,
      newHeroIsFloor: true,
      savedInStorage: true,
      restoredHeroIsLiquid: true,
    });

    // Uji popover kartu kanan: pilih Total Kas Likuid -> swap otomatis dengan kartu kiri -> lencana "Aman (41 hari)" wajib 1 baris di 1440, 768, 390
    const swapPopCheck = await cdp.evalJS(`
      document.querySelector('[data-kpi-slot="1"]').click();
      const popVisible = Boolean(document.querySelector(".kpi-popover"));
      document.querySelector('[data-kpi-pop-pick="liquid_cash"]').click();
      const popClosed = document.querySelector(".kpi-popover") === null;
      const heroNow = document.querySelector(".kpi-hero-title")?.innerText || "";
      const slot1Text = document.querySelector('[data-kpi-slot="1"]')?.innerText || "";
      return {
        popVisible,
        popClosed,
        swappedToHero: heroNow.includes("Tagihan Belum Dibayar"),
        swappedToCompact: slot1Text.includes("Total Kas Likuid") && slot1Text.includes("Aman (23 hari)"),
      };
    `);
    assert.deepEqual(swapPopCheck, {
      popVisible: true,
      popClosed: true,
      swappedToHero: true,
      swappedToCompact: true,
    });

    for (const vpCheck of [
      { name: "1440", width: 1440, height: 900, mobile: false },
      { name: "768", width: 768, height: 1024, mobile: false },
      { name: "390", width: 390, height: 844, mobile: true },
    ]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: vpCheck.width, height: vpCheck.height, deviceScaleFactor: 1, mobile: vpCheck.mobile });
      await waitMs(100);
      const badgeLineCheck = await cdp.evalJS(`
        const row = document.querySelector('[data-kpi-slot="1"]');
        const titleEl = row.querySelector(".kpi-compact-title");
        const badgeEl = row.querySelector(".kpi-compact-badge");
        const tRect = titleEl.getBoundingClientRect();
        const bRect = badgeEl.getBoundingClientRect();
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        return {
          sameLine: Math.abs(bRect.top - tRect.top) < 8 && Math.abs(bRect.bottom - tRect.bottom) < 8,
          noOverflow: overflow <= 0,
          badgeText: badgeEl.innerText.trim(),
        };
      `);
      assert.deepEqual(
        badgeLineCheck,
        { sameLine: true, noOverflow: true, badgeText: "Aman (23 hari)" },
        `Lencana Total Kas Likuid di kartu kanan wajib tetap 1 baris sejajar judul pada ${vpCheck.name}px`,
      );
    }

    // Kembalikan ukuran desktop 1440 dan uji persistensi localStorage setelah muat ulang halaman
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.reload", { ignoreCache: false });
    await waitMs(350);
    await cdp.evalJS(`
      document.getElementById("inp-username").value = "analis_uji";
      document.getElementById("inp-password").value = "rahasia123";
      document.getElementById("btn-login-submit").click();
    `);
    await waitMs(450);
    const persistedAfterReload = await cdp.evalJS(`
      const heroTitle = document.querySelector(".kpi-hero-title")?.innerText || "";
      const slot1Title = document.querySelector('[data-kpi-slot="1"] .kpi-compact-title')?.innerText || "";
      // Reset kembali ke bawaan melalui popover kartu kanan
      document.querySelector('[data-kpi-slot="1"]').click();
      document.querySelector('[data-kpi-reset="pop"]').click();
      const resetHero = document.querySelector(".kpi-hero-title")?.innerText || "";
      return {
        persistedHero: heroTitle.includes("Tagihan Belum Dibayar"),
        persistedSlot1: slot1Title.includes("Total Kas Likuid"),
        resetOk: resetHero.includes("Total Kas Likuid") && localStorage.getItem("verifat_kpi_slots_v1") === null,
      };
    `);
    assert.deepEqual(persistedAfterReload, { persistedHero: true, persistedSlot1: true, resetOk: true });

    // Uji laci inspeksi geser kanan faktur (buka saat klik faktur & tutup via Escape)
    const monDrawerOk = await cdp.evalJS(`
      document.querySelector('[data-inv-id="INV-01"]').click();
      const opened = document.getElementById("mon-drawer").classList.contains("is-open") &&
                     document.getElementById("mon-drawer").innerText.includes("PT Pangan Nusantara");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const closed = !document.getElementById("mon-drawer").classList.contains("is-open");
      return opened && closed;
    `);
    assert.equal(monDrawerOk, true, "Laci inspeksi faktur geser kanan harus terbuka saat baris diklik dan tertutup dengan Escape");

    // Preset tanggal cepat (Q4 2026) & validasi tanggal terbalik (start > end)
    await cdp.evalJS(`document.querySelector('[data-date-preset="q4"]').click();`);
    await waitMs(250);
    const presetApplied = await cdp.evalJS(`
      return document.getElementById("mon-start").value === "2026-10-01" &&
             document.getElementById("mon-end").value === "2026-12-31" &&
             document.querySelector('[data-date-preset="q4"]').getAttribute("aria-pressed") === "true";
    `);
    assert.equal(presetApplied, true, "Preset tanggal Q4 2026 harus memperbarui input tanggal dan aria-pressed");

    await cdp.evalJS(`
      document.getElementById("mon-start").value = "2026-12-31";
      document.getElementById("mon-end").value = "2026-01-01";
      document.querySelector('#form-date-range button[type="submit"]').click();
    `);
    await waitMs(120);
    const dateErrVisible = await cdp.evalJS(`return document.body.innerText.includes("Tanggal awal tidak boleh melebihi tanggal akhir");`);
    assert.equal(dateErrVisible, true, "Validasi tanggal awal > tanggal akhir harus menampilkan pesan galat");
    await cdp.evalJS(`document.querySelector('[data-date-preset="fy"]').click();`);
    await waitMs(200);

    // Uji popover pemilih unit tunggal di navbar atas (buka -> aria-expanded=true -> tutup dengan Escape)
    const popoverOk = await cdp.evalJS(`
      const btn = document.getElementById("btn-unit-popover");
      btn.click();
      const opened = document.getElementById("btn-unit-popover").getAttribute("aria-expanded") === "true" &&
                     document.getElementById("unit-popover-menu").classList.contains("is-open");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const closed = document.getElementById("btn-unit-popover").getAttribute("aria-expanded") === "false" &&
                     !document.getElementById("unit-popover-menu").classList.contains("is-open");
      return opened && closed;
    `);
    assert.equal(popoverOk, true, "Popover pemilih unit di navbar atas harus terbuka dan tertutup dengan Escape");

    // Verify Lonceng Notifikasi murni kotak masuk (tanpa tab pengaturan di dalam laci, 0 tab baru di nav-tabs)
    const bellInit = await cdp.evalJS(`
      const bell = document.getElementById("btn-notif-bell");
      const badge = document.getElementById("bell-badge-count");
      const navCount = document.querySelectorAll(".nav-tabs .nav-tab").length;
      return {
        hasBell: Boolean(bell) && bell.classList.contains("no-print"),
        unreadCount: badge ? badge.textContent.trim() : "",
        navCount,
      };
    `);
    assert.deepEqual(bellInit, { hasBell: true, unreadCount: "2", navCount: 5 }, "Lonceng notifikasi wajib tampil tanpa menambah tab baru di nav-tabs");

    await cdp.evalJS(`document.getElementById("btn-notif-bell").click();`);
    await waitMs(250);
    await cdp.evalJS(`document.querySelector('[data-notif-act="resolve"]').click();`);
    await waitMs(250);
    const notifInboxPure = await cdp.evalJS(`
      const unreadNow = document.getElementById("bell-badge-count")?.textContent.trim();
      const drawerOpen = document.getElementById("notif-drawer").classList.contains("is-open");
      const noSettingsTabInBell = document.querySelectorAll("[data-notif-tab]").length === 0 &&
                                  document.getElementById("form-alert-rules") === null;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const closedByEsc = !document.getElementById("notif-drawer").classList.contains("is-open");
      return { unreadNow, drawerOpen, noSettingsTabInBell, closedByEsc };
    `);
    assert.deepEqual(
      notifInboxPure,
      { unreadNow: "1", drawerOpen: true, noSettingsTabInBell: true, closedByEsc: true },
      "Laci Lonceng Notifikasi wajib murni kotak masuk tanpa tab pengaturan dan tertutup dengan Escape",
    );

    // Verify Ruang 2 Baru (Anggaran & Prakiraan - Kanvas Penuh + Laci Geser Kanan 2 Tab adaptasi Mercury)
    await cdp.evalJS(`document.querySelector('[data-ws="planning"]').click();`);
    await waitMs(400);
    const planInitCheck = await cdp.evalJS(`
      const mainTxt = document.querySelector("main").innerText;
      const grid = document.querySelector(".plan-workspace-grid");
      const dock = document.getElementById("plan-side-dock");
      const saveBtn = document.getElementById("btn-plan-save");
      const commitBtn = document.getElementById("btn-open-plan-commit");
      const startsCollapsed = Boolean(grid?.classList.contains("is-dock-collapsed")) &&
                              document.getElementById("btn-toggle-plan-dock")?.getAttribute("aria-expanded") === "false";
      const dockFixed = dock ? getComputedStyle(dock).position === "fixed" : false;
      const saveIsSoft = Boolean(saveBtn?.classList.contains("btn-soft") && !saveBtn.classList.contains("btn-primary"));
      const commitIsIndigoPill = Boolean(
        commitBtn &&
        getComputedStyle(commitBtn).backgroundColor === "rgb(82, 102, 235)" &&
        getComputedStyle(commitBtn).borderRadius === "999px"
      );
      const lockedCols = document.querySelectorAll("thead th.col-locked").length;
      const editCols = document.querySelectorAll("thead th.col-edit").length;
      const noLantaiKas = !mainTxt.toLowerCase().includes("lantai kas") && !mainTxt.toLowerCase().includes("lantai 14 hari");
      const hasBatasAman = mainTxt.includes("Batas Aman Kas 14 Hari");
      const hasSvg = Boolean(document.querySelector("svg.chart-svg"));
      return { startsCollapsed, dockFixed, saveIsSoft, commitIsIndigoPill, lockedCols, editCols, noLantaiKas, hasBatasAman, hasSvg };
    `);
    assert.deepEqual(planInitCheck, {
      startsCollapsed: true,
      dockFixed: true,
      saveIsSoft: true,
      commitIsIndigoPill: true,
      lockedCols: 9,
      editCols: 3,
      noLantaiKas: true,
      hasBatasAman: true,
      hasSvg: true,
    }, "Tab Prakiraan Bulanan harus mulai kanvas penuh (laci geser fixed tertutup), Simpan Draf lembut, 1 tombol utama indigo 999px, 9 bulan aktual terkunci, dan 3 bulan proyeksi");

    // Uji ritme Prakiraan Triwulanan (4 kuartal + FvB) lalu kembali ke Bulanan
    await cdp.evalJS(`document.querySelector('[data-plan-cadence="quarterly"]').click();`);
    await waitMs(250);
    const planQuarterCheck = await cdp.evalJS(`
      const thTexts = Array.from(document.querySelectorAll(".plan-matrix-table thead th")).map((th) => (th.textContent || "").trim());
      return {
        hasFourQuarters:
          thTexts.some((t) => t.includes("Q1")) &&
          thTexts.some((t) => t.includes("Q2")) &&
          thTexts.some((t) => t.includes("Q3")) &&
          thTexts.some((t) => t.includes("Q4")),
        hasFvb: thTexts.some((t) => t.includes("FvB")),
      };
    `);
    assert.deepEqual(planQuarterCheck, { hasFourQuarters: true, hasFvb: true }, "Prakiraan Triwulanan wajib menampilkan Q1-Q4 dan FvB");
    await cdp.evalJS(`document.querySelector('[data-plan-cadence="monthly"]').click();`);
    await waitMs(250);

    // Uji buka laci geser kanan 2 tab (4 Pendorong & Sumber Data, tanpa tab ganda 3 Skenario), tutup dengan Tutup & Escape
    const planDockCheck = await cdp.evalJS(`
      document.getElementById("btn-toggle-plan-dock").click();
      const expanded = !document.querySelector(".plan-workspace-grid").classList.contains("is-dock-collapsed") &&
                       document.getElementById("btn-toggle-plan-dock").getAttribute("aria-expanded") === "true";
      const dockTabs = document.querySelectorAll("#plan-side-dock [data-dock-tab]").length;
      const noScenariosTab = document.querySelector('#plan-side-dock [data-dock-tab="scenarios"]') === null;
      const scoredCards = Array.from(document.querySelectorAll("[data-scored-driver]"));
      const scoredText = scoredCards.map((el) => el.innerText);
      const hasFourScores =
        scoredCards.length === 4 &&
        scoredText[0].includes("Skor 35") &&
        scoredText[1].includes("Skor 25") &&
        scoredText[2].includes("Skor 20") &&
        scoredText[3].includes("Skor 20");
      document.querySelector('[data-dock-tab="sources"]').click();
      const srcCards = document.querySelectorAll(".plan-source-card").length;
      return { expanded, dockTabs, noScenariosTab, hasFourScores, srcCards };
    `);
    assert.deepEqual(planDockCheck, { expanded: true, dockTabs: 2, noScenariosTab: true, hasFourScores: true, srcCards: 6 });

    const idempBeforePlan = fx.idempotencyHeaders.length;
    await cdp.evalJS(`document.getElementById("btn-upload-preview").click();`);
    await waitMs(250);
    await cdp.evalJS(`document.getElementById("btn-commit-upload").click();`);
    await waitMs(250);
    await cdp.evalJS(`document.querySelector('[data-erp-check="accurate_online"]').click();`);
    await waitMs(250);
    const planSourceFlowOk = await cdp.evalJS(`
      const txt = document.getElementById("plan-dock-body").innerText;
      return txt.includes("Token OAuth ERP belum dikonfigurasi");
    `);
    assert.equal(planSourceFlowOk, true, "Uji koneksi ERP harus menampilkan status jujur dari API");
    assert.ok(fx.idempotencyHeaders.length > idempBeforePlan, "Konfirmasi unggah COA wajib mengirim header Idempotency-Key");
    const dockCloseCheck = await cdp.evalJS(`
      document.querySelector('[data-dock-tab="drivers"]').click();
      document.getElementById("btn-close-plan-dock").click();
      const closedByBtn = document.querySelector(".plan-workspace-grid").classList.contains("is-dock-collapsed");
      document.getElementById("btn-toggle-plan-dock").click();
      const reopened = !document.querySelector(".plan-workspace-grid").classList.contains("is-dock-collapsed");
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const closedByEsc = document.querySelector(".plan-workspace-grid").classList.contains("is-dock-collapsed");
      const forecastMethodOpts = Array.from(document.querySelectorAll("#sel-plan-method option")).map((o) => o.value);
      return { closedByBtn, reopened, closedByEsc, forecastMethodOpts };
    `);
    assert.deepEqual(
      dockCloseCheck,
      {
        closedByBtn: true,
        reopened: true,
        closedByEsc: true,
        forecastMethodOpts: ["driver_based", "holt_winters", "hybrid", "linear_trend", "moving_average_3m"],
      },
      "Laci geser kanan harus dapat ditutup melalui tombol Tutup & Escape, dan mode Prakiraan wajib menampilkan tepat 5 metode",
    );

    // Uji Tab Anggaran (Budget): cek tepat 4 metode Budgeting + formulir ZBB 4 paket & Flexible di laci geser kanan
    await cdp.evalJS(`document.getElementById("tab-plan-budget").click();`);
    await waitMs(300);
    const budgetMethodsCheck = await cdp.evalJS(`
      const sel = document.getElementById("sel-plan-method");
      const opts = Array.from(sel.querySelectorAll("option")).map((o) => o.value);
      sel.value = "zero_based";
      sel.dispatchEvent(new Event("change"));
      document.getElementById("btn-open-method-params").click();
      const zbbCards = document.querySelectorAll("[data-zbb-pkg]").length;
      const sel2 = document.getElementById("sel-plan-method");
      sel2.value = "flexible";
      sel2.dispatchEvent(new Event("change"));
      const hasFlexBox = Boolean(document.getElementById("box-method-flexible"));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return { opts, zbbCards, hasFlexBox };
    `);
    assert.deepEqual(
      budgetMethodsCheck,
      {
        opts: ["driver_based", "incremental", "zero_based", "flexible"],
        zbbCards: 4,
        hasFlexBox: true,
      },
      "Mode Anggaran wajib menampilkan 4 metode Budgeting, 4 paket pos ZBB, dan formulir Flexible di laci geser kanan",
    );

    // Uji interaksi hover grafik Mercury Dark Glass & Spotlight pada kolom paling kanan (Desember) + Escape dismiss
    const chartHoverCheck = await cdp.evalJS(`
      const stage = document.querySelector(".chart-stage");
      const svg = stage?.querySelector("svg.chart-svg");
      const cols = Array.from(svg?.querySelectorAll(".vf-chart-col") || []);
      const lastCol = cols[cols.length - 1];
      lastCol.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse", clientY: lastCol.getBoundingClientRect().top + 20 }));
      const hasHover = svg.classList.contains("has-hover");
      const colHovered = lastCol.classList.contains("is-hovered");
      const crosshairVisible = Boolean(svg.querySelector(".vf-crosshair.is-visible"));
      const tip = stage.querySelector(".vf-chart-tooltip");
      const tipVisible = Boolean(tip?.classList.contains("is-visible"));
      const tipStyle = tip ? getComputedStyle(tip) : null;
      const tipBgDark = Boolean(tipStyle?.backgroundColor.startsWith("rgba(20, 29, 46,"));
      const tipBlur = Boolean((tipStyle?.backdropFilter || tipStyle?.webkitBackdropFilter || "").includes("blur("));
      const stageRect = stage.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const tipInsideStage = tipRect.left >= stageRect.left + 4 && tipRect.right <= stageRect.right - 4;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const dismissedByEsc = !tip.classList.contains("is-visible") && !svg.classList.contains("has-hover");
      return { hasHover, colHovered, crosshairVisible, tipVisible, tipBgDark, tipBlur, tipInsideStage, dismissedByEsc };
    `);
    assert.deepEqual(
      chartHoverCheck,
      {
        hasHover: true,
        colHovered: true,
        crosshairVisible: true,
        tipVisible: true,
        tipBgDark: true,
        tipBlur: true,
        tipInsideStage: true,
        dismissedByEsc: true,
      },
      "Grafik interaktif Mercury wajib menampilkan spotlight, crosshair, dark glass tooltip tidak terpotong tepi kanan, dan tertutup dengan Escape",
    );
    await cdp.evalJS(`
      const sel = document.getElementById("sel-plan-year");
      sel.value = "2027";
      sel.dispatchEvent(new Event("change"));
    `);
    await waitMs(300);
    const budget2027Check = await cdp.evalJS(`
      const lockedCols = document.querySelectorAll("thead th.col-locked").length;
      const editCols = document.querySelectorAll("thead th.col-edit").length;
      const txt = document.querySelector("main").innerText;
      return {
        lockedCols,
        editCols,
        hasTitle2027: txt.includes("FY 2027"),
        hasCommitBtn2027: Boolean(document.getElementById("btn-open-plan-commit")?.innerText.includes("2027")),
      };
    `);
    assert.deepEqual(budget2027Check, { lockedCols: 0, editCols: 12, hasTitle2027: true, hasCommitBtn2027: true }, "Tab Anggaran FY 2027 wajib membuka 12 bulan dapat disunting tanpa kolom terkunci");

    const idempBeforeCommit = fx.idempotencyHeaders.length;
    await cdp.evalJS(`
      document.getElementById("btn-open-plan-commit").click();
    `);
    await waitMs(150);
    await cdp.evalJS(`
      document.getElementById("inp-commit-note").value = "Disetujui rapat direksi";
      document.getElementById("btn-confirm-plan-commit").click();
    `);
    await waitMs(300);
    const commitDone = await cdp.evalJS(`return document.querySelector("main").innerText.includes("Anggaran Resmi V1");`);
    assert.equal(commitDone, true, "Penetapan Anggaran Resmi 2027 wajib memperbarui penanda versi resmi");
    assert.ok(fx.idempotencyHeaders.length > idempBeforeCommit, "Penetapan Anggaran Resmi wajib mengirim header Idempotency-Key");

    // Verifikasi header desktop tetap 4 tab operasional + Admin (0 teks baru)
    const headerTabTexts = await cdp.evalJS(`
      return Array.from(document.querySelectorAll("header.focus-nav .nav-tabs > .nav-tab, header.focus-nav .nav-tabs > .nav-tab-wrap > .nav-tab"))
        .map((el) => el.textContent.replace(/\\u25be/g, "").trim());
    `);
    assert.deepEqual(
      headerTabTexts,
      ["Monitoring Harian", "Anggaran & Prakiraan", "Ruang Analis", "Laporan Resmi", "Admin"],
      "Header desktop wajib tetap tepat 4 tab operasional + Admin tanpa teks baru",
    );

    const openAnalystMenuItem = async (targetWs) => {
      await cdp.evalJS(`
        const mobBtn = document.getElementById("btn-mob-analyst");
        if (mobBtn && mobBtn.offsetParent !== null) {
          mobBtn.click();
          document.querySelector('#mobile-analyst-sheet [data-ws="${targetWs}"]')?.click();
        } else {
          document.getElementById("btn-analyst-dropdown")?.click();
          document.querySelector('#analyst-dropdown [data-ws="${targetWs}"]')?.click();
        }
      `);
      await waitMs(350);
    };

    // Uji Ruang 2: Simulasi What-If di Anggaran & Prakiraan (akses langsung sebelum membuka Ruang Analis)
    fx.work = JSON.parse(JSON.stringify(fx.work));
    await cdp.evalJS(`document.querySelector('[data-plan-subview="whatif"]')?.click();`);
    await waitMs(350);
    const whatifTabCheck = await cdp.evalJS(`
      const tabs = Array.from(document.querySelectorAll("[data-plan-subview]")).map((b) => b.textContent.trim());
      const hasForm = Boolean(document.getElementById("form-sim-unit"));
      return { tabs, hasForm };
    `);
    assert.deepEqual(
      whatifTabCheck,
      { tabs: ["Anggaran (Budget)", "Prakiraan (Forecast)", "Simulasi What-If"], hasForm: true },
      "Anggaran & Prakiraan wajib menyediakan 3 tab sejajar termasuk Simulasi What-If",
    );
    await cdp.evalJS(`document.querySelector('#form-sim-unit button[type="submit"]')?.click();`);
    await waitMs(280);
    const simOkFromPlan = await cdp.evalJS(`return document.querySelector("main").innerText.includes("Simulasi") && document.querySelector("main").innerText.includes("Rp 1.628.000.000");`);
    assert.equal(simOkFromPlan, true, "Simulasi What-If di Anggaran & Prakiraan harus menghitung dan menampilkan label Simulasi");
    await cdp.evalJS(`document.querySelector('[data-plan-subview="forecast"]')?.click();`);
    await waitMs(250);

    // Verify Ruang 3 (Analyst) melalui dropdown Ruang Analis -> Kertas Kerja 5 FAT
    await openAnalystMenuItem("analyst");

    const cycleAdaptCheck = await cdp.evalJS(`
      const noEntitySelect = document.getElementById("ctx-entity") === null;
      const per = document.getElementById("ctx-period");
      per.value = "2026-11";
      per.dispatchEvent(new Event("change"));
      return noEntitySelect;
    `);
    assert.equal(cycleAdaptCheck, true, "#ctx-entity tidak boleh ada di Ruang 2");
    await waitMs(250);

    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="quarterly"]').click();`);
    await waitMs(300);
    const qCheck = await cdp.evalJS(`
      const opts = Array.from(document.getElementById("ctx-period").options).map(o => ({ v: o.value, t: o.text }));
      return { selected: document.getElementById("ctx-period").value, count: opts.length, firstLabel: opts[0]?.t, sub: document.querySelector(".title-bar .subline").innerText };
    `);
    assert.equal(qCheck.selected, "2026-12", "2026-11 harus snap otomatis ke Q4 2026 (2026-12)");
    assert.equal(qCheck.count, 4, "Siklus Triwulanan hanya menampilkan 4 kuartal (Q1-Q4 2026)");
    assert.ok(qCheck.firstLabel.includes("Q4 2026"), "Label periode Triwulanan harus Q4 2026");
    assert.ok(qCheck.sub.includes("Q4 2026"), "Subjudul halaman harus memakai label Q4 2026");

    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="annual"]').click();`);
    await waitMs(300);
    const fyCheck = await cdp.evalJS(`
      const opts = Array.from(document.getElementById("ctx-period").options).map(o => ({ v: o.value, t: o.text }));
      return { count: opts.length, label: opts[0]?.t, sub: document.querySelector(".title-bar .subline").innerText };
    `);
    assert.equal(fyCheck.count, 1, "Siklus Tahunan hanya menampilkan 1 opsi tahun buku");
    assert.ok(fyCheck.label.includes("FY 2026"), "Label periode Tahunan harus FY 2026");
    assert.ok(fyCheck.sub.includes("FY 2026"), "Subjudul halaman harus memakai label FY 2026");

    // Kembali ke Bulanan 2026-12 untuk verifikasi tabel Analis
    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="monthly"]').click();`);
    await waitMs(300);

    const analystChecks = await cdp.evalJS(`
      const txt = document.querySelector("main").innerText;
      const noPdfInHeader = document.getElementById("btn-pdf-ya") === null && document.getElementById("btn-pdf-tidak") === null;
      const removedItemsGone =
        document.getElementById("btn-investigate-anomaly") === null &&
        document.getElementById("analyst-ctx-summary-slot") === null &&
        document.getElementById("inp-general-notes") === null &&
        document.querySelector('[data-an-sub="Analisis_Pendukung"]') === null &&
        document.querySelector('[data-an-sub="Simulasi"]') === null;
      const hasFourCuration = txt.includes("Kurasi 4 Kandidat Temuan");
      const tabOrder = Array.from(document.querySelectorAll("[data-an-sub]")).map((el) => el.dataset.anSub);
      const expectedOrder = ["Laba_Rugi", "Arus_Kas", "Neraca", "Pajak", "Proyeksi_Kas", "Pemeriksaan"];
      const orderOk = JSON.stringify(tabOrder) === JSON.stringify(expectedOrder);
      const coreKept =
        Boolean(document.getElementById("btn-save-draft")) &&
        Boolean(document.getElementById("btn-open-analyst-drawer")) &&
        Boolean(document.getElementById("btn-reload-work")) &&
        Boolean(document.getElementById("card-entity-notes")?.classList.contains("is-collapsed"));
      const hasRp0 = txt.includes("Rp 0");
      document.querySelector('[data-cmp="YoY"]').click();
      const hasNa = document.querySelector("main").innerText.includes("n.a.");
      document.querySelector('[data-cmp="BvA"]').click();

      // Verifikasi kolom Aktual & Anggaran (kolom 1 & 2) TIDAK memakai kelas vs-pos / vs-neg
      const rows = Array.from(document.querySelectorAll("tbody tr"));
      const revCells = Array.from(rows[0].querySelectorAll("td"));
      const nonVersusClean = !revCells[0].classList.contains("vs-pos") && !revCells[0].classList.contains("vs-neg") &&
                             !revCells[1].classList.contains("vs-pos") && !revCells[1].classList.contains("vs-neg");
      const versusColored = revCells[2].classList.contains("is-versus") && revCells[2].classList.contains("vs-pos");

      // Arah warna akuntansi beban: HPP Eksternal (+20 jt di atas anggaran -> merah vs-neg), HPP Antarunit (-400 rb hemat -> hijau vs-pos)
      const hppExtCells = Array.from(rows[1].querySelectorAll("td"));
      const hppIcCells = Array.from(rows[2].querySelectorAll("td"));
      const expenseOverBudgetRed = hppExtCells[2].classList.contains("vs-neg");
      const expenseSavingGreen = hppIcCells[2].classList.contains("vs-pos");

      return { noPdfInHeader, removedItemsGone, hasFourCuration, orderOk, coreKept, hasRp0, hasNa, nonVersusClean, versusColored, expenseOverBudgetRed, expenseSavingGreen };
    `);
    assert.deepEqual(analystChecks, { noPdfInHeader: true, removedItemsGone: true, hasFourCuration: true, orderOk: true, coreKept: true, hasRp0: true, hasNa: true, nonVersusClean: true, versusColored: true, expenseOverBudgetRed: true, expenseSavingGreen: true });

    // Uji tab Neraca tetap ringkas (tanpa tabel neraca_3p ganda yang sudah pindah ke Tren Kinerja)
    await cdp.evalJS(`document.querySelector('[data-an-sub="Neraca"]').click();`);
    await waitMs(150);
    const neracaOnlyFatOk = await cdp.evalJS(`
      const tabLabel = document.querySelector('[data-an-sub="Neraca"]').innerText.trim();
      const dupTable = document.querySelector('table[aria-label="Neraca"]');
      return tabLabel === "Neraca" && dupTable === null;
    `);
    assert.equal(neracaOnlyFatOk, true, "Tab Neraca di Ruang Analis tidak boleh lagi menduplikasi tabel Neraca 3 periode");
    await cdp.evalJS(`document.querySelector('[data-an-sub="Laba_Rugi"]').click();`);
    await waitMs(220);

    // Regresi Bug #1, #2, #3 & Non-Destruktif Periode Final (is_open=false)
    const bugFixesCheck = await cdp.evalJS(`
      const activeSub = document.querySelector('[data-an-sub="Laba_Rugi"]');
      const activeSt = getComputedStyle(activeSub);
      const activeContrastOk = activeSt.color === "rgb(255, 255, 255)" && activeSt.backgroundColor !== "rgba(255, 255, 255, 0.72)" && activeSt.backgroundColor !== "rgb(255, 255, 255)";
      const noOpenBannerOnFinal = document.getElementById("analyst-open-period-banner") === null && document.getElementById("open-period-basis-wrap") === null;

      document.querySelector('[data-cmp="FvA"]').click();
      document.querySelector('[data-drilldown-key]')?.click();
      const ddAfterFva = Boolean(document.getElementById("drilldown-drawer")?.classList.contains("is-open"));
      document.getElementById("btn-close-drilldown")?.click();

      document.querySelector('[data-an-sub="Pemeriksaan"]').click();
      const hiddenInChecks = document.getElementById("btn-open-analyst-drawer")?.style.display === "none";
      document.querySelector('[data-an-sub="Laba_Rugi"]').click();
      const visibleBackInLr = document.getElementById("btn-open-analyst-drawer")?.style.display === "";
      document.querySelector('[data-cmp="BvA"]').click();
      return { activeContrastOk, noOpenBannerOnFinal, ddAfterFva, hiddenInChecks, visibleBackInLr };
    `);
    assert.deepEqual(
      bugFixesCheck,
      { activeContrastOk: true, noOpenBannerOnFinal: true, ddAfterFva: true, hiddenInChecks: true, visibleBackInLr: true },
      "Perbaikan Bug #1/#2/#3 dan tampilan non-destruktif periode final wajib lulus",
    );

    // Uji Mode Periode Belum Selesai (MTD is_open=true) di Ruang Analis & Laporan Resmi
    fx.openPeriodMock = true;
    await cdp.evalJS(`document.getElementById("btn-reload-work").click();`);
    await waitMs(350);
    const openPeriodAnalystCheck = await cdp.evalJS(`
      const bannerTxt = document.getElementById("analyst-open-period-banner")?.innerText || "";
      const hasBasisToggle = Boolean(document.getElementById("open-period-basis-wrap"));
      const headProrata = Array.from(document.querySelectorAll("#analyst-table-stage thead th")).map((th) => (th.textContent || "").trim());
      document.querySelector('[data-open-basis="full"]').click();
      const headFull = Array.from(document.querySelectorAll("#analyst-table-stage thead th")).map((th) => (th.textContent || "").trim());
      document.querySelector('[data-open-basis="prorata"]').click();
      return {
        hasMtdBanner: bannerTxt.includes("Sementara (MTD)") && bannerTxt.includes("18/31 hari"),
        hasBasisToggle,
        hasProrataAndEac: headProrata.includes("Anggaran Pro-Rata") && headProrata.includes("Estimasi Akhir (EAC)"),
        fullHidesEac: headFull.includes("Anggaran") && !headFull.includes("Estimasi Akhir (EAC)"),
      };
    `);
    assert.deepEqual(
      openPeriodAnalystCheck,
      { hasMtdBanner: true, hasBasisToggle: true, hasProrataAndEac: true, fullHidesEac: true },
      "Mode periode belum selesai (MTD) di Ruang Analis wajib menampilkan spanduk, sakelar Pro-Rata/Penuh, dan kolom EAC",
    );
    await cdp.evalJS(`document.querySelector('[data-ws="reporting"]').click();`);
    await waitMs(250);
    const openPeriodReportingCheck = await cdp.evalJS(`
      const repBanner = document.getElementById("reporting-open-period-banner")?.innerText || "";
      const pubBtnDisabled = Boolean(document.getElementById("btn-publish-report")?.disabled);
      return { hasRepBanner: repBanner.includes("Pratinjau Sementara (MTD)"), pubBtnDisabled };
    `);
    assert.deepEqual(
      openPeriodReportingCheck,
      { hasRepBanner: true, pubBtnDisabled: true },
      "Mode periode belum selesai di Laporan Resmi wajib menampilkan spanduk Pratinjau Sementara dan mengunci tombol Terbitkan",
    );
    fx.openPeriodMock = false;
    await openAnalystMenuItem("analyst");
    await cdp.evalJS(`document.getElementById("btn-reload-work").click();`);
    await waitMs(300);

    // Uji tombol Buat 4 Kandidat (Analis) memanggil POST /analyze-findings & mengisi kandidat
    await cdp.evalJS(`document.getElementById("btn-analyze-section").click();`);
    await waitMs(250);
    const analyzeOk = await cdp.evalJS(`
      return document.getElementById("cand-topic-0").value.includes("Analisis otomatis pendapatan unggul") &&
             document.querySelector("main").innerText.includes("Belum tersimpan");
    `);
    assert.equal(analyzeOk, true, "Tombol Buat 4 Kandidat (Analis) wajib mengisi kandidat ke draf dan menandai Belum tersimpan");

    // Uji laci inspeksi akun geser kanan di Ruang Analis (buka saat klik baris akun & tutup via Escape)
    const anDrawerOk = await cdp.evalJS(`
      document.querySelector('[data-select-row="GRP-4100"]').click();
      const opened = document.getElementById("analyst-drawer").classList.contains("is-open") &&
                     Boolean(document.getElementById("inp-row-note")) &&
                     Boolean(document.getElementById("form-propose-corr"));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      const closed = !document.getElementById("analyst-drawer").classList.contains("is-open");
      return opened && closed;
    `);
    assert.equal(anDrawerOk, true, "Laci inspeksi akun geser kanan harus terbuka saat klik baris akun dan tertutup dengan Escape");

    // Conflict 409 test preserving operator input
    fx.conflictNextDraft = true;
    await cdp.evalJS(`
      const topic = document.getElementById("cand-topic-0");
      topic.value = "Topik penting operator wajib bertahan";
      topic.dispatchEvent(new Event("input"));
      document.getElementById("btn-save-draft").click();
    `);
    await waitMs(300);
    const conflictPreserved = await cdp.evalJS(`
      return document.body.innerText.includes("HTTP 409") &&
        document.getElementById("cand-topic-0").value === "Topik penting operator wajib bertahan";
    `);
    assert.equal(conflictPreserved, true, "Konflik 409 wajib mempertahankan ketikan operator");

    // Reload conflict and run Pemeriksaan 6 tie-out
    await cdp.evalJS(`document.getElementById("btn-reload-conflict").click();`);
    await waitMs(300);
    await cdp.evalJS(`document.querySelector('[data-an-sub="Pemeriksaan"]').click();`);
    await waitMs(150);
    const pdfChkExists = await cdp.evalJS(`return document.getElementById("chk-allow-pdf")?.checked === true;`);
    assert.equal(pdfChkExists, true, "Kotak centang Izinkan cetak PDF harus ada dan tercentang default di tab Pemeriksaan");
    await cdp.evalJS(`document.getElementById("btn-run-checks").click();`);
    await waitMs(250);
    assert.ok(fx.idempotencyHeaders.length >= 1 && Boolean(fx.idempotencyHeaders[0]), "Header Idempotency-Key wajib dikirim pada POST /runs");

    // Verify Ruang 3 (Reporting): ALL 6 CHAPTERS + Bab 1 bersih tanpa kartu Status Verifikasi + KPI GRP-NM & CP-END + Lazy Print
    await cdp.evalJS(`
      window.print = () => { window.__printCalled = (window.__printCalled || 0) + 1; };
      document.querySelector('[data-ws="reporting"]').click();
    `);
    await waitMs(300);

    // Pastikan #print-report kosong sebelum tombol cetak diklik (lazy build)
    const lazyPrintEmptyBefore = await cdp.evalJS(`return document.getElementById("print-report").innerHTML === "";`);
    assert.equal(lazyPrintEmptyBefore, true, "#print-report wajib kosong sebelum tombol cetak diklik (lazy build)");

    await cdp.evalJS(`document.querySelector('[data-pub-id="pub-v1"]').click();`);
    await waitMs(300);
    const v1Checks = await cdp.evalJS(`
      const txt = document.querySelector("main").innerText;
      const kpiFoots = Array.from(document.querySelectorAll(".kpi-foot")).map((el) => el.innerText);
      const hasWaterfallInBab1 = document.querySelectorAll("[data-wf-idx]").length === 6;
      const hasTrendInBab1 = document.querySelectorAll("[data-trend-idx]").length > 0;
      const heroRect = document.querySelector(".kpi-hero-card")?.getBoundingClientRect();
      const stackRect = document.querySelector(".kpi-compact-stack")?.getBoundingClientRect();
      const repHeroNumColor = getComputedStyle(document.querySelector(".kpi-hero-num")).color;
      const repCompactValColor = getComputedStyle(document.querySelector(".kpi-compact-val")).color;
      return {
        hasNeedsReview: txt.includes("Perlu ditinjau ulang"),
        noVerificationCard: !txt.includes("Status Verifikasi dan Tie-Out Paket Laporan"),
        noFiveFatSummary: !txt.includes("Ikhtisar 5 Laporan FAT"),
        hasWaterfallInBab1,
        hasTrendInBab1,
        hasHighlights: txt.includes("Temuan Utama dan Tindak Lanjut"),
        kpiPctOnlyNoRpDelta: kpiFoots.length === 4 && kpiFoots.every((f) => !f.includes("Rp ")),
        split6040Ok: Boolean(heroRect && stackRect && heroRect.width > stackRect.width * 1.35),
        contrastOk: repHeroNumColor === "rgb(255, 255, 255)" && repCompactValColor === "rgb(28, 27, 41)"
      };
    `);
    assert.deepEqual(v1Checks, {
      hasNeedsReview: true,
      noVerificationCard: true,
      noFiveFatSummary: true,
      hasWaterfallInBab1: true,
      hasTrendInBab1: true,
      hasHighlights: true,
      kpiPctOnlyNoRpDelta: true,
      split6040Ok: true,
      contrastOk: true,
    });

    // Verifikasi Bab 4 (Neraca) hanya merender 1 tabel utama tanpa duplikasi 2 tabel Neraca berturut-turut
    await cdp.evalJS(`document.querySelector('[data-rep-ch="Neraca"]').click();`);
    await waitMs(150);
    const bab4Check = await cdp.evalJS(`
      const tables = Array.from(document.querySelectorAll("main table")).filter((t) => !t.closest("#drilldown-drawer"));
      const txt = document.querySelector("main").innerText;
      return {
        tableCount: tables.length,
        hasMappedName: txt.includes("Kas dan Setara Kas") && !txt.includes("GRP-1110"),
        hasToggle: Boolean(document.querySelector('[data-neraca-view="anggaran"]'))
      };
    `);
    assert.deepEqual(bab4Check, { tableCount: 1, hasMappedName: true, hasToggle: true }, "Bab 4 Neraca hanya boleh menampilkan 1 tabel utama + toggle perbandingan anggaran");

    // Verifikasi Bab 1 Konsolidasi Grup menampilkan Matriks Kontribusi 5 baris (tanpa Ikhtisar 5 Laporan FAT)
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::induk_group_01"]').click();
    `);
    await waitMs(350);
    await cdp.evalJS(`document.querySelector('[data-rep-ch="Ringkasan"]').click();`);
    await waitMs(200);
    const groupBab1Check = await cdp.evalJS(`
      const matrixRows = Array.from(document.querySelectorAll('table[aria-label="Matriks Kontribusi Unit dan Eliminasi"] tbody tr'));
      const firstCells = matrixRows[0] ? Array.from(matrixRows[0].querySelectorAll("td")).map((td) => td.innerText.trim()) : [];
      const txt = document.querySelector("main").innerText;
      return {
        rowCount: matrixRows.length,
        hasElimAndTotal: txt.includes("Eliminasi Antarunit") && txt.includes("Total Konsolidasi"),
        noFiveFatSummary: !txt.includes("Ikhtisar 5 Laporan FAT"),
        hasNumericAmounts: firstCells.length >= 5 && firstCells[0].includes("Rp") && firstCells[2].includes("Rp") && firstCells[4].includes("Rp"),
      };
    `);
    assert.deepEqual(
      groupBab1Check,
      { rowCount: 5, hasElimAndTotal: true, noFiveFatSummary: true, hasNumericAmounts: true },
      "Bab 1 Konsolidasi Grup wajib menampilkan Matriks 5 baris lengkap dengan angka Rupiah tanpa Ikhtisar 5 Laporan FAT",
    );
    const groupHasMonthlyCycle = await cdp.evalJS(`return Boolean(document.querySelector('[data-ctx-cycle="monthly"]'));`);
    assert.equal(groupHasMonthlyCycle, true, "Konsolidasi Grup wajib menyediakan pilihan siklus Bulanan");

    // Kembali ke unit_01 lalu balik lagi ke Konsolidasi Grup (harus memakai cache sesi frontend tanpa permintaan ulang)
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::unit_01"]').click();
    `);
    await waitMs(350);
    const workCallsAfterUnit = (fx.workGetUrls || []).length;
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::induk_group_01"]').click();
    `);
    await waitMs(300);
    assert.equal((fx.workGetUrls || []).length, workCallsAfterUnit, "Kembali ke Konsolidasi Grup yang sudah dibuka wajib memakai cache sesi frontend");
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::unit_01"]').click();
    `);
    await waitMs(300);
    assert.equal((fx.workGetUrls || []).length, workCallsAfterUnit, "Kembali ke unit_01 yang sudah dibuka wajib memakai cache sesi frontend");
    await cdp.evalJS(`document.querySelector('[data-pub-id="pub-v1"]').click();`);
    await waitMs(300);

    const chapters = ["Ringkasan", "Laba_Rugi", "Arus_Kas", "Neraca", "Pajak", "Proyeksi_Kas"];
    for (const ch of chapters) {
      await cdp.evalJS(`document.querySelector('[data-rep-ch="${ch}"]').click();`);
      await waitMs(120);
      const hasContent = await cdp.evalJS(`return document.querySelector("main").innerText.trim().length > 100;`);
      assert.equal(hasContent, true, `Bab Reporting ${ch} harus terender penuh`);
      if (ch === "Laba_Rugi") {
        const wf = await cdp.evalJS(`
          const bars = document.querySelectorAll("[data-wf-idx]");
          const connectors = document.querySelectorAll("line.wf-connector");
          bars[1]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          const info = document.querySelector(".chart-bar-info")?.innerText || "";
          const kpiNums = Array.from(document.querySelectorAll(".kpi-num")).map((el) => el.innerText);
          return { barCount: bars.length, connectorCount: connectors.length, clickedInfo: info, marginVal: kpiNums[3] };
        `);
        assert.equal(wf.barCount, 6, "Grafik Laba Rugi wajib merender 6 batang waterfall SOT");
        assert.equal(wf.connectorCount, 5, "Grafik waterfall wajib memiliki 5 garis penghubung horizontal");
        assert.ok(wf.clickedInfo.includes("HPP Eksternal") && wf.clickedInfo.includes("580.000.000"), "Klik batang waterfall wajib menampilkan rincian nilai penuh");
        assert.equal(wf.marginVal, "14,88%", "KPI Margin Laba Bersih (GRP-NM) tidak boleh tampil n.a.");
      }
      if (ch === "Proyeksi_Kas") {
        const pkKpis = await cdp.evalJS(`return Array.from(document.querySelectorAll(".kpi-num")).map((el) => el.innerText);`);
        assert.deepEqual(pkKpis.slice(0, 3), ["Rp 720.000.000", "Rp 420.000.000", "Rp 300.000.000"], "KPI Bab 5 Proyeksi Kas (CP-END/CP-FLR/CP-BUF) harus mengambil bulan pertama series");
      }
    }

    // Uji pemilih orientasi cetak (Potret | Lanskap) serta 2 tombol cetak PDF (Bab Ini vs Paket 6 Bab)
    await cdp.evalJS(`document.querySelector('[data-rep-ch="Laba_Rugi"]').click();`);
    await waitMs(120);
    const printOrientChecks = await cdp.evalJS(`
      const initOrient = document.body.dataset.printOrientation;
      const initStyle = document.getElementById("vf-print-page-style")?.textContent || "";
      document.querySelector('[data-print-orient="landscape"]').click();
      const landOrient = document.body.dataset.printOrientation;
      const landPressed = document.querySelector('[data-print-orient="landscape"]')?.getAttribute("aria-pressed");
      const landStyle = document.getElementById("vf-print-page-style")?.textContent || "";
      document.querySelector('[data-print-orient="portrait"]').click();
      const backOrient = document.body.dataset.printOrientation;
      const backPressed = document.querySelector('[data-print-orient="portrait"]')?.getAttribute("aria-pressed");
      const backStyle = document.getElementById("vf-print-page-style")?.textContent || "";
      return {
        initPortrait: initOrient === "portrait" && initStyle.includes("A4 portrait"),
        switchedLandscape: landOrient === "landscape" && landPressed === "true" && landStyle.includes("A4 landscape"),
        switchedPortrait: backOrient === "portrait" && backPressed === "true" && backStyle.includes("A4 portrait"),
      };
    `);
    assert.deepEqual(printOrientChecks, {
      initPortrait: true,
      switchedLandscape: true,
      switchedPortrait: true,
    });

    const printModeChecks = await cdp.evalJS(`
      document.getElementById("btn-print-chapter").click();
      const chCountSingle = document.querySelectorAll("#print-report .print-chapter").length;
      const singleHasWaterfall = Boolean(document.querySelector("#print-report .wf-connector"));
      const singleHasKpi6040 = document.querySelectorAll("#print-report .print-kpi-split-60-40").length === 1;

      document.getElementById("btn-print-all").click();
      const chCountAll = document.querySelectorAll("#print-report .print-chapter").length;
      const kpi6040Count = document.querySelectorAll("#print-report .print-kpi-split-60-40").length;
      const heroCount = document.querySelectorAll("#print-report .print-kpi-hero").length;
      const stackCount = document.querySelectorAll("#print-report .print-kpi-stack").length;
      const allText = document.getElementById("print-report").innerText;
      const projChText = document.querySelector('#print-report [data-print-chapter="Proyeksi_Kas"]')?.innerText || "";
      const hasProjHorizon =
        projChText.includes("Pos Proyeksi Kas (Rp juta)") &&
        projChText.includes("Jan '27") &&
        projChText.includes("1.389") &&
        projChText.includes("Batas Aman Kas 14 Hari") &&
        projChText.includes("Selisih dari Batas Aman 14 Hari") &&
        !projChText.includes("Lantai") &&
        !projChText.includes("Buffer");
      const cfRowsCount = document.querySelectorAll('#print-report [data-print-chapter="Arus_Kas"] .print-table tbody tr').length;
      const hasCleanNeraca = allText.includes("4. Neraca") && !allText.includes("4. Laporan Neraca") && allText.includes("Kas dan Setara Kas") && !allText.includes("GRP-1110");
      const noFiveFatInPrint = !allText.includes("Ikhtisar 5 Laporan FAT") && !allText.includes("lantai 14 hari");
      const screenHasNoTrendPrintVal = document.querySelectorAll("main .trend-print-val").length === 0;
      const printTrendVals = Array.from(document.querySelectorAll("#print-report .trend-print-val")).map((el) => el.textContent.trim());
      const printHasTrendVals = printTrendVals.length > 0 && printTrendVals.every((v) => !v.includes("jt"));
      const printBarInfoEl = document.querySelector("#print-report .chart-bar-info");
      const printBarInfoHidden = Boolean(printBarInfoEl) && getComputedStyle(printBarInfoEl).display === "none";
      return {
        chCountSingle,
        singleHasWaterfall,
        singleHasKpi6040,
        chCountAll,
        kpi6040Count,
        heroCount,
        stackCount,
        hasProjHorizon,
        cfRowsCount,
        hasCleanNeraca,
        noFiveFatInPrint,
        screenHasNoTrendPrintVal,
        printHasTrendVals,
        printBarInfoHidden,
        printCalls: window.__printCalled,
      };
    `);
    assert.deepEqual(printModeChecks, {
      chCountSingle: 1,
      singleHasWaterfall: true,
      singleHasKpi6040: true,
      chCountAll: 6,
      kpi6040Count: 6,
      heroCount: 6,
      stackCount: 6,
      hasProjHorizon: true,
      cfRowsCount: 7,
      hasCleanNeraca: true,
      noFiveFatInPrint: true,
      screenHasNoTrendPrintVal: true,
      printHasTrendVals: true,
      printBarInfoHidden: true,
      printCalls: 2,
    });

    // Uji sinkronisasi pilihan variabel KPI ke #print-report + verifikasi jumlah halaman PDF nyata via CDP Page.printToPDF (Potret & Lanskap)
    await cdp.evalJS(`
      document.querySelector('[data-kpi-slot="0"]').click();
      document.querySelector('[data-kpi-back-pick="GRP-NI"]').click();
      document.querySelector('[data-print-orient="portrait"]').click();
      document.getElementById("btn-print-chapter").click();
    `);
    await waitMs(150);
    const syncedPrintHero = await cdp.evalJS(`return document.querySelector("#print-report .print-kpi-hero-title")?.innerText || "";`);
    assert.ok(syncedPrintHero.includes("Laba Bersih"), "Kartu KPI pada #print-report wajib mengikuti pilihan variabel pengguna");

    const pdfPortraitSingle = await cdp.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, landscape: false });
    assert.equal(countPdfPages(pdfPortraitSingle.data), 1, "Cetak PDF Bab Ini (Potret) wajib tepat 1 halaman A4");

    await cdp.evalJS(`document.getElementById("btn-print-all").click();`);
    await waitMs(150);
    const portraitMetrics = await cdp.evalJS(`
      const svgValSizes = Array.from(document.querySelectorAll("#print-report .wf-print-val, #print-report .trend-print-val, #print-report .proj-print-val"))
        .map((el) => parseFloat(el.getAttribute("font-size") || "0"));
      const minSvgValFont = svgValSizes.length ? Math.min(...svgValSizes) : 0;
      const boxLiEl = document.querySelector("#print-report .print-box li");
      const boxLiPx = boxLiEl ? parseFloat(getComputedStyle(boxLiEl).fontSize) : 0;
      const tblEl = document.querySelector("#print-report .print-table");
      const tblPx = tblEl ? parseFloat(getComputedStyle(tblEl).fontSize) : 0;
      const scales = Object.fromEntries(
        Array.from(document.querySelectorAll("#print-report .print-chapter")).map((ch) => [
          ch.dataset.printChapter || "unknown",
          parseFloat(ch.dataset.printScale || "0"),
        ]),
      );
      return { svgCount: svgValSizes.length, minSvgValFont, boxLiPx, tblPx, scales };
    `);
    assert.ok(portraitMetrics.svgCount > 0 && portraitMetrics.minSvgValFont >= 14, `font-size angka batang SVG cetak wajib >= 14, dapat: ${JSON.stringify(portraitMetrics)}`);
    assert.ok(portraitMetrics.boxLiPx >= 13.3, `Ukuran huruf cetak .print-box li Potret wajib >= 10pt (13.3px), dapat: ${portraitMetrics.boxLiPx}px`);
    assert.ok(portraitMetrics.tblPx >= 13.0, `Ukuran huruf cetak .print-table Potret wajib >= 9.8pt (13.0px), dapat: ${portraitMetrics.tblPx}px`);
    for (const [chName, sc] of Object.entries(portraitMetrics.scales)) {
      assert.ok(sc >= 0.85, `Skala Potret bab ${chName} terlalu kecil (< 0.85): ${sc}`);
    }
    const checkPrintGeometry = async (orientLabel) =>
      cdp.evalJS(`
        document.body.classList.add("is-measuring-print");
        try {
          const overflows = [];
          const overlaps = [];
          for (const ch of document.querySelectorAll("#print-report .print-chapter")) {
            const name = ch.dataset.printChapter || "unknown";
            const chRect = ch.getBoundingClientRect();
            for (const tbl of ch.querySelectorAll(".print-table")) {
              const tr = tbl.getBoundingClientRect();
              if (tr.right > chRect.right + 1.5) {
                overflows.push({ chapter: name, rightOverflowPx: Math.round(tr.right - chRect.right) });
              }
            }
            const blocks = [];
            for (const sel of [".print-kpi-split-60-40", ".print-table", ".print-chart", ".print-findings-grid"]) {
              for (const el of ch.querySelectorAll(sel)) {
                const r = el.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) blocks.push({ sel, el, r });
              }
            }
            for (let i = 0; i < blocks.length; i++) {
              for (let j = i + 1; j < blocks.length; j++) {
                const a = blocks[i];
                const b = blocks[j];
                if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
                const ow = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
                const oh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
                if (ow > 2 && oh > 2) {
                  overlaps.push({ chapter: name, a: a.sel, b: b.sel, ow: Math.round(ow), oh: Math.round(oh) });
                }
              }
            }
          }
          const cfTbl = document.querySelector('#print-report [data-print-chapter="Arus_Kas"] .print-table');
          const cfFontPx = cfTbl ? parseFloat(getComputedStyle(cfTbl).fontSize) : 0;
          return { orient: "${orientLabel}", overflows, overlaps, cfFontPx };
        } finally {
          document.body.classList.remove("is-measuring-print");
        }
      `);

    const portraitGeom = await checkPrintGeometry("portrait");
    assert.deepEqual(portraitGeom.overflows, [], `Luapan horizontal tabel cetak Potret: ${JSON.stringify(portraitGeom.overflows)}`);
    assert.deepEqual(portraitGeom.overlaps, [], `Tumpang tindih elemen cetak Potret: ${JSON.stringify(portraitGeom.overlaps)}`);
    assert.ok(portraitGeom.cfFontPx >= 14.4, `Huruf tabel cetak Arus Kas Potret wajib >= 10.8pt (14.4px), dapat: ${portraitGeom.cfFontPx}px`);

    const pdfPortraitAll = await cdp.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, landscape: false });
    assert.equal(countPdfPages(pdfPortraitAll.data), 6, "Cetak Paket 6 Bab (Potret) wajib tepat 6 halaman A4");

    await cdp.evalJS(`
      document.querySelector('[data-print-orient="landscape"]').click();
      document.getElementById("btn-print-chapter").click();
    `);
    await waitMs(150);
    const pdfLandscapeSingle = await cdp.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, landscape: true });
    assert.equal(countPdfPages(pdfLandscapeSingle.data), 1, "Cetak PDF Bab Ini (Lanskap) wajib tepat 1 halaman A4");

    await cdp.evalJS(`document.getElementById("btn-print-all").click();`);
    await waitMs(150);
    const landscapeMetrics = await cdp.evalJS(`
      const boxLiEl = document.querySelector("#print-report .print-box li");
      const boxLiPx = boxLiEl ? parseFloat(getComputedStyle(boxLiEl).fontSize) : 0;
      const tblEl = document.querySelector("#print-report .print-table");
      const tblPx = tblEl ? parseFloat(getComputedStyle(tblEl).fontSize) : 0;
      const scales = Object.fromEntries(
        Array.from(document.querySelectorAll("#print-report .print-chapter")).map((ch) => [
          ch.dataset.printChapter || "unknown",
          parseFloat(ch.dataset.printScale || "0"),
        ]),
      );
      return { boxLiPx, tblPx, scales };
    `);
    assert.ok(landscapeMetrics.boxLiPx >= 13.3, `Ukuran huruf cetak .print-box li Lanskap wajib >= 10pt (13.3px), dapat: ${landscapeMetrics.boxLiPx}px`);
    assert.ok(landscapeMetrics.tblPx >= 13.0, `Ukuran huruf cetak .print-table Lanskap wajib >= 9.8pt (13.0px), dapat: ${landscapeMetrics.tblPx}px`);
    for (const [chName, sc] of Object.entries(landscapeMetrics.scales)) {
      assert.ok(sc >= 0.85, `Skala Lanskap bab ${chName} terlalu kecil (< 0.85): ${sc}`);
    }
    const landscapeGeom = await checkPrintGeometry("landscape");
    assert.deepEqual(landscapeGeom.overflows, [], `Luapan horizontal tabel cetak Lanskap: ${JSON.stringify(landscapeGeom.overflows)}`);
    assert.deepEqual(landscapeGeom.overlaps, [], `Tumpang tindih elemen cetak Lanskap: ${JSON.stringify(landscapeGeom.overlaps)}`);
    assert.ok(landscapeGeom.cfFontPx >= 14.4, `Huruf tabel cetak Arus Kas Lanskap wajib >= 10.8pt (14.4px), dapat: ${landscapeGeom.cfFontPx}px`);
    console.log("PRINT_SCALES_PORTRAIT:", JSON.stringify(portraitMetrics.scales));
    console.log("PRINT_SCALES_LANDSCAPE:", JSON.stringify(landscapeMetrics.scales));
    const pdfLandscapeAll = await cdp.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, landscape: true });
    assert.equal(countPdfPages(pdfLandscapeAll.data), 6, "Cetak Paket 6 Bab (Lanskap) wajib tepat 6 halaman A4");

    // Reset KPI Laba_Rugi kembali ke bawaan dan bersihkan orientasi kembali ke portrait
    await cdp.evalJS(`
      document.querySelector('[data-kpi-slot="0"]').click();
      document.querySelector('[data-kpi-reset="hero"]').click();
      document.querySelector('[data-print-orient="portrait"]').click();
    `);

    // Verifikasi pemilih entitas 3 tingkat + cabang L/R & Kas (pnl_cash_only) di Analis & Laporan Resmi
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::unit_01_cabang_a"]').click();
    `);
    await waitMs(350);
    const branchUiCheck = await cdp.evalJS(`
      const switcherItems = Array.from(document.querySelectorAll("#unit-popover-menu .unit-opt"));
      const hasBranchClass = switcherItems.some((el) => el.classList.contains("is-branch"));
      document.getElementById("btn-analyst-dropdown")?.click();
      document.querySelector('#analyst-dropdown [data-ws="analyst"]')?.click();
      await new Promise((r) => setTimeout(r, 250));
      const hasScopeBadge = Boolean(document.getElementById("badge-scope-pnl-cash"));
      document.querySelector('[data-an-sub="Neraca"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const hasAnalystConsolPanel = Boolean(document.getElementById("analyst-parent-consolidated-box"));
      document.querySelector('[data-ws="reporting"]').click();
      await new Promise((r) => setTimeout(r, 250));
      const hasRepBanner = Boolean(document.getElementById("reporting-branch-scope-banner"));
      document.querySelector('[data-rep-ch="Neraca"]').click();
      await new Promise((r) => setTimeout(r, 150));
      const hasRepNeracaConsol = Boolean(document.getElementById("reporting-neraca-consolidated"));
      return { hasBranchClass, hasScopeBadge, hasAnalystConsolPanel, hasRepBanner, hasRepNeracaConsol };
    `);
    assert.deepEqual(
      branchUiCheck,
      { hasBranchClass: true, hasScopeBadge: true, hasAnalystConsolPanel: true, hasRepBanner: true, hasRepNeracaConsol: true },
      "Cabang 3 tingkat bertipe pnl_cash_only wajib tampil terindentasi serta menampilkan panel konsolidasi induk pada Neraca",
    );
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::unit_01"]').click();
    `);
    await waitMs(350);

    // Verify Halaman Admin 4 tab utama (Operator, Entitas, LLM Multi-Profil, Pengingat & WA 3 sub-tab) dengan Panel Samping + Modal Konfirmasi
    await cdp.evalJS(`document.querySelector('[data-ws="admin"]').click();`);
    await waitMs(300);

    // 1. Tab Operator: buka Panel Samping Tambah Operator, pakai preset Admin Grup, submit, tutup Escape
    await cdp.evalJS(`document.getElementById("btn-open-create-user").click();`);
    await waitMs(180);
    const adminOperatorCheck = await cdp.evalJS(`
      const drawerVisible = Boolean(document.getElementById("admin-user-drawer-form"));
      document.querySelector('[data-role-preset="admin_group"]').click();
      document.getElementById("adm-drw-username").value = "direksi_uji";
      document.getElementById("adm-drw-fullname").value = "Direktur Uji";
      document.getElementById("adm-drw-password").value = "SandiDireksi2026!";
      document.getElementById("admin-user-drawer-form").requestSubmit();
      return { drawerVisible };
    `);
    await waitMs(250);
    assert.equal(adminOperatorCheck.drawerVisible, true, "Panel Samping Tambah Operator wajib terbuka");
    assert.ok((fx.lastUserCreatePayload?.scopes || []).length >= 2, "POST /admin/users wajib mengirim scopes matriks per entitas");

    // Ubah Operator melalui Panel Samping dan tutup dengan Escape
    await cdp.evalJS(`document.querySelector('[data-admin-user-edit="u1"]').click();`);
    await waitMs(180);
    const escClosedUserDrawer = await cdp.evalJS(`
      const wasOpen = Boolean(document.getElementById("admin-user-drawer-form"));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return wasOpen && !document.getElementById("admin-user-drawer-form");
    `);
    assert.equal(escClosedUserDrawer, true, "Panel Samping Admin wajib tertutup oleh tombol Escape");

    await cdp.evalJS(`document.querySelector('[data-admin-user-edit="u1"]').click();`);
    await waitMs(180);
    await cdp.evalJS(`
      const cabangChk = document.querySelector('input[data-matrix-ent="unit_01_cabang_a"][data-matrix-perm="read"]');
      if (cabangChk) cabangChk.checked = true;
      document.getElementById("admin-user-drawer-form").requestSubmit();
    `);
    await waitMs(250);
    assert.ok(
      (fx.lastUserPatchPayload?.scopes || []).some((s) => s.entity_id === "unit_01_cabang_a"),
      "Simpan Panel Samping Ubah Operator wajib mengirim PATCH /admin/users/{id} dengan matriks per entitas",
    );

    // 2. Tab Entitas: buat cabang baru melalui Panel Samping
    await cdp.evalJS(`document.querySelector('[data-admin-tab="entities"]').click();`);
    await waitMs(200);
    await cdp.evalJS(`document.getElementById("btn-open-create-entity").click();`);
    await waitMs(180);
    const adminBranchCheck = await cdp.evalJS(`
      const tblText = document.querySelector("main table")?.innerText || "";
      const selLvl = document.getElementById("adm-ent-level");
      selLvl.value = "branch";
      selLvl.dispatchEvent(new Event("change"));
      const parentVisible = getComputedStyle(document.getElementById("adm-ent-parent-wrap")).display !== "none";
      document.getElementById("adm-ent-id").value = "unit_01_cabang_b";
      document.getElementById("adm-ent-name").value = "Cabang Senopati";
      document.getElementById("adm-ent-sector").value = "fnb_hospitality";
      document.getElementById("adm-ent-parent").value = "unit_01";
      document.getElementById("adm-ent-scope").value = "pnl_cash_only";
      document.getElementById("adm-ent-erp").value = "SNP-02";
      document.getElementById("adm-ent-aliases").value = "senopati, cabang senopati";
      document.getElementById("admin-entity-drawer-form").requestSubmit();
      return {
        showsBranchInTable: tblText.includes("Cabang Kemang") && tblText.includes("KMG-01"),
        parentVisible,
      };
    `);
    await waitMs(250);
    assert.deepEqual(adminBranchCheck, { showsBranchInTable: true, parentVisible: true }, "Tab Entitas Admin wajib menampilkan hierarki cabang & Panel Samping pembuatan cabang");
    assert.equal(fx.lastUpsertEntityPayload?.entity_level, "branch");
    assert.equal(fx.lastUpsertEntityPayload?.parent_entity_id, "unit_01");
    assert.deepEqual(fx.lastUpsertEntityPayload?.wa_aliases, ["senopati", "cabang senopati"]);

    // 3. Tab Konfigurasi LLM: urutan penyedia & uji per profil
    await cdp.evalJS(`document.querySelector('[data-admin-tab="llm"]').click();`);
    await waitMs(250);
    await cdp.evalJS(`document.querySelector('[data-admin-llm-test="p_gem"]').click();`);
    await waitMs(250);
    const adminLlmCheck = await cdp.evalJS(`
      const txt = document.querySelector("main").innerText;
      const tabCount = document.querySelectorAll("[data-admin-tab]").length;
      return {
        tabCount,
        hasChain: txt.includes("Urutan Penyedia (Utama, Cadangan, Deterministik)"),
        hasTestPass: txt.includes("142 ms"),
      };
    `);
    assert.deepEqual(adminLlmCheck, { tabCount: 4, hasChain: true, hasTestPass: true }, "Tab Konfigurasi LLM wajib menampilkan urutan penyedia dan hasil uji profil");

    // 3b. Sub-tab Konteks Perusahaan (Lapis 1): daftar, tambah, ubah, hapus
    await cdp.evalJS(`document.querySelector('[data-admin-llm-subtab="context"]').click();`);
    await waitMs(250);
    const ctxInitialOk = await cdp.evalJS(`return document.getElementById("admin-context-panel")?.innerText.includes("Batas Aman Kas Grup") === true;`);
    assert.equal(ctxInitialOk, true, "Sub-tab Konteks Perusahaan wajib memuat entri awal");
    await cdp.evalJS(`
      document.getElementById("adm-ctx-category").value = "glossary";
      document.getElementById("adm-ctx-title").value = "Definisi Margin Kontribusi";
      document.getElementById("adm-ctx-content").value = "Pendapatan bersih dikurangi biaya variabel langsung.";
      document.getElementById("admin-context-form").requestSubmit();
    `);
    await waitMs(250);
    const ctxAddedOk = await cdp.evalJS(`return document.getElementById("admin-context-panel")?.innerText.includes("Definisi Margin Kontribusi") === true;`);
    assert.equal(ctxAddedOk, true, "Entri Konteks Perusahaan baru wajib tampil setelah disimpan");
    await cdp.evalJS(`
      const editBtn = Array.from(document.querySelectorAll("[data-admin-ctx-edit]")).pop();
      editBtn?.click();
    `);
    await waitMs(150);
    await cdp.evalJS(`
      document.getElementById("adm-ctx-title").value = "Definisi Margin Kontribusi Bersih";
      document.getElementById("admin-context-form").requestSubmit();
    `);
    await waitMs(250);
    const ctxEditedOk = await cdp.evalJS(`return document.getElementById("admin-context-panel")?.innerText.includes("Definisi Margin Kontribusi Bersih") === true;`);
    assert.equal(ctxEditedOk, true, "Perubahan entri Konteks Perusahaan wajib tersimpan");
    await cdp.evalJS(`
      const delBtn = Array.from(document.querySelectorAll("[data-admin-ctx-delete]")).pop();
      delBtn?.click();
    `);
    await waitMs(250);
    const ctxDeletedOk = await cdp.evalJS(`return document.getElementById("admin-context-panel")?.innerText.includes("Definisi Margin Kontribusi Bersih") === false;`);
    assert.equal(ctxDeletedOk, true, "Entri Konteks Perusahaan yang dihapus wajib hilang dari tabel");

    // 3c. Sub-tab Kuota & Jejak LLM
    await cdp.evalJS(`document.querySelector('[data-admin-llm-subtab="traces"]').click();`);
    await waitMs(250);
    const tracesCheck = await cdp.evalJS(`
      const txt = document.getElementById("admin-traces-panel")?.innerText || "";
      return {
        hasQuota: txt.includes("18 / 250"),
        hasAuditRate: txt.includes("100,0%"),
        hasFallbackRate: txt.includes("50,0%"),
        hasAvgLatency: txt.includes("216 ms"),
        rows: document.querySelectorAll("#admin-traces-panel tbody tr").length,
      };
    `);
    assert.deepEqual(tracesCheck, { hasQuota: true, hasAuditRate: true, hasFallbackRate: true, hasAvgLatency: true, rows: 2 }, "Sub-tab Kuota & Jejak LLM wajib menampilkan ringkasan kuota WIB, metrik, dan tabel log");

    // Verifikasi tombol lipat Rincian (2) membuka dan menutup langkah eksekusi
    const traceEmptyOk = await cdp.evalJS(`
      const row2 = document.querySelector('[data-trace-row="tr_2"]');
      return Boolean(row2 && row2.innerText.includes("0 langkah") && !row2.querySelector('[data-toggle-trace]'));
    `);
    assert.equal(traceEmptyOk, true, "Baris jejak tanpa langkah wajib menampilkan teks 0 langkah");

    await cdp.evalJS(`document.querySelector('[data-toggle-trace="tr_1"]')?.click();`);
    await waitMs(140);
    const traceExpandedCheck = await cdp.evalJS(`
      const btn = document.querySelector('[data-toggle-trace="tr_1"]');
      const detail = document.querySelector('[data-trace-detail="tr_1"]');
      const txt = detail?.innerText || "";
      return {
        expanded: btn?.getAttribute("aria-expanded") === "true",
        label: btn?.textContent?.trim(),
        hasCompareLabel: txt.includes("Bandingkan Antarunit"),
        hasKnowledgeLabel: txt.includes("Pengetahuan Perusahaan"),
        hasEntities: txt.includes("unit_01") && txt.includes("induk_group_01"),
        hasLatency: txt.includes("145") && txt.includes("82"),
        hasStatus: txt.includes("ok"),
        detailRows: detail?.querySelectorAll(".admin-trace-steps-table tbody tr").length ?? 0,
      };
    `);
    assert.deepEqual(
      traceExpandedCheck,
      {
        expanded: true,
        label: "Rincian (2)",
        hasCompareLabel: true,
        hasKnowledgeLabel: true,
        hasEntities: true,
        hasLatency: true,
        hasStatus: true,
        detailRows: 2,
      },
      "Klik Rincian (2) wajib membuka sub-tabel langkah eksekusi berbahasa Indonesia lengkap dengan entitas, latensi, dan status",
    );

    await cdp.evalJS(`document.querySelector('[data-toggle-trace="tr_1"]')?.click();`);
    await waitMs(100);
    const traceCollapsedOk = await cdp.evalJS(`
      const btn = document.querySelector('[data-toggle-trace="tr_1"]');
      return btn?.getAttribute("aria-expanded") === "false" && !document.querySelector('[data-trace-detail="tr_1"]');
    `);
    assert.equal(traceCollapsedOk, true, "Klik ulang Rincian (2) wajib menutup baris rincian langkah");

    // 3c2. Sub-tab Dokumen & Kamus (Hybrid RAG + Kamus Metrik Resmi)
    await cdp.evalJS(`document.querySelector('[data-admin-llm-subtab="knowledge"]').click();`);
    await waitMs(250);
    const knowledgeInitOk = await cdp.evalJS(`
      const docTxt = document.getElementById("admin-knowledge-panel")?.innerText || "";
      const semTxt = document.getElementById("admin-semantic-panel")?.innerText || "";
      return {
        hasInitialDoc: docTxt.includes("Kebijakan Tutup Buku Grup") && docTxt.includes("Grup"),
        hasSemanticVersion: semTxt.includes("1.0.0"),
        hasMetricRow: semTxt.includes("Margin Laba Bersih") && semTxt.includes("net_margin_pct") && semTxt.includes("(GRP-NI / GRP-4100) * 100") && semTxt.includes("NPM"),
      };
    `);
    assert.deepEqual(
      knowledgeInitOk,
      { hasInitialDoc: true, hasSemanticVersion: true, hasMetricRow: true },
      "Sub-tab Dokumen & Kamus wajib menampilkan dokumen awal bercakupan Grup dan tabel Kamus Metrik Resmi",
    );

    await cdp.evalJS(`
      document.getElementById("adm-kdoc-title").value = "SOP Rekonsiliasi Kas Harian";
      document.getElementById("adm-kdoc-type").value = "sop";
      document.getElementById("adm-kdoc-source").value = "SOP-KAS-02";
      document.getElementById("adm-kdoc-content").value = "Kasir menyetor mutasi harian maksimal pukul 17.00 WIB.";
      document.getElementById("admin-knowledge-form").requestSubmit();
    `);
    await waitMs(280);
    const kdocAddedOk = await cdp.evalJS(`
      const docTxt = document.getElementById("admin-knowledge-panel")?.innerText || "";
      return docTxt.includes("SOP Rekonsiliasi Kas Harian") && docTxt.includes("SOP-KAS-02");
    `);
    assert.equal(kdocAddedOk, true, "Dokumen pengetahuan baru wajib tampil setelah disimpan");

    await cdp.evalJS(`
      const rows = Array.from(document.querySelectorAll("[data-admin-kdoc-row]"));
      const target = rows.find((r) => r.innerText.includes("SOP Rekonsiliasi Kas Harian"));
      target?.querySelector("[data-admin-kdoc-delete]")?.click();
    `);
    await waitMs(280);
    const kdocDeletedOk = await cdp.evalJS(`
      const docTxt = document.getElementById("admin-knowledge-panel")?.innerText || "";
      return !docTxt.includes("SOP Rekonsiliasi Kas Harian");
    `);
    assert.equal(kdocDeletedOk, true, "Dokumen pengetahuan yang dihapus wajib hilang dari tabel");

    // 3d. Uji Halaman Tren Kinerja + Ruang Analis (Catatan Konteks Unit Lapis 2)
    await openAnalystMenuItem("trends");
    const trendsMainCheck = await cdp.evalJS(`
      const h1Txt = document.querySelector("h1")?.textContent || "";
      const rootTxt = document.getElementById("trends-root")?.textContent || "";
      const metrics = Array.from(document.querySelectorAll("[data-trends-metric]")).map((b) => b.textContent.trim());
      const hasMix = Boolean(document.getElementById("trends-mix-svg"));
      const hasBridge = ["span", "mom", "budget"].every((k) => Boolean(document.querySelector('[data-trends-bridge="' + k + '"]')));
      const copyOk =
        rootTxt.includes("Data yang Ditampilkan") &&
        rootTxt.includes("Unduh Excel (.xlsx)") &&
        rootTxt.includes("Nilai (Rp)") &&
        rootTxt.includes("Persentase (%)") &&
        rootTxt.includes("Beban Usaha (%)") &&
        rootTxt.includes("Perubahan Rentang") &&
        !rootTxt.includes("Jembatan") &&
        !rootTxt.includes("Suplemen");
      return {
        titleOk: h1Txt.includes("Tren Kinerja"),
        metricsOk: JSON.stringify(metrics) === JSON.stringify(["Pendapatan Bersih", "EBITDA", "Laba Usaha", "Arus Kas Operasi"]),
        hasMix,
        hasBridge,
        copyOk,
      };
    `);
    assert.deepEqual(trendsMainCheck, { titleOk: true, metricsOk: true, hasMix: true, hasBridge: true, copyOk: true }, "Halaman Tren Kinerja wajib menampilkan 4 metrik, grafik rincian, 3 dasar pembanding, dan diksi formal EYD");
    const trendsHeaderCheck = await cdp.evalJS(`
      const band = document.querySelector(".tonal-band");
      const fields = Array.from(band?.querySelectorAll(".ctx-controls .field") || []);
      const rects = fields.map((f) => f.getBoundingClientRect());
      const bottoms = rects.map((r) => Math.round(r.bottom));
      const labels = fields.map((f) => (f.querySelector(".field-label, label")?.textContent || "").trim());
      return {
        noCtxRight: band?.querySelector(".ctx-right") === null,
        noRekonText: !(band?.textContent || "").includes("Rekonsiliasi"),
        labels,
        oneRow: bottoms.length === 3 && Math.max(...bottoms) - Math.min(...bottoms) <= 4,
      };
    `);
    assert.deepEqual(
      trendsHeaderCheck,
      {
        noCtxRight: true,
        noRekonText: true,
        labels: ["Siklus Laporan", "Rentang Periode", "Periode Akhir"],
        oneRow: true,
      },
      `Header Tren Kinerja wajib tanpa lencana Rekonsiliasi dan 3 kontrol sejajar 1 baris: ${JSON.stringify(trendsHeaderCheck)}`,
    );
    await cdp.evalJS(`document.querySelector('[data-trends-metric="ebitda"]')?.click();`);
    await waitMs(220);
    // Uji pemilih 16 pos keuangan (#trends-metric-more): total_assets & cash tersinkron dua arah dengan 4 tombol cepat
    await cdp.evalJS(`
      const sel = document.getElementById("trends-metric-more");
      sel.value = "total_assets";
      sel.dispatchEvent(new Event("change"));
    `);
    await waitMs(220);
    const moreAssetsCheck = await cdp.evalJS(`
      const selVal = document.getElementById("trends-metric-more")?.value;
      const nonePressed = Array.from(document.querySelectorAll("[data-trends-metric]")).every((b) => b.getAttribute("aria-pressed") === "false");
      const h2Txt = document.querySelector("#trends-root h2")?.innerText || "";
      return { selVal, nonePressed, hasAssets: h2Txt.includes("Total Aset") };
    `);
    assert.deepEqual(moreAssetsCheck, { selVal: "total_assets", nonePressed: true, hasAssets: true }, "Pemilih #trends-metric-more harus memuat Total Aset dan melepas tombol cepat");
    await cdp.evalJS(`
      const sel = document.getElementById("trends-metric-more");
      sel.value = "cash";
      sel.dispatchEvent(new Event("change"));
    `);
    await waitMs(220);
    const moreCashOk = await cdp.evalJS(`return (document.querySelector("#trends-root h2")?.innerText || "").includes("Kas & Setara Kas");`);
    assert.equal(moreCashOk, true, "Pemilih #trends-metric-more harus memuat Kas & Setara Kas");

    // Uji cache klien: kembali ke EBITDA tidak memicu request jaringan baru
    const reqsBeforeCachedEbitda = fx.trendsRequests || 0;
    await cdp.evalJS(`document.querySelector('[data-trends-metric="ebitda"]')?.click();`);
    await waitMs(120);
    const cachedSyncCheck = await cdp.evalJS(`
      return {
        selReset: document.getElementById("trends-metric-more")?.value === "",
        ebitdaPressed: document.querySelector('[data-trends-metric="ebitda"]')?.getAttribute("aria-pressed") === "true",
      };
    `);
    assert.equal(fx.trendsRequests || 0, reqsBeforeCachedEbitda, "Cache hit EBITDA tidak boleh memicu request jaringan baru");
    assert.deepEqual(cachedSyncCheck, { selReset: true, ebitdaPressed: true }, "Klik tombol cepat wajib mengembalikan #trends-metric-more ke Pos Lainnya...");

    // Pastikan tab Neraca 3 Periode sudah dihapus dari Halaman Tren
    const noBalance3pTab = await cdp.evalJS(`
      return document.querySelector('[data-trends-supp="balance3p"]') === null &&
             !document.querySelector("#trends-root")?.innerText.includes("Neraca 3 Periode");
    `);
    assert.equal(noBalance3pTab, true, "Tab Neraca 3 Periode tidak boleh lagi tampil di Halaman Tren");

    // Uji Opsi 1: tanpa pop-up melayang, hover kolom memperbarui #trends-tap-strip tanpa menggeser scrollY
    const tapStripHoverCheck = await cdp.evalJS(`
      window.scrollTo(0, 220);
      const beforeY = window.scrollY;
      const cols = Array.from(document.querySelectorAll("#trends-mix-svg [data-trends-col]"));
      const tooltipEl = document.getElementById("trends-mix-tooltip");
      const strip = document.getElementById("trends-tap-strip");
      cols[0]?.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
      const hoverTxt = strip?.innerText || "";
      const afterHoverY = window.scrollY;
      cols[0]?.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false }));
      const leaveTxt = strip?.innerText || "";
      const afterLeaveY = window.scrollY;
      return {
        noPopup: tooltipEl === null,
        hoverUpdated: hoverTxt.includes("Menyorot bulan:") && hoverTxt.includes("Jul 26"),
        leaveRestored: leaveTxt.includes("Bulan dipilih:"),
        sameScrollY: afterHoverY === beforeY && afterLeaveY === beforeY,
      };
    `);
    assert.deepEqual(
      tapStripHoverCheck,
      { noPopup: true, hoverUpdated: true, leaveRestored: true, sameScrollY: true },
      `Hover kolom grafik wajib memperbarui panel rincian bawah tanpa pop-up melayang atau menggeser scrollY: ${JSON.stringify(tapStripHoverCheck)}`,
    );

    // Uji in-place sync menjaga window.scrollY saat berpindah Persentase (%) / Nilai (Rp) / fokus batang
    const scrollCheck = await cdp.evalJS(`
      window.scrollTo(0, 220);
      const beforeY = window.scrollY;
      document.querySelector('[data-trends-mix="pct"]')?.click();
      const afterMixY = window.scrollY;
      document.querySelector('[data-trends-mix="rp"]')?.click();
      const afterRpY = window.scrollY;
      document.querySelector('#trends-mix-svg [data-trends-col="0"]')?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      const afterColY = window.scrollY;
      return { moved: beforeY > 0, sameMix: afterMixY === beforeY, sameRp: afterRpY === beforeY, sameCol: afterColY === beforeY };
    `);
    assert.deepEqual(scrollCheck, { moved: true, sameMix: true, sameRp: true, sameCol: true }, "Perpindahan tampilan lokal Tren Kinerja tidak boleh melompat ke scrollY 0");

    // Uji klik sel bulan awal (Jul 26 / 2026-07) memanggil /drilldown periode 2026-07 dan laci menampilkan Jul 26
    await cdp.evalJS(`document.querySelector('[data-trends-bridge="budget"]')?.click();`);
    await waitMs(220);
    await cdp.evalJS(`document.querySelector('td[data-trends-seg-idx="0"][data-trends-period-idx="0"]')?.click();`);
    await waitMs(240);
    const trendsDrawerOk = await cdp.evalJS(`
      const d = document.getElementById("trends-audit-drawer");
      const txt = d?.innerText || "";
      return {
        open: Boolean(d?.classList.contains("is-open")),
        hasAsk: Boolean(document.getElementById("btn-trends-ask-fiannce")),
        hasJul: txt.includes("Jul 26"),
      };
    `);
    assert.deepEqual(trendsDrawerOk, { open: true, hasAsk: true, hasJul: true }, "Klik sel bulan Jul 26 wajib membuka Laci Audit periode Jul 26");
    assert.ok(String(fx.lastDrilldownUrl || "").includes("/2026-07/drilldown"), `Drilldown wajib memanggil periode 2026-07, dapat: ${fx.lastDrilldownUrl}`);

    // Uji unit tunggal 1 baris tidak merender tr.is-total (memakai metrik inventory pada mock)
    await cdp.evalJS(`document.getElementById("btn-close-trends-drawer")?.click();`);
    await waitMs(120);
    await cdp.evalJS(`
      const sel = document.getElementById("trends-metric-more");
      sel.value = "inventory";
      sel.dispatchEvent(new Event("change"));
    `);
    await waitMs(220);
    const singleSegOk = await cdp.evalJS(`
      const heading = document.querySelector(".trends-supp-heading")?.innerText.trim() || "";
      const totalRows = document.querySelectorAll(".trends-fin-table tbody tr.is-total").length;
      return { heading, totalRows };
    `);
    assert.deepEqual(singleSegOk, { heading: "Ringkasan per Bulan", totalRows: 0 }, "Data 1 baris tidak boleh merender baris Total ganda");
    await cdp.evalJS(`document.querySelector('[data-trends-metric="ebitda"]')?.click();`);
    await waitMs(180);

    // Uji tombol Tanya Fiannce tentang Pos Ini membuka Fiannce
    await cdp.evalJS(`document.querySelector('td[data-trends-seg-idx="0"][data-trends-period-idx="0"]')?.click();`);
    await waitMs(220);
    await cdp.evalJS(`document.getElementById("btn-trends-ask-fiannce")?.click();`);
    await waitMs(260);
    const askFiannceOpened = await cdp.evalJS(`
      return document.getElementById("assistant-panel")?.classList.contains("is-open") === true;
    `);
    assert.equal(askFiannceOpened, true, "Tombol Tanya Fiannce tentang Pos Ini wajib membuka Fiannce");
    await cdp.evalJS(`document.getElementById("btn-assistant-close")?.click();`);
    await waitMs(240);

    // Uji regresi tombol rentang periode (12 -> 3 -> 6) dan sinkronisasi aria-pressed + kolom grafik
    for (const r of [12, 3, 6]) {
      await cdp.evalJS(`document.querySelector('[data-trends-range="${r}"]')?.click();`);
      await waitMs(220);
      const rangeCheck = await cdp.evalJS(`
        const states = [3, 6, 12].map((val) => ({
          val,
          pressed: document.querySelector('[data-trends-range="' + val + '"]')?.getAttribute("aria-pressed"),
        }));
        const colCount = document.querySelectorAll("#trends-mix-svg [data-trends-col]").length;
        return { states, colCount };
      `);
      assert.deepEqual(
        rangeCheck,
        {
          states: [3, 6, 12].map((val) => ({ val, pressed: String(val === r) })),
          colCount: r,
        },
        `Rentang ${r} Bulan wajib menyinkronkan aria-pressed dan jumlah kolom grafik`,
      );
    }

    // Uji regresi: Monitoring -> Tren (cache hit), gulir ke bawah, lalu buka Laci Audit tetap fixed di viewport
    await cdp.evalJS(`document.getElementById("btn-close-trends-drawer")?.click();`);
    await waitMs(120);
    await cdp.evalJS(`
      const btn = Array.from(document.querySelectorAll('[data-ws="monitoring"]')).find((b) => b.offsetParent !== null);
      if (btn) btn.click();
    `);
    await waitMs(240);
    await openAnalystMenuItem("trends");
    await waitMs(280);
    const drawerAnchorCheck = await cdp.evalJS(`
      window.scrollTo(0, 380);
      const beforeY = window.scrollY;
      document.querySelector('td[data-trends-seg-idx="0"][data-trends-period-idx="0"]')?.click();
      return { beforeY };
    `);
    await waitMs(260);
    const drawerFixedCheck = await cdp.evalJS(`
      const slot = document.getElementById("workspace-slot");
      const drawer = document.getElementById("trends-audit-drawer");
      const rect = drawer?.getBoundingClientRect();
      return {
        open: Boolean(drawer?.classList.contains("is-open")),
        slotTransform: slot ? getComputedStyle(slot).transform : "",
        top: rect ? Math.round(rect.top) : -1,
        height: rect ? Math.round(rect.height) : -1,
        innerHeight: window.innerHeight,
        scrollY: window.scrollY,
        beforeY: ${Number(drawerAnchorCheck?.beforeY || 0)},
      };
    `);
    assert.equal(drawerFixedCheck.open, true, "Laci Audit wajib terbuka setelah berpindah Monitoring -> Tren");
    assert.equal(drawerFixedCheck.slotTransform, "none", `transform pada #workspace-slot harus none setelah animasi: ${drawerFixedCheck.slotTransform}`);
    assert.equal(drawerFixedCheck.top, 0, `Posisi top Laci Audit wajib 0 pada viewport desktop, dapat: ${drawerFixedCheck.top}`);
    assert.equal(drawerFixedCheck.height, drawerFixedCheck.innerHeight, `Tinggi Laci Audit wajib sama dengan window.innerHeight (${drawerFixedCheck.innerHeight}), dapat: ${drawerFixedCheck.height}`);
    assert.ok(drawerFixedCheck.beforeY > 0 && drawerFixedCheck.scrollY > 0, `scrollY tidak boleh melompat ke 0 saat membuka Laci Audit: ${JSON.stringify(drawerFixedCheck)}`);
    await cdp.evalJS(`document.getElementById("btn-close-trends-drawer")?.click();`);
    await waitMs(140);

    await openAnalystMenuItem("analyst");

    // Catatan Konteks Unit (Lapis 2): buka, tambah, ubah, hapus
    await cdp.evalJS(`document.getElementById("btn-toggle-entity-notes").click();`);
    await waitMs(220);
    const noteInitOk = await cdp.evalJS(`return document.getElementById("card-entity-notes")?.innerText.includes("Penutupan parsial dapur utama") === true;`);
    assert.equal(noteInitOk, true, "Panel Catatan Konteks Unit wajib memuat catatan awal");
    await cdp.evalJS(`
      document.getElementById("en-note-type").value = "variance";
      document.getElementById("en-content").value = "Lonjakan biaya pengiriman akibat cuaca ekstrem akhir tahun.";
      document.getElementById("entity-note-form").requestSubmit();
    `);
    await waitMs(260);
    const noteAddedOk = await cdp.evalJS(`return document.getElementById("card-entity-notes")?.innerText.includes("Lonjakan biaya pengiriman") === true;`);
    assert.equal(noteAddedOk, true, "Catatan Konteks Unit baru wajib tampil");
    await cdp.evalJS(`document.querySelector("[data-edit-entity-note]")?.click();`);
    await waitMs(100);
    await cdp.evalJS(`
      document.getElementById("en-content").value = "Lonjakan biaya pengiriman terkendali pada minggu keempat.";
      document.getElementById("entity-note-form").requestSubmit();
    `);
    await waitMs(260);
    const noteEditedOk = await cdp.evalJS(`return document.getElementById("card-entity-notes")?.innerText.includes("terkendali pada minggu keempat") === true;`);
    assert.equal(noteEditedOk, true, "Perubahan Catatan Konteks Unit wajib tampil");
    await cdp.evalJS(`document.querySelector("[data-delete-entity-note]")?.click();`);
    await waitMs(260);
    const noteDeletedOk = await cdp.evalJS(`return document.getElementById("card-entity-notes")?.innerText.includes("terkendali pada minggu keempat") === false;`);
    assert.equal(noteDeletedOk, true, "Catatan Konteks Unit yang dihapus wajib hilang");

    // 3e. Uji Asisten Web Fiannce (logo bulat, sapaan awal, perbesar melayang, WA typing, Paket Direksi, pemilih internal, Ke Bawah)
    const reqsBeforeChat = fx.assistantRequests || 0;
    const launcherCheck = await cdp.evalJS(`
      const btn = document.getElementById("assistant-launcher");
      return {
        noText: (btn?.textContent || "").trim() === "",
        ariaLabel: btn?.getAttribute("aria-label"),
        hasSvg: Boolean(btn?.querySelector("svg")),
      };
    `);
    assert.deepEqual(launcherCheck, { noText: true, ariaLabel: "Buka Fiannce", hasSvg: true }, "Peluncur Fiannce wajib bulat logo saja tanpa teks");

    await cdp.evalJS(`document.getElementById("assistant-launcher").click();`);
    await waitMs(120);
    const dockOpenCheck = await cdp.evalJS(`
      const p = document.getElementById("assistant-panel");
      const inp = document.getElementById("assistant-input");
      const inpSt = inp ? getComputedStyle(inp) : null;
      const inpHandle = document.getElementById("assistant-input-resize-handle");
      const panelHandle = document.getElementById("assistant-panel-resize-handle");
      const txt = p?.innerText || "";
      return {
        open: p?.classList.contains("is-open") === true,
        ariaHidden: p?.getAttribute("aria-hidden"),
        hasWelcome: txt.includes("Selamat datang di Fiannce"),
        hasNoNewThreadBtn: document.getElementById("btn-assistant-new-thread") === null,
        hasNoDivider: document.querySelectorAll(".assistant-context-divider").length === 0,
        hasNoHint: document.querySelectorAll(".assistant-composer-hint").length === 0,
        hasNoPrototype: !txt.includes("PROTOTYPE"),
        inputResizeNone: inpSt?.resize === "none",
        inputThinScroll: inpSt?.scrollbarWidth === "thin",
        handlesReady:
          inpHandle?.getAttribute("role") === "separator" &&
          panelHandle?.getAttribute("role") === "separator" &&
          getComputedStyle(inpHandle).touchAction === "none" &&
          getComputedStyle(panelHandle).touchAction === "none",
      };
    `);
    assert.deepEqual(
      dockOpenCheck,
      {
        open: true,
        ariaHidden: "false",
        hasWelcome: true,
        hasNoNewThreadBtn: true,
        hasNoDivider: true,
        hasNoHint: true,
        hasNoPrototype: true,
        inputResizeNone: true,
        inputThinScroll: true,
        handlesReady: true,
      },
      "Panel Fiannce wajib menampilkan sapaan awal, scrollbar tipis gelap kotak ketik, resize: none, dan 2 gagang tarik atas tanpa elemen lama",
    );

    // Uji mode perbesar melayang (#btn-assistant-expand) bukan sidebar
    const expandCheck = await cdp.evalJS(`
      const btn = document.getElementById("btn-assistant-expand");
      const panel = document.getElementById("assistant-panel");
      btn.click();
      const expanded = panel.classList.contains("is-expanded") && btn.getAttribute("aria-pressed") === "true";
      const posFixed = getComputedStyle(panel).position === "fixed";
      btn.click();
      const collapsed = !panel.classList.contains("is-expanded") && btn.getAttribute("aria-pressed") === "false";
      return { expanded, posFixed, collapsed };
    `);
    assert.deepEqual(expandCheck, { expanded: true, posFixed: true, collapsed: true }, "Mode perbesar Fiannce wajib melayang (fixed) dan dapat dikecilkan kembali");

    // Uji Pertanyaan Cepat (Paket Direksi) lipat: default terlipat, berisi tepat 3 butir baku, otomatis tertutup setelah diklik
    const qpBefore = await cdp.evalJS(`
      const t = document.getElementById("btn-assistant-qp-toggle");
      const d = document.getElementById("assistant-qp-drawer");
      const prompts = Array.from(document.querySelectorAll(".fd-qp-btn")).map((b) => b.dataset.assistantPrompt);
      return { expanded: t?.getAttribute("aria-expanded"), drawerOpen: d?.classList.contains("is-open"), prompts };
    `);
    assert.deepEqual(
      qpBefore,
      {
        expanded: "false",
        drawerOpen: false,
        prompts: ["Ringkas kondisi periode ini", "Penyimpangan terbesar vs anggaran", "Kecukupan kas 14 hari"],
      },
      "Pertanyaan Cepat (Paket Direksi) wajib default terlipat dan berisi tepat 3 pertanyaan baku",
    );

    // Uji pemilih siklus/periode internal tidak memicu reload halaman utama dan terkirim di payload chat
    const trendsCountBeforePicker = fx.trendsRequests || 0;
    await cdp.evalJS(`
      const cycSel = document.getElementById("assistant-cycle");
      cycSel.value = "quarterly";
      cycSel.dispatchEvent(new Event("change"));
      const perSel = document.getElementById("assistant-period");
      perSel.value = "2026-09";
      perSel.dispatchEvent(new Event("change"));
    `);
    await waitMs(120);
    assert.equal(fx.trendsRequests || 0, trendsCountBeforePicker, "Mengubah siklus/periode di Fiannce tidak boleh memuat ulang halaman utama");

    // Uji Escape menutup panel & mengembalikan fokus ke launcher
    const escCloseOk = await cdp.evalJS(`
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return {
        closed: !document.getElementById("assistant-panel")?.classList.contains("is-open"),
        focusedLauncher: document.activeElement?.id === "assistant-launcher",
      };
    `);
    assert.deepEqual(escCloseOk, { closed: true, focusedLauncher: true }, "Tombol Escape wajib menutup panel Fiannce dan mengembalikan fokus ke peluncur");
    await waitMs(260);

    // Uji indikator mengetik ala WhatsApp + penguncian kirim ganda + payload siklus/periode internal
    await cdp.evalJS(`document.getElementById("assistant-launcher").click();`);
    await waitMs(100);
    await cdp.evalJS(`
      document.getElementById("btn-assistant-qp-toggle").click();
      const inp = document.getElementById("assistant-input");
      inp.value = "Uji __DELAY__ varians";
      document.getElementById("assistant-form").requestSubmit();
    `);
    await waitMs(60);
    const lockStateCheck = await cdp.evalJS(`
      const inp = document.getElementById("assistant-input");
      const btn = document.getElementById("assistant-send-btn");
      const qpBtns = Array.from(document.querySelectorAll(".fd-qp-btn"));
      const typingTxt = document.getElementById("assistant-typing-card")?.innerText || "";
      const hasDots = document.querySelectorAll("#assistant-typing-card .typing-dots span").length === 3;
      inp.value = "Percobaan ganda";
      btn.click();
      document.getElementById("assistant-form").requestSubmit();
      inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      qpBtns[0]?.click();
      return {
        textareaDisabled: inp.disabled === true,
        btnDisabled: btn.disabled === true,
        allQpDisabled: qpBtns.length === 3 && qpBtns.every((c) => c.disabled === true),
        typingOk: typingTxt.includes("Fiannce sedang mengetik") && hasDots,
      };
    `);
    assert.deepEqual(
      lockStateCheck,
      { textareaDisabled: true, btnDisabled: true, allQpDisabled: true, typingOk: true },
      "Saat Fiannce mengetik, input, tombol kirim, dan seluruh pertanyaan cepat wajib dikunci dengan gelembung mengetik WA",
    );
    await waitMs(760);
    assert.equal(fx.lastAssistantBody?.cycle, "quarterly", "Payload chat wajib mengirim siklus internal Fiannce");
    assert.equal(fx.lastAssistantBody?.period_id, "2026-09", "Payload chat wajib mengirim periode internal Fiannce");

    const afterDelayCheck = await cdp.evalJS(`
      const rootTxt = document.getElementById("assistant-messages")?.innerText || "";
      const inp = document.getElementById("assistant-input");
      const btn = document.getElementById("assistant-send-btn");
      return {
        textareaEnabled: inp.disabled === false,
        btnEnabled: btn.disabled === false,
        hasVerifiedBadge: rootTxt.includes("Teraudit Decimal"),
        hasToolChip: [
          "Ringkasan 5 Laporan",
          "Temuan Varians",
          "Rincian Jurnal Akun",
          "Kas & Utang Pemasok",
          "Piutang & Rekonsiliasi Bank",
          "Konteks Entitas",
          "Kalkulator Metrik Decimal",
          "Bandingkan Antarunit",
          "Tren Multi-Periode",
          "Pengetahuan Perusahaan",
        ].every((lbl) => rootTxt.includes(lbl)),
        hasCitationBtn: rootTxt.includes("Bukti (3)"),
        hasReply: rootTxt.includes("Rp 282.400.000"),
      };
    `);
    assert.equal((fx.assistantRequests || 0) - reqsBeforeChat, 1, "Percobaan kirim ganda selama respons tertunda wajib tetap mengirim tepat 1 request");
    assert.deepEqual(
      afterDelayCheck,
      { textareaEnabled: true, btnEnabled: true, hasVerifiedBadge: true, hasToolChip: true, hasCitationBtn: true, hasReply: true },
      "Setelah selesai, kontrol wajib aktif kembali beserta lencana Teraudit Decimal, Bukti, dan chip 10 alat",
    );

    // Uji klik lencana Bukti membuka dan menutup detail sitasi alat/entitas/periode/SHA-256 pada pesan terbaru
    await cdp.evalJS(`const btns = document.querySelectorAll("[data-citation-toggle]"); btns[btns.length - 1]?.click();`);
    await waitMs(120);
    const citationExpandedOk = await cdp.evalJS(`
      const btns = document.querySelectorAll("[data-citation-toggle]");
      const btn = btns[btns.length - 1];
      const panels = document.querySelectorAll(".assistant-citation-panel");
      const panel = panels[panels.length - 1];
      const txt = panel?.innerText || "";
      return {
        expanded: btn?.getAttribute("aria-expanded") === "true",
        hasTool: txt.includes("Bandingkan Antarunit") && txt.includes("Ringkasan 5 Laporan") && txt.includes("Pengetahuan Perusahaan"),
        hasEntityPeriod: txt.includes("unit_01") && txt.includes("2026-09"),
        hasSha: txt.includes("a1b2c3d4") && txt.includes("12345678"),
        hasLabel: txt.includes("Laba usaha Rp 282.400.000") && txt.includes("SOP Tutup Buku Bulanan"),
      };
    `);
    assert.deepEqual(
      citationExpandedOk,
      { expanded: true, hasTool: true, hasEntityPeriod: true, hasSha: true, hasLabel: true },
      "Klik lencana Bukti wajib membuka detail sitasi alat, entitas, periode, label, dan SHA-256",
    );
    await cdp.evalJS(`const btns = document.querySelectorAll("[data-citation-toggle]"); btns[btns.length - 1]?.click();`);
    await waitMs(80);

    // Uji klik Pertanyaan Cepat otomatis menutup drawer dan mengirim pesan
    await cdp.evalJS(`document.querySelector('.fd-qp-btn[data-assistant-prompt="Kecukupan kas 14 hari"]')?.click();`);
    await waitMs(220);
    const qpAutoCloseOk = await cdp.evalJS(`
      return document.getElementById("btn-assistant-qp-toggle")?.getAttribute("aria-expanded") === "false" &&
             !document.getElementById("assistant-qp-drawer")?.classList.contains("is-open");
    `);
    assert.equal(qpAutoCloseOk, true, "Mengklik pertanyaan cepat wajib otomatis melipat drawer kembali");

    // Uji respons HTTP 429 tidak menghapus riwayat dan tombol Ke Bawah muncul saat menggulir ke atas
    await cdp.evalJS(`
      const inp = document.getElementById("assistant-input");
      inp.value = "Uji __429__";
      document.getElementById("assistant-form").requestSubmit();
    `);
    await waitMs(200);
    const err429AndScrollCheck = await cdp.evalJS(`
      const msgs = document.getElementById("assistant-messages");
      const txt = msgs?.innerText || "";
      msgs.scrollTop = 0;
      msgs.dispatchEvent(new Event("scroll"));
      const btn = document.getElementById("btn-assistant-scroll-bottom");
      const visibleWhenTop = btn?.classList.contains("is-visible") === true;
      btn?.click();
      return {
        keptHistory: txt.includes("Rp 282.400.000"),
        hasFriendly429: txt.includes("Permintaan sebelumnya masih diproses"),
        visibleWhenTop,
      };
    `);
    assert.deepEqual(
      err429AndScrollCheck,
      { keptHistory: true, hasFriendly429: true, visibleWhenTop: true },
      "HTTP 429 wajib mempertahankan riwayat dan tombol Ke Bawah muncul saat pengguna menggulir ke atas",
    );

    // Uji aturan cetak @media print menyembunyikan .assistant-dock-root
    await cdp.send("Emulation.setEmulatedMedia", { media: "print" });
    const hiddenInPrint = await cdp.evalJS(`return getComputedStyle(document.getElementById("assistant-dock-root")).display === "none";`);
    await cdp.send("Emulation.setEmulatedMedia", { media: "screen" });
    assert.equal(hiddenInPrint, true, "@media print wajib menyembunyikan .assistant-dock-root");

    // Tutup dock sebelum pengujian Tahap 3 Persetujuan Hibrida
    await cdp.evalJS(`document.getElementById("btn-assistant-close")?.click();`);
    await waitMs(220);

    // Tahap 3: Kartu Persetujuan pada Lonceng Notifikasi, Obsidian Dock, dan Tab Pemeriksaan
    fx.pendingApprovals = [
      {
        ticket_id: "tid-1001",
        ticket_code: "APR-1001",
        thread_id: "thr-1",
        company_id: "induk_group_01",
        entity_id: "unit_01",
        cycle: "monthly",
        period_id: "2026-12",
        action_type: "approve_correction",
        expected_revision: fx.work.revision,
        expected_source_sha256: "sha256-a1",
        status: "pending",
        requested_by: "analis_01",
        decided_by: null,
        decision_channel: null,
        decision_note: null,
        expires_at: "2026-12-23T17:00:00Z",
        created_at: "2026-12-22T08:00:00Z",
        decided_at: null,
        summary_label: "Koreksi saldo kas operasional Rp 2.500.000",
        can_decide: true,
        cannot_decide_reason: null,
      },
      {
        ticket_id: "tid-1002",
        ticket_code: "APR-1002",
        thread_id: "thr-2",
        company_id: "induk_group_01",
        entity_id: "unit_01_cabang_a",
        cycle: "monthly",
        period_id: "2026-12",
        action_type: "publish_report",
        expected_revision: 0,
        expected_source_sha256: "sha256-a2",
        status: "pending",
        requested_by: "cfo_uji",
        decided_by: null,
        decision_channel: null,
        decision_note: null,
        expires_at: "2026-12-23T18:00:00Z",
        created_at: "2026-12-22T08:15:00Z",
        decided_at: null,
        summary_label: "Penerbitan Laporan Resmi Cabang Kemang",
        can_decide: false,
        cannot_decide_reason: "Pengaju tidak dapat mengesahkan tiket sendiri (maker-checker).",
      },
      {
        ticket_id: "tid-1003",
        ticket_code: "APR-1003",
        thread_id: "thr-3",
        company_id: "induk_group_01",
        entity_id: "unit_01",
        cycle: "monthly",
        period_id: "2026-12",
        action_type: "publish_report",
        expected_revision: fx.work.revision,
        expected_source_sha256: "sha256-a3",
        status: "pending",
        requested_by: "analis_02",
        decided_by: null,
        decision_channel: null,
        decision_note: null,
        expires_at: "2026-12-23T19:00:00Z",
        created_at: "2026-12-22T08:30:00Z",
        decided_at: null,
        summary_label: "Penerbitan Laporan Resmi Unit 01",
        can_decide: true,
        cannot_decide_reason: null,
      },
    ];

    // 1. Buka Lonceng Notifikasi -> badge menjumlahkan unread (1) + pending (3) = 4
    await cdp.evalJS(`document.getElementById("btn-notif-bell").click();`);
    await waitMs(300);
    const bellAprCheck = await cdp.evalJS(`
      const badgeText = document.getElementById("bell-badge-count")?.textContent?.trim();
      const sec = document.getElementById("notif-approval-section");
      const card1002 = document.querySelector('[data-approval-card="APR-1002"]');
      const c1002Btns = card1002 ? Array.from(card1002.querySelectorAll('[data-approval-decision]')) : [];
      return {
        badgeText,
        hasSection: Boolean(sec && sec.innerText.includes("Menunggu Persetujuan")),
        hasApr1001: Boolean(document.querySelector('[data-approval-card="APR-1001"]')),
        hasApr1002: Boolean(card1002),
        makerCheckerDisabled: c1002Btns.length === 2 && c1002Btns.every((b) => b.disabled === true),
        makerCheckerReason: Boolean(card1002?.innerText.includes("maker-checker")),
      };
    `);
    assert.deepEqual(
      bellAprCheck,
      {
        badgeText: "4",
        hasSection: true,
        hasApr1001: true,
        hasApr1002: true,
        makerCheckerDisabled: true,
        makerCheckerReason: true,
      },
      "Lonceng Notifikasi wajib menampilkan Menunggu Persetujuan, menjumlahkan badge, dan menonaktifkan tiket maker-checker",
    );

    // Uji aksi Setujui dengan catatan opsional dari Lonceng Notifikasi
    await cdp.evalJS(`
      const noteInp = document.querySelector('[data-approval-note="APR-1001"]');
      if (noteInp) noteInp.value = "Disetujui CFO";
      document.querySelector('[data-approval-decision="approve"][data-ticket-code="APR-1001"]')?.click();
    `);
    await waitMs(350);
    const afterApproveBell = await cdp.evalJS(`
      return {
        badgeText: document.getElementById("bell-badge-count")?.textContent?.trim(),
        apr1001Gone: !document.querySelector('[data-approval-card="APR-1001"]'),
      };
    `);
    assert.deepEqual(
      {
        ...afterApproveBell,
        call: fx.approvalDecisionCalls[0],
      },
      {
        badgeText: "3",
        apr1001Gone: true,
        call: { ticketCode: "APR-1001", body: { decision: "approve", note: "Disetujui CFO" } },
      },
      "Klik Setujui di Lonceng Notifikasi wajib memanggil /decision beserta catatan dan menyinkronkan badge",
    );

    // 2. Tutup lonceng, buka Obsidian Dock -> hanya tiket unit_01 (APR-1003) yang tampil di strip gelap
    await cdp.evalJS(`document.getElementById("btn-close-notif")?.click();`);
    await waitMs(150);
    await cdp.evalJS(`document.getElementById("assistant-launcher")?.click();`);
    await waitMs(220);
    const dockAprCheck = await cdp.evalJS(`
      const strip = document.getElementById("assistant-approval-strip");
      return {
        hasStrip: Boolean(strip),
        showsApr1003: Boolean(strip?.innerText.includes("APR-1003")),
        hidesApr1002: Boolean(strip && !strip.innerText.includes("APR-1002")),
      };
    `);
    assert.deepEqual(
      dockAprCheck,
      { hasStrip: true, showsApr1003: true, hidesApr1002: true },
      "Obsidian Dock wajib menampilkan strip Persetujuan Tertunda hanya untuk entityId aktif",
    );

    // Uji aksi Tolak dari Obsidian Dock
    await cdp.evalJS(`document.querySelector('[data-dock-approval-decision="reject"][data-ticket-code="APR-1003"]')?.click();`);
    await waitMs(350);
    assert.deepEqual(
      fx.approvalDecisionCalls[1],
      { ticketCode: "APR-1003", body: { decision: "reject" } },
      "Klik Tolak di Obsidian Dock wajib memanggil /decision dengan decision=reject",
    );
    const dockEmptyAfterReject = await cdp.evalJS(`return !document.getElementById("assistant-approval-strip");`);
    assert.equal(dockEmptyAfterReject, true, "Strip Persetujuan Tertunda Obsidian Dock wajib hilang saat tidak ada tiket unit aktif");

    // Tutup Obsidian Dock, lalu uji tombol Ajukan Persetujuan & Ajukan Penerbitan di Tab Pemeriksaan (checks.ts)
    await cdp.evalJS(`document.getElementById("btn-assistant-close")?.click();`);
    await waitMs(200);
    fx.work.draft.corrections = [
      { account: "KAS", party: "unit_01", source: "685400000.00", effective: "685400000.00", value: "686400000.00", reason: "Penyesuaian kas kecil", evidence: "BA-001" },
    ];
    fx.work.latest_runs = [{ id: "run-apr-01", revision: fx.work.revision, ready: true, pdf: true, issues: [] }];
    await openAnalystMenuItem("analyst");
    await cdp.evalJS(`document.getElementById("btn-reload-work")?.click();`);
    await waitMs(300);
    await cdp.evalJS(`document.querySelector('[data-an-sub="Pemeriksaan"]')?.click();`);
    await waitMs(200);
    const checksAprBtns = await cdp.evalJS(`
      return {
        hasCorrBtn: Boolean(document.getElementById("btn-submit-corr-approval")),
        hasPubBtn: Boolean(document.getElementById("btn-submit-pub-approval")),
        corrDisabled: document.getElementById("btn-submit-corr-approval")?.disabled,
        pubDisabled: document.getElementById("btn-submit-pub-approval")?.disabled,
      };
    `);
    assert.deepEqual(
      checksAprBtns,
      { hasCorrBtn: true, hasPubBtn: true, corrDisabled: false, pubDisabled: false },
      "Tab Pemeriksaan wajib menampilkan tombol Ajukan Persetujuan dan Ajukan Penerbitan aktif saat kondisi bersih",
    );

    await cdp.evalJS(`document.getElementById("btn-submit-corr-approval")?.click();`);
    await waitMs(300);
    await cdp.evalJS(`document.getElementById("btn-submit-pub-approval")?.click();`);
    await waitMs(300);
    assert.equal(fx.approvalSubmitBodies.length, 2, "Kedua tombol pengajuan wajib memanggil POST /api/v1/approvals/submit");
    assert.equal(fx.approvalSubmitBodies[0].action_type, "approve_correction");
    assert.equal(fx.approvalSubmitBodies[1].action_type, "publish_report");
    assert.equal(fx.approvalSubmitBodies[1].run_id, "run-apr-01");

    // Kembali ke tab Admin untuk alur selanjutnya
    await cdp.evalJS(`
      const admBtn = Array.from(document.querySelectorAll('[data-ws="admin"]')).find((b) => b.offsetParent !== null);
      admBtn?.click();
    `);
    await waitMs(240);

    // 4. Tab Pengingat & WA: 3 sub-tab internal (Aturan Pengingat, Tautan WhatsApp, Gateway & Penjadwal)
    await cdp.evalJS(`document.querySelector('[data-admin-tab="alerts"]').click();`);
    await waitMs(250);
    const rulesCount = await cdp.evalJS(`return document.querySelectorAll("[data-rule-key]").length;`);
    assert.equal(rulesCount, 5, "Sub-tab Aturan Pengingat wajib menampilkan 5 aturan");
    await cdp.evalJS(`document.querySelector('#admin-alert-rules-form button[type="submit"]').click();`);
    await waitMs(250);

    // Pindah ke sub-tab Tautan WhatsApp, buka Panel Samping, tautkan nomor & simpan preset Kepala Cabang
    await cdp.evalJS(`document.querySelector('[data-admin-alert-subtab="wa_bindings"]').click();`);
    await waitMs(200);
    await cdp.evalJS(`document.querySelector('[data-admin-wa-open="u1"]').click();`);
    await waitMs(180);
    const adminWaCheck = await cdp.evalJS(`
      const inp = document.getElementById("adm-wa-phone");
      inp.value = "+6281299988777";
      const profSel = document.getElementById("adm-wa-profile");
      profSel.value = "branch_head";
      profSel.dispatchEvent(new Event("change"));
      const monthlyAfterPreset = document.querySelector('input[name="digest_monthly_report"]')?.checked;
      const dailyChk = document.querySelector('input[name="digest_daily_cash"]');
      dailyChk.checked = false;
      document.getElementById("admin-wa-drawer-form").requestSubmit();
      return { monthlyAfterPreset };
    `);
    await waitMs(250);
    assert.equal(adminWaCheck.monthlyAfterPreset, false, "Preset Kepala Cabang wajib menonaktifkan laporan bulanan");

    // Pindah ke sub-tab Gateway & Penjadwal
    await cdp.evalJS(`document.querySelector('[data-admin-alert-subtab="gateway_scheduler"]').click();`);
    await waitMs(200);
    const gwOk = await cdp.evalJS(`return document.querySelector("main").innerText.includes("Mode Uji (tanpa kirim WhatsApp)");`);
    assert.equal(gwOk, true, "Sub-tab Gateway & Penjadwal wajib menampilkan opsi Mode Uji (tanpa kirim WhatsApp)");

    // Uji regresi pelestarian scroll universal pada 6 halaman + popover/dropdown, serta reset ke 0 saat pindah tab utama
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await waitMs(150);
    const clickNavTab = async (tab) => {
      if (tab === "analyst" || tab === "trends") {
        await openAnalystMenuItem(tab);
      } else {
        await cdp.evalJS(`
          const b = Array.from(document.querySelectorAll('[data-ws="${tab}"]')).find((el) => el.offsetParent !== null);
          if (b) b.click();
        `);
        await waitMs(280);
      }
    };
    const scrollAndCheck = async (label, actionJs, waitAfterMs = 260) => {
      const res = await cdp.evalJS(`
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (maxY < 220) return { skipped: true, maxY };
        const target = Math.min(420, maxY);
        window.scrollTo(0, target);
        return { skipped: false, beforeY: window.scrollY, maxY };
      `);
      if (res.skipped) return { label, skipped: true, maxY: res.maxY };
      await waitMs(60);
      await cdp.evalJS(actionJs);
      await waitMs(waitAfterMs);
      const afterInfo = await cdp.evalJS(`
        return {
          afterY: window.scrollY,
          maxAfterY: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
          scrollH: document.documentElement.scrollHeight,
          innerH: window.innerHeight,
        };
      `);
      if (afterInfo.maxAfterY > 0) {
        assert.ok(
          afterInfo.afterY > 0,
          `Scroll tidak boleh melompat ke 0 pada skenario "${label}": before=${res.beforeY}, after=${JSON.stringify(afterInfo)}`,
        );
      }
      return { label, skipped: false, beforeY: res.beforeY, ...afterInfo };
    };

    // 1. Monitoring Harian + buka/tutup Unit Popover & Dropdown Analis
    await clickNavTab("monitoring");
    await scrollAndCheck("monitoring-popover-unit", `
      document.getElementById("btn-unit-popover")?.click();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    `, 120);
    await scrollAndCheck("monitoring-dropdown-analyst", `
      document.getElementById("btn-analyst-dropdown")?.click();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    `, 120);

    // 2. Anggaran & Prakiraan: pindah sub-tab ke Prakiraan lalu Simulasi What-If
    await clickNavTab("planning");
    await scrollAndCheck("planning-subview-forecast", `document.querySelector('[data-plan-subview="forecast"]')?.click();`, 300);
    await scrollAndCheck("planning-subview-whatif", `document.querySelector('[data-plan-subview="whatif"]')?.click();`, 300);
    await cdp.evalJS(`document.querySelector('[data-plan-subview="budget"]')?.click();`);
    await waitMs(220);

    // 3. Ruang Analis: ganti periode
    await clickNavTab("analyst");
    await scrollAndCheck("analyst-change-period", `
      const sel = document.getElementById("ctx-period");
      const alt = Array.from(sel?.options || []).find((o) => o.value !== sel.value);
      if (sel && alt) { sel.value = alt.value; sel.dispatchEvent(new Event("change")); }
    `, 300);

    // 4. Tren Kinerja: ganti periode
    await clickNavTab("trends");
    await scrollAndCheck("trends-change-period", `
      const sel = document.getElementById("ctx-period");
      const alt = Array.from(sel?.options || []).find((o) => o.value !== sel.value);
      if (sel && alt) { sel.value = alt.value; sel.dispatchEvent(new Event("change")); }
    `, 300);

    // 5. Laporan Resmi: ganti pratinjau / periode
    await clickNavTab("reporting");
    await scrollAndCheck("reporting-change-period", `
      const sel = document.getElementById("ctx-period");
      const alt = Array.from(sel?.options || []).find((o) => o.value !== sel.value);
      if (sel && alt) { sel.value = alt.value; sel.dispatchEvent(new Event("change")); }
    `, 300);

    // 6. Admin: pindah sub-tab
    await clickNavTab("admin");
    await scrollAndCheck("admin-switch-subtab", `document.querySelector('[data-admin-tab="llm"]')?.click();`, 260);
    await cdp.evalJS(`document.querySelector('[data-admin-tab="alerts"]')?.click();`);
    await waitMs(200);

    // 7. Pindah tab utama berbeda (Monitoring -> Laporan Resmi) wajib kembali ke atas (scrollY === 0)
    await clickNavTab("monitoring");
    await cdp.evalJS(`window.scrollTo(0, Math.min(420, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));`);
    await waitMs(60);
    await clickNavTab("reporting");
    const tabSwitchScrollY = await cdp.evalJS(`return window.scrollY;`);
    assert.equal(tabSwitchScrollY, 0, `Perpindahan tab utama Monitoring -> Laporan Resmi wajib kembali ke scrollY 0, dapat: ${tabSwitchScrollY}`);

    // Kembalikan periode ke 2026-12 sebelum pemeriksaan responsif 3 layar
    await cdp.evalJS(`
      const sel = document.getElementById("ctx-period");
      if (sel && Array.from(sel.options).some((o) => o.value === "2026-12")) {
        sel.value = "2026-12";
        sel.dispatchEvent(new Event("change"));
      }
    `);
    await waitMs(260);

    // Responsive check across all 3 viewports and all workspaces including Admin
    const viewports = [
      { name: "desktop-1440", width: 1440, height: 900, mobile: false },
      { name: "tablet-768", width: 768, height: 1024, mobile: false },
      { name: "mobile-390", width: 390, height: 844, mobile: true },
    ];

    for (const vp of viewports) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
      await waitMs(150);
      for (const tab of ["monitoring", "planning", "analyst", "trends", "reporting", "admin"]) {
        if (tab === "analyst" || tab === "trends") {
          await openAnalystMenuItem(tab);
        } else {
          await cdp.evalJS(`
            const btns = Array.from(document.querySelectorAll('[data-ws="${tab}"]'));
            const vis = btns.find((b) => b.offsetParent !== null);
            if (vis) vis.click();
          `);
          await waitMs(220);
        }
        if (tab === "monitoring") {
          const pulseCheck = await cdp.evalJS(`
            const strip = document.querySelector(".unit-pulse-strip");
            if (!strip) return { exists: false };
            const st = getComputedStyle(strip);
            return {
              exists: true,
              isFlex: st.display === "flex",
              scrollX: st.overflowX === "auto",
              pageOverflowOk: document.documentElement.scrollWidth - window.innerWidth <= 0,
            };
          `);
          assert.deepEqual(
            pulseCheck,
            { exists: true, isFlex: true, scrollX: true, pageOverflowOk: true },
            `Strip kartu unit Monitoring Harian wajib flex horizontal scroll tanpa overflow pada ${vp.name}: ${JSON.stringify(pulseCheck)}`,
          );
        }
        if (tab === "trends" && vp.mobile) {
          const mobTrendsCheck = await cdp.evalJS(`
            const hasCards = document.querySelectorAll(".trends-mob-seg-card").length > 0;
            const defaultHasSvg = Boolean(document.getElementById("trends-bridge-svg"));
            const chartOverflow = document.documentElement.scrollWidth - window.innerWidth;
            document.querySelector('[data-trends-mob-bridge="list"]')?.click();
            const bridgeRows = Array.from(document.querySelectorAll(".trends-mob-bridge-row"));
            const bridgeTall = bridgeRows.length > 0 && bridgeRows.every((r) => r.getBoundingClientRect().height >= 51.5);
            document.querySelector('[data-trends-mob-bridge="chart"]')?.click();
            return { hasCards, defaultHasSvg, chartOverflowOk: chartOverflow <= 0, bridgeTall };
          `);
          assert.deepEqual(
            mobTrendsCheck,
            { hasCards: true, defaultHasSvg: true, chartOverflowOk: true, bridgeTall: true },
            "Tren Kinerja ponsel 390px wajib default menampilkan grafik penyebab perubahan SVG (0 overflow) dan sakelar Daftar >= 52px",
          );
        }
        if (tab === "admin") {
          for (const sub of ["users", "llm", "alerts"]) {
            await cdp.evalJS(`document.querySelector('[data-admin-tab="${sub}"]')?.click();`);
            await waitMs(150);
            if (sub === "llm") {
              for (const llmSub of ["profiles", "context", "traces", "knowledge"]) {
                await cdp.evalJS(`document.querySelector('[data-admin-llm-subtab="${llmSub}"]')?.click();`);
                await waitMs(150);
                const ml = await checkLayout();
                assert.ok(ml.overflow <= 0, `Horizontal overflow pada ${vp.name}/admin-llm-${llmSub}: ${ml.overflow}px`);
                assert.deepEqual(ml.small, [], `Target sentuh < 44px pada ${vp.name}/admin-llm-${llmSub}: ${JSON.stringify(ml.small)}`);
                assert.equal(ml.h1, 1, `Jumlah H1 harus tepat 1 pada ${vp.name}/admin-llm-${llmSub}`);
              }
              continue;
            }
            const ma = await checkLayout();
            assert.ok(ma.overflow <= 0, `Horizontal overflow pada ${vp.name}/admin-${sub}: ${ma.overflow}px`);
            assert.deepEqual(ma.small, [], `Target sentuh < 44px pada ${vp.name}/admin-${sub}: ${JSON.stringify(ma.small)}`);
            assert.equal(ma.h1, 1, `Jumlah H1 harus tepat 1 pada ${vp.name}/admin-${sub}`);
          }
          continue;
        }
        const m = await checkLayout();
        assert.ok(m.overflow <= 0, `Horizontal overflow pada ${vp.name}/${tab}: ${m.overflow}px`);
        assert.deepEqual(m.small, [], `Target sentuh < 44px pada ${vp.name}/${tab}: ${JSON.stringify(m.small)}`);
        assert.equal(m.h1, 1, `Jumlah H1 harus tepat 1 pada ${vp.name}/${tab}`);
      }
      // Verifikasi reflow & area sentuh pada Lonceng Notifikasi dan Obsidian Dock dengan tiket persetujuan aktif
      await cdp.evalJS(`document.getElementById("btn-notif-bell")?.click();`);
      await waitMs(220);
      const bellLayout = await cdp.evalJS(`
        const drawer = document.getElementById("notif-drawer");
        const small = [];
        for (const el of Array.from(drawer?.querySelectorAll("button, input, select") || [])) {
          if (el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          if (r.height < 43.5 || r.width < 43.5) small.push({ tag: el.tagName, id: el.id, w: Math.round(r.width), h: Math.round(r.height) });
        }
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          drawerOverflow: drawer ? drawer.scrollWidth - drawer.clientWidth : 0,
          small,
        };
      `);
      assert.ok(bellLayout.overflow <= 0 && bellLayout.drawerOverflow <= 1, `Overflow pada Lonceng Notifikasi ${vp.name}: ${JSON.stringify(bellLayout)}`);
      assert.deepEqual(bellLayout.small, [], `Target sentuh < 44px di Lonceng Notifikasi ${vp.name}: ${JSON.stringify(bellLayout.small)}`);
      await cdp.evalJS(`document.getElementById("btn-close-notif")?.click();`);
      await waitMs(120);

      await cdp.evalJS(`document.getElementById("assistant-launcher")?.click();`);
      await waitMs(220);
      const dockLayout = await cdp.evalJS(`
        const panel = document.getElementById("assistant-panel");
        const header = panel?.querySelector(".assistant-header");
        const small = [];
        for (const el of Array.from(panel?.querySelectorAll("button, textarea") || [])) {
          if (el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          if (r.height < 43.5 || r.width < 43.5) small.push({ tag: el.tagName, id: el.id, w: Math.round(r.width), h: Math.round(r.height) });
        }
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          panelOverflow: panel ? panel.scrollWidth - panel.clientWidth : 0,
          headerOverflow: header ? header.scrollWidth - header.clientWidth : 0,
          small,
        };
      `);
      assert.ok(dockLayout.overflow <= 0 && dockLayout.panelOverflow <= 1 && dockLayout.headerOverflow <= 1, `Overflow pada Obsidian Dock ${vp.name}: ${JSON.stringify(dockLayout)}`);
      assert.deepEqual(dockLayout.small, [], `Target sentuh < 44px di Obsidian Dock ${vp.name}: ${JSON.stringify(dockLayout.small)}`);
      await cdp.evalJS(`document.getElementById("btn-assistant-close")?.click();`);
      await waitMs(120);
      if (vp.mobile) {
        // Pastikan strip sub-tab Ruang Analis di ponsel 390px tampil 1 baris geser horizontal (flex-wrap: nowrap)
        await openAnalystMenuItem("analyst");
        const rail1Row = await cdp.evalJS(`
          const grp = document.querySelector(".seg-scroll-rail > .seg-group");
          const st = grp ? getComputedStyle(grp) : null;
          const rect = grp ? grp.getBoundingClientRect() : null;
          return { nowrap: st?.flexWrap === "nowrap", heightOk: rect ? rect.height <= 64 : false };
        `);
        assert.deepEqual(rail1Row, { nowrap: true, heightOk: true }, "Strip sub-tab Ruang Analis di ponsel 390px wajib 1 baris horizontal geser");

        const mobThemeOk = await cdp.evalJS(`
          const mobBar = document.querySelector("nav.mobile-bottom-bar");
          return mobBar ? getComputedStyle(mobBar).backgroundColor === "rgb(20, 29, 46)" : false;
        `);
        assert.equal(mobThemeOk, true, "Bilah bawah ponsel wajib menggunakan latar biru malam #141D2E sesuai DESIGN.md");

        const sheetOk = await cdp.evalJS(`
          document.getElementById("btn-mob-sheet").click();
          const opened = document.getElementById("mobile-unit-sheet").classList.contains("is-open");
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          const closed = !document.getElementById("mobile-unit-sheet").classList.contains("is-open");
          return opened && closed;
        `);
        assert.equal(sheetOk, true, "Menu Unit ponsel harus terbuka dan tertutup dengan Escape");

        // Pastikan tombol pemicu dan panel Fiannce aman di atas nav.mobile-bottom-bar pada 390x844
        const mobFabCheck = await cdp.evalJS(`
          const navRect = document.querySelector("nav.mobile-bottom-bar")?.getBoundingClientRect();
          const fabRect = document.getElementById("assistant-launcher")?.getBoundingClientRect();
          return navRect && fabRect ? fabRect.bottom <= navRect.top + 1 : false;
        `);
        assert.equal(mobFabCheck, true, "Peluncur Fiannce pada ponsel 390x844 wajib aman di atas nav.mobile-bottom-bar");
        await cdp.evalJS(`document.getElementById("assistant-launcher")?.click();`);
        await waitMs(180);
        const mobDockCheck = await cdp.evalJS(`
          const navRect = document.querySelector("nav.mobile-bottom-bar")?.getBoundingClientRect();
          const panelRect = document.getElementById("assistant-panel")?.getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            aboveBottomBar: navRect && panelRect ? panelRect.bottom <= navRect.top + 1 : false,
          };
        `);
        assert.ok(mobDockCheck.overflow <= 0, `Panel asisten memicu overflow pada 390x844: ${mobDockCheck.overflow}px`);
        assert.equal(mobDockCheck.aboveBottomBar, true, "Panel asisten pada ponsel 390x844 wajib berada di atas nav.mobile-bottom-bar");
        await cdp.evalJS(`document.getElementById("btn-assistant-close")?.click();`);
        await waitMs(120);
      }
    }

    const consoleErrors = cdp.events.filter(
      (e) => e.method === "Runtime.consoleAPICalled" && e.params.type === "error",
    );
    const pageErrors = cdp.events.filter((e) => e.method === "Runtime.exceptionThrown");
    assert.equal(consoleErrors.length, 0, `Console errors ditemukan: ${JSON.stringify(consoleErrors)}`);
    assert.equal(pageErrors.length, 0, `Page errors ditemukan: ${JSON.stringify(pageErrors)}`);

    // Uji Wizard Aktivasi Perusahaan Baru pada instans produksi bersih (initialized: false, demo_enabled: false)
    fx.uninitializedOnboardingMock = true;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.navigate", { url: origin });
    await waitMs(350);
    const wizardCheck = await cdp.evalJS(`
      const hasWiz = Boolean(document.getElementById("onboarding-wizard"));
      document.getElementById("onb-admin-user").value = "admin_baru";
      document.getElementById("onb-admin-name").value = "Admin Baru";
      document.getElementById("onb-admin-pass").value = "SandiAman2026!";
      document.getElementById("btn-onb-next-1").click();
      document.getElementById("btn-onb-next-2").click();
      const reviewTxt = document.getElementById("onb-review-summary")?.innerText || "";
      document.getElementById("onboarding-form").requestSubmit();
      return { hasWiz, hasCompanyInReview: reviewTxt.includes("PT Grup Utama") };
    `);
    await waitMs(400);
    const loggedInAfterOnb = await cdp.evalJS(`return document.getElementById("app-shell") !== null;`);
    assert.deepEqual(
      { ...wizardCheck, loggedInAfterOnb, bootstrapSent: (fx.onboardingBootstrapBodies || []).length === 1 },
      { hasWiz: true, hasCompanyInReview: true, loggedInAfterOnb: true, bootstrapSent: true },
      "Wizard Aktivasi Perusahaan Baru wajib tampil saat belum diinisialisasi dan langsung masuk ruang kerja setelah bootstrap",
    );

    cdp.close();
  } finally {
    proc.kill();
    await new Promise((r) => server.close(r));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
});
