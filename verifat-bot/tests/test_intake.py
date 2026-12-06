import hashlib
import hmac
import json
import unittest
from wa_preview.intake import accept_event

PROFILE = dict(company_id="demo", device_key="desk", chat_key="chat", actor_key="operator",
               entities={"alpha": "Unit Alfa", "beta": "Unit Beta"})
CHAT = "operator@s.whatsapp.net"
DIRECTORY = {("demo-device", CHAT, CHAT): PROFILE}
SECRET = b"local-fixture"
def event(body="menu", msg_id="event-one", **extra):
    return {"event": "message", "device_id": "demo-device",
            "payload": {"id": msg_id, "chat_id": CHAT, "from": CHAT, "is_from_me": False,
                        "timestamp": "2026-12-06T08:00:00+07:00", "body": body, **extra}}

def envelope(obj):
    raw = json.dumps(obj, ensure_ascii=False).encode()
    return raw, "sha256=" + hmac.new(SECRET, raw, hashlib.sha256).hexdigest()

class IntakeTests(unittest.TestCase):
    def accept(self, obj):
        return accept_event(*envelope(obj), secret=SECRET, directory=DIRECTORY)

    def test_accept_event_binds_device_chat_and_actor(self):
        obj = event(replied_to_id="previous", quoted_body="Injected text")
        turn = self.accept(obj)
        self.assertEqual((turn.event_id, turn.company_id, turn.body, turn.reply_to),
                         ("event-one", "demo", "menu", "previous"))
        self.assertNotIn(CHAT, repr(turn))
        for wrong in [dict(obj, event="message.ack"), dict(obj, device_id="other"),
                      event(is_from_me=True), event(**{"from": "unknown", "from_name": "operator"}),
                      event(chat_id="demo@g.us"), event(""), event(image={}), event(is_from_me=None)]:
            with self.subTest(wrong=wrong):
                self.assertIsNone(self.accept(wrong))
        raw, signature = envelope(obj)
        self.assertIsNone(accept_event(raw+b" ", signature, secret=SECRET, directory=DIRECTORY))
        self.assertIsNone(self.accept([]))
