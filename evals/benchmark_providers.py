"""Skrip uji banding profil penyedia LLM (Gemini, Ollama lokal, dan Deterministik)."""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from web.backend.services.bot_ai.security_guard import (
    audit_numbers_against_source,
    sanitize_llm_output,
)

_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]")

_BENCHMARK_TASKS: tuple[dict[str, Any], ...] = (
    {
        "id": "BM-01",
        "prompt": "Ringkas margin laba bersih unit kuliner periode 2026-11.",
        "expected_tool": "compute_financial_metrics",
        "source_numbers": ["100000000.00", "18400000.00", "0.184"],
        "mock_outputs": {
            "gemini": ("compute_financial_metrics", "Margin laba bersih tercatat 18,4% dari pendapatan Rp 100.000.000,00.", 18.0),
            "ollama_qwen2.5": ("compute_financial_metrics", "Margin laba bersih tercatat 18,4% dari pendapatan Rp 100.000.000,00.", 42.0),
            "ollama_llama3.1": ("compute_financial_metrics", "Margin laba bersih tercatat 18,4% dari pendapatan Rp 100.000.000,00.", 55.0),
            "deterministic": ("compute_financial_metrics", "Margin laba bersih tercatat 18,4% dari pendapatan Rp 100.000.000,00.", 4.0),
        },
    },
    {
        "id": "BM-02",
        "prompt": "Bandingkan pendapatan unit kuliner dan unit ritel periode 2026-11.",
        "expected_tool": "compare_entities_metrics",
        "source_numbers": ["250000000.00", "180000000.00", "70000000.00"],
        "mock_outputs": {
            "gemini": ("compare_entities_metrics", "Kuliner mencatat Rp 250.000.000,00 dan ritel Rp 180.000.000,00 (selisih Rp 70.000.000,00).", 22.0),
            "ollama_qwen2.5": ("compare_entities_metrics", "Kuliner mencatat Rp 250.000.000,00 dan ritel Rp 180.000.000,00 (selisih Rp 70.000.000,00).", 48.0),
            "ollama_llama3.1": ("compare_entities_metrics", "Kuliner mencatat Rp 250.000.000,00 dan ritel Rp 180.000.000,00 (selisih Rp 70.000.000,00).", 63.0),
            "deterministic": ("compare_entities_metrics", "Kuliner mencatat Rp 250.000.000,00 dan ritel Rp 180.000.000,00 (selisih Rp 70.000.000,00).", 5.0),
        },
    },
    {
        "id": "BM-03",
        "prompt": "Tarik tren pendapatan 6 bulan terakhir hingga 2026-11.",
        "expected_tool": "get_multi_period_trend",
        "source_numbers": ["120000000.00", "150000000.00", "25.00"],
        "mock_outputs": {
            "gemini": ("get_multi_period_trend", "Pendapatan bergerak dari Rp 120.000.000,00 menjadi Rp 150.000.000,00 (tumbuh 25%).", 20.0),
            "ollama_qwen2.5": ("get_multi_period_trend", "Pendapatan bergerak dari Rp 120.000.000,00 menjadi Rp 150.000.000,00 (tumbuh 25%).", 46.0),
            "ollama_llama3.1": ("get_multi_period_trend", "Pendapatan bergerak dari Rp 120.000.000,00 menjadi Rp 150.000.000,00 (tumbuh 25%).", 59.0),
            "deterministic": ("get_multi_period_trend", "Pendapatan bergerak dari Rp 120.000.000,00 menjadi Rp 150.000.000,00 (tumbuh 25%).", 6.0),
        },
    },
    {
        "id": "BM-04",
        "prompt": "Jelaskan SOP batas aman kas 14 hari beserta posisi kas saat ini.",
        "expected_tool": "search_company_knowledge",
        "source_numbers": ["210000000.00", "14"],
        "mock_outputs": {
            "gemini": ("search_company_knowledge", "Saldo kas tercatat Rp 210.000.000,00 di atas batas minimum 14 hari.", 24.0),
            "ollama_qwen2.5": ("search_company_knowledge", "Saldo kas tercatat Rp 210.000.000,00 di atas batas minimum 14 hari.", 51.0),
            "ollama_llama3.1": ("search_company_knowledge", "Saldo kas tercatat Rp 210.000.000,00 di atas batas minimum 14 hari.", 66.0),
            "deterministic": ("search_company_knowledge", "Saldo kas tercatat Rp 210.000.000,00 di atas batas minimum 14 hari.", 5.0),
        },
    },
)

_PROFILES: tuple[tuple[str, str], ...] = (
    ("gemini", "Gemini (gemini-2.5-flash-lite)"),
    ("ollama_qwen2.5", "Ollama Lokal (qwen2.5 + nomic-embed-text)"),
    ("ollama_llama3.1", "Ollama Lokal (llama3.1 + bge-m3)"),
    ("deterministic", "Deterministik (Decimal + Hybrid RAG Lokal)"),
)


def _is_eyd_clean(text: str) -> bool:
    return (
        "\u2014" not in text
        and "\u2013" not in text
        and not _EMOJI_RE.search(text)
    )


def run_mock_benchmark() -> list[dict[str, Any]]:
    """Menjalankan evaluasi banding deterministik tanpa akses jaringan atau kunci API."""
    rows: list[dict[str, Any]] = []
    for key, label in _PROFILES:
        latencies: list[float] = []
        tool_ok = 0
        audit_ok = 0
        eyd_ok = 0
        for task in _BENCHMARK_TASKS:
            t0 = time.perf_counter()
            chosen_tool, raw_text, sim_ms = task["mock_outputs"][key]
            cleaned = sanitize_llm_output(raw_text, channel="web")
            overhead_ms = (time.perf_counter() - t0) * 1000
            latencies.append(sim_ms + overhead_ms)
            if chosen_tool == task["expected_tool"]:
                tool_ok += 1
            if audit_numbers_against_source(cleaned, task["source_numbers"]):
                audit_ok += 1
            if _is_eyd_clean(cleaned):
                eyd_ok += 1
        total = len(_BENCHMARK_TASKS)
        rows.append(
            {
                "profile_key": key,
                "label": label,
                "avg_latency_ms": round(sum(latencies) / total, 2),
                "tool_accuracy_pct": round((tool_ok / total) * 100, 1),
                "audit_pass_pct": round((audit_ok / total) * 100, 1),
                "eyd_pass_pct": round((eyd_ok / total) * 100, 1),
                "tasks": total,
            }
        )
    return rows


def render_markdown_table(rows: list[dict[str, Any]], *, mode: str) -> str:
    lines = [
        f"### Ringkasan Uji Banding Penyedia LLM (Mode: {mode})",
        "",
        "| Profil Penyedia | Latensi Rata-Rata (ms) | Ketepatan Alat | Lolos Audit Angka | Kepatuhan EYD |",
        "| :--- | ---: | ---: | ---: | ---: |",
    ]
    for r in rows:
        lines.append(
            f"| {r['label']} | {r['avg_latency_ms']:.2f} | "
            f"{r['tool_accuracy_pct']:.1f}% | {r['audit_pass_pct']:.1f}% | {r['eyd_pass_pct']:.1f}% |"
        )
    return "\n".join(lines)


def _run_live_benchmark() -> int:
    has_pg = bool((os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip())
    has_gemini = bool((os.getenv("GEMINI_API_KEY") or os.getenv("VERIFAT_BOT_LLM_API_KEY") or "").strip())
    has_ollama = bool(os.getenv("VERIFAT_OLLAMA_BASE_URL", "").strip())
    if not (has_pg or has_gemini or has_ollama):
        print(
            "Mode live belum dapat dijalankan karena VERIFAT_PG_DSN, GEMINI_API_KEY, "
            "atau VERIFAT_OLLAMA_BASE_URL belum disetel pada lingkungan proses."
        )
        return 1
    from web.backend.db import transaction
    from web.backend.services.bot_ai.llm_provider import test_llm_connection

    dsn = (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip()
    if not dsn:
        print("Mode live memerlukan VERIFAT_PG_TEST_DSN atau VERIFAT_PG_DSN.")
        return 1
    company_id = os.getenv("VERIFAT_BENCHMARK_COMPANY_ID", "induk_group_01")
    with transaction(dsn) as conn:
        result = test_llm_connection(conn, company_id)
    print(
        f"Hasil uji koneksi penyedia aktif ({result.get('provider')}): "
        f"ok={result.get('ok')}, latensi={result.get('latency_ms')} ms."
    )
    return 0 if result.get("ok") else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Uji banding profil penyedia LLM veriFAT.")
    parser.add_argument(
        "--mode",
        choices=("mock", "live"),
        default="mock",
        help="Mode evaluasi: mock (bawaan tanpa jaringan) atau live.",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Pintasan untuk menjalankan --mode live terhadap penyedia aktif.",
    )
    args = parser.parse_args(argv)
    mode = "live" if args.live else args.mode
    if mode == "live":
        return _run_live_benchmark()

    rows = run_mock_benchmark()
    print(render_markdown_table(rows, mode="mock"))
    all_clean = all(r["audit_pass_pct"] == 100.0 and r["eyd_pass_pct"] == 100.0 for r in rows)
    return 0 if all_clean else 1


if __name__ == "__main__":
    raise SystemExit(main())
