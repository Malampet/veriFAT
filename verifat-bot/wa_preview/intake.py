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
    action_id: str | None = None
    media_kind: str | None = None
    media_mime: str | None = None
    media_message_id: str | None = None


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


_ALWAYS_BLOCKED_MEDIA_KEYS = (
    "video",
    "document",
    "sticker",
    "contact",
    "contacts",
    "location",
    "live_location",
    "order",
)
_OPTIONAL_MEDIA_KEYS = ("image", "audio", "media_info")


def _mime_from_ext(raw_path: str, default: str) -> str:
    low = (raw_path or "").lower()
    for ext, mime in (
        (".oga", "audio/ogg"),
        (".ogg", "audio/ogg"),
        (".mp3", "audio/mpeg"),
        (".m4a", "audio/mp4"),
        (".wav", "audio/wav"),
        (".jpg", "image/jpeg"),
        (".jpeg", "image/jpeg"),
        (".png", "image/png"),
        (".webp", "image/webp"),
    ):
        if low.endswith(ext):
            return mime
    return default


def _extract_media_descriptor(payload: dict) -> tuple[str | None, str | None, str]:
    """Ekstrak jenis media (audio/image), MIME, dan caption dari payload GoWA (dict maupun string)."""
    caption = ""
    media_info = payload.get("media_info")
    if isinstance(media_info, dict) and media_info:
        mime = str(media_info.get("mime_type") or media_info.get("mimetype") or "").split(";", 1)[0].strip().lower()
        if mime.startswith("audio/"):
            return "audio", mime, caption
        if mime.startswith("image/"):
            return "image", mime, caption

    audio = payload.get("audio")
    if isinstance(audio, dict) and audio:
        mime = str(audio.get("mime_type") or audio.get("mimetype") or "audio/ogg").split(";", 1)[0].strip().lower()
        return "audio", mime or "audio/ogg", caption
    if isinstance(audio, str) and audio.strip():
        return "audio", _mime_from_ext(audio, "audio/ogg"), caption

    image = payload.get("image")
    if isinstance(image, dict) and image:
        mime = str(image.get("mime_type") or image.get("mimetype") or "image/jpeg").split(";", 1)[0].strip().lower()
        cap = image.get("caption")
        if isinstance(cap, str) and cap.strip():
            caption = cap.strip()
        return "image", mime or "image/jpeg", caption
    if isinstance(image, str) and image.strip():
        return "image", _mime_from_ext(image, "image/jpeg"), caption

    return None, None, ""


def _extract_interactive_input(payload: dict) -> tuple[str | None, str | None]:
    """Ekstrak body dan action_id dari teks biasa, interactive_reply, atau poll vote."""
    raw_body = payload.get("body")
    body = raw_body.strip() if isinstance(raw_body, str) else ""
    action_id: str | None = None

    interactive = payload.get("interactive_reply")
    if interactive is not None:
        if not isinstance(interactive, dict):
            return None, None
        raw_id = interactive.get("id")
        raw_title = interactive.get("title")
        if not isinstance(raw_id, str) or not raw_id.strip() or len(raw_id.strip()) > 128:
            return None, None
        action_id = raw_id.strip()
        if not body and isinstance(raw_title, str) and raw_title.strip():
            body = raw_title.strip()
        if not body:
            body = action_id

    list_resp = payload.get("list_response")
    if list_resp is not None and not action_id:
        if not isinstance(list_resp, dict):
            return None, None
        ssr = list_resp.get("single_select_reply")
        raw_id = ssr.get("selected_row_id") if isinstance(ssr, dict) else list_resp.get("selected_row_id")
        raw_title = list_resp.get("title")
        if not isinstance(raw_id, str) or not raw_id.strip() or len(raw_id.strip()) > 128:
            return None, None
        action_id = raw_id.strip()
        if not body and isinstance(raw_title, str) and raw_title.strip():
            body = raw_title.strip()
        if not body:
            body = action_id

    btn_resp = payload.get("buttons_response")
    if btn_resp is not None and not action_id:
        if not isinstance(btn_resp, dict):
            return None, None
        raw_id = btn_resp.get("selected_button_id")
        raw_title = btn_resp.get("selected_display_text")
        if not isinstance(raw_id, str) or not raw_id.strip() or len(raw_id.strip()) > 128:
            return None, None
        action_id = raw_id.strip()
        if not body and isinstance(raw_title, str) and raw_title.strip():
            body = raw_title.strip()
        if not body:
            body = action_id

    poll = payload.get("poll")
    if poll is not None and not action_id:
        if not isinstance(poll, dict):
            return None, None
        selected = poll.get("selected_options")
        if isinstance(selected, list) and selected and isinstance(selected[0], str) and selected[0].strip():
            body = selected[0].strip()
        elif isinstance(poll.get("selected"), str) and poll["selected"].strip():
            body = poll["selected"].strip()
        else:
            return None, None

    if not body or len(body) > 4000:
        return None, None
    return body, action_id


def authorized_turn(obj, directory, *, allow_media: bool = False):
    try:
        if not isinstance(obj, dict) or obj.get("event") != "message":
            return None
        p = obj["payload"]
        chat = p["chat_id"]
        if (
            not isinstance(chat, str)
            or not chat.endswith(("@s.whatsapp.net", "@lid"))
            or p["is_from_me"] is not False
            or any(k in p for k in _ALWAYS_BLOCKED_MEDIA_KEYS)
        ):
            return None
        has_media_key = any(k in p and p[k] is not None for k in _OPTIONAL_MEDIA_KEYS)
        media_kind: str | None = None
        media_mime: str | None = None
        media_message_id: str | None = None
        body: str | None = None
        action_id: str | None = None
        if has_media_key:
            if not allow_media:
                return None
            media_kind, media_mime, img_caption = _extract_media_descriptor(p)
            if not media_kind:
                return None
            raw_caption = p.get("body")
            if isinstance(raw_caption, str) and raw_caption.strip():
                body = raw_caption.strip()
            elif img_caption:
                body = img_caption
            elif isinstance(p.get("caption"), str) and p["caption"].strip():
                body = p["caption"].strip()
            else:
                body = ""
            if len(body) > 4000:
                return None
            media_message_id = p["id"]
        else:
            body, action_id = _extract_interactive_input(p)
            if not body:
                return None
        profile = directory[(obj["device_id"], chat, p["from"])]
        if not isinstance(p["id"], str) or not p["id"].strip() or len(p["id"]) > 256:
            return None
        if "replied_to_id" in p and (
            not isinstance(p["replied_to_id"], str)
            or not p["replied_to_id"].strip()
            or len(p["replied_to_id"]) > 256
        ):
            return None
        for value in (body or "", p["id"], p.get("replied_to_id", ""), action_id or ""):
            value.encode("utf-8")
        if datetime.fromisoformat(p["timestamp"].replace("Z", "+00:00")).tzinfo is None:
            return None
        return Turn(
            **profile,
            event_id=p["id"],
            body=body or "",
            timestamp=p["timestamp"],
            reply_to=p.get("replied_to_id") if isinstance(p.get("replied_to_id"), str) else None,
            action_id=action_id,
            media_kind=media_kind,
            media_mime=media_mime,
            media_message_id=media_message_id,
        )
    except (TypeError, ValueError, AttributeError, KeyError, UnicodeEncodeError):
        return None
