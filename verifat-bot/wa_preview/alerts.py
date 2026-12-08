"""Registri terpusat, evaluator deterministik, dan pemformat Ringkas Eksekutif untuk Peringatan Proaktif."""
from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from types import MappingProxyType
from typing import Any, Protocol

from .alert_config import AlertRuleset
from .intake import Turn
from .message_layout import sections
from .report_dates import long_date
from .tools_registry import execute_tool
from .verifat import _assert_clean_wa_layout, _format_idr


@dataclass(frozen=True)
class AlertCandidate:
    alert_type: str
    company_id: str
    entity_id: str
    entity_name: str
    topic: str
    period: str
    flow: str
    title: str
    text: str
    context: dict[str, Any]


class AlertEvaluator(Protocol):
    """Kontrak seragam bagi seluruh fungsi evaluator peringatan proaktif."""

    def __call__(
        self,
        turn: Turn,
        entity_id: str,
        catalog: dict[Any, Any],
        *,
        today: date,
        params: Mapping[str, Any] | None = None,
        include_reply_hint: bool = False,
    ) -> AlertCandidate | None:
        ...


@dataclass(frozen=True)
class AlertSpec:
    """Spesifikasi satu jenis peringatan proaktif pada registri terpusat."""

    alert_type: str
    default_schedule_wib: str
    chat_aliases: tuple[str, ...]
    evaluator: AlertEvaluator
    default_params: Mapping[str, Any] = field(default_factory=lambda: MappingProxyType({}))
    default_enabled: bool = True
    description: str = ""

    def __post_init__(self) -> None:
        object.__setattr__(self, "chat_aliases", tuple(a.strip().lower() for a in self.chat_aliases if a.strip()))
        object.__setattr__(self, "default_params", MappingProxyType(dict(self.default_params)))


ALERT_REGISTRY: dict[str, AlertSpec] = {}


def register_alert(
    *,
    alert_type: str,
    default_schedule_wib: str,
    chat_aliases: Sequence[str] = (),
    default_params: Mapping[str, Any] | None = None,
    default_enabled: bool = True,
    description: str = "",
) -> Callable[[AlertEvaluator], AlertEvaluator]:
    """Daftarkan evaluator peringatan baru ke registri terpusat."""
    key = alert_type.strip().lower()
    if not key:
        raise ValueError("Nama jenis peringatan tidak boleh kosong.")

    def _decorator(func: AlertEvaluator) -> AlertEvaluator:
        ALERT_REGISTRY[key] = AlertSpec(
            alert_type=key,
            default_schedule_wib=default_schedule_wib,
            chat_aliases=tuple(chat_aliases),
            evaluator=func,
            default_params=default_params or {},
            default_enabled=default_enabled,
            description=description,
        )
        return func

    return _decorator


def list_registered_alerts() -> tuple[str, ...]:
    """Kembalikan seluruh nama jenis peringatan terdaftar secara berurutan."""
    return tuple(ALERT_REGISTRY.keys())


def get_alert_spec(alert_type: str) -> AlertSpec | None:
    """Ambil spesifikasi satu jenis peringatan dari registri."""
    return ALERT_REGISTRY.get(alert_type.strip().lower())


def resolve_alert_alias(keyword: str) -> tuple[str, ...]:
    """Petakan nama jenis atau kata kunci chat ke jenis peringatan terdaftar."""
    cleaned = keyword.strip().lower()
    if not cleaned:
        return list_registered_alerts()
    if cleaned in ALERT_REGISTRY:
        return (cleaned,)
    matched = tuple(
        spec.alert_type for spec in ALERT_REGISTRY.values() if cleaned in spec.chat_aliases
    )
    return matched


def _make_probe_turn(company_id: str, entities: dict[str, str], *, today: date) -> Turn:
    return Turn(
        company_id=company_id,
        device_key="scheduler",
        chat_key="scheduler",
        actor_key="scheduler",
        entities=entities,
        event_id=f"probe-{today.isoformat()}",
        body="",
        timestamp=f"{today.isoformat()}T08:00:00+07:00",
        reply_to=None,
    )


def _latest_cadence_date(company_id: str, entity_id: str, catalog: dict[Any, Any], cadence_name: str) -> date | None:
    best: date | None = None
    for (comp, ent, cadence, period_key), _item in catalog.items():
        if comp == company_id and ent == entity_id and cadence == cadence_name:
            try:
                dt = date.fromisoformat(str(period_key)[:10])
            except ValueError:
                continue
            if best is None or dt > best:
                best = dt
    return best


def _resolve_cash_anchor(company_id: str, entity_id: str, catalog: dict[Any, Any], today: date) -> date:
    if (company_id, entity_id, "daily", today.isoformat()) in catalog:
        return today
    latest = _latest_cadence_date(company_id, entity_id, catalog, "daily")
    return latest if latest is not None else today


def _build_context(
    *,
    alert_type: str,
    company_id: str,
    entity_id: str,
    entity_name: str,
    topic: str,
    period: str,
    flow: str,
    summary_title: str,
    last_context: dict[str, Any] | None = None,
    now: datetime | None = None,
    ttl_days: int = 7,
) -> dict[str, Any]:
    ts = now or datetime.now(timezone.utc)
    exp = ts + timedelta(days=ttl_days)
    return {
        "alert_type": alert_type,
        "company_id": company_id,
        "entity_id": entity_id,
        "entity_name": entity_name,
        "topic": topic,
        "period": period,
        "flow": flow,
        "summary_title": summary_title,
        "created_at": ts.isoformat(timespec="seconds"),
        "expires_at": exp.isoformat(timespec="seconds"),
        "last_context": last_context,
    }


def _block_amount(val: Any) -> Decimal:
    if isinstance(val, dict):
        return Decimal(str(val.get("amount", "0")))
    return Decimal(str(val or "0"))


def _block_count(val: Any) -> int:
    if isinstance(val, dict):
        return int(val.get("count", 0))
    return 0


def _to_decimal(val: Any, default: Decimal) -> Decimal:
    try:
        dec = Decimal(str(val))
        return dec if dec.is_finite() else default
    except (InvalidOperation, TypeError, ValueError):
        return default


def _fmt_pct_id(pct: Decimal) -> str:
    rounded = pct.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    sign = "+" if rounded > 0 else ""
    return f"{sign}{str(rounded).replace('.', ',')}%"


def _render_alert_sections(header: str, body: str, reply_hint: str, *, include_reply_hint: bool) -> str:
    if include_reply_hint and reply_hint:
        return sections(header, body, reply_hint)
    return sections(header, body)


@register_alert(
    alert_type="ap_due_urgent",
    default_schedule_wib="08:00",
    chat_aliases=("tagihan", "ap", "utang"),
    default_params={"urgent_window_days": 7},
    default_enabled=True,
    description="Peringatan tagihan lewat tempo dan jatuh tempo dalam jendela hari mendesak.",
)
def evaluate_ap_due_alert(
    turn: Turn,
    entity_id: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    params: Mapping[str, Any] | None = None,
    include_reply_hint: bool = False,
) -> AlertCandidate | None:
    """Evaluasi tagihan lewat tempo dan jatuh tempo mendesak (gaya Ringkas Eksekutif)."""
    if entity_id not in turn.entities:
        return None
    window_days = int((params or {}).get("urgent_window_days", 7))
    ap_res = execute_tool("get_open_ap", {"entity_id": entity_id, "mode": "urgent", "detail": False}, turn=turn, catalog=catalog)
    if not ap_res.get("found"):
        return None
    overdue_amt = _block_amount(ap_res.get("overdue_total"))
    overdue_count = _block_count(ap_res.get("overdue_total"))
    urgent_amt = _block_amount(ap_res.get("urgent_total"))
    if overdue_amt <= 0 and urgent_amt <= 0:
        return None

    buckets = ap_res.get("buckets", {})
    due_lt7_amt = _block_amount(buckets.get("due_lt_7"))
    due_lt7_count = _block_count(buckets.get("due_lt_7"))

    as_of_str = str(ap_res.get("as_of") or today.isoformat())
    cash_anchor = _resolve_cash_anchor(turn.company_id, entity_id, catalog, date.fromisoformat(as_of_str))
    cash_res = execute_tool("get_cash_daily", {"entity_id": entity_id, "date": cash_anchor.isoformat()}, turn=turn, catalog=catalog)
    cash_line = ""
    if cash_res.get("found"):
        closing = Decimal(str(cash_res["closing_balance"]))
        status_note = "mencukupi" if closing >= urgent_amt else "perlu perhatian likuiditas"
        cash_line = f"\n- Posisi kas likuid saat ini: {_format_idr(closing)} ({status_note})"

    entity_name = turn.entities[entity_id]
    title = "PERINGATAN TAGIHAN JATUH TEMPO"
    lines = [
        f"- Tagihan lewat tempo: {_format_idr(overdue_amt)} ({overdue_count} faktur)",
        f"- Jatuh tempo kurang dari {window_days} hari: {_format_idr(due_lt7_amt)} ({due_lt7_count} faktur)",
        f"- *Total butuh perhatian segera: {_format_idr(urgent_amt)}*",
    ]
    text = _render_alert_sections(
        f"*{title}*\n{entity_name}\nPer {long_date(as_of_str)}",
        "\n".join(lines) + cash_line,
        'Balas (kutip) pesan ini: ketik "rinciannya", "siapa pemasoknya?", "siapkan draf tim keuangan", atau "tunda 1 hari".',
        include_reply_hint=include_reply_hint,
    )
    _assert_clean_wa_layout(text, "peringatan tagihan")
    ctx = _build_context(
        alert_type="ap_due_urgent",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="tagihan",
        period=as_of_str,
        flow="urgent",
        summary_title=title,
        last_context={"tool": "get_open_ap", "entity_id": entity_id, "mode": "urgent"},
    )
    return AlertCandidate(
        alert_type="ap_due_urgent",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="tagihan",
        period=as_of_str,
        flow="urgent",
        title=title,
        text=text,
        context=ctx,
    )


@register_alert(
    alert_type="cash_floor_warning",
    default_schedule_wib="17:30",
    chat_aliases=("kas", "likuiditas"),
    default_params={"floor_days": 14, "spike_pct": 20},
    default_enabled=True,
    description="Peringatan ketahanan kas mendekati lantai kas atau lonjakan kas keluar harian.",
)
def evaluate_cash_floor_alert(
    turn: Turn,
    entity_id: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    floor_days: int | None = None,
    spike_pct: Decimal | None = None,
    params: Mapping[str, Any] | None = None,
    include_reply_hint: bool = False,
) -> AlertCandidate | None:
    """Evaluasi lantai kas atau lonjakan kas keluar harian dibanding rata-rata 7 hari."""
    if entity_id not in turn.entities:
        return None
    eff_floor = int(floor_days if floor_days is not None else (params or {}).get("floor_days", 14))
    eff_spike = (
        spike_pct
        if spike_pct is not None
        else _to_decimal((params or {}).get("spike_pct", 20), Decimal("20"))
    )
    anchor = _resolve_cash_anchor(turn.company_id, entity_id, catalog, today)
    daily_res = execute_tool("get_cash_daily", {"entity_id": entity_id, "date": anchor.isoformat()}, turn=turn, catalog=catalog)
    if not daily_res.get("found"):
        return None
    start_7 = anchor - timedelta(days=6)
    range_res = execute_tool(
        "get_cash_range",
        {"entity_id": entity_id, "start_date": start_7.isoformat(), "end_date": anchor.isoformat()},
        turn=turn,
        catalog=catalog,
    )
    if not range_res.get("found"):
        return None

    closing = Decimal(str(daily_res["closing_balance"]))
    today_out = Decimal(str(daily_res["cash_out"]))
    days_count = max(1, int(range_res.get("days_count", 7)))
    avg_out = (Decimal(str(range_res["cash_out"])) / Decimal(days_count)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    runway_days: int | None = None
    if avg_out > 0:
        runway_days = int((closing / avg_out).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    pct_above = Decimal("0")
    if avg_out > 0 and today_out > avg_out:
        pct_above = (((today_out - avg_out) / avg_out) * Decimal("100")).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)

    triggered_floor = runway_days is not None and runway_days <= eff_floor + 2
    triggered_spike = pct_above >= eff_spike
    if not (triggered_floor or triggered_spike):
        return None

    entity_name = turn.entities[entity_id]
    title = "PERINGATAN LIKUIDITAS KAS"
    bullets = [
        f"- Kas keluar hari ini: {_format_idr(today_out)}"
        + (f" (naik {str(pct_above).replace('.', ',')}% vs rata-rata {days_count} hari)" if triggered_spike else ""),
        f"- *Saldo akhir kas likuid: {_format_idr(closing)}*",
    ]
    if runway_days is not None:
        floor_note = f"mendekati lantai kas {eff_floor} hari" if triggered_floor else f"di atas lantai kas {eff_floor} hari"
        bullets.append(f"- Estimasi ketahanan kas: {runway_days} hari operasional ({floor_note})")

    text = _render_alert_sections(
        f"*{title}*\n{entity_name}\nPer {long_date(anchor.isoformat())}",
        "\n".join(bullets),
        'Balas (kutip) pesan ini: ketik "rinciannya", "bandingkan kas kemarin", "siapkan draf tim keuangan", atau "tunda 1 hari".',
        include_reply_hint=include_reply_hint,
    )
    _assert_clean_wa_layout(text, "peringatan likuiditas kas")
    ctx = _build_context(
        alert_type="cash_floor_warning",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="harian",
        period=anchor.isoformat(),
        flow="cash_out",
        summary_title=title,
        last_context={"tool": "get_cash_daily", "entity_id": entity_id, "date": anchor.isoformat()},
    )
    return AlertCandidate(
        alert_type="cash_floor_warning",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="harian",
        period=anchor.isoformat(),
        flow="cash_out",
        title=title,
        text=text,
        context=ctx,
    )


@register_alert(
    alert_type="daily_digest",
    default_schedule_wib="17:30",
    chat_aliases=("harian", "ringkasan"),
    default_params={},
    default_enabled=True,
    description="Ringkasan harian penjualan, kas keluar, saldo kas, dan tagihan mendesak.",
)
def evaluate_daily_digest_alert(
    turn: Turn,
    entity_id: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    params: Mapping[str, Any] | None = None,
    include_reply_hint: bool = False,
) -> AlertCandidate | None:
    """Bangun ringkasan harian terjadwal Ringkas Eksekutif per unit."""
    _ = params
    if entity_id not in turn.entities:
        return None
    anchor = _resolve_cash_anchor(turn.company_id, entity_id, catalog, today)
    daily_res = execute_tool("get_cash_daily", {"entity_id": entity_id, "date": anchor.isoformat()}, turn=turn, catalog=catalog)
    if not daily_res.get("found"):
        return None
    ap_res = execute_tool("get_open_ap", {"entity_id": entity_id, "mode": "urgent", "detail": False}, turn=turn, catalog=catalog)

    entity_name = turn.entities[entity_id]
    title = "RINGKASAN HARIAN KEUANGAN"
    bullets = [
        f"- Penjualan (kas masuk): {_format_idr(Decimal(str(daily_res['cash_in'])))}",
        f"- Kas keluar: {_format_idr(Decimal(str(daily_res['cash_out'])))}",
        f"- *Saldo akhir kas likuid: {_format_idr(Decimal(str(daily_res['closing_balance'])))}*",
    ]
    if ap_res.get("found"):
        urgent_amt = _block_amount(ap_res.get("urgent_total"))
        bullets.append(f"- Tagihan mendesak (lewat dan <7 hari): {_format_idr(urgent_amt)}")

    text = _render_alert_sections(
        f"*{title}*\n{entity_name}\nPer {long_date(anchor.isoformat())}",
        "\n".join(bullets),
        'Balas (kutip) pesan ini: ketik "rinciannya", "bandingkan kas kemarin", atau "tunda 1 hari".',
        include_reply_hint=include_reply_hint,
    )
    _assert_clean_wa_layout(text, "ringkasan harian terjadwal")
    ctx = _build_context(
        alert_type="daily_digest",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="harian",
        period=anchor.isoformat(),
        flow="",
        summary_title=title,
        last_context={"tool": "get_cash_daily", "entity_id": entity_id, "date": anchor.isoformat()},
    )
    return AlertCandidate(
        alert_type="daily_digest",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="harian",
        period=anchor.isoformat(),
        flow="",
        title=title,
        text=text,
        context=ctx,
    )


@register_alert(
    alert_type="spend_price_spike",
    default_schedule_wib="17:30",
    chat_aliases=("harga", "bahan", "kenaikan_harga"),
    default_params={"threshold_pct": 5, "max_items": 3},
    default_enabled=False,
    description="Peringatan kenaikan harga beli bahan baku di atas ambang persentase.",
)
def evaluate_spend_price_spike_alert(
    turn: Turn,
    entity_id: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    params: Mapping[str, Any] | None = None,
    include_reply_hint: bool = False,
) -> AlertCandidate | None:
    """Evaluasi kenaikan harga beli bahan baku dari data top_rises aktual tanpa angka karangan."""
    if entity_id not in turn.entities:
        return None
    threshold_pct = _to_decimal((params or {}).get("threshold_pct", 5), Decimal("5"))
    max_items = max(1, int((params or {}).get("max_items", 3)))

    anchor_date = today
    entry = catalog.get((turn.company_id, entity_id, "price_rises", today.isoformat()))
    if entry is None:
        latest = _latest_cadence_date(turn.company_id, entity_id, catalog, "price_rises")
        if latest is not None:
            anchor_date = latest
            entry = catalog.get((turn.company_id, entity_id, "price_rises", latest.isoformat()))
    if entry is None:
        daily_entry = catalog.get((turn.company_id, entity_id, "daily", today.isoformat()))
        if isinstance(daily_entry, dict) and isinstance(daily_entry.get("top_rises"), list):
            entry = daily_entry
    if not isinstance(entry, dict):
        return None
    raw_items = entry.get("top_rises")
    if not isinstance(raw_items, list) or not raw_items:
        return None

    rises: list[tuple[dict[str, Any], Decimal, Decimal, Decimal, Decimal]] = []
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        prev = _to_decimal(item.get("price_prev"), Decimal("0"))
        curr = _to_decimal(item.get("price_today"), Decimal("0"))
        if prev <= 0 or curr <= prev:
            continue
        pct = ((curr - prev) / prev) * Decimal("100")
        if pct > threshold_pct:
            impact = _to_decimal(item.get("daily_cost_impact"), Decimal("0"))
            rises.append((item, prev, curr, pct, impact))

    if not rises:
        return None

    rises.sort(key=lambda row: row[3], reverse=True)
    selected = rises[:max_items]
    total_impact = sum((row[4] for row in selected), Decimal("0"))
    threshold_str = str(threshold_pct.normalize()).replace(".", ",")

    entity_name = turn.entities[entity_id]
    title = f"PERINGATAN KENAIKAN HARGA BAHAN BAKU (>{threshold_str}%)"
    blocks: list[str] = []
    for idx, (item, prev, curr, pct, impact) in enumerate(selected, 1):
        unit_label = str(item.get("satuan") or "unit").strip()
        prev_label = str(item.get("prev_label") or "pembelian sebelumnya").strip()
        item_lines = [
            f"{idx}. {item['item']} ({unit_label})",
            f"- Harga naik dari {_format_idr(prev)} ke {_format_idr(curr)} ({_fmt_pct_id(pct)} vs {prev_label})",
        ]
        if impact > 0:
            item_lines.append(f"- Dampak belanja hari ini: {_format_idr(impact, signed=True)}")
        blocks.append("\n".join(item_lines))

    if total_impact > 0:
        blocks.append(f"- *Total dampak biaya hari ini: {_format_idr(total_impact, signed=True)}*")

    text = _render_alert_sections(
        f"*{title}*\n{entity_name}\nPer {long_date(anchor_date.isoformat())}",
        "\n\n".join(blocks),
        'Balas (kutip) pesan ini: ketik "siapa pemasoknya?" atau "siapkan draf tim keuangan".',
        include_reply_hint=include_reply_hint,
    )
    _assert_clean_wa_layout(text, "peringatan kenaikan harga bahan baku")
    ctx = _build_context(
        alert_type="spend_price_spike",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="belanja",
        period=anchor_date.isoformat(),
        flow="price_spike",
        summary_title=title,
        last_context={"tool": "get_top_suppliers", "entity_id": entity_id},
    )
    return AlertCandidate(
        alert_type="spend_price_spike",
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=entity_name,
        topic="belanja",
        period=anchor_date.isoformat(),
        flow="price_spike",
        title=title,
        text=text,
        context=ctx,
    )


ALERT_TYPES: tuple[str, ...] = list_registered_alerts()


def evaluate_unit_alert(
    turn: Turn,
    entity_id: str,
    alert_type: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    ruleset: AlertRuleset | None = None,
) -> AlertCandidate | None:
    spec = get_alert_spec(alert_type)
    if spec is None:
        return None
    if ruleset is not None:
        enabled, _sched, eff_params = ruleset.effective_rule(
            spec.alert_type,
            entity_id,
            default_schedule=spec.default_schedule_wib,
            default_params=spec.default_params,
            default_enabled=spec.default_enabled,
        )
        if not enabled:
            return None
        include_hint = ruleset.include_reply_hint
    else:
        eff_params = dict(spec.default_params)
        include_hint = False
    return spec.evaluator(
        turn,
        entity_id,
        catalog,
        today=today,
        params=eff_params,
        include_reply_hint=include_hint,
    )


def evaluate_alerts_for_directory(
    directory: Any,
    catalog: dict[Any, Any],
    *,
    today: date,
    alert_types: Sequence[str] | None = None,
    ruleset: AlertRuleset | None = None,
) -> list[tuple[tuple[Any, ...], dict[str, Any], AlertCandidate]]:
    """Evaluasi kandidat peringatan proaktif untuk seluruh operator dan unit yang berhak."""
    resolved = directory() if callable(directory) else directory
    if not isinstance(resolved, dict):
        return []
    target_types = tuple(alert_types) if alert_types is not None else list_registered_alerts()
    candidates: list[tuple[tuple[Any, ...], dict[str, Any], AlertCandidate]] = []
    for route, profile in resolved.items():
        entities = profile.get("entities") or {}
        if not entities:
            continue
        probe = _make_probe_turn(profile["company_id"], entities, today=today)
        for entity_id in entities:
            for atype in target_types:
                cand = evaluate_unit_alert(probe, entity_id, atype, catalog, today=today, ruleset=ruleset)
                if cand is not None:
                    candidates.append((route, profile, cand))
    return candidates
