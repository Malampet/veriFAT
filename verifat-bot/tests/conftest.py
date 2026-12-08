"""Shared pytest fixtures for verifat-bot test suite."""
import sqlite3
from datetime import date

import pytest

from wa_preview import backend
from wa_preview.intake import Turn
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.sources import index_sources


DEFAULT_ENTITIES = {
    "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
    "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
    "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
}


@pytest.fixture(scope="session")
def pilot_catalog():
    case = read_case(EXAMPLES / "percakapan.json")
    return index_sources(case["sources"])


@pytest.fixture
def memory_db():
    db = sqlite3.connect(":memory:")
    backend.initialize(db)
    yield db
    db.close()


@pytest.fixture
def pilot_today():
    return date(2026, 12, 6)


@pytest.fixture
def make_turn():
    def _factory(
        body: str,
        *,
        event_id: str = "evt-1",
        entities: dict | None = None,
        reply_to: str | None = None,
        action_id: str | None = None,
        media_kind: str | None = None,
        media_mime: str | None = None,
        media_message_id: str | None = None,
    ) -> Turn:
        return Turn(
            company_id="induk_group_01",
            device_key="dev-1",
            chat_key="chat-1",
            actor_key="actor-1",
            entities=entities if entities is not None else dict(DEFAULT_ENTITIES),
            event_id=event_id,
            timestamp="2026-12-06T09:00:00+07:00",
            body=body,
            reply_to=reply_to,
            action_id=action_id,
            media_kind=media_kind,
            media_mime=media_mime,
            media_message_id=media_message_id,
        )

    return _factory
