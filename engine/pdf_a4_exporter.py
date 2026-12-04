"""Pengekspor PDF kertas A4 presisi per gid Google Sheets untuk Opsi 1.

Membangun URL ekspor resmi /export?format=pdf dengan isolasi rentang cetak (r1..c2),
margin standar kiri/kanan 1,0 cm (0,39 inci), atas 0,2 cm (0,08 inci), bawah 0,0 cm (0,00 inci),
serta exponential backoff untuk menangani HTTP 429.
"""

from __future__ import annotations

import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence


def build_a4_pdf_export_url(
    spreadsheet_id: str,
    gid: int,
    portrait: bool,
    end_row: int,
    end_col: int,
    margin_inch: float | None = None,
    top_margin_inch: float = 0.08,
    bottom_margin_inch: float = 0.00,
    left_margin_inch: float = 0.39,
    right_margin_inch: float = 0.39,
    scale: int = 4,
) -> str:
    """Menyusun URL ekspor PDF A4 presisi untuk 1 tab (gid) dengan margin per sisi terkunci."""
    if margin_inch is not None:
        if margin_inch > 0.50:
            raise ValueError("Margin cetak seragam melebihi batas maksimal 0,50 inci.")
        top_m = bottom_m = left_m = right_m = margin_inch
    else:
        if max(top_margin_inch, bottom_margin_inch, left_margin_inch, right_margin_inch) > 0.50:
            raise ValueError("Margin cetak per sisi melebihi batas maksimal 0,50 inci.")
        top_m = top_margin_inch
        bottom_m = bottom_margin_inch
        left_m = left_margin_inch
        right_m = right_margin_inch

    params = {
        "format": "pdf",
        "gid": str(gid),
        "size": "7",  # A4
        "portrait": "true" if portrait else "false",
        "scale": str(scale),
        "top_margin": f"{top_m:.2f}",
        "bottom_margin": f"{bottom_m:.2f}",
        "left_margin": f"{left_m:.2f}",
        "right_margin": f"{right_m:.2f}",
        "gridlines": "false",
        "printtitle": "false",
        "sheetnames": "false",
        "pagenum": "UNDEFINED",
        "fzr": "true",
        "includenotes": "false",
        "ir": "false",
        "ic": "false",
        "r1": "0",
        "c1": "0",
        "r2": str(end_row),
        "c2": str(end_col),
        "attachment": "true",
    }
    query = urllib.parse.urlencode(params)
    return f"https://docs.google.com/spreadsheets/d/{spreadsheet_id}/export?{query}"


def download_pdf_with_backoff(
    url: str,
    access_token: str,
    max_retries: int = 4,
    base_delay_sec: float = 1.0,
    fetcher: Callable[[str, Mapping[str, str]], tuple[int, bytes]] | None = None,
    sleeper: Callable[[float], None] = time.sleep,
) -> tuple[bytes, int]:
    """Mengunduh PDF dengan exponential backoff saat menerima HTTP 429 atau 503."""
    headers = {"Authorization": f"Bearer {access_token}"}
    attempts = 0
    for attempt in range(max_retries + 1):
        attempts = attempt + 1
        if fetcher is not None:
            status, payload = fetcher(url, headers)
        else:
            req = urllib.request.Request(url, headers=headers)
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    status = int(resp.status)
                    payload = resp.read()
            except urllib.error.HTTPError as exc:
                status = int(exc.code)
                payload = exc.read() if exc.fp else b""

        if status == 200 and payload.startswith(b"%PDF"):
            return payload, attempts
        if status in (429, 503) and attempt < max_retries:
            sleeper(base_delay_sec * (2 ** attempt))
            continue
        raise RuntimeError(f"Ekspor PDF gagal (HTTP {status}, percobaan {attempts}) untuk URL: {url}")

    raise RuntimeError(f"Ekspor PDF melebihi batas percobaan ({max_retries}).")


def save_and_optionally_merge_pdfs(
    pdf_by_tab: Mapping[str, bytes],
    output_dir: Path,
    merged_filename: str,
    *,
    pdf_export_requested: bool = False,
) -> dict[str, Any]:
    """Menyimpan PDF per tab dan menggabungkannya jika pustaka pypdf tersedia."""
    if not isinstance(pdf_export_requested, bool):
        raise TypeError("Pilihan ekspor PDF wajib berupa boolean.")
    if not pdf_export_requested:
        return {"per_tab_pdfs": [], "merged_pdf": None, "total_pages_tabs": 0}
    output_dir.mkdir(parents=True, exist_ok=True)
    saved_files: list[str] = []
    for idx, (tab_name, data) in enumerate(pdf_by_tab.items(), start=1):
        safe = tab_name.lower().replace(" ", "_")
        p = output_dir / f"{idx:02d}_{safe}.pdf"
        p.write_bytes(data)
        saved_files.append(str(p))

    merged_path: str | None = None
    try:
        from pypdf import PdfWriter  # type: ignore[import-not-found]
        writer = PdfWriter()
        for fpath in saved_files:
            writer.append(fpath)
        out_merged = output_dir / merged_filename
        with out_merged.open("wb") as fh:
            writer.write(fh)
        merged_path = str(out_merged)
    except ImportError:
        merged_path = None

    return {
        "per_tab_pdfs": saved_files,
        "merged_pdf": merged_path,
        "total_pages_tabs": len(saved_files),
    }
