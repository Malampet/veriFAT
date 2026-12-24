"""Lanskap keuangan ringkas lintas unit berbasis cache sidik jari data dan isolasi RBAC."""

from __future__ import annotations

import threading
import uuid
from collections import OrderedDict
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any

from engine import format_money, quantize_money
from web.backend.services.ar_and_bank_recon import get_ar_aging
from web.backend.services.bot_ai.graphs.tools import (
    ToolRuntimeContext,
    _to_decimal_or_none,
)
from web.backend.services.bot_ai.report_formatter import load_scope_approved_corrections
from web.backend.services.common import digest, load_entity_profiles
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import calculate
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)

_MAX_CACHE_ENTRIES = 64
_CACHE_LOCK = threading.Lock()
_LANDSCAPE_CACHE: OrderedDict[tuple[Any, ...], LandscapeSnapshotResult] = OrderedDict()


@dataclass(frozen=True)
class LandscapeSnapshotResult:
    text: str
    allowed_numbers: tuple[str, ...]
    source_sha256: str
    entity_ids: tuple[str, ...]
    cache_hit: bool
    fingerprint: str


def invalidate_landscape_cache(company_id: str | None = None) -> None:
    """Menghapus cache lanskap seluruh perusahaan atau satu perusahaan tertentu."""
    with _CACHE_LOCK:
        if company_id is None:
            _LANDSCAPE_CACHE.clear()
            return
        stale_keys = [key for key in _LANDSCAPE_CACHE if key[0] == company_id]
        for key in stale_keys:
            del _LANDSCAPE_CACHE[key]


@contextmanager
def _savepoint(conn: Any) -> Iterator[None]:
    if conn is None:
        yield
        return
    sp_name = f"vft_ls_{uuid.uuid4().hex[:10]}"
    conn.execute(f"SAVEPOINT {sp_name}")
    try:
        yield
    finally:
        conn.execute(f"ROLLBACK TO SAVEPOINT {sp_name}")
        conn.execute(f"RELEASE SAVEPOINT {sp_name}")


def _duckdb_file_stamp(db_path: Any) -> tuple[int, int]:
    try:
        st = db_path.stat()
        return int(st.st_mtime_ns), int(st.st_size)
    except OSError:
        return 0, 0


def _corrections_watermark(conn: Any, company_id: str) -> str:
    if conn is None:
        return ""
    try:
        with _savepoint(conn):
            row = conn.execute(
                """
                SELECT COUNT(*) AS cnt, COALESCE(MAX(id)::text, '') AS max_id
                FROM approved_corrections
                WHERE company_id = %s
                """,
                (company_id,),
            ).fetchone()
        if not row:
            return "0:"
        return f"{row['cnt']}:{row['max_id']}"
    except Exception:  # noqa: BLE001 - watermark fallback aman bila tabel belum tersedia
        return ""


def _add_allowed_num(bucket: list[str], seen: set[str], raw: Any) -> str:
    dec = _to_decimal_or_none(raw)
    if dec is None:
        return "n.a."
    q = quantize_money(dec)
    token = format(q, "f")
    if token not in seen:
        seen.add(token)
        bucket.append(token)
    norm_tok = format(dec.normalize(), "f")
    if norm_tok not in seen:
        seen.add(norm_tok)
        bucket.append(norm_tok)
    return format_money(q)


def _extract_report_summary(report: dict[str, Any]) -> tuple[Any, Any, Any, Any, str]:
    rev_val: Any = None
    ni_val: Any = None
    liab_val: Any = None
    eq_val: Any = None
    for sec in report.get("sections", []):
        sec_key = str(sec.get("key") or "")
        for row in sec.get("rows", []):
            key = str(row.get("key") or "")
            label_low = str(row.get("label") or "").strip().lower()
            if key in ("consolidated_revenue", "GRP-4100") and rev_val is None:
                rev_val = row.get("value")
            elif key in ("consolidated_net_income", "GRP-NI") and ni_val is None:
                ni_val = row.get("value")
            elif sec_key == "Neraca":
                if liab_val is None and (
                    key in ("BS-TL", "consolidated_liabilities", "total_liabilities")
                    or label_low in ("total liabilitas", "total kewajiban", "liabilitas")
                ):
                    liab_val = row.get("value")
                elif eq_val is None and (
                    key in ("BS-EQ", "consolidated_equity", "total_equity")
                    or label_low in ("total ekuitas", "ekuitas")
                ):
                    eq_val = row.get("value")
    status = str(report.get("status") or ("ready" if report.get("ready") else "n.a."))
    return rev_val, ni_val, liab_val, eq_val, status


def build_company_landscape_snapshot(
    rt: ToolRuntimeContext,
    *,
    allowed_entities: list[str],
) -> LandscapeSnapshotResult:
    """Menyusun ringkasan lanskap keuangan lintas unit terisolasi RBAC dengan cache berbasis sidik jari."""
    if rt.company_id != rt.operator.company_id:
        return LandscapeSnapshotResult("", (), digest({"empty": True}), (), False, "")

    permitted_set = {
        str(eid).strip()
        for eid in allowed_entities
        if str(eid).strip() and rt.operator.has_permission(rt.company_id, str(eid).strip(), "read")
    }
    if not permitted_set:
        return LandscapeSnapshotResult("", (), digest({"empty": True}), (), False, "")

    sorted_for_key = tuple(sorted(permitted_set))
    mtime_ns, st_size = _duckdb_file_stamp(rt.db_path)
    watermark = _corrections_watermark(rt.conn, rt.company_id)
    cache_key = (
        rt.company_id,
        rt.cycle,
        rt.period_id,
        sorted_for_key,
        mtime_ns,
        st_size,
        watermark,
    )
    fingerprint = digest(
        {
            "company_id": rt.company_id,
            "cycle": rt.cycle,
            "period_id": rt.period_id,
            "entities": list(sorted_for_key),
            "mtime_ns": mtime_ns,
            "size": st_size,
            "watermark": watermark,
        }
    )

    with _CACHE_LOCK:
        cached = _LANDSCAPE_CACHE.get(cache_key)
        if cached is not None:
            _LANDSCAPE_CACHE.move_to_end(cache_key)
            return LandscapeSnapshotResult(
                text=cached.text,
                allowed_numbers=cached.allowed_numbers,
                source_sha256=cached.source_sha256,
                entity_ids=cached.entity_ids,
                cache_hit=True,
                fingerprint=cached.fingerprint,
            )

    try:
        profiles = load_entity_profiles(rt.root, rt.company_id)
    except (OSError, ValueError):
        profiles = {}

    ordered_entities = sorted(
        permitted_set,
        key=lambda eid: (0 if eid == rt.company_id else 1, eid),
    )
    lines = [f"Lanskap keuangan perusahaan periode {rt.period_id} siklus {rt.cycle}:"]
    allowed_numbers: list[str] = []
    seen_numbers: set[str] = set()

    for eid in ordered_entities:
        label = (
            "Konsolidasi Grup"
            if eid == rt.company_id
            else str((profiles.get(eid) or {}).get("entity_name") or eid)
        )
        try:
            ov = get_monitoring_overview(
                root=rt.root,
                db_path=rt.db_path,
                company_id=rt.company_id,
                entity_id=eid,
            )
            ov_sum = ov.get("summary", {})
        except Exception:  # noqa: BLE001 - fallback ringkasan per entitas tetap aman
            ov_sum = {}

        try:
            with _savepoint(rt.conn):
                pay = get_monitoring_payables(
                    root=rt.root,
                    db_path=rt.db_path,
                    company_id=rt.company_id,
                    entity_id=eid,
                    pg_conn=rt.conn,
                )
            ap_sum = pay.get("summary", {})
        except Exception:  # noqa: BLE001 - fallback ringkasan AP tetap aman
            ap_sum = {}

        try:
            with _savepoint(rt.conn):
                ar = get_ar_aging(
                    rt.conn,
                    rt.root,
                    company_id=rt.company_id,
                    entity_id=eid,
                )
            ar_sum = ar.get("summary", {})
        except Exception:  # noqa: BLE001 - fallback ringkasan AR tetap aman
            ar_sum = {}

        try:
            with _savepoint(rt.conn):
                changes = load_scope_approved_corrections(
                    rt.conn, rt.root, rt.company_id, eid, rt.period_id
                )
            with adjusted_book(rt.db_path, rt.company_id, changes) as (snap_path, _sha, _):
                report = calculate(rt.root, snap_path, rt.company_id, eid, rt.cycle, rt.period_id)
            rev_val, ni_val, liab_val, eq_val, status = _extract_report_summary(report)
        except Exception:  # noqa: BLE001 - fallback ringkasan laporan tetap aman
            rev_val, ni_val, liab_val, eq_val, status = None, None, None, None, "n.a."

        kas_txt = _add_allowed_num(allowed_numbers, seen_numbers, ov_sum.get("liquid_cash_idr"))
        floor_txt = _add_allowed_num(allowed_numbers, seen_numbers, ov_sum.get("cash_floor_14d_idr"))
        runway_txt = _add_allowed_num(allowed_numbers, seen_numbers, ov_sum.get("runway_days"))
        _add_allowed_num(allowed_numbers, seen_numbers, ov_sum.get("peak_daily_burn_idr"))
        ap_txt = _add_allowed_num(allowed_numbers, seen_numbers, ap_sum.get("total_open_idr"))
        overdue_txt = _add_allowed_num(allowed_numbers, seen_numbers, ap_sum.get("overdue_idr"))
        ar_txt = _add_allowed_num(allowed_numbers, seen_numbers, ar_sum.get("total_open_ar_idr"))
        rev_txt = _add_allowed_num(allowed_numbers, seen_numbers, rev_val)
        ni_txt = _add_allowed_num(allowed_numbers, seen_numbers, ni_val)
        liab_txt = _add_allowed_num(allowed_numbers, seen_numbers, liab_val)
        eq_txt = _add_allowed_num(allowed_numbers, seen_numbers, eq_val)

        lines.append(
            f"- [{eid} | {label}] Kas: {kas_txt}, Batas14h: {floor_txt}, "
            f"Runway: {runway_txt} hari, AP: {ap_txt} (lewat tempo {overdue_txt}), "
            f"AR: {ar_txt}, Pendapatan: {rev_txt}, LabaBersih: {ni_txt}, "
            f"Liabilitas: {liab_txt}, Ekuitas: {eq_txt}, Status: {status}"
        )

    text = "\n".join(lines)
    allowed_tuple = tuple(allowed_numbers)
    entity_tuple = tuple(ordered_entities)
    source_sha = digest(
        {
            "fingerprint": fingerprint,
            "entities": list(entity_tuple),
            "text": text,
            "allowed_numbers": list(allowed_tuple),
        }
    )
    result = LandscapeSnapshotResult(
        text=text,
        allowed_numbers=allowed_tuple,
        source_sha256=source_sha,
        entity_ids=entity_tuple,
        cache_hit=False,
        fingerprint=fingerprint,
    )
    with _CACHE_LOCK:
        _LANDSCAPE_CACHE[cache_key] = result
        _LANDSCAPE_CACHE.move_to_end(cache_key)
        while len(_LANDSCAPE_CACHE) > _MAX_CACHE_ENTRIES:
            _LANDSCAPE_CACHE.popitem(last=False)
    return result
