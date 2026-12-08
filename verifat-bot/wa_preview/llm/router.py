"""Router Lapis 2 Hibrida LLM (Fase 2A Tool Router dan hook Narator Fase 2B)."""
from dataclasses import replace
from datetime import date
from decimal import Decimal
import inspect
import logging
import re
from typing import Any

from ..card_formatters import (
    format_compare_periods_card,
    format_filtered_purchases_card,
    format_open_ap_card,
    format_pct_id,
    format_period_label,
    format_top_suppliers_card,
)
from ..chat_words import UNIT_NAMES
from ..dialogue import Query, Session, TOPIC_HELP
from ..message_layout import sections
from ..sources import respond
from ..tools_registry import TOOL_SCHEMAS, execute_tool
from ..verifat import _format_idr, find_pii_violations
from .client import LLMError
from .memory import validate_rule_text

LOG = logging.getLogger(__name__)
_LLM_UNAVAILABLE = (
    "Asisten bahasa bebas sedang mengalami gangguan sementara. "
    "Silakan gunakan menu angka atau format perintah standar."
)


_ROUTINE_WORDS = frozenset(
    {
        "menu",
        "halo",
        "hai",
        "hi",
        "mulai",
        "start",
        "batal",
        "ganti unit",
        "petugas",
        "bantuan",
        "bantuan petugas",
        "ya",
        "iya",
        "tidak",
        "tdk",
        "nggak",
        "gak",
        "ga",
        "oke",
        "ok",
        "gas",
        "boleh",
        "lanjut",
        "rinci",
        "rincian",
        "lihat rincian",
        "laporan",
        "semua",
        "semuanya",
        "lengkap",
        "1",
        "2",
        "3",
        "4",
        "5",
    }
)

_ANALYTICAL_TOOLS = frozenset({"get_top_suppliers_ap", "compare_periods"})
_MAX_TOOL_CALLS = 3
_LEAD_IN_TRIGGERS = (
    "apakah",
    "kenapa",
    "mengapa",
    "penyebab",
    "alasannya",
    "menurun",
    "meningkat",
    "turun",
    "naik",
    "terbesar",
    "tertinggi",
    "terkecil",
    "paling",
    "siapa",
)
_WHY_SALES_RE = re.compile(
    r"\b(?:kenapa|mengapa|apa penyebab|penyebab)\b.*\b(?:penjualan|omzet|omset|kas masuk)\b",
    re.IGNORECASE,
)
_EXPLICIT_TIME_RE = re.compile(
    r"\b(?:hari ini|kemarin|besok|pekan|minggu|bulan|tgl|tanggal|jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des|\d{1,2})\b",
    re.IGNORECASE,
)
_DETAIL_REQUEST_RE = re.compile(
    r"\b(?:rinci|rincian|rinciannya|detail|detailnya|daftar faktur|list faktur|per faktur)\b",
    re.IGNORECASE,
)
_BARE_DETAIL_FOLLOWUP_RE = re.compile(
    r"^(?:(?:aku|saya|tolong|boleh|coba|mohon) )*(?:minta |lihat |tampilkan |kasih )?"
    r"(?:rinci|rincian|rinciannya|detail|detailnya|daftar faktur(?:nya)?|fakturnya)(?: dong| ya| please)?\??$",
    re.IGNORECASE,
)
_CORRECTION_RE = re.compile(
    r"\b(?:salah|keliru|bukan itu|bukan begitu|maksudku|maksud saya|harusnya|seharusnya)\b",
    re.IGNORECASE,
)
_REMEMBER_RE = re.compile(r"^(?:ingat|catat aturan|simpan aturan)\s*[:\-]?\s+(.+)$", re.IGNORECASE)
_DELETE_RULE_RE = re.compile(r"^hapus aturan\s+(\d+)$", re.IGNORECASE)
_YES_WORDS = frozenset({"ya", "iya", "simpan", "oke", "ok", "setuju", "gas"})
_NO_WORDS = frozenset({"tidak", "tdk", "batal", "nggak", "gak", "ga", "jangan"})


def _norm_body(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def is_layer1_fallback(turn_body: str, prev_session: Session, decision) -> bool:
    """True hanya bila Lapis 1 tidak menghasilkan kueri dan menandai fallback untuk Lapis 2."""
    if decision.query is not None:
        return False
    if prev_session.offer or prev_session.waiting or prev_session.scenario:
        return False
    cleaned = _norm_body(turn_body)
    if not cleaned or cleaned in _ROUTINE_WORDS:
        return False
    # Jangan kirim konfirmasi PDF awal atau perpindahan unit ke LLM.
    if decision.session.waiting in ("pdf", "unit", "cycle"):
        return False
    if getattr(decision, "needs_llm", False) or getattr(decision, "confidence", 1.0) < 0.95:
        return True
    text = decision.text or ""
    if decision.session.waiting == "period":
        return len(cleaned.split()) >= 3 and not text.startswith("Mau cek")
    if text in TOPIC_HELP.values():
        return True
    return (
        "*Mau cek apa?*" in text
        or "Bagian kas mana yang mau dicek?" in text
        or "Untuk mencari tanggal di buku contoh" in text
        or "Saya belum mengenali periode atau unit itu." in text
        or "Penyebab perlu temuan yang sudah diperiksa." in text
    )


def _context_summary(session: Session) -> str:
    ctx = session.last_context
    if isinstance(ctx, dict) and ctx.get("tool"):
        parts = [f"{k}={v}" for k, v in ctx.items() if v not in ("", None)]
        return ", ".join(parts)
    if session.topic and session.period:
        return f"topic={session.topic}, entity_id={session.entity}, period={session.period}"
    return "belum ada"


def _recent_turns_summary(session: Session) -> str:
    turns = getattr(session, "recent_turns", ()) or ()
    if not turns:
        return "belum ada"
    items = [f"[{i}] tanya='{t.get('q', '')}' -> tool={t.get('tool', '')} ({t.get('unit', '')})" for i, t in enumerate(turns[-3:], 1)]
    return "; ".join(items)


def _append_recent_turn(session: Session, question: str, tool: str, entity_id: str) -> tuple[dict, ...]:
    clean_q = re.sub(r"\s+", " ", (question or "").strip())[:100]
    if "@" in clean_q or find_pii_violations(clean_q):
        clean_q = "[disensor]"
    existing = list(getattr(session, "recent_turns", ()) or ())
    existing.append({"q": clean_q, "tool": tool, "unit": entity_id})
    return tuple(existing[-3:])


def handle_learning_command(turn, session: Session, learning_store):
    """Tangani perintah pembelajaran jangka panjang (ingat:, lihat aturan, hapus aturan) dengan Gerbang Promosi."""
    cleaned = _norm_body(turn.body)
    action_id = getattr(turn, "action_id", None)
    if session.pending_rule and action_id in ("ACT:RULE:YA", "ACT:RULE:TIDAK"):
        cleaned = "ya" if action_id == "ACT:RULE:YA" else "tidak"
    if session.pending_rule:
        if cleaned in _YES_WORDS:
            if learning_store is None:
                return replace(session, pending_rule="", prompt_id=""), "Penyimpanan aturan pembelajaran belum aktif."
            try:
                learning_store.add_approved_rule(turn.company_id, session.pending_rule)
            except ValueError as exc:
                return replace(session, pending_rule="", prompt_id=""), f"Aturan tidak dapat disimpan: {exc}"
            saved = session.pending_rule
            return (
                replace(session, pending_rule="", prompt_id=""),
                f"Aturan berhasil disimpan dan langsung aktif untuk perusahaan ini:\n- {saved}\n\nKetik \"lihat aturan\" untuk meninjau daftar aturan aktif.",
            )
        if cleaned in _NO_WORDS:
            return replace(session, pending_rule="", prompt_id=""), "Penyimpanan aturan dibatalkan."
        return (
            session,
            f"Konfirmasi penyimpanan aturan berikut:\n- {session.pending_rule}\n\nBalas \"ya\" untuk menyimpan atau \"tidak\" untuk membatalkan.",
        )

    if cleaned in ("lihat aturan", "daftar aturan", "aturan aktif"):
        if learning_store is None:
            return session, "Belum ada aturan pembelajaran yang tersimpan."
        rules = learning_store.list_rules(turn.company_id)
        if not rules:
            return (
                session,
                "Belum ada aturan pembelajaran aktif untuk perusahaan ini.\n"
                'Ketik "ingat: <aturan singkat>" untuk menambahkan aturan baru.',
            )
        rows = [f"- {idx}. {item['rule_text']}" for idx, item in enumerate(rules, start=1)]
        return (
            session,
            sections(
                "Aturan pembelajaran aktif",
                "\n".join(rows),
                'Ketik "hapus aturan <nomor>" untuk menghapus aturan tertentu.',
            ),
        )

    del_match = _DELETE_RULE_RE.fullmatch(cleaned)
    if del_match:
        if learning_store is None:
            return session, "Penyimpanan aturan pembelajaran belum aktif."
        idx = int(del_match.group(1))
        removed = learning_store.delete_rule_by_index(turn.company_id, idx)
        if not removed:
            return session, f"Aturan nomor {idx} tidak ditemukan. Ketik \"lihat aturan\" untuk melihat daftar nomor."
        return session, f"Aturan nomor {idx} berhasil dihapus:\n- {removed['rule_text']}"

    rem_match = _REMEMBER_RE.match((turn.body or "").strip())
    if rem_match:
        raw_rule = rem_match.group(1).strip()
        try:
            validated = validate_rule_text(raw_rule)
        except ValueError as exc:
            return session, f"Aturan ditolak: {exc}"
        return (
            replace(session, pending_rule=validated, offer=None, waiting="", prompt_id=""),
            f"Simpan aturan berikut untuk perusahaan ini?\n- {validated}\n\nBalas \"ya\" untuk mengaktifkan atau \"tidak\" untuk membatalkan.",
        )

    return None


def handle_detail_followup(turn, session: Session, catalog):
    """Tampilkan rincian faktur atau harian dari konteks terakhir saat pengguna meminta 'rinciannya'."""
    if session.offer or session.waiting:
        return None
    if not _BARE_DETAIL_FOLLOWUP_RE.fullmatch((turn.body or "").strip()):
        return None
    ctx = session.last_context
    if not isinstance(ctx, dict) or not ctx.get("tool"):
        return None
    tool = ctx.get("tool")
    entity_id = ctx.get("entity_id") or session.entity
    if not entity_id or entity_id not in turn.entities:
        return None

    if tool == "get_credit_purchases":
        args = {
            "entity_id": entity_id,
            "start_date": ctx.get("start_date", "2026-10-01"),
            "end_date": ctx.get("end_date", "2026-12-06"),
            "status_filter": ctx.get("status_filter", "all"),
            "supplier_filter": ctx.get("supplier_filter", ""),
            "detail": True,
        }
        res = execute_tool("get_credit_purchases", args, turn=turn, catalog=catalog)
        next_ctx = {**ctx, "detail": True}
        return (
            replace(
                session,
                entity=entity_id,
                offer=None,
                waiting="",
                prompt_id="",
                last_context=next_ctx,
                recent_turns=_append_recent_turn(session, turn.body, "get_credit_purchases", entity_id),
            ),
            format_tool_result_deterministic(res),
        )

    if tool == "get_open_ap":
        args = {"entity_id": entity_id, "mode": ctx.get("mode", "all"), "detail": True}
        res = execute_tool("get_open_ap", args, turn=turn, catalog=catalog)
        next_ctx = {**ctx, "detail": True}
        return (
            replace(
                session,
                entity=entity_id,
                offer=None,
                waiting="",
                prompt_id="",
                last_context=next_ctx,
                recent_turns=_append_recent_turn(session, turn.body, "get_open_ap", entity_id),
            ),
            format_tool_result_deterministic(res),
        )

    if tool == "get_cash_range" and ctx.get("start_date") and ctx.get("end_date"):
        q = Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="weekly",
            period=f"{ctx['start_date']} sampai {ctx['end_date']}",
            topic="mingguan",
            detail=True,
            entity_name=turn.entities[entity_id],
        )
        response = respond(q, catalog=catalog, board_delivery_enabled=False)
        next_ctx = {**ctx, "granularity": "daily"}
        return (
            replace(
                session,
                entity=entity_id,
                topic="mingguan",
                period=q.period,
                offer=None,
                waiting="",
                prompt_id="",
                last_context=next_ctx,
                recent_turns=_append_recent_turn(session, turn.body, "get_cash_range", entity_id),
            ),
            response.text,
        )

    return None


def _router_system_prompt(turn, session: Session, today: date, *, learned_rules=()) -> str:
    units_desc = ", ".join(f"{eid}={name}" for eid, name in turn.entities.items())
    active = session.entity or "belum dipilih"
    last_ctx = _context_summary(session)
    recent_str = _recent_turns_summary(session)
    rules_section = ""
    if learned_rules:
        joined = "; ".join(learned_rules[:10])
        rules_section = f" Aturan preferensi perusahaan yang sudah disetujui: {joined}."
    return (
        "Anda adalah router alat keuangan untuk veriFAT. "
        f"Tanggal acuan hari ini adalah {today.isoformat()}. "
        f"Unit bisnis yang diizinkan: {units_desc}. "
        f"Unit aktif pada sesi saat ini: {active}. "
        f"Konteks terakhir yang baru dilihat pengguna: {last_ctx}. "
        f"Riwayat 3 giliran terakhir: {recent_str}. "
        "Aturan bisnis: "
        "(1) Kas masuk (cash_in) merepresentasikan penjualan / omzet kas karena transfer internal bank ke kas kecil tidak masuk ke cash_in. "
        "Untuk pertanyaan penjualan atau omzet harian/mingguan, gunakan get_cash_daily atau get_cash_range; "
        "untuk pertanyaan apakah penjualan hari ini naik atau turun, gunakan compare_periods dengan metric='cash' antara kemarin dan hari ini. "
        "(2) Untuk pertanyaan pendapatan atau laba bulanan, gunakan get_monthly_report. "
        "(3) Untuk pertanyaan tagihan pada bulan tertentu yang belum dibayar, gunakan get_credit_purchases dengan rentang bulan tersebut dan status_filter='open'; "
        "set detail=true jika pengguna meminta rincian atau daftar fakturnya. "
        "(4) Jika pengguna tidak menyebut nama unit, gunakan unit aktif pada sesi. "
        "(5) ATURAN KONTEKS & KOREKSI: Jika pengguna mengirim tindak lanjut atau koreksi tanpa menyebut tanggal baru "
        "(misalnya 'kenapa penjualan menurun?', 'bukan itu, maksudku bulan November', 'rinciannya'), "
        "WAJIB baca konteks terakhir dan riwayat 3 giliran terakhir lalu koreksi tool/parameter sesuai maksud pengguna. "
        "Jangan mengganti ke hari ini/kemarin kecuali pengguna menyebut 'hari ini' atau 'kemarin'."
        f"{rules_section} "
        "Pilih 1 sampai 3 fungsi (tool) yang paling tepat, jangan mengarang angka, dan patuhi daftar unit yang diizinkan."
    )


def _short_unit(entity_id: str, entity_name: str) -> str:
    aliases = UNIT_NAMES.get(entity_id)
    if aliases:
        return aliases[0].title()
    return entity_name


def _tool_to_standard_query(name: str, args: dict, turn) -> Query | None:
    entity_id = str(args.get("entity_id") or "").strip()
    if entity_id not in turn.entities:
        return None
    entity_name = turn.entities[entity_id]

    if name == "get_cash_daily":
        day = str(args.get("date") or "").strip()
        date.fromisoformat(day)
        return Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="daily",
            period=day,
            topic="harian",
            entity_name=entity_name,
        )

    if name == "get_cash_range":
        start = date.fromisoformat(str(args.get("start_date") or "").strip())
        end = date.fromisoformat(str(args.get("end_date") or "").strip())
        granularity = str(args.get("granularity") or "summary").strip()
        period = f"{start.isoformat()} sampai {end.isoformat()}"
        return Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="weekly",
            period=period,
            topic="mingguan",
            detail=(granularity == "daily"),
            entity_name=entity_name,
        )

    if name == "get_open_ap":
        mode = str(args.get("mode") or "all").strip()
        flow = mode if mode in ("overdue", "urgent") else ""
        return Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="weekly",
            period="",
            topic="tagihan",
            detail=bool(args.get("detail", False)),
            entity_name=entity_name,
            flow=flow,
        )

    if name == "get_credit_purchases":
        if args.get("supplier_filter") or str(args.get("status_filter") or "all").lower() != "all":
            return None
        start = date.fromisoformat(str(args.get("start_date") or "").strip())
        end = date.fromisoformat(str(args.get("end_date") or "").strip())
        period = f"{start.isoformat()} sampai {end.isoformat()}"
        return Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="credit_purchases",
            period=period,
            topic="pembelian",
            detail=bool(args.get("detail", False)),
            entity_name=entity_name,
        )

    if name == "get_monthly_report":
        period_id = str(args.get("period_id") or "").strip()
        date.fromisoformat(period_id + "-01")
        return Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="monthly",
            period=period_id,
            topic="bulanan",
            entity_name=entity_name,
        )

    return None


def _money(val_str: str, *, signed: bool = False) -> str:
    return _format_idr(Decimal(str(val_str)), signed=signed)


def _format_period_label(spec: str) -> str:
    return format_period_label(spec)


def _format_pct_id(pct_str: str | None) -> str:
    return format_pct_id(pct_str)


def _build_last_context(call, result: dict) -> dict:
    ctx = {"tool": call.name, "entity_id": result.get("entity_id", "")}
    for key in ("metric", "period_a", "period_b", "date", "start_date", "end_date", "period_id", "mode", "status", "status_filter"):
        if key in result and result[key]:
            ctx[key] = result[key]
        elif key in call.args and call.args[key]:
            ctx[key] = call.args[key]
    return ctx


def _needs_analyst_lead_in(user_text: str) -> bool:
    low = _norm_body(user_text)
    return any(tok in low for tok in _LEAD_IN_TRIGGERS)


def _sales_why_followup(turn, session: Session, catalog):
    """Jawab jujur pertanyaan penyebab perubahan penjualan berdasarkan konteks terakhir tanpa melompat tanggal."""
    ctx = session.last_context
    if not isinstance(ctx, dict) or not _WHY_SALES_RE.search(turn.body or ""):
        return None
    if _EXPLICIT_TIME_RE.search(turn.body or ""):
        return None
    entity_id = ctx.get("entity_id") or session.entity
    if not entity_id or entity_id not in turn.entities:
        return None
    if ctx.get("tool") != "compare_periods" or ctx.get("metric") != "cash":
        return None
    period_a, period_b = ctx.get("period_a"), ctx.get("period_b")
    if not period_a or not period_b:
        return None
    result = execute_tool(
        "compare_periods",
        {"entity_id": entity_id, "metric": "cash", "period_a": period_a, "period_b": period_b},
        turn=turn,
        catalog=catalog,
    )
    if not result.get("found"):
        return None
    unit = _short_unit(entity_id, result["entity_name"])
    ci = result["deltas"]["cash_in"]
    delta = Decimal(ci["delta"])
    pct = _format_pct_id(ci.get("pct_change"))
    pa_label = _format_period_label(period_a)
    pb_label = _format_period_label(period_b)
    if delta < 0:
        lead = (
            f"Penjualan (kas masuk) {unit} pada {pb_label} turun {_money(str(abs(delta)))} ({pct}) "
            f"dibanding {pa_label}."
        )
    elif delta > 0:
        lead = (
            f"Penjualan (kas masuk) {unit} pada {pb_label} tidak menurun, melainkan naik "
            f"{_money(str(delta))} ({pct}) dibanding {pa_label}."
        )
    else:
        lead = f"Penjualan (kas masuk) {unit} pada {pb_label} tetap sama dibanding {pa_label}."
    honesty = (
        "Buku kas harian uji belum mencatat rincian per produk, jumlah transaksi, atau pelanggan "
        "untuk menjelaskan penyebab perubahan penjualan."
    )
    card = format_tool_result_deterministic(result)
    return replace(session, entity=entity_id, offer=None, waiting="", prompt_id=""), sections(f"{lead}\n{honesty}", card)


def format_tool_result_deterministic(result: dict) -> str:
    """Delegasikan seluruh pemformatan kartu ke sumber tunggal card_formatters.py."""
    tool = result.get("tool", "")
    unit = _short_unit(result.get("entity_id", ""), result.get("entity_name", ""))
    if not result.get("found"):
        return f"Data untuk {unit} pada periode yang diminta belum tersedia pada buku uji."

    if tool == "get_top_suppliers_ap":
        return format_top_suppliers_card(result, unit=unit)
    if tool == "compare_periods":
        return format_compare_periods_card(result, unit=unit)
    if tool == "get_credit_purchases":
        return format_filtered_purchases_card(result, unit=unit)
    if tool == "get_open_ap":
        return format_open_ap_card(result, unit=unit)
    return f"Ringkasan data {unit} berhasil diambil."


def _render_tool_card(call_name: str, call_args: dict, result: dict, turn, catalog) -> tuple[Query | None, Any, str]:
    """Render satu hasil tool melalui satu sumber format tunggal (business_chat.py atau card_formatters.py)."""
    std_query = _tool_to_standard_query(call_name, call_args, turn)
    if std_query is not None:
        std_response = respond(std_query, catalog=catalog, board_delivery_enabled=False)
        return std_query, std_response, std_response.text
    return None, None, format_tool_result_deterministic(result)


def route_with_llm(
    turn,
    session: Session,
    today: date,
    catalog,
    llm_client,
    *,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
    metrics=None,
):
    """Jalankan Lapis 2 LLM untuk memetakan pesan bebas ke tool deterministik."""
    if llm_client is None or not llm_client.config.enabled:
        return None
    if "@" in turn.body or find_pii_violations(turn.body):
        return None

    if mistake_logger is not None and _CORRECTION_RE.search(turn.body or ""):
        prev_tool = (session.last_context or {}).get("tool", "") if isinstance(session.last_context, dict) else ""
        mistake_logger.record(
            company_id=turn.company_id,
            entity_id=session.entity or "",
            reason="user_correction",
            question=turn.body,
            tool=prev_tool,
            note=_context_summary(session),
        )

    direct_followup = _sales_why_followup(turn, session, catalog)
    if direct_followup is not None:
        return direct_followup

    learned_rules = (
        tuple(r["rule_text"] for r in learning_store.list_rules(turn.company_id))
        if learning_store is not None
        else ()
    )

    try:
        llm_resp = llm_client.complete(
            system_prompt=_router_system_prompt(turn, session, today, learned_rules=learned_rules),
            user_prompt=turn.body,
            tools=TOOL_SCHEMAS,
            today=today,
        )
    except LLMError as exc:
        LOG.warning("Panggilan LLM gagal (%s): %s", type(exc).__name__, exc)
        return replace(session, offer=None, waiting="", prompt_id=""), _LLM_UNAVAILABLE

    if metrics is not None:
        metrics.increment("layer2_llm")

    calls = llm_resp.tool_calls[:_MAX_TOOL_CALLS]
    if not calls:
        return None

    wants_detail = bool(_DETAIL_REQUEST_RE.search(turn.body or ""))
    results = []
    for call in calls:
        call_args = dict(call.args)
        if wants_detail and call.name in ("get_credit_purchases", "get_open_ap") and not call_args.get("detail"):
            call_args["detail"] = True
        try:
            res = execute_tool(call.name, call_args, turn=turn, catalog=catalog)
        except PermissionError:
            return (
                session,
                "Maaf, unit bisnis tersebut tidak termasuk dalam hak akses Anda. Ketik ganti unit untuk melihat unit yang tersedia.",
            )
        except (ValueError, KeyError, TypeError):
            continue
        results.append((call, call_args, res))

    if not results:
        return None

    first_call, first_args, first_res = results[0]
    next_entity = first_res.get("entity_id") or session.entity
    next_ctx = _build_last_context(first_call, first_res)
    if first_args.get("detail"):
        next_ctx["detail"] = True
    next_recent = _append_recent_turn(session, turn.body, first_call.name, next_entity)

    rendered_items = [_render_tool_card(c.name, c_args, res, turn, catalog) for c, c_args, res in results]
    std_query, std_response, _ = rendered_items[0] if len(rendered_items) == 1 else (None, None, "")
    card_text = "\n\n".join(text for _, _, text in rendered_items)

    next_session = (
        replace(
            session,
            entity=std_query.entity_id,
            topic=std_query.topic,
            period=std_query.period,
            flow=std_query.flow,
            offer=std_response.offer if std_response is not None else None,
            waiting="",
            prompt_id="",
            last_context=next_ctx,
            recent_turns=next_recent,
        )
        if std_query is not None
        else replace(
            session,
            entity=next_entity,
            offer=None,
            waiting="",
            prompt_id="",
            last_context=next_ctx,
            recent_turns=next_recent,
        )
    )

    # Pendekatan 1: kartu angka selalu 100% seragam dari Python; narator hanya menambah
    # 1-2 kalimat pembuka teraudit di atas kartu untuk pertanyaan analitik/penyebab.
    if narrator is not None and llm_client.config.mode == "analyst" and _needs_analyst_lead_in(turn.body):
        tool_payloads = [res for _, _, res in results]
        narrator_kwargs = {
            "today": today,
            "lead_in_only": True,
            "learned_rules": learned_rules,
        }
        if metrics is not None and "metrics" in inspect.signature(narrator).parameters:
            narrator_kwargs["metrics"] = metrics
        lead_in = narrator(
            turn.body,
            tool_payloads,
            llm_client,
            **narrator_kwargs,
        )
        if lead_in:
            return next_session, sections(lead_in, card_text)

    return next_session, card_text
