"""Tujuh alat baca-saja berbasis Decimal dengan penjaga RBAC server-side untuk graf investigasi."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from engine import ZERO_DECIMAL, format_money, quantize_money
from web.backend.services.ar_and_bank_recon import (
    get_ar_aging,
    get_bank_reconciliation,
)
from web.backend.services.auth import Operator
from web.backend.services.bot_ai.context_builder import build_analytical_context_packet
from web.backend.services.bot_ai.report_formatter import load_scope_approved_corrections
from web.backend.services.common import digest, reporting_data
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


def _to_decimal_or_none(raw: Any) -> Decimal | None:
    if raw is None or isinstance(raw, bool):
        return None
    text = str(raw).strip()
    if not text or text.lower() == "n.a.":
        return None
    try:
        dec = Decimal(text)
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
    raw = analyze_findings(
        report=report,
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
    runway_dec = quantize_money(_to_decimal_or_none(ov_sum.get("runway_days")) or ZERO_DECIMAL)
    open_ap_dec = quantize_money(_to_decimal_or_none(ap_sum.get("total_open_idr")) or ZERO_DECIMAL)
    overdue_ap_dec = quantize_money(_to_decimal_or_none(ap_sum.get("overdue_idr")) or ZERO_DECIMAL)
    due_7d_dec = quantize_money(_to_decimal_or_none(ap_sum.get("due_7d_idr")) or ZERO_DECIMAL)

    allowed_numbers: list[str] = []
    for raw_num in (
        *ov_sum.values(),
        *ap_sum.values(),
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
        "runway_days": runway_dec,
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
) -> dict[str, Any]:
    """Mengambil blok konteks bisnis Lapis 1 dan Lapis 2 yang telah disahkan beserta angka kebijakannya."""
    entity_id = _assert_entity_read_access(rt, target_entity_id or rt.entity_id)
    packet = build_analytical_context_packet(
        rt.conn,
        company_id=rt.company_id,
        entity_id=entity_id,
        period_id=rt.period_id,
        channel="web",
    )
    return {
        "tool_name": "get_entity_context_packet",
        "entity_id": entity_id,
        "period_id": rt.period_id,
        "approved_context": packet.approved_context,
        "approved_context_numbers": list(packet.approved_context_numbers),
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
