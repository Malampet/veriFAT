import type { CashBand, Cycle } from "../api/types";

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function esc(raw: unknown): string {
  const s = raw === null || raw === undefined ? "" : String(raw);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function parseNumeric(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "" || raw === "n.a.") return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

function formatIdNumber(absVal: number, maxDecimals = 2): string {
  const rounded = maxDecimals === 0 ? Math.round(absVal) : Number(absVal.toFixed(maxDecimals));
  const [intPart, decPart] = String(rounded).split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (!decPart || /^0+$/.test(decPart)) return grouped;
  return `${grouped},${decPart.replace(/0+$/, "")}`;
}

export function fmtMoney(raw: string | number | null | undefined, signed = false): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  if (Math.abs(n) < 0.005) return "Rp 0";
  const prefix = n < 0 ? "-Rp " : signed ? "+Rp " : "Rp ";
  return `${prefix}${formatIdNumber(Math.abs(n), 2)}`;
}

export function fmtPercent(raw: string | number | null | undefined, signed = false, unitLabel = "%"): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  const suffix = unitLabel === "%" ? "%" : ` ${unitLabel}`;
  if (Math.abs(n) < 0.005) return `0${suffix}`;
  const sign = n < 0 ? "-" : signed ? "+" : "";
  return `${sign}${formatIdNumber(Math.abs(n), 2)}${suffix}`;
}

export function fmtCompactPercent(raw: string | number | null | undefined, signed = false, unitLabel = "%"): string {
  const shortUnit = unitLabel === "poin persentase" ? "pp" : unitLabel;
  return fmtPercent(raw, signed, shortUnit);
}

export const LOWER_IS_BETTER_CODES = new Set<string>([
  "GRP-5000",
  "GRP-5100",
  "GRP-5900",
  "GRP-6100",
  "OPEX-EXT",
  "GRP-6900",
  "GRP-7100",
  "TX-PPH",
  "TX-TTC",
  "CF-BURN",
  "BS-AP-EXT",
  "BS-TL",
  "BS-LTD",
  "BS-TAX",
]);

export function isHigherBetter(
  rowOrKey: string | { key: string; higher_is_better?: boolean } | null | undefined,
): boolean {
  if (!rowOrKey) return true;
  if (typeof rowOrKey === "string") {
    return !LOWER_IS_BETTER_CODES.has(rowOrKey);
  }
  if (typeof rowOrKey.higher_is_better === "boolean") {
    return rowOrKey.higher_is_better;
  }
  return !LOWER_IS_BETTER_CODES.has(rowOrKey.key);
}

export function fmtDays(raw: string | number | null | undefined, signed = false): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  if (Math.abs(n) < 0.05) return "0 hari";
  const sign = n < 0 ? "-" : signed ? "+" : "";
  return `${sign}${formatIdNumber(Math.abs(n), 1)} hari`;
}

export function fmtValue(
  raw: string | number | null | undefined,
  unit: string,
  signed = false,
): string {
  const n = parseNumeric(raw);
  if (n === null) return "n.a.";
  if (unit === "IDR" || unit === "Rp") return fmtMoney(n, signed);
  if (unit === "%" || unit === "poin persentase") return fmtPercent(n, signed, unit);
  if (unit === "hari") return fmtDays(n, signed);
  const sign = n < 0 ? "-" : signed && n > 0 ? "+" : "";
  return `${sign}${formatIdNumber(Math.abs(n), 2)}`;
}

/**
 * Pewarnaan hijau/merah HANYA diterapkan pada kolom pembanding versus (isVersus === true).
 * Nilai kosong ("n.a.") dan nol ("Rp 0") tetap menggunakan tinta netral.
 * Untuk pos beban (higherIsBetter === false), selisih positif (+) berarti biaya naik (merah),
 * sedangkan selisih negatif (-) berarti penghematan biaya (hijau).
 */
export function versusClass(
  raw: string | number | null | undefined,
  isVersus: boolean,
  higherIsBetter = true,
): string {
  const n = parseNumeric(raw);
  if (n === null) return "val-na";
  if (!isVersus) return "";
  if (n > 0.004) return higherIsBetter ? "is-versus vs-pos" : "is-versus vs-neg";
  if (n < -0.004) return higherIsBetter ? "is-versus vs-neg" : "is-versus vs-pos";
  return "";
}

export function fmtPeriodLabel(period: string, short = false): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match) return period;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  return `${short ? MONTHS_SHORT[monthIdx] : MONTHS_ID[monthIdx]} ${year}`;
}

export interface PeriodOption {
  value: string;
  label: string;
}

const QUARTER_RANGES: Record<number, string> = {
  1: "Jan s.d. Mar",
  2: "Apr s.d. Jun",
  3: "Jul s.d. Sep",
  4: "Okt s.d. Des",
};

export function fmtCyclePeriodLabel(period: string, cycle: Cycle): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match) return period;
  const year = match[1];
  const month = Number(match[2]);
  if (cycle === "monthly") return fmtPeriodLabel(period);
  if (cycle === "quarterly") {
    const q = Math.ceil(month / 3);
    return `Q${q} ${year} (${QUARTER_RANGES[q]})`;
  }
  return `FY ${year} (Jan s.d. Des ${year})`;
}

export function periodOptionsForCycle(periods: string[], cycle: Cycle): PeriodOption[] {
  const unique = Array.from(new Set(periods))
    .filter((p) => /^(\d{4})-(0[1-9]|1[0-2])$/.test(p))
    .sort((a, b) => b.localeCompare(a));

  if (cycle === "monthly") {
    return unique.map((p) => ({ value: p, label: fmtPeriodLabel(p) }));
  }

  if (cycle === "quarterly") {
    const qCloses = unique.filter((p) => {
      const m = Number(p.slice(5, 7));
      return m === 3 || m === 6 || m === 9 || m === 12;
    });
    return qCloses.map((p) => ({ value: p, label: fmtCyclePeriodLabel(p, "quarterly") }));
  }

  const fyCloses = unique.filter((p) => p.endsWith("-12"));
  return fyCloses.map((p) => ({ value: p, label: fmtCyclePeriodLabel(p, "annual") }));
}

export function snapPeriodForCycle(period: string, cycle: Cycle, available: string[]): string {
  const opts = periodOptionsForCycle(available, cycle);
  if (opts.length === 0) return period;
  if (opts.some((o) => o.value === period)) return period;

  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (match) {
    const year = match[1];
    const month = Number(match[2]);
    if (cycle === "quarterly") {
      const qClose = String(Math.ceil(month / 3) * 3).padStart(2, "0");
      const target = `${year}-${qClose}`;
      if (opts.some((o) => o.value === target)) return target;
    } else if (cycle === "annual") {
      const target = `${year}-12`;
      if (opts.some((o) => o.value === target)) return target;
    }
  }
  return opts[0].value;
}

export function fmtCycleLabel(cycle: Cycle): string {
  if (cycle === "monthly") return "Bulanan";
  if (cycle === "quarterly") return "Triwulanan";
  return "Tahunan";
}

export function fmtDateId(iso: string | null | undefined): string {
  if (!iso) return "n.a.";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const idx = Number(m[2]) - 1;
  if (idx < 0 || idx > 11) return iso;
  return `${Number(m[3])} ${MONTHS_SHORT[idx]} ${m[1]}`;
}

export function bandLabel(band: CashBand): { text: string; badgeClass: string } {
  if (band === "green") return { text: "Aman", badgeClass: "is-ok" };
  if (band === "amber") return { text: "Waspada", badgeClass: "is-warn" };
  return { text: "Kritis", badgeClass: "is-danger" };
}
