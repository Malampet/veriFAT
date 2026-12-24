"""State-graph tetap agent-orchestra -> agent-finance -> verifat-bot Core, memori WA, dan penautan nomor WA."""

from __future__ import annotations

import hashlib
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from engine import get_entity_level, list_child_entities
from web.backend.services.auth import Operator, OperatorScope, _load_entity_parents_map
from web.backend.services.bot_ai.autonomous_formatter import (
    VALID_RECIPIENT_ROLE_PROFILES,
    build_wa_preferences_payload,
)
from web.backend.services.bot_ai.control_plane import (
    GOVERNED_CONTROL_INTENTS,
    execute_governed_command,
    handle_wa_approval_reply,
    parse_wa_approval_reply,
)
from web.backend.services.bot_ai.core_analyzer import (
    answer_canonical_intent,
    short_unit_label,
    wa_sections,
)
from web.backend.services.bot_ai.llm_provider import route_freeform_intent
from web.backend.services.bot_ai.memory.store import (
    append_web_conversation_turn,
    load_scoped_conversation_state,
    load_web_conversation_thread,
    save_scoped_conversation_state,
)
from web.backend.services.bot_ai.report_formatter import resolve_available_periods
from web.backend.services.bot_ai.security_guard import (
    ESTIMATE_FOOTNOTE,
    ESTIMATE_FOOTNOTE_MARKER,
    inspect_user_input,
    sanitize_llm_output,
)
from web.backend.services.common import (
    load_entity_profiles,
    load_group_rules,
    utc_now_iso,
)
from web.backend.services.erp_oauth import encrypt_secret

MAX_MEMORY_TURNS = 5

_PERIOD_EXPLICIT_RE = re.compile(r"\b(20\d{2})[-/](0?[1-9]|1[0-2])\b")
_PERIOD_SLASH_RE = re.compile(r"\b(0?[1-9]|1[0-2])/(20\d{2})\b")
_QUARTER_RE = re.compile(r"\b(?:q|tw|kuartal|triwulan)\s*(?:([1-4])|(iv|iii|ii|i))\b")
_YEAR_ANNUAL_RE = re.compile(r"\b(?:fy|tahun|tahunan)\s*(20\d{2})\b")
_AP_CODE_RE = re.compile(r"\bap\b")
_AR_CODE_RE = re.compile(r"\bar\b")
_AVAILABILITY_ONLY_RE = re.compile(
    r"\b(?:apakah ada|ada gak|ada nggak|apakah sudah|sudah ada|sudah tersedia|tersedia|ada laporan|belum ada)\b"
)
_TRUE_ANALYTICAL_RE = re.compile(
    r"\b(?:kenapa|mengapa|bagaimana|gimana|aman|cukup|risiko|bahaya|sehat|saran|rekomendasi|banding|bandingkan|penyebab|alasannya|evaluasi|analisis|analisa|terbesar|tertinggi|paling)\b"
)
_COMPARISON_DETAIL_RE = re.compile(
    r"\b(?:rincian|bva|fva|eac|yoy|qoq|mom|pro-rata|prorata|banding|bandingkan|detail|lengkap)\b"
)

_MONTH_NAMES: dict[str, str] = {
    "januari": "01",
    "jan": "01",
    "februari": "02",
    "feb": "02",
    "maret": "03",
    "mar": "03",
    "april": "04",
    "apr": "04",
    "mei": "05",
    "juni": "06",
    "jun": "06",
    "juli": "07",
    "jul": "07",
    "agustus": "08",
    "agu": "08",
    "ags": "08",
    "agst": "08",
    "september": "09",
    "sept": "09",
    "sep": "09",
    "oktober": "10",
    "okt": "10",
    "november": "11",
    "nov": "11",
    "desember": "12",
    "des": "12",
}

_GROUP_ALIASES: tuple[str, ...] = ("konsolidasi", "grup", "group", "gabungan", "seluruh unit", "semua unit")


def build_dynamic_entity_aliases(
    conn: Any | None,
    root: Path | None,
    company_id: str,
) -> list[tuple[str, str]]:
    """Membangun daftar (alias_kecil, entity_id) dinamis dari konfigurasi & entity_registry, urut terpanjang dahulu."""
    eff_root = root if root is not None else Path(__file__).resolve().parents[4]
    profiles = load_entity_profiles(eff_root, company_id)
    pairs: set[tuple[str, str]] = set()

    def _collect(eid: str, name: str, raw_aliases: Any, branch_code: Any) -> None:
        candidates: list[str] = [eid, name]
        if isinstance(raw_aliases, (list, tuple)):
            candidates.extend(str(a) for a in raw_aliases)
        if branch_code:
            candidates.append(str(branch_code))
        for raw in candidates:
            cleaned = re.sub(r"\s+", " ", str(raw or "").strip().lower())
            if len(cleaned) >= 2:
                pairs.add((cleaned, eid))

    for eid, prof in profiles.items():
        _collect(
            eid,
            str(prof.get("entity_name") or eid),
            prof.get("wa_aliases"),
            prof.get("erp_branch_code"),
        )

    if conn is not None:
        rows = conn.execute(
            """
            SELECT entity_id, entity_name, wa_aliases, erp_branch_code
            FROM entity_registry
            WHERE company_id = %s AND is_active = TRUE
            """,
            (company_id,),
        ).fetchall()
        for r in rows:
            _collect(
                str(r["entity_id"]),
                str(r.get("entity_name") or r["entity_id"]),
                r.get("wa_aliases"),
                r.get("erp_branch_code"),
            )

    return sorted(pairs, key=lambda item: (-len(item[0]), item[1], item[0]))


def _match_alias_in_text(alias: str, lower_text: str) -> bool:
    return bool(re.search(rf"(?<![a-z0-9]){re.escape(alias)}(?![a-z0-9])", lower_text))

_WORD_ALIASES: dict[str, str] = {
    "mn": "menu",
    "kss": "kas",
    "ksa": "kas",
    "ks": "kas",
    "kass": "kas",
    "tghn": "tagihan",
    "lap": "laporan",
    "lapor": "laporan",
    "lprn": "laporan",
    "hrn": "harian",
    "mggn": "mingguan",
    "blnn": "bulanan",
    "thnn": "tahunan",
    "tw": "triwulan",
    "ptgs": "petugas",
    "btl": "batal",
    "rnci": "rincian",
    "rinci": "rincian",
    "detail": "rincian",
    "rincinya": "rincian",
    "rinciannya": "rincian",
    "kmbli": "kembali",
    "gnti": "ganti",
    "liat": "lihat",
    "daily": "harian",
    "weekly": "mingguan",
}

_MENU_COMMANDS: frozenset[str] = frozenset(
    {
        "menu",
        "halo",
        "hai",
        "hi",
        "hello",
        "halo bot",
        "mulai",
        "start",
        "bantuan",
        "help",
        "kembali",
        "batal",
        "selamat pagi",
        "selamat siang",
        "selamat sore",
        "selamat malam",
        "assalamualaikum",
        "permisi",
        "tes",
        "test",
    }
)
_SWITCH_UNIT_COMMANDS: frozenset[str] = frozenset(
    {"ganti unit", "pilih unit", "ubah unit", "pindah unit", "daftar unit", "unit"}
)
_STAFF_COMMANDS: frozenset[str] = frozenset({"petugas", "bantuan petugas", "hubungi petugas", "admin", "cs"})
_DETAIL_COMMANDS: frozenset[str] = frozenset(
    {"rincian", "lihat rincian", "cek rincian", "tampilkan rincian", "rincian faktur"}
)
_TAGIHAN_MENU_COMMANDS: frozenset[str] = frozenset({"tagihan", "cek tagihan", "lihat tagihan", "info tagihan"})
_REPORT_MENU_COMMANDS: frozenset[str] = frozenset({"laporan", "cek laporan", "lihat laporan", "buka laporan"})
_AFFIRMATIVE_WORDS: frozenset[str] = frozenset({"ya", "iya", "ok", "oke", "sip", "siap", "boleh", "gas", "yes"})
_NEGATIVE_WORDS: frozenset[str] = frozenset({"tidak", "tdk", "enggak", "nggak", "gak", "ga", "gk", "no", "cukup"})
_SPOKEN_NUMBERS: dict[str, int] = {
    "satu": 1,
    "pertama": 1,
    "dua": 2,
    "kedua": 2,
    "tiga": 3,
    "ketiga": 3,
    "empat": 4,
    "keempat": 4,
    "lima": 5,
    "kelima": 5,
}
_DATA_INTENTS: frozenset[str] = frozenset(
    {"cash_status", "cash_weekly", "ap_payables", "ar_receivables", "profit_loss", "cash_health"}
)
_CYCLE_MENU_MAP: dict[int, tuple[str, str | None]] = {
    1: ("cash_status", None),
    2: ("cash_weekly", None),
    3: ("profit_loss", "monthly"),
    4: ("profit_loss", "quarterly"),
    5: ("profit_loss", "annual"),
}

_COMMAND_VOCAB: frozenset[str] = frozenset(
    {
        "menu",
        "halo",
        "bantuan",
        "kembali",
        "batal",
        "petugas",
        "ganti",
        "pilih",
        "ubah",
        "pindah",
        "unit",
        "rincian",
        "detail",
        "tagihan",
        "utang",
        "hutang",
        "piutang",
        "pemasok",
        "klien",
        "faktur",
        "lewat",
        "jatuh",
        "tempo",
        "laporan",
        "harian",
        "mingguan",
        "bulanan",
        "triwulan",
        "triwulanan",
        "tahunan",
        "laba",
        "rugi",
        "omzet",
        "pendapatan",
        "neraca",
        "arus",
        "pajak",
        "kesehatan",
        "ringkasan",
        "rekap",
        "saldo",
        "likuid",
        "likuiditas",
        "runway",
        "posisi",
        "kenapa",
        "mengapa",
        "turun",
        "naik",
        "kuliner",
        "restoran",
        "ritel",
        "retail",
        "kopi",
        "coffee",
        "kedai",
        "konsolidasi",
        "januari",
        "februari",
        "maret",
        "april",
        "juni",
        "juli",
        "agustus",
        "september",
        "oktober",
        "november",
        "desember",
        "kuartal",
        "proyeksi",
        "kontribusi",
        "eliminasi",
        "berjalan",
        "sementara",
        "tersedia",
        "cabang",
        "pusat",
        "selatan",
        "grup",
        "group",
        "aset",
        "ekuitas",
        "liabilitas",
        "beban",
        "margin",
        "ebitda",
        "cashflow",
        "anggaran",
        "budget",
        "prakiraan",
        "forecast",
        "aktual",
        "banding",
        "bandingkan",
        "agst",
        "sept",
    }
)
_SKIP_FUZZY_WORDS: frozenset[str] = (
    _COMMAND_VOCAB
    | _AFFIRMATIVE_WORDS
    | _NEGATIVE_WORDS
    | frozenset(_WORD_ALIASES)
    | frozenset(
        {
            "uang",
            "duit",
            "hari",
            "saat",
            "kini",
            "info",
            "tolong",
            "minta",
            "berapa",
            "sekarang",
            "kemarin",
            "bulan",
            "tahun",
            "minggu",
            "pekan",
            "baik",
            "lain",
            "mana",
            "siapa",
            "kapan",
            "bayar",
            "aman",
            "cukup",
            "kita",
            "kami",
            "saya",
            "anda",
            "yang",
            "dari",
            "pada",
            "untuk",
            "dengan",
            "tidak",
            "belum",
            "sudah",
            "masih",
            "bisa",
            "buat",
            "atau",
            "kalau",
            "kalo",
            "ingin",
            "perlu",
            "butuh",
            "hanya",
            "saja",
            "juga",
            "lagi",
            "gimana",
            "bagaimana",
            "apakah",
            "tentang",
            "total",
            "daftar",
            "semua",
            "lengkap",
            "aktif",
            "terbaru",
            "nutup",
            "kewajiban",
        }
    )
)
_ANALYTICAL_TRIGGERS_RE = re.compile(
    r"\b(?:apakah|kenapa|mengapa|bagaimana|gimana|aman|cukup|risiko|bahaya|sehat|saran|rekomendasi|banding|bandingkan|penyebab|alasannya|evaluasi|analisis|analisa|terbesar|tertinggi|paling)\b"
)
_INVESTIGATION_ESCALATION_RE = re.compile(
    r"\b(?:kenapa|mengapa|penyebab|akar\s+masalah|telusuri|investigasi|anomali|lonjakan|bandingkan|perbandingan)\b"
)
_SIMPLE_CASH_EXPLAIN_BLOCKER_RE = re.compile(
    r"\b(?:laba|rugi|omzet|pendapatan|biaya|beban|opex|hpp|margin|neraca|piutang|utang|pajak|akar\s+masalah|telusuri|investigasi|anomali|lonjakan|bandingkan|perbandingan)\b"
)


def _should_escalate_to_investigation(
    clean_text: str,
    *,
    waiting: str,
    is_avail_query: bool,
) -> bool:
    """Menentukan apakah pertanyaan perlu dieskalasi ke graf investigasi multi-alat."""
    if waiting != "" or is_avail_query:
        return False
    return bool(_INVESTIGATION_ESCALATION_RE.search(clean_text or ""))


@dataclass(frozen=True)
class CanonicalIntent:
    intent: str
    company_id: str
    entity_id: str
    period_id: str
    channel: str
    context_pointer: str

    def to_dict(self) -> dict[str, str]:
        return asdict(self)


def normalize_whatsapp_e164(raw_phone: str) -> str:
    """Menormalisasi nomor WhatsApp ke format E.164 (+628...)."""
    digits = re.sub(r"\D", "", str(raw_phone or "").strip())
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    if not (9 <= len(digits) <= 15):
        raise ValueError("Format nomor WhatsApp tidak sah. Gunakan format E.164 seperti +6281234567890.")
    return f"+{digits}"


def mask_whatsapp_e164(e164: str) -> str:
    clean = normalize_whatsapp_e164(e164)
    return f"{clean[:4]}***{clean[-3:]}"


def hash_whatsapp_e164(e164: str) -> str:
    clean = normalize_whatsapp_e164(e164)
    return hashlib.sha256(clean.encode("utf-8")).hexdigest()


def _allowed_entities_for_operator(root: Path, operator: Operator) -> list[str]:
    profiles = load_entity_profiles(root, operator.company_id)
    units = sorted(eid for eid, prof in profiles.items() if get_entity_level(prof) == "unit")
    ordered_candidates: list[str] = []
    seen: set[str] = set()
    for uid in units:
        ordered_candidates.append(uid)
        seen.add(uid)
        for cid in list_child_entities(profiles, uid):
            ordered_candidates.append(cid)
            seen.add(cid)
    for eid in sorted(profiles):
        if eid not in seen:
            ordered_candidates.append(eid)
            seen.add(eid)
    allowed = [eid for eid in ordered_candidates if operator.has_permission(operator.company_id, eid, "read")]
    if operator.has_permission(operator.company_id, operator.company_id, "read"):
        rules = load_group_rules(root)
        members = {
            m
            for m in rules.get("group_scope_entity_ids", [])
            if m not in profiles or get_entity_level(profiles[m]) == "unit"
        }
        if members and members <= set(allowed):
            allowed.append(operator.company_id)
    return allowed


def bind_user_whatsapp(
    conn: Any,
    root: Path,
    operator: Operator,
    raw_phone: str,
    *,
    recipient_role_profile: str | None = None,
    digest_daily_cash: bool | None = None,
    digest_urgent_bills: bool | None = None,
    digest_weekly_cash: bool | None = None,
    digest_monthly_report: bool | None = None,
) -> dict[str, Any]:
    """Menautkan nomor WhatsApp terenkripsi Fernet serta preferensi otonom ke akun operator aktif."""
    e164 = normalize_whatsapp_e164(raw_phone)
    phone_hash = hash_whatsapp_e164(e164)
    masked = mask_whatsapp_e164(e164)
    encrypted = encrypt_secret(e164)

    conflict = conn.execute(
        "SELECT user_id FROM user_wa_bindings WHERE phone_sha256 = %s AND user_id <> %s",
        (phone_hash, operator.user_id),
    ).fetchone()
    if conflict:
        raise ValueError("Nomor WhatsApp tersebut sudah ditautkan ke akun operator lain.")

    existing = conn.execute(
        """
        SELECT recipient_role_profile, digest_daily_cash, digest_urgent_bills,
               digest_weekly_cash, digest_monthly_report
        FROM user_wa_bindings
        WHERE user_id = %s AND company_id = %s
        """,
        (operator.user_id, operator.company_id),
    ).fetchone()
    role_val = (
        str(recipient_role_profile).strip().lower()
        if recipient_role_profile is not None
        else str((existing or {}).get("recipient_role_profile") or "auto").strip().lower()
    )
    if role_val not in VALID_RECIPIENT_ROLE_PROFILES:
        raise ValueError("Profil tupoksi WhatsApp tidak valid.")
    daily_val = bool(digest_daily_cash) if digest_daily_cash is not None else bool((existing or {}).get("digest_daily_cash", True))
    bills_val = bool(digest_urgent_bills) if digest_urgent_bills is not None else bool((existing or {}).get("digest_urgent_bills", True))
    weekly_val = bool(digest_weekly_cash) if digest_weekly_cash is not None else bool((existing or {}).get("digest_weekly_cash", True))
    monthly_val = bool(digest_monthly_report) if digest_monthly_report is not None else bool((existing or {}).get("digest_monthly_report", True))

    saved_row = conn.execute(
        """
        INSERT INTO user_wa_bindings (
            user_id, company_id, phone_enc, phone_sha256, masked_number,
            recipient_role_profile, digest_daily_cash, digest_urgent_bills,
            digest_weekly_cash, digest_monthly_report, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET
            company_id = EXCLUDED.company_id,
            phone_enc = EXCLUDED.phone_enc,
            phone_sha256 = EXCLUDED.phone_sha256,
            masked_number = EXCLUDED.masked_number,
            recipient_role_profile = EXCLUDED.recipient_role_profile,
            digest_daily_cash = EXCLUDED.digest_daily_cash,
            digest_urgent_bills = EXCLUDED.digest_urgent_bills,
            digest_weekly_cash = EXCLUDED.digest_weekly_cash,
            digest_monthly_report = EXCLUDED.digest_monthly_report,
            updated_at = NOW()
        RETURNING masked_number, recipient_role_profile, digest_daily_cash, digest_urgent_bills,
                  digest_weekly_cash, digest_monthly_report
        """,
        (
            operator.user_id,
            operator.company_id,
            encrypted,
            phone_hash,
            masked,
            role_val,
            daily_val,
            bills_val,
            weekly_val,
            monthly_val,
        ),
    ).fetchone()
    return {
        "bound": True,
        "masked_number": masked,
        "allowed_entities": _allowed_entities_for_operator(root, operator),
        "wa_preferences": build_wa_preferences_payload(root, operator.company_id, operator, dict(saved_row)),
    }


def update_user_whatsapp_preferences(
    conn: Any,
    root: Path,
    operator: Operator,
    *,
    recipient_role_profile: str | None = None,
    digest_daily_cash: bool | None = None,
    digest_urgent_bills: bool | None = None,
    digest_weekly_cash: bool | None = None,
    digest_monthly_report: bool | None = None,
) -> dict[str, Any]:
    """Memperbarui profil tupoksi dan sakelar 4 jenis pesan otonom tanpa mengubah nomor WA tertaut."""
    if (
        recipient_role_profile is None
        and digest_daily_cash is None
        and digest_urgent_bills is None
        and digest_weekly_cash is None
        and digest_monthly_report is None
    ):
        raise ValueError("Sertakan minimal satu preferensi WhatsApp untuk diperbarui.")

    existing = conn.execute(
        """
        SELECT masked_number, recipient_role_profile, digest_daily_cash, digest_urgent_bills,
               digest_weekly_cash, digest_monthly_report
        FROM user_wa_bindings
        WHERE user_id = %s AND company_id = %s
        """,
        (operator.user_id, operator.company_id),
    ).fetchone()
    if not existing:
        raise ValueError("Operator belum menautkan nomor WhatsApp.")

    role_val = (
        str(recipient_role_profile).strip().lower()
        if recipient_role_profile is not None
        else str(existing.get("recipient_role_profile") or "auto").strip().lower()
    )
    if role_val not in VALID_RECIPIENT_ROLE_PROFILES:
        raise ValueError("Profil tupoksi WhatsApp tidak valid.")
    daily_val = bool(digest_daily_cash) if digest_daily_cash is not None else bool(existing.get("digest_daily_cash", True))
    bills_val = bool(digest_urgent_bills) if digest_urgent_bills is not None else bool(existing.get("digest_urgent_bills", True))
    weekly_val = bool(digest_weekly_cash) if digest_weekly_cash is not None else bool(existing.get("digest_weekly_cash", True))
    monthly_val = bool(digest_monthly_report) if digest_monthly_report is not None else bool(existing.get("digest_monthly_report", True))

    updated = conn.execute(
        """
        UPDATE user_wa_bindings
        SET recipient_role_profile = %s,
            digest_daily_cash = %s,
            digest_urgent_bills = %s,
            digest_weekly_cash = %s,
            digest_monthly_report = %s,
            updated_at = NOW()
        WHERE user_id = %s AND company_id = %s
        RETURNING masked_number, recipient_role_profile, digest_daily_cash, digest_urgent_bills,
                  digest_weekly_cash, digest_monthly_report
        """,
        (
            role_val,
            daily_val,
            bills_val,
            weekly_val,
            monthly_val,
            operator.user_id,
            operator.company_id,
        ),
    ).fetchone()
    return {
        "bound": True,
        "masked_number": str(updated["masked_number"]),
        "allowed_entities": _allowed_entities_for_operator(root, operator),
        "wa_preferences": build_wa_preferences_payload(root, operator.company_id, operator, dict(updated)),
    }


def unbind_user_whatsapp(conn: Any, operator: Operator) -> dict[str, Any]:
    conn.execute("DELETE FROM user_wa_bindings WHERE user_id = %s", (operator.user_id,))
    return {"bound": False, "masked_number": None, "allowed_entities": []}


def get_user_whatsapp_binding(conn: Any, root: Path, operator: Operator) -> dict[str, Any]:
    row = conn.execute(
        "SELECT masked_number FROM user_wa_bindings WHERE user_id = %s AND company_id = %s",
        (operator.user_id, operator.company_id),
    ).fetchone()
    if not row:
        return {
            "bound": False,
            "masked_number": None,
            "allowed_entities": _allowed_entities_for_operator(root, operator),
        }
    return {
        "bound": True,
        "masked_number": str(row["masked_number"]),
        "allowed_entities": _allowed_entities_for_operator(root, operator),
    }


def resolve_operator_by_whatsapp(conn: Any, raw_phone: str, root: Path | None = None) -> Operator | None:
    """Memetakan nomor WhatsApp masuk ke akun operator dan cakupan RBAC PostgreSQL."""
    try:
        phone_hash = hash_whatsapp_e164(raw_phone)
    except ValueError:
        return None
    row = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.company_id, u.is_active
        FROM user_wa_bindings b
        JOIN app_users u ON u.id = b.user_id
        WHERE b.phone_sha256 = %s
        """,
        (phone_hash,),
    ).fetchone()
    if not row or not row["is_active"]:
        return None
    scope_rows = conn.execute(
        """
        SELECT company_id, entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE user_id = %s
        ORDER BY entity_id
        """,
        (row["id"],),
    ).fetchall()
    scopes = tuple(
        OperatorScope(
            company_id=str(s["company_id"]),
            entity_id=str(s["entity_id"]),
            is_group_scope=bool(s["is_group_scope"]),
            permissions=frozenset(s["permissions"]),
        )
        for s in scope_rows
    )
    company_id = str(row["company_id"])
    eff_root = root if root is not None else Path(__file__).resolve().parents[4]
    entity_parents = _load_entity_parents_map(conn, company_id, eff_root)
    return Operator(
        user_id=str(row["id"]),
        username=str(row["username"]),
        full_name=str(row["full_name"]),
        company_id=company_id,
        scopes=scopes,
        is_demo=False,
        entity_parents=entity_parents,
    )


def _load_memory(
    conn: Any,
    user_id: str,
    company_id: str,
    *,
    channel: str = "whatsapp",
    entity_id: str | None = None,
) -> dict[str, Any]:
    return load_scoped_conversation_state(
        conn,
        user_id,
        company_id,
        channel=channel,
        entity_id=entity_id,
        max_turns=MAX_MEMORY_TURNS,
    )


def _save_memory(
    conn: Any,
    user_id: str,
    company_id: str,
    turns: list[dict[str, Any]],
    active_entity_id: str,
    active_period_id: str,
    *,
    channel: str = "whatsapp",
) -> None:
    save_scoped_conversation_state(
        conn,
        user_id,
        company_id,
        channel=channel,
        entity_id=active_entity_id,
        period_id=active_period_id,
        turns=turns,
        max_turns=MAX_MEMORY_TURNS,
    )


def _edit_distance(left: str, right: str) -> int:
    """Jarak Damerau-Levenshtein untuk koreksi salah ketik perintah singkat."""
    previous = list(range(len(right) + 1))
    older: list[int] | None = None
    for i, char in enumerate(left, 1):
        row = [i]
        for j, other in enumerate(right, 1):
            cost = min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (char != other))
            if i > 1 and j > 1 and char == right[j - 2] and left[i - 2] == other and older is not None:
                cost = min(cost, older[j - 2] + 1)
            row.append(cost)
        older, previous = previous, row
    return previous[-1]


def _normalize_word(word: str) -> str:
    if word in _WORD_ALIASES:
        return _WORD_ALIASES[word]
    if len(word) < 4 or len(word) > 32 or word in _SKIP_FUZZY_WORDS:
        return word
    limit = 2 if len(word) >= 8 else 1
    best = limit + 1
    matches: set[str] = set()
    for option in _COMMAND_VOCAB:
        if len(option) < 4 or abs(len(word) - len(option)) > limit:
            continue
        score = _edit_distance(word, option)
        if score < best:
            matches, best = {option}, score
        elif score == best and score <= limit:
            matches.add(option)
    return next(iter(matches)) if len(matches) == 1 else word


def _normalize_command_text(lower_text: str) -> str:
    stripped = " ".join((lower_text or "").strip(" .?!,").split())
    if stripped.startswith(("act:menu:", "act:cycle:")):
        return stripped.rsplit(":", 1)[-1]
    return re.sub(r"\b[a-z]+\b", lambda m: _normalize_word(m.group(0)), stripped)


def _spoken_choice(clean_text: str, max_value: int, *, allow_unit_prefix: bool = False) -> int | None:
    stripped = re.sub(
        r"^(?:(?:pilih|buka|lihat|cek|yang|ke|untuk|mau|tolong|saya pilih|aku pilih) )+",
        "",
        clean_text,
    )
    prefixes = "unit|menu|pilihan|opsi|siklus|nomor|no\\.?" if allow_unit_prefix else "menu|pilihan|opsi|siklus|nomor|no\\.?"
    match = re.fullmatch(
        rf"(?:(?:{prefixes})\s+)?(?:0*(\d{{1,2}})|(satu|pertama|dua|kedua|tiga|ketiga|empat|keempat|lima|kelima))",
        stripped,
    )
    if not match:
        return None
    idx = int(match.group(1)) if match.group(1) else _SPOKEN_NUMBERS[match.group(2)]
    return idx if 1 <= idx <= max_value else None


def _detect_explicit_entity(
    lower_text: str,
    *,
    company_id: str,
    entity_aliases: list[tuple[str, str]] | None = None,
) -> str | None:
    aliases = entity_aliases if entity_aliases is not None else build_dynamic_entity_aliases(None, None, company_id)
    for alias, eid in aliases:
        if _match_alias_in_text(alias, lower_text):
            return eid
    if any(_match_alias_in_text(alias, lower_text) for alias in _GROUP_ALIASES):
        return company_id
    return None


def _detect_cycle(clean_text: str) -> str | None:
    if "tahunan" in clean_text or re.search(r"\b(?:fy|ytd)\b", clean_text):
        return "annual"
    if (
        "triwulan" in clean_text
        or "kuartal" in clean_text
        or re.search(r"\bqtd\b", clean_text)
        or _QUARTER_RE.search(clean_text)
    ):
        return "quarterly"
    if "bulanan" in clean_text or re.search(r"\bmtd\b", clean_text):
        return "monthly"
    return None


def _detect_report_section(clean_text: str) -> str:
    if "proyeksi" in clean_text:
        return "Proyeksi_Kas"
    if any(k in clean_text for k in ("kontribusi unit", "kontribusi cabang", "kontribusi", "eliminasi")) or re.search(
        r"\bper\s+(?:unit|cabang)\b", clean_text
    ):
        return "Kontribusi"
    if any(k in clean_text for k in ("neraca", "balance sheet")):
        return "Neraca"
    if any(k in clean_text for k in ("arus kas", "cashflow", "cash flow")):
        return "Arus_Kas"
    if re.search(r"\b(?:pajak|pph|ppn|etr)\b", clean_text):
        return "Pajak"
    if any(k in clean_text for k in ("laba rugi", "laba kotor", "laba bersih", "p&l", "pnl", "omzet", "ebitda", "margin")):
        return "Laba_Rugi"
    return ""


def _detect_explicit_period_and_cycle(
    lower_text: str,
    clean_text: str,
    *,
    period_catalog: dict[str, Any] | None = None,
    default_year: str = "2026",
) -> tuple[str | None, str | None, bool]:
    match = _PERIOD_EXPLICIT_RE.search(lower_text)
    if match:
        return f"{match.group(1)}-{int(match.group(2)):02d}", None, False
    slash = _PERIOD_SLASH_RE.search(lower_text)
    if slash:
        return f"{slash.group(2)}-{int(slash.group(1)):02d}", None, False

    q_match = _QUARTER_RE.search(clean_text)
    if q_match:
        roman_map = {"i": 1, "ii": 2, "iii": 3, "iv": 4}
        q_num = int(q_match.group(1)) if q_match.group(1) else roman_map[q_match.group(2)]
        yr_match = re.search(r"\b(20\d{2})\b", lower_text)
        yr = yr_match.group(1) if yr_match else default_year
        return f"{yr}-{q_num * 3:02d}", "quarterly", False

    for name, month_num in _MONTH_NAMES.items():
        if re.search(rf"\b{name}\b", lower_text) or re.search(rf"\b{name}\b", clean_text):
            year_match = re.search(r"\b(20\d{2})\b", lower_text)
            yr = year_match.group(1) if year_match else default_year
            return f"{yr}-{month_num}", None, False

    y_match = _YEAR_ANNUAL_RE.search(lower_text) or _YEAR_ANNUAL_RE.search(clean_text)
    if y_match:
        return f"{y_match.group(1)}-12", "annual", False
    if "tahunan" in clean_text:
        yr_match = re.search(r"\b(20\d{2})\b", lower_text)
        if yr_match:
            return f"{yr_match.group(1)}-12", "annual", False

    if period_catalog:
        if re.search(r"\bmtd\b", clean_text) or "bulan ini" in clean_text or "bulan berjalan" in clean_text:
            return str(period_catalog["latest_open_monthly"]), "monthly", True
        if re.search(r"\bqtd\b", clean_text) or "triwulan berjalan" in clean_text or "kuartal berjalan" in clean_text:
            return str(period_catalog["latest_open_quarterly"]), "quarterly", True
        if re.search(r"\bytd\b", clean_text) or "tahun berjalan" in clean_text:
            return str(period_catalog["latest_open_annual"]), "annual", True
        if "tutup buku terbaru" in clean_text or "bulan lalu" in clean_text or "terbaru" in clean_text:
            return str(period_catalog["latest_final_monthly"]), None, True
        if "berjalan" in clean_text or "sementara" in clean_text:
            return str(period_catalog["latest_open_monthly"]), None, True
    return None, None, False


def _is_availability_only_query(clean_text: str) -> bool:
    return bool(_AVAILABILITY_ONLY_RE.search(clean_text)) and not bool(_TRUE_ANALYTICAL_RE.search(clean_text))


def _wants_comparison_detail(clean_text: str) -> bool:
    return bool(_COMPARISON_DETAIL_RE.search(clean_text))


def _detect_ap_filter(clean_text: str) -> str:
    if "lewat tempo" in clean_text or "overdue" in clean_text:
        return "overdue"
    if "jatuh tempo" in clean_text or "mendesak" in clean_text:
        return "urgent"
    return ""


def _build_main_menu(unit_label: str, *, prefix: str = "") -> str:
    unit_line = f"Unit aktif: {unit_label}" if unit_label else "Unit aktif: belum dipilih"
    return wa_sections(
        prefix,
        f"*Mau cek apa?*\n{unit_line}",
        "1. Kas hari ini\n2. Tagihan\n3. Laporan\n4. Ganti unit\n5. Bantuan petugas",
        "Balas angka atau langsung ketik pertanyaan.",
    )


def _build_unit_menu(allowed_entities: list[str], labels: dict[str, str]) -> str:
    choices = [f"{idx}. {labels[eid]}" for idx, eid in enumerate(allowed_entities, 1)]
    return "Untuk unit mana?\n" + "\n".join(choices)


def _build_tagihan_menu(unit_label: str) -> str:
    return wa_sections(
        f"Tagihan mana yang ingin dicek untuk {unit_label}?",
        "1. Utang pemasok (AP)\n2. Piutang klien (AR)",
        "Balas angka 1 atau 2.",
    )


def _build_cycle_menu(period_catalog: dict[str, Any] | None = None) -> str:
    _ = period_catalog
    return wa_sections(
        "Pilih laporan yang ingin Anda lihat.\n1. Harian\n2. Mingguan\n3. Bulanan\n4. Triwulanan\n5. Tahunan",
        'Balas angka, atau ketik langsung bulan, kuartal, atau nama bab (misal "oktober 2026", "desember", atau "neraca").',
    )


def _build_staff_help(unit_label: str) -> str:
    return wa_sections(
        f"Bantuan petugas ({unit_label})",
        "Untuk pemeriksaan manual, koreksi jurnal, atau penerbitan laporan, hubungi tim keuangan atau buka halaman Ruang Analis pada veriFAT Web.",
        'Ketik "menu" untuk kembali ke pilihan utama.',
    )


def _detect_intent_key(lower_text: str) -> str:
    clean = _normalize_command_text(lower_text)
    if not clean or clean in _MENU_COMMANDS:
        return "menu"
    if clean in _SWITCH_UNIT_COMMANDS or clean.startswith(("ganti unit ", "pilih unit ", "ubah unit ", "pindah unit ")):
        return "switch_unit"
    if clean in _STAFF_COMMANDS:
        return "staff_help"
    if clean in _DETAIL_COMMANDS:
        return "detail"
    if re.search(r"\b(?:kenapa|mengapa|kok|penyebab(?:nya)?)\b.*\b(?:saldo|kas|turun|naik|berkurang|bertambah)\b", clean):
        return "cash_explain"
    if re.search(
        r"\b(?:terbitkan|publish|sahkan|approve|commit|hapus\s+operator|hapus\s+entitas|ubah\s+rbac|ganti\s+api\s+key|reset\s+llm)\b",
        clean,
    ):
        return "guarded_mutation_notice"
    if re.search(
        r"\b(?:sinkronisasi|sinkronkan|sinkron|sync|tarik\s+data|tarik\s+neraca|tarik\s+erp|tarik\s+spreadsheet)\b",
        clean,
    ):
        return "trigger_sync"
    if any(
        k in clean
        for k in (
            "status sumber",
            "sumber data",
            "koneksi erp",
            "status erp",
            "status spreadsheet",
            "batch preview",
            "antrean pratinjau",
        )
    ):
        return "source_status"
    if any(
        k in clean
        for k in ("tutup buku", "checklist", "daftar periksa", "status closing", "progres closing")
    ):
        return "close_status"
    explicit_section = _detect_report_section(clean)
    if explicit_section in ("Neraca", "Arus_Kas", "Proyeksi_Kas", "Kontribusi", "Pajak", "Laba_Rugi"):
        return "profit_loss"
    if clean == "ar" or _AR_CODE_RE.search(clean) or any(
        k in lower_text or k in clean
        for k in ("piutang", "tagihan klien", "belum dibayar klien", "receivable", "aging ar")
    ):
        return "ar_receivables"
    if clean == "ap" or _AP_CODE_RE.search(clean) or any(
        k in lower_text or k in clean
        for k in (
            "utang",
            "hutang",
            "pemasok",
            "supplier",
            "vendor",
            "payable",
            "tagihan belum dibayar",
            "tagihan lewat tempo",
            "tagihan jatuh tempo",
            "faktur lewat tempo",
            "faktur jatuh tempo",
            "lewat tempo",
            "jatuh tempo",
        )
    ):
        return "ap_payables"
    explicit_period, _, _ = _detect_explicit_period_and_cycle(lower_text, clean)
    if (
        any(
            k in clean
            for k in (
                "laba",
                "rugi",
                "omzet",
                "pendapatan",
                "profit",
                "margin",
                "ebitda",
                "laporan resmi",
                "kinerja",
                "bulanan",
                "triwulan",
                "tahunan",
                "kuartal",
                "neraca",
                "arus kas",
                "pajak",
                "proyeksi",
                "kontribusi",
                "eliminasi",
                "ringkasan laporan",
            )
        )
        or re.search(r"\b(?:bva|fva|eac|yoy|qoq|mom|mtd|qtd|ytd)\b", clean)
        or (
            explicit_period is not None
            and any(k in clean for k in ("laporan", "rekap", "ringkasan"))
            and "kas" not in clean.split()
        )
        or ("laporan" in clean.split() and (explicit_period is not None or _detect_cycle(clean) is not None))
    ):
        return "profit_loss"
    if any(k in clean for k in ("mingguan", "pekan ini", "minggu ini")):
        return "cash_weekly"
    if any(k in clean for k in ("kesehatan", "ringkasan", "sehat", "kondisi keuangan", "overview", "rekap")):
        return "cash_health"
    if clean in _TAGIHAN_MENU_COMMANDS or "tagihan" in clean.split():
        return "tagihan_menu"
    if clean in _REPORT_MENU_COMMANDS or clean.startswith("laporan "):
        return "report_menu"
    if any(k in clean for k in ("kas", "saldo", "uang", "runway", "likuid", "likuiditas", "posisi", "harian", "cash")):
        return "cash_status"
    if clean in _AFFIRMATIVE_WORDS:
        return "affirmative"
    if clean in _NEGATIVE_WORDS:
        return "negative"
    return "unknown"


def _detect_entity(
    lower_text: str,
    *,
    company_id: str,
    entity_hint: str | None,
    default_entity_id: str,
    allowed_entities: list[str],
    memory_state: dict[str, Any] | None,
    entity_aliases: list[tuple[str, str]] | None = None,
) -> str:
    explicit = _detect_explicit_entity(lower_text, company_id=company_id, entity_aliases=entity_aliases)
    if explicit:
        return explicit
    if entity_hint:
        return entity_hint
    mem_ent = (memory_state or {}).get("active_entity_id")
    if mem_ent and mem_ent in allowed_entities:
        return str(mem_ent)
    return default_entity_id


def _detect_period(lower_text: str, *, default_period_id: str, memory_state: dict[str, Any] | None) -> str:
    clean = _normalize_command_text(lower_text)
    explicit, _, _ = _detect_explicit_period_and_cycle(lower_text, clean, default_year=default_period_id[:4])
    if explicit:
        return explicit
    mem_period = (memory_state or {}).get("active_period_id")
    if mem_period and _PERIOD_EXPLICIT_RE.fullmatch(str(mem_period)):
        return str(mem_period)
    return default_period_id


def normalize_intent(
    message: str,
    *,
    company_id: str,
    default_entity_id: str,
    default_period_id: str = "2026-09",
    channel: str = "whatsapp",
    allowed_entities: list[str] | None = None,
    entity_hint: str | None = None,
    period_hint: str | None = None,
    memory_state: dict[str, Any] | None = None,
    entity_aliases: list[tuple[str, str]] | None = None,
) -> CanonicalIntent:
    """Menormalisasi variasi kalimat pengguna menjadi 1 skema maksud kanonik terstandar."""
    verdict = inspect_user_input(message, check_pii=True)
    if not verdict.allowed:
        raise PermissionError(f"{verdict.category}: {verdict.reason}")

    lower_text = verdict.normalized_text.lower()
    allowed = allowed_entities or [default_entity_id]
    intent_key = _detect_intent_key(lower_text)
    resolved_entity = _detect_entity(
        lower_text,
        company_id=company_id,
        entity_hint=entity_hint,
        default_entity_id=default_entity_id,
        allowed_entities=allowed,
        memory_state=memory_state,
        entity_aliases=entity_aliases,
    )
    resolved_period = period_hint or _detect_period(
        lower_text,
        default_period_id=default_period_id,
        memory_state=memory_state,
    )
    pointer = f"ctx://{company_id}/{resolved_entity}/{resolved_period}/{intent_key}"
    return CanonicalIntent(
        intent=intent_key,
        company_id=company_id,
        entity_id=resolved_entity,
        period_id=resolved_period,
        channel=channel,
        context_pointer=pointer,
    )


def handle_incoming_message(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    operator: Operator,
    message: str,
    channel: str = "whatsapp",
    entity_hint: str | None = None,
    period_hint: str | None = None,
    cycle_hint: str | None = None,
    stateless: bool = False,
    http_client: Any = None,
) -> dict[str, Any]:
    """Menjalankan state-graph tetap: agent-orchestra -> agent-finance -> verifat-bot Core atau graf investigasi."""
    # 1. agent-orchestra: pemeriksaan keamanan llm-security & normalisasi maksud kanonik.
    verdict = inspect_user_input(message, check_pii=True)
    if not verdict.allowed:
        return {
            "blocked": True,
            "security_category": verdict.category,
            "canonical_intent": None,
            "metrics": {},
            "reply_text": sanitize_llm_output(verdict.reason, channel=channel),
            "source_sha256": None,
            "audit_status": "blocked_security",
            "llm_mode": "deterministic",
            "graph_used": "fast_path",
            "tools_called": [],
            "memory_turns_count": 0,
        }

    allowed_entities = _allowed_entities_for_operator(root, operator)
    if not allowed_entities:
        return {
            "blocked": True,
            "security_category": "rbac_denied",
            "canonical_intent": None,
            "metrics": {},
            "reply_text": "Akun Anda belum memiliki cakupan unit bisnis aktif.",
            "source_sha256": None,
            "audit_status": "blocked_rbac",
            "llm_mode": "deterministic",
            "graph_used": "fast_path",
            "tools_called": [],
            "memory_turns_count": 0,
        }

    base_memory = _load_memory(conn, operator.user_id, operator.company_id, channel=channel, entity_id=None)
    default_entity = allowed_entities[0]
    profiles = load_entity_profiles(root, operator.company_id)
    unit_labels = {
        eid: short_unit_label(
            eid,
            "Konsolidasi Grup" if eid == operator.company_id else str(profiles[eid]["entity_name"]),
            company_id=operator.company_id,
        )
        for eid in allowed_entities
    }

    if channel == "whatsapp" and not stateless:
        approval_parsed = parse_wa_approval_reply(verdict.normalized_text)
        if approval_parsed is not None:
            wa_res = handle_wa_approval_reply(
                conn,
                root,
                db_path,
                operator=operator,
                raw_text=verdict.normalized_text,
                channel=channel,
            )
            _, ticket_code, _ = approval_parsed
            t_meta = wa_res.get("ticket") or {}
            ent_id = str(t_meta.get("entity_id") or allowed_entities[0])
            per_id = str(t_meta.get("period_id") or "")
            canonical_item = CanonicalIntent(
                intent="approval_decision",
                company_id=operator.company_id,
                entity_id=ent_id,
                period_id=per_id,
                channel=channel,
                context_pointer=f"ctx://{operator.company_id}/{ticket_code}/approval",
            )
            return {
                "blocked": bool(wa_res.get("blocked", False)),
                "security_category": str(wa_res.get("security_category") or "ok"),
                "canonical_intent": canonical_item.to_dict(),
                "metrics": wa_res.get("metrics") or {},
                "reply_text": wa_res["answer_text"],
                "source_sha256": t_meta.get("expected_source_sha256"),
                "audit_status": str(wa_res.get("audit_status") or "verified"),
                "llm_mode": "deterministic",
                "graph_used": "approval_graph",
                "tools_called": [],
                "memory_turns_count": 0,
            }

    lower_text = verdict.normalized_text.lower()
    clean = _normalize_command_text(lower_text)
    dynamic_aliases = build_dynamic_entity_aliases(conn, root, operator.company_id)
    explicit_entity = _detect_explicit_entity(
        lower_text,
        company_id=operator.company_id,
        entity_aliases=dynamic_aliases,
    )
    prelim_entity = explicit_entity or entity_hint or str(base_memory.get("last_active_entity_id") or default_entity)
    if prelim_entity not in allowed_entities:
        prelim_entity = default_entity
    # Isolasi riwayat giliran serta status waiting per kunci "<channel>:<entity_id>".
    memory = _load_memory(conn, operator.user_id, operator.company_id, channel=channel, entity_id=prelim_entity)
    turns = list(memory["turns"])
    last_turn = turns[-1] if turns and isinstance(turns[-1], dict) else {}
    waiting = str(last_turn.get("waiting") or "")
    last_data_intent = str(last_turn.get("last_data_intent") or "")
    last_cycle = str(last_turn.get("last_cycle") or "")
    last_sub_filter = str(last_turn.get("last_sub_filter") or "")
    last_report_section = str(last_turn.get("last_report_section") or "")
    last_has_detail = bool(last_turn.get("has_detail", True))
    period_catalog = resolve_available_periods(root, db_path, operator.company_id, prelim_entity)
    dynamic_default_period = str(period_catalog["latest_final_monthly"])

    canonical = normalize_intent(
        verdict.normalized_text,
        company_id=operator.company_id,
        default_entity_id=default_entity,
        default_period_id=dynamic_default_period,
        channel=channel,
        allowed_entities=allowed_entities,
        entity_hint=entity_hint,
        period_hint=period_hint,
        memory_state=memory,
        entity_aliases=dynamic_aliases,
    )

    # 2. agent-finance: gerbang RBAC dan isolasi entity_id per pengguna.
    if canonical.entity_id not in allowed_entities or not operator.has_permission(
        operator.company_id, canonical.entity_id, "read"
    ):
        return {
            "blocked": True,
            "security_category": "rbac_denied",
            "canonical_intent": canonical.to_dict(),
            "metrics": {},
            "reply_text": "Akun Anda tidak memiliki hak akses baca untuk unit bisnis yang diminta.",
            "source_sha256": None,
            "audit_status": "blocked_rbac",
            "llm_mode": "deterministic",
            "graph_used": "fast_path",
            "tools_called": [],
            "memory_turns_count": len(turns),
        }

    # 3. Resolusi alur percakapan dua arah (menu, pilih unit, pilih tagihan, pilih siklus, bab laporan, rincian).
    resolved_intent = canonical.intent
    resolved_entity = canonical.entity_id
    explicit_period, explicit_cycle, is_relative_period = _detect_explicit_period_and_cycle(
        lower_text,
        clean,
        period_catalog=period_catalog,
        default_year=dynamic_default_period[:4],
    )
    resolved_period = period_hint or explicit_period or canonical.period_id
    cycle_override = explicit_cycle or _detect_cycle(clean)
    if cycle_override is None and cycle_hint in ("monthly", "quarterly", "annual"):
        cycle_override = cycle_hint
    detected_section = _detect_report_section(clean)
    report_section = detected_section
    sub_filter = _detect_ap_filter(clean) if resolved_intent == "ap_payables" else ""
    is_detail = "rincian" in clean.split() or _wants_comparison_detail(clean)
    next_waiting = ""
    prompt_reply: str | None = None
    routed_provider = ""
    is_avail_query = _is_availability_only_query(clean)
    wants_analyst_lead_in = bool(_ANALYTICAL_TRIGGERS_RE.search(clean)) and not is_avail_query
    availability_check = False

    # Kanal web memberi panduan ringkas deterministik untuk perintah menu, bantuan, atau help.
    if channel == "web" and verdict.normalized_text.strip().lower() in ("menu", "bantuan", "help"):
        active_label = unit_labels.get(canonical.entity_id, canonical.entity_id)
        web_guide = (
            f"Panduan Asisten Keuangan Web veriFAT (unit aktif: {active_label}, periode: {resolved_period}).\n"
            "Ajukan pertanyaan langsung dalam bahasa alami untuk menelusuri:\n"
            "- Ringkasan laporan laba rugi, arus kas, neraca, pajak, atau proyeksi kas.\n"
            "- Posisi kas likuid, ketahanan kas 14 hari, utang pemasok, dan umur piutang.\n"
            "- Perbandingan kinerja antarunit sesuai hak akses akun Anda.\n"
            "- Tren multi-bulan serta kebijakan atau SOP perusahaan yang sudah disahkan."
        )
        web_menu_turns_count = (
            len(load_web_conversation_thread(conn, operator.user_id, operator.company_id, max_turns=MAX_MEMORY_TURNS))
            if not stateless
            else 0
        )
        menu_canonical = CanonicalIntent(
            intent="menu",
            company_id=operator.company_id,
            entity_id=canonical.entity_id,
            period_id=resolved_period,
            channel=channel,
            context_pointer=f"ctx://{operator.company_id}/{canonical.entity_id}/{resolved_period}/menu",
        )
        return {
            "blocked": False,
            "security_category": "ok",
            "canonical_intent": menu_canonical.to_dict(),
            "metrics": {},
            "reply_text": web_guide,
            "source_sha256": None,
            "audit_status": "verified",
            "llm_mode": "deterministic",
            "graph_used": "fast_path",
            "tools_called": [],
            "citations": [],
            "entities_analyzed": [],
            "memory_turns_count": web_menu_turns_count,
        }

    # Kanal web langsung diarahkan ke graf investigasi untuk seluruh pertanyaan non-mutasi.
    # Kanal WhatsApp mempertahankan alur cepat, menu dua arah, dan eskalasi selektif.
    is_simple_cash_explain = (
        canonical.intent == "cash_explain"
        and bool(re.search(r"\b(?:saldo|kas)\b", clean))
        and not _SIMPLE_CASH_EXPLAIN_BLOCKER_RE.search(clean)
    )
    route_to_investigation = canonical.intent != "guarded_mutation_notice" and (
        channel == "web"
        or (
            _should_escalate_to_investigation(clean, waiting=waiting, is_avail_query=is_avail_query)
            and not is_simple_cash_explain
        )
    )
    if route_to_investigation:
        from web.backend.services.bot_ai.graphs.investigation_graph import (
            run_investigation_graph,
        )
        from web.backend.services.bot_ai.graphs.tools import ToolRuntimeContext

        inv_cycle = cycle_override if cycle_override in ("monthly", "quarterly", "annual") else "monthly"
        inv_period = resolved_period
        if not period_hint and explicit_period is None:
            inv_period = str(period_catalog["default_by_cycle"][inv_cycle])
        elif (inv_cycle == "quarterly" and int(inv_period[-2:]) % 3 != 0) or (
            inv_cycle == "annual" and int(inv_period[-2:]) != 12
        ):
            inv_cycle = "monthly"

        rt = ToolRuntimeContext(
            conn=conn,
            root=root,
            db_path=db_path,
            operator=operator,
            company_id=operator.company_id,
            entity_id=resolved_entity,
            cycle=inv_cycle,
            period_id=inv_period,
            stateless=stateless,
        )
        web_recent_turns = (
            load_web_conversation_thread(
                conn,
                operator.user_id,
                operator.company_id,
                max_turns=MAX_MEMORY_TURNS,
            )
            if (channel == "web" and not stateless)
            else []
        )
        inv_res = run_investigation_graph(
            rt,
            question=verdict.normalized_text,
            channel=channel,
            http_client=http_client,
            recent_turns=web_recent_turns,
            allowed_entities=allowed_entities,
            entity_aliases=dynamic_aliases,
        )
        inv_canonical = CanonicalIntent(
            intent="investigation",
            company_id=operator.company_id,
            entity_id=resolved_entity,
            period_id=inv_period,
            channel=channel,
            context_pointer=f"ctx://{operator.company_id}/{resolved_entity}/{inv_period}/investigation",
        )
        inv_turns_count = min(len(web_recent_turns if channel == "web" else turns), MAX_MEMORY_TURNS)
        if not stateless and not inv_res["blocked"]:
            if channel == "web":
                topic_label = ", ".join(inv_res["tools_called"][:2]) or "investigasi_keuangan"
                raw_conclusion = str(inv_res["summary_text"] or "").replace(ESTIMATE_FOOTNOTE, "")
                if ESTIMATE_FOOTNOTE_MARKER in raw_conclusion:
                    raw_conclusion = raw_conclusion.split(ESTIMATE_FOOTNOTE_MARKER, 1)[0]
                    raw_conclusion = re.sub(
                        r"\s*Catatan:\s*Angka proyeksi.*$",
                        "",
                        raw_conclusion,
                        flags=re.DOTALL,
                    )
                conclusion = re.sub(r"\s+", " ", raw_conclusion).strip()[:320]
                inv_turns_count = append_web_conversation_turn(
                    conn,
                    operator.user_id,
                    operator.company_id,
                    entity_id=resolved_entity,
                    period_id=inv_period,
                    topic=topic_label,
                    user_intent_summary=verdict.normalized_text,
                    assistant_conclusion_summary=conclusion,
                    source_sha256=inv_res["source_sha256"] or None,
                    max_turns=MAX_MEMORY_TURNS,
                )
            else:
                inv_turns = list(turns)
                inv_turns.append(
                    {
                        "ts": utc_now_iso(),
                        "intent": inv_canonical.intent,
                        "entity_id": resolved_entity,
                        "period_id": inv_period,
                        "context_pointer": inv_canonical.context_pointer,
                        "source_sha256": inv_res["source_sha256"] or None,
                        "waiting": "",
                        "last_data_intent": last_data_intent,
                        "last_cycle": inv_cycle,
                        "last_sub_filter": "",
                        "last_report_section": "",
                        "has_detail": False,
                    }
                )
                _save_memory(
                    conn,
                    operator.user_id,
                    operator.company_id,
                    inv_turns,
                    resolved_entity,
                    inv_period,
                    channel=channel,
                )
                inv_turns_count = min(len(inv_turns), MAX_MEMORY_TURNS)
        return {
            "blocked": bool(inv_res["blocked"]),
            "security_category": str(inv_res["security_category"]),
            "canonical_intent": inv_canonical.to_dict(),
            "metrics": {},
            "reply_text": inv_res["summary_text"],
            "source_sha256": inv_res["source_sha256"] or None,
            "audit_status": str(inv_res["audit_status"]),
            "llm_mode": str(inv_res["llm_mode"]),
            "graph_used": "investigation_graph",
            "tools_called": list(inv_res["tools_called"]),
            "citations": list(inv_res.get("citations") or []),
            "entities_analyzed": list(inv_res.get("entities_analyzed") or [resolved_entity]),
            "memory_turns_count": inv_turns_count,
        }

    if resolved_intent == "report_menu" and (
        explicit_period is not None or explicit_entity is not None or detected_section != ""
    ):
        resolved_intent = "profit_loss"
        if explicit_period is None and not period_hint:
            resolved_period = dynamic_default_period

    if resolved_intent == "menu":
        prompt_reply = _build_main_menu(unit_labels[resolved_entity])
    elif waiting == "unit":
        unit_idx = _spoken_choice(clean, len(allowed_entities), allow_unit_prefix=True)
        chosen = allowed_entities[unit_idx - 1] if unit_idx is not None else explicit_entity
        if chosen and chosen in allowed_entities:
            resolved_entity = chosen
            resolved_intent = "switch_unit"
            prompt_reply = _build_main_menu(unit_labels[chosen])
        elif resolved_intent in _DATA_INTENTS or resolved_intent in ("tagihan_menu", "report_menu", "staff_help"):
            pass
        else:
            next_waiting = "unit"
            resolved_intent = "switch_unit"
            prompt_reply = _build_unit_menu(allowed_entities, unit_labels)
    elif waiting == "tagihan":
        bill_idx = _spoken_choice(clean, 2)
        if bill_idx == 1:
            resolved_intent = "ap_payables"
        elif bill_idx == 2:
            resolved_intent = "ar_receivables"
        elif resolved_intent in _DATA_INTENTS or resolved_intent in ("switch_unit", "report_menu", "staff_help"):
            pass
        else:
            next_waiting = "tagihan"
            resolved_intent = "tagihan_menu"
            prompt_reply = _build_tagihan_menu(unit_labels[resolved_entity])
    elif waiting == "cycle":
        cyc_idx = _spoken_choice(clean, 5)
        if cyc_idx in _CYCLE_MENU_MAP:
            resolved_intent, cycle_override = _CYCLE_MENU_MAP[cyc_idx]
            if resolved_intent == "profit_loss" and cycle_override:
                resolved_period = str(period_catalog["default_by_cycle"][cycle_override])
                report_section = ""
        elif explicit_period is not None or detected_section != "" or resolved_intent == "profit_loss":
            resolved_intent = "profit_loss"
            if explicit_period is None and not period_hint:
                eff_cyc = cycle_override or "monthly"
                resolved_period = str(period_catalog["default_by_cycle"][eff_cyc])
        elif resolved_intent in _DATA_INTENTS or resolved_intent in ("switch_unit", "tagihan_menu", "staff_help"):
            pass
        else:
            next_waiting = "cycle"
            resolved_intent = "report_menu"
            prompt_reply = _build_cycle_menu(period_catalog)
    else:
        menu_idx = _spoken_choice(clean, 5)
        if menu_idx == 1:
            resolved_intent = "cash_status"
        elif menu_idx == 2:
            resolved_intent = "tagihan_menu"
        elif menu_idx == 3:
            resolved_intent = "report_menu"
        elif menu_idx == 4:
            resolved_intent = "switch_unit"
        elif menu_idx == 5:
            resolved_intent = "staff_help"
        elif resolved_intent == "unknown" and last_data_intent == "profit_loss":
            if explicit_period is not None:
                resolved_intent = "profit_loss"
                resolved_period = explicit_period
                if cycle_override is None:
                    cycle_override = last_cycle or "monthly"
                if not report_section:
                    report_section = last_report_section
            elif "ringkasan" in clean.split() or "ringkasan laporan" in clean:
                resolved_intent = "profit_loss"
                report_section = ""
                cycle_override = last_cycle or "monthly"
            elif explicit_entity is not None and explicit_entity in allowed_entities:
                resolved_intent = "profit_loss"
                resolved_entity = explicit_entity
                cycle_override = last_cycle or "monthly"
                report_section = last_report_section
            elif is_detail:
                resolved_intent = "profit_loss"
                cycle_override = last_cycle or "monthly"
                report_section = last_report_section

    if resolved_intent == "profit_loss" and not waiting:
        if (
            report_section == "Kontribusi"
            and explicit_entity is None
            and entity_hint is None
            and ("kontribusi unit" in clean or bool(re.search(r"\bper\s+unit\b", clean)))
            and operator.company_id in allowed_entities
        ):
            resolved_entity = operator.company_id
        if (
            detected_section
            and explicit_period is None
            and not period_hint
            and last_data_intent == "profit_loss"
            and last_cycle
            and cycle_override is None
        ):
            cycle_override = last_cycle
        if is_relative_period and explicit_period is not None and ("berjalan" in clean or "sementara" in clean) and cycle_override is None:
            active_cyc = last_cycle or "monthly"
            cycle_override = active_cyc
            resolved_period = str(period_catalog["open_by_cycle"].get(active_cyc, explicit_period))
        if (
            explicit_period is not None
            and not detected_section
            and "laporan" not in clean.split()
            and last_data_intent == "profit_loss"
            and last_report_section
        ):
            report_section = last_report_section
        if explicit_period is None and not period_hint and cycle_override in ("quarterly", "annual") and last_data_intent != "profit_loss":
            resolved_period = str(period_catalog["default_by_cycle"][cycle_override])
        if is_avail_query:
            availability_check = True

    # 3b. Lapis 2 LLM Router untuk pertanyaan bahasa bebas yang belum cocok dengan aturan Lapis 1.
    if prompt_reply is None and resolved_intent == "unknown" and not waiting and not stateless:
        routed = route_freeform_intent(
            conn,
            operator.company_id,
            message=verdict.normalized_text,
            allowed_entities=allowed_entities,
            unit_labels=unit_labels,
            active_entity_id=resolved_entity,
            active_period_id=resolved_period,
            last_data_intent=last_data_intent,
            http_client=http_client,
            channel=channel,
        )
        if routed is not None:
            resolved_intent = routed["intent"]
            resolved_entity = routed["entity_id"]
            if routed.get("period_id"):
                resolved_period = str(routed["period_id"])
            if routed.get("cycle"):
                cycle_override = str(routed["cycle"])
            if routed.get("report_section"):
                report_section = str(routed["report_section"])
            if routed.get("sub_filter"):
                sub_filter = str(routed["sub_filter"])
            if routed.get("detail"):
                is_detail = True
            if routed.get("analytical"):
                wants_analyst_lead_in = True
            routed_provider = str(routed.get("provider") or "")

    if prompt_reply is None:
        if resolved_intent == "menu":
            prompt_reply = _build_main_menu(unit_labels[resolved_entity])
        elif resolved_intent == "switch_unit":
            if explicit_entity and explicit_entity in allowed_entities:
                resolved_entity = explicit_entity
                prompt_reply = _build_main_menu(unit_labels[resolved_entity])
            else:
                next_waiting = "unit"
                prompt_reply = _build_unit_menu(allowed_entities, unit_labels)
        elif resolved_intent == "tagihan_menu":
            next_waiting = "tagihan"
            prompt_reply = _build_tagihan_menu(unit_labels[resolved_entity])
        elif resolved_intent == "report_menu":
            next_waiting = "cycle"
            prompt_reply = _build_cycle_menu(period_catalog)
        elif resolved_intent == "staff_help":
            prompt_reply = _build_staff_help(unit_labels[resolved_entity])
        elif resolved_intent == "affirmative":
            if last_data_intent and last_has_detail:
                prompt_reply = 'Mau cek apa lagi? Ketik "rincian" atau pilih topik lain lewat "menu".'
            else:
                prompt_reply = 'Mau cek apa lagi? Pilih topik lain lewat "menu".'
        elif resolved_intent == "negative":
            prompt_reply = 'Baik. Ketik "menu" jika ingin cek data lain.'
        elif resolved_intent == "unknown":
            prompt_reply = _build_main_menu(unit_labels[resolved_entity], prefix="Permintaan belum dikenali.")
        elif resolved_intent == "detail":
            if last_data_intent in ("cash_status", "cash_weekly", "ap_payables", "ar_receivables", "profit_loss"):
                if not last_has_detail:
                    prompt_reply = 'Laporan terakhir sudah menampilkan seluruh data yang tersedia. Ketik "menu" untuk pilihan lain.'
                else:
                    resolved_intent = last_data_intent
                    is_detail = True
                    cycle_override = last_cycle or None
                    sub_filter = last_sub_filter
                    report_section = last_report_section if last_data_intent == "profit_loss" else ""
            else:
                prompt_reply = _build_main_menu(unit_labels[resolved_entity], prefix="Belum ada data terakhir untuk dirinci.")
        elif resolved_intent == "cash_explain":
            resolved_intent = "cash_status"
            sub_filter = "explain"

    effective_canonical = CanonicalIntent(
        intent=resolved_intent,
        company_id=operator.company_id,
        entity_id=resolved_entity,
        period_id=resolved_period,
        channel=channel,
        context_pointer=f"ctx://{operator.company_id}/{resolved_entity}/{resolved_period}/{resolved_intent}",
    )

    if prompt_reply is not None:
        reply_text = sanitize_llm_output(prompt_reply, channel=channel)
        metrics: dict[str, Any] = {}
        source_sha256: str | None = None
        llm_mode = "deterministic"
        next_data_intent = last_data_intent
        next_cycle = last_cycle
        next_sub_filter = last_sub_filter
        next_report_section = last_report_section
        next_has_detail = last_has_detail
    elif resolved_intent in GOVERNED_CONTROL_INTENTS:
        gov_res = execute_governed_command(
            conn,
            root,
            db_path,
            operator=operator,
            intent_key=resolved_intent,
            entity_id=resolved_entity,
            entity_label=unit_labels[resolved_entity],
            period_id=resolved_period,
            channel=channel,
            http_client=http_client,
        )
        reply_text = sanitize_llm_output(gov_res["answer_text"], channel=channel)
        metrics = gov_res.get("metrics") or {}
        source_sha256 = None
        llm_mode = "deterministic"
        next_data_intent = last_data_intent
        next_cycle = last_cycle
        next_sub_filter = last_sub_filter
        next_report_section = last_report_section
        next_has_detail = False
    else:
        # 4. verifat-bot Core: eksekusi Decimal teraudit & penyimpanan memori terisolasi 3-5 giliran.
        from web.backend.services.bot_ai.graphs.tools import _stateless_savepoint

        with _stateless_savepoint(conn, stateless):
            result = answer_canonical_intent(
                conn,
                root,
                db_path,
                intent=resolved_intent,
                company_id=operator.company_id,
                entity_id=resolved_entity,
                period_id=resolved_period,
                channel=channel,
                detail=is_detail,
                cycle_override=cycle_override,
                report_section=report_section,
                availability_check=availability_check,
                sub_filter=sub_filter,
                user_question=verdict.normalized_text,
                include_analyst_lead_in=wants_analyst_lead_in,
                operator=operator,
                http_client=http_client,
            )
        reply_text = sanitize_llm_output(result["answer_text"], channel=channel)
        metrics = result["metrics"]
        source_sha256 = result["source_sha256"]
        llm_mode = result["llm_mode"] if result["llm_mode"] != "deterministic" else (routed_provider or "deterministic")
        next_data_intent = resolved_intent
        next_cycle = cycle_override or ""
        next_sub_filter = "" if sub_filter == "explain" else sub_filter
        next_report_section = report_section if resolved_intent == "profit_loss" else ""
        next_has_detail = bool(result.get("has_detail", False))
        if resolved_intent == "profit_loss" and result.get("period_id"):
            resolved_period = str(result["period_id"])
            effective_canonical = CanonicalIntent(
                intent=resolved_intent,
                company_id=operator.company_id,
                entity_id=resolved_entity,
                period_id=resolved_period,
                channel=channel,
                context_pointer=f"ctx://{operator.company_id}/{resolved_entity}/{resolved_period}/{resolved_intent}",
            )

    target_turns = turns
    if resolved_entity != prelim_entity:
        if waiting == "unit" and turns and not stateless:
            cleared_turns = [dict(t) for t in turns]
            cleared_turns[-1]["waiting"] = ""
            _save_memory(
                conn,
                operator.user_id,
                operator.company_id,
                cleared_turns,
                prelim_entity,
                str(cleared_turns[-1].get("period_id") or dynamic_default_period),
                channel=channel,
            )
        target_memory = _load_memory(
            conn,
            operator.user_id,
            operator.company_id,
            channel=channel,
            entity_id=resolved_entity,
        )
        target_turns = list(target_memory["turns"])

    if not stateless:
        target_turns.append(
            {
                "ts": utc_now_iso(),
                "intent": effective_canonical.intent,
                "entity_id": resolved_entity,
                "period_id": resolved_period,
                "context_pointer": effective_canonical.context_pointer,
                "source_sha256": source_sha256,
                "waiting": next_waiting,
                "last_data_intent": next_data_intent,
                "last_cycle": next_cycle,
                "last_sub_filter": next_sub_filter,
                "last_report_section": next_report_section,
                "has_detail": next_has_detail,
            }
        )
        _save_memory(
            conn,
            operator.user_id,
            operator.company_id,
            target_turns,
            resolved_entity,
            resolved_period,
            channel=channel,
        )

    return {
        "blocked": False,
        "security_category": "ok",
        "canonical_intent": effective_canonical.to_dict(),
        "metrics": metrics,
        "reply_text": reply_text,
        "source_sha256": source_sha256,
        "audit_status": "verified",
        "llm_mode": llm_mode,
        "graph_used": "fast_path",
        "tools_called": [],
        "citations": [],
        "entities_analyzed": [resolved_entity],
        "memory_turns_count": min(len(target_turns), MAX_MEMORY_TURNS),
    }
