"""Mesin konsolidasi grup lintas unit bisnis deterministik untuk veriFAT_1.

Menjalankan pemetaan bagan akun lokal ke bagan akun konsolidasi grup dengan
kebijakan karantina akun tak terpetakan, eliminasi intercompany 10x10, kontrol
tie-out nol selisih berbasis Decimal, propagasi status PROVISIONAL, serta
pemeringkatan unit bisnis terhadap tolok ukur margin sektor masing-masing.
"""

from __future__ import annotations

import re
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Mapping, Sequence

from . import (
    ZERO_DECIMAL,
    canonical_sha256,
    compute_file_sha256,
    format_money,
    quantize_money,
    quantize_pct,
    to_decimal,
)
from .duckdb_loader import fetch_entity_cash_runway, fetch_entity_monthly_series, open_readonly_connection

PERIOD_MONTH_RE = re.compile(r"^([0-9]{4})-(0[1-9]|1[0-2])$")
ID_SANITIZE_RE = re.compile(r"[^a-z0-9_-]+")


def _utc_now_iso() -> str:
    """Mengembalikan cap waktu UTC dalam format ISO-8601."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sanitize_id(raw_value: str, prefix: str = "id") -> str:
    """Membersihkan pengenal agar memenuhi pola ^[a-z0-9][a-z0-9_-]{1,63}$."""
    cleaned = ID_SANITIZE_RE.sub("_", raw_value.lower()).strip("_-")
    if not cleaned:
        cleaned = f"{prefix}_01"
    if not cleaned[0].isalnum():
        cleaned = f"{prefix}_{cleaned}"
    if len(cleaned) < 2:
        cleaned = f"{cleaned}_0"
    return cleaned[:64]


def _parse_optional_date(value: Any) -> date | None:
    """Mengonversi nilai tanggal ISO opsional menjadi objek date."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value).strip()[:10])


def _period_to_prev_year(period_id: str) -> str | None:
    """Menghitung period_id tepat 12 bulan sebelumnya untuk periode bulanan."""
    match = PERIOD_MONTH_RE.match(period_id.strip())
    if not match:
        return None
    year = int(match.group(1))
    month = int(match.group(2))
    return f"{year - 1:04d}-{month:02d}"


def _period_to_default_date(period_id: str) -> date | None:
    """Menurunkan tanggal awal bulan dari period_id bulanan."""
    match = PERIOD_MONTH_RE.match(period_id.strip())
    if not match:
        return None
    return date.fromisoformat(f"{match.group(1)}-{match.group(2)}-01")


def map_local_accounts_to_group(
    entity_ledger_rows: Sequence[Mapping[str, Any]],
    coa_map: Mapping[str, Any],
    period_date: date | str | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Memetakan baris buku besar lokal unit ke bagan akun konsolidasi grup.

    Baris dengan local_account_code yang belum memiliki pemetaan aktif akan
    dikarantina sesuai kebijakan unmapped_account_policy = quarantine_and_block.
    """
    policy = str(coa_map.get("unmapped_account_policy", "quarantine_and_block"))
    if policy != "quarantine_and_block":
        raise ValueError(
            f"Kebijakan akun tak terpetakan tidak didukung: {policy!r}. "
            "Nilai wajib adalah 'quarantine_and_block'."
        )

    ref_date = _parse_optional_date(period_date)
    mappings_by_local: dict[str, list[Mapping[str, Any]]] = {}
    for entry in coa_map.get("mappings", []):
        code = str(entry["local_account_code"]).strip()
        mappings_by_local.setdefault(code, []).append(entry)

    mapped_rows: list[dict[str, Any]] = []
    unmapped_quarantined: list[dict[str, Any]] = []

    for idx, row in enumerate(entity_ledger_rows):
        local_code = str(row.get("local_account_code", "")).strip()
        row_date = _parse_optional_date(row.get("period_date")) or ref_date
        candidates = mappings_by_local.get(local_code, [])

        matched_entry: Mapping[str, Any] | None = None
        for entry in candidates:
            eff_from = _parse_optional_date(entry.get("effective_from"))
            eff_to = _parse_optional_date(entry.get("effective_to"))
            if row_date is not None and eff_from is not None and row_date < eff_from:
                continue
            if row_date is not None and eff_to is not None and row_date > eff_to:
                continue
            matched_entry = entry
            break

        if matched_entry is None:
            unmapped_quarantined.append(
                {
                    "row_index": idx,
                    "entity_id": str(row.get("entity_id", coa_map.get("entity_id", ""))),
                    "local_account_code": local_code,
                    "amount_decimal": format_money(row.get("amount_decimal", ZERO_DECIMAL)),
                    "reason": (
                        f"Kode akun lokal {local_code or 'KOSONG'} tidak ditemukan pada "
                        f"group_coa_map entitas {coa_map.get('entity_id')}."
                    ),
                }
            )
            continue

        normalized = dict(row)
        normalized["local_account_code"] = local_code
        normalized["group_account_code"] = str(matched_entry["group_account_code"]).strip()
        normalized["group_account_name"] = str(matched_entry["group_account_name"]).strip()
        normalized["statement_category"] = str(matched_entry["statement_category"]).strip()
        normalized["normal_sign"] = str(matched_entry["normal_sign"]).strip()
        normalized["aggregation_rule"] = str(matched_entry["aggregation_rule"]).strip()
        normalized["is_intercompany_eligible"] = bool(matched_entry["is_intercompany_eligible"])
        normalized["amount_decimal"] = quantize_money(row["amount_decimal"])
        mapped_rows.append(normalized)

    return mapped_rows, unmapped_quarantined


def _is_revenue_group_account(group_account_code: str) -> bool:
    """Menentukan apakah kode akun grup termasuk kelompok pendapatan (GRP-4xxx)."""
    return group_account_code.startswith("GRP-4")


def _is_expense_group_account(group_account_code: str, statement_category: str) -> bool:
    """Menentukan apakah kode akun grup termasuk kelompok beban (GRP-5xxx/6xxx/7xxx)."""
    if group_account_code.startswith(("GRP-5", "GRP-6", "GRP-7")):
        return True
    return False


def _compute_entity_period_metrics(
    entity_id: str,
    period_id: str,
    mapped_rows: Sequence[Mapping[str, Any]],
    cash_rows: Sequence[Mapping[str, Any]],
    profile: Mapping[str, Any],
    override_yoy_pct: float | None = None,
) -> tuple[dict[str, Any], list[Mapping[str, Any]]]:
    """Menghitung ringkasan keuangan satu entitas pada periode konsolidasi."""
    period_rows = [
        r
        for r in mapped_rows
        if str(r.get("period_id", period_id)) == period_id
        and str(r.get("basis_type", "actual")) == "actual"
        and str(r.get("comparator_status", "present")) == "present"
    ]

    revenue = ZERO_DECIMAL
    expenses = ZERO_DECIMAL
    ending_cash_from_ledger = ZERO_DECIMAL
    is_provisional = False

    for row in period_rows:
        group_code = str(row["group_account_code"]).strip()
        category = str(row.get("statement_category", "laba_rugi")).strip()
        amount = quantize_money(row["amount_decimal"])
        if bool(row.get("is_provisional", False)):
            is_provisional = True

        if _is_revenue_group_account(group_code):
            revenue = quantize_money(revenue + amount)
        elif _is_expense_group_account(group_code, category):
            expenses = quantize_money(expenses + amount)
        elif group_code == "GRP-1100":
            ending_cash_from_ledger = quantize_money(ending_cash_from_ledger + amount)

    net_profit = quantize_money(revenue - expenses)
    net_margin_pct = (
        quantize_pct((net_profit / revenue) * Decimal("100"))
        if revenue > ZERO_DECIMAL
        else 0.0
    )

    if override_yoy_pct is not None:
        yoy_growth_pct: float | None = quantize_pct(override_yoy_pct)
    else:
        prev_year_period = _period_to_prev_year(period_id)
        if prev_year_period is not None:
            prev_year_rev = ZERO_DECIMAL
            found_prev = False
            for row in mapped_rows:
                if (
                    str(row.get("period_id", "")) == prev_year_period
                    and str(row.get("basis_type", "actual")) == "actual"
                    and str(row.get("comparator_status", "present")) == "present"
                    and _is_revenue_group_account(str(row["group_account_code"]).strip())
                ):
                    prev_year_rev = quantize_money(prev_year_rev + quantize_money(row["amount_decimal"]))
                    found_prev = True
            if found_prev and prev_year_rev > ZERO_DECIMAL:
                yoy_growth_pct = quantize_pct(((revenue - prev_year_rev) / prev_year_rev) * Decimal("100"))
            else:
                yoy_growth_pct = None
        else:
            yoy_growth_pct = None

    if cash_rows:
        ordered_cash = sorted(
            cash_rows,
            key=lambda r: (str(r.get("week_start_date", "")), str(r.get("data_status", ""))),
        )
        latest_cash = ordered_cash[-1]
        ending_cash = quantize_money(latest_cash["closing_balance"])
        peak_burn = max(
            (quantize_money(r.get("peak_daily_burn", ZERO_DECIMAL)) for r in ordered_cash),
            default=ZERO_DECIMAL,
        )
        raw_runway = quantize_money(latest_cash.get("runway_days", ZERO_DECIMAL))
        if raw_runway == ZERO_DECIMAL and peak_burn > ZERO_DECIMAL and ending_cash > ZERO_DECIMAL:
            raw_runway = quantize_money(ending_cash / peak_burn)
        runway_days = float(max(ZERO_DECIMAL, raw_runway).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))
    else:
        ending_cash = ending_cash_from_ledger
        daily_burn = quantize_money(expenses / Decimal("30")) if expenses > ZERO_DECIMAL else ZERO_DECIMAL
        if daily_burn > ZERO_DECIMAL and ending_cash > ZERO_DECIMAL:
            runway_days = float(
                (ending_cash / daily_burn).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
            )
        else:
            runway_days = 0.0

    benchmarks = profile["healthy_margin_benchmarks"]
    sector_min_margin = float(benchmarks["net_margin_min_pct"])

    summary = {
        "entity_id": entity_id,
        "sector": str(profile["sector"]).strip(),
        "is_provisional": is_provisional,
        "revenue": format_money(revenue),
        "net_profit": format_money(net_profit),
        "net_margin_pct": net_margin_pct,
        "sector_net_margin_min_pct": sector_min_margin,
        "yoy_revenue_growth_pct": yoy_growth_pct,
        "ending_cash": format_money(ending_cash),
        "runway_days": max(0.0, runway_days),
    }
    return summary, period_rows


def _sum_intercompany_leg(
    period_rows: Sequence[Mapping[str, Any]],
    group_account_code: str,
    counterparty_entity_id: str,
) -> Decimal:
    """Menjumlahkan saldo akun intercompany untuk pasangan lawan transaksi tertentu."""
    return quantize_money(sum(
        (quantize_money(row["amount_decimal"]) for row in period_rows
         if str(row["group_account_code"]).strip() == group_account_code
         and str(row.get("counterparty_entity_id", "")).strip() == counterparty_entity_id),
        ZERO_DECIMAL,
    ))


def _classify_cash_health_band(runway_days: float, min_cash_runway_days: int) -> str:
    """Mengelompokkan kesehatan kas unit ke pita green, amber, atau red."""
    green_threshold = float(max(30, min_cash_runway_days * 2))
    if runway_days >= green_threshold:
        return "green"
    if runway_days >= float(min_cash_runway_days):
        return "amber"
    return "red"


def run_group_consolidation(
    period_id: str,
    intercompany_rules: Mapping[str, Any],
    unit_driver_profiles: Mapping[str, Mapping[str, Any]],
    coa_maps: Mapping[str, Mapping[str, Any]] | None = None,
    entity_ledgers: Mapping[str, Sequence[Mapping[str, Any]]] | None = None,
    entity_cash_feeds: Mapping[str, Sequence[Mapping[str, Any]]] | None = None,
    entity_yoy_growth_pct: Mapping[str, float | None] | None = None,
    db_path: str | Path | None = None,
    included_entity_ids: Sequence[str] | None = None,
    reported_consolidated_revenue: Decimal | str | int | None = None,
    run_id: str | None = None,
    pdf_export_requested: bool = False,
    generated_at_utc: str | None = None,
    duckdb_snapshot_sha256: str | None = None,
) -> dict[str, Any]:
    """Menjalankan konsolidasi grup lintas unit bisnis dan mengembalikan group-consolidation-bundle/1."""
    if not isinstance(pdf_export_requested, bool):
        raise TypeError("Parameter pdf_export_requested harus bertipe boolean.")

    company_id = str(intercompany_rules["company_id"]).strip()
    scope_entities = list(intercompany_rules["group_scope_entity_ids"])

    resolved_entity_ids = list(dict.fromkeys(scope_entities))
    if included_entity_ids is not None and set(included_entity_ids) != set(scope_entities):
        raise ValueError("Daftar entitas tidak sama dengan cakupan konsolidasi perusahaan.")
    if entity_ledgers and set(entity_ledgers).difference(scope_entities):
        raise ValueError("Buku unit berasal dari luar cakupan konsolidasi.")

    if len(resolved_entity_ids) != len(scope_entities) or len(resolved_entity_ids) > 30:
        raise ValueError("Cakupan grup harus unik dan paling banyak 30 unit.")
    if intercompany_rules.get("currency_code", "IDR") != "IDR" or not PERIOD_MONTH_RE.fullmatch(period_id):
        raise ValueError("Periode atau mata uang laporan grup tidak valid.")
    if len(resolved_entity_ids) < 2:
        raise ValueError(
            "Konsolidasi grup memerlukan minimal 2 entitas bisnis yang termasuk dalam cakupan."
        )

    for entity_id in resolved_entity_ids:
        if entity_id not in unit_driver_profiles:
            raise KeyError(
                f"Profil driver bisnis (unit_driver_profile) tidak ditemukan untuk entitas {entity_id}."
            )

        if coa_maps is not None:
            mapping = coa_maps.get(entity_id)
            if not mapping or mapping.get("company_id", company_id) != company_id or mapping.get("entity_id", entity_id) != entity_id:
                raise ValueError(f"Peta akun {entity_id} tidak sesuai dengan cakupan perusahaan.")
        profile = unit_driver_profiles[entity_id]
        if profile.get("company_id", company_id) != company_id or profile.get("entity_id", entity_id) != entity_id:
            raise ValueError(f"Identitas profil {entity_id} tidak cocok dengan konfigurasi grup.")

    if db_path is not None and entity_ledgers is None:
        connection = open_readonly_connection(db_path)
        try:
            registrations = connection.execute(
                "SELECT entity_id, company_id, currency_code FROM dim_entity WHERE entity_id=ANY(?)", [resolved_entity_ids]
            ).fetchall()
        finally:
            connection.close()
        if any(registered_company != company_id or currency != "IDR" for _, registered_company, currency in registrations):
            raise ValueError("Entitas pada basis data berasal dari perusahaan atau mata uang yang berbeda.")

    period_ref_date = _period_to_default_date(period_id)
    mapped_period_rows_by_entity: dict[str, list[Mapping[str, Any]]] = {}
    entity_summaries: list[dict[str, Any]] = []
    intercompany_mismatches: list[dict[str, Any]] = []
    has_unmapped_coa_block = False
    raw_snapshot_for_hash: dict[str, Any] = {}

    for entity_id in resolved_entity_ids:
        if entity_ledgers is not None and entity_id in entity_ledgers:
            raw_rows = list(entity_ledgers[entity_id])
        elif db_path is not None:
            raw_rows = fetch_entity_monthly_series(db_path, entity_id, basis_type="actual", end_period_id=period_id)
        else:
            raw_rows = []

        if entity_cash_feeds is not None and entity_id in entity_cash_feeds:
            cash_rows = list(entity_cash_feeds[entity_id])
        elif db_path is not None:
            cash_rows = fetch_entity_cash_runway(db_path, entity_id, period_id=period_id)
        else:
            cash_rows = []

        prior_period = _period_to_prev_year(period_id)
        raw_rows = [r for r in raw_rows if str(r.get("period_id", period_id)) in (period_id, prior_period)]
        if any(r.get("entity_id", entity_id) != entity_id or r.get("company_id", company_id) != company_id
               or r.get("currency_code", "IDR") != "IDR" for r in raw_rows):
            raise ValueError(f"Identitas buku besar tidak sesuai untuk {entity_id}.")
        cash_rows = [r for r in cash_rows if str(r.get("period_id", period_id)) == period_id and r.get("data_status", "actual") == "actual"]
        raw_snapshot_for_hash[entity_id] = {"ledger": raw_rows, "cash": cash_rows}

        if coa_maps is not None and entity_id in coa_maps:
            mapped_rows, unmapped_quarantined = map_local_accounts_to_group(
                entity_ledger_rows=raw_rows,
                coa_map=coa_maps[entity_id],
                period_date=period_ref_date,
            )
            if any(raw_rows[q["row_index"]].get("period_id") == prior_period for q in unmapped_quarantined):
                mapped_rows = [r for r in mapped_rows if r.get("period_id", period_id) == period_id]
            unmapped_quarantined = [q for q in unmapped_quarantined
                                    if raw_rows[q["row_index"]].get("period_id", period_id) == period_id]
            if unmapped_quarantined:
                has_unmapped_coa_block = True
                unmapped_total = ZERO_DECIMAL
                unmapped_codes: list[str] = []
                for q in unmapped_quarantined:
                    unmapped_total = quantize_money(
                        unmapped_total + abs(quantize_money(q["amount_decimal"]))
                    )
                    code = str(q.get("local_account_code", ""))
                    if code and code not in unmapped_codes:
                        unmapped_codes.append(code)
                intercompany_mismatches.append(
                    {
                        "rule_id": _sanitize_id(f"coa_unmapped_{entity_id}", prefix="coa"),
                        "seller_entity_id": entity_id,
                        "buyer_entity_id": entity_id,
                        "mismatch_amount": format_money(unmapped_total),
                        "reason": (
                            f"Akun lokal tak terpetakan ({', '.join(unmapped_codes[:5])}) "
                            "dikarantina dan memblokir publikasi konsolidasi."
                        )[:240],
                    }
                )
        else:
            mapped_rows = [dict(r) for r in raw_rows]

        override_yoy = (
            entity_yoy_growth_pct.get(entity_id)
            if entity_yoy_growth_pct is not None
            else None
        )
        summary, period_rows = _compute_entity_period_metrics(
            entity_id=entity_id,
            period_id=period_id,
            mapped_rows=mapped_rows,
            cash_rows=cash_rows,
            profile=unit_driver_profiles[entity_id],
            override_yoy_pct=override_yoy,
        )
        incomplete_book = any(r.get("period_id", period_id) == period_id and r.get("basis_type", "actual") == "actual"
                              and r.get("comparator_status", "present") != "present" for r in raw_rows)
        has_income_book = any(str(r["group_account_code"]).startswith(("GRP-4", "GRP-5", "GRP-6", "GRP-7"))
                              for r in period_rows)
        if not has_income_book or incomplete_book:
            summary["is_provisional"] = True
            intercompany_mismatches.append({
                "rule_id": _sanitize_id(f"missing_{entity_id}"),
                "seller_entity_id": entity_id, "buyer_entity_id": entity_id,
                "mismatch_amount": "0.00",
                "reason": f"Buku aktual {entity_id} periode {period_id} belum lengkap.",
            })
        entity_summaries.append(summary)
        mapped_period_rows_by_entity[entity_id] = period_rows

    used_rule_ids = set()
    used_legs: set[tuple[str, str, str]] = set()
    intercompany_eliminations: list[dict[str, Any]] = []
    total_eliminated_revenue = ZERO_DECIMAL

    for rule in intercompany_rules.get("rules", []):
        if not bool(rule.get("is_active", True)):
            continue
        seller_id = str(rule["seller_entity_id"]).strip()
        buyer_id = str(rule["buyer_entity_id"]).strip()
        if seller_id not in mapped_period_rows_by_entity or buyer_id not in mapped_period_rows_by_entity:
            raise ValueError(f"Aturan {rule['rule_id']} memuat unit di luar cakupan.")
        if seller_id == buyer_id:
            raise ValueError(
                f"Aturan intercompany {rule['rule_id']} tidak valid karena penjual dan pembeli sama ({seller_id})."
            )

        seller_acc = str(rule["seller_group_account"]).strip()
        buyer_acc = str(rule["buyer_group_account"]).strip()
        elim_type = str(rule["elim_type"]).strip()
        rule_id = str(rule["rule_id"]).strip()

        legs = {(seller_id, seller_acc, buyer_id), (buyer_id, buyer_acc, seller_id)}
        if rule_id in used_rule_ids:
            raise ValueError(f"ID aturan aktif {rule_id} digunakan lebih dari sekali.")
        used_rule_ids.add(rule_id)
        if used_legs.intersection(legs):
            raise ValueError(f"Aturan {rule_id} memakai pasangan akun yang sudah digunakan.")
        used_legs.update(legs)
        seller_amount = _sum_intercompany_leg(
            mapped_period_rows_by_entity[seller_id],
            group_account_code=seller_acc,
            counterparty_entity_id=buyer_id,
        )
        buyer_amount = _sum_intercompany_leg(
            mapped_period_rows_by_entity[buyer_id],
            group_account_code=buyer_acc,
            counterparty_entity_id=seller_id,
        )

        if seller_amount == ZERO_DECIMAL and buyer_amount == ZERO_DECIMAL:
            continue

        mismatch_amount = quantize_money(abs(seller_amount - buyer_amount))
        if mismatch_amount == ZERO_DECIMAL:
            elim_status = "matched"
            eliminated_amount = seller_amount
        else:
            elim_status = "mismatch_blocked"
            eliminated_amount = ZERO_DECIMAL
            intercompany_mismatches.append(
                {
                    "rule_id": rule_id,
                    "seller_entity_id": seller_id,
                    "buyer_entity_id": buyer_id,
                    "mismatch_amount": format_money(mismatch_amount),
                    "reason": (
                        f"Pasangan intercompany berbeda {format_money(mismatch_amount)} (penjual={format_money(seller_amount)}, "
                        f"pembeli={format_money(buyer_amount)})."
                    )[:240],
                }
            )

        intercompany_eliminations.append(
            {
                "rule_id": rule_id,
                "elim_type": elim_type,
                "seller_entity_id": seller_id,
                "buyer_entity_id": buyer_id,
                "seller_group_account": seller_acc,
                "buyer_group_account": buyer_acc,
                "seller_amount": format_money(seller_amount),
                "buyer_amount": format_money(buyer_amount),
                "eliminated_amount": format_money(eliminated_amount),
                "mismatch_amount": format_money(mismatch_amount),
                "elim_status": elim_status,
            }
        )

        if (
            elim_status in ("matched", "waived_within_tolerance")
            and _is_revenue_group_account(seller_acc)
        ):
            total_eliminated_revenue = quantize_money(total_eliminated_revenue + eliminated_amount)

    # Kontrol wajib tie_out_check: SUM(Unit) - Eliminasi = Konsolidasi
    sum_entities_revenue = ZERO_DECIMAL
    for summary in entity_summaries:
        sum_entities_revenue = quantize_money(
            sum_entities_revenue + quantize_money(summary["revenue"])
        )

    expected_consolidated_revenue = quantize_money(sum_entities_revenue - total_eliminated_revenue)
    if reported_consolidated_revenue is not None:
        consolidated_revenue = quantize_money(reported_consolidated_revenue)
    else:
        consolidated_revenue = expected_consolidated_revenue

    revenue_tie_out_diff = quantize_money(expected_consolidated_revenue - consolidated_revenue)
    tie_out_passed = (
        revenue_tie_out_diff == ZERO_DECIMAL
        and len(intercompany_mismatches) == 0
        and not has_unmapped_coa_block
    )

    # Propagasi status PROVISIONAL dan status konsolidasi grup
    provisional_entities = [
        summary["entity_id"]
        for summary in entity_summaries
        if bool(summary["is_provisional"])
    ]

    if not tie_out_passed:
        consolidation_status = "blocked_mismatch"
    elif provisional_entities:
        consolidation_status = "provisional_open_disclosure"
    else:
        consolidation_status = "final"

    # Papan peringkat unit terhadap tolok ukur margin sehat sektor
    ranking_rows: list[dict[str, Any]] = []
    for summary in entity_summaries:
        entity_id = summary["entity_id"]
        net_margin_dec = to_decimal(summary["net_margin_pct"], "net_margin_pct")
        benchmark_dec = to_decimal(
            summary["sector_net_margin_min_pct"],
            "sector_net_margin_min_pct",
        )
        margin_vs_benchmark_pp = quantize_pct(net_margin_dec - benchmark_dec)
        min_runway = int(
            unit_driver_profiles[entity_id]["healthy_margin_benchmarks"]["min_cash_runway_days"]
        )
        cash_band = _classify_cash_health_band(float(summary["runway_days"]), min_runway)

        ranking_rows.append(
            {
                "entity_id": entity_id,
                "sector": summary["sector"],
                "net_margin_pct": summary["net_margin_pct"],
                "margin_vs_sector_benchmark_pp": margin_vs_benchmark_pp,
                "runway_days": summary["runway_days"],
                "cash_health_band": cash_band,
            }
        )

    ranking_rows.sort(
        key=lambda item: (
            -item["margin_vs_sector_benchmark_pp"],
            -item["net_margin_pct"],
            -item["runway_days"],
            item["entity_id"],
        )
    )
    unit_rankings = [
        {
            "rank": idx,
            "entity_id": item["entity_id"],
            "sector": item["sector"],
            "net_margin_pct": item["net_margin_pct"],
            "margin_vs_sector_benchmark_pp": item["margin_vs_sector_benchmark_pp"],
            "runway_days": item["runway_days"],
            "cash_health_band": item["cash_health_band"],
        }
        for idx, item in enumerate(ranking_rows, start=1)
    ]

    if duckdb_snapshot_sha256 is not None:
        resolved_snapshot_sha = duckdb_snapshot_sha256
    elif db_path is not None and Path(db_path).exists():
        resolved_snapshot_sha = compute_file_sha256(db_path)
    else:
        resolved_snapshot_sha = canonical_sha256(raw_snapshot_for_hash, exclude_key=None)

    resolved_run_id = _sanitize_id(
        run_id or f"cons_{company_id}_{period_id.replace('-', '')}_001",
        prefix="cons",
    )

    bundle: dict[str, Any] = {
        "schema_version": "group-consolidation-bundle/1",
        "run_id": resolved_run_id,
        "company_id": company_id,
        "period_id": period_id,
        "generated_at_utc": generated_at_utc or _utc_now_iso(),
        "duckdb_snapshot_sha256": resolved_snapshot_sha,
        "pdf_export_requested": pdf_export_requested,
        "included_entity_ids": resolved_entity_ids,
        "provisional_entities": provisional_entities,
        "consolidation_status": consolidation_status,
        "entity_summaries": entity_summaries,
        "intercompany_eliminations": intercompany_eliminations,
        "intercompany_mismatches": intercompany_mismatches,
        "tie_out_check": {
            "formula": "sum_entities_minus_eliminations_equals_consolidated",
            "sum_entities_revenue": format_money(sum_entities_revenue),
            "total_eliminated_revenue": format_money(total_eliminated_revenue),
            "consolidated_revenue": format_money(consolidated_revenue),
            "revenue_tie_out_diff": format_money(revenue_tie_out_diff),
            "passed": tie_out_passed,
        },
        "unit_rankings": unit_rankings,
        "bundle_sha256": "0" * 64,
    }
    bundle["bundle_sha256"] = canonical_sha256(bundle, exclude_key="bundle_sha256")
    return bundle
