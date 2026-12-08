"""Tipe runtime kanonis untuk amplop pesan keluar interaktif dan validasi kontrak."""
from dataclasses import dataclass, field
import re
from typing import Any, Literal

from .verifat import _assert_clean_wa_layout

OutboundKind = Literal["text", "buttons", "list"]

_ACTION_ID_RE = re.compile(r"^ACT:[A-Z0-9_]+:[A-Za-z0-9_:-]+$")
_MAX_BUTTON_LABEL = 20
_MAX_LIST_LABEL = 24
_MAX_DESCRIPTION = 72
_MAX_FOOTER = 60
_MAX_LIST_BUTTON = 20
_MAX_SECTION_TITLE = 24


def _trim(value: str, limit: int) -> str:
    cleaned = " ".join((value or "").split()).strip()
    if len(cleaned) <= limit:
        return cleaned
    return cleaned[:limit].rstrip()


@dataclass(frozen=True)
class InteractiveAction:
    id: str
    label: str
    auto_text: str
    description: str = ""

    def __post_init__(self) -> None:
        if not _ACTION_ID_RE.fullmatch(self.id) or len(self.id) > 64:
            raise ValueError(f"ID aksi interaktif tidak sah: {self.id}")
        if not self.label or not self.label.strip():
            raise ValueError("Label aksi interaktif wajib diisi.")
        if not self.auto_text or not self.auto_text.strip() or len(self.auto_text) > 120:
            raise ValueError("Teks otomatis aksi interaktif tidak sah.")

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "id": self.id,
            "label": self.label,
            "auto_text": self.auto_text,
        }
        if self.description:
            payload["description"] = self.description
        return payload

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "InteractiveAction":
        return cls(
            id=str(data["id"]),
            label=str(data["label"]),
            auto_text=str(data["auto_text"]),
            description=str(data.get("description") or ""),
        )


@dataclass(frozen=True)
class OutboundMessage:
    text: str
    kind: OutboundKind = "text"
    actions: tuple[InteractiveAction, ...] = ()
    fallback_text: str = ""
    footer: str = ""
    list_button_label: str = ""
    section_title: str = ""
    version: int = 1
    meta: dict[str, Any] = field(default_factory=dict, compare=False, repr=False)

    def __post_init__(self) -> None:
        actions = tuple(self.actions)
        object.__setattr__(self, "actions", actions)
        fallback = self.fallback_text or self.text
        object.__setattr__(self, "fallback_text", fallback)
        if not self.text or not self.text.strip():
            raise ValueError("Teks pesan keluar tidak boleh kosong.")
        if self.kind not in ("text", "buttons", "list"):
            raise ValueError(f"Jenis pesan keluar tidak dikenal: {self.kind}")
        if self.kind == "buttons" and not (1 <= len(actions) <= 3):
            raise ValueError("Pesan tombol cepat harus memiliki 1 sampai 3 aksi.")
        if self.kind == "list" and not (1 <= len(actions) <= 10):
            raise ValueError("Pesan daftar pop-up harus memiliki 1 sampai 10 aksi.")
        label_limit = _MAX_BUTTON_LABEL if self.kind == "buttons" else _MAX_LIST_LABEL
        normalized = tuple(
            InteractiveAction(
                id=a.id,
                label=_trim(a.label, label_limit),
                auto_text=a.auto_text.strip(),
                description=_trim(a.description, _MAX_DESCRIPTION),
            )
            for a in actions
        )
        object.__setattr__(self, "actions", normalized)
        object.__setattr__(self, "footer", _trim(self.footer, _MAX_FOOTER))
        object.__setattr__(self, "list_button_label", _trim(self.list_button_label or "Pilih Opsi", _MAX_LIST_BUTTON))
        object.__setattr__(self, "section_title", _trim(self.section_title or "Pilihan", _MAX_SECTION_TITLE))

    def validate_layout(self, context: str = "pesan keluar") -> None:
        _assert_clean_wa_layout(self.text, context)
        _assert_clean_wa_layout(self.fallback_text, context)
        if self.footer:
            _assert_clean_wa_layout(self.footer, context)
        for action in self.actions:
            _assert_clean_wa_layout(action.label, context)
            if action.description:
                _assert_clean_wa_layout(action.description, context)

    def pending_action_map(self) -> dict[str, str]:
        return {action.id: action.auto_text for action in self.actions}

    def to_contract_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "version": self.version,
            "kind": self.kind,
            "text": self.text,
            "actions": [a.to_dict() for a in self.actions],
            "fallback_text": self.fallback_text,
        }
        if self.footer:
            payload["footer"] = self.footer
        if self.kind == "list":
            payload["list_button_label"] = self.list_button_label
            payload["section_title"] = self.section_title
        return payload

    @classmethod
    def from_contract_dict(cls, data: dict[str, Any]) -> "OutboundMessage":
        actions = tuple(InteractiveAction.from_dict(item) for item in data.get("actions", ()))
        return cls(
            version=int(data.get("version", 1)),
            kind=data.get("kind", "text"),
            text=str(data["text"]),
            actions=actions,
            fallback_text=str(data.get("fallback_text") or data["text"]),
            footer=str(data.get("footer") or ""),
            list_button_label=str(data.get("list_button_label") or ""),
            section_title=str(data.get("section_title") or ""),
        )


def text_message(text: str) -> OutboundMessage:
    return OutboundMessage(text=text, kind="text", actions=(), fallback_text=text)


def buttons_message(
    text: str,
    actions: tuple[InteractiveAction, ...] | list[InteractiveAction],
    *,
    fallback_text: str = "",
    footer: str = "Ketuk tombol atau balas teks.",
) -> OutboundMessage:
    return OutboundMessage(
        text=text,
        kind="buttons",
        actions=tuple(actions),
        fallback_text=fallback_text or text,
        footer=footer,
    )


def list_message(
    text: str,
    actions: tuple[InteractiveAction, ...] | list[InteractiveAction],
    *,
    fallback_text: str = "",
    list_button_label: str = "Pilih Menu",
    section_title: str = "Pilihan",
    footer: str = "Ketuk tombol di bawah untuk memilih.",
) -> OutboundMessage:
    return OutboundMessage(
        text=text,
        kind="list",
        actions=tuple(actions),
        fallback_text=fallback_text or text,
        footer=footer,
        list_button_label=list_button_label,
        section_title=section_title,
    )
