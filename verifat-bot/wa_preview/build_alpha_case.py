"""Buat ulang cuplikan Alpha dari buku uji veriFAT Web di direktori sementara."""
import hashlib
import hmac
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from .simulation import CASE, COMPANY, ENTITY, PERIOD, source_digest
from .verifat import PROJECT


class BookDirectory:
    def __init__(self, path):
        self.path = Path(path)

    def mktemp(self, name):
        folder = self.path / name
        folder.mkdir()
        return folder


def build_source():
    from web.backend.finance import calculate
    from web.backend.tests.conftest import books

    with TemporaryDirectory() as tmp:
        root, db = books.__wrapped__(BookDirectory(tmp))
        report = calculate(root, db, COMPANY, ENTITY, "quarterly", PERIOD, pdf=False)
    if not (report["status"] == "ready" and report["ready"] and len(report["checks"]) == 20
            and all(c["passed"] is True for c in report["checks"])):
        raise ValueError("Buku uji Alpha belum lulus 20 pemeriksaan.")
    fixture = "web/backend/tests/conftest.py"
    source = {
        "company_id": COMPANY, "entity_id": ENTITY, "entity_name": "Alpha",
        "cadence": "simulation", "period": PERIOD, "cycle": "quarterly",
        "fixture": fixture, "fixture_sha256": hashlib.sha256((PROJECT / fixture).read_bytes()).hexdigest(),
        "report": {k: report[k] for k in ("ready", "status", "checks", "simulation_inputs")},
    }
    source["source_sha256"] = source_digest(source)
    return source


def build_case():
    device = "alpha-device"
    chat = "alpha-operator@s.whatsapp.net"
    secret = "contoh-lokal-alpha"
    today = "2026-12-06"
    profile = {"company_id": COMPANY, "device_key": "alpha-desk", "chat_key": "alpha-chat",
               "actor_key": "alpha-operator", "entities": {ENTITY: "Alpha"}}
    events = []
    for n, body in enumerate(("Kalau harga naik 5%?", "tidak", "Kalau volumenya juga turun 5%?")):
        payload = {"id": f"alpha-{n}", "chat_id": chat, "from": chat, "is_from_me": False,
                   "timestamp": today + "T09:00:00+07:00", "body": body}
        raw = json.dumps({"event": "message", "device_id": device, "payload": payload})
        signature = "sha256=" + hmac.new(secret.encode(), raw.encode(), hashlib.sha256).hexdigest()
        events.append({"raw": raw, "signature": signature})
    return {
        "today": today, "fixture_secret": secret, "board_delivery_enabled": False,
        "directory": [{"device_id": device, "chat_id": chat, "from": chat, "profile": profile}],
        "sources": [build_source()], "events": events,
    }


if __name__ == "__main__":
    CASE.write_text(json.dumps(build_case(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
