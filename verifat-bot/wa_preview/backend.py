"""Shared dialogue processing and a durable, ordered queue for the GoWA test adapter."""
import hashlib
import json
import logging
import re
import sqlite3
from dataclasses import asdict, fields, replace
from datetime import date, datetime, timedelta
from decimal import Decimal

from . import chat_words
from .alerts import evaluate_unit_alert, list_registered_alerts, resolve_alert_alias
from .card_formatters import format_compare_periods_card, format_open_ap_card, format_top_suppliers_card
from .contracts_runtime import OutboundMessage, text_message
from .dialogue import Decision, Offer, Query, Session, advance, confirm_offer_message, main_menu_message
from .intake import Turn
from .invoice_ocr import InvoiceOcrError, apply_draft_edit, format_invoice_draft_card
from .invoice_store import DuplicateInvoiceError
from .llm.router import (
    handle_detail_followup,
    handle_learning_command,
    is_layer1_fallback,
    route_with_llm,
)
from .media import MediaError
from .message_layout import sections
from .sources import respond
from .tools_registry import execute_tool
from .verifat import _assert_clean_wa_layout, _format_idr, find_pii_violations
from .voice import VoiceError

LOG = logging.getLogger(__name__)
_DEL_INVOICE_RE = re.compile(r"^hapus draf faktur\s+(\d+)$", re.IGNORECASE)
_SNOOZE_RE = re.compile(r"^(?:tunda|snooze|jeda)(?:\s+(\d{1,2}))?(?:\s*hari)?$", re.IGNORECASE)
_TEST_ALERT_RE = re.compile(
    r"^(?:tes|uji|simulasi)\s+peringatan(?:\s+([a-z0-9_]+))?$",
    re.IGNORECASE,
)
_NUMERIC_EDIT_CMD_RE = re.compile(
    r"^(?:ubah|ganti|koreksi)\s+(?:nominal|jumlah|total|nomor|no)(?:\s+(?:faktur|nota))?(?:\s*(?::|=|\b(?:jadi|menjadi|ke)\b))?\s+.+$",
    re.IGNORECASE,
)


_SCOPE_FIELDS = ("company_id", "device_key", "chat_key", "actor_key")
_PRIVATE = "Mohon ulangi pertanyaannya tanpa data pribadi."
_UNSAFE = "Balasan belum dapat ditampilkan. Ketik menu untuk memilih topik lain."
_QUOTE = "Kutipan itu tidak sesuai dengan sesi ini. Ketik menu untuk memulai permintaan."


def event_key(identifier):
    return hashlib.sha256(identifier.encode()).hexdigest()


def scope_key(profile):
    return event_key(json.dumps([profile[k] for k in _SCOPE_FIELDS]))


def route_key(route):
    return event_key(json.dumps(route))


def _scope(profile, route_digest):
    return event_key("gowa:" + scope_key(profile) + ":" + route_digest)


def _access(entities):
    # Order is significant when the operator replies with a unit number.
    return event_key(json.dumps(list(entities.items())))


def _begin(db):
    db.execute("PRAGMA secure_delete=ON")
    db.execute("BEGIN IMMEDIATE")


def initialize(db):
    with db:
        _begin(db)
        db.execute("""CREATE TABLE IF NOT EXISTS sessions (
            scope TEXT PRIMARY KEY, state TEXT NOT NULL, access TEXT)""")
        db.execute("""CREATE TABLE IF NOT EXISTS turns (
            scope TEXT NOT NULL, event_key TEXT NOT NULL, entity TEXT NOT NULL,
            topic TEXT, period TEXT, PRIMARY KEY(scope,event_key))""")
        if "access" not in {r[1] for r in db.execute("PRAGMA table_info(sessions)")}:
            db.execute("ALTER TABLE sessions ADD COLUMN access TEXT")
            for table in ("sessions", "turns"):
                old = db.execute(f"SELECT DISTINCT scope FROM {table}").fetchall()
                for (scope,) in old:
                    db.execute(f"UPDATE {table} SET scope=? WHERE scope=?", (event_key(scope), scope))
        columns = {row[1] for row in db.execute("PRAGMA table_info(turns)")}
        for name in ("topic", "period"):
            if name not in columns:
                db.execute(f"ALTER TABLE turns ADD COLUMN {name} TEXT")
        db.execute("""CREATE TABLE IF NOT EXISTS outbox (
            id INTEGER PRIMARY KEY, scope TEXT NOT NULL, access TEXT NOT NULL,
            delivery_key TEXT UNIQUE NOT NULL, today TEXT NOT NULL, body TEXT, quoted TEXT,
            status TEXT NOT NULL CHECK(status IN ('QUEUED','PENDING','SENT','REVOKED')),
            proposed_state TEXT, outbound_key TEXT, payload_json TEXT, action_id TEXT,
            media_kind TEXT, media_mime TEXT, media_message_id TEXT)""")
        outbox_cols = {row[1] for row in db.execute("PRAGMA table_info(outbox)")}
        for name in ("payload_json", "action_id", "media_kind", "media_mime", "media_message_id"):
            if name not in outbox_cols:
                db.execute(f"ALTER TABLE outbox ADD COLUMN {name} TEXT")
        db.execute("CREATE INDEX IF NOT EXISTS outbox_status ON outbox(status,id)")
        db.execute("""CREATE UNIQUE INDEX IF NOT EXISTS one_pending_per_scope
                      ON outbox(scope) WHERE status='PENDING'""")


_SESSION_FIELD_NAMES = frozenset(f.name for f in fields(Session))


def _restore(state):
    saved = json.loads(state)
    if "offer_id" in saved:
        saved["prompt_id"] = saved.pop("offer_id")
    if saved.get("offer"):
        saved["offer"] = Offer(**saved["offer"])
    filtered = {k: v for k, v in saved.items() if k in _SESSION_FIELD_NAMES}
    filtered.setdefault("schema_version", 2)
    filtered.setdefault("pending_actions", {})
    return Session(**filtered)


def _private(text):
    if "@" in text:
        return True
    violations = find_pii_violations(text)
    if not violations:
        return False
    # Kecualikan angka nominal/nomor faktur panjang pada perintah koreksi draf dari false-positive rekening mentah.
    if _NUMERIC_EDIT_CMD_RE.fullmatch(" ".join((text or "").strip().split())):
        non_acct = [v for v in violations if "rekening" not in v.lower() and "akun" not in v.lower()]
        return bool(non_acct)
    return True


def _needs_current_reply(state):
    return bool(state.offer or state.waiting or state.scenario or state.pending_rule or state.pending_invoice)


def _resolve_invoice_entity(caption: str, session: Session, entities: dict[str, str]) -> tuple[str, bool]:
    """Tentukan unit target faktur: (1) caption gambar, (2) unit aktif sesi, (3) satu-satunya unit, atau fallback unit pertama."""
    if not entities:
        raise InvoiceOcrError("Akses unit bisnis untuk sesi ini belum tersedia.")
    if caption:
        cleaned = " ".join(caption.casefold().strip(" .?!,").split())
        direct = chat_words.unit_choice(cleaned, entities)
        if direct and direct in entities:
            return direct, False
        for token in cleaned.split():
            cand = chat_words.unit_choice(token, entities)
            if cand and cand in entities:
                return cand, False
    if session.entity and session.entity in entities:
        return session.entity, False
    first_entity = next(iter(entities))
    return first_entity, len(entities) > 1


def _process_media(
    media_kind: str,
    media_message_id: str,
    *,
    caption: str,
    company_id: str,
    entities: dict[str, str],
    session: Session,
    today: date,
    media_phone: str,
    media_fetcher,
    transcriber,
    invoice_extractor,
):
    """Satu helper terpusat untuk memproses audio/gambar secara aman (dipakai baik di luar maupun di dalam _prepare)."""
    if media_kind == "audio":
        if media_fetcher is None or transcriber is None:
            return ("error", "Fitur pesan suara belum diaktifkan pada layanan ini.")
        try:
            audio_media = media_fetcher.fetch(media_message_id, phone=media_phone, expected_kind="audio")
            transcript = transcriber.transcribe(audio_media)
            return ("audio", transcript)
        except (MediaError, VoiceError) as exc:
            return ("error", str(exc))
        except Exception as exc:
            LOG.warning("Galat tak terduga pada pemrosesan suara (%s).", type(exc).__name__)
            return ("error", "Pesan suara belum dapat diproses saat ini. Silakan kirim ulang.")
    if media_kind == "image":
        if media_fetcher is None or invoice_extractor is None:
            return ("error", "Fitur pembacaan foto faktur belum diaktifkan pada layanan ini.")
        if session.pending_invoice:
            return (
                "error",
                'Masih ada draf faktur yang belum dikonfirmasi. Balas "ya" untuk menyimpan atau "batal" untuk membuang draf sebelumnya, lalu kirim foto baru.',
            )
        try:
            target_entity, guessed = _resolve_invoice_entity(caption, session, entities)
            img_media = media_fetcher.fetch(media_message_id, phone=media_phone, expected_kind="image")
            draft = invoice_extractor.extract(
                img_media,
                company_id=company_id,
                entity_id=target_entity,
                entity_name=entities[target_entity],
                today=today,
            )
            return ("image", (target_entity, guessed, draft))
        except (MediaError, InvoiceOcrError) as exc:
            return ("error", str(exc))
        except Exception as exc:
            LOG.warning("Galat tak terduga pada pembacaan foto faktur (%s).", type(exc).__name__)
            return ("error", "Foto faktur belum dapat diproses saat ini. Silakan kirim ulang.")
    return None


def handle_invoice_draft_command(
    turn: Turn,
    session: Session,
    invoice_store,
    *,
    today: date | None = None,
    metrics=None,
    defer_side_effects: list | None = None,
    delivery_key: str | None = None,
):
    """Tangani konfirmasi, koreksi cepat, lihat daftar, dan hapus draf faktur pembelian tempo dengan RBAC."""
    cleaned = " ".join(re.sub(r"[.?!]+$", "", (turn.body or "").strip().lower()).split())
    allowed_entities = tuple(turn.entities.keys())

    if cleaned in ("lihat draf faktur", "daftar draf faktur", "draf faktur"):
        if invoice_store is None:
            return session, "Penyimpanan antrean draf faktur belum aktif."
        try:
            drafts = invoice_store.list_drafts(turn.company_id, entity_ids=allowed_entities)
        except sqlite3.Error as exc:
            LOG.warning("Gagal membaca draf faktur (%s).", type(exc).__name__)
            return session, "Antrean draf faktur sedang sibuk. Silakan coba lagi sebentar."
        if not drafts:
            return session, "Belum ada draf faktur pembelian tempo di antrean verifikasi tim keuangan."
        rows = [
            f"- {idx}. {item['supplier_name']} ({item['invoice_number']}) sebesar {_format_idr(Decimal(str(item['amount'])))} jatuh tempo {item['due_date']} [{item['entity_name']}]"
            for idx, item in enumerate(drafts, start=1)
        ]
        return (
            session,
            sections(
                "*Antrean Draf Faktur Pembelian Tempo*",
                "\n".join(rows),
                'Ketik "hapus draf faktur <nomor>" untuk menghapus draf tertentu.',
            ),
        )

    del_match = _DEL_INVOICE_RE.fullmatch(cleaned)
    if del_match:
        if invoice_store is None:
            return session, "Penyimpanan antrean draf faktur belum aktif."
        idx = int(del_match.group(1))
        try:
            removed = invoice_store.delete_draft_by_index(turn.company_id, idx, entity_ids=allowed_entities)
        except sqlite3.Error as exc:
            LOG.warning("Gagal menghapus draf faktur (%s).", type(exc).__name__)
            return session, "Antrean draf faktur sedang sibuk. Silakan coba lagi sebentar."
        if not removed:
            return session, f'Draf faktur nomor {idx} tidak ditemukan. Ketik "lihat draf faktur" untuk melihat daftar.'
        return session, f"Draf faktur nomor {idx} ({removed['supplier_name']}, {removed['invoice_number']}) berhasil dihapus."

    if session.pending_invoice:
        if cleaned in ("menu", "kembali", "bantuan"):
            cleared = replace(session, pending_invoice=None, prompt_id="")
            msg = main_menu_message(turn, cleared, prefix="Draf faktur dibatalkan.\n")
            return cleared, msg
        confirm = chat_words.confirmation(cleaned)
        if confirm == "ya" or cleaned in ("simpan", "gas"):
            if invoice_store is None:
                return replace(session, pending_invoice=None, prompt_id=""), "Penyimpanan antrean draf faktur belum aktif."
            draft = dict(session.pending_invoice)
            if draft.get("entity_id") not in turn.entities:
                return (
                    replace(session, pending_invoice=None, prompt_id=""),
                    "Unit bisnis pada draf tidak termasuk hak akses Anda. Draf dibatalkan.",
                )
            amt_idr = _format_idr(Decimal(str(draft["amount"])))

            def _commit_add():
                invoice_store.add_draft(draft, delivery_key=delivery_key)
                if metrics is not None:
                    metrics.increment("invoice_confirmed")

            if defer_side_effects is not None:
                # Validasi duplikat lebih awal sebelum merakit balasan sukses.
                try:
                    existing = invoice_store.list_drafts(turn.company_id, entity_ids=(draft["entity_id"],))
                    inv_no = str(draft["invoice_number"]).lower()
                    sup_l = str(draft["supplier_name"]).lower()
                    for item in existing:
                        if inv_no != "fak-draft":
                            if item["invoice_number"].lower() == inv_no and item["supplier_name"].lower() == sup_l:
                                raise DuplicateInvoiceError("Draf faktur yang sama sudah ada pada antrean verifikasi tim keuangan.")
                        elif (
                            item["supplier_name"].lower() == sup_l
                            and item["purchase_date"] == draft["purchase_date"]
                            and item["amount"] == draft["amount"]
                        ):
                            raise DuplicateInvoiceError("Draf faktur yang sama sudah ada pada antrean verifikasi tim keuangan.")
                except DuplicateInvoiceError as exc:
                    return replace(session, pending_invoice=None, prompt_id=""), str(exc)
                except sqlite3.Error as exc:
                    LOG.warning("Gagal memeriksa draf faktur (%s).", type(exc).__name__)
                    return session, "Antrean draf faktur sedang sibuk. Silakan coba lagi sebentar."
                defer_side_effects.append(_commit_add)
            else:
                try:
                    _commit_add()
                except DuplicateInvoiceError as exc:
                    return replace(session, pending_invoice=None, prompt_id=""), str(exc)
                except sqlite3.Error as exc:
                    LOG.warning("Gagal menyimpan draf faktur (%s).", type(exc).__name__)
                    return session, "Antrean draf faktur sedang sibuk. Silakan coba lagi sebentar."
            return (
                replace(session, pending_invoice=None, prompt_id=""),
                sections(
                    "Draf faktur pembelian tempo berhasil disimpan ke antrean verifikasi tim keuangan (status: PENDING_FINANCE_REVIEW).",
                    f"- Pemasok: {draft['supplier_name']}\n- Nomor: {draft['invoice_number']}\n- Nominal: {amt_idr}\n- Jatuh tempo: {draft['due_date']}",
                    'Ketik "lihat draf faktur" untuk meninjau daftar antrean.',
                ),
            )
        if confirm == "tidak":
            return replace(session, pending_invoice=None, prompt_id=""), "Draf faktur pembelian tempo dibatalkan."
        try:
            edited = apply_draft_edit(session.pending_invoice, turn.body, entities=turn.entities, today=today)
        except InvoiceOcrError as exc:
            return session, str(exc)
        if edited is not None:
            updated_draft, note = edited
            return (
                replace(session, pending_invoice=updated_draft, prompt_id=""),
                format_invoice_draft_card(updated_draft, note=note),
            )
        return session, format_invoice_draft_card(session.pending_invoice)

    return None


def _short_unit_label(entity_id: str, entity_name: str) -> str:
    aliases = chat_words.UNIT_NAMES.get(entity_id)
    return aliases[0].title() if aliases else entity_name


def bind_proactive_alert_session(db, scope: str, access: str, alert_ctx: dict) -> None:
    """Sinkronkan konteks peringatan proaktif terbaru ke sesi pengguna agar balasan langsung juga terbaca."""
    with db:
        _begin(db)
        row = db.execute("SELECT state, access FROM sessions WHERE scope=?", (scope,)).fetchone()
        session = _restore(row[0]) if row else Session()
        if row and row[1] and row[1] != access:
            session = Session()
        updated = replace(
            session,
            entity=str(alert_ctx["entity_id"]),
            topic=str(alert_ctx["topic"]),
            period=str(alert_ctx["period"]),
            flow=str(alert_ctx.get("flow") or ""),
            active_alert=dict(alert_ctx),
            last_context=alert_ctx.get("last_context"),
        )
        db.execute(
            "INSERT OR REPLACE INTO sessions (scope, state, access) VALUES (?, ?, ?)",
            (scope, json.dumps(asdict(updated)), access),
        )


def handle_proactive_alert_command(
    turn: Turn,
    session: Session,
    catalog,
    alert_store,
    *,
    today: date,
    scope: str,
    metrics=None,
):
    """Tangani perintah uji 'tes peringatan' serta Reply Drill-Down dan snooze atas peringatan proaktif."""
    cleaned = " ".join(re.sub(r"[.?!]+$", "", (turn.body or "").strip().lower()).split())

    test_match = _TEST_ALERT_RE.fullmatch(cleaned)
    if test_match:
        if not turn.entities:
            return session, "Akses unit untuk sesi ini belum tersedia."
        kind_arg = (test_match.group(1) or "").lower()
        target_types = resolve_alert_alias(kind_arg)
        if not target_types:
            available = ", ".join(list_registered_alerts())
            return session, f"Jenis peringatan '{kind_arg}' tidak dikenal. Pilihan tersedia: {available}."
        ordered_entities = (
            [session.entity, *[e for e in turn.entities if e != session.entity]]
            if session.entity in turn.entities
            else list(turn.entities)
        )
        chosen = None
        for eid in ordered_entities:
            for atype in target_types:
                chosen = evaluate_unit_alert(turn, eid, atype, catalog, today=today)
                if chosen is not None:
                    break
            if chosen is not None:
                break
        if chosen is None:
            return session, "Tidak ada ambang peringatan keuangan yang terpicu pada unit akses Anda saat ini."
        next_sess = replace(
            session,
            entity=chosen.entity_id,
            topic=chosen.topic,
            period=chosen.period,
            flow=chosen.flow,
            active_alert=chosen.context,
            last_context=chosen.context.get("last_context"),
            waiting="",
            offer=None,
            prompt_id="",
        )
        return next_sess, chosen.text

    alert_ctx = session.active_alert
    if not isinstance(alert_ctx, dict) or not alert_ctx.get("entity_id"):
        return None
    entity_id = str(alert_ctx["entity_id"])
    if entity_id not in turn.entities:
        return None
    entity_name = turn.entities[entity_id]
    short_unit = _short_unit_label(entity_id, entity_name)
    alert_type = str(alert_ctx.get("alert_type") or "")
    period_str = str(alert_ctx.get("period") or today.isoformat())

    snooze_match = _SNOOZE_RE.fullmatch(cleaned)
    if snooze_match:
        days = int(snooze_match.group(1) or "1")
        days = max(1, min(14, days))
        until_day = today + timedelta(days=days)
        if alert_store is not None:
            alert_store.set_snooze(scope, entity_id, alert_type, until_day)
        if metrics is not None:
            metrics.increment("alert_drilldowns")
        return (
            replace(session, active_alert=None, waiting="", offer=None, prompt_id=""),
            f"Peringatan {alert_ctx.get('summary_title', alert_type)} untuk {entity_name} ditunda selama {days} hari (hingga {until_day.isoformat()}).",
        )

    if any(tok in cleaned for tok in ("siapkan draf", "draf tim keuangan", "draf petugas", "teruskan ke tim keuangan")):
        if metrics is not None:
            metrics.increment("alert_drilldowns")
        draft_text = (
            f"Draf untuk tim keuangan\nMohon tindak lanjuti {alert_ctx.get('summary_title', 'peringatan keuangan')}.\n"
            f"{entity_name}\nPeriode {period_str}\n"
            "Simpan draf lokal ini?\nJawab ya atau batal."
        )
        return (
            replace(session, entity=entity_id, topic=str(alert_ctx.get("topic") or "tagihan"), period=period_str, waiting="draft", draft="pending", prompt_id=""),
            draft_text,
        )

    if any(tok in cleaned for tok in ("pemasok terbesar", "siapa pemasok", "peringkat pemasok", "vendor terbesar")):
        if metrics is not None:
            metrics.increment("alert_drilldowns")
        res = execute_tool("get_top_suppliers_ap", {"entity_id": entity_id, "status": "open", "limit": 5}, turn=turn, catalog=catalog)
        if not res.get("found"):
            return session, f"Data peringkat pemasok untuk {short_unit} belum tersedia."
        return (
            replace(session, entity=entity_id, last_context={"tool": "get_top_suppliers_ap", "entity_id": entity_id, "status": "open"}, prompt_id=""),
            format_top_suppliers_card(res, unit=short_unit),
        )

    if any(tok in cleaned for tok in ("bandingkan kas", "bandingkan kemarin", "kas kemarin")):
        if metrics is not None:
            metrics.increment("alert_drilldowns")
        try:
            anchor_dt = date.fromisoformat(period_str[:10])
        except ValueError:
            anchor_dt = today
        prev_dt = anchor_dt - timedelta(days=1)
        res = execute_tool(
            "compare_periods",
            {"entity_id": entity_id, "metric": "cash", "period_a": prev_dt.isoformat(), "period_b": anchor_dt.isoformat()},
            turn=turn,
            catalog=catalog,
        )
        if not res.get("found"):
            return session, f"Data perbandingan kas {short_unit} antara {prev_dt.isoformat()} dan {anchor_dt.isoformat()} belum tersedia."
        return (
            replace(
                session,
                entity=entity_id,
                last_context={"tool": "compare_periods", "entity_id": entity_id, "metric": "cash", "period_a": prev_dt.isoformat(), "period_b": anchor_dt.isoformat()},
                prompt_id="",
            ),
            format_compare_periods_card(res, unit=short_unit),
        )

    if cleaned in ("rincian", "rinciannya", "detail", "detailnya", "daftar faktur", "lihat rincian", "rincian kas keluar", "rincian kas"):
        if metrics is not None:
            metrics.increment("alert_drilldowns")
        if alert_type == "ap_due_urgent" or "faktur" in cleaned:
            res = execute_tool("get_open_ap", {"entity_id": entity_id, "mode": "urgent", "detail": True}, turn=turn, catalog=catalog)
            if not res.get("found"):
                return session, f"Rincian tagihan untuk {short_unit} belum tersedia."
            return (
                replace(session, entity=entity_id, topic="tagihan", period=period_str, last_context={"tool": "get_open_ap", "entity_id": entity_id, "mode": "urgent", "detail": True}, prompt_id=""),
                format_open_ap_card(res, unit=short_unit),
            )
        q = Query(
            company_id=turn.company_id,
            entity_id=entity_id,
            cadence="daily",
            period=period_str,
            topic="harian",
            detail=True,
            entity_name=entity_name,
        )
        resp = respond(q, catalog=catalog, board_delivery_enabled=False)
        return (
            replace(session, entity=entity_id, topic="harian", period=period_str, prompt_id=""),
            resp.text,
        )

    return None


def _prepare(
    db,
    scope,
    turn,
    quoted,
    today,
    catalog,
    board,
    *,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
    metrics=None,
    media_fetcher=None,
    transcriber=None,
    invoice_extractor=None,
    invoice_store=None,
    alert_store=None,
    alert_now: datetime | None = None,
    media_phone: str = "",
    precomputed_media=None,
    defer_side_effects: list | None = None,
    delivery_key: str | None = None,
    return_outbound: bool = False,
):
    state = db.execute("SELECT state,access FROM sessions WHERE scope=?", (scope,)).fetchone()
    session = _restore(state[0]) if state else Session()
    if state and state[1] and state[1] != _access(turn.entities):
        session = Session()
    if session.entity and session.entity not in turn.entities:
        session = Session(pdf=session.pdf)
    ref = None
    quoted_alert_matched = False
    quoted_alert_denied = False
    if quoted:
        if alert_store is not None:
            alert_ctx = alert_store.lookup_message(scope, quoted, now=alert_now)
            if alert_ctx is not None:
                if alert_ctx.get("entity_id") not in turn.entities:
                    quoted_alert_denied = True
                else:
                    quoted_alert_matched = True
                    session = replace(
                        session,
                        entity=str(alert_ctx["entity_id"]),
                        topic=str(alert_ctx["topic"]),
                        period=str(alert_ctx["period"]),
                        flow=str(alert_ctx.get("flow") or ""),
                        active_alert=alert_ctx,
                        last_context=alert_ctx.get("last_context"),
                        waiting="",
                        offer=None,
                        pending_invoice=None,
                    )
        if not quoted_alert_matched and not quoted_alert_denied:
            row = db.execute("SELECT entity,topic,period FROM turns WHERE scope=? AND event_key=?",
                             (scope, quoted)).fetchone()
            ref = tuple(row) if row is not None else None
    routed = None
    voice_prefix = ""
    if quoted_alert_denied:
        routed = (replace(session, active_alert=None, prompt_id=""), "Unit bisnis pada peringatan tersebut tidak lagi termasuk dalam hak akses Anda.")
        decision = Decision(session, "")
    else:
        media_result = precomputed_media
    if not quoted_alert_denied and media_result is None and turn.media_kind in ("audio", "image"):
        media_result = _process_media(
            turn.media_kind,
            turn.media_message_id or turn.event_id,
            caption=turn.body or "",
            company_id=turn.company_id,
            entities=turn.entities,
            session=session,
            today=today,
            media_phone=media_phone,
            media_fetcher=media_fetcher,
            transcriber=transcriber,
            invoice_extractor=invoice_extractor,
        )
    if not quoted_alert_denied and media_result is not None:
        pm_kind, pm_val = media_result
        if pm_kind == "error":
            routed = (session, str(pm_val))
            decision = Decision(session, "")
        elif pm_kind == "audio":
            if metrics is not None:
                metrics.increment("voice_transcribed")
            voice_prefix = f"Pertanyaan terbaca: {pm_val.text}\n\n"
            turn = replace(
                turn,
                body=pm_val.text,
                media_kind=None,
                media_mime=None,
                media_message_id=None,
            )
            decision = Decision(session, "")
        elif pm_kind == "image":
            target_entity, guessed, draft = pm_val
            if target_entity not in turn.entities:
                routed = (session, "Unit bisnis tidak termasuk hak akses Anda.")
                decision = Decision(session, "")
            else:
                if metrics is not None:
                    metrics.increment("invoice_extracted")
                draft_dict = draft.to_dict()
                note = (
                    f'Catatan: Unit dipilih sementara ke {turn.entities[target_entity]}. Ketik "ubah unit <nama>" jika ingin mengganti.'
                    if guessed
                    else ""
                )
                next_entity = session.entity if (guessed and not session.entity) else target_entity
                routed = (
                    replace(
                        session,
                        entity=next_entity,
                        pending_invoice=draft_dict,
                        offer=None,
                        waiting="",
                        prompt_id="",
                        scenario=None,
                        pending_rule="",
                        unit_review="",
                    ),
                    format_invoice_draft_card(draft_dict, note=note),
                )
                decision = Decision(session, "")
        else:
            decision = Decision(session, "")
    else:
        decision = Decision(session, "")

    if routed is None:
        if (not turn.body and not turn.action_id) or _private(turn.body):
            decision = Decision(replace(session, offer=None, prompt_id=""), _PRIVATE)
        elif quoted and not quoted_alert_matched and (ref != (session.entity, session.topic, session.period)
                         or _needs_current_reply(session) and session.prompt_id != quoted):
            reset = (
                Session(pdf=session.pdf)
                if session.waiting or session.scenario
                else replace(session, offer=None, prompt_id="", pending_invoice=None)
            )
            decision = Decision(reset, _QUOTE)
        else:
            alert_cmd = handle_proactive_alert_command(
                turn,
                session,
                catalog,
                alert_store,
                today=today,
                scope=scope,
                metrics=metrics,
            )
            if alert_cmd is not None:
                routed = alert_cmd
                decision = Decision(session, "")
            else:
                invoice_cmd = handle_invoice_draft_command(
                    turn,
                    session,
                    invoice_store,
                    today=today,
                    metrics=metrics,
                    defer_side_effects=defer_side_effects,
                    delivery_key=delivery_key,
                )
                if invoice_cmd is not None:
                    routed = invoice_cmd
                    decision = Decision(session, "")
                else:
                    learned_cmd = handle_learning_command(turn, session, learning_store)
                    if learned_cmd is not None:
                        routed = learned_cmd
                        decision = Decision(session, "")
                    else:
                        detail_cmd = handle_detail_followup(turn, session, catalog)
                        if detail_cmd is not None:
                            routed = detail_cmd
                            decision = Decision(session, "")
                        else:
                            decision = advance(turn, session, today=today)
                            if llm_client is not None and is_layer1_fallback(turn.body, session, decision):
                                routed = route_with_llm(
                                    turn,
                                    session,
                                    today,
                                    catalog,
                                    llm_client,
                                    narrator=narrator,
                                    learning_store=learning_store,
                                    mistake_logger=mistake_logger,
                                    metrics=metrics,
                                )
    outbound: OutboundMessage
    if routed is not None:
        next_state, reply = routed
        if isinstance(reply, OutboundMessage):
            outbound = reply
        elif next_state.pending_rule:
            outbound = confirm_offer_message(reply, kind_prefix="RULE")
        elif next_state.offer and not next_state.offer.choices:
            outbound = confirm_offer_message(reply, kind_prefix="OFFER")
        else:
            outbound = text_message(reply)
    else:
        reply = decision.text
        next_state = decision.session
        if decision.query:
            response = respond(decision.query, catalog=catalog, board_delivery_enabled=board)
            reply = response.text
            next_state = replace(next_state, last_context=None)
            if response.offer:
                next_state = replace(next_state, offer=response.offer)
                if not response.offer.choices:
                    outbound = confirm_offer_message(reply, kind_prefix="OFFER")
                else:
                    outbound = text_message(reply)
            else:
                outbound = text_message(reply)
        else:
            outbound = decision.message if decision.message is not None else text_message(reply)
        if metrics is not None:
            metrics.increment("layer1_action" if decision.route_source == "action_id" else "layer1_regex")
    if voice_prefix:
        outbound = replace(
            outbound,
            text=voice_prefix + outbound.text,
            fallback_text=voice_prefix + outbound.fallback_text,
        )
    next_state = replace(next_state, prompt_id="", pending_actions=outbound.pending_action_map())
    reply = outbound.fallback_text
    try:
        outbound.validate_layout("percakapan bot")
        if "@" in reply or _private(json.dumps(asdict(next_state), ensure_ascii=False)):
            raise ValueError("Data pribadi dalam sesi.")
    except ValueError:
        next_state = Session(pdf=session.pdf)
        outbound = text_message(_UNSAFE)
        reply = outbound.fallback_text
        _assert_clean_wa_layout(reply, "pesan pengganti")
    return (next_state, outbound) if return_outbound else (next_state, reply)


def _save(db, scope, access, state, key):
    if _needs_current_reply(state):
        state = replace(state, prompt_id=key)
    db.execute("INSERT INTO turns (scope,event_key,entity,topic,period) VALUES (?, ?, ?, ?, ?)",
               (scope, key, state.entity, state.topic, state.period))
    db.execute("INSERT OR REPLACE INTO sessions (scope,state,access) VALUES (?, ?, ?)",
               (scope, json.dumps(asdict(state)), access))


def transact(
    db,
    turn,
    today,
    catalog,
    board,
    *,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
    metrics=None,
    media_fetcher=None,
    transcriber=None,
    invoice_extractor=None,
    invoice_store=None,
    alert_store=None,
    alert_now: datetime | None = None,
    media_phone: str = "",
):
    """Commit one local turn. The fixture's incoming ID doubles as its synthetic response ID."""
    scope, key = scope_key(vars(turn)), event_key(turn.event_id)
    quoted = event_key(turn.reply_to) if turn.reply_to else None
    with db:
        _begin(db)
        if db.execute("SELECT 1 FROM turns WHERE scope=? AND event_key=?", (scope, key)).fetchone():
            return None
        state, text = _prepare(
            db,
            scope,
            turn,
            quoted,
            today,
            catalog,
            board,
            llm_client=llm_client,
            narrator=narrator,
            learning_store=learning_store,
            mistake_logger=mistake_logger,
            metrics=metrics,
            media_fetcher=media_fetcher,
            transcriber=transcriber,
            invoice_extractor=invoice_extractor,
            invoice_store=invoice_store,
            alert_store=alert_store,
            alert_now=alert_now,
            media_phone=media_phone,
        )
        _save(db, scope, _access(turn.entities), state, key)
    return text


def enqueue(db, turn, today, *, route_key):
    """Atomically record the inbound event and its work item before returning an acknowledgement."""
    scope = _scope(vars(turn), route_key)
    delivery_key = event_key(scope + event_key(turn.event_id))
    safe_action = None if (turn.action_id and _private(turn.action_id)) else turn.action_id
    with db:
        _begin(db)
        cur = db.execute("""INSERT INTO outbox(scope,access,delivery_key,today,body,quoted,status,action_id,media_kind,media_mime,media_message_id)
            VALUES(?,?,?,?,?,?,'QUEUED',?,?,?,?) ON CONFLICT(delivery_key) DO NOTHING""",
            (scope, _access(turn.entities), delivery_key, today.isoformat(),
             None if _private(turn.body) else turn.body,
             event_key(turn.reply_to) if turn.reply_to else None,
             safe_action, turn.media_kind, turn.media_mime, turn.media_message_id))
    return cur.rowcount == 1


def _authorized(directory, job):
    if callable(directory):
        directory = directory()
    for route, profile in directory.items():
        if (_scope(profile, route_key(route)) == job["scope"] and profile["entities"]
                and _access(profile["entities"]) == job["access"]):
            return route, profile
    return None


def _jobs(db, sql, args=()):
    cur = db.cursor()
    cur.row_factory = sqlite3.Row
    return cur.execute(sql, args)


def _revoke(db, job):
    db.execute("""UPDATE outbox SET status='REVOKED',body=NULL,quoted=NULL,proposed_state=NULL,payload_json=NULL,action_id=NULL,media_kind=NULL,media_mime=NULL,media_message_id=NULL
                  WHERE id=?""", (job["id"],))
    db.execute("DELETE FROM sessions WHERE scope=?", (job["scope"],))
    db.execute("DELETE FROM turns WHERE scope=?", (job["scope"],))
    return "REVOKED"


def _confirm(db, delivery_key, confirmed_id):
    if not isinstance(confirmed_id, str) or not confirmed_id.strip() or len(confirmed_id) > 256:
        return False
    key = event_key(confirmed_id)
    with db:
        _begin(db)
        job = _jobs(db, "SELECT * FROM outbox WHERE delivery_key=? AND status='PENDING'",
                    (delivery_key,)).fetchone()
        if not job:
            return False
        if db.execute("SELECT 1 FROM turns WHERE scope=? AND event_key=?", (job["scope"], key)).fetchone():
            return False
        _save(db, job["scope"], job["access"], _restore(job["proposed_state"]), key)
        db.execute("UPDATE outbox SET status='SENT', proposed_state=NULL, payload_json=NULL, outbound_key=? WHERE id=?",
                   (key, job["id"]))
    return True


def _prefetch_media_outside_lock(
    db,
    job,
    route,
    profile,
    *,
    media_fetcher,
    transcriber,
    invoice_extractor,
):
    """Jalankan unduhan media dan transkripsi/OCR di luar transaksi BEGIN IMMEDIATE agar SQLite tidak terkunci."""
    keys = set(job.keys())
    media_kind = job["media_kind"] if "media_kind" in keys else None
    if media_kind not in ("audio", "image"):
        return None
    media_message_id = (job["media_message_id"] if "media_message_id" in keys else None) or job["delivery_key"]
    state_row = db.execute("SELECT state,access FROM sessions WHERE scope=?", (job["scope"],)).fetchone()
    session = _restore(state_row[0]) if state_row else Session()
    if state_row and state_row[1] and state_row[1] != _access(profile["entities"]):
        session = Session()
    return _process_media(
        media_kind,
        media_message_id,
        caption=job["body"] or "",
        company_id=profile["company_id"],
        entities=profile["entities"],
        session=session,
        today=date.fromisoformat(job["today"]),
        media_phone=route[1],
        media_fetcher=media_fetcher,
        transcriber=transcriber,
        invoice_extractor=invoice_extractor,
    )


def deliver_next(
    db,
    *,
    directory,
    catalog,
    send,
    board=False,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
    metrics=None,
    media_fetcher=None,
    transcriber=None,
    invoice_extractor=None,
    invoice_store=None,
    alert_store=None,
):
    """Pass a directory loader to refresh access after preparation, before committing to send."""
    peek = _jobs(db, """SELECT q.* FROM outbox q WHERE q.status='QUEUED' AND NOT EXISTS (
        SELECT 1 FROM outbox p WHERE p.scope=q.scope AND p.status='PENDING')
        ORDER BY q.id LIMIT 1""").fetchone()
    if peek is None:
        return None
    peek_auth = _authorized(directory, peek)
    precomputed_media = (
        _prefetch_media_outside_lock(
            db,
            peek,
            peek_auth[0],
            peek_auth[1],
            media_fetcher=media_fetcher,
            transcriber=transcriber,
            invoice_extractor=invoice_extractor,
        )
        if peek_auth
        else None
    )

    with db:
        _begin(db)
        job = _jobs(db, """SELECT q.* FROM outbox q WHERE q.id=? AND q.status='QUEUED' AND NOT EXISTS (
            SELECT 1 FROM outbox p WHERE p.scope=q.scope AND p.status='PENDING')""",
            (peek["id"],)).fetchone()
        if job is None:
            return None
        auth = _authorized(directory, job)
        if not auth:
            return _revoke(db, job)
        route, profile = auth
        key = job["delivery_key"]
        keys = set(job.keys())
        action_id = job["action_id"] if "action_id" in keys else None
        media_kind = job["media_kind"] if "media_kind" in keys else None
        media_mime = job["media_mime"] if "media_mime" in keys else None
        media_message_id = job["media_message_id"] if "media_message_id" in keys else None
        turn = Turn(
            **profile,
            event_id=key,
            timestamp="",
            body=job["body"] or "",
            reply_to=None,
            action_id=action_id,
            media_kind=media_kind,
            media_mime=media_mime,
            media_message_id=media_message_id,
        )
        deferred_effects: list = []
        try:
            state, outbound = _prepare(
                db,
                job["scope"],
                turn,
                job["quoted"],
                date.fromisoformat(job["today"]),
                catalog,
                board,
                llm_client=llm_client,
                narrator=narrator,
                learning_store=learning_store,
                mistake_logger=mistake_logger,
                metrics=metrics,
                media_fetcher=media_fetcher,
                transcriber=transcriber,
                invoice_extractor=invoice_extractor,
                invoice_store=invoice_store,
                alert_store=alert_store,
                media_phone=route[1],
                precomputed_media=precomputed_media,
                defer_side_effects=deferred_effects,
                delivery_key=key,
                return_outbound=True,
            )
        except (ValueError, TypeError, LookupError, ArithmeticError, AttributeError, FileNotFoundError) as exc:
            LOG.warning("Persiapan balasan gagal (%s); mengirim pesan pengganti aman.", type(exc).__name__)
            deferred_effects.clear()
            state, outbound = Session(), text_message(_UNSAFE)
            _assert_clean_wa_layout(outbound.fallback_text, "pesan pengganti")
        if not _authorized(directory, job):
            deferred_effects.clear()
            return _revoke(db, job)
        for effect in deferred_effects:
            effect()
        db.execute("""UPDATE outbox SET status='PENDING',proposed_state=?,payload_json=?,body=NULL,quoted=NULL,action_id=NULL,media_kind=NULL,media_mime=NULL,media_message_id=NULL
                      WHERE id=?""", (
            json.dumps(asdict(state)),
            json.dumps(outbound.to_contract_dict(), ensure_ascii=False),
            job["id"],
        ))

    # PENDING must be committed before handing the message to the transport.
    payload = outbound if getattr(send, "supports_outbound", False) else outbound.fallback_text
    try:
        confirmed_id = send(route, payload, key)
    except Exception as exc:
        LOG.warning("Pengiriman pesan tertunda (%s).", type(exc).__name__)
        return "PENDING"
    return "SENT" if _confirm(db, key, confirmed_id) else "PENDING"


def reconcile_pending(db, *, directory, lookup):
    """Finalize only receipts that lookup(route, delivery_key) confirms. Never call send here."""
    pending = _jobs(db, "SELECT * FROM outbox WHERE status='PENDING' ORDER BY id").fetchall()
    count = 0
    for job in pending:
        if auth := _authorized(directory, job):
            key = job["delivery_key"]
            confirmed_id = lookup(auth[0], key)
            count += _confirm(db, key, confirmed_id)
    return count
