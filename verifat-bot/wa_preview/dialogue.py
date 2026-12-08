import re
from dataclasses import dataclass, field, replace
from datetime import date, timedelta

from .contracts_runtime import (
    InteractiveAction,
    OutboundMessage,
    buttons_message,
    list_message,
    text_message,
)
from .intake import Turn
from .business_examples import COMPANY
from . import chat_words
from .message_layout import sections
from .report_dates import DateHint, INTERVAL, MONTH_RANGE, MONTH_SINGLE, bounds, date_value, display_period, monthly_period, report_period
from .simulation import advance_simulation
from .verifat import find_pii_violations

_STATIC_MENU_ACTIONS = {
    "ACT:MENU:1": "1",
    "ACT:MENU:2": "2",
    "ACT:MENU:3": "3",
    "ACT:MENU:4": "4",
    "ACT:MENU:5": "5",
}


def main_menu(turn, session):
    unit_name = turn.entities.get(session.entity) if session.entity else ""
    unit_line = f"Unit aktif: {unit_name}" if unit_name else "Unit aktif: belum dipilih"
    return sections(
        f"*Mau cek apa?*\n{unit_line}",
        "1. Kas hari ini\n2. Tagihan\n3. Laporan\n4. Ganti unit\n5. Bantuan petugas",
        "Balas angka atau langsung ketik pertanyaan.",
    )
TOPIC_HELP = {
    "kas": 'Ketik "kas hari ini", lalu "rincian" untuk melihat komponennya.',
    "tagihan": ('Ketik "tagihan pekan ini", lalu pilih unit jika diminta.'
                '\nKetik "rincian" untuk melihat komponen yang tersedia.'),
    "laporan": ('Ketik "laporan", lalu pilih siklus, misalnya "bulanan".'
                '\nUntuk menentukan periode, coba "bulanan 2026-11".'),
    "simulasi": ('Jika Anda memiliki akses ke buku uji Alpha, coba "Kalau harga naik 5%?"'
                 '\nLanjutkan dengan "Kalau volumenya juga turun 5%?" untuk menguji kedua asumsi sekaligus.'),
    "belanja": 'Ketik "belanja 2026-11" untuk melihat belanja, tagihan terbuka, dan tagihan lewat tempo.',
    "pembelian": 'Ketik "pembelian bahan baku kuliner" atau "pembelian tempo ritel oktober" untuk melihat rekap faktur tempo.',
    "harian": 'Ketik "harian", lalu balas dengan satu tanggal, misalnya "6 Desember 2026".',
    "mingguan": 'Ketik "mingguan pekan ini" atau "mingguan 30 Nov sampai 6 Des 2026".',
    "bulanan": 'Ketik "bulanan oktober" atau "bulanan november" untuk membuka laporan bulanan uji.',
    "triwulanan": 'Ketik "triwulanan 2026-09" untuk membuka laporan triwulan ketiga.',
    "tahunan": 'Ketik "tahunan 2026-12" untuk membuka laporan tahunan.',
}
NET_DEFINITION = "Arus kas bersih adalah kas masuk dikurangi kas keluar."
CYCLES = {str(n): cycle for n, cycle in enumerate(("harian", "mingguan", "bulanan", "triwulanan", "tahunan"), 1)}
PERIOD_MENU = "Pilih laporan yang ingin Anda lihat.\n" + "\n".join(f"{n}. {topic.title()}" for n, topic in CYCLES.items())
TOPICS = {"kas": "daily", "tagihan": "weekly", "harian": "daily", "mingguan": "weekly",
          "bulanan": "monthly", "triwulanan": "quarterly", "tahunan": "annual", "belanja": "spend_monthly",
          "pembelian": "credit_purchases", "simulasi": "simulation"}
DATE_PROMPTS = {
    "harian": "Mau cek tanggal berapa?",
    "mingguan": "Mau cek dari tanggal berapa sampai tanggal berapa?",
    "bulanan": "Mau cek laporan bulanan untuk bulan apa?\nTersedia: Oktober 2026, November 2026.",
}


@dataclass(frozen=True)
class Offer:
    topic: str
    period: str
    detail: bool = False
    question: str = ""
    flow: str = ""
    choices: tuple[str, ...] = ()
    clarified: bool = False

    def __post_init__(self):
        object.__setattr__(self, "choices", tuple(self.choices))


@dataclass(frozen=True)
class Reply:
    text: str
    offer: Offer | None = None


@dataclass(frozen=True)
class Session:
    entity: str = ""
    pdf: str = ""
    topic: str = ""
    period: str = ""
    waiting: str = ""
    draft: str = ""
    detail: bool = False
    offer: Offer | None = None
    prompt_id: str = ""
    unit_review: str = ""
    flow: str = ""
    active_flow: str = ""
    scenario: dict | None = None
    last_context: dict | None = None
    recent_turns: tuple[dict, ...] = ()
    pending_rule: str = ""
    pending_invoice: dict | None = None
    active_alert: dict | None = None
    schema_version: int = 2
    pending_actions: dict[str, str] = field(default_factory=dict)

    def __post_init__(self):
        object.__setattr__(self, "recent_turns", tuple(self.recent_turns or ()))
        object.__setattr__(self, "pending_actions", dict(self.pending_actions or {}))


@dataclass(frozen=True)
class Query:
    company_id: str
    entity_id: str
    cadence: str
    period: str
    topic: str
    detail: bool = False
    entity_name: str = ""
    flow: str = ""
    scenario: dict | None = None


@dataclass(frozen=True)
class Decision:
    session: Session
    text: str = ""
    query: Query | None = None
    confidence: float = 1.0
    route_source: str = "exact"
    needs_llm: bool = False
    message: OutboundMessage | None = None


def main_menu_message(turn, session, *, prefix: str = "") -> OutboundMessage:
    unit_name = turn.entities.get(session.entity) if session.entity else ""
    unit_line = f"Unit aktif: {unit_name}" if unit_name else "Unit aktif: belum dipilih"
    body = f"{prefix}*Mau cek apa?*\n{unit_line}"
    fallback = f"{prefix}{main_menu(turn, session)}"
    actions = (
        InteractiveAction("ACT:MENU:1", "Kas hari ini", "1", "Cek saldo kas harian"),
        InteractiveAction("ACT:MENU:2", "Tagihan", "2", "Cek tagihan dan utang usaha"),
        InteractiveAction("ACT:MENU:3", "Laporan", "3", "Pilih siklus laporan"),
        InteractiveAction("ACT:MENU:4", "Ganti unit", "4", "Pindah unit bisnis aktif"),
        InteractiveAction("ACT:MENU:5", "Bantuan petugas", "5", "Siapkan draf untuk tim keuangan"),
    )
    return list_message(
        body,
        actions,
        fallback_text=fallback,
        list_button_label="Pilih Menu",
        section_title="Menu Utama",
        footer="Ketuk menu atau ketik pertanyaan.",
    )


def unit_menu_message(turn, session=None) -> OutboundMessage:
    if session is not None and session.unit_review in turn.entities:
        text = unit_prompt(turn, session)
        confirm_actions = (
            InteractiveAction("ACT:UNIT_CONFIRM:YA", "Ya", "ya"),
            InteractiveAction("ACT:UNIT_CONFIRM:TIDAK", "Pilih unit lain", "tidak"),
        )
        return buttons_message(text, confirm_actions, fallback_text=text)
    fallback = unit_menu(turn)
    unit_actions = tuple(
        InteractiveAction(f"ACT:UNIT:{entity_id}", name, str(idx))
        for idx, (entity_id, name) in enumerate(turn.entities.items(), 1)
    )
    if not unit_actions:
        return text_message(fallback)
    if len(unit_actions) <= 3:
        return buttons_message("Untuk unit mana?", unit_actions, fallback_text=fallback)
    return list_message(
        "Untuk unit mana?",
        unit_actions[:10],
        fallback_text=fallback,
        list_button_label="Pilih Unit",
        section_title="Daftar Unit",
    )


def cycle_menu_message() -> OutboundMessage:
    actions = tuple(
        InteractiveAction(f"ACT:CYCLE:{num}", topic.title(), str(num))
        for num, topic in CYCLES.items()
    )
    return list_message(
        "Pilih laporan yang ingin Anda lihat.",
        actions,
        fallback_text=PERIOD_MENU,
        list_button_label="Pilih Siklus",
        section_title="Siklus Laporan",
    )


def pdf_prompt_message() -> OutboundMessage:
    text = "Mau ekspor PDF lokal saat pelaporan? Jawab ya atau tidak.\nDemo ini mencatat pilihan Anda."
    actions = (
        InteractiveAction("ACT:PDF:YA", "Ya", "ya"),
        InteractiveAction("ACT:PDF:TIDAK", "Tidak", "tidak"),
    )
    return buttons_message(text, actions, fallback_text=text)


def confirm_offer_message(
    text: str,
    *,
    kind_prefix: str = "OFFER",
    yes_label: str = "Ya",
    no_label: str = "Tidak",
) -> OutboundMessage:
    actions = (
        InteractiveAction(f"ACT:{kind_prefix}:YA", yes_label, "ya"),
        InteractiveAction(f"ACT:{kind_prefix}:TIDAK", no_label, "tidak"),
    )
    return buttons_message(text, actions, fallback_text=text)


def help_for(topic, turn, session):
    if topic == "kas" and turn.company_id == COMPANY:
        names = {k: chat_words.UNIT_NAMES[k][0].title() for k in turn.entities if k in chat_words.UNIT_NAMES}
        if names:
            name = names.get(session.entity) or next(iter(names.values()))
            return (f'Untuk mencari tanggal di buku contoh, ketik "Kas {name} ada tanggal berapa?"'
                    '\nPilih salah satu tanggal yang tersedia.'
                    '\nSetelah saldo muncul, coba "Kenapa saldo turun?" atau "Rincian".')
    return TOPIC_HELP[topic]


def unit_menu(turn):
    choices = [f"{i}. {name}" for i, name in enumerate(turn.entities.values(), 1)]
    return "Untuk unit mana?\n" + "\n".join(choices)


def unit_prompt(turn, session):
    if session.unit_review in turn.entities:
        name = turn.entities[session.unit_review]
        return f"Maksud Anda {name}? Balas ya atau tulis nama unit yang sesuai."
    return unit_menu(turn)


def period_for(topic, value, today):
    if topic == "belanja":
        return period_for("bulanan", value.removeprefix("bulan "), today)
    if topic == "pembelian":
        return "" if not value else report_period("pembelian", value, today)
    if topic == "bulanan":
        return monthly_period(value, today)
    if topic == "kas":
        return report_period("harian", value or "hari ini", today)
    if topic in ("harian", "mingguan"):
        return report_period(topic, value, today)
    cadence = TOPICS[topic]
    if re.fullmatch(r"\d{4}-\d{2}(-\d{2})?", value):
        day = cadence in ("daily", "weekly")
        parsed = date.fromisoformat(value if day else value + "-01")
        if cadence == "quarterly" and parsed.month % 3 or cadence == "annual" and parsed.month != 12:
            raise ValueError
        return value
    if cadence == "weekly" and value in ("", "pekan ini", "minggu ini", "pekan lalu", "minggu lalu"):
        return (today + timedelta(days=6 - today.weekday() - 7 * value.endswith("lalu"))).isoformat()
    if topic == "tagihan" and value:
        return report_period("mingguan", value, today)
    if cadence not in ("monthly", "quarterly", "annual") or value not in ("", "ini", "lalu"):
        raise ValueError
    span = {"monthly": 1, "quarterly": 3, "annual": 12}[cadence]
    index = today.year * 12 + ((today.month - 1) // span + 1) * span - 1
    year, month = divmod(index - span * (value == "lalu"), 12)
    return f"{year:04d}-{month + 1:02d}"


def period_prompt(topic):
    if topic == "kas":
        topic = "harian"
    return DATE_PROMPTS.get(topic, "Periode belum sesuai. Masukkan kembali periode penutupan.")


def date_error(topic, error):
    hint = str(error) if isinstance(error, DateHint) else "Tanggal belum terbaca."
    return hint + " " + period_prompt(topic)


def resolve(turn, session, detail=False):
    if session.topic != "simulasi":
        session = replace(session, scenario=None)
    if not turn.entities:
        return Decision(Session(), "Akses unit untuk sesi ini belum tersedia.")
    if not session.pdf:
        msg = pdf_prompt_message()
        return Decision(replace(session, waiting="pdf"), msg.fallback_text, message=msg)
    if not session.entity:
        if len(turn.entities) > 1 or session.unit_review:
            msg = unit_menu_message(turn, session)
            return Decision(replace(session, waiting="unit"), msg.fallback_text, message=msg)
        session = replace(session, entity=next(iter(turn.entities)))
    session = replace(session, waiting="")
    if (session.topic in ("harian", "mingguan", "kas") or (session.topic == "bulanan" and turn.company_id == COMPANY)) and not session.period and session.flow != "dates":
        return Decision(replace(session, waiting="period"), period_prompt(session.topic))
    if session.topic:
        effective_flow = session.flow or (session.active_flow if detail and session.topic == "tagihan" else "")
        next_active = (
            effective_flow
            if session.topic == "tagihan" and effective_flow in ("overdue", "urgent", "due_week")
            else (session.active_flow if detail and session.topic == "tagihan" else "")
        )
        query = Query(turn.company_id, session.entity, TOPICS[session.topic], session.period,
                      session.topic, detail or session.detail, turn.entities[session.entity], flow=effective_flow,
                      scenario=session.scenario)
        return Decision(replace(session, flow="", active_flow=next_active), query=query)
    msg = main_menu_message(turn, session)
    return Decision(session, msg.fallback_text, message=msg)


def looks_like_date(value):
    return bool(re.match(r"(?:\d|kemarin\b|hari ini\b|dua hari\b|ini$)", date_value(value)))


def date_choice(choices, value, today, *, numbered=True):
    if numbered:
        idx = chat_words.spoken_index(value, len(choices))
        if idx is not None:
            return choices[idx - 1]
    index = re.fullmatch(r"(?:(?:nomor|no\.?) )?(\d{1,2})", value)
    if index and numbered:
        n = int(index[1])
        return choices[n - 1] if 1 <= n <= len(choices) else None
    matches = []
    for period in choices:
        anchor = today if re.search(r"\b(?:ini|kemarin|lalu)\b", value) else date.fromisoformat(period)
        try:
            if report_period("harian", value, anchor) == period:
                matches.append(period)
        except (ValueError, OverflowError):
            continue
    if len(matches) > 1:
        raise DateHint("Ada beberapa tanggal yang cocok. Tulis tanggal lengkap beserta bulan dan tahunnya.")
    if matches:
        return matches[0]
    if re.fullmatch(r"(?:(?:nomor|no\.?)\s+)?\d{1,2}", date_value(value)):
        return None
    if looks_like_date(value):
        return report_period("harian", value, today)
    return None


def clarify_offer(turn, session, offer, hint=""):
    if offer.clarified:
        return Decision(session, "Kita lewati dulu. Silakan lanjut dengan pertanyaan lain.")
    heading = turn.entities[session.entity]
    if offer.period:
        period = display_period(offer.period)
        if period not in offer.question:
            heading += "\n" + period
    question = offer.question or "Mau lanjut dengan pilihan tadi?"
    text = "\n".join(part for part in (heading, hint, question) if part)
    return Decision(replace(session, offer=replace(offer, clarified=True)), text)


def _resolve_action_id(turn: Turn, session: Session) -> tuple[str | None, str | None]:
    """Validasi action_id interaktif terhadap pending_actions sesi dan hak akses unit."""
    if not turn.action_id:
        return None, None
    action_id = turn.action_id.strip()
    if action_id in session.pending_actions:
        if action_id.startswith("ACT:UNIT:"):
            entity_id = action_id.removeprefix("ACT:UNIT:")
            if entity_id not in turn.entities:
                return None, "Unit tidak termasuk dalam hak akses Anda. Ketik ganti unit."
        return session.pending_actions[action_id], None
    if action_id in _STATIC_MENU_ACTIONS:
        return _STATIC_MENU_ACTIONS[action_id], None
    return None, "Pilihan tombol ini sudah tidak aktif. Ketik menu atau pilih opsi terbaru."


def _handle_pending_offer(turn: Turn, session: Session, pending: Offer, typed: str, word: str, today: date) -> Decision | None:
    response = chat_words.confirmation(typed, reading=True)
    if pending.choices and not chat_words.date_request(word, session.topic):
        value = re.sub(r"^(?:pilih|buka|lihat|cek|yang) ", "", word)
        try:
            period = date_choice(pending.choices, value, today, numbered=pending.flow != "calendar")
        except (ValueError, OverflowError) as error:
            hint = str(error) if isinstance(error, DateHint) else "Tanggal belum terbaca."
            return clarify_offer(turn, session, pending, hint)
        if period:
            return resolve(turn, replace(session, topic=pending.topic, period=period, detail=False))
        if response == "ya" or looks_like_date(value) or value.startswith("nomor "):
            return clarify_offer(turn, session, pending)
    elif response == "ya":
        return resolve(turn, replace(session, topic=pending.topic, period=pending.period,
                                     detail=pending.detail, flow=pending.flow))
    if response == "tidak":
        return Decision(session, "Baik, kita lewati dulu. Ketik menu kalau mau cek yang lain.")
    return None


def _handle_waiting_state(turn: Turn, session: Session, typed: str, word: str) -> Decision | None:
    if session.waiting == "unit" and typed not in ("menu", "kembali", "batal", "bantuan", "ganti unit"):
        entity = chat_words.unit_choice(typed, turn.entities)
        if session.unit_review in turn.entities:
            response = chat_words.confirmation(typed)
            if response == "ya":
                entity = session.unit_review
            elif response == "tidak":
                msg = unit_menu_message(turn)
                return Decision(replace(session, unit_review=""), msg.fallback_text, message=msg)
        if entity is not None:
            updated = replace(session, entity=entity, waiting="", unit_review="")
            if not updated.topic:
                msg = main_menu_message(turn, updated)
                return Decision(updated, msg.fallback_text, message=msg)
            return resolve(turn, updated)
    if word in ("menu", "bantuan", "kembali", "batal", "halo", "hai"):
        reset = Session(entity=session.entity, pdf=session.pdf)
        prefix = "Draf dibatalkan.\n" if session.draft and word == "batal" else ""
        msg = main_menu_message(turn, reset, prefix=prefix)
        return Decision(reset, msg.fallback_text, message=msg)
    if word == "ganti unit" or (word == "4" and not session.waiting):
        msg = unit_menu_message(turn)
        return Decision(Session(pdf=session.pdf, waiting="unit"), msg.fallback_text, message=msg)
    if session.waiting == "pdf":
        confirm = chat_words.confirmation(typed)
        if confirm in ("ya", "tidak"):
            return resolve(turn, replace(session, pdf=confirm, waiting=""))
        text = "Untuk pilihan PDF lokal, jawab ya atau tidak."
        return Decision(session, text, message=confirm_offer_message(text, kind_prefix="PDF"))
    if session.waiting == "unit":
        msg = unit_menu_message(turn, session)
        return Decision(session, msg.fallback_text, message=msg)
    if session.waiting == "draft":
        confirm = chat_words.confirmation(typed)
        if confirm in ("ya", "konfirmasi"):
            return Decision(replace(session, draft="draft_ready", waiting=""), "Draf siap di sesi lokal. Anda dapat meneruskannya sendiri ke tim keuangan.")
        if confirm == "tidak":
            cleared = replace(session, draft="", waiting="")
            msg = main_menu_message(turn, cleared, prefix="Draf dibatalkan.\n")
            return Decision(cleared, msg.fallback_text, message=msg)
        text = "Simpan draf lokal ini?\nJawab ya atau batal."
        return Decision(session, text, message=confirm_offer_message(text, kind_prefix="DRAFT", no_label="Batal"))
    if word in ("petugas", "bantuan petugas") or (word == "5" and not session.waiting):
        if not session.topic or not session.entity or not session.period:
            if session.waiting == "period" and session.topic in DATE_PROMPTS:
                return Decision(session, DATE_PROMPTS[session.topic])
            return Decision(session, "Pilih dulu kas, tagihan, atau laporan agar draf memiliki topik dan periode.")
        draft_text = (
            f"Draf untuk tim keuangan\nMohon periksa {session.topic}.\n"
            f"{turn.entities[session.entity]}\nPeriode {session.period}\n"
            "Simpan draf lokal ini?\nJawab ya atau batal."
        )
        return Decision(
            replace(session, waiting="draft", draft="pending"),
            draft_text,
            message=confirm_offer_message(draft_text, kind_prefix="DRAFT", no_label="Batal"),
        )
    return None


def _tag_action_source(decision: Decision, from_action: bool) -> Decision:
    if from_action and not decision.needs_llm:
        return replace(decision, route_source="action_id")
    return decision


def advance(turn: Turn, session: Session, *, today: date) -> Decision:
    pending = session.offer if session.entity in turn.entities and not session.waiting else None
    action_body, action_error = _resolve_action_id(turn, session)
    from_action = action_body is not None
    session = replace(session, offer=None, prompt_id="", pending_actions={})
    if action_error:
        msg = main_menu_message(turn, session, prefix=action_error + "\n")
        return Decision(session, msg.fallback_text, message=msg, route_source="action_id")
    raw_body = action_body if action_body is not None else turn.body
    if find_pii_violations(raw_body):
        return Decision(session, "Mohon ulangi pertanyaannya tanpa data pribadi.")
    if session.entity and session.entity not in turn.entities:
        session = Session(pdf=session.pdf)
    typed = " ".join(raw_body.casefold().strip(" .?!").split())
    word = chat_words.command(typed)
    topic_help = re.fullmatch(r"(?:bantuan|help|panduan|contoh) (.+)", word)
    if topic_help and topic_help[1] in TOPIC_HELP:
        choice = pending if pending and pending.choices and topic_help[1] == pending.topic else None
        return _tag_action_source(Decision(replace(session, offer=choice), help_for(topic_help[1], turn, session)), from_action)
    if pending:
        offered = _handle_pending_offer(turn, session, pending, typed, word, today)
        if offered is not None:
            return _tag_action_source(offered, from_action)
    waiting_decision = _handle_waiting_state(turn, session, typed, word)
    if waiting_decision is not None:
        return _tag_action_source(waiting_decision, from_action)
    scenario = advance_simulation(turn, session, typed, today=today)
    if scenario is not None:
        return _tag_action_source(scenario, from_action)
    if word in ("ganti periode", "ganti tanggal", "ubah", "ubah periode") and session.topic:
        if session.topic in DATE_PROMPTS or session.topic == "kas":
            return _tag_action_source(Decision(replace(session, waiting="period", draft=""), period_prompt(session.topic)), from_action)
        fmt = "YYYY-MM-DD" if session.topic in ("kas", "tagihan") else "YYYY-MM"
        return _tag_action_source(Decision(replace(session, waiting="period", draft=""), f"Periode mana yang ingin Anda cek?\nGunakan {fmt}."), from_action)
    flow = ""
    explanation = chat_words.explanation_request(word)
    if explanation == "net_definition" and not (
            turn.company_id == COMPANY and session.topic in ("kas", "harian", "mingguan") and session.period and not session.waiting):
        return _tag_action_source(Decision(session, NET_DEFINITION), from_action)
    if turn.company_id == COMPANY:
        if explanation and session.topic in ("kas", "harian", "mingguan"):
            period = "" if session.waiting == "period" else session.period
            return _tag_action_source(resolve(turn, replace(session, period=period, flow=explanation, detail=False, draft="")), from_action)
        flow, word = chat_words.flow_request(word)
        request = chat_words.date_request(word, session.topic)
        if request:
            flow, word = "dates", request
        if flow and word == "kas" and session.topic in ("kas", "harian", "mingguan"):
            if flow == "dates":
                return _tag_action_source(resolve(turn, replace(session, flow=flow, topic="kas", period="", detail=False, draft="")), from_action)
            period = "" if session.waiting == "period" else session.period
            return _tag_action_source(resolve(turn, replace(session, flow=flow, period=period, detail=False, draft="")), from_action)
        if word in ("semua", "semuanya", "lengkap", "semua bagian", "ringkasan") and session.topic in ("kas", "harian", "mingguan") and session.entity and session.period and not session.waiting:
            return _tag_action_source(resolve(turn, replace(session, flow="", detail=False, draft="")), from_action)
    new_request = re.match(r"(?:(?:lihat|cek) )?(?:laporan|kas|tagihan|harian|mingguan|belanja|pembelian|beli|bahan|faktur|utang|bulanan|triwulanan|tahunan)\b", word)
    fresh_date = (not session.waiting and session.topic in ("kas", "harian", "mingguan")
                  and looks_like_date(word) and not word.isdigit())
    if (session.waiting == "period" and not new_request) or fresh_date:
        try:
            period = period_for(session.topic, word, today)
        except (ValueError, OverflowError) as error:
            long_free = len(typed.split()) >= 3
            return Decision(
                replace(session, waiting="period", period=""),
                date_error(session.topic, error),
                confidence=0.2 if long_free else 1.0,
                route_source="fallback" if long_free else "exact",
                needs_llm=long_free,
            )
        return _tag_action_source(resolve(turn, replace(session, period=period, waiting="", detail=False)), from_action)
    named_detail = re.fullmatch(r"(?:lihat )?rincian (kas|tagihan)", word)
    if named_detail:
        topic = named_detail[1]
        if topic == "kas" and session.topic == "mingguan" and session.entity in chat_words.UNIT_NAMES:
            return _tag_action_source(resolve(turn, session, detail=True), from_action)
        if session.topic in ("harian", "mingguan") and session.period:
            start, anchor = bounds(session.period)
            if start != anchor and not (topic == "tagihan" and (anchor-start).days == 6):
                return Decision(session, "Rentang ini mencakup beberapa tanggal. Ketik rincian untuk seluruh laporan atau ganti periode untuk memilih tanggal lain.")
            period = anchor.isoformat() if topic == "kas" or start != anchor else period_for(topic, "", anchor)
        else:
            anchor = date.fromisoformat(session.period) if session.period and session.topic in ("kas", "tagihan") else today
            period = session.period if topic == session.topic else period_for(topic, "", anchor)
        return _tag_action_source(resolve(turn, replace(session, topic=topic, period=period, detail=True, waiting="", draft="", flow="")), from_action)
    if word in ("rincian", "lihat rincian"):
        if session.topic and session.entity:
            return _tag_action_source(resolve(turn, session, detail=True), from_action)
        msg = main_menu_message(turn, session)
        return _tag_action_source(Decision(session, msg.fallback_text, message=msg), from_action)
    if word in ("kenapa", "mengapa"):
        return Decision(
            session,
            "Penyebab perlu temuan yang sudah diperiksa. Ketik rincian untuk melihat data yang tersedia.",
            confidence=0.0,
            route_source="fallback",
            needs_llm=True,
        )
    if session.waiting == "cycle":
        choices = [topic for topic in CYCLES.values() if typed.isalpha() and topic.startswith(typed)]
        if len(choices) > 1:
            options = [f"{n}. {topic.title()}" for n, topic in CYCLES.items() if topic in choices]
            return Decision(session, "Laporan mana yang Anda maksud?\n" + "\n".join(options))
        spoken = chat_words.spoken_index(typed, len(CYCLES))
        if spoken is not None:
            word = CYCLES[str(spoken)]
        else:
            word = choices[0] if choices else CYCLES.get(word, word)
    else:
        spoken_menu = chat_words.spoken_index(typed, 5)
        if spoken_menu is not None and not session.waiting:
            if spoken_menu == 4:
                msg = unit_menu_message(turn)
                return _tag_action_source(Decision(Session(pdf=session.pdf, waiting="unit"), msg.fallback_text, message=msg), from_action)
            if spoken_menu == 5:
                if not session.topic or not session.entity or not session.period:
                    return Decision(session, "Pilih dulu kas, tagihan, atau laporan agar draf memiliki topik dan periode.")
                draft_text = (
                    f"Draf untuk tim keuangan\nMohon periksa {session.topic}.\n"
                    f"{turn.entities[session.entity]}\nPeriode {session.period}\n"
                    "Simpan draf lokal ini?\nJawab ya atau batal."
                )
                return _tag_action_source(
                    Decision(
                        replace(session, waiting="draft", draft="pending"),
                        draft_text,
                        message=confirm_offer_message(draft_text, kind_prefix="DRAFT", no_label="Batal"),
                    ),
                    from_action,
                )
            word = str(spoken_menu)
        word = {"1": "kas hari ini", "2": "tagihan", "3": "laporan"}.get(word, word)
    if word == "laporan":
        msg = cycle_menu_message()
        return _tag_action_source(
            Decision(replace(session, waiting="cycle", draft="", topic="", period="", scenario=None), msg.fallback_text, message=msg),
            from_action,
        )
    return _tag_action_source(_handle_topic_query(turn, session, pending, typed, word, flow, today), from_action)


def _handle_topic_query(turn: Turn, session: Session, pending: Offer | None, typed: str, word: str, flow: str, today: date) -> Decision:
    word = {"berapa saldo kas saat tutup hari": "kas", "berapa saldo kas hari ini": "kas hari ini",
            "saldo kas": "kas", "tagihan mana yang jatuh tempo": "tagihan"}.get(word, word)
    word = re.sub(r"^berapa ", "", word)
    word = re.sub(r"^(?:(?:cek|lihat) )?(?:laporan )?(?:alur kas|arus kas|cash ?flow)\b", "kas", word)
    tagihan_filter = ""
    clean_word = re.sub(r"^(?:(?:cek|lihat) )?(?:laporan )?", "", word)
    if re.fullmatch(r"(?:tagihan|faktur) lewat tempo(?: .+)?", clean_word):
        tagihan_filter = "overdue"
        word = re.sub(r"^(?:(?:cek|lihat) )?(?:laporan )?(?:tagihan|faktur) lewat tempo", "tagihan", word)
    elif re.fullmatch(r"(?:tagihan|faktur) jatuh tempo(?: .+)?", clean_word):
        tagihan_filter = "urgent"
        word = re.sub(r"^(?:(?:cek|lihat) )?(?:laporan )?(?:tagihan|faktur) jatuh tempo", "tagihan", word)
    elif re.fullmatch(r"utang usaha(?: .+)?", clean_word):
        word = re.sub(r"^(?:(?:cek|lihat) )?(?:laporan )?utang usaha", "tagihan", word)
    elif re.fullmatch(r"(?:(?:pembelian|beli|faktur|utang) (?:bahan baku(?: tempo)?|tempo)|bahan baku(?: tempo)?)(?: .+)?", clean_word):
        word = re.sub(
            r"^(?:(?:cek|lihat) )?(?:laporan )?(?:(?:pembelian|beli|faktur|utang) (?:bahan baku(?: tempo)?|tempo)|bahan baku(?: tempo)?)",
            "pembelian",
            word,
        )
    word = re.sub(r"\b(bulanan|triwulanan|tahunan)-(\d)", r"\1 \2", word)
    match = re.fullmatch(r"(?:(?:cek|lihat) )?(?:laporan )?(?:saldo )?(kas|tagihan|harian|hari|mingguan|minggu|pekan|bulanan|bulan|triwulanan|triwulan|tahunan|tahun|belanja|pembelian)(?: (.+))?", word)
    if not match:
        if session.waiting == "cycle":
            msg = cycle_menu_message()
            return Decision(session, msg.fallback_text, message=msg)
        if pending:
            return clarify_offer(turn, session, pending)
        if session.entity and session.topic and chat_words.confirmation(typed, reading=True) == "ya":
            return Decision(session, 'Mau cek apa lagi? Ketik "rinci" atau pilih topik lain lewat "menu".')
        if session.entity and session.topic in TOPIC_HELP and session.period:
            if turn.company_id == COMPANY and session.topic in ("kas", "harian", "mingguan"):
                return Decision(
                    session,
                    'Bagian kas mana yang mau dicek? Coba "semua", "saldo awal", "kas masuk", atau "kas keluar".',
                    confidence=0.0,
                    route_source="fallback",
                    needs_llm=True,
                )
            return Decision(
                session,
                help_for(session.topic, turn, session),
                confidence=0.0,
                route_source="fallback",
                needs_llm=True,
            )
        msg = main_menu_message(turn, session)
        return Decision(session, msg.fallback_text, confidence=0.0, route_source="fallback", needs_llm=True, message=msg)
    topic, when = match.groups()
    business = turn.company_id == COMPANY
    entity, when = chat_words.split_unit(when or "")
    if entity:
        if entity not in turn.entities or chat_words.split_unit(when)[0]:
            return Decision(Session(pdf=session.pdf), "Pilih satu unit dari daftar akses Anda. Ketik ganti unit.")
        session = Session(pdf=session.pdf, entity=entity)
    elif business:
        review, when = chat_words.unclear_unit(when, turn.entities)
        if review:
            session = Session(pdf=session.pdf, unit_review=review)
    topic = {"hari": "harian", "minggu": "mingguan", "pekan": "mingguan",
             "bulan": "bulanan", "triwulan": "triwulanan", "tahun": "tahunan"}.get(topic, topic)
    if topic == "tagihan" and not tagihan_filter and when:
        if when == "lewat tempo" or when.startswith("lewat tempo "):
            tagihan_filter, when = "overdue", when.removeprefix("lewat tempo").strip()
        elif when == "jatuh tempo" or when.startswith("jatuh tempo "):
            tagihan_filter, when = "urgent", when.removeprefix("jatuh tempo").strip()
    session = replace(session, flow=tagihan_filter or flow, active_flow="", scenario=None)
    if topic == "kas" and (
        re.match(r"^(pekan|minggu) ", when or "")
        or (
            when
            and (
                MONTH_SINGLE.fullmatch(date_value(when))
                or MONTH_RANGE.fullmatch(date_value(when))
                or INTERVAL.fullmatch(date_value(when))
            )
        )
    ):
        topic = "mingguan"
    if not when and (topic in ("harian", "mingguan") or (business and topic in ("kas", "bulanan"))):
        return resolve(turn, replace(session, topic=topic, period="",
                                     waiting="", draft="", detail=False))
    try:
        period = period_for(topic, when or "", today)
    except (ValueError, OverflowError) as error:
        if topic in DATE_PROMPTS or topic == "kas":
            long_free = len(typed.split()) >= 3
            return Decision(
                replace(session, topic=topic, period="", waiting="period", draft="", detail=False),
                date_error(topic, error),
                confidence=0.2 if long_free else 1.0,
                route_source="fallback" if long_free else "exact",
                needs_llm=long_free,
            )
        return Decision(
            session,
            "Saya belum mengenali periode atau unit itu. Ketik ganti unit atau pilih periode penutupan.",
            confidence=0.2,
            route_source="fallback",
            needs_llm=True,
        )
    if topic == "tagihan" and not tagihan_filter and when and when not in ("pekan ini", "minggu ini"):
        if " sampai " in period:
            start, end = bounds(period)
            if (end - start).days != 6:
                return Decision(
                    session,
                    "Pilih satu pekan utuh untuk melihat rincian tagihan jatuh tempo pekan tertentu.",
                )
        session = replace(session, flow="due_week")
    return resolve(turn, replace(session, topic=topic, period=period, waiting="", draft="", detail=False))
