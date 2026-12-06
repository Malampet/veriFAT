"""Simulasi laba bersih dari buku sintetis Alpha."""
import hashlib
import json
import re
from decimal import Decimal
from pathlib import Path

CASE = Path(__file__).resolve().parents[1] / "examples" / "alpha_simulation.json"
COMPANY = "holding_uji"
ENTITY = "bu_01_alpha"
PERIOD = "2026-03"
SCOPE_KEY = (COMPANY, ENTITY, "simulation", PERIOD)
GUIDE = 'Coba "Kalau harga naik 5%?" untuk buku uji Alpha, triwulan I 2026.'
UNVERIFIED = 'Buku uji Alpha belum dapat diverifikasi. Periksa cuplikan sumber lalu mulai simulasi baru.'
UNAVAILABLE = ('Eksperimen simulasi tersedia untuk buku uji Alpha, triwulan I 2026. '
               'Di terminal, ketik "demo alpha" untuk membuka sesi uji terpisah.')
ASSUMPTION = re.compile(
    r"(harga|volume)(?:nya)? (?:juga )?"
    r"(?:(naik|turun|\+|-)\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:%|persen)|tetap)"
)
SHORT_FORMS = {"kalo": "kalau", "kl": "kalau", "hrg": "harga", "vol": "volume",
               "naek": "naik", "trun": "turun", "jg": "juga"}
INTRO = re.compile(r"^(?:(?:gimana|bagaimana) )?(?:kalau|jika|simulasi|what[ -]if)(?: |$)")


def source_digest(source):
    data = {k: v for k, v in source.items() if k != "source_sha256"}
    return hashlib.sha256(json.dumps(data, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def alpha_case():
    return json.loads(CASE.read_text(encoding="utf-8"))


def version():
    try:
        return alpha_case()["sources"][0]["source_sha256"]
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return None


def advance_simulation(turn, session, typed, *, today):
    from .dialogue import Decision, Session, resolve

    active = session.topic == "simulasi" and session.entity == ENTITY and session.period == PERIOD
    if active and typed in ("ganti periode", "ganti tanggal", "ubah", "ubah periode"):
        return Decision(session, "Periode buku uji Alpha hanya triwulan I 2026. Ketik menu untuk memilih topik lain.")
    words = " ".join(SHORT_FORMS.get(w, w) for w in typed.split())
    text = INTRO.sub("", words)
    explicit = words.startswith(("simulasi ", "what if ", "what-if "))
    if text and not explicit and not re.match(r"(?:harga|volume)(?:nya)?\b", text):
        return None
    if (turn.company_id != COMPANY or ENTITY not in turn.entities
            or session.entity and session.entity != ENTITY):
        return Decision(session, UNAVAILABLE)
    args = text.split(" dan ")
    matches = [ASSUMPTION.fullmatch(arg) for arg in args]
    if not all(matches) or len({m[1] for m in matches}) != len(matches):
        return Decision(session, GUIDE)
    scenario = dict(session.scenario or {}) if active else {}
    if " juga " in args[0] and not scenario:
        return Decision(session, "Belum ada asumsi sebelumnya. " + GUIDE)
    for match in matches:
        key, change, magnitude = match.groups()
        value = (magnitude or "0").replace(",", ".")
        value = "-" + value if change in ("turun", "-") else value
        if Decimal(value) < -100:
            return Decision(session, "Penurunan paling besar 100%. Masukkan kembali persentasenya.")
        scenario[key + "_pct"] = value
    current = version()
    if not current or scenario.get("source_sha256", current) != current:
        return Decision(Session(pdf=session.pdf), UNVERIFIED)
    scenario["source_sha256"] = current
    return resolve(turn, Session(entity=ENTITY, pdf=session.pdf, topic="simulasi", period=PERIOD,
                                 scenario=scenario))


def movement(label, pct):
    value = Decimal(pct)
    if not value:
        return f"{label} tetap"
    sign = "naik" if value > 0 else "turun"
    amount = format(abs(value), "f").replace(".", ",")
    return f"{label} {sign} {amount}%"


def rupiah(value, *, signed=False):
    amount = Decimal(value)
    sign = "-" if amount < 0 else "+" if amount and signed else ""
    digits = f"{abs(amount):,.2f}".translate(str.maketrans(".,", ",."))
    return f"{sign}Rp {digits}"


def simulation_reply(q, catalog):
    from .dialogue import Reply

    if q.topic != "simulasi":
        return None
    if (q.company_id, q.entity_id, q.cadence, q.period) != SCOPE_KEY:
        return Reply(UNAVAILABLE)
    source = catalog[SCOPE_KEY]
    report = source["report"]
    checks = report["checks"]
    digest = source_digest(source)
    if not (q.scenario and digest == q.scenario["source_sha256"] == source["source_sha256"] == version()
            and report["ready"] is True and report["status"] == "ready"
            and len(checks) == 20 and all(c["passed"] is True and c["entity_id"] == ENTITY for c in checks)
            and report["simulation_inputs"]["cutoff"] == PERIOD
            and report["simulation_inputs"]["default_scope"] == "Q1"):
        return Reply(UNVERIFIED)
    try:
        from web.backend.finance import simulate
    except ImportError:
        return Reply("Mesin simulasi belum tersedia. Jalankan bot dengan lingkungan Python veriFAT Web.")
    assumptions = {k: q.scenario.get(k, "0") for k in ("harga_pct", "volume_pct")}
    result = simulate(report, {"scope": "Q1", **assumptions})
    net = next(row for row in result["rows"] if row["key"] == "GRP-NI")
    lines = [
        "Simulasi laba bersih Alpha, triwulan I 2026",
        f"Laba bersih dasar {rupiah(net['baseline'])}",
        movement("Harga", assumptions["harga_pct"]) + ", " + movement("volume", assumptions["volume_pct"]),
        "Harga pokok per unit dan beban operasional tetap",
        f"Laba bersih simulasi {rupiah(net['adjusted'])}",
        f"Selisih dari dasar {rupiah(net['delta'], signed=True)}",
        f"Buku sintetis veriFAT Web ({digest[:8]}), {len(checks)} dari {len(checks)} pemeriksaan lulus.",
    ]
    if "volume_pct" not in q.scenario:
        lines.append('Coba ketik "Kalau volumenya juga turun 5%?"')
    return Reply("\n".join(lines))
