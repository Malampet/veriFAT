import hashlib
import hmac
import json
from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Turn:
    company_id: str
    device_key: str
    chat_key: str
    actor_key: str
    entities: dict
    event_id: str
    body: str
    timestamp: str
    reply_to: str | None


def verified_payload(raw: bytes, signature: str, secret: bytes):
    expected = "sha256=" + hmac.new(secret, raw, hashlib.sha256).hexdigest()
    if not secret or not isinstance(signature, str) or not signature.isascii() or not hmac.compare_digest(expected, signature):
        raise PermissionError("Tanda tangan tidak cocok.")
    try:
        return json.loads(raw)
    except (ValueError, RecursionError):
        return None


def accept_event(raw: bytes, signature: str, *, secret: bytes, directory: dict) -> Turn | None:
    """Authenticate the original bytes before looking up any finance context."""
    try:
        obj = verified_payload(raw, signature, secret)
    except PermissionError:
        return None
    return authorized_turn(obj, directory)


def authorized_turn(obj, directory):
    try:
        if not isinstance(obj, dict) or obj.get("event") != "message":
            return None
        p = obj["payload"]
        chat = p["chat_id"]
        if (not isinstance(chat, str) or not chat.endswith(("@s.whatsapp.net", "@lid"))
                or p["is_from_me"] is not False or not isinstance(p["body"], str)
                or not p["body"].strip() or len(p["body"]) > 4000
                or any(k in p for k in ("image", "video", "audio", "document", "sticker", "poll", "contact", "contacts",
                                        "location", "live_location", "order", "interactive_reply"))):
            return None
        profile = directory[(obj["device_id"], chat, p["from"])]
        if not isinstance(p["id"], str) or not p["id"].strip() or len(p["id"]) > 256:
            return None
        if "replied_to_id" in p and (not isinstance(p["replied_to_id"], str) or not p["replied_to_id"].strip()
                                      or len(p["replied_to_id"]) > 256):
            return None
        for value in (p["body"], p["id"], p.get("replied_to_id", "")):
            value.encode("utf-8")
        if datetime.fromisoformat(p["timestamp"].replace("Z", "+00:00")).tzinfo is None:
            return None
        return Turn(**profile, event_id=p["id"], body=p["body"].strip(), timestamp=p["timestamp"],
                    reply_to=p.get("replied_to_id") if isinstance(p.get("replied_to_id"), str) else None)
    except (TypeError, ValueError, AttributeError, KeyError):
        return None
