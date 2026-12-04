"""Pembangun Google Sheets API v4 Opsi 1 Presisi Visual (Standar Mahkota Catering + 100% Rumus Live).

Menyusun 5 Laporan FAT (Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, Pajak) ditambah
tab pendukung Data_5_FAT (100% =IMPORTRANGE murni ke 04 - Analyst, 0 angka manual) dan Jejak_Audit:
- Kanvas bersih bebas kisi (hideGridlines: true) pada grid mikro seragam 55 baris x 34 kolom
- 100% format A4 Landscape (margin cetak: kiri/kanan 1,0 cm, atas 0,2 cm, bawah 0,0 cm)
- Tanpa SPARKLINE di seluruh 05 - Reporting
- Skala fon besar (10 pt isi tabel, 20 pt KPI, 10 pt narasi, 9 pt footer) pada seluruh tab
- 100% Kartu KPI, tabel, dan grafik memakai rumus dinamis merujuk ke Data_5_FAT (pola SOT Mahkota)
- Sheet Neraca lebar penuh 3 periode + % perubahan + Rasio Kesehatan 4 kolom sejajar di bawah (Opsi A)
- Rincian Utang Pajak dipindahkan ke blok kontrol buku pada tab Pajak
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Mapping, Sequence

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from engine import FAT_REPORT_SCOPE  # noqa: E402
from engine.sot_v2_clone_builder import _rgb  # noqa: E402

from engine.reporting_release import build_release_contract, numeric, spreadsheet_id

# Palet Presisi Visual (Mahkota Catering + WCAG 2.2 AA)
M_WHITE = _rgb("FFFFFF")
M_INK = _rgb("0F172A")
M_SLATE = _rgb("1E293B")
M_MUTED = _rgb("64748B")
M_CARD_BG = _rgb("F4F6F7")
M_ZEBRA = _rgb("F8FAFC")
M_BORDER = _rgb("E2E8F0")
M_HDR_TEAL = _rgb("0F3D3E")
M_SUBTOTAL_BG = _rgb("E6F4F1")
M_MAHKOTA_SUB = _rgb("EDF3F4")
M_TEAL_POS = _rgb("007F8B")
M_TEAL_TXT = _rgb("0F766E")
M_TEAL_BADGE_BG = _rgb("E6F4EE")
M_CRIMSON_NEG = _rgb("DF5656")
M_CRIMSON_TXT = _rgb("B91C1C")
M_CRIMSON_BG = _rgb("FCE8E6")
M_AMBER_LINE = _rgb("D97706")
M_AMBER_BG = _rgb("FEF3C7")
M_AMBER_TXT = _rgb("92400E")
M_SLATE_BAR = _rgb("64748B")

# Grid mikro 34 kolom A4 Landscape (total = 1.056 px <= 1.070 px)
A4_LANDSCAPE_34_COLS: list[int] = [16] + [32] * 32 + [16]
A4_LANDSCAPE_COL_WIDTHS = A4_LANDSCAPE_34_COLS
A4_PORTRAIT_COL_WIDTHS = A4_LANDSCAPE_34_COLS

FMT_RP = '#,##0;(#,##0);"-"'
FMT_JT = '#,##0.0;(#,##0.0);"-"'
FMT_PCT = "0.0%"
FMT_PCT_SIGNED = "+0.0%;-0.0%;0.0%"

REPORTING_LAYOUT_SPEC: dict[str, dict[str, Any]] = {
    tab: {
        "orientation": "landscape",
        "width_px": sum(A4_LANDSCAPE_34_COLS),
        "end_row": 52,
        "end_col": 34,
        "kpi_count": 3,
    }
    for tab in FAT_REPORT_SCOPE
}


def _col_letter(idx0: int) -> str:
    """Konversi indeks kolom 0-based ke huruf kolom Excel/Sheets (0->A, 10->K, 42->AQ)."""
    n = idx0 + 1
    out = ""
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def _amount(ref: str, *, subtract: bool = False, millions: bool = False) -> str:
    sign = "-" if subtract else ""
    scale = "/1000000" if millions else ""
    return f'=IF(ISNUMBER({ref}),{sign}{ref}{scale},"n.a.")'


def _kpi_rp(ref: str) -> str:
    """Pola rumus dinamis Kartu KPI Rupiah (Miliar/Juta) persis SOT Mahkota Catering."""
    return (
        f'=IF(ISNUMBER({ref}),"Rp "&SUBSTITUTE(TEXT({ref}/IF(ABS({ref})>=1000000000,1000000000,1000000),"0.00"),".",",")'
        f'&IF(ABS({ref})>=1000000000," Miliar"," Juta"),"n.a.")'
    )


def _kpi_pct(ref: str, *, signed: bool = False, suffix: str = "%") -> str:
    """Pola rumus dinamis Kartu KPI persentase persis SOT Mahkota Catering."""
    fmt = "+0.00;-0.00;0.00" if signed else "0.00"
    return f'=IF(ISNUMBER({ref}),SUBSTITUTE(TEXT({ref}*100,"{fmt}"),".",",")&"{suffix}","n.a.")'


def _kpi_ratio(ref: str) -> str:
    """Pola rumus dinamis Kartu KPI rasio (x)."""
    return f'=IF(ISNUMBER({ref}),SUBSTITUTE(TEXT({ref},"0.00"),".",",")&"x","n.a.")'


def _kpi_days(ref: str) -> str:
    """Pola rumus dinamis Kartu KPI ketahanan kas (Hari)."""
    return f'=IF(ISNUMBER({ref}),SUBSTITUTE(TEXT({ref},"0.0"),".",",")&" Hari","n.a.")'


def select_chart_strategy(statements: Mapping[str, Any]) -> dict[str, str]:
    """Menentukan strategi visual utama per laporan (100% A4 Landscape, tanpa SPARKLINE)."""
    lr = statements["laba_rugi"]
    ak = statements["arus_kas"]
    pj = statements["pajak"]

    total_rev = numeric(lr["total_rev"])
    total_cogs = numeric(lr["total_cogs"])
    cogs_ratio = abs(total_cogs / total_rev) if total_rev and total_cogs is not None else 1.0
    pl_primary = "COLUMN_FALLBACK" if cogs_ratio >= 0.85 else "WATERFALL_AND_COMBO"

    cash_begin = numeric(ak["cash_begin"])
    flows = [numeric(ak[k]) for k in ("cfo", "cfi", "cff")]
    cf_ratio = max(abs(v / cash_begin) for v in flows) if cash_begin and None not in flows else 0
    cf_primary = "COMBO_FALLBACK" if cf_ratio < 0.10 else "WATERFALL_AND_COMBO"

    ebt = numeric(pj["ebt"])
    tax_primary = "BAR_NOMINAL" if ebt is None or ebt <= 0 else "BAR_TTC"

    return {
        "Laba Rugi": pl_primary,
        "Arus Kas": cf_primary,
        "Proyeksi Kas": "LINE_MULTI_SCENARIO",
        "Neraca": "PRECISION_TABLES_ONLY",
        "Pajak": tax_primary,
    }


def _uev(v: Any) -> dict[str, Any]:
    if isinstance(v, bool):
        return {"boolValue": v}
    if isinstance(v, str) and v.startswith("="):
        return {"formulaValue": v}
    if isinstance(v, (int, float)):
        return {"numberValue": float(v)}
    return {"stringValue": "" if v is None else str(v)}


def _bdr(color: dict[str, float], style: str = "SOLID") -> dict[str, Any]:
    return {"style": style, "colorStyle": {"rgbColor": color}}


def _merge(sid: int, r0: int, r1: int, c0: int, c1: int) -> dict[str, Any]:
    return {
        "mergeCells": {
            "range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1},
            "mergeType": "MERGE_ALL",
        }
    }


def _cell(
    sid: int,
    r0: int,
    r1: int,
    c0: int,
    c1: int,
    val: Any,
    *,
    bg: dict[str, float] = M_WHITE,
    fg: dict[str, float] = M_SLATE,
    size: int = 10,
    bold: bool = False,
    italic: bool = False,
    align: str = "LEFT",
    valign: str = "MIDDLE",
    wrap: str = "OVERFLOW_CELL",
    num_fmt: str | None = None,
    borders: dict[str, Any] | None = None,
    do_merge: bool = False,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    if do_merge and ((r1 - r0) > 1 or (c1 - c0) > 1):
        out.append(_merge(sid, r0, r1, c0, c1))
    fmt: dict[str, Any] = {
        "backgroundColorStyle": {"rgbColor": bg},
        "horizontalAlignment": align,
        "verticalAlignment": valign,
        "wrapStrategy": wrap,
        "textFormat": {
            "fontFamily": "Arial",
            "fontSize": int(size),
            "bold": bold,
            "italic": italic,
            "foregroundColorStyle": {"rgbColor": fg},
        },
    }
    fields = [
        "userEnteredValue",
        "userEnteredFormat.backgroundColorStyle",
        "userEnteredFormat.horizontalAlignment",
        "userEnteredFormat.verticalAlignment",
        "userEnteredFormat.wrapStrategy",
        "userEnteredFormat.textFormat",
    ]
    if num_fmt:
        fmt["numberFormat"] = {"type": "PERCENT" if "%" in num_fmt else "NUMBER", "pattern": num_fmt}
        fields.append("userEnteredFormat.numberFormat")
    if borders:
        fmt["borders"] = borders
        fields.append("userEnteredFormat.borders")

    out.append({
        "repeatCell": {
            "range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1},
            "cell": {"userEnteredValue": _uev(val), "userEnteredFormat": fmt},
            "fields": ",".join(fields),
        }
    })
    return out


def _setup_landscape_canvas(
    sid: int,
    custom_row_heights: Sequence[tuple[int, int, int]] | None = None,
) -> list[dict[str, Any]]:
    """Mengunci grid mikro 55x34 A4 Landscape, kanvas putih, dan hideGridlines=True."""
    reqs: list[dict[str, Any]] = [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": sid,
                    "gridProperties": {"rowCount": 55, "columnCount": 34, "hideGridlines": True},
                },
                "fields": "gridProperties.rowCount,gridProperties.columnCount,gridProperties.hideGridlines",
            }
        },
        {
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 55, "startColumnIndex": 0, "endColumnIndex": 34},
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColorStyle": {"rgbColor": M_WHITE},
                        "textFormat": {"fontFamily": "Arial", "fontSize": 10, "foregroundColorStyle": {"rgbColor": M_SLATE}},
                    }
                },
                "fields": "userEnteredFormat(backgroundColorStyle,textFormat)",
            }
        },
    ]
    for idx, px in enumerate(A4_LANDSCAPE_34_COLS):
        reqs.append({
            "updateDimensionProperties": {
                "range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": idx, "endIndex": idx + 1},
                "properties": {"pixelSize": int(px)},
                "fields": "pixelSize",
            }
        })
    row_heights = custom_row_heights or [
        (0, 1, 8),
        (1, 3, 19),   # Judul 21 pt (38 px)
        (3, 4, 18),   # Subjudul 10 pt
        (4, 5, 8),
        (5, 7, 13),   # KPI judul 11 pt (26 px)
        (7, 10, 14),  # KPI hero 20 pt (42 px)
        (10, 11, 16), # KPI sublabel 9 pt
        (11, 13, 19), # KPI pembanding 10 pt (38 px)
        (13, 14, 10),
        (14, 15, 20), # Judul seksi 12 pt
        (15, 16, 16), # Subjudul seksi 10 pt
        (16, 36, 23), # Zona tengah (baris lega 23 px untuk fon 10 pt)
        (36, 37, 10),
        (37, 38, 20), # Judul Temuan utama 12 pt
        (38, 44, 18), # Narasi 2 kolom 10 pt
        (44, 45, 8),
        (45, 49, 16), # Footer + Legenda singkatan 9 pt
    ]
    for r0, r1, px in row_heights:
        reqs.append({
            "updateDimensionProperties": {
                "range": {"sheetId": sid, "dimension": "ROWS", "startIndex": r0, "endIndex": r1},
                "properties": {"pixelSize": int(px)},
                "fields": "pixelSize",
            }
        })
    return reqs


def _is_versus_kpi_label(label: str) -> bool:
    low = label.strip().lower()
    return (
        low.startswith("vs ")
        or "bva" in low
        or "fva" in low
        or "yoy" in low
        or "fof" in low
        or "delta" in low
        or "Δ" in label
    )


def _build_header_and_kpis(
    sid: int,
    title: str,
    brand_tag: str,
    subtitle: str,
    cards: Sequence[tuple[str, str, str, str, str, bool, str, str, bool]],
    *,
    compact_kpi: bool = False,
) -> list[dict[str, Any]]:
    """Membangun tajuk eksekutif + 3 Kartu KPI #F4F6F7 (pewarnaan hijau/merah khusus angka versus)."""
    reqs: list[dict[str, Any]] = []
    t_sz = 19 if compact_kpi else 21
    h_sz = 18 if compact_kpi else 20
    c_sz = 10 if compact_kpi else 11
    row_sz = 9 if compact_kpi else 10
    sub_sz = 8 if compact_kpi else 9

    reqs.extend(_cell(sid, 1, 3, 1, 25, title, size=t_sz, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid, 1, 3, 25, 33, brand_tag, size=11, bold=True, fg=M_MUTED, align="RIGHT", do_merge=True))
    reqs.extend(_cell(sid, 3, 4, 1, 33, subtitle, size=row_sz, fg=M_MUTED, do_merge=True))

    card_cols = [(1, 11), (12, 22), (23, 33)]
    cf_idx = 0
    for (c_title, hero, sub, lbl1, val1, _fav1, lbl2, val2, _fav2), (c0, c1) in zip(cards, card_cols):
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 13, "startColumnIndex": c0, "endColumnIndex": c1},
                "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_CARD_BG}}},
                "fields": "userEnteredFormat.backgroundColorStyle",
            }
        })
        mid = c0 + 5
        reqs.extend(_cell(sid, 5, 7, c0, c1, f" {c_title}", bg=M_CARD_BG, fg=M_INK, size=c_sz, bold=True, do_merge=True))
        reqs.extend(_cell(sid, 7, 10, c0, c1, hero, bg=M_CARD_BG, fg=M_INK, size=h_sz, bold=True, do_merge=True))
        reqs.extend(_cell(sid, 10, 11, c0, c1, f" {sub}", bg=M_CARD_BG, fg=M_MUTED, size=sub_sz, bold=False, do_merge=True))
        reqs.extend(_cell(sid, 11, 12, c0, mid, f" {lbl1}", bg=M_CARD_BG, fg=M_MUTED, size=row_sz, do_merge=True))
        reqs.extend(_cell(sid, 11, 12, mid, c1, val1, bg=M_CARD_BG, fg=M_SLATE, size=row_sz, bold=True, align="RIGHT", do_merge=True))
        reqs.extend(_cell(sid, 12, 13, c0, mid, f" {lbl2}", bg=M_CARD_BG, fg=M_MUTED, size=row_sz, do_merge=True))
        reqs.extend(_cell(sid, 12, 13, mid, c1, val2, bg=M_CARD_BG, fg=M_SLATE, size=row_sz, bold=True, align="RIGHT", do_merge=True))

        # Pewarnaan hijau/merah dinamis HANYA untuk sub-baris versus (vs Budget, vs Bulan Lalu, dll.)
        for r_sub, lbl_sub in ((11, lbl1), (12, lbl2)):
            if _is_versus_kpi_label(lbl_sub):
                rng_sub = {"sheetId": sid, "startRowIndex": r_sub, "endRowIndex": r_sub + 1, "startColumnIndex": mid, "endColumnIndex": c1}
                reqs.append({
                    "addConditionalFormatRule": {
                        "rule": {
                            "ranges": [rng_sub],
                            "booleanRule": {
                                "condition": {"type": "TEXT_STARTS_WITH", "values": [{"userEnteredValue": "+"}]},
                                "format": {"textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": M_TEAL_TXT}}},
                            },
                        },
                        "index": cf_idx,
                    }
                })
                cf_idx += 1
                reqs.append({
                    "addConditionalFormatRule": {
                        "rule": {
                            "ranges": [rng_sub],
                            "booleanRule": {
                                "condition": {"type": "TEXT_STARTS_WITH", "values": [{"userEnteredValue": "-"}]},
                                "format": {"textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": M_CRIMSON_TXT}}},
                            },
                        },
                        "index": cf_idx,
                    }
                })
                cf_idx += 1
    return reqs


def _build_findings_and_footer(
    sid: int,
    left_finding: str,
    right_action: str,
    footer_note: str,
    abbrev_legend: str,
    footer_meta: str,
    *,
    title_row: int = 37,
    body_start: int = 38,
    body_end: int = 44,
    footer_start: int = 45,
    body_font: int = 10,
    footer_font: int = 9,
) -> list[dict[str, Any]]:
    reqs: list[dict[str, Any]] = []
    t_sz = 12 if body_font >= 10 else 11
    reqs.extend(_cell(sid, title_row, title_row + 1, 1, 17, "Temuan utama", size=t_sz, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid, title_row, title_row + 1, 18, 33, "Rekomendasi tindakan", size=t_sz, bold=True, fg=M_HDR_TEAL, do_merge=True))
    reqs.extend(_cell(sid, body_start, body_end, 1, 17, left_finding, bg=M_WHITE, fg=M_SLATE, size=body_font, valign="TOP", wrap="WRAP", do_merge=True))
    reqs.extend(_cell(sid, body_start, body_end, 18, 33, right_action, bg=M_CARD_BG, fg=M_SLATE, size=body_font, valign="TOP", wrap="WRAP", do_merge=True))
    reqs.extend(_cell(sid, footer_start, footer_start + 1, 1, 33, footer_note, fg=M_MUTED, size=footer_font, borders={"top": _bdr(M_BORDER)}, do_merge=True))
    reqs.extend(_cell(sid, footer_start + 1, footer_start + 2, 1, 33, abbrev_legend, fg=M_MUTED, size=footer_font, italic=True, do_merge=True))
    reqs.extend(_cell(sid, footer_start + 2, footer_start + 3, 1, 33, footer_meta, fg=M_MUTED, size=footer_font, do_merge=True))
    return reqs


def _live_curated_formula(tab_label: str, col_letter: str, empty_msg: str) -> str:
    """Rumus live non-IFERROR yang menggabungkan poin ber-checkbox TRUE dari Data_5_FAT!K69:R88."""
    return (
        f'=IF(COUNTIFS(\'Data_5_FAT\'!$K$69:$K$88,"{tab_label}",\'Data_5_FAT\'!$O$69:$O$88,TRUE)=0,'
        f'"{empty_msg}",'
        f'TEXTJOIN(CHAR(10),TRUE,FILTER(\'Data_5_FAT\'!${col_letter}$69:${col_letter}$88,'
        f'\'Data_5_FAT\'!$K$69:$K$88="{tab_label}",\'Data_5_FAT\'!$O$69:$O$88=TRUE)))'
    )


MONTHS_SHORT_ID: tuple[str, ...] = (
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
)


def _derive_brand_tag(entity_id: str, entity_name: str) -> str:
    """Menurunkan label ringkas merek untuk sudut kanan atas tab 05 - Reporting."""
    if entity_id == "bu_01_fnb":
        return "UNIT 01 KULINER"
    words = [w for w in entity_name.upper().split() if w not in ("DAN", "PERDAGANGAN", "PENGELOLAAN", "LAYANAN")]
    return " ".join(words[:4])[:24]


def _period_col_context(period_id: str, period_cycle_label: str = "Bulanan") -> dict[str, Any]:
    """Menghitung konteks kolom dan label komparasi 3 siklus (Bulanan, Triwulanan, Tahunan)."""
    parts = period_id.split("-")
    year_num = int(parts[0]) if len(parts) == 2 else 2026
    year_str = f"{year_num:04d}"
    cutoff_m = max(1, min(12, int(parts[1]))) if len(parts) == 2 else 11
    start_m0 = max(0, cutoff_m - 6)
    month_labels_6 = [MONTHS_SHORT_ID[start_m0 + i] for i in range(6)]
    m6_cols = [_col_letter(23 + start_m0 + i) for i in range(6)]
    cur_m0 = cutoff_m - 1
    prev_m0 = max(0, cur_m0 - 1)
    prev2_m0 = max(0, cur_m0 - 2)

    cyc_low = period_cycle_label.strip().lower()
    yy_cur = f"{year_num % 100:02d}"
    yy_prev = f"{(year_num - 1) % 100:02d}"
    yy_prev2 = f"{(year_num - 2) % 100:02d}"

    def _shift_ym(y: int, m: int, d: int) -> tuple[int, int]:
        tot = y * 12 + (m - 1) + d
        return tot // 12, (tot % 12) + 1

    def _shift_q(y: int, q: int, d: int) -> tuple[int, int]:
        tot = y * 4 + (q - 1) + d
        return tot // 4, (tot % 4) + 1

    if cyc_low in ("tahunan", "annual", "yearly", "fy"):
        p2_p, p1_p, p0_p = f"{year_num - 2:04d}-12", f"{year_num - 1:04d}-12", str(period_id)
        p2_s, p1_s, p0_s = f"FY{yy_prev2}", f"FY{yy_prev}", f"FY{yy_cur}"
        nr_h2, nr_h1, nr_h0 = f"{p2_s} ({p2_p}) (RP)", f"{p1_s} ({p1_p}) (RP)", f"{p0_s} ({p0_p}) (RP)"
        prev_lbl = p1_s
        kpi_rhs_label = "vs Tahun Lalu"
        trend_title = "4 Kuartal"
        trend_count = 4
    elif cyc_low in ("triwulanan", "kuartalan", "quarterly", "q"):
        q_cur = (cutoff_m - 1) // 3 + 1
        q_pts = [_shift_q(year_num, q_cur, d) for d in (-2, -1, 0)]
        p2_p = f"{q_pts[0][0]:04d}-{q_pts[0][1] * 3:02d}"
        p1_p = f"{q_pts[1][0]:04d}-{q_pts[1][1] * 3:02d}"
        p0_p = str(period_id)
        p2_s, p1_s, p0_s = [f"Q{q}/{y % 100:02d}" for y, q in q_pts]
        nr_h2, nr_h1, nr_h0 = f"{p2_s} ({p2_p}) (RP)", f"{p1_s} ({p1_p}) (RP)", f"{p0_s} ({p0_p}) (RP)"
        prev_lbl = p1_s
        kpi_rhs_label = "vs Kuartal Lalu"
        trend_title = "4 Kuartal"
        trend_count = 4
    else:
        m_pts = [_shift_ym(year_num, cutoff_m, d) for d in (-2, -1, 0)]
        p2_p, p1_p, p0_p = [f"{y:04d}-{m:02d}" for y, m in m_pts]
        p2_s, p1_s, p0_s = [
            f"{MONTHS_SHORT_ID[m - 1].upper()} {y % 100:02d}" if y != year_num else MONTHS_SHORT_ID[m - 1].upper()
            for y, m in m_pts
        ]
        nr_h2, nr_h1, nr_h0 = f"{p2_p} (RP)", f"{p1_p} (RP)", f"{p0_p} (RP)"
        prev_lbl = f"{MONTHS_SHORT_ID[m_pts[1][1] - 1]} {m_pts[1][0]}"
        kpi_rhs_label = "vs Bulan Lalu"
        trend_title = "6 Bulan Aktual"
        trend_count = 6

    return {
        "year_str": year_str,
        "prev_yy": yy_prev,
        "cutoff_m": cutoff_m,
        "month_labels_6": month_labels_6,
        "m6_cols": m6_cols,
        "cur_col": _col_letter(23 + cur_m0),
        "prev_col": _col_letter(23 + prev_m0),
        "prev2_col": _col_letter(23 + prev2_m0),
        "cur_period": p0_p,
        "prev_period": p1_p,
        "prev2_period": p2_p,
        "cur_short": p0_s,
        "prev_short": p1_s,
        "prev2_short": p2_s,
        "nr_prev2_hdr": nr_h2,
        "nr_prev_hdr": nr_h1,
        "nr_cur_hdr": nr_h0,
        "prev_label": prev_lbl,
        "kpi_rhs_label": kpi_rhs_label,
        "trend_title": trend_title,
        "trend_count": trend_count,
    }


def _build_data_5_fat_requests(
    staging_sheet_id: int,
    statements: Mapping[str, Any],
    analyst_spreadsheet_id: str,
    period_cycle_label: str = "Bulanan",
) -> list[dict[str, Any]]:
    """Membangun Data_5_FAT dengan 7 blok =IMPORTRANGE($B$1, ...) murni (0 angka cadangan manual)."""
    pk_months = statements["proyeksi_kas"]["months"][:6]
    pctx = _period_col_context(str(statements["period_id"]), period_cycle_label)
    reqs: list[dict[str, Any]] = [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": staging_sheet_id,
                    "gridProperties": {"rowCount": 150, "columnCount": 46, "hideGridlines": False},
                },
                "fields": "gridProperties.rowCount,gridProperties.columnCount,gridProperties.hideGridlines",
            }
        }
    ]

    pk6_cols = [_col_letter(23 + i) for i in range(6)]

    # Area A1:H32 = Header pengendali & area pementasan grafik 100% rumus internal dari K3:X140
    left_rows: list[list[Any]] = [
        # Row 1 (r=0): Konfigurasi ID Analyst
        ["Analyst_Spreadsheet_ID", analyst_spreadsheet_id, "Mode_Koneksi", "100% Murni IMPORTRANGE (Klik Izinkan Akses 1x pada K3)", "", "", "", ""],
        ["Catatan_Live", "Seluruh 7 blok mirror di kolom K (K3, K18, K33, K44, K59, K69, K95) menarik langsung dari Analyst tanpa angka manual.", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        # Row 4 (r=3): Header Waterfall P&L (A4:B10), COMBO Laba Rugi (D4:G10), dan Helper KPI Prior Rev % (H4:H5)
        ["WF_PL_Komponen", "Nilai_Rp_Juta", "", "Periode", "Pendapatan (Jt)", "Laba Bersih (Jt)", "Margin EBITDA (%)", "Prior_Rev_Pct"],
    ]
    wf_pl_refs = [
        ("Penjualan", _amount("K3", millions=True)),
        ("HPP Eksternal", _amount("K4", subtract=True, millions=True)),
        ("HPP Antar-Unit", _amount("K5", subtract=True, millions=True)),
        ("OpEx", _amount("K8", subtract=True, millions=True)),
        ("Pajak", _amount("K11", subtract=True, millions=True)),
        ("Laba Bersih", _amount("K12", millions=True)),
    ]
    for i in range(6):
        tr_row = 127 + i
        kpi_prior_f = '=IF(NOT(ISNUMBER(K3)),"n.a.",IF(NOT(ISNUMBER(L97)),"n.a.",IF(L97=0,"n.a.",(K3-L97)/ABS(L97))))' if i == 0 else ""
        left_rows.append([
            wf_pl_refs[i][0],
            wf_pl_refs[i][1],
            "",
            f"=K{tr_row}",
            f"=L{tr_row}",
            f"=M{tr_row}",
            f"=N{tr_row}",
            kpi_prior_f,
        ])

    left_rows.append(["", "", "", "", "", "", "", ""])
    # Row 12 (r=11): Header Waterfall Arus Kas (A12:B17) & COMBO Kualitas Laba vs Kas (D12:G18)
    left_rows.append(["WF_CF_Komponen", "Nilai_Rp_Juta", "", "Periode", "Laba Bersih (Jt)", "CFO (Jt)", "Konversi Kas (%)", ""])
    wf_cf_refs = [
        ("Kas Awal", _amount("K27", millions=True)),
        ("CFO", _amount("K22", millions=True)),
        ("CFI", _amount("K23", millions=True)),
        ("CFF", _amount("K24", millions=True)),
        ("Kas Akhir", _amount("K28", millions=True)),
    ]
    for i in range(6):
        tr_row = 127 + i
        lbl_cf, f_cf = wf_cf_refs[i] if i < len(wf_cf_refs) else ("", "")
        left_rows.append([
            lbl_cf,
            f_cf,
            "",
            f"=K{tr_row}",
            f"=M{tr_row}",
            f"=O{tr_row}",
            f"=P{tr_row}",
            "",
        ])

    left_rows.append(["", "", "", "", "", "", "", ""])
    # Row 20 (r=19): Proyeksi Kas 6 Bulan (A20:E26) -> 100% rumus dari mirror K33:AL41
    left_rows.append(["Bulan", "Skenario Dasar (Jt)", "Piutang Mundur (Jt)", "Tekanan Ganda (Jt)", "Batas Minimum 14H (Jt)", "", "", ""])
    for i, m in enumerate(pk_months):
        c_p = pk6_cols[i]
        left_rows.append([
            m["period_id"],
            _amount(f"{c_p}37", millions=True),
            _amount(f"{c_p}39", millions=True),
            _amount(f"{c_p}40", millions=True),
            _amount(f"{c_p}41", millions=True),
            "", "", "",
        ])

    left_rows.append(["", "", "", "", "", "", "", ""])
    # Row 28 (r=27): Pajak Horizontal BAR (A28:B31) -> 100% rumus dari mirror K59:AR65
    left_rows.append(["Jenis_Pajak", "Kontribusi_Rp_Juta", "", "", "", "", "", ""])
    left_rows.append(["PPN Neto (Collected)", _amount("K64", millions=True), "", "", "", "", "", ""])
    left_rows.append(["PPh Badan (Borne)", _amount("K60", millions=True), "", "", "", "", "", ""])
    left_rows.append(["PPN Masukan (Kredit)", _amount("K63", millions=True), "", "", "", "", "", ""])

    reqs.append({
        "updateCells": {
            "start": {"sheetId": staging_sheet_id, "rowIndex": 0, "columnIndex": 0},
            "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in left_rows],
            "fields": "userEnteredValue",
        }
    })

    # Tulis 7 rumus array =IMPORTRANGE($B$1, ...) murni pada kolom K (col index 10)
    mirror_blocks = [
        (1, "MIRROR_LABA_RUGI (Data_Deret_12B!E3:AC15)", 2, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E3:AC15")'),
        (16, "MIRROR_ARUS_KAS (Data_Deret_12B!E18:AC30)", 17, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E18:AC30")'),
        (31, "MIRROR_PROYEKSI_KAS (Data_Deret_12B!E33:W41)", 32, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E33:W41")'),
        (42, "MIRROR_NERACA (Data_Deret_12B!E44:AC56)", 43, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E44:AC56")'),
        (57, "MIRROR_PAJAK (Data_Deret_12B!E59:AC67)", 58, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E59:AC67")'),
        (67, "MIRROR_TEMUAN_REKOMENDASI (Data_Deret_12B!A78:H97)", 68, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!A78:H97")'),
        (93, "MIRROR_KOMPARASI_SIKLUS (Data_Deret_12B!A100:N152)", 94, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!A100:N152")'),
    ]
    for hdr_r, lbl, formula_r, formula_str in mirror_blocks:
        reqs.extend(_cell(staging_sheet_id, hdr_r, hdr_r + 1, 10, 14, lbl, bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True))
        reqs.append({
            "updateCells": {
                "start": {"sheetId": staging_sheet_id, "rowIndex": formula_r, "columnIndex": 10},
                "rows": [{"values": [{"userEnteredValue": {"formulaValue": formula_str}}]}],
                "fields": "userEnteredValue",
            }
        })

    # Format % pada area grafik Data_5_FAT: G5:G10 (Margin EBITDA %) dan G13:G18 (Konversi Kas %)
    for r0, r1, c0, c1 in [(4, 10, 6, 7), (12, 18, 6, 7)]:
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": staging_sheet_id, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1},
                "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}},
                "fields": "userEnteredFormat.numberFormat",
            }
        })
    # Format 1 desimal (Rp Juta) pada seluruh nilai grafik di Data_5_FAT agar label grafik ringkas & rapi
    for r0, r1, c0, c1 in [(4, 10, 1, 2), (4, 10, 4, 6), (12, 17, 1, 2), (12, 18, 4, 6), (20, 26, 1, 5), (28, 31, 1, 2)]:
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": staging_sheet_id, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1},
                "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": FMT_JT}}},
                "fields": "userEnteredFormat.numberFormat",
            }
        })
    return reqs


def build_opsi1_reporting_batch_requests(
    statements: Mapping[str, Any],
    sheet_ids_by_tab: Mapping[str, int],
    staging_sheet_id: int,
    audit_sheet_id: int,
    period_cycle_label: str = "Bulanan",
    monthly_history: Sequence[Mapping[str, Any]] | None = None,
    analyst_spreadsheet_id: str | None = None,
) -> dict[str, Any]:
    """Menyusun batchUpdate 5 Laporan FAT Landscape (100% rumus live, fon 10 pt) + Data_5_FAT + Jejak_Audit."""
    _ = monthly_history  # Riwayat historis ditarik live dari workbook Analyst via IMPORTRANGE
    aid = spreadsheet_id(analyst_spreadsheet_id, "Analyst")
    strategies = select_chart_strategy(statements)
    reqs: list[dict[str, Any]] = []
    entity_id = str(statements["entity_id"])
    entity_name = statements["entity_name"]
    period_id = statements["period_id"]
    pctx = _period_col_context(str(period_id), period_cycle_label)
    cur_c, prev_c, prev2_c = pctx["cur_col"], pctx["prev_col"], pctx["prev2_col"]
    brand_tag = _derive_brand_tag(entity_id, entity_name)


    pk = statements["proyeksi_kas"]
    pk_months = pk["months"][:6]
    m0, m_last = (pk_months[0], pk_months[-1]) if pk_months else ({"period_id": "n.a."}, {"period_id": "n.a."})
    pk6_cols = [_col_letter(23 + i) for i in range(6)]

    # 1. Isi Data_5_FAT (7 array =IMPORTRANGE murni + rumus grafik internal)
    reqs.extend(_build_data_5_fat_requests(staging_sheet_id, statements, aid, period_cycle_label=period_cycle_label))

    meta_footer = "Standar Reporting Opsi 1 (IBCS-Lite Landscape) | Margin A4: Kiri/Kanan 1,0 cm, Atas 0,2 cm, Bawah 0,0 cm | Sumber Live: Analyst"

    cyc_low = period_cycle_label.strip().lower()
    yy_short = str(period_id)[2:4]
    q_num = (int(pctx["cutoff_m"]) - 1) // 3 + 1
    if cyc_low in ("tahunan", "annual", "yearly", "fy"):
        flow_tag = f"FY{yy_short}"
        stock_tag = f"Per Akhir FY{yy_short} ({period_id})"
        kpi_sub_flow = f"AKUMULASI FY{yy_short} (12 BULAN)"
        is_multi_month_cycle = True
    elif cyc_low in ("triwulanan", "kuartalan", "quarterly", "q"):
        flow_tag = f"Q{q_num}/{yy_short}"
        stock_tag = f"Per Akhir Q{q_num}/{yy_short} ({period_id})"
        kpi_sub_flow = f"AKUMULASI Q{q_num}/{yy_short}"
        is_multi_month_cycle = True
    else:
        flow_tag = str(period_id)
        stock_tag = str(period_id)
        kpi_sub_flow = f"ACTUAL {period_id}"
        is_multi_month_cycle = False

    # ================= TAB 1: LABA RUGI (100% Rumus Live, Fon 10 pt, Waterfall + COMBO + Tabel 8 Kolom) =================
    sid_lr = int(sheet_ids_by_tab["Laba Rugi"])
    lr_heights = [
        (0, 1, 8), (1, 3, 18), (3, 4, 17), (4, 5, 7),
        (5, 7, 13), (7, 10, 14), (10, 11, 15), (11, 13, 18), (13, 14, 8),
        (14, 15, 19), (15, 16, 15),
        (16, 26, 20),  # 200 px untuk 2 grafik berdampingan
        (26, 27, 8),
        (27, 28, 19),  # Judul tabel
        (28, 29, 25),  # Header tabel 9 pt bold
        (29, 39, 22),  # 10 baris tabel P&L 10 pt (220 px)
        (39, 40, 8),
        (40, 41, 19),  # Judul Temuan utama & Rekomendasi tindakan
        (41, 45, 22),  # Narasi live 2 kolom (88 px untuk 2-3 poin bullet)
        (45, 46, 6),
        (46, 49, 16),  # Footer + Legenda singkatan 9 pt
    ]
    is_annual_cycle = cyc_low in ("tahunan", "annual", "yearly", "fy")
    lr_trend_end_r = 4 + int(pctx["trend_count"])
    ak_trend_end_r = 12 + int(pctx["trend_count"])

    reqs.extend(_setup_landscape_canvas(sid_lr, custom_row_heights=lr_heights))
    reqs.extend(_build_header_and_kpis(
        sid_lr,
        f"Laba Rugi - {flow_tag}",
        brand_tag,
        f"Standar Opsi 1 (IBCS-Lite) | Siklus: {period_cycle_label} | Sumber Live: Analyst (IMPORTRANGE) | {entity_name}",
        [
            ("Penjualan", _kpi_rp("'Data_5_FAT'!K3"), kpi_sub_flow, "vs Budget", _kpi_pct("'Data_5_FAT'!N3", signed=True), True, pctx["kpi_rhs_label"], _kpi_pct("'Data_5_FAT'!H5", signed=True), True),
            ("Laba Operasional (EBIT)", _kpi_rp("'Data_5_FAT'!K10"), kpi_sub_flow, "vs Budget", _kpi_pct("'Data_5_FAT'!N10", signed=True), False, "Laba Bersih", _kpi_rp("'Data_5_FAT'!K12"), True),
            ("Margin Bersih", _kpi_pct("'Data_5_FAT'!K15", signed=False), kpi_sub_flow, "Margin Kotor", _kpi_pct("'Data_5_FAT'!K13", signed=False), False, "Margin EBITDA", _kpi_pct("'Data_5_FAT'!K14", signed=False), True),
        ],
    ))
    reqs.extend(_cell(sid_lr, 14, 15, 1, 17, "Aliran laba periode berjalan", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_lr, 15, 16, 1, 17, "Rp juta (Waterfall dengan subtotal Laba Bersih)", size=10, fg=M_MUTED, do_merge=True))
    reqs.extend(_cell(sid_lr, 14, 15, 18, 33, f"Tren Pendapatan, Laba & Margin EBITDA ({pctx['trend_title']})", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_lr, 15, 16, 18, 33, "Batang: Rp juta (kiri) | Garis: Margin EBITDA % (kanan)", size=10, fg=M_MUTED, do_merge=True))

    # Grafik Kiri: Waterfall P&L
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "",
                    "fontName": "Arial",
                    "waterfallChart": {
                        "firstValueIsTotal": True,
                        "connectorLineStyle": {"type": "SOLID", "width": 1},
                        "domain": {"data": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 4, "endRowIndex": 10, "startColumnIndex": 0, "endColumnIndex": 1}]}}},
                        "series": [{
                            "data": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 4, "endRowIndex": 10, "startColumnIndex": 1, "endColumnIndex": 2}]}},
                            "hideTrailingSubtotal": True,
                            "customSubtotals": [{"subtotalIndex": 5, "dataIsSubtotal": True}],
                            "positiveColumnsStyle": {"colorStyle": {"rgbColor": M_TEAL_POS}, "label": "Menaikkan laba"},
                            "negativeColumnsStyle": {"colorStyle": {"rgbColor": M_CRIMSON_NEG}, "label": "Menekan laba"},
                            "subtotalColumnsStyle": {"colorStyle": {"rgbColor": M_HDR_TEAL}, "label": "Laba Bersih"},
                            "dataLabel": {"type": "DATA"},
                        }],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_lr, "rowIndex": 16, "columnIndex": 1}, "widthPixels": 506, "heightPixels": 196}},
            }
        }
    })
    # Grafik Kanan: COMBO Tren Pendapatan, Laba & Margin EBITDA (6 Bulan)
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "",
                    "fontName": "Arial",
                    "basicChart": {
                        "chartType": "COMBO",
                        "headerCount": 1,
                        "legendPosition": "BOTTOM_LEGEND",
                        "axis": [
                            {"position": "LEFT_AXIS", "title": "Rp juta"},
                            {"position": "RIGHT_AXIS", "title": "Margin %"},
                        ],
                        "domains": [{"domain": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 3, "endRowIndex": lr_trend_end_r, "startColumnIndex": 3, "endColumnIndex": 4}]}}}],
                        "series": [
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 3, "endRowIndex": lr_trend_end_r, "startColumnIndex": 4, "endColumnIndex": 5}]}}, "type": "COLUMN", "targetAxis": "LEFT_AXIS", "colorStyle": {"rgbColor": M_HDR_TEAL}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 3, "endRowIndex": lr_trend_end_r, "startColumnIndex": 5, "endColumnIndex": 6}]}}, "type": "COLUMN", "targetAxis": "LEFT_AXIS", "colorStyle": {"rgbColor": M_TEAL_POS}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 3, "endRowIndex": lr_trend_end_r, "startColumnIndex": 6, "endColumnIndex": 7}]}}, "type": "LINE", "targetAxis": "RIGHT_AXIS", "colorStyle": {"rgbColor": M_AMBER_LINE}, "lineStyle": {"width": 2}},
                        ],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_lr, "rowIndex": 16, "columnIndex": 18}, "widthPixels": 476, "heightPixels": 196}},
            }
        }
    })

    # Tabel 8 Kolom Eksekutif Laba Rugi (dinamis 3 siklus: Bulanan MTD+YTD, Triwulanan Qx+YTD, Tahunan FY vs Budget & PY)
    if is_annual_cycle:
        pl_tbl_title = f"Ringkasan Laba Rugi Tahunan: {flow_tag} vs Anggaran & FY{pctx['prev_yy']} (PSAK 201, dalam Rupiah Penuh)"
        pl_cols = [
            (1, 9, "POS LABA RUGI", "LEFT"),
            (9, 13, f"{flow_tag} ACTUAL", "RIGHT"),
            (13, 17, f"{flow_tag} BUDGET", "RIGHT"),
            (17, 21, "BvA (RP)", "RIGHT"),
            (21, 23, "BvA %", "RIGHT"),
            (23, 27, f"FY{pctx['prev_yy']} ACTUAL", "RIGHT"),
            (27, 31, "YoY (RP)", "RIGHT"),
            (31, 33, "YoY %", "RIGHT"),
        ]
    elif is_multi_month_cycle:
        pl_tbl_title = f"Ringkasan Laba Rugi: Actual vs Budget ({flow_tag} & YTD, dalam Rupiah Penuh)"
        pl_cols = [
            (1, 9, "POS LABA RUGI", "LEFT"),
            (9, 13, f"{flow_tag} ACTUAL", "RIGHT"),
            (13, 17, f"{flow_tag} BUDGET", "RIGHT"),
            (17, 21, "BvA (RP)", "RIGHT"),
            (21, 23, "BvA %", "RIGHT"),
            (23, 27, "YTD ACTUAL", "RIGHT"),
            (27, 31, "YTD BUDGET", "RIGHT"),
            (31, 33, "YTD %", "RIGHT"),
        ]
    else:
        pl_tbl_title = "Ringkasan Laba Rugi: Actual vs Budget (MTD & YTD, dalam Rupiah Penuh)"
        pl_cols = [
            (1, 9, "POS LABA RUGI", "LEFT"),
            (9, 13, "MTD ACTUAL", "RIGHT"),
            (13, 17, "MTD BUDGET", "RIGHT"),
            (17, 21, "BvA (RP)", "RIGHT"),
            (21, 23, "BvA %", "RIGHT"),
            (23, 27, "YTD ACTUAL", "RIGHT"),
            (27, 31, "YTD BUDGET", "RIGHT"),
            (31, 33, "YTD %", "RIGHT"),
        ]
    reqs.extend(_cell(sid_lr, 27, 28, 1, 33, pl_tbl_title, size=11, bold=True, fg=M_INK, do_merge=True))
    for c0, c1, htxt, hal in pl_cols:
        reqs.extend(_cell(sid_lr, 28, 29, c0, c1, htxt, bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align=hal, do_merge=True))

    # (label, mirror_row_1based_in_Data_5_FAT, is_sub, is_tot, is_pct)
    pl_rows_live = [
        ("Pendapatan Usaha", 3, False, False, False),
        ("HPP Eksternal", 4, False, False, False),
        ("HPP Antar-Unit", 5, False, False, False),
        ("Laba Kotor", 7, True, False, False),
        ("Beban Operasional (OpEx)", 8, False, False, False),
        ("EBITDA", 9, True, False, False),
        ("Laba Operasional (EBIT)", 10, True, False, False),
        ("Estimasi PPh Badan", 11, False, False, False),
        ("Laba Bersih", 12, True, True, False),
        ("Margin EBITDA (%)", 14, True, False, True),
    ]
    for idx_r, (lbl, mr, is_sub, is_tot, is_pct) in enumerate(pl_rows_live):
        r_sheet = 29 + idx_r
        bg = M_TEAL_BADGE_BG if is_tot else (M_SUBTOTAL_BG if is_sub else (M_ZEBRA if idx_r % 2 == 1 else M_WHITE))
        bdr = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if is_tot else ({"top": _bdr(M_BORDER), "bottom": _bdr(M_HDR_TEAL)} if is_sub else {"bottom": _bdr(M_BORDER)})
        nf_val = FMT_PCT if is_pct else FMT_RP
        reqs.extend(_cell(sid_lr, r_sheet, r_sheet + 1, 1, 9, lbl, bg=bg, fg=M_INK, size=10, bold=is_sub, borders=bdr, do_merge=True))
        comp_lr_r = 94 + mr
        if is_annual_cycle:
            col_refs = [
                (9, 13, f"K{mr}", nf_val),
                (13, 17, f"L{mr}", nf_val),
                (17, 21, f"M{mr}", nf_val),
                (21, 23, f"N{mr}", FMT_PCT),
                (23, 27, f"M{comp_lr_r}", nf_val),
                (27, 31, f"N{comp_lr_r}", nf_val),
                (31, 33, f"O{comp_lr_r}", FMT_PCT),
            ]
        else:
            col_refs = [
                (9, 13, f"K{mr}", nf_val),
                (13, 17, f"L{mr}", nf_val),
                (17, 21, f"M{mr}", nf_val),
                (21, 23, f"N{mr}", FMT_PCT),
                (23, 27, f"R{mr}", nf_val),
                (27, 31, f"S{mr}", nf_val),
                (31, 33, f"U{mr}", FMT_PCT),
            ]
        for c0, c1, mref, nf in col_refs:
            reqs.extend(_cell(sid_lr, r_sheet, r_sheet + 1, c0, c1, f"='Data_5_FAT'!{mref}", bg=bg, fg=M_INK if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=nf, borders=bdr, do_merge=True))

    reqs.extend(_build_findings_and_footer(
        sid_lr,
        _live_curated_formula("Laba Rugi", "Q", "Belum ada temuan Laba Rugi dipilih pada Analyst."),
        _live_curated_formula("Laba Rugi", "R", "Belum ada rekomendasi Laba Rugi dipilih pada Analyst."),
        f"Seluruh Kartu KPI, tabel, grafik, serta Temuan & Rekomendasi Laba Rugi {period_id} terhubung 100% live ke Analyst melalui Data_5_FAT.",
        "Singkatan: EBIT = Laba Operasi; EBITDA = Laba Operasi + D&A; HPP = Harga Pokok Penjualan; OpEx = Beban Operasional; MTD = Bulan Berjalan; YTD = Tahun Berjalan; BvA = Realisasi vs Anggaran.",
        meta_footer,
        title_row=40, body_start=41, body_end=45, footer_start=46,
    ))

    # ================= TAB 2: ARUS KAS (100% Rumus Live, Fon 10 pt, Waterfall + COMBO + Rekonsiliasi Kiri Bawah) =================
    sid_ak = int(sheet_ids_by_tab["Arus Kas"])
    ak_heights = [
        (0, 1, 8), (1, 3, 18), (3, 4, 17), (4, 5, 7),
        (5, 7, 13), (7, 10, 14), (10, 11, 15), (11, 13, 18), (13, 14, 8),
        (14, 15, 19), (15, 16, 15),
        (16, 28, 23),  # 12 baris x 23 = 276 px Ringkasan Arus Kas (fon 10 pt)
        (28, 29, 10),
        (29, 34, 23),  # 5 baris x 23 = 115 px Rekonsiliasi Saldo Bank (fon 10 pt)
        (34, 35, 10),
        (35, 36, 19),  # Judul Temuan utama
        (36, 42, 17),  # Narasi 2 kolom 10 pt
        (42, 43, 6),
        (43, 46, 16),  # Footer + Legenda 9 pt
    ]
    reqs.extend(_setup_landscape_canvas(sid_ak, custom_row_heights=ak_heights))
    reqs.extend(_build_header_and_kpis(
        sid_ak,
        f"Arus Kas - {flow_tag}",
        brand_tag,
        f"Metode Langsung (PSAK 207) | Sumber Live: Analyst (IMPORTRANGE) | Mutasi antar-rekening dieliminasi | {entity_name}",
        [
            ("Saldo Kas dan Bank Akhir", _kpi_rp("'Data_5_FAT'!K28"), f"POSISI {stock_tag.upper()}", "Rekonsiliasi", '=IF(AND(ISNUMBER(M33),M33=0),"COCOK","CEK")', True, "Ketahanan Kas", _kpi_days("'Data_5_FAT'!K30"), True),
            ("Arus Kas Operasi (CFO)", _kpi_rp("'Data_5_FAT'!K22"), kpi_sub_flow, "Konversi Laba", _kpi_pct("'Data_5_FAT'!K29", signed=False), True, "Arus Kas Bersih", _kpi_rp("'Data_5_FAT'!K26"), True),
            ("Arus Kas Bebas (FCF)", _kpi_rp("'Data_5_FAT'!K25"), kpi_sub_flow, "Arus investasi (CFI)", _kpi_rp("'Data_5_FAT'!K23"), False, "Arus pendanaan (CFF)", _kpi_rp("'Data_5_FAT'!K24"), False),
        ],
    ))
    reqs.extend(_cell(sid_ak, 14, 15, 1, 21, "Ringkasan Arus Kas Metode Langsung & Rekonsiliasi", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_ak, 15, 16, 1, 21, "Dalam Rupiah penuh (100% rumus terhubung ke Analyst)", size=10, fg=M_MUTED, do_merge=True))
    reqs.extend(_cell(sid_ak, 14, 15, 22, 33, "Waterfall Arus Kas & Kualitas Laba vs Kas", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_ak, 15, 16, 22, 33, f"Jembatan kas & tren konversi ({pctx['trend_title']})", size=10, fg=M_MUTED, do_merge=True))

    # Tabel Kiri Atas: Ringkasan Arus Kas (c=1..21 -> label c=1..12, nominal c=12..17 col M, ket c=17..21)
    reqs.extend(_cell(sid_ak, 16, 17, 1, 12, "POS ARUS KAS (PSAK 207)", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, do_merge=True))
    reqs.extend(_cell(sid_ak, 16, 17, 12, 17, "PERIODE INI (RP)", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))
    reqs.extend(_cell(sid_ak, 16, 17, 17, 21, "KETERANGAN", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))

    # Data rows r=17..27 -> 1-based Rows 18..28, values in col M (0-based 12)
    first_month = 1 if is_annual_cycle else int(pctx["cutoff_m"]) - 2 if is_multi_month_cycle else int(pctx["cutoff_m"])
    opening_ref = f"'Data_5_FAT'!{_col_letter(22 + first_month)}27"
    cf_tbl = [
        ("Penerimaan dari Pelanggan", "='Data_5_FAT'!K18", "Kas masuk usaha", False),
        ("Pembayaran Bahan Baku & HPP", _amount("'Data_5_FAT'!K19", subtract=True), "Pemasok & IC", False),
        ("Pembayaran Gaji & Operasional", _amount("'Data_5_FAT'!K20", subtract=True), "Beban tetap", False),
        ("Pembayaran Pajak & Modal Kerja", _amount("'Data_5_FAT'!K21", subtract=True), "Modal kerja bersih", False),
        ("Arus Kas Bersih Operasi (CFO)", "='Data_5_FAT'!K22", "CFO menurut buku", True),
        ("Aktivitas Investasi (CapEx)", "='Data_5_FAT'!K23", "Peralatan dapur" if entity_id == "bu_01_fnb" else "Aset & peralatan", False),
        ("Aktivitas Pendanaan (CFF)", "='Data_5_FAT'!K24", "Arus pendanaan", False),
        ("Arus Kas Bebas (FCF = CFO + CFI)", "=M22+M23", "Arus kas bebas", True),
        ("Kenaikan / (Penurunan) Bersih Kas", "=M22+M23+M24", "Perubahan bersih", True),
        ("Saldo Kas dan Bank Awal Periode", _amount(opening_ref), "Saldo awal siklus", False),
        ("Saldo Kas dan Bank Akhir Periode", "='Data_5_FAT'!K28", "Saldo penutupan", True),
    ]
    for i, (lbl, val, ket, is_sub) in enumerate(cf_tbl, start=17):
        bg = M_SUBTOTAL_BG if is_sub else (M_ZEBRA if i % 2 == 1 else M_WHITE)
        bdr = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if is_sub else {"bottom": _bdr(M_BORDER)}
        reqs.extend(_cell(sid_ak, i, i + 1, 1, 12, lbl, bg=bg, fg=M_INK, size=10, bold=is_sub, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_ak, i, i + 1, 12, 17, val, bg=bg, fg=M_INK, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_ak, i, i + 1, 17, 21, ket, bg=bg, fg=M_MUTED, size=9, bold=is_sub, align="RIGHT", borders=bdr, do_merge=True))

    # Tabel Kiri Bawah: REKONSILIASI SALDO BANK (r=29..34, 1-based Rows 30..34, values in col M)
    reqs.extend(_cell(sid_ak, 29, 30, 1, 12, "REKONSILIASI SALDO BANK & NERACA", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, do_merge=True))
    reqs.extend(_cell(sid_ak, 29, 30, 12, 17, "NOMINAL (RP)", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))
    reqs.extend(_cell(sid_ak, 29, 30, 17, 21, "STATUS", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))
    rec_rows = [
        ("Kas & Bank Operasional", "='Data_5_FAT'!K28", "Saldo bank aktual", False),
        ("Selisih perubahan kas dan saldo buku", "=M26+M27-M28", "Target Rp 0", False),
        ("Selisih vs Neraca (Tie-Out)", "=M28-'Neraca'!W18", '=IF(M33=0,"COCOK","CEK")', False),
        ("Total Kas Likuid Akhir Periode", "=M28", '=IF(AND(ISNUMBER(M33),M33=0),"COCOK","CEK")' , True),
    ]
    for idx_rec, (rlbl, rval, rstat, rbold) in enumerate(rec_rows, start=30):
        bg = M_TEAL_BADGE_BG if rbold else (M_ZEBRA if idx_rec % 2 == 1 else M_WHITE)
        bdr = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if rbold else {"bottom": _bdr(M_BORDER)}
        reqs.extend(_cell(sid_ak, idx_rec, idx_rec + 1, 1, 12, rlbl, bg=bg, fg=M_INK, size=10, bold=rbold, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_ak, idx_rec, idx_rec + 1, 12, 17, rval, bg=bg, fg=M_TEAL_TXT if rbold else M_SLATE, size=10, bold=rbold, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_ak, idx_rec, idx_rec + 1, 17, 21, rstat, bg=bg, fg=M_TEAL_TXT if rbold else M_MUTED, size=9, bold=rbold, align="RIGHT", borders=bdr, do_merge=True))

    # Grafik Kanan Atas: Waterfall Arus Kas
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "",
                    "fontName": "Arial",
                    "waterfallChart": {
                        "firstValueIsTotal": True,
                        "connectorLineStyle": {"type": "SOLID", "width": 1},
                        "domain": {"data": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 12, "endRowIndex": 17, "startColumnIndex": 0, "endColumnIndex": 1}]}}},
                        "series": [{
                            "data": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 12, "endRowIndex": 17, "startColumnIndex": 1, "endColumnIndex": 2}]}},
                            "hideTrailingSubtotal": True,
                            "customSubtotals": [{"subtotalIndex": 4, "dataIsSubtotal": True}],
                            "positiveColumnsStyle": {"colorStyle": {"rgbColor": M_TEAL_POS}, "label": "Kas masuk"},
                            "negativeColumnsStyle": {"colorStyle": {"rgbColor": M_CRIMSON_NEG}, "label": "Kas keluar"},
                            "subtotalColumnsStyle": {"colorStyle": {"rgbColor": M_HDR_TEAL}, "label": "Saldo kas"},
                            "dataLabel": {"type": "DATA"},
                        }],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_ak, "rowIndex": 16, "columnIndex": 22}, "widthPixels": 352, "heightPixels": 192}},
            }
        }
    })
    # Grafik Kanan Bawah: COMBO Kualitas Laba vs Kas 6B
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": f"Kualitas Laba vs Kas ({pctx['trend_title']}, Jt & %)",
                    "fontName": "Arial",
                    "basicChart": {
                        "chartType": "COMBO",
                        "headerCount": 1,
                        "legendPosition": "BOTTOM_LEGEND",
                        "axis": [
                            {"position": "LEFT_AXIS", "title": "Rp juta"},
                            {"position": "RIGHT_AXIS", "title": "Konversi %"},
                        ],
                        "domains": [{"domain": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 11, "endRowIndex": ak_trend_end_r, "startColumnIndex": 3, "endColumnIndex": 4}]}}}],
                        "series": [
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 11, "endRowIndex": ak_trend_end_r, "startColumnIndex": 4, "endColumnIndex": 5}]}}, "type": "COLUMN", "targetAxis": "LEFT_AXIS", "colorStyle": {"rgbColor": M_HDR_TEAL}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 11, "endRowIndex": ak_trend_end_r, "startColumnIndex": 5, "endColumnIndex": 6}]}}, "type": "COLUMN", "targetAxis": "LEFT_AXIS", "colorStyle": {"rgbColor": M_TEAL_POS}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 11, "endRowIndex": ak_trend_end_r, "startColumnIndex": 6, "endColumnIndex": 7}]}}, "type": "LINE", "targetAxis": "RIGHT_AXIS", "colorStyle": {"rgbColor": M_AMBER_LINE}, "lineStyle": {"width": 2}},
                        ],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_ak, "rowIndex": 25, "columnIndex": 22}, "offsetYPixels": 6, "widthPixels": 352, "heightPixels": 195}},
            }
        }
    })

    reqs.extend(_build_findings_and_footer(
        sid_ak,
        _live_curated_formula("Arus Kas", "Q", "Belum ada temuan Arus Kas dipilih pada Analyst."),
        _live_curated_formula("Arus Kas", "R", "Belum ada rekomendasi Arus Kas dipilih pada Analyst."),
        f"Seluruh angka, grafik, serta Temuan & Rekomendasi Arus Kas {period_id} terhubung 100% live ke Analyst dan direkonsiliasi terhadap Neraca.",
        "Singkatan: CFO = Arus Kas Operasi; CFI = Arus Kas Investasi; CFF = Arus Kas Pendanaan; FCF = Arus Kas Bebas; CapEx = Belanja Modal; IC = Antar-Unit; PSAK = Standar Akuntansi.",
        meta_footer,
        title_row=35, body_start=36, body_end=42, footer_start=43,
    ))

    # ================= TAB 3: PROYEKSI KAS (Ukuran Fon & Baris Dipertahankan 10 pt / 26 px, 100% Rumus Live) =================
    sid_pk = int(sheet_ids_by_tab["Proyeksi Kas"])
    pk_heights = [
        (0, 1, 10), (1, 3, 17), (3, 4, 17), (4, 5, 8),
        (5, 7, 12), (7, 10, 13), (10, 11, 15), (11, 13, 17), (13, 14, 10),
        (14, 15, 18), (15, 16, 15),
        (16, 26, 19),
        (26, 33, 26),  # Ukuran tabel Proyeksi Kas dipertahankan persis (10 pt / 26 px)
        (33, 34, 12),
        (34, 35, 18),
        (35, 42, 16),
        (42, 43, 8),
        (43, 46, 15),
    ]
    reqs.extend(_setup_landscape_canvas(sid_pk, custom_row_heights=pk_heights))
    reqs.extend(_build_header_and_kpis(
        sid_pk,
        f"Proyeksi Kas 6 Bulan - {stock_tag}",
        brand_tag,
        f"Model: {pk.get('model_used', 'n.a.')} | Sumber: Analyst | {entity_name}",
        [
            ("Saldo Awal Proyeksi", _kpi_rp("'Data_5_FAT'!X33"), f"AWAL {m0['period_id']}", "Batas Minimum 14H", _kpi_rp("'Data_5_FAT'!X41"), True, "Basis Dinamis", "14 Hari", True),
            ("Saldo Akhir Proyeksi", _kpi_rp("'Data_5_FAT'!AC37"), f"PROYEKSI {m_last['period_id']}", "Buffer di Atas Min", _kpi_rp("'Data_5_FAT'!AC38"), True, "Status Zona", '=IF(NOT(ISNUMBER(\'Data_5_FAT\'!AC38)),"n.a.",IF(\'Data_5_FAT\'!AC38>=0,"HIJAU (AMAN)","WASPADA"))', True),
            ("Arus Bersih Bulanan", _kpi_rp("'Data_5_FAT'!X36"), f"ESTIMASI {m0['period_id']}", "Kas Masuk", _kpi_rp("'Data_5_FAT'!X34"), True, "Kas Keluar", _kpi_rp("'Data_5_FAT'!X35"), False),
        ],
        compact_kpi=True,
    ))
    reqs.extend(_cell(sid_pk, 14, 15, 1, 33, "Lintasan Saldo Kas 6 Bulan & Jadwal Bulanan", size=11, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_pk, 15, 16, 1, 33, "Dalam Rp juta | 3 skenario (Dasar, Piutang Mundur, Tekanan Ganda) vs Batas Kas Minimum 14 Hari", size=9, fg=M_MUTED, do_merge=True))

    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "Lintasan Saldo Kas: Dasar, Piutang Mundur, Tekanan Ganda vs Batas Minimum (Rp Juta)",
                    "fontName": "Arial",
                    "basicChart": {
                        "chartType": "LINE",
                        "headerCount": 1,
                        "legendPosition": "TOP_LEGEND",
                        "domains": [{"domain": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 19, "endRowIndex": 26, "startColumnIndex": 0, "endColumnIndex": 1}]}}}],
                        "series": [
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 19, "endRowIndex": 26, "startColumnIndex": 1, "endColumnIndex": 2}]}}, "colorStyle": {"rgbColor": M_HDR_TEAL}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 19, "endRowIndex": 26, "startColumnIndex": 2, "endColumnIndex": 3}]}}, "colorStyle": {"rgbColor": M_AMBER_LINE}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 19, "endRowIndex": 26, "startColumnIndex": 3, "endColumnIndex": 4}]}}, "colorStyle": {"rgbColor": M_CRIMSON_NEG}},
                            {"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 19, "endRowIndex": 26, "startColumnIndex": 4, "endColumnIndex": 5}]}}, "colorStyle": {"rgbColor": M_SLATE_BAR}, "lineStyle": {"type": "MEDIUM_DASHED", "width": 2}},
                        ],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_pk, "rowIndex": 16, "columnIndex": 1}, "widthPixels": 1008, "heightPixels": 182}},
            }
        }
    })
    reqs.extend(_cell(sid_pk, 26, 27, 1, 9, "KOMPONEN ARUS KAS (RP JUTA)", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, do_merge=True))
    for idx, m in enumerate(pk_months):
        c0 = 9 + idx * 4
        reqs.extend(_cell(sid_pk, 26, 27, c0, c0 + 4, m["period_id"], bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))

    # 100% rumus merujuk ke mirror Data_5_FAT!AG33:AL38
    pk_rows_live = [
        ("Saldo Awal Kas", 33, False, False, False),
        ("(+) Penerimaan Usaha", 34, False, False, False),
        ("(-) Pengeluaran Operasional & Pajak", 35, True, False, False),
        ("Arus Kas Bersih Bulanan", 36, False, False, False),
        ("Saldo Akhir Kas (Skenario Dasar)", 37, False, True, False),
        ("Buffer di Atas Batas Minimum 14H", 38, False, True, True),
    ]
    for r_off, (plbl, m_row, neg, is_b, is_buf) in enumerate(pk_rows_live, start=27):
        bg = M_TEAL_BADGE_BG if is_buf else (M_SUBTOTAL_BG if is_b else (M_ZEBRA if r_off % 2 == 1 else M_WHITE))
        fg = M_TEAL_TXT if is_buf else M_INK
        bdr = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if is_b else {"bottom": _bdr(M_BORDER)}
        reqs.extend(_cell(sid_pk, r_off, r_off + 1, 1, 9, plbl, bg=bg, fg=fg, size=10, bold=is_b, borders=bdr, do_merge=True))
        for idx, c_let in enumerate(pk6_cols):
            c0 = 9 + idx * 4
            reqs.extend(_cell(sid_pk, r_off, r_off + 1, c0, c0 + 4, _amount(f"'Data_5_FAT'!{c_let}{m_row}", subtract=neg, millions=True), bg=bg, fg=fg, size=10, bold=is_b, align="RIGHT", num_fmt=FMT_JT, borders=bdr, do_merge=True))

    reqs.extend(_build_findings_and_footer(
        sid_pk,
        _live_curated_formula("Proyeksi Kas", "Q", "Belum ada temuan Proyeksi Kas dipilih pada Analyst."),
        _live_curated_formula("Proyeksi Kas", "R", "Belum ada rekomendasi Proyeksi Kas dipilih pada Analyst."),
        "Batas kas minimum 14 hari dihitung dari 14 x peak_daily_burn dan seluruh Temuan & Rekomendasi terhubung 100% live ke Analyst.",
        "Singkatan: 14H = Batas Kas Minimum 14 Hari; PIC = Penanggung Jawab; Buffer = Penyangga Kas di Atas Batas Minimum.",
        meta_footer,
        title_row=34, body_start=35, body_end=42, footer_start=43, body_font=9, footer_font=8,
    ))

    # ================= TAB 4: NERACA (Tata Letak Baru Opsi A: 3 Periode Lebar Penuh + Rasio 4 Kolom di Bawah, Fon 10 pt) =================
    sid_nr = int(sheet_ids_by_tab["Neraca"])
    nr_heights = [
        (0, 1, 8), (1, 3, 18), (3, 4, 17), (4, 5, 7),
        (5, 7, 13), (7, 10, 14), (10, 11, 15), (11, 13, 18), (13, 14, 8),
        (14, 15, 19), (15, 16, 15),
        (16, 17, 25),  # Header 7 kolom Neraca 3 periode
        (17, 30, 22),  # 13 baris Neraca 10 pt (286 px)
        (30, 31, 10),  # Celah
        (31, 32, 19),  # Judul Rasio Kesehatan Keuangan
        (32, 33, 24),  # Header 4 kolom horizontal Rasio Kesehatan
        (33, 34, 28),  # Nilai Rasio Kesehatan (fon 11 pt bold)
        (34, 35, 10),
        (35, 36, 19),  # Judul Temuan utama
        (36, 41, 17),  # Narasi 2 kolom 10 pt
        (41, 42, 6),
        (42, 45, 16),  # Footer + Legenda 9 pt
    ]
    reqs.extend(_setup_landscape_canvas(sid_nr, custom_row_heights=nr_heights))
    reqs.extend(_build_header_and_kpis(
        sid_nr,
        f"Laporan Posisi Keuangan (Neraca) - {stock_tag}",
        brand_tag,
        f"Standar PSAK 201 | Komparatif 3 Periode ({pctx['prev2_period']} s.d. {pctx['cur_period']}) | Sumber Live: Analyst (IMPORTRANGE) | {entity_name}",
        [
            ("Total Aset", _kpi_rp(f"'Data_5_FAT'!{cur_c}49"), f"POSISI PER {period_id}", f"vs {pctx['prev_label']}", _kpi_pct("AA23", signed=True), True, "Aset Lancar", _kpi_rp(f"'Data_5_FAT'!{cur_c}47"), True),
            ("Total Liabilitas", _kpi_rp(f"'Data_5_FAT'!{cur_c}54"), f"POSISI PER {period_id}", f"vs {pctx['prev_label']}", _kpi_pct("AA28", signed=True), True, "Jangka Pendek", _kpi_rp(f"'Data_5_FAT'!{cur_c}52"), False),
            ("Total Ekuitas", _kpi_rp(f"'Data_5_FAT'!{cur_c}55"), f"POSISI PER {period_id}", f"vs {pctx['prev_label']}", _kpi_pct("AA29", signed=True), True, "DER (Batas 4x)", "=Z34", True),
        ],
    ))
    reqs.extend(_cell(sid_nr, 14, 15, 1, 33, "Neraca Komparatif 3 Periode Standar PSAK 201", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_nr, 15, 16, 1, 33, "Dalam Rupiah penuh | Perubahan persen per periode dihitung otomatis dari Analyst (rincian utang pajak pada tab Pajak)", size=10, fg=M_MUTED, do_merge=True))

    # Header 7 Kolom Lebar Penuh (B:AG) dinamis mengikuti siklus (Bulanan/Triwulanan/Tahunan)
    nr_headers = [
        (1, 11, "POS AKUN NERACA", "LEFT"),
        (11, 15, pctx["nr_prev2_hdr"], "RIGHT"),
        (15, 19, pctx["nr_prev_hdr"], "RIGHT"),
        (19, 22, f"Δ {pctx['prev_short']}/{pctx['prev2_short']}", "RIGHT"),
        (22, 26, pctx["nr_cur_hdr"], "RIGHT"),
        (26, 29, f"Δ {pctx['cur_short']}/{pctx['prev_short']}", "RIGHT"),
        (29, 33, f"% ASET ({pctx['cur_short']})", "RIGHT"),
    ]
    for c0, c1, htxt, hal in nr_headers:
        reqs.extend(_cell(sid_nr, 16, 17, c0, c1, htxt, bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align=hal, do_merge=True))

    bs_3p_rows = [
        ("Kas dan Setara Kas", 44, False, False),
        ("Piutang Usaha (Neto)", 45, False, False),
        ("Persediaan & Aset Lancar Lainnya", 46, False, False),
        ("Total Aset Lancar", 47, True, False),
        ("Aset Tetap dan Tidak Lancar (Neto)", 48, False, False),
        ("TOTAL ASET", 49, True, True),
        ("Utang Usaha (Eksternal & Antar-Unit)", 50, False, False),
        ("Utang Pajak Kini", 51, False, False),
        ("Total Liabilitas Jangka Pendek", 52, True, False),
        ("Liabilitas Jangka Panjang", 53, False, False),
        ("TOTAL LIABILITAS", 54, True, False),
        ("Modal Disetor, Saldo Laba & Laba Berjalan", 55, False, False),
        ("TOTAL LIABILITAS & EKUITAS", 56, True, True),
    ]
    for r_i, (blbl, m_row, is_sub, is_tot) in enumerate(bs_3p_rows, start=17):
        rr = r_i + 1  # 1-based sheet row (18..30)
        comp_nr_r = 68 + m_row  # 112..124 pada Data_5_FAT (blok ke-7 komparasi siklus)
        bg = M_MAHKOTA_SUB if is_tot else (M_SUBTOTAL_BG if is_sub else (M_ZEBRA if r_i % 2 == 1 else M_WHITE))
        bdr = {"top": _bdr(M_HDR_TEAL, "SOLID_MEDIUM"), "bottom": _bdr(M_HDR_TEAL, "SOLID_MEDIUM")} if is_tot else ({"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if is_sub else {"bottom": _bdr(M_BORDER)})
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 1, 11, blbl, bg=bg, fg=M_INK, size=10, bold=is_sub, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 11, 15, f"='Data_5_FAT'!L{comp_nr_r}", bg=bg, fg=M_INK if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 15, 19, f"='Data_5_FAT'!M{comp_nr_r}", bg=bg, fg=M_INK if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 19, 22, f'=IF(NOT(ISNUMBER(L{rr})),"n.a.",IF(NOT(ISNUMBER(P{rr})),"n.a.",IF(ABS(L{rr})=0,"n.a.",(P{rr}-L{rr})/ABS(L{rr}))))', bg=bg, fg=M_TEAL_TXT if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_PCT_SIGNED, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 22, 26, f"='Data_5_FAT'!N{comp_nr_r}", bg=bg, fg=M_INK, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 26, 29, f'=IF(NOT(ISNUMBER(P{rr})),"n.a.",IF(NOT(ISNUMBER(W{rr})),"n.a.",IF(ABS(P{rr})=0,"n.a.",(W{rr}-P{rr})/ABS(P{rr}))))', bg=bg, fg=M_TEAL_TXT if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_PCT_SIGNED, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_nr, r_i, r_i + 1, 29, 33, f'=IF(NOT(ISNUMBER($W$23)),"n.a.",IF($W$23=0,"n.a.",IF(NOT(ISNUMBER(W{rr})),"n.a.",W{rr}/$W$23)))', bg=bg, fg=M_INK if is_sub else M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_PCT, borders=bdr, do_merge=True))

    # Tabel Rasio Kesehatan Keuangan Opsi A (Horizontal 4 Kolom Sejajar di bawah Neraca, r=31..34 -> 1-based Rows 32..34)
    reqs.extend(_cell(sid_nr, 31, 32, 1, 33, f"Rasio Kesehatan Keuangan (Otomatis dari Neraca {period_id})", size=11, bold=True, fg=M_INK, do_merge=True))
    ratio_cols = [
        (1, 9, "CURRENT RATIO (>= 1,5x)", '=IF(W26>0,SUBSTITUTE(TEXT(W21/W26,"0.00"),".",",")&"x","n.a.")', None),
        (9, 17, "QUICK RATIO (>= 1,0x)", '=IF(W26>0,SUBSTITUTE(TEXT((W21-W20)/W26,"0.00"),".",",")&"x","n.a.")', None),
        (17, 25, "MODAL KERJA BERSIH (NWC)", "=W21-W26", FMT_RP),
        (25, 33, "DEBT-TO-EQUITY RATIO (DER <= 4x)", '=IF(W29>0,SUBSTITUTE(TEXT(W28/W29,"0.00"),".",",")&"x","n.a.")', None),
    ]
    for c0, c1, rhdr, rform, rfmt in ratio_cols:
        reqs.extend(_cell(sid_nr, 32, 33, c0, c1, rhdr, bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="CENTER", do_merge=True))
        reqs.extend(_cell(sid_nr, 33, 34, c0, c1, rform, bg=M_TEAL_BADGE_BG, fg=M_TEAL_TXT, size=11, bold=True, align="CENTER", num_fmt=rfmt, borders={"bottom": _bdr(M_HDR_TEAL, "SOLID_MEDIUM")}, do_merge=True))

    reqs.extend(_build_findings_and_footer(
        sid_nr,
        _live_curated_formula("Neraca", "Q", "Belum ada temuan Neraca dipilih pada Analyst."),
        _live_curated_formula("Neraca", "R", "Belum ada rekomendasi Neraca dipilih pada Analyst."),
        "Seluruh angka Neraca 3 periode, Rasio Kesehatan, serta Temuan & Rekomendasi terhubung 100% live ke Analyst melalui Data_5_FAT.",
        "Singkatan: NWC = Modal Kerja Bersih; DER = Rasio Utang terhadap Ekuitas; CR = Rasio Lancar; QR = Rasio Cepat; PSAK = Pernyataan Standar Akuntansi Keuangan.",
        meta_footer,
        title_row=35, body_start=36, body_end=41, footer_start=42,
    ))

    # ================= TAB 5: PAJAK (Persis Mahkota + Rincian Utang Pajak dari Neraca, 100% Rumus Live, Fon 10 pt) =================
    sid_pj = int(sheet_ids_by_tab["Pajak"])
    pj_heights = [
        (0, 1, 8), (1, 3, 18), (3, 4, 17), (4, 5, 7),
        (5, 7, 13), (7, 10, 14), (10, 11, 15), (11, 13, 18), (13, 14, 8),
        (14, 15, 19), (15, 16, 15),
        (16, 17, 26),  # Header 6 kolom Mahkota wrap
        (17, 27, 22),  # 10 baris matriks TTC 10 pt
        (27, 28, 10),  # Celah
        (28, 29, 24),  # Header Kontrol Rekonsiliasi & Rincian Utang Pajak (kiri) + Kalender SPT (kanan)
        (29, 33, 22),  # 4 baris rincian Utang Pajak (kiri) + 4 baris Kalender SPT (kanan) sejajar!
        (33, 34, 10),
        (34, 35, 19),  # Judul Temuan utama
        (35, 41, 17),  # Narasi 2 kolom 10 pt
        (41, 42, 6),
        (42, 45, 16),  # Footer + Legenda 9 pt
    ]
    reqs.extend(_setup_landscape_canvas(sid_pj, custom_row_heights=pj_heights))
    is_prov = bool(statements.get("is_provisional", False))
    st_tot_bg = M_AMBER_BG if is_prov else M_TEAL_BADGE_BG
    st_tot_fg = M_INK

    reqs.extend(_build_header_and_kpis(
        sid_pj,
        f"Laporan Pajak (TTC) - {flow_tag}",
        brand_tag,
        f"Opsi TX-2: Total Tax Contribution (GRI 207 & PwC TTC) | Sumber Live: Analyst (IMPORTRANGE) | {entity_name}",
        [
            ("Total Kontribusi Pajak (TTC)", _kpi_rp("O27"), kpi_sub_flow, "Porsi Borne", _kpi_pct("O21/O27", signed=False, suffix="% TTC"), True, "Porsi Collected", _kpi_pct("O26/O27", signed=False, suffix="% TTC"), True),
            ("Pajak Ditanggung (Taxes Borne)", _kpi_rp("'Data_5_FAT'!K60"), f"BEBAN USAHA {flow_tag}", "ETR Efektif", _kpi_pct("'Data_5_FAT'!K65", signed=False), False, "Status SPT PPh Badan", "=T19", True),
            ("Pajak Dipungut (Collected)", _kpi_rp("'Data_5_FAT'!K64"), f"TITIPAN / PPN {flow_tag}", "PPN Keluaran", _kpi_rp("'Data_5_FAT'!K62"), True, "PPN Masukan", _kpi_rp("'Data_5_FAT'!K63"), True),
        ],
    ))
    reqs.extend(_cell(sid_pj, 14, 15, 1, 22, "Matriks Total Tax Contribution & Status Kepatuhan SPT", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_pj, 15, 16, 1, 22, "Dalam Rupiah penuh (100% rumus terhubung ke Analyst)", size=10, fg=M_MUTED, do_merge=True))
    reqs.extend(_cell(sid_pj, 14, 15, 23, 33, "Komposisi Pajak & Kalender SPT", size=12, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_pj, 15, 16, 23, 33, "Rp juta & jadwal setor/lapor", size=10, fg=M_MUTED, do_merge=True))

    # Matriks 6 Kolom Persis Mahkota (c=1..22 -> Jenis c=1..8, Kat c=8..10, DPP c=10..14 K, Terutang c=14..17 O, Disetor c=17..19 R, Status c=19..22 T)
    tx_headers = [
        (1, 8, "JENIS PAJAK (MATRIKS TTC)", "LEFT"),
        (8, 10, "KATEGORI", "CENTER"),
        (10, 14, "DPP / BASIS", "RIGHT"),
        (14, 17, "TERUTANG", "RIGHT"),
        (17, 19, "DISETOR", "RIGHT"),
        (19, 22, "STATUS SPT", "CENTER"),
    ]
    for c0, c1, htxt, hal in tx_headers:
        reqs.extend(_cell(sid_pj, 16, 17, c0, c1, htxt, bg=M_HDR_TEAL, fg=M_WHITE, size=8 if htxt == "KATEGORI" else 9, bold=True, align=hal, wrap="WRAP", do_merge=True))

    # 10 baris TTC (r_i=17..26 -> 1-based Rows 18..27; TERUTANG pada col O = 0-based 14)
    def evidence(column, row):
        ref = f"'Data_5_FAT'!{column}{row}"
        if row == 66:
            return f'=IF(ISNUMBER({ref}),{ref},"n.a.")'
        return f'=IF(AND(ISTEXT({ref}),LEN({ref})>0),{ref},"n.a.")'

    tx_rows = [
        ("A. PAJAK DITANGGUNG PERUSAHAAN (TAXES BORNE)", "", "", "", "", "", "group"),
        ("PPh Badan Kini", "Borne", "='Data_5_FAT'!K59", "='Data_5_FAT'!K60", evidence("K", 66), evidence("K", 67), "item"),
        ("PPh Pasal 25 (Angsuran / Kredit)", "Borne", "n.a.", "n.a.", evidence("L", 66), evidence("L", 67), "item"),
        ("Subtotal Pajak Ditanggung (Borne)", "Borne", "", "=O19", '=IF(COUNT(R19:R20)=2,SUM(R19:R20),"n.a.")', "", "subtotal"),
        ("B. PAJAK DIPOTONG & DIPUNGUT (TAXES COLLECTED)", "", "", "", "", "", "group"),
        ("PPN Keluaran", "Collected", "='Data_5_FAT'!K61", "='Data_5_FAT'!K62", evidence("M", 66), evidence("M", 67), "item"),
        ("Kredit PPN Masukan (Faktur Pajak)", "Collected", "", _amount("'Data_5_FAT'!K63", subtract=True), evidence("N", 66), evidence("N", 67), "item"),
        ("PPh Pasal 21, 23 & 4(2) (Withholding)", "Collected", "n.a.", "n.a.", evidence("O", 66), evidence("O", 67), "item"),
        ("Subtotal Pajak Dipungut (Collected)", "Collected", "", '=IF(COUNT(O23:O24)=2,O23+O24,"n.a.")' , '=IF(COUNT(R23:R25)=3,SUM(R23:R25),"n.a.")', "", "subtotal"),
        ("TOTAL KONTRIBUSI PAJAK (TTC)", "TTC", "", '=IF(COUNT(O21,O26)=2,O21+O26,"n.a.")' , '=IF(COUNT(R21,R26)=2,R21+R26,"n.a.")', "", "total"),
    ]
    for r_i, (tlbl, kat, dpp, ter, dis, st, rtype) in enumerate(tx_rows, start=17):
        if rtype == "group":
            reqs.extend(_cell(sid_pj, r_i, r_i + 1, 1, 22, tlbl, bg=M_SUBTOTAL_BG, fg=M_HDR_TEAL, size=9, bold=True, borders={"bottom": _bdr(M_BORDER)}, do_merge=True))
            continue
        is_sub = rtype in ("subtotal", "total")
        is_tot = rtype == "total"
        bg = M_MAHKOTA_SUB if is_sub else M_WHITE
        bdr = {"top": _bdr(M_HDR_TEAL, "SOLID_MEDIUM"), "bottom": _bdr(M_HDR_TEAL, "DOUBLE")} if is_tot else ({"top": _bdr(M_BORDER), "bottom": _bdr(M_HDR_TEAL)} if is_sub else {"bottom": _bdr(M_BORDER)})
        st_bg = st_tot_bg if is_tot else bg
        st_fg = st_tot_fg if is_tot else (M_TEAL_TXT if st in ("TERCATAT", "DIKREDIT") else M_SLATE)
        is_dpp_f = isinstance(dpp, str) and dpp.startswith("=")
        is_ter_f = isinstance(ter, str) and ter.startswith("=")

        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 1, 8, tlbl, bg=bg, fg=M_INK, size=10, bold=is_sub, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 8, 10, kat, bg=bg, fg=M_SLATE, size=9, bold=is_sub, align="CENTER", borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 10, 14, dpp, bg=bg, fg=M_SLATE if is_dpp_f else M_MUTED, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP if is_dpp_f else None, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 14, 17, ter, bg=bg, fg=M_INK if is_sub else (M_SLATE if is_ter_f else M_MUTED), size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP if is_ter_f else None, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 17, 19, dis, bg=bg, fg=M_SLATE, size=10, bold=is_sub, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 19, 22, st, bg=st_bg, fg=st_fg, size=9, bold=is_sub or st in ("TERCATAT", "DIKREDIT"), align="CENTER", borders=bdr, do_merge=True))

    # Blok Kiri Bawah: KONTROL REKONSILIASI & RINCIAN UTANG PAJAK BUKU (dipindah dari Neraca, r=28..33 -> 1-based Rows 29..33)
    reqs.extend(_cell(sid_pj, 28, 29, 1, 14, "KONTROL REKONSILIASI & RINCIAN UTANG PAJAK BUKU", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, do_merge=True))
    reqs.extend(_cell(sid_pj, 28, 29, 14, 19, "NOMINAL (RP)", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="RIGHT", do_merge=True))
    reqs.extend(_cell(sid_pj, 28, 29, 19, 22, "STATUS", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="CENTER", do_merge=True))
    tax_ctrl_rows = [
        (f"Beban PPh menurut laba rugi {flow_tag}", "='Laba Rugi'!J37", "Buku periode ini", False),
        (f"PPN Neto Terutang {flow_tag} (Taxes Collected)" if is_multi_month_cycle else "PPN Neto Terutang T+1 (Buku Pajak)", "='Data_5_FAT'!K64", "TERCATAT", False),
        (f"Total Kontribusi Pajak Buku {flow_tag}" if is_multi_month_cycle else "Total Utang Pajak Buku (PPh + PPN)", '=IF(COUNT(O30:O31)=2,SUM(O30:O31),"n.a.")', "Buku periode ini", True),
        ("Selisih TTC vs Utang Pajak Buku", '=IF(COUNT(O27,O32)=2,O27-O32,"n.a.")' , '=IF(O33=0,"COCOK","PROVISIONAL")', True),
    ]
    for r_i, (clbl, cval, cst, cbold) in enumerate(tax_ctrl_rows, start=29):
        is_last = r_i == 32
        bg = st_tot_bg if is_last else (M_SUBTOTAL_BG if cbold else (M_ZEBRA if r_i % 2 == 1 else M_WHITE))
        fg = st_tot_fg if is_last else M_INK
        bdr = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)} if cbold else {"bottom": _bdr(M_BORDER)}
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 1, 14, clbl, bg=bg, fg=M_INK, size=10, bold=cbold, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 14, 19, cval, bg=bg, fg=fg, size=10, bold=cbold, align="RIGHT", num_fmt=FMT_RP, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 19, 22, cst, bg=bg, fg=M_TEAL_TXT if is_last else M_SLATE, size=9, bold=cbold, align="CENTER", borders=bdr, do_merge=True))

    # Grafik Horizontal BAR Kanan Atas (c=23..33 -> anchor c=22 + offsetX 12, width 338 px, height 180 px)
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "Komposisi Pajak (Rp Juta)",
                    "fontName": "Arial",
                    "basicChart": {
                        "chartType": "BAR",
                        "headerCount": 1,
                        "legendPosition": "NO_LEGEND",
                        "domains": [{"domain": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 27, "endRowIndex": 31, "startColumnIndex": 0, "endColumnIndex": 1}]}}}],
                        "series": [{"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 27, "endRowIndex": 31, "startColumnIndex": 1, "endColumnIndex": 2}]}}, "colorStyle": {"rgbColor": M_TEAL_POS}, "dataLabel": {"type": "DATA"}}],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_pj, "rowIndex": 16, "columnIndex": 22}, "offsetXPixels": 12, "widthPixels": 338, "heightPixels": 180}},
            }
        }
    })
    # Kalender SPT Masa Kanan Bawah sejajar Blok Kontrol Kiri (r=28..33, c=23..33)
    reqs.extend(_cell(sid_pj, 28, 29, 23, 27, "KALENDER SPT", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, do_merge=True))
    reqs.extend(_cell(sid_pj, 28, 29, 27, 30, "SETOR", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="CENTER", do_merge=True))
    reqs.extend(_cell(sid_pj, 28, 29, 30, 33, "LAPOR", bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True, align="CENTER", do_merge=True))
    cal_rows = [
        ("PPh 21/23/4(2)", "Tgl 15", "Tgl 20"),
        ("PPh Pasal 25", "Tgl 15", "Tgl 20"),
        ("PPN Masa", "Akhir Bln", "Akhir Bln"),
        ("SPT Tahunan", "30 Apr", "30 Apr"),
    ]
    for r_i, (cl, cs, clp) in enumerate(cal_rows, start=29):
        bg = M_ZEBRA if r_i % 2 == 1 else M_WHITE
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 23, 27, cl, bg=bg, fg=M_SLATE, size=10, borders={"bottom": _bdr(M_BORDER)}, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 27, 30, cs, bg=bg, fg=M_INK, size=10, bold=True, align="CENTER", borders={"bottom": _bdr(M_BORDER)}, do_merge=True))
        reqs.extend(_cell(sid_pj, r_i, r_i + 1, 30, 33, clp, bg=bg, fg=M_SLATE, size=10, align="CENTER", borders={"bottom": _bdr(M_BORDER)}, do_merge=True))

    reqs.extend(_build_findings_and_footer(
        sid_pj,
        _live_curated_formula("Pajak", "Q", "Belum ada temuan Pajak dipilih pada Analyst."),
        _live_curated_formula("Pajak", "R", "Belum ada rekomendasi Pajak dipilih pada Analyst."),
        "Seluruh kewajiban pajak, rekonsiliasi buku, serta Temuan & Rekomendasi terhubung 100% live ke Analyst melalui Data_5_FAT.",
        "Singkatan: TTC = Total Tax Contribution; ETR = Tarif Pajak Efektif; DPP = Dasar Pengenaan Pajak; PPh = Pajak Penghasilan; PPN = Pajak Pertambahan Nilai; SPT = Surat Pemberitahuan; GRI = Global Reporting Initiative.",
        meta_footer,
        title_row=34, body_start=35, body_end=41, footer_start=42,
    ))

    # ================= TAB 7: JEJAK_AUDIT =================
    audit_rows = [
        ["Parameter Audit Opsi 1", "Nilai Terverifikasi"],
        ["Entity ID", statements["entity_id"]],
        ["Nama Bisnis", entity_name],
        ["Periode Tutup Buku", period_id],
        ["Siklus Periode", period_cycle_label],
        ["Standar Visual", "Opsi 1 - IBCS-Lite Landscape (100% Rumus Live Murni IMPORTRANGE)"],
        ["Koneksi Live Analyst", aid],
        ["Margin Cetak A4 (cm)", "Kiri 1,0 | Kanan 1,0 | Atas 0,2 | Bawah 0,0"],
        ["Strategi Grafik", str(strategies)],
        ["Status Tie-Out Neraca (Target 0)", "='Neraca'!W23-'Neraca'!W30"],
        ["Status Tie-Out Kas (Target 0)", "='Neraca'!W18-'Arus Kas'!M28"],
        ["Status Tie-Out Pajak (Target 0)", "='Pajak'!O33"],
        ["Status Readback", "PENDING"],
    ]
    for number, column in enumerate("KLMNOP", 1):
        row = 13 + number
        ref = f"'Data_5_FAT'!{column}147"
        audit_rows.append([f"TO-{number}", f'=IF(ISNUMBER({ref}),{ref},"n.a.")',
                           f'=IF(ISNUMBER(B{row}),IF(B{row}=0,"COCOK","SELISIH"),"BELUM DIPERIKSA")'])
    reqs.append({
        "updateCells": {
            "start": {"sheetId": audit_sheet_id, "rowIndex": 0, "columnIndex": 0},
            "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in audit_rows],
            "fields": "userEnteredValue",
        }
    })
    reqs.extend(_cell(audit_sheet_id, 0, 1, 0, 1, "Parameter Audit Opsi 1", bg=M_HDR_TEAL, fg=M_WHITE, size=10, bold=True))
    reqs.extend(_cell(audit_sheet_id, 0, 1, 1, 2, "Nilai Terverifikasi", bg=M_HDR_TEAL, fg=M_WHITE, size=10, bold=True))
    reqs.extend([
        {"updateDimensionProperties": {"range": {"sheetId": audit_sheet_id, "dimension": "COLUMNS", "startIndex": 0, "endIndex": 1}, "properties": {"pixelSize": 260}, "fields": "pixelSize"}},
        {"updateDimensionProperties": {"range": {"sheetId": audit_sheet_id, "dimension": "COLUMNS", "startIndex": 1, "endIndex": 2}, "properties": {"pixelSize": 560}, "fields": "pixelSize"}},
    ])

    cells = [request for request in reqs if "addChart" not in request]
    charts = [request for request in reqs if "addChart" in request]
    return {
        "requests": cells,
        "stage_a_requests": cells,
        "stage_b_chart_requests": charts,
        "publication": build_release_contract(statements, aid, sheet_ids_by_tab, staging_sheet_id, audit_sheet_id, period_cycle_label),
        "chart_strategies": strategies,
        "layout_spec": REPORTING_LAYOUT_SPEC,
    }
