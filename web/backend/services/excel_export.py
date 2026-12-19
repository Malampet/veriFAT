"""Layanan Fase 4: Ekspor lokal buku kerja Excel (.xlsx) 6 bab terformat rapi dari arsip terbitan resmi."""

from __future__ import annotations

import io
import json
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

HEADER_FILL = PatternFill(start_color="141D2E", end_color="141D2E", fill_type="solid")
HEADER_FONT = Font(color="FFFFFF", bold=True, size=10)
TITLE_FONT = Font(color="141D2E", bold=True, size=12)
SUB_FONT = Font(color="525766", italic=True, size=9)
NUM_FMT = "#,##0.00"


def _to_number(val: Any) -> float | str:
    if val is None or val == "":
        return "n.a."
    try:
        return float(val)
    except (ValueError, TypeError):
        return str(val)


def _style_sheet(ws: Any, title: str, subtitle: str, headers: list[str], rows: list[list[Any]]) -> None:
    ws.append([title])
    ws["A1"].font = TITLE_FONT
    ws.append([subtitle])
    ws["A2"].font = SUB_FONT
    ws.append([])
    ws.append(headers)
    header_row_idx = 4
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=header_row_idx, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center" if col_idx > 1 else "left", vertical="center")

    for r in rows:
        ws.append(r)
        cur_row = ws.max_row
        for col_idx, val in enumerate(r, start=1):
            c = ws.cell(row=cur_row, column=col_idx)
            if isinstance(val, (int, float)):
                c.number_format = NUM_FMT
                c.alignment = Alignment(horizontal="right")

    ws.freeze_panes = "A5"
    for col in ws.columns:
        max_len = max((len(str(cell.value or "")) for cell in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(44, max(14, max_len + 4))


def _section_rows_map(report: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    sections = report.get("sections") or []
    out: dict[str, list[dict[str, Any]]] = {}
    if isinstance(sections, list):
        for sec in sections:
            if isinstance(sec, dict) and sec.get("key"):
                out[str(sec["key"])] = list(sec.get("rows") or [])
    elif isinstance(sections, dict):
        for k, v in sections.items():
            out[str(k)] = list(v or [])
    return out


def build_publication_xlsx(pub_row: dict[str, Any], entity_name: str) -> bytes:
    """Menghasilkan berkas .xlsx 6 bab terformat rapi untuk unduhan lokal pengguna."""
    payload = pub_row["payload"] if isinstance(pub_row["payload"], dict) else json.loads(pub_row["payload"])
    report = payload.get("report") or {}
    draft = payload.get("draft") or {}
    receipt = payload.get("receipt") or {}
    sec_map = _section_rows_map(report)

    cycle = str(pub_row["cycle"])
    period_id = str(pub_row["period_id"])
    version = int(pub_row["version"])
    subtitle = f"Entitas: {entity_name} | Siklus: {cycle} | Periode: {period_id} | Versi {version} (Terverifikasi)"

    wb = Workbook()

    # 1. Ringkasan Laporan
    ws1 = wb.active
    ws1.title = "1_Ringkasan"
    checks = receipt.get("checks") or []
    summary_rows: list[list[Any]] = [
        ["Status Arsip", "TERKUNCI PERMANEN", ""],
        ["Versi Terbitan", version, ""],
        ["Diterbitkan Oleh", str(pub_row.get("published_by") or receipt.get("operator") or "-"), ""],
        ["Sidik Jari Laporan (SHA-256)", str(receipt.get("report_sha256") or "-"), ""],
    ]
    for chk in checks:
        if isinstance(chk, dict):
            summary_rows.append(
                [
                    f"Rekonsiliasi {chk.get('code', '')}",
                    str(chk.get("label", "")),
                    "COCOK (Rp 0)" if chk.get("passed") else f"SELISIH ({chk.get('diff_idr', '')})",
                ]
            )
    _style_sheet(ws1, "Bab 1 - Ringkasan Laporan Resmi veriFAT", subtitle, ["Indikator", "Keterangan", "Status"], summary_rows)

    def _rows_for(section_key: str) -> list[list[Any]]:
        out: list[list[Any]] = []
        for r in sec_map.get(section_key, []):
            out.append(
                [
                    str(r.get("key", "")),
                    str(r.get("label", "")),
                    _to_number(r.get("value")),
                    _to_number(r.get("prior")),
                    _to_number(r.get("budget")),
                    _to_number(r.get("delta")),
                ]
            )
        return out

    # 2. Laba Rugi
    ws2 = wb.create_sheet("2_Laba_Rugi")
    _style_sheet(
        ws2,
        "Bab 2 - Laporan Laba Rugi",
        subtitle,
        ["Kode", "Pos Laporan", "Aktual (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Laba_Rugi"),
    )

    # 3. Arus Kas
    ws3 = wb.create_sheet("3_Arus_Kas")
    _style_sheet(
        ws3,
        "Bab 3 - Laporan Arus Kas (PSAK 2)",
        subtitle,
        ["Kode", "Pos Arus Kas", "Aktual (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Arus_Kas"),
    )

    # 4. Neraca
    ws4 = wb.create_sheet("4_Neraca")
    _style_sheet(
        ws4,
        "Bab 4 - Neraca",
        subtitle,
        ["Kode", "Pos Neraca", "Saldo Akhir (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Neraca"),
    )

    # 5. Pajak & Temuan Terpilih
    ws5 = wb.create_sheet("5_Pajak_Temuan")
    pajak_rows = _rows_for("Pajak")
    findings_dict = draft.get("findings") or {}
    if isinstance(findings_dict, dict):
        for sec_k, items in findings_dict.items():
            for f in items or []:
                if isinstance(f, dict) and f.get("selected"):
                    pajak_rows.append(
                        [
                            f"TEMUAN-{sec_k}",
                            f"[{f.get('priority', 'Pantau')}] {f.get('topic', '')}",
                            str(f.get("finding", "")),
                            str(f.get("recommendation", "")),
                            str(f.get("pic_target", "")),
                            str(f.get("evidence", "")),
                        ]
                    )
    _style_sheet(
        ws5,
        "Bab 5 - Laporan Pajak dan Temuan Terpilih",
        subtitle,
        ["Kode", "Pos / Topik", "Nilai / Temuan", "Pembanding / Rekomendasi", "Anggaran / PIC", "Selisih / Bukti"],
        pajak_rows,
    )

    # 6. Proyeksi Kas
    ws6 = wb.create_sheet("6_Proyeksi_Kas")
    _style_sheet(
        ws6,
        "Bab 6 - Proyeksi Kas 6 Bulan",
        subtitle,
        ["Kode", "Pos Proyeksi", "Nilai Proyeksi (IDR)", "Acuan Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Proyeksi_Kas"),
    )

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
