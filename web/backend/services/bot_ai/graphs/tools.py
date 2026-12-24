"""Sepuluh alat baca-saja berbasis Decimal dan Hybrid RAG dengan katalog Pydantic v2 serta penjaga RBAC."""

from __future__ import annotations

import re
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Literal

import duckdb
from pydantic import BaseModel, ConfigDict, Field

from engine import ZERO_DECIMAL, format_money, quantize_money
from web.backend.services.ar_and_bank_recon import (
    get_ar_aging,
    get_bank_reconciliation,
)
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.context_builder import build_analytical_context_packet
from web.backend.services.bot_ai.knowledge.rag_store import (
    search_company_knowledge_hybrid,
)
from web.backend.services.bot_ai.report_formatter import load_scope_approved_corrections
from web.backend.services.common import digest, load_entity_profiles, reporting_data
from web.backend.services.drilldown import get_account_drilldown
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import calculate
from web.backend.services.findings_analyzer import analyze_findings
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)


@dataclass(frozen=True)
class ToolRuntimeContext:
    conn: Any
    root: Path
    db_path: Path
    operator: Operator
    company_id: str
    entity_id: str
    cycle: str
    period_id: str
    stateless: bool = False


def _assert_entity_read_access(rt: ToolRuntimeContext, target_entity_id: str) -> str:
    entity_id = str(target_entity_id or "").strip()
    if (
        not entity_id
        or rt.company_id != rt.operator.company_id
        or not rt.operator.has_permission(rt.company_id, entity_id, "read")
    ):
        raise PermissionError("Akun Anda tidak memiliki hak akses baca untuk entitas tersebut.")
    return entity_id


@contextmanager
def _stateless_savepoint(conn: Any, stateless: bool) -> Iterator[None]:
    """Membatalkan tulisan sampingan layanan baca (auto-seed/rekonsiliasi) pada mode stateless."""
    if not stateless or conn is None:
        yield
        return
    sp_name = f"vft_ro_{uuid.uuid4().hex[:12]}"
    conn.execute(f"SAVEPOINT {sp_name}")
    try:
        yield
    finally:
        conn.execute(f"ROLLBACK TO SAVEPOINT {sp_name}")
        conn.execute(f"RELEASE SAVEPOINT {sp_name}")


_CURRENCY_PREFIX_STRIP_RE = re.compile(r"(?i)^(?:rp\.?|idr)\s*")


def _to_decimal_or_none(raw: Any) -> Decimal | None:
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, (Decimal, int, float)):
        try:
            dec = Decimal(str(raw))
        except InvalidOperation:
            return None
        return dec if dec.is_finite() else None
    text = str(raw).strip()
    if not text or text.lower() == "n.a.":
        return None
    sign = ""
    if text[0] in "+-":
        sign, text = text[0], text[1:].strip()
    stripped = _CURRENCY_PREFIX_STRIP_RE.sub("", text).strip()
    has_currency = stripped != text
    text = stripped
    if not sign and text and text[0] in "+-":
        sign, text = text[0], text[1:].strip()
    if not text:
        return None
    # Normalisasi pemisah ribuan/desimal Indonesia untuk masukan teks.
    if "," in text and "." in text:
        text = text.replace(".", "").replace(",", ".") if text.rfind(",") > text.rfind(".") else text.replace(",", "")
    elif "," in text:
        parts = text.split(",")
        text = text.replace(",", ".") if len(parts) == 2 and len(parts[1]) <= 2 else text.replace(",", "")
    elif "." in text:
        parts = text.split(".")
        if len(parts) > 2 or (
            len(parts) == 2
            and len(parts[1]) == 3
            and parts[0].isdigit()
            and parts[0] != "0"
            and (has_currency or len(parts[0]) <= 3)
        ):
            text = text.replace(".", "")
    try:
        dec = Decimal(f"{sign}{text}")
    except InvalidOperation:
        return None
    return dec if dec.is_finite() else None


def _collect_number(bucket: list[str], raw: Any) -> None:
    dec = _to_decimal_or_none(raw)
    if dec is not None:
        bucket.append(format(dec, "f"))


def _load_report_and_sha(
    rt: ToolRuntimeContext,
    entity_id: str,
) -> tuple[dict[str, Any], str]:
    changes = load_scope_approved_corrections(rt.conn, rt.root, rt.company_id, entity_id, rt.period_id)
    with adjusted_book(rt.db_path, rt.company_id, changes) as (snap_path, _source_sha, _):
        report = calculate(rt.root, snap_path, rt.company_id, entity_id, rt.cycle, rt.period_id)
    report_sha = digest(reporting_data(report))
    return report, report_sha


def get_financial_statement_summary(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
    section_key: str | None = None,
) -> dict[str, Any]:
    """Mengambil ringkasan pos utama laporan keuangan dengan nilai Decimal dan SHA-256 sumber."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    report, source_sha = _load_report_and_sha(rt, entity_id)
    sections = list(report.get("sections", []))
    if section_key:
        sections = [sec for sec in sections if sec.get("key") == section_key]
        if not sections:
            raise ValueError(f"Bagian laporan {section_key} tidak tersedia untuk entitas ini.")

    items: list[dict[str, Any]] = []
    allowed_numbers: list[str] = []
    for sec in sections:
        sec_key = str(sec.get("key") or "")
        for row in sec.get("rows", [])[:8]:
            val_dec = _to_decimal_or_none(row.get("value"))
            delta_dec = _to_decimal_or_none(row.get("delta"))
            pct_dec = _to_decimal_or_none(row.get("bva_pct") if row.get("bva_pct") is not None else row.get("period_delta_pct"))
            if val_dec is None:
                continue
            _collect_number(allowed_numbers, val_dec)
            _collect_number(allowed_numbers, delta_dec)
            _collect_number(allowed_numbers, pct_dec)
            _collect_number(allowed_numbers, row.get("prior"))
            _collect_number(allowed_numbers, row.get("budget"))
            items.append(
                {
                    "section_key": sec_key,
                    "row_key": str(row.get("key") or ""),
                    "label": str(row.get("label") or ""),
                    "unit": str(row.get("unit") or "IDR"),
                    "value": quantize_money(val_dec),
                    "value_idr": format_money(val_dec),
                    "delta": quantize_money(delta_dec) if delta_dec is not None else None,
                    "delta_idr": format_money(delta_dec) if delta_dec is not None else None,
                    "delta_pct": format_money(pct_dec) if pct_dec is not None else None,
                }
            )

    return {
        "tool_name": "get_financial_statement_summary",
        "entity_id": entity_id,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "status": str(report.get("status") or ""),
        "ready": bool(report.get("ready")),
        "rows": items,
        "source_sha256": source_sha,
        "allowed_numbers": allowed_numbers,
    }


def get_variance_findings(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
    section_key: str | None = None,
) -> dict[str, Any]:
    """Mengambil kandidat temuan varians teratas berbasis analyzer deterministik."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    report, source_sha = _load_report_and_sha(rt, entity_id)
    skipped_sections: list[str] = []
    report_for_analysis = report
    if section_key is None:
        valid_sections: list[dict[str, Any]] = []
        for sec in report.get("sections", []):
            has_numeric = any(_to_decimal_or_none(r.get("value")) is not None for r in sec.get("rows", []))
            if has_numeric:
                valid_sections.append(sec)
            else:
                skipped_sections.append(str(sec.get("key") or ""))
        if not valid_sections:
            raise ValueError("Laporan belum memiliki seksi dengan angka terverifikasi untuk dianalisis.")
        report_for_analysis = {**report, "sections": valid_sections}
    raw = analyze_findings(
        report=report_for_analysis,
        cycle=rt.cycle,
        period=rt.period_id,
        entity_id=entity_id,
        section=section_key,
    )

    row_index: dict[tuple[str, str], dict[str, Any]] = {}
    for sec in report.get("sections", []):
        sec_k = str(sec.get("key") or "")
        for row in sec.get("rows", []):
            row_index[(sec_k, str(row.get("key") or ""))] = row

    findings: list[dict[str, Any]] = []
    allowed_numbers: list[str] = []
    for sec_k, candidates in raw.get("findings", {}).items():
        for cand in candidates:
            ev_key = str(cand.get("evidence") or "")
            row = row_index.get((sec_k, ev_key), {})
            val_dec = _to_decimal_or_none(row.get("value"))
            delta_dec = _to_decimal_or_none(row.get("delta"))
            if delta_dec is None:
                delta_dec = _to_decimal_or_none(row.get("period_delta"))
            pct_dec = _to_decimal_or_none(row.get("bva_pct") if row.get("bva_pct") is not None else row.get("period_delta_pct"))
            val_money = quantize_money(val_dec) if val_dec is not None else ZERO_DECIMAL
            _collect_number(allowed_numbers, val_dec)
            _collect_number(allowed_numbers, delta_dec)
            _collect_number(allowed_numbers, pct_dec)
            findings.append(
                {
                    "section_key": str(sec_k),
                    "row_key": ev_key,
                    "label": str(row.get("label") or cand.get("topic") or ev_key),
                    "priority": str(cand.get("priority") or "Pantau"),
                    "topic": str(cand.get("topic") or ""),
                    "value": val_money,
                    "value_idr": format_money(val_money),
                    "delta": quantize_money(delta_dec) if delta_dec is not None else None,
                    "delta_idr": format_money(delta_dec) if delta_dec is not None else None,
                    "delta_pct": format_money(pct_dec) if pct_dec is not None else None,
                    "explanation": str(cand.get("finding") or "").strip(),
                    "recommendation": str(cand.get("recommendation") or "").strip(),
                }
            )

    return {
        "tool_name": "get_variance_findings",
        "entity_id": entity_id,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "mode": str(raw.get("mode") or "deterministic"),
        "findings": findings,
        "skipped_sections": skipped_sections,
        "source_sha256": source_sha,
        "allowed_numbers": allowed_numbers,
    }


def get_account_drilldown_lines(
    rt: ToolRuntimeContext,
    *,
    account_key: str,
    target_entity_id: str | None = None,
) -> dict[str, Any]:
    """Mengambil rincian jurnal terekon untuk satu akun tanpa menyisakan tulis sampingan saat stateless."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    changes = load_scope_approved_corrections(rt.conn, rt.root, rt.company_id, entity_id, rt.period_id)
    with (
        adjusted_book(rt.db_path, rt.company_id, changes) as (snap_path, _source_sha, _),
        _stateless_savepoint(rt.conn, rt.stateless),
    ):
        data = get_account_drilldown(
            rt.conn,
            rt.root,
            snap_path,
            company_id=rt.company_id,
            entity_id=entity_id,
            cycle=rt.cycle,
            period_id=rt.period_id,
            account_key=account_key,
        )

    summary = data.get("summary", {})
    ledger_dec = quantize_money(_to_decimal_or_none(summary.get("ledger_actual_idr")) or ZERO_DECIMAL)
    budget_dec = quantize_money(_to_decimal_or_none(summary.get("budget_idr")) or ZERO_DECIMAL)
    variance_dec = quantize_money(_to_decimal_or_none(summary.get("variance_idr")) or ZERO_DECIMAL)
    lines_sum_dec = quantize_money(_to_decimal_or_none(summary.get("lines_sum_idr")) or ZERO_DECIMAL)
    diff_dec = quantize_money(_to_decimal_or_none(summary.get("reconciliation_diff_idr")) or ZERO_DECIMAL)

    allowed_numbers: list[str] = []
    for num in (ledger_dec, budget_dec, variance_dec, lines_sum_dec, diff_dec, summary.get("line_count")):
        _collect_number(allowed_numbers, num)
    for item in data.get("variance_bridge", []):
        _collect_number(allowed_numbers, item.get("amount_idr"))
    lines_clean: list[dict[str, Any]] = []
    for ln in data.get("lines", [])[:10]:
        amt_dec = quantize_money(_to_decimal_or_none(ln.get("amount_idr")) or ZERO_DECIMAL)
        _collect_number(allowed_numbers, amt_dec)
        lines_clean.append(
            {
                "doc_ref": str(ln.get("doc_ref") or ""),
                "txn_date": str(ln.get("txn_date") or ""),
                "counterparty": str(ln.get("counterparty") or ""),
                "description": str(ln.get("description") or ""),
                "amount": amt_dec,
                "amount_idr": format_money(amt_dec),
            }
        )

    return {
        "tool_name": "get_account_drilldown_lines",
        "entity_id": entity_id,
        "account_key": account_key,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "ledger_actual": ledger_dec,
        "ledger_actual_idr": format_money(ledger_dec),
        "budget": budget_dec,
        "budget_idr": format_money(budget_dec),
        "variance": variance_dec,
        "variance_idr": format_money(variance_dec),
        "lines_sum": lines_sum_dec,
        "reconciliation_diff": diff_dec,
        "reconciled": bool(summary.get("reconciled")),
        "variance_bridge": list(data.get("variance_bridge", [])),
        "lines": lines_clean,
        "source_sha256": digest(
            {
                "account_key": account_key,
                "entity_id": entity_id,
                "period_id": rt.period_id,
                "summary": summary,
            }
        ),
        "allowed_numbers": allowed_numbers,
    }


def get_cash_and_payables_status(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
) -> dict[str, Any]:
    """Mengambil posisi kas harian, ketahanan kas, dan ringkasan utang pemasok."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    overview = get_monitoring_overview(
        root=rt.root,
        db_path=rt.db_path,
        company_id=rt.company_id,
        entity_id=entity_id,
    )
    payables = get_monitoring_payables(
        root=rt.root,
        db_path=rt.db_path,
        company_id=rt.company_id,
        entity_id=entity_id,
        pg_conn=rt.conn,
    )

    ov_sum = overview.get("summary", {})
    ap_sum = payables.get("summary", {})
    liquid_dec = quantize_money(_to_decimal_or_none(ov_sum.get("liquid_cash_idr")) or ZERO_DECIMAL)
    floor_dec = quantize_money(_to_decimal_or_none(ov_sum.get("cash_floor_14d_idr")) or ZERO_DECIMAL)
    peak_burn_dec = quantize_money(_to_decimal_or_none(ov_sum.get("peak_daily_burn_idr")) or ZERO_DECIMAL)
    raw_runway = _to_decimal_or_none(ov_sum.get("runway_days"))
    runway_dec = quantize_money(raw_runway or ZERO_DECIMAL)
    runway_buffer_days = quantize_money(raw_runway - Decimal(14)) if raw_runway is not None else None
    open_ap_dec = quantize_money(_to_decimal_or_none(ap_sum.get("total_open_idr")) or ZERO_DECIMAL)
    overdue_ap_dec = quantize_money(_to_decimal_or_none(ap_sum.get("overdue_idr")) or ZERO_DECIMAL)
    due_7d_dec = quantize_money(_to_decimal_or_none(ap_sum.get("due_7d_idr")) or ZERO_DECIMAL)

    allowed_numbers: list[str] = []
    for raw_num in (
        *ov_sum.values(),
        *ap_sum.values(),
        floor_dec,
        peak_burn_dec,
        runway_buffer_days,
    ):
        _collect_number(allowed_numbers, raw_num)

    return {
        "tool_name": "get_cash_and_payables_status",
        "entity_id": entity_id,
        "as_of": str(overview.get("as_of") or payables.get("as_of") or ""),
        "liquid_cash": liquid_dec,
        "liquid_cash_idr": format_money(liquid_dec),
        "cash_floor_14d": floor_dec,
        "cash_floor_14d_idr": format_money(floor_dec),
        "peak_daily_burn": peak_burn_dec,
        "peak_daily_burn_idr": format_money(peak_burn_dec),
        "runway_days": runway_dec,
        "runway_buffer_days": runway_buffer_days,
        "cash_band": str(ov_sum.get("cash_band") or ""),
        "open_ap": open_ap_dec,
        "open_ap_idr": format_money(open_ap_dec),
        "overdue_ap": overdue_ap_dec,
        "overdue_ap_idr": format_money(overdue_ap_dec),
        "due_7d_ap": due_7d_dec,
        "due_7d_ap_idr": format_money(due_7d_dec),
        "overdue_count": int(ap_sum.get("overdue_count") or 0),
        "source_sha256": digest({"overview": ov_sum, "payables": ap_sum}),
        "allowed_numbers": allowed_numbers,
    }


def get_ar_and_bank_recon_status(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
) -> dict[str, Any]:
    """Mengambil ringkasan umur piutang dan rekonsiliasi bank tanpa tulis sampingan saat stateless."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    with _stateless_savepoint(rt.conn, rt.stateless):
        ar = get_ar_aging(
            rt.conn,
            rt.root,
            company_id=rt.company_id,
            entity_id=entity_id,
        )
        recon = get_bank_reconciliation(
            rt.conn,
            rt.root,
            rt.db_path,
            company_id=rt.company_id,
            entity_id=entity_id,
        )

    ar_sum = ar.get("summary", {})
    rec_sum = recon.get("summary", {})
    open_ar_dec = quantize_money(_to_decimal_or_none(ar_sum.get("total_open_ar_idr")) or ZERO_DECIMAL)
    overdue_ar_dec = quantize_money(_to_decimal_or_none(ar_sum.get("total_overdue_ar_idr")) or ZERO_DECIMAL)
    book_cash_dec = quantize_money(_to_decimal_or_none(rec_sum.get("book_cash_idr")) or ZERO_DECIMAL)
    bank_bal_dec = _to_decimal_or_none(rec_sum.get("bank_balance_idr"))
    bank_var_dec = _to_decimal_or_none(rec_sum.get("variance_idr"))

    allowed_numbers: list[str] = []
    for raw_num in (
        open_ar_dec,
        overdue_ar_dec,
        ar_sum.get("open_count"),
        book_cash_dec,
        bank_bal_dec,
        bank_var_dec,
        rec_sum.get("total_lines"),
        rec_sum.get("matched_count"),
        rec_sum.get("unmatched_count"),
    ):
        _collect_number(allowed_numbers, raw_num)
    for bucket in ar_sum.get("buckets", []):
        _collect_number(allowed_numbers, bucket.get("amount_idr"))
        _collect_number(allowed_numbers, bucket.get("count"))

    return {
        "tool_name": "get_ar_and_bank_recon_status",
        "entity_id": entity_id,
        "as_of": str(ar.get("as_of") or ""),
        "total_open_ar": open_ar_dec,
        "total_open_ar_idr": format_money(open_ar_dec),
        "total_overdue_ar": overdue_ar_dec,
        "total_overdue_ar_idr": format_money(overdue_ar_dec),
        "open_ar_count": int(ar_sum.get("open_count") or 0),
        "book_cash": book_cash_dec,
        "book_cash_idr": format_money(book_cash_dec),
        "bank_balance": quantize_money(bank_bal_dec) if bank_bal_dec is not None else None,
        "bank_balance_idr": format_money(bank_bal_dec) if bank_bal_dec is not None else None,
        "bank_variance": quantize_money(bank_var_dec) if bank_var_dec is not None else None,
        "bank_variance_idr": format_money(bank_var_dec) if bank_var_dec is not None else None,
        "unmatched_count": int(rec_sum.get("unmatched_count") or 0),
        "source_sha256": digest({"ar": ar_sum, "bank_recon": rec_sum}),
        "allowed_numbers": allowed_numbers,
    }


def get_entity_context_packet(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
    recent_turns: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Mengambil blok konteks bisnis Lapis 1 dan Lapis 2 yang telah disahkan beserta angka kebijakannya."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    packet = build_analytical_context_packet(
        rt.conn,
        company_id=rt.company_id,
        entity_id=entity_id,
        period_id=rt.period_id,
        channel="web",
        recent_turns=recent_turns,
    )
    return {
        "tool_name": "get_entity_context_packet",
        "entity_id": entity_id,
        "period_id": rt.period_id,
        "approved_context": packet.approved_context,
        "approved_context_numbers": list(packet.approved_context_numbers),
        "conversation_summary": packet.conversation_summary,
        "company_context_count": len(packet.company_context_entries),
        "entity_notes_count": len(packet.entity_context_notes),
        "truncated": packet.truncated,
        "source_sha256": digest(
            {
                "entity_id": entity_id,
                "period_id": rt.period_id,
                "approved_context": packet.approved_context,
            }
        ),
        "allowed_numbers": [],
    }


def _require_decimal(raw: Any, field_name: str) -> Decimal:
    dec = _to_decimal_or_none(raw)
    if dec is None:
        raise ValueError(f"Nilai numerik '{field_name}' tidak sah untuk kalkulasi metrik.")
    return dec


def compute_financial_metrics(
    rt: ToolRuntimeContext,
    *,
    operations: list[dict[str, Any]],
) -> dict[str, Any]:
    """Menghitung metrik turunan deterministik berbasis Decimal dan mendaftarkan seluruh angkanya."""
    entity_id = _assert_entity_read_access(rt, rt.entity_id)
    results: list[dict[str, str]] = []
    allowed_numbers: list[str] = []

    for idx, op_spec in enumerate(operations):
        op = str(op_spec.get("op") or "").strip().lower()
        label = str(op_spec.get("label") or f"{op}_{idx + 1}").strip()
        unit = str(op_spec.get("unit") or "").strip()
        value_str = "n.a."

        if op == "delta":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            res = (a - b).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            value_str = format(res, "f")
            _collect_number(allowed_numbers, res)
            unit = unit or "IDR"
        elif op == "growth_pct":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            if b != ZERO_DECIMAL:
                res = (((a - b) / abs(b)) * Decimal(100)).quantize(
                    Decimal("0.01"), rounding=ROUND_HALF_UP
                )
                value_str = format(res, "f")
                _collect_number(allowed_numbers, res)
            unit = unit or "%"
        elif op == "margin_pct":
            num_raw = op_spec.get("numerator") if "numerator" in op_spec else op_spec.get("a")
            den_raw = op_spec.get("denominator") if "denominator" in op_spec else op_spec.get("b")
            numerator = _require_decimal(num_raw, "numerator")
            denominator = _require_decimal(den_raw, "denominator")
            _collect_number(allowed_numbers, numerator)
            _collect_number(allowed_numbers, denominator)
            if denominator != ZERO_DECIMAL:
                res = ((numerator / denominator) * Decimal(100)).quantize(
                    Decimal("0.01"), rounding=ROUND_HALF_UP
                )
                value_str = format(res, "f")
                _collect_number(allowed_numbers, res)
            unit = unit or "%"
        elif op == "ratio":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            if b != ZERO_DECIMAL:
                res = (a / b).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
                value_str = format(res, "f")
                _collect_number(allowed_numbers, res)
            unit = unit or "x"
        elif op == "share_pct":
            part_raw = (
                op_spec.get("part")
                if "part" in op_spec
                else (op_spec.get("numerator") if "numerator" in op_spec else op_spec.get("a"))
            )
            total_raw = (
                op_spec.get("total")
                if "total" in op_spec
                else (op_spec.get("denominator") if "denominator" in op_spec else op_spec.get("b"))
            )
            part = _require_decimal(part_raw, "part")
            total = _require_decimal(total_raw, "total")
            _collect_number(allowed_numbers, part)
            _collect_number(allowed_numbers, total)
            if total != ZERO_DECIMAL:
                res = ((part / total) * Decimal(100)).quantize(
                    Decimal("0.01"), rounding=ROUND_HALF_UP
                )
                value_str = format(res, "f")
                _collect_number(allowed_numbers, res)
            unit = unit or "%"
        elif op == "sum":
            raw_values = op_spec.get("values")
            if raw_values is None:
                raw_values = [op_spec.get("a"), op_spec.get("b")]
            if not isinstance(raw_values, list) or not raw_values:
                raise ValueError("Operasi sum memerlukan daftar values tidak kosong.")
            total_dec = ZERO_DECIMAL
            for item in raw_values:
                d_val = _require_decimal(item, "values")
                _collect_number(allowed_numbers, d_val)
                total_dec += d_val
            res = total_dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            value_str = format(res, "f")
            _collect_number(allowed_numbers, res)
            unit = unit or "IDR"
        elif op == "add":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            res = (a + b).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            value_str = format(res, "f")
            _collect_number(allowed_numbers, res)
            unit = unit or "IDR"
        elif op == "subtract":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            res = (a - b).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            value_str = format(res, "f")
            _collect_number(allowed_numbers, res)
            unit = unit or "IDR"
        elif op == "multiply":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            res = (a * b).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            value_str = format(res, "f")
            _collect_number(allowed_numbers, res)
            unit = unit or "IDR"
        elif op == "divide":
            a = _require_decimal(op_spec.get("a"), "a")
            b = _require_decimal(op_spec.get("b"), "b")
            _collect_number(allowed_numbers, a)
            _collect_number(allowed_numbers, b)
            if b != ZERO_DECIMAL:
                res = (a / b).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
                value_str = format(res, "f")
                _collect_number(allowed_numbers, res)
            unit = unit or "x"
        else:
            raise ValueError(f"Operasi metrik tidak dikenal: {op}")

        results.append({"label": label, "op": op, "value": value_str, "unit": unit})

    return {
        "tool_name": "compute_financial_metrics",
        "entity_id": entity_id,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "results": results,
        "source_sha256": digest(
            {"entity_id": entity_id, "period_id": rt.period_id, "results": results}
        ),
        "allowed_numbers": list(dict.fromkeys(allowed_numbers)),
    }


def _match_metric_row(
    rows: list[dict[str, Any]],
    metric_key: str,
) -> dict[str, Any] | None:
    target = str(metric_key or "").strip().lower()
    if not target:
        return None
    for row in rows:
        if str(row.get("row_key") or "").strip().lower() == target:
            return row
    for row in rows:
        if target in str(row.get("label") or "").strip().lower():
            return row
    return None


def compare_entities_metrics(
    rt: ToolRuntimeContext,
    *,
    entity_ids: list[str],
    metric_keys: list[str] | None = None,
    section_key: str | None = None,
) -> dict[str, Any]:
    """Membandingkan angka Decimal beberapa unit bisnis dengan cek RBAC fail-closed pada tiap entitas."""
    unique_ids: list[str] = []
    for raw_eid in entity_ids:
        clean_eid = str(raw_eid or "").strip()
        if clean_eid and clean_eid not in unique_ids:
            unique_ids.append(clean_eid)
    if len(unique_ids) < 2:
        raise ValueError("Perbandingan entitas memerlukan minimal 2 unit bisnis yang berbeda.")

    # Fail-closed: verifikasi hak baca seluruh entitas sebelum membaca satu pun buku DuckDB.
    for eid in unique_ids:
        _assert_entity_read_access(rt, eid)

    per_entity: dict[str, dict[str, Any]] = {}
    sha_map: dict[str, str] = {}
    allowed_numbers: list[str] = []
    for eid in unique_ids:
        summary = get_financial_statement_summary(
            rt, target_entity_id=eid, section_key=section_key
        )
        per_entity[eid] = summary
        sha_map[eid] = summary["source_sha256"]
        allowed_numbers.extend(summary["allowed_numbers"])

    base_eid = unique_ids[0]
    base_rows = list(per_entity[base_eid]["rows"])
    if metric_keys:
        selected_pairs: list[tuple[str, dict[str, Any]]] = []
        for mk in metric_keys:
            matched = _match_metric_row(base_rows, mk)
            if matched is not None:
                selected_pairs.append((str(matched["row_key"]), matched))
    else:
        preferred = ("pendapatan", "laba kotor", "laba bersih", "ebit")
        chosen: list[dict[str, Any]] = []
        for kw in preferred:
            hit = _match_metric_row(base_rows, kw)
            if hit is not None and hit not in chosen:
                chosen.append(hit)
        if not chosen:
            chosen = base_rows[:4]
        selected_pairs = [(str(r["row_key"]), r) for r in chosen[:4]]

    calc_ops: list[dict[str, Any]] = []
    comparison_meta: list[dict[str, Any]] = []
    for row_key, base_row in selected_pairs:
        for other_eid in unique_ids[1:]:
            other_row = _match_metric_row(list(per_entity[other_eid]["rows"]), row_key)
            if other_row is None:
                continue
            label = str(base_row["label"])
            base_val = base_row["value"]
            other_val = other_row["value"]
            delta_label = f"delta:{row_key}:{base_eid}:{other_eid}"
            pct_label = f"pct:{row_key}:{base_eid}:{other_eid}"
            calc_ops.append({"op": "delta", "label": delta_label, "a": base_val, "b": other_val})
            calc_ops.append({"op": "growth_pct", "label": pct_label, "a": base_val, "b": other_val})
            comparison_meta.append(
                {
                    "row_key": row_key,
                    "metric_label": label,
                    "unit": str(base_row["unit"]),
                    "base_entity_id": base_eid,
                    "compare_entity_id": other_eid,
                    "base_value": format(base_val, "f"),
                    "compare_value": format(other_val, "f"),
                    "delta_key": delta_label,
                    "pct_key": pct_label,
                }
            )

    calc_by_label: dict[str, str] = {}
    if calc_ops:
        calc_res = compute_financial_metrics(rt, operations=calc_ops)
        allowed_numbers.extend(calc_res["allowed_numbers"])
        calc_by_label = {item["label"]: item["value"] for item in calc_res["results"]}

    comparisons = [
        {
            "row_key": meta["row_key"],
            "metric_label": meta["metric_label"],
            "unit": meta["unit"],
            "base_entity_id": meta["base_entity_id"],
            "compare_entity_id": meta["compare_entity_id"],
            "base_value": meta["base_value"],
            "compare_value": meta["compare_value"],
            "delta": calc_by_label.get(meta["delta_key"], "n.a."),
            "delta_pct": calc_by_label.get(meta["pct_key"], "n.a."),
        }
        for meta in comparison_meta
    ]
    return {
        "tool_name": "compare_entities_metrics",
        "entity_ids": unique_ids,
        "cycle": rt.cycle,
        "period_id": rt.period_id,
        "comparisons": comparisons,
        "source_sha256": digest({"entities": sha_map, "comparisons": comparisons}),
        "allowed_numbers": list(dict.fromkeys(allowed_numbers)),
    }


def _previous_period_ids(end_period_id: str, months: int) -> list[str]:
    year_str, month_str = end_period_id.split("-", 1)
    year = int(year_str)
    month = int(month_str)
    periods: list[str] = []
    for offset in range(months - 1, -1, -1):
        total = year * 12 + (month - 1) - offset
        y = total // 12
        m = (total % 12) + 1
        periods.append(f"{y:04d}-{m:02d}")
    return periods


def _available_actual_periods(db_path: Path, company_id: str, entity_id: str) -> set[str]:
    from web.backend.services.duckdb_sync_worker import duckdb_read_guard

    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as dconn:
        if entity_id == company_id:
            rows = dconn.execute(
                """
                SELECT DISTINCT f.period_id
                FROM fact_ledger_monthly f
                JOIN dim_entity e USING (entity_id)
                WHERE e.company_id = ? AND f.basis_type = 'actual'
                """,
                [company_id],
            ).fetchall()
        else:
            rows = dconn.execute(
                """
                SELECT DISTINCT f.period_id
                FROM fact_ledger_monthly f
                JOIN dim_entity e USING (entity_id)
                WHERE e.company_id = ? AND f.entity_id = ? AND f.basis_type = 'actual'
                """,
                [company_id, entity_id],
            ).fetchall()
    return {str(r[0]) for r in rows}


def get_multi_period_trend(
    rt: ToolRuntimeContext,
    *,
    target_entity_id: str | None = None,
    metric_key: str | None = None,
    months: int = 6,
) -> dict[str, Any]:
    """Menarik deret waktu bulanan Decimal (3 sampai 12 bulan) beserta pertumbuhan dan rata-rata."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    month_count = int(months)
    if not (3 <= month_count <= 12):
        raise ValueError("Rentang tren multi-periode harus antara 3 sampai 12 bulan.")

    candidates = _previous_period_ids(rt.period_id, month_count)
    available = _available_actual_periods(rt.db_path, rt.company_id, entity_id)
    selected_periods = [p for p in candidates if p in available]
    if not selected_periods:
        raise ValueError("Belum ada data aktual bulanan untuk rentang tren yang diminta.")

    changes = load_scope_approved_corrections(
        rt.conn, rt.root, rt.company_id, entity_id, selected_periods[-1]
    )
    series: list[dict[str, str]] = []
    allowed_numbers: list[str] = []
    resolved_key = str(metric_key or "pendapatan")
    resolved_label = ""
    unit = "IDR"

    with adjusted_book(rt.db_path, rt.company_id, changes) as (snap_path, _sha, _):
        for pid in selected_periods:
            report = calculate(rt.root, snap_path, rt.company_id, entity_id, "monthly", pid)
            all_rows: list[dict[str, Any]] = []
            for sec in report.get("sections", []):
                sec_key = str(sec.get("key") or "")
                for row in sec.get("rows", []):
                    all_rows.append(
                        {
                            "section_key": sec_key,
                            "row_key": str(row.get("key") or ""),
                            "label": str(row.get("label") or ""),
                            "unit": str(row.get("unit") or "IDR"),
                            "value": _to_decimal_or_none(row.get("value")),
                        }
                    )
            hit = _match_metric_row(all_rows, metric_key or "pendapatan")
            if hit is None or hit["value"] is None:
                continue
            val_dec = quantize_money(hit["value"])
            resolved_key = hit["row_key"] or resolved_key
            resolved_label = hit["label"] or resolved_label
            unit = hit["unit"] or unit
            series.append({"period_id": pid, "value": format(val_dec, "f"), "unit": unit})
            _collect_number(allowed_numbers, val_dec)

    if not series:
        raise ValueError("Metrik tren yang diminta tidak ditemukan pada data historis.")

    start_val = series[0]["value"]
    end_val = series[-1]["value"]
    calc_res = compute_financial_metrics(
        rt,
        operations=[
            {"op": "delta", "label": "growth_delta", "a": end_val, "b": start_val},
            {"op": "growth_pct", "label": "growth_pct", "a": end_val, "b": start_val},
            {"op": "sum", "label": "total", "values": [pt["value"] for pt in series]},
        ],
    )
    allowed_numbers.extend(calc_res["allowed_numbers"])
    calc_map = {item["label"]: item["value"] for item in calc_res["results"]}
    total_dec = Decimal(calc_map["total"])
    avg_dec = (total_dec / Decimal(len(series))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    _collect_number(allowed_numbers, avg_dec)

    return {
        "tool_name": "get_multi_period_trend",
        "entity_id": entity_id,
        "metric_key": resolved_key,
        "metric_label": resolved_label or resolved_key,
        "months_requested": month_count,
        "months_found": len(series),
        "series": series,
        "start_value": start_val,
        "end_value": end_val,
        "average_value": format(avg_dec, "f"),
        "growth_delta": calc_map["growth_delta"],
        "growth_pct": calc_map["growth_pct"],
        "source_sha256": digest(
            {"entity_id": entity_id, "metric_key": resolved_key, "series": series}
        ),
        "allowed_numbers": list(dict.fromkeys(allowed_numbers)),
    }


def _operator_readable_entity_ids(rt: ToolRuntimeContext) -> list[str]:
    candidates: set[str] = {rt.entity_id}
    for scope in rt.operator.scopes:
        if scope.company_id != rt.company_id or scope.is_group_scope:
            continue
        if "read" in scope.permissions and scope.entity_id != "*":
            candidates.add(scope.entity_id)
    try:
        profiles = load_entity_profiles(rt.root, rt.company_id)
    except (OSError, ValueError):
        profiles = {}
    for eid in profiles:
        if rt.operator.has_permission(rt.company_id, eid, "read"):
            candidates.add(eid)
    return sorted(eid for eid in candidates if rt.operator.has_permission(rt.company_id, eid, "read"))


def search_company_knowledge(
    rt: ToolRuntimeContext,
    *,
    query: str,
    top_k: int = 4,
) -> dict[str, Any]:
    """Mencari dokumen SOP, kebijakan, target KPI, dan notulen via Hybrid RAG berpagar Pre-Retrieval RBAC."""
    _assert_entity_read_access(rt, rt.entity_id)
    allowed_ids = _operator_readable_entity_ids(rt)
    hits = search_company_knowledge_hybrid(
        rt.conn,
        company_id=rt.company_id,
        allowed_entity_ids=allowed_ids,
        query=query,
        top_k=max(1, min(int(top_k), 8)),
    )
    return {
        "tool_name": "search_company_knowledge",
        "query": str(query or "").strip(),
        "allowed_entity_ids": allowed_ids,
        "results": hits,
        "source_sha256": digest(
            {
                "query": str(query or "").strip(),
                "chunks": [h["content_sha256"] for h in hits],
            }
        ),
        "allowed_numbers": [],
    }


class FinancialStatementSummaryArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None
    section_key: str | None = None


class VarianceFindingsArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None
    section_key: str | None = None


class AccountDrilldownLinesArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    account_key: str
    target_entity_id: str | None = None


class CashAndPayablesStatusArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None


class ArAndBankReconStatusArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None


class EntityContextPacketArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None


class ComputeMetricOpInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    op: Literal[
        "delta",
        "growth_pct",
        "margin_pct",
        "ratio",
        "share_pct",
        "sum",
        "add",
        "subtract",
        "multiply",
        "divide",
    ]
    label: str | None = None
    unit: str | None = None
    a: str | int | float | None = None
    b: str | int | float | None = None
    numerator: str | int | float | None = None
    denominator: str | int | float | None = None
    part: str | int | float | None = None
    total: str | int | float | None = None
    values: list[str | int | float] | None = None


class ComputeFinancialMetricsArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    operations: list[ComputeMetricOpInput] = Field(min_length=1, max_length=12)


class CompareEntitiesMetricsArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    entity_ids: list[str] = Field(min_length=2, max_length=10)
    metric_keys: list[str] | None = None
    section_key: str | None = None


class MultiPeriodTrendArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    target_entity_id: str | None = None
    metric_key: str | None = None
    months: int = Field(default=6, ge=3, le=12)


class SearchCompanyKnowledgeArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(min_length=2, max_length=400)
    top_k: int = Field(default=4, ge=1, le=8)


TOOL_ARG_MODELS: dict[str, type[BaseModel]] = {
    "get_financial_statement_summary": FinancialStatementSummaryArgs,
    "get_variance_findings": VarianceFindingsArgs,
    "get_account_drilldown_lines": AccountDrilldownLinesArgs,
    "get_cash_and_payables_status": CashAndPayablesStatusArgs,
    "get_ar_and_bank_recon_status": ArAndBankReconStatusArgs,
    "get_entity_context_packet": EntityContextPacketArgs,
    "compute_financial_metrics": ComputeFinancialMetricsArgs,
    "compare_entities_metrics": CompareEntitiesMetricsArgs,
    "get_multi_period_trend": MultiPeriodTrendArgs,
    "search_company_knowledge": SearchCompanyKnowledgeArgs,
}

TOOL_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "name": "get_financial_statement_summary",
        "description": (
            "Ambil ringkasan pos utama laporan keuangan Decimal satu entitas beserta selisih anggaran dan periode lalu. "
            "Nilai section_key sah: Ringkasan_Grup, Laba_Rugi, Arus_Kas, Neraca, Pajak, Proyeksi_Kas."
        ),
        "parameters": FinancialStatementSummaryArgs.model_json_schema(),
    },
    {
        "name": "get_variance_findings",
        "description": (
            "Ambil kandidat temuan varians utama dan rekomendasi deterministik untuk satu entitas. "
            "Nilai section_key sah: Ringkasan_Grup, Laba_Rugi, Arus_Kas, Neraca, Pajak, Proyeksi_Kas."
        ),
        "parameters": VarianceFindingsArgs.model_json_schema(),
    },
    {
        "name": "get_account_drilldown_lines",
        "description": "Ambil rincian baris jurnal terekon untuk satu kode akun tertentu (misal GRP-4100 atau GRP-6100).",
        "parameters": AccountDrilldownLinesArgs.model_json_schema(),
    },
    {
        "name": "get_cash_and_payables_status",
        "description": "Ambil posisi kas likuid, batas aman kas 14 hari, runway, dan ringkasan utang pemasok (AP).",
        "parameters": CashAndPayablesStatusArgs.model_json_schema(),
    },
    {
        "name": "get_ar_and_bank_recon_status",
        "description": "Ambil ringkasan umur piutang klien (AR) dan status rekonsiliasi mutasi bank.",
        "parameters": ArAndBankReconStatusArgs.model_json_schema(),
    },
    {
        "name": "get_entity_context_packet",
        "description": "Ambil kebijakan perusahaan Lapis 1 dan catatan konteks unit Lapis 2 yang telah disahkan.",
        "parameters": EntityContextPacketArgs.model_json_schema(),
    },
    {
        "name": "compute_financial_metrics",
        "description": (
            "Hitung operasi turunan dan aritmetika dasar Decimal "
            "(delta, growth_pct, margin_pct, ratio, share_pct, sum, add, subtract, multiply, divide)."
        ),
        "parameters": ComputeFinancialMetricsArgs.model_json_schema(),
    },
    {
        "name": "compare_entities_metrics",
        "description": "Bandingkan metrik Decimal antar beberapa unit bisnis yang berada dalam hak baca pengguna.",
        "parameters": CompareEntitiesMetricsArgs.model_json_schema(),
    },
    {
        "name": "get_multi_period_trend",
        "description": "Ambil tren bulanan Decimal selama 3 sampai 12 bulan beserta rata-rata dan pertumbuhan awal-ke-akhir.",
        "parameters": MultiPeriodTrendArgs.model_json_schema(),
    },
    {
        "name": "search_company_knowledge",
        "description": "Cari potongan dokumen SOP, kebijakan internal, target KPI, notulen, dan kontrak sesuai hak baca RBAC.",
        "parameters": SearchCompanyKnowledgeArgs.model_json_schema(),
    },
)
