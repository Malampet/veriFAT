import test from "node:test";
import assert from "node:assert/strict";
import {
  bandLabel,
  esc,
  fmtCompactPercent,
  fmtCycleLabel,
  fmtCyclePeriodLabel,
  fmtDays,
  fmtMoney,
  fmtPercent,
  fmtPeriodLabel,
  fmtValue,
  isHigherBetter,
  periodOptionsForCycle,
  snapPeriodForCycle,
  versusClass,
} from "../src/utils/format.ts";

test("membedakan tegas nilai kosong (null -> n.a.) dari nol asli (0.00 -> Rp 0)", () => {
  assert.equal(fmtMoney(null), "n.a.");
  assert.equal(fmtMoney(undefined), "n.a.");
  assert.equal(fmtMoney("n.a."), "n.a.");
  assert.equal(fmtMoney("0"), "Rp 0");
  assert.equal(fmtMoney("0.00"), "Rp 0");
  assert.equal(fmtMoney("1250500.50"), "Rp 1.250.500,5");
  assert.equal(fmtMoney("-450000"), "-Rp 450.000");
  assert.equal(fmtMoney("3200.50", true), "+Rp 3.200,5");
});

test("format persen, hari, dan satuan umum", () => {
  assert.equal(fmtPercent(null), "n.a.");
  assert.equal(fmtPercent("0"), "0%");
  assert.equal(fmtPercent("12.25"), "12,25%");
  assert.equal(fmtPercent("4", true, "poin persentase"), "+4 poin persentase");
  assert.equal(fmtDays("14.0"), "14 hari");
  assert.equal(fmtDays(null), "n.a.");
  assert.equal(fmtValue("0", "IDR"), "Rp 0");
  assert.equal(fmtValue(null, "IDR"), "n.a.");
});

test("pewarnaan hijau/merah HANYA diterapkan saat isVersus === true dan menghormati arah akuntansi beban", () => {
  assert.equal(versusClass("500000", false), "");
  assert.equal(versusClass("-500000", false), "");
  assert.equal(versusClass("0", false), "");
  assert.equal(versusClass(null, false), "val-na");

  // Pendapatan / laba (higherIsBetter = true): naik = hijau, turun = merah
  assert.equal(versusClass("500000", true, true), "is-versus vs-pos");
  assert.equal(versusClass("-500000", true, true), "is-versus vs-neg");
  assert.equal(versusClass("0", true, true), "");
  assert.equal(versusClass(null, true, true), "val-na");

  // Pos beban / pajak (higherIsBetter = false): naik (+) = merah, hemat (-) = hijau
  assert.equal(versusClass("500000", true, false), "is-versus vs-neg");
  assert.equal(versusClass("-500000", true, false), "is-versus vs-pos");
  assert.equal(versusClass("0", true, false), "");

  assert.equal(isHigherBetter("GRP-4100"), true);
  assert.equal(isHigherBetter("GRP-5100"), false);
  assert.equal(isHigherBetter("GRP-6100"), false);
  assert.equal(isHigherBetter("TX-PPH"), false);
  assert.equal(isHigherBetter({ key: "CUSTOM-COST", higher_is_better: false }), false);
  assert.equal(isHigherBetter({ key: "GRP-5100", higher_is_better: true }), true);
  assert.equal(fmtCompactPercent("1.2", true, "poin persentase"), "+1,2 pp");
});

test("sanitasi HTML, label periode, siklus, dan pita kas", () => {
  assert.equal(esc("<img src=x>"), "&lt;img src=x&gt;");
  assert.equal(fmtPeriodLabel("2026-12"), "Desember 2026");
  assert.equal(fmtPeriodLabel("2026-01", true), "Jan 2026");
  assert.equal(fmtCycleLabel("quarterly"), "Triwulanan");
  assert.equal(bandLabel("red").badgeClass, "is-danger");
  assert.equal(bandLabel("green").badgeClass, "is-ok");
});

test("opsi periode adaptif dan snap otomatis untuk Bulanan, Triwulanan, dan Tahunan", () => {
  const all2026 = [
    "2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07",
    "2026-06", "2026-05", "2026-04", "2026-03", "2026-02", "2026-01",
  ];
  const qOpts = periodOptionsForCycle(all2026, "quarterly");
  assert.deepEqual(
    qOpts.map((o) => o.value),
    ["2026-12", "2026-09", "2026-06", "2026-03"],
  );
  assert.equal(qOpts[0].label, "Q4 2026 (Okt s.d. Des)");
  assert.equal(qOpts[1].label, "Q3 2026 (Jul s.d. Sep)");

  const fyOpts = periodOptionsForCycle(all2026, "annual");
  assert.deepEqual(fyOpts, [{ value: "2026-12", label: "FY 2026 (Jan s.d. Des 2026)" }]);

  assert.equal(snapPeriodForCycle("2026-11", "quarterly", all2026), "2026-12");
  assert.equal(snapPeriodForCycle("2026-08", "quarterly", all2026), "2026-09");
  assert.equal(snapPeriodForCycle("2026-05", "annual", all2026), "2026-12");
  assert.equal(fmtCyclePeriodLabel("2026-09", "quarterly"), "Q3 2026 (Jul s.d. Sep)");
  assert.equal(fmtCyclePeriodLabel("2026-12", "annual"), "FY 2026 (Jan s.d. Des 2026)");
});
