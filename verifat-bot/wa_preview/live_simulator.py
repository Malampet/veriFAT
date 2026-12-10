"""Penyedia data uji coba lokal deterministik (khusus mode -Book live, status prototype)."""
from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
import logging
import os
from pathlib import Path
import random
from typing import Any

from .business_examples import COMPANY, UNITS, cash_values, check_amounts
from .credit_purchases import CATEGORIES, validate_credit_purchases
from .sources import index_sources

LOG = logging.getLogger(__name__)
START_DATE = date(2026, 1, 1)

_UNIT_PROFILES: dict[str, dict[str, Any]] = {
    "bu_01_fnb": {
        "opening": Decimal("920000000.00"),
        "base_in": Decimal("38000000.00"),
        "base_out": Decimal("28500000.00"),
        "weekend_boost": Decimal("1.28"),
        "spike_weekdays": (2, 5),  # Rabu & Sabtu -> lonjakan kas keluar >20%
        "price_weekdays": (1, 4),  # Selasa & Jumat -> kenaikan harga bahan baku >5%
        "suppliers": (
            ("CV Pangan Sejahtera", "Minyak Goreng Sawit"),
            ("UD Ternak Nusantara", "Daging Ayam Segar"),
            ("PT Agro Beras Mandiri", "Beras Premium"),
        ),
        "term_days": 14,
    },
    "bu_02_retail": {
        "opening": Decimal("1450000000.00"),
        "base_in": Decimal("62000000.00"),
        "base_out": Decimal("49000000.00"),
        "weekend_boost": Decimal("1.18"),
        "spike_weekdays": (0, 3),  # Senin & Kamis
        "price_weekdays": (3,),  # Kamis
        "suppliers": (
            ("PT Distribusi Grosir Prima", "Stok Produk Harian"),
            ("CV Kemasan Ritel Jaya", "Kemasan Karton"),
            ("UD Minuman Nusantara", "Minuman Kemasan"),
        ),
        "term_days": 21,
    },
    "bu_03_services": {
        "opening": Decimal("680000000.00"),
        "base_in": Decimal("24000000.00"),
        "base_out": Decimal("16500000.00"),
        "weekend_boost": Decimal("0.55"),
        "spike_weekdays": (),
        "price_weekdays": (),
        "suppliers": (
            ("CV Solusi Perkantoran", "Perlengkapan Proyek"),
            ("PT Lisensi Perangkat Lunak", "Lisensi Kerja Tim"),
        ),
        "term_days": 14,
    },
}

_PRICE_CATALOG: dict[str, tuple[dict[str, Any], ...]] = {
    "bu_01_fnb": (
        {"item": "Minyak Goreng Sawit", "satuan": "liter", "base": 16500, "pct": Decimal("10.3"), "impact": 680000},
        {"item": "Daging Ayam Segar", "satuan": "kg", "base": 35000, "pct": Decimal("7.1"), "impact": 500000},
    ),
    "bu_02_retail": (
        {"item": "Kemasan Karton", "satuan": "pak", "base": 42000, "pct": Decimal("8.3"), "impact": 420000},
    ),
}


def _rng_for(unit: str, day: date, salt: str = "") -> random.Random:
    digest = hashlib.sha256(f"{unit}|{day.isoformat()}|{salt}".encode("utf-8")).digest()
    return random.Random(int.from_bytes(digest[:8], "big"))


def _q2(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _money_str(val: Decimal) -> str:
    return f"{_q2(val):.2f}"


class DummyTrialCatalogProvider:
    """Penyedia buku uji hidup deterministik (2026-01-01 s.d. hari ini) khusus mode -Book live."""

    source_kind = "dummy_trial"

    def __init__(self, storage_path: Path | str, *, start_date: date = START_DATE) -> None:
        self.storage_path = Path(storage_path)
        self.start_date = start_date
        self._state: dict[str, Any] | None = None
        self._cached_catalog: dict[Any, Any] = {}

    @property
    def last_synced_date(self) -> date | None:
        if self._state and self._state.get("last_synced_date"):
            return date.fromisoformat(str(self._state["last_synced_date"]))
        return None

    def _empty_state(self) -> dict[str, Any]:
        return {
            "schema_version": "dummy-trial-ledger/1",
            "status": "prototype",
            "start_date": self.start_date.isoformat(),
            "last_synced_date": None,
            "daily": {unit: {} for unit in UNITS},
            "price_rises": {unit: {} for unit in UNITS},
        }

    def _load_state(self) -> dict[str, Any]:
        if self._state is not None:
            return self._state
        if not self.storage_path.exists():
            self._state = self._empty_state()
            return self._state
        try:
            raw = json.loads(self.storage_path.read_text(encoding="utf-8"))
            if (
                isinstance(raw, dict)
                and raw.get("schema_version") == "dummy-trial-ledger/1"
                and raw.get("start_date") == self.start_date.isoformat()
                and isinstance(raw.get("daily"), dict)
            ):
                self._state = raw
                return self._state
            raise ValueError("Struktur berkas ledger uji tidak sesuai.")
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            LOG.warning("Berkas buku uji hidup rusak (%s); membangun ulang dari %s.", type(exc).__name__, self.start_date)
            corrupt_path = self.storage_path.with_suffix(self.storage_path.suffix + ".corrupt")
            try:
                os.replace(self.storage_path, corrupt_path)
            except OSError:
                pass
            self._state = self._empty_state()
            return self._state

    def _save_state_atomic(self, state: dict[str, Any]) -> None:
        self.storage_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self.storage_path.with_suffix(self.storage_path.suffix + ".tmp")
        tmp_path.write_text(json.dumps(state, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        os.replace(tmp_path, self.storage_path)

    def _generate_day(self, unit: str, day: date, opening: Decimal) -> tuple[dict[str, str], list[dict[str, Any]]]:
        prof = _UNIT_PROFILES[unit]
        rng = _rng_for(unit, day, "cash")
        weekday = day.weekday()
        factor = prof["weekend_boost"] if weekday >= 5 else Decimal("1.00")
        in_jitter = Decimal(str(round(rng.uniform(0.88, 1.15), 3)))
        out_jitter = Decimal(str(round(rng.uniform(0.90, 1.08), 3)))

        cash_in = _q2(prof["base_in"] * factor * in_jitter)
        cash_out = _q2(prof["base_out"] * factor * out_jitter)

        # Anomali berkala otomatis: lonjakan kas keluar >25% pada hari tertentu agar cash_floor_warning terpicu.
        if weekday in prof["spike_weekdays"] and (day.toordinal() % 2 == 0 or day.day % 3 == 0):
            cash_out = _q2(cash_out * Decimal("1.36"))

        vals = cash_values(opening, cash_in, cash_out)
        daily_rec = {k: _money_str(v) for k, v in vals.items()}

        rises: list[dict[str, Any]] = []
        if weekday in prof["price_weekdays"] and unit in _PRICE_CATALOG:
            prev_day = day - timedelta(days=3)
            prev_label = prev_day.strftime("%d %b %Y")
            for spec in _PRICE_CATALOG[unit]:
                base_p = Decimal(str(spec["base"]))
                curr_p = _q2(base_p * (Decimal("1") + spec["pct"] / Decimal("100")))
                rises.append(
                    {
                        "item": spec["item"],
                        "satuan": spec["satuan"],
                        "price_prev": int(base_p),
                        "price_today": int(curr_p),
                        "prev_label": prev_label,
                        "daily_cost_impact": int(spec["impact"]),
                    }
                )
        return daily_rec, rises

    def sync_until(self, target_date: date) -> bool:
        if target_date < self.start_date:
            raise ValueError(f"Tanggal target {target_date} lebih awal dari tanggal mulai {self.start_date}.")
        state = self._load_state()
        last_str = state.get("last_synced_date")
        if last_str is not None and date.fromisoformat(str(last_str)) >= target_date:
            if not self._cached_catalog:
                self._cached_catalog = self._compile_catalog(state, date.fromisoformat(str(last_str)))
            return False

        cursor = self.start_date if last_str is None else date.fromisoformat(str(last_str)) + timedelta(days=1)
        while cursor <= target_date:
            iso = cursor.isoformat()
            prev_iso = (cursor - timedelta(days=1)).isoformat()
            for unit, prof in _UNIT_PROFILES.items():
                unit_days = state["daily"].setdefault(unit, {})
                prev_rec = unit_days.get(prev_iso)
                opening = Decimal(prev_rec["closing_balance"]) if prev_rec else prof["opening"]
                daily_rec, rises = self._generate_day(unit, cursor, opening)
                unit_days[iso] = daily_rec
                if rises:
                    state.setdefault("price_rises", {}).setdefault(unit, {})[iso] = rises
            cursor += timedelta(days=1)

        state["last_synced_date"] = target_date.isoformat()
        self._save_state_atomic(state)
        self._state = state
        self._cached_catalog = self._compile_catalog(state, target_date)
        return True

    def _build_rolling_credit_purchases(
        self,
        as_of: date,
        daily_cash_out: dict[tuple[str, str], Decimal],
        weekly_cash_out: dict[tuple[str, date, date], Decimal],
    ) -> dict[str, tuple[dict[str, Any], ...]]:
        records: list[dict[str, Any]] = []
        for unit, prof in _UNIT_PROFILES.items():
            suppliers = prof["suppliers"]
            term = int(prof["term_days"])
            # 1 faktur lewat tempo (3 hari), 1 faktur jatuh tempo mendesak (3 hari lagi), 1 faktur aman (10 hari lagi)
            offsets = (
                (term + 3, "open", "OVD"),
                (max(1, term - 3), "open", "URG"),
                (max(1, term - 10), "open", "FUT"),
            )
            for idx, (days_ago, status, tag) in enumerate(offsets):
                p_date = as_of - timedelta(days=days_ago)
                if p_date < self.start_date:
                    continue
                due_date = p_date + timedelta(days=term)
                sup_name, item_name = suppliers[idx % len(suppliers)]
                rng = _rng_for(unit, p_date, f"ap-{tag}")
                amt = _q2(Decimal(str(rng.randint(12, 38) * 1_000_000)))
                records.append(
                    {
                        "invoice_id": f"INV-{unit[:5].upper()}-{p_date.strftime('%Y%m%d')}-{tag}",
                        "company_id": COMPANY,
                        "entity_id": unit,
                        "entity_name": UNITS[unit],
                        "purchase_date": p_date.isoformat(),
                        "supplier_name": sup_name,
                        "item_category": CATEGORIES[unit],
                        "item_name": item_name,
                        "amount": _money_str(amt),
                        "term_days": term,
                        "due_date": due_date.isoformat(),
                        "status": status,
                        "paid_date": "",
                    }
                )
        return validate_credit_purchases(
            records,
            as_of=as_of,
            daily_cash_out=daily_cash_out,
            weekly_cash_out=weekly_cash_out,
            min_date=self.start_date,
        )

    def _compile_catalog(self, state: dict[str, Any], as_of: date) -> dict[Any, Any]:
        rows: list[dict[str, Any]] = []
        daily_cash_out: dict[tuple[str, str], Decimal] = {}
        weekly_cash_out: dict[tuple[str, date, date], Decimal] = {}

        for unit, entity_name in UNITS.items():
            unit_days: dict[str, dict[str, str]] = state["daily"].get(unit, {})
            sorted_dates = sorted(unit_days.keys())
            monthly_in: dict[str, Decimal] = defaultdict(Decimal)
            monthly_out: dict[str, Decimal] = defaultdict(Decimal)
            monthly_close: dict[str, Decimal] = {}

            for iso in sorted_dates:
                rec = unit_days[iso]
                checked = check_amounts(rec, "daily_transactions")
                scope = {
                    "company_id": COMPANY,
                    "entity_id": unit,
                    "entity_name": entity_name,
                    "cadence": "daily",
                    "period": iso,
                }
                rows.append({**scope, "demo": {**scope, "source": "daily_transactions", **checked}})
                daily_cash_out[(unit, iso)] = checked["cash_out"]
                ym = iso[:7]
                monthly_in[ym] += checked["cash_in"]
                monthly_out[ym] += checked["cash_out"]
                monthly_close[ym] = checked["closing_balance"]

            # Agregasi mingguan untuk setiap pekan penuh (Senin..Minggu).
            for iso in sorted_dates:
                d_obj = date.fromisoformat(iso)
                if d_obj.weekday() != 6:
                    continue
                week_days = [(d_obj - timedelta(days=offset)).isoformat() for offset in range(6, -1, -1)]
                if not all(wd in unit_days for wd in week_days):
                    continue
                opening = Decimal(unit_days[week_days[0]]["opening_balance"])
                total_in = sum((Decimal(unit_days[wd]["cash_in"]) for wd in week_days), Decimal("0.00"))
                total_out = sum((Decimal(unit_days[wd]["cash_out"]) for wd in week_days), Decimal("0.00"))
                w_vals = cash_values(opening, total_in, total_out)
                scope = {
                    "company_id": COMPANY,
                    "entity_id": unit,
                    "entity_name": entity_name,
                    "cadence": "weekly",
                    "period": iso,
                }
                rows.append({**scope, "demo": {**scope, "source": "fact_cash_weekly", **w_vals}})
                weekly_cash_out[(unit, d_obj - timedelta(days=6), d_obj)] = total_out

            # Agregasi bulanan (monthly & spend_monthly).
            for ym in sorted(monthly_in.keys()):
                rev = _q2(monthly_in[ym])
                out = _q2(monthly_out[ym])
                op_cf = _q2(rev - out)
                net_inc = _q2(rev * Decimal("0.18"))
                assets = _q2(monthly_close[ym] * Decimal("2.40"))
                cit = _q2(max(Decimal("0.00"), net_inc * Decimal("0.22")))
                m_scope = {
                    "company_id": COMPANY,
                    "entity_id": unit,
                    "entity_name": entity_name,
                    "cadence": "monthly",
                    "period": ym,
                }
                rows.append(
                    {
                        **m_scope,
                        "demo": {
                            **m_scope,
                            "source": "monthly_reports",
                            "revenue": rev,
                            "net_income": net_inc,
                            "total_assets": assets,
                            "operating_cashflow": op_cf,
                            "estimated_cit": cit,
                        },
                    }
                )
                s_scope = {
                    "company_id": COMPANY,
                    "entity_id": unit,
                    "entity_name": entity_name,
                    "cadence": "spend_monthly",
                    "period": ym,
                }
                open_ap = _q2(out * Decimal("0.18"))
                overdue_ap = _q2(open_ap * Decimal("0.20"))
                rows.append(
                    {
                        **s_scope,
                        "demo": {
                            **s_scope,
                            "source": "fact_spend_monthly",
                            "total_spend": out,
                            "open_ap_amount": open_ap,
                            "overdue_ap_amount": overdue_ap,
                        },
                    }
                )

            # Data kenaikan harga bahan baku (price_rises).
            for iso, rises in state.get("price_rises", {}).get(unit, {}).items():
                rows.append(
                    {
                        "company_id": COMPANY,
                        "entity_id": unit,
                        "entity_name": entity_name,
                        "cadence": "price_rises",
                        "period": iso,
                        "top_rises": rises,
                    }
                )

        grouped_ap = self._build_rolling_credit_purchases(as_of, daily_cash_out, weekly_cash_out)
        for unit, invoices in grouped_ap.items():
            ap_scope = {
                "company_id": COMPANY,
                "entity_id": unit,
                "entity_name": UNITS[unit],
                "cadence": "credit_purchases",
                "period": "active",
            }
            rows.append({**ap_scope, "demo": {**ap_scope, "source": "credit_purchases", "as_of": as_of.isoformat(), "invoices": invoices}})

        return index_sources(rows)

    def build_catalog(self) -> dict[Any, Any]:
        return dict(self._cached_catalog)

    def status_summary(self) -> dict[str, Any]:
        state = self._load_state()
        day_counts = {unit: len(state.get("daily", {}).get(unit, {})) for unit in UNITS}
        return {
            "source_kind": self.source_kind,
            "status": "prototype",
            "storage_path": str(self.storage_path),
            "start_date": self.start_date.isoformat(),
            "last_synced_date": self.last_synced_date.isoformat() if self.last_synced_date else None,
            "days_per_unit": day_counts,
            "catalog_entries": len(self._cached_catalog),
        }
