"""Signed GoWA text intake for the isolated finance bot pilot."""
import asyncio
import json
import logging
import os
import re
import sqlite3
from contextlib import asynccontextmanager, closing
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request

from . import backend
from .intake import authorized_turn, verified_payload
from .sources import index_sources
from engine.whatsapp_outbound import GoWAClient, load_receipts, recipient_fingerprint, send_with_idempotency

JAKARTA = timezone(timedelta(hours=7))
PILOT = Path(__file__).resolve().parents[1] / '.pilot'
LOG = logging.getLogger(__name__)


def confirmed(receipt):
    value = receipt.get('message_id')
    if receipt.get('status') == 'SENT' and isinstance(value, str) and value.strip():
        return value


class Sender:
    def __init__(self, client, receipts):
        self.client = client
        self.receipts = receipts

    def __call__(self, route, text, key):
        result = send_with_idempotency(self.client, route[1], text, key, self.receipts, dry_run=False)
        return confirmed(result.get('receipt', result.get('previous_receipt', {})))

    def lookup(self, route, key):
        scoped = f'{key}|rcpt:{recipient_fingerprint(route[1])}'
        return confirmed(load_receipts(self.receipts).get(scoped, {}))


class Gateway:
    def __init__(
        self,
        path,
        secret,
        directory,
        sources,
        sender,
        *,
        slot=None,
        today=None,
        llm_client=None,
        narrator=None,
        learning_store=None,
        mistake_logger=None,
    ):
        if not isinstance(secret, bytes) or not secret:
            raise ValueError('Kunci webhook wajib diisi.')
        self.path, self.secret, self.directory = path, secret, directory
        self.sender, self.slot, self.today = sender, slot, today
        self.llm_client, self.narrator = llm_client, narrator
        self.learning_store, self.mistake_logger = learning_store, mistake_logger
        self.catalog = index_sources(sources)
        with self.connect() as db:
            backend.initialize(db)

    def connect(self):
        return closing(sqlite3.connect(self.path))

    def ingest(self, raw, signature):
        try:
            obj = verified_payload(raw, signature, self.secret)
        except PermissionError:
            raise HTTPException(401, 'Tanda tangan tidak cocok.') from None
        turn = authorized_turn(obj, self.directory())
        if not turn or (self.slot and obj.get('session_id', self.slot) != self.slot):
            return 'ignored'
        try:
            today = self.today or datetime.fromisoformat(turn.timestamp.replace('Z', '+00:00')).astimezone(JAKARTA).date()
        except (OverflowError, ValueError):
            return 'ignored'
        route = obj['device_id'], obj['payload']['chat_id'], obj['payload']['from']
        with self.connect() as db:
            added = backend.enqueue(db, turn, today, route_key=backend.route_key(route))
        return 'queued' if added else 'duplicate'

    def drain(self, limit=64):
        with self.connect() as db:
            backend.reconcile_pending(db, directory=self.directory, lookup=self.sender.lookup)
            for _ in range(limit):
                result = backend.deliver_next(db, directory=self.directory, catalog=self.catalog,
                                              board=False, send=self.sender,
                                              llm_client=self.llm_client, narrator=self.narrator,
                                              learning_store=self.learning_store,
                                              mistake_logger=self.mistake_logger)
                if result is None:
                    break
                if result == 'PENDING':
                    LOG.warning('Balasan ditahan sambil menunggu bukti pengiriman.')

    def status(self):
        with self.connect() as db:
            return dict(db.execute('SELECT status, COUNT(*) FROM outbox GROUP BY status'))


async def _dispatch(gateway, stop):
    while not stop.is_set():
        try:
            await asyncio.to_thread(gateway.drain, 1)
        except Exception as exc:
            LOG.error('Antrean belum dapat diproses (%s).', type(exc).__name__)
        try:
            await asyncio.wait_for(stop.wait(), 0.5)
        except asyncio.TimeoutError:
            pass


def create_app(gateway, *, worker=True):
    @asynccontextmanager
    async def lifespan(app):
        stop = asyncio.Event()
        task = asyncio.create_task(_dispatch(gateway, stop)) if worker else None
        try:
            yield
        finally:
            stop.set()
            if task:
                await task

    app = FastAPI(lifespan=lifespan, openapi_url=None)

    @app.post('/webhooks/gowa', status_code=202)
    async def receive(request: Request):
        raw = bytearray()
        async for part in request.stream():
            if len(raw) + len(part) > 65536:
                raise HTTPException(413, 'Pesan terlalu besar.')
            raw.extend(part)
        signatures = request.headers.getlist('x-hub-signature-256')
        signature = signatures[0] if len(signatures) == 1 else ''
        try:
            status = await asyncio.to_thread(gateway.ingest, bytes(raw), signature)
        except (OSError, sqlite3.Error, ValueError):
            raise HTTPException(503, 'Antrean belum tersedia.') from None
        return {'status': status}

    return app


def _required(name):
    value = os.environ.get('VERIFAT_BOT_' + name, '').strip()
    if not value:
        raise ValueError(f'Isi VERIFAT_BOT_{name} untuk uji perangkat.')
    return value


def _private_jid(value):
    if not isinstance(value, str) or not re.fullmatch(r'[0-9]{6,16}@s\.whatsapp\.net', value):
        raise ValueError('Identitas uji harus berupa JID pribadi.')
    return value


def pilot_app():
    """Explicit factory for one private operator and a synthetic book."""
    from .replay import EXAMPLES, read_case
    if _required('MODE') != 'device-pilot':
        raise ValueError('Uji perangkat belum diaktifkan.')
    secret = _required('SECRET').encode()
    if len(secret) < 32:
        raise ValueError('Pakai kunci webhook acak minimal 32 bita.')
    slot = _required('SLOT')
    staged = os.environ.get('VERIFAT_BOT_WAIT_FOR_LINK') == '1'
    fixed_device = None if staged else _private_jid(_required('DEVICE_JID'))
    port = int(_required('GOWA_PORT'))
    if not 1 <= port <= 65535:
        raise ValueError('Port GoWA di luar rentang.')
    client = GoWAClient(f'http://127.0.0.1:{port}', _required('USER'), _required('PASSWORD'), device_id=slot)
    book = _required('BOOK')
    if book not in ('kas', 'alpha'):
        raise ValueError('Pilih buku kas atau alpha.')
    case = read_case(EXAMPLES / ('percakapan.json' if book == 'kas' else 'alpha_simulation.json'))
    area = PILOT / book
    area.mkdir(exist_ok=True, parents=True)
    access = area / 'operator.json'

    def directory():
        try:
            value = json.loads(access.read_text(encoding='utf-8-sig'))
            device = fixed_device or _private_jid(json.loads((area / 'device.json').read_text(encoding='utf-8-sig')))
        except FileNotFoundError:
            return {}
        if value is None:
            return {}
        jid = _private_jid(value)
        if jid == device:
            raise ValueError('Gunakan operator terpisah.')
        return {(device, jid, jid): case['directory'][0]['profile']}

    directory()
    from .llm.client import DailyQuotaStore, LLMClient, LLMConfig
    from .llm.memory import LearningStore, MistakeLogger
    llm_cfg = LLMConfig.from_env()
    llm_client = None
    narrator = None
    learning_store = LearningStore(area / 'llm_learning.sqlite3')
    mistake_logger = MistakeLogger(area / 'mistake_log.jsonl')
    if llm_cfg.enabled:
        llm_client = LLMClient(llm_cfg, quota=DailyQuotaStore(area / 'llm_usage.sqlite3'))
        if llm_cfg.mode == 'analyst':
            from .llm.narrator import narrate_tool_results
            narrator = narrate_tool_results
    return create_app(Gateway(area/'journal.sqlite3', secret, directory, case['sources'],
                              Sender(client, area/'receipts.json'), slot=slot,
                              llm_client=llm_client, narrator=narrator,
                              learning_store=learning_store, mistake_logger=mistake_logger))
