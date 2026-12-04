"""Workbook Reporting grup dengan delapan tab dan dua tahap penerbitan."""

from __future__ import annotations

import copy
import re
import sys
from pathlib import Path
from typing import Any, Mapping

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from engine.group_sheet_layout import GroupLayout
from engine.period_comparison import MONTHS_SHORT_ID
from decimal import Decimal
from engine.opsi1_reporting_builder import (  # noqa: E402
    FMT_JT,
    FMT_PCT,
    FMT_RP,
    M_AMBER_BG,
    M_AMBER_TXT,
    M_BORDER,
    M_CARD_BG,
    M_CRIMSON_BG,
    M_CRIMSON_TXT,
    M_HDR_TEAL,
    M_INK,
    M_MAHKOTA_SUB,
    M_MUTED,
    M_SLATE,
    M_SUBTOTAL_BG,
    M_TEAL_BADGE_BG,
    M_TEAL_POS,
    M_TEAL_TXT,
    M_WHITE,
    M_ZEBRA,
    _bdr,
    _build_findings_and_footer,
    _build_header_and_kpis,
    _cell,
    _col_letter,
    _kpi_pct,
    _kpi_rp,
    _kpi_days,
    _period_col_context,
    _setup_landscape_canvas,
    _uev,
    build_opsi1_reporting_batch_requests,
)

GROUP_REPORTING_8_TABS: tuple[str, ...] = (
    "Ringkasan Grup",
    "Laba Rugi",
    "Arus Kas",
    "Proyeksi Kas",
    "Neraca",
    "Pajak",
    "Data_5_FAT",
    "Jejak_Audit",
)


def _group_live_curated_formula(tab_label: str, col_letter: str, empty_msg: str) -> str:
    """Rumus live non-IFERROR untuk 24 baris Temuan & Rekomendasi Grup di Data_5_FAT!K69:R92."""
    return (
        f'=IF(COUNTIFS(\'Data_5_FAT\'!$K$69:$K$92,"{tab_label}",\'Data_5_FAT\'!$O$69:$O$92,TRUE)=0,'
        f'"{empty_msg}",'
        f'TEXTJOIN(CHAR(10),TRUE,FILTER(\'Data_5_FAT\'!${col_letter}$69:${col_letter}$92,'
        f'\'Data_5_FAT\'!$K$69:$K$92="{tab_label}",\'Data_5_FAT\'!$O$69:$O$92=TRUE)))'
    )


def _patch_group_reporting_q3(obj: Any, period_id: str, q_lbl: str) -> Any:
    """Sesuaikan rujukan kurasi dan komparasi ke blok grup."""
    if isinstance(obj, str):
        updated = (
            obj.replace("$K$69:$K$88", "$K$69:$K$92")
            .replace("$O$69:$O$88", "$O$69:$O$92")
            .replace("$Q$69:$Q$88", "$Q$69:$Q$92")
            .replace("$R$69:$R$88", "$R$69:$R$92")
        )
        # Geser rujukan blok komparasi siklus Data_5_FAT (baris 97..132 single-unit -> 110..145 Grup, +13 baris)
        if "'Data_5_FAT'!" in updated:
            def _shift_comp_row(m: re.Match[str]) -> str:
                col_l = m.group(1)
                row_n = int(m.group(2))
                if 97 <= row_n <= 132:
                    return f"'Data_5_FAT'!{col_l}{row_n + 13}"
                return m.group(0)
            updated = re.sub(r"'Data_5_FAT'!([A-Z]+)(\d+)", _shift_comp_row, updated)
        q_noslash = q_lbl.replace("/", "")
        replacements = (
            (f"Laba Rugi - {period_id}", f"Laba Rugi Konsolidasi - {q_lbl}"),
            (f"Laba Rugi - {q_lbl}", f"Laba Rugi Konsolidasi - {q_lbl}"),
            (f"Laba Rugi - {q_noslash}", f"Laba Rugi Konsolidasi - {q_lbl}"),
            (f"Arus Kas - {period_id}", f"Arus Kas Konsolidasi - {q_lbl}"),
            (f"Arus Kas - {q_lbl}", f"Arus Kas Konsolidasi - {q_lbl}"),
            (f"Arus Kas - {q_noslash}", f"Arus Kas Konsolidasi - {q_lbl}"),
            (f"Proyeksi Kas 6 Bulan - {period_id}", f"Proyeksi Kas 6 Bulan - Per Akhir {q_lbl} ({period_id})"),
            (f"Proyeksi Kas 6 Bulan - Per Akhir {q_noslash} ({period_id})", f"Proyeksi Kas 6 Bulan - Per Akhir {q_lbl} ({period_id})"),
            (f"Laporan Posisi Keuangan (Neraca) - {period_id}", f"Laporan Posisi Keuangan (Neraca) - Per Akhir {q_lbl} ({period_id})"),
            (f"Laporan Posisi Keuangan (Neraca) - Per Akhir {q_noslash} ({period_id})", f"Laporan Posisi Keuangan (Neraca) - Per Akhir {q_lbl} ({period_id})"),
            (f"Laporan Pajak (TTC) - {period_id}", f"Laporan Pajak Agregat entitas grup (TTC) - {q_lbl}"),
            (f"Laporan Pajak (TTC) - {q_lbl}", f"Laporan Pajak Agregat entitas grup (TTC) - {q_lbl}"),
            (f"Laporan Pajak (TTC) - {q_noslash}", f"Laporan Pajak Agregat entitas grup (TTC) - {q_lbl}"),
            (f"ACTUAL {period_id}", f"AKUMULASI {q_lbl}"),
            (f"PERIODE {period_id}", f"AKUMULASI {q_lbl}"),
            (f"BEBAN USAHA {period_id}", f"BEBAN USAHA {q_lbl}"),
            (f"TITIPAN / PPN {period_id}", f"TITIPAN / PPN {q_lbl}"),
            (f"POSISI PER {period_id}", f"PER AKHIR {q_lbl} ({period_id})"),
            ("Opsi TX-2: Total Tax Contribution (GRI 207 & PwC TTC)", "Agregasi TTC entitas grup (non-konsolidasi fiskal SPT Badan RI)"),
            ("Utang PPh Badan Kini (Neraca)", f"PPh Badan Terutang {q_lbl} (Taxes Borne)"),
            ("PPN Neto Terutang T+1 (Buku Pajak)", f"PPN Neto Terutang {q_lbl} (Taxes Collected)"),
            ("Total Utang Pajak Buku (PPh + PPN)", f"Total Kontribusi Pajak Buku {q_lbl}"),
        )
        for old_s, new_s in replacements:
            if old_s in updated:
                updated = updated.replace(old_s, new_s)
        if "Seluruh kewajiban pajak, rekonsiliasi buku, serta Temuan & Rekomendasi" in updated:
            updated = (
                "Catatan fiskal: Angka merupakan agregasi Total Tax Contribution (TTC) entitas grup "
                "(non-konsolidasi fiskal SPT Badan RI; rugi tidak dikompensasikan antar-PT). Sumber live Analyst."
            )
        return updated
    if isinstance(obj, list):
        return [_patch_group_reporting_q3(x, period_id, q_lbl) for x in obj]
    if isinstance(obj, dict):
        return {k: _patch_group_reporting_q3(v, period_id, q_lbl) for k, v in obj.items()}
    return obj


def _build_group_data_5_fat_requests(
    staging_sheet_id: int,
    group_statements: Mapping[str, Any],
    analyst_spreadsheet_id: str,
    period_cycle_label: str = "Triwulanan",
) -> list[dict[str, Any]]:
    """Bangun Data_5_FAT Grup dengan tepat 8 blok =IMPORTRANGE($B$1, ...) murni (tanpa IFERROR cadangan)."""
    layout = GroupLayout(group_statements["member_count"])
    n = layout.members
    pk_months = group_statements["proyeksi_kas"]["months"][:6]
    pctx = _period_col_context(str(group_statements["period_id"]), period_cycle_label)
    pk6_cols = [_col_letter(23 + i) for i in range(6)]

    reqs: list[dict[str, Any]] = [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": staging_sheet_id,
                    "gridProperties": {"rowCount": max(160, layout.mirror_row + n + 2), "columnCount": 46, "hideGridlines": False},
                },
                "fields": "gridProperties.rowCount,gridProperties.columnCount,gridProperties.hideGridlines",
            }
        }
    ]

    # Area A1:H45 = Konfigurasi + pementasan 7 grafik (100% rumus internal dari 8 blok mirror di kolom K)
    left_rows: list[list[Any]] = [
        ["Analyst_Spreadsheet_ID", analyst_spreadsheet_id, "Mode_Koneksi", "8 Blok Murni IMPORTRANGE (1x Izinkan Akses pada K3)", "", "", "", ""],
        ["Catatan_Live", "Delapan blok di kolom K mengambil data dari Analyst Grup.", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        ["WF_PL_Komponen", "Nilai_Rp_Juta", "", "Periode", "Pendapatan (Jt)", "Laba Bersih (Jt)", "Margin EBITDA (%)", "Prior_Rev_Pct"],
    ]
    def millions(ref, sign=""):
        return f'=IF(ISNUMBER({ref}),{sign}{ref}/1000000,"n.a.")'

    wf_pl_refs = [
        ("Penjualan", millions("K3")),
        ("HPP Eksternal", millions("K4", "-")),
        ("HPP IC", millions("K5", "-")),
        ("OpEx", millions("K8", "-")),
        ("PPh Badan", millions("K11", "-")),
        ("Laba Bersih", millions("K12")),
    ]
    for i in range(6):
        tr_row = 140 + i
        kpi_prior_f = '=IF(NOT(ISNUMBER(K3)),"n.a.",IF(NOT(ISNUMBER(L110)),"n.a.",IF(ABS(L110)<1000000,"n.a.",(K3-L110)/ABS(L110))))' if i == 0 else ""
        left_rows.append([
            wf_pl_refs[i][0], wf_pl_refs[i][1], "",
            f"=K{tr_row}", f"=L{tr_row}", f"=M{tr_row}", f"=N{tr_row}", kpi_prior_f,
        ])

    left_rows.append([""] * 8)
    left_rows.append(["WF_CF_Komponen", "Nilai_Rp_Juta", "", "Periode", "Laba Bersih (Jt)", "CFO (Jt)", "Konversi Kas (%)", ""])
    wf_cf_refs = [
        ("Kas Awal", millions("K27")),
        ("CFO", millions("K22")),
        ("CFI", millions("K23")),
        ("CFF", millions("K24")),
        ("Kas Akhir", millions("K28")),
    ]
    for i in range(6):
        tr_row = 140 + i
        lbl_cf, f_cf = wf_cf_refs[i] if i < len(wf_cf_refs) else ("", "")
        left_rows.append([
            lbl_cf, f_cf, "",
            f"=K{tr_row}", f"=M{tr_row}", f"=O{tr_row}", f"=P{tr_row}", "",
        ])

    left_rows.append([""] * 8)
    left_rows.append(["Bulan", "Skenario Dasar (Jt)", "Tekanan Piutang (Jt)", "Tekanan Ganda (Jt)", "Lantai Minimum 14H (Jt)", "", "", ""])
    for i, m in enumerate(pk_months):
        c_p = pk6_cols[i]
        left_rows.append([
            m["period_id"], millions(f"{c_p}37"), millions(f"{c_p}39"), millions(f"{c_p}40"), millions(f"{c_p}41"), "", "", "",
        ])

    left_rows.append([""] * 8)
    left_rows.append(["Jenis_Pajak", "Kontribusi_Rp_Juta", "", "", "", "", "", ""])
    left_rows.append(["PPN Neto entitas grup", millions("K64"), "", "", "", "", "", ""])
    left_rows.append(["PPh Badan entitas grup", millions("K60"), "", "", "", "", "", ""])
    left_rows.append(["PPN Masukan entitas grup", millions("K63"), "", "", "", "", "", ""])

    # Baris 33 (r=32): spacer; Baris 34..44 (r=33..43): Staging Grafik BAR Kontribusi 10 Unit Q3/26 (A34:C44)
    left_rows.append([""] * 8)
    left_rows.append(["Unit_Bisnis", "Laba_Bersih_Siklus_Jt", "Omzet_Siklus_Jt", "", "", "", "", ""])
    for u_i in range(n):
        src_r = layout.mirror_row + u_i  # Mirror Blok 7 di K95:V104 (R=Q3_Rev, S=Q3_NI)
        left_rows.append([f"=M{src_r}", millions(f"S{src_r}"), millions(f"R{src_r}"), "", "", "", "", ""])

    reqs.append({
        "updateCells": {
            "start": {"sheetId": staging_sheet_id, "rowIndex": 0, "columnIndex": 0},
            "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in left_rows],
            "fields": "userEnteredValue",
        }
    })

    # Tepat 8 blok array =IMPORTRANGE($B$1, ...) murni pada kolom K (col index 10)
    mirror_blocks = [
        (1, "BLOK_1_LABA_RUGI (Data_Deret_12B!E3:AC15)", 2, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E3:AC15")'),
        (16, "BLOK_2_ARUS_KAS (Data_Deret_12B!E18:AC30)", 17, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E18:AC30")'),
        (31, "BLOK_3_PROYEKSI_KAS (Data_Deret_12B!E33:W41)", 32, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E33:W41")'),
        (42, "BLOK_4_NERACA (Data_Deret_12B!E44:AC56)", 43, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E44:AC56")'),
        (57, "BLOK_5_PAJAK (Data_Deret_12B!E59:AC67)", 58, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!E59:AC67")'),
        (67, "BLOK_6_CURATED_24_GRUP (Data_Deret_12B!A80:H103)", 68, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!A80:H103")'),
        (layout.mirror_row - 2, f"BLOK_7_RINGKASAN_{n}_UNIT", layout.mirror_row - 1,
         f'=IMPORTRANGE($B$1,"Data_Deret_12B!A{layout.source_row}:N{layout.source_row + n}")'),
        (106, "BLOK_8_KOMPARASI_SIKLUS_GRUP (Data_Deret_12B!A106:N151)", 107, '=IMPORTRANGE($B$1,"\'Data_Deret_12B\'!A106:N151")'),
    ]
    for hdr_r, lbl, formula_r, formula_str in mirror_blocks:
        reqs.extend(_cell(staging_sheet_id, hdr_r, hdr_r + 1, 10, 15, lbl, bg=M_HDR_TEAL, fg=M_WHITE, size=9, bold=True))
        reqs.append({
            "updateCells": {
                "start": {"sheetId": staging_sheet_id, "rowIndex": formula_r, "columnIndex": 10},
                "rows": [{"values": [{"userEnteredValue": {"formulaValue": formula_str}}]}],
                "fields": "userEnteredValue",
            }
        })

    for r0, r1, c0, c1 in [(4, 10, 6, 7), (12, 18, 6, 7)]:
        reqs.append({"repeatCell": {"range": {"sheetId": staging_sheet_id, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
    for r0, r1, c0, c1 in [(4, 10, 1, 2), (4, 10, 4, 6), (12, 17, 1, 2), (12, 18, 4, 6), (20, 26, 1, 5), (28, 31, 1, 2), (33, 33 + n, 1, 3)]:
        reqs.append({"repeatCell": {"range": {"sheetId": staging_sheet_id, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c1}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": FMT_JT}}}, "fields": "userEnteredFormat.numberFormat"}})
    return reqs


def _build_ringkasan_grup_tab_requests(
    sid_rg: int,
    staging_sheet_id: int,
    group_agg: Mapping[str, Any],
    period_cycle_label: str,
) -> list[dict[str, Any]]:
    """Tampilkan peringkat seluruh unit, omzet siklus dan omzet bulan tutup buku."""
    period_id = str(group_agg["period_id"])
    q_lbl = str(group_agg["quarter_label"])
    is_annual = period_cycle_label.lower() in ("tahunan", "annual", "yearly", "fy")
    n = len(group_agg["unit_rows_10"])
    layout = GroupLayout(n)
    subtotal = 18 + n
    total = subtotal + 1
    mirror_total = layout.mirror_row + n
    month = int(period_id[-2:])
    first = 1 if is_annual else month - 2
    span_lbl = f"{MONTHS_SHORT_ID[first - 1]}-{MONTHS_SHORT_ID[month - 1]}"
    nm_col_lbl = f"NM {q_lbl.split('/')[0]}"
    rb = group_agg["risk_band_counts"]
    pita_txt = f"{rb['red']} Merah / {rb['amber']} Kuning / {rb['green']} Hijau"
    pita_short = f"{rb['red']}M/{rb['amber']}K/{rb['green']}H"
    meta_footer = f"Konsolidasi {n} unit | {period_cycle_label} {q_lbl} | Tutup buku {period_id}"
    subtitle_rg = f"Konsolidasi {n} unit | Akumulasi {q_lbl} ({span_lbl}) dan posisi per {period_id}"
    kpi1_left_lbl, kpi1_left_val = ("vs Budget", _kpi_pct("'Data_5_FAT'!N3", signed=True)) if is_annual else (f"YTD Jan-{MONTHS_SHORT_ID[month-1]}", _kpi_rp("'Data_5_FAT'!R3"))
    kpi1_right_lbl, kpi1_right_val = ("vs Tahun Lalu", _kpi_pct("'Data_5_FAT'!H5", signed=True)) if is_annual else (f"Penutup {period_id}", _kpi_rp(f"'Data_5_FAT'!O{mirror_total}"))
    singkatan_rg = "NM = Margin Bersih, IC = Antarentitas, H = Hari."

    rg_heights = [
        (0, 1, 8), (1, 3, 18), (3, 4, 17), (4, 5, 7),
        (5, 7, 13), (7, 10, 14), (10, 11, 15), (11, 13, 18), (13, 14, 8),
        (14, 15, 19), (15, 16, 15),
        (16, 17, 24),  # Header Papan Peringkat 10 Unit
        (17, 27, 20),  # 10 baris unit
        (27, 29, 22),  # 2 baris total terpisah (Jumlah unit & Konsolidasi Grup)
        (29, 30, 8),
        (30, 31, 19),  # Judul Temuan utama
        (31, 37, 18),  # Narasi 2 kolom
        (37, 38, 6),
        (38, 41, 16),  # Footer + Singkatan 1 baris
    ]
    reqs: list[dict[str, Any]] = []
    heights = [(lo + (n - 10 if lo >= 27 else 0), hi + (n - 10 if hi >= 27 else 0), px)
               for lo, hi, px in rg_heights]
    canvas = _setup_landscape_canvas(sid_rg, custom_row_heights=heights)
    for req in canvas:
        grid = req.get("updateSheetProperties", {}).get("properties", {}).get("gridProperties", {})
        if "rowCount" in grid:
            grid["rowCount"] = max(grid["rowCount"], 34 + n)
    reqs.extend(canvas)
    reqs.extend(_build_header_and_kpis(
        sid_rg,
        f"Ringkasan Eksekutif Konsolidasi Grup - {q_lbl}",
        "KONSOLIDASI GRUP",
        subtitle_rg,
        [
            (f"Pendapatan Konsolidasi {q_lbl}", _kpi_rp("'Data_5_FAT'!K3"), f"AKUMULASI {q_lbl} ({span_lbl})", kpi1_left_lbl, kpi1_left_val, True, kpi1_right_lbl, kpi1_right_val, True),
            (f"Laba Bersih Konsolidasi {q_lbl}", _kpi_rp("'Data_5_FAT'!K12"), f"AKUMULASI {q_lbl} ({span_lbl})", f"Margin Bersih {q_lbl}", _kpi_pct("'Data_5_FAT'!K15", signed=False), True, f"Laba {period_id}", _kpi_rp(f"'Data_5_FAT'!P{mirror_total}"), True),
            ("Kas Akhir & Pita Risiko", _kpi_rp("'Data_5_FAT'!K28"), f"PER AKHIR {q_lbl} ({period_id}) | {pita_txt.upper()}", "Ketahanan Kas", _kpi_days("'Data_5_FAT'!K30"), True, "Status IC", f"='Data_5_FAT'!V{mirror_total}", True),
        ],
    ))

    reqs.extend(_cell(sid_rg, 14, 15, 1, 22, f"Papan Peringkat {n} Unit Bisnis (Akumulasi {q_lbl} & Penutup {period_id})", size=11, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_rg, 15, 16, 1, 22, "Dalam Rp juta | Diurutkan berdasarkan selisih margin bersih vs batas sektor | 100% rumus live Analyst Grup", size=9, fg=M_MUTED, do_merge=True))
    reqs.extend(_cell(sid_rg, 14, 15, 23, 33, f"Kontribusi Laba Bersih {n} Unit ({q_lbl})", size=11, bold=True, fg=M_INK, do_merge=True))
    reqs.extend(_cell(sid_rg, 15, 16, 23, 33, f"Akumulasi {q_lbl} (Rp juta)", size=9, fg=M_MUTED, do_merge=True))

    # Header Tabel 10 Unit (c=1..22): fokus utama siklus + informasi penutup bulan
    tbl_hdrs = [
        (1, 2, "#", "CENTER"),
        (2, 7, "UNIT BISNIS (SEKTOR)", "LEFT"),
        (7, 10, f"OMZET {q_lbl}", "RIGHT"),
        (10, 13, f"LABA {q_lbl}", "RIGHT"),
        (13, 15, nm_col_lbl, "RIGHT"),
        (15, 18, f"OMZET {period_id[-2:]}/{period_id[2:4]}", "RIGHT"),
        (18, 20, "KAS (H)", "RIGHT"),
        (20, 22, "PITA", "CENTER"),
    ]
    for c0, c1, htxt, hal in tbl_hdrs:
        reqs.extend(_cell(sid_rg, 16, 17, c0, c1, htxt, bg=M_HDR_TEAL, fg=M_WHITE, size=8, bold=True, align=hal, do_merge=True))

    for idx_u in range(n):
        r0 = 17 + idx_u
        r1 = r0 + 1
        m_r = layout.mirror_row + idx_u  # Data_5_FAT!K95:V104 (O=Rev_Sep, R=Q3_Rev, S=Q3_NI)
        bg = M_ZEBRA if r0 % 2 == 1 else M_WHITE
        bdr = {"bottom": _bdr(M_BORDER)}
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 1, 2, f"='Data_5_FAT'!K{m_r}", bg=bg, fg=M_INK, size=9, bold=True, align="CENTER", borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 2, 7, f"='Data_5_FAT'!M{m_r}", bg=bg, fg=M_INK, size=9, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 7, 10, f"='Data_5_FAT'!R{m_r}/1000000", bg=bg, fg=M_SLATE, size=9, align="RIGHT", num_fmt=FMT_JT, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 10, 13, f"='Data_5_FAT'!S{m_r}/1000000", bg=bg, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 13, 15, f"=IF(H{r1}<>0,K{r1}/H{r1},0)", bg=bg, fg=M_SLATE, size=9, align="RIGHT", num_fmt=FMT_PCT, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 15, 18, f"='Data_5_FAT'!O{m_r}/1000000", bg=bg, fg=M_SLATE, size=9, align="RIGHT", num_fmt=FMT_JT, borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 18, 20, f"='Data_5_FAT'!U{m_r}", bg=bg, fg=M_INK, size=9, align="RIGHT", num_fmt="0.0", borders=bdr, do_merge=True))
        reqs.extend(_cell(sid_rg, r0, r0 + 1, 20, 22, f"='Data_5_FAT'!V{m_r}", bg=bg, fg=M_INK, size=8, bold=True, align="CENTER", borders=bdr, do_merge=True))

    # Pewarnaan kondisional kolom Pita Risiko (c=20..22, r=17..27)
    for txt_v, bg_c, fg_c, idx_cf in (
        ("RED", M_CRIMSON_BG, M_CRIMSON_TXT, 0),
        ("AMBER", M_AMBER_BG, M_AMBER_TXT, 1),
        ("GREEN", M_TEAL_BADGE_BG, M_TEAL_TXT, 2),
    ):
        reqs.append({
            "addConditionalFormatRule": {
                "rule": {
                    "ranges": [{"sheetId": sid_rg, "startRowIndex": 17, "endRowIndex": subtotal - 1, "startColumnIndex": 20, "endColumnIndex": 22}],
                    "booleanRule": {
                        "condition": {"type": "TEXT_EQ", "values": [{"userEnteredValue": txt_v}]},
                        "format": {"backgroundColorStyle": {"rgbColor": bg_c}, "textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": fg_c}}},
                    },
                },
                "index": idx_cf,
            }
        })

    # 2 Baris Total Terpisah (row 28 = Jumlah unit, row 29 = Konsolidasi Grup -> mencegah bias skala 2026-09 vs Q3!)
    bdr_sub = {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_BORDER)}
    bdr_tot = {"top": _bdr(M_HDR_TEAL, "SOLID_MEDIUM"), "bottom": _bdr(M_HDR_TEAL, "DOUBLE")}
    # Row 28 (r0=27): Jumlah unit
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 1, 7, f"Total Penjumlahan {n} Unit (Bruto)", bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 7, 10, f"=SUM(H18:H{subtotal - 1})", bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 10, 13, f"=SUM(K18:K{subtotal - 1})", bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 13, 15, f'=IF(H{subtotal}=0,"n.a.",K{subtotal}/H{subtotal})', bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt=FMT_PCT, borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 15, 18, f"=SUM(P18:P{subtotal - 1})", bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 18, 20, "='Data_5_FAT'!K30", bg=M_SUBTOTAL_BG, fg=M_INK, size=9, bold=True, align="RIGHT", num_fmt="0.0", borders=bdr_sub, do_merge=True))
    reqs.extend(_cell(sid_rg, subtotal - 1, subtotal, 20, 22, pita_short, bg=M_SUBTOTAL_BG, fg=M_HDR_TEAL, size=8, bold=True, align="CENTER", borders=bdr_sub, do_merge=True))

    # Row 29 (r0=28): Konsolidasi Grup (SUM - Eliminasi IC)
    reqs.extend(_cell(sid_rg, total - 1, total, 1, 7, "KONSOLIDASI GRUP (PASCA ELIMINASI IC)", bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 7, 10, f"='Data_5_FAT'!R{mirror_total}/1000000", bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 10, 13, f"='Data_5_FAT'!S{mirror_total}/1000000", bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 13, 15, f'=IF(H{total}=0,"n.a.",K{total}/H{total})', bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, align="RIGHT", num_fmt=FMT_PCT, borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 15, 18, f"='Data_5_FAT'!O{mirror_total}/1000000", bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, align="RIGHT", num_fmt=FMT_JT, borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 18, 20, f"='Data_5_FAT'!U{mirror_total}", bg=M_MAHKOTA_SUB, fg=M_HDR_TEAL, size=9, bold=True, align="RIGHT", num_fmt="0.0", borders=bdr_tot, do_merge=True))
    reqs.extend(_cell(sid_rg, total - 1, total, 20, 22, f"='Data_5_FAT'!V{mirror_total}", bg=M_TEAL_BADGE_BG, fg=M_TEAL_TXT, size=8, bold=True, align="CENTER", borders=bdr_tot, do_merge=True))

    # Grafik BAR Horizontal Kanan (akan dipisahkan ke Stage B!)
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": f"Laba Bersih per Unit - {q_lbl} (Rp Juta)",
                    "fontName": "Arial",
                    "basicChart": {
                        "chartType": "BAR",
                        "headerCount": 1,
                        "legendPosition": "NO_LEGEND",
                        "domains": [{"domain": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 32, "endRowIndex": 33 + n, "startColumnIndex": 0, "endColumnIndex": 1}]}}}],
                        "series": [{"series": {"sourceRange": {"sources": [{"sheetId": staging_sheet_id, "startRowIndex": 32, "endRowIndex": 33 + n, "startColumnIndex": 1, "endColumnIndex": 2}]}}, "colorStyle": {"rgbColor": M_TEAL_POS}, "dataLabel": {"type": "DATA"}}],
                    },
                },
                "position": {"overlayPosition": {"anchorCell": {"sheetId": sid_rg, "rowIndex": 16, "columnIndex": 22}, "offsetXPixels": 12, "widthPixels": 338, "heightPixels": 268}},
            }
        }
    })

    # Narasi 2 Kolom Live + Footer + Legenda Singkatan 1 Baris
    span_note = "12 bulan penuh" if is_annual else "3 bulan"
    reqs.extend(_build_findings_and_footer(
        sid_rg,
        _group_live_curated_formula("Ringkasan Grup", "Q", "Belum ada temuan Ringkasan Grup dipilih pada Analyst."),
        _group_live_curated_formula("Ringkasan Grup", "R", "Belum ada rekomendasi Ringkasan Grup dipilih pada Analyst."),
        f"Akumulasi {q_lbl} ({span_note}) dan Penutup {period_id} dikontrol terpisah pada Jejak_Audit (selisih Rp 0). Rincian eskalasi unit tersedia pada Analyst Grup.",
        singkatan_rg,
        meta_footer,
        title_row=20 + n, body_start=21 + n, body_end=27 + n, footer_start=28 + n, body_font=10, footer_font=9,
    ))
    return reqs


def _build_group_jejak_audit_requests(
    audit_sheet_id: int,
    group_agg: Mapping[str, Any],
    analyst_spreadsheet_id: str,
    period_cycle_label: str = "Triwulanan",
) -> list[dict[str, Any]]:
    """Bangun Jejak_Audit Grup dengan 5 kontrol Tie-Out live + Status IC MATCHED."""
    period_id = str(group_agg["period_id"])
    q_lbl = str(group_agg["quarter_label"])
    sha_val = str(group_agg["bundle_sha256"])
    is_annual = period_cycle_label.lower() in ("tahunan", "annual", "yearly", "fy")
    n = len(group_agg["unit_rows_10"])
    subtotal, total = n + 18, n + 19
    mirror_total = GroupLayout(n).mirror_row + n
    rules = len(group_agg["ic_matrix_rows"])
    cyc_hdr = f"Tahunan {q_lbl} (Per Akhir {period_id})" if is_annual else f"Triwulan {q_lbl} (Per Akhir {period_id})"

    rows: list[list[Any]] = [
        [f"JEJAK AUDIT & KONTROL REKONSILIASI KONSOLIDASI GRUP ({n} UNIT BISNIS)", cyc_hdr, "", "", ""],
        ["Kode Kontrol", "Deskripsi Verifikasi Silang Live", "Rumus Selisih Live (Wajib 0)", "Status", "Catatan Audit"],
        ["TO-01", f"Keseimbangan Neraca Per Akhir {q_lbl} (Total Aset - Total Liabilitas & Ekuitas)", "=ROUND('Neraca'!W23-'Neraca'!W30,2)", '=IF(C3=0,"COCOK","SELISIH")', "A = L + E pada tab Neraca"],
        ["TO-02", f"Rekonsiliasi Kas Akhir Per Akhir {q_lbl} (Arus Kas vs Neraca)", "=ROUND('Arus Kas'!M34-'Neraca'!W18,2)", '=IF(C4=0,"COCOK","SELISIH")', "Kas Akhir tab Arus Kas = tab Neraca"],
        ["TO-03", f"Rekonsiliasi Pajak entitas grup {q_lbl} (TTC vs Buku Pajak {q_lbl})", "=ROUND('Pajak'!O27-'Pajak'!O32,2)", '=IF(C5=0,"COCOK","SELISIH")', "Agregasi TTC entitas grup (non-konsolidasi fiskal)"],
        ["TO-04", f"Konsolidasi Pendapatan Akumulasi {q_lbl} (Jumlah unit - Eliminasi IC - Konsolidasi)", f"=ROUND(('Ringkasan Grup'!H{subtotal}-'Ringkasan Grup'!H{total})*1000000-'Data_5_FAT'!X{mirror_total},2)", '=IF(C6=0,"COCOK","SELISIH")', f"Kontrol utama skala Akumulasi {q_lbl}"],
        ["TO-05", f"Konsolidasi Pendapatan Penutup {period_id} (Jumlah unit - Eliminasi IC - Konsolidasi)", f"=ROUND(('Ringkasan Grup'!P{subtotal}-'Ringkasan Grup'!P{total})*1000000-'Data_5_FAT'!W{mirror_total},2)", '=IF(C7=0,"COCOK","SELISIH")', f"Kontrol terpisah penutup {period_id}"],
        ["IC-00", f"Status eliminasi {rules} aturan antarunit", f"='Data_5_FAT'!V{mirror_total}", '=IF(C8="MATCHED","COCOK","BLOCKED")', "Seluruh pasangan dalam siklus harus cocok"],
        ["SRC-01", "ID Workbook Sumber (04 - Analyst/Konsolidasi Grup)", analyst_spreadsheet_id, "LIVE", "1 koneksi IMPORTRANGE (8 blok array)"],
        ["HASH-01", "Sidik Jari Deterministik Agregasi (bundle_sha256)", sha_val, "TERAUDIT", "Terverifikasi oleh group_5_fat_aggregator"],
        [], [], ["Status penerbitan", "PENDING"],
    ]
    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": audit_sheet_id, "gridProperties": {"rowCount": 20, "columnCount": 5, "frozenRowCount": 2}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}},
        {"updateCells": {"start": {"sheetId": audit_sheet_id, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
        {"mergeCells": {"range": {"sheetId": audit_sheet_id, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 1, "endColumnIndex": 5}, "mergeType": "MERGE_ALL"}},
        {"repeatCell": {"range": {"sheetId": audit_sheet_id, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}},
        {"repeatCell": {"range": {"sheetId": audit_sheet_id, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": 0, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat)"}},
    ]
    for col_i, px in enumerate([100, 390, 220, 100, 300]):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": audit_sheet_id, "dimension": "COLUMNS", "startIndex": col_i, "endIndex": col_i + 1}, "properties": {"pixelSize": px}, "fields": "pixelSize"}})
    return reqs


def build_opsi1_group_reporting_batch_requests(
    *,
    group_agg: Mapping[str, Any],
    sheet_ids_by_tab: Mapping[str, int],
    analyst_spreadsheet_id: str,
    period_cycle_label: str = "Triwulanan",
) -> dict[str, Any]:
    """Bangun seluruh batchUpdate requests 05 - Reporting/Konsolidasi Grup (8 tab / 6 A4 Landscape) dengan pemisahan 2 tahap."""
    cons_status = str(group_agg.get("group_bundle", {}).get("consolidation_status", ""))
    if cons_status != "final" or not group_agg.get("cycle_checks"):
        raise ValueError(
            "Penerbitan 05 - Reporting/Konsolidasi Grup ditolak karena consolidation_status == 'blocked_mismatch'."
        )
    cycle = group_agg.get("cycle_mode")
    annual = period_cycle_label.lower() in ("tahunan", "annual", "yearly", "fy")
    if cycle != ("annual" if annual else "quarterly"):
        raise ValueError("Siklus workbook berbeda dari hasil konsolidasi.")
    for tab in GROUP_REPORTING_8_TABS:
        if tab not in sheet_ids_by_tab:
            raise ValueError(f"sheet_ids_by_tab kekurangan tab wajib '{tab}'.")

    staging_sid = int(sheet_ids_by_tab["Data_5_FAT"])
    audit_sid = int(sheet_ids_by_tab["Jejak_Audit"])
    fat_sids = {t: int(sheet_ids_by_tab[t]) for t in ("Laba Rugi", "Arus Kas", "Proyeksi Kas", "Neraca", "Pajak")}

    # 1. Gunakan ulang 5 Tab FAT A4 Landscape dari opsi1_reporting_builder (lalu ganti Data_5_FAT & Jejak_Audit versi Grup)
    base_res = build_opsi1_reporting_batch_requests(
        statements=group_agg["group_statements"],
        sheet_ids_by_tab=fat_sids,
        staging_sheet_id=staging_sid,
        audit_sheet_id=audit_sid,
        period_cycle_label=period_cycle_label,
        monthly_history=group_agg.get("group_history"),
        analyst_spreadsheet_id=analyst_spreadsheet_id,
    )

    def _targets_sheet(req: Mapping[str, Any], target_sid: int) -> bool:
        for body in req.values():
            if not isinstance(body, dict):
                continue
            if body.get("sheetId") == target_sid:
                return True
            for sub_key in ("properties", "start", "range"):
                sub = body.get(sub_key)
                if isinstance(sub, dict) and sub.get("sheetId") == target_sid:
                    return True
            if "rule" in body and isinstance(body["rule"], dict):
                for rng in body["rule"].get("ranges", []):
                    if isinstance(rng, dict) and rng.get("sheetId") == target_sid:
                        return True
        return False

    # Saring keluar Data_5_FAT dan Jejak_Audit milik single-unit, pertahankan 5 Tab FAT (beserta 6 grafik native-nya)
    period_id = str(group_agg["period_id"])
    q_lbl = str(group_agg["quarter_label"])
    fat5_reqs = [
        _patch_group_reporting_q3(copy.deepcopy(r), period_id, q_lbl)
        for r in base_res["stage_a_requests"] + base_res["stage_b_chart_requests"]
        if not _targets_sheet(r, staging_sid) and not _targets_sheet(r, audit_sid)
    ]

    # 2. Susun Data_5_FAT (8 blok IMPORTRANGE murni), Tab 0 Ringkasan Grup (1 grafik BAR), 5 Tab FAT (6 grafik), dan Jejak_Audit Grup
    all_reqs: list[dict[str, Any]] = []
    all_reqs.extend(_build_group_data_5_fat_requests(staging_sid, group_agg["group_statements"], analyst_spreadsheet_id, period_cycle_label=period_cycle_label))
    all_reqs.extend(_build_ringkasan_grup_tab_requests(int(sheet_ids_by_tab["Ringkasan Grup"]), staging_sid, group_agg, period_cycle_label))
    all_reqs.extend(fat5_reqs)
    all_reqs.extend(_build_group_jejak_audit_requests(audit_sid, group_agg, analyst_spreadsheet_id, period_cycle_label=period_cycle_label))

    stage_a_requests = [r for r in all_reqs if "addChart" not in r]
    stage_b_chart_requests = [r for r in all_reqs if "addChart" in r]

    from engine.reporting_release import build_release_contract
    publication = build_release_contract(group_agg["group_statements"], analyst_spreadsheet_id,
                                         sheet_ids_by_tab, staging_sid, audit_sid, period_cycle_label)
    checks = group_agg["cycle_checks"]
    n = len(group_agg["unit_rows_10"])
    month = int(period_id[-2:])
    annual = period_cycle_label.lower() in ("tahunan", "annual", "yearly", "fy")
    expected_periods = {f"{period_id[:4]}-{m:02d}" for m in range(1 if annual else month - 2, month + 1)}
    publication["source_ready"] = (bool(group_agg["tie_outs"]) and all(t["passed"] for t in group_agg["tie_outs"])
                                   and set(checks) == expected_periods
                                   and all(c["passed"] and c["status"] == "final" for c in checks.values()))
    publication["zero_cells"] = ["Arus Kas!M32"] + [f"Jejak_Audit!C{i}" for i in range(3, 8)]
    publication["status_cells"] = {**{f"Jejak_Audit!D{i}": "COCOK" for i in range(3, 9)}, "Jejak_Audit!C8": "MATCHED"}
    publication["source_row"] = 154
    revenue = group_agg["fy_totals"]["cons_fy_rev"] if annual else group_agg["q3_totals"]["cons_q3_rev"]
    expected = publication["expected_cells"]
    expected[f"Ringkasan Grup!H{19 + n}"] = str(Decimal(revenue) / 1000000)
    expected["Laba Rugi!J30"] = revenue
    from engine.reporting_release import numeric
    publication["source_ready"] = (publication["source_ready"] and len(group_agg["tie_outs"]) == 6
                                   and all(numeric(t.get("diff_idr")) == 0 for t in group_agg["tie_outs"])
                                   and all(numeric(v) is not None for v in expected.values()))
    return {
        "publication": publication,
        "requests": stage_a_requests,
        "stage_a_requests": stage_a_requests,
        "stage_b_chart_requests": stage_b_chart_requests,
        "tabs": list(GROUP_REPORTING_8_TABS),
        "importrange_block_count": 8,
        "layout_spec": {
            "paper_size": "A4",
            "orientation": "LANDSCAPE",
            "presentation_tabs": 6,
            "micro_columns": 34,
            "canvas_width_px": 1056,
            "charts_total": len(stage_b_chart_requests),
            "preferensi_ekspor_pdf": False,
        },
    }
