"""Signed GoWA text and interactive intake for the isolated finance bot pilot."""
import asyncio
from collections import deque
import hmac
import json
import logging
import os
import re
import sqlite3
import threading
import time
from contextlib import asynccontextmanager, closing
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from . import backend
from .alert_config import AlertRuleset, load_alert_rules
from .alert_store import ProactiveAlertStore
from .alerts import ALERT_REGISTRY, evaluate_alerts_for_directory, list_registered_alerts
from .catalog_provider import AccountingSyncCatalogProvider, CatalogProvider
from .contracts_runtime import text_message
from .intake import authorized_turn, verified_payload
from .invoice_ocr import GeminiVisionInvoiceExtractor
from .invoice_store import PendingInvoiceStore, WebDraftBridgeClient
from .media import GoWAMediaFetcher, media_feature_enabled
from .metrics import RoutingMetricsStore
from .sources import index_sources
from .transport import GoWATransport, ensure_outbound
from .voice import FasterWhisperTranscriber
from engine.whatsapp_outbound import GoWAClient, load_receipts, recipient_fingerprint, send_with_idempotency

JAKARTA = timezone(timedelta(hours=7))
PILOT = Path(__file__).resolve().parents[1] / '.pilot'
LOG = logging.getLogger(__name__)


def confirmed(receipt):
    value = receipt.get('message_id')
    if receipt.get('status') == 'SENT' and isinstance(value, str) and value.strip():
        return value


class _TransportSendShim:
    """Adapter singkat agar send_with_idempotency dapat mengirim OutboundMessage via WhatsAppTransport."""

    def __init__(self, transport, outbound):
        self._transport = transport
        self._outbound = outbound

    def send_text_message(self, recipient, message):
        return self._transport.send_message(recipient, self._outbound)


class Sender:
    supports_outbound = True

    def __init__(self, client, receipts, *, transport=None, interactive_mode=None, metrics=None):
        self.client = client
        self.receipts = receipts
        self.transport = transport or GoWATransport(client, mode=interactive_mode, metrics=metrics)

    def __call__(self, route, payload, key):
        outbound = ensure_outbound(payload)
        shim = _TransportSendShim(self.transport, outbound)
        result = send_with_idempotency(
            shim,
            route[1],
            outbound.fallback_text,
            key,
            self.receipts,
            dry_run=False,
        )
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
        metrics=None,
        media_fetcher=None,
        transcriber=None,
        invoice_extractor=None,
        invoice_store=None,
        alert_store=None,
        alert_rules: AlertRuleset | None = None,
        catalog_provider: CatalogProvider | None = None,
    ):
        if not isinstance(secret, bytes) or not secret:
            raise ValueError('Kunci webhook wajib diisi.')
        self.path, self.secret, self.directory = path, secret, directory
        self.sender, self.slot, self.today = sender, slot, today
        self.llm_client, self.narrator = llm_client, narrator
        self.learning_store, self.mistake_logger = learning_store, mistake_logger
        self.metrics = metrics
        self.media_fetcher = media_fetcher
        self.transcriber = transcriber
        self.invoice_extractor = invoice_extractor
        self.invoice_store = invoice_store
        self.alert_store = alert_store
        self.alert_rules = alert_rules if alert_rules is not None else AlertRuleset()
        self.catalog_provider = catalog_provider
        self._drain_lock = threading.Lock()
        self.catalog = catalog_provider.build_catalog() if catalog_provider is not None else index_sources(sources)
        with self.connect() as db:
            if str(self.path) != ':memory:':
                db.execute('PRAGMA journal_mode=WAL')
            backend.initialize(db)

    def connect(self):
        conn = sqlite3.connect(self.path, timeout=30.0)
        conn.execute('PRAGMA busy_timeout=30000')
        return closing(conn)

    def ingest(self, raw, signature):
        try:
            obj = verified_payload(raw, signature, self.secret)
        except PermissionError:
            raise HTTPException(401, 'Tanda tangan tidak cocok.') from None
        turn = authorized_turn(obj, self.directory(), allow_media=bool(self.media_fetcher))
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

    def _sync_catalog_locked(self, ref_day: date | None = None) -> bool:
        if self.catalog_provider is None:
            return False
        target = ref_day or self.today or datetime.now(JAKARTA).date()
        changed = self.catalog_provider.sync_until(target)
        if changed or not self.catalog:
            self.catalog = self.catalog_provider.build_catalog()
        return changed

    def sync_catalog(self, ref_day: date | None = None) -> bool:
        with self._drain_lock:
            return self._sync_catalog_locked(ref_day)

    def catalog_status(self) -> dict:
        if self.catalog_provider is not None:
            return {'status': 'ok', **self.catalog_provider.status_summary()}
        return {
            'status': 'ok',
            'source_kind': 'static',
            'last_synced_date': None,
            'catalog_entries': len(self.catalog),
        }

    def drain(self, limit=64):
        with self._drain_lock:
            self._sync_catalog_locked()
            with self.connect() as db:
                backend.reconcile_pending(db, directory=self.directory, lookup=self.sender.lookup)
                for _ in range(limit):
                    result = backend.deliver_next(db, directory=self.directory, catalog=self.catalog,
                                                  board=False, send=self.sender,
                                                  llm_client=self.llm_client, narrator=self.narrator,
                                                  learning_store=self.learning_store,
                                                  mistake_logger=self.mistake_logger,
                                                  metrics=self.metrics,
                                                  media_fetcher=self.media_fetcher,
                                                  transcriber=self.transcriber,
                                                  invoice_extractor=self.invoice_extractor,
                                                  invoice_store=self.invoice_store,
                                                  alert_store=self.alert_store)
                    if result is None:
                        break
                    if result == 'PENDING':
                        LOG.warning('Balasan ditahan sambil menunggu bukti pengiriman.')

    def list_alert_rules(self) -> dict:
        items = []
        for alert_type, spec in ALERT_REGISTRY.items():
            rule = self.alert_rules.rules.get(alert_type)
            enabled = rule.enabled if rule is not None else spec.default_enabled
            schedule_wib = rule.schedule_wib if rule is not None else spec.default_schedule_wib
            params = dict(spec.default_params)
            if rule is not None:
                params.update(rule.params)
            items.append(
                {
                    'alert_type': alert_type,
                    'enabled': enabled,
                    'schedule_wib': schedule_wib,
                    'chat_aliases': list(spec.chat_aliases),
                    'params': params,
                    'description': spec.description,
                }
            )
        return {
            'status': 'ok',
            'schema_version': self.alert_rules.schema_version,
            'include_reply_hint': self.alert_rules.include_reply_hint,
            'rules': items,
        }

    def run_proactive_alerts(self, *, alert_types=None, today=None, force: bool = False) -> dict:
        ref_day = today or self.today or datetime.now(JAKARTA).date()
        registered = list_registered_alerts()
        types = tuple(t for t in (alert_types or registered) if t in ALERT_REGISTRY)
        if not types:
            return {'status': 'ok', 'sent_count': 0, 'skipped_count': 0, 'items': []}
        sent_items: list[dict] = []
        skipped = 0
        with self._drain_lock:
            self._sync_catalog_locked(ref_day)
            candidates = evaluate_alerts_for_directory(
                self.directory,
                self.catalog,
                today=ref_day,
                alert_types=types,
                ruleset=self.alert_rules,
            )
            for route, profile, cand in candidates:
                scope = backend._scope(profile, backend.route_key(route))
                if not force and self.alert_store is not None:
                    if self.alert_store.is_snoozed(scope, cand.entity_id, cand.alert_type, ref_day):
                        skipped += 1
                        continue
                    if self.alert_store.already_sent_today(scope, cand.entity_id, cand.alert_type, ref_day):
                        skipped += 1
                        continue
                idem_key = f'{cand.company_id}|{ref_day.isoformat()}|{cand.entity_id}|{cand.alert_type}'
                if force:
                    idem_key += f'|force-{int(time.time() * 1000)}-{len(sent_items)}'
                payload = text_message(cand.text) if getattr(self.sender, 'supports_outbound', False) else cand.text
                try:
                    confirmed_id = self.sender(route, payload, idem_key)
                except Exception as exc:
                    LOG.warning('Pengiriman peringatan proaktif gagal (%s).', type(exc).__name__)
                    skipped += 1
                    continue
                if not confirmed_id:
                    skipped += 1
                    continue
                if self.alert_store is not None:
                    self.alert_store.record_sent(scope, confirmed_id, cand.context, day=ref_day)
                with self.connect() as db:
                    backend.bind_proactive_alert_session(db, scope, backend._access(profile['entities']), cand.context)
                if self.metrics is not None:
                    self.metrics.increment('alerts_sent')
                sent_items.append({'entity_id': cand.entity_id, 'alert_type': cand.alert_type, 'message_id': confirmed_id})
        return {'status': 'ok', 'sent_count': len(sent_items), 'skipped_count': skipped, 'items': sent_items}

    def status(self):
        with self.connect() as db:
            return dict(db.execute('SELECT status, COUNT(*) FROM outbox GROUP BY status'))

    def readiness(self) -> tuple[bool, dict]:
        try:
            with self.connect() as db:
                db.execute('SELECT 1').fetchone()
                outbox = dict(db.execute('SELECT status, COUNT(*) FROM outbox GROUP BY status'))
            metrics_snap = self.metrics.snapshot() if self.metrics is not None else {}
            return True, {'status': 'ready', 'outbox': outbox, 'metrics': metrics_snap}
        except (OSError, sqlite3.Error) as exc:
            return False, {'error': {'code': 'SERVICE_UNAVAILABLE', 'message': f'Antrean belum siap ({type(exc).__name__}).'}}


async def _dispatch(gateway, stop, wake):
    while not stop.is_set():
        try:
            await asyncio.to_thread(gateway.drain, 8)
        except Exception as exc:
            LOG.error('Antrean belum dapat diproses (%s).', type(exc).__name__)
        wake.clear()
        stop_wait = asyncio.create_task(stop.wait())
        wake_wait = asyncio.create_task(wake.wait())
        try:
            await asyncio.wait({stop_wait, wake_wait}, timeout=2.0, return_when=asyncio.FIRST_COMPLETED)
        finally:
            stop_wait.cancel()
            wake_wait.cancel()


async def _alert_scheduler(gateway, stop, schedule_map: dict[str, str]):
    while not stop.is_set():
        try:
            now_wib = datetime.now(JAKARTA)
            await asyncio.to_thread(gateway.sync_catalog, now_wib.date())
            now_hm = now_wib.strftime('%H:%M')
            due = [atype for atype, target_hm in schedule_map.items() if now_hm >= target_hm]
            if due:
                await asyncio.to_thread(gateway.run_proactive_alerts, alert_types=due, today=now_wib.date(), force=False)
        except Exception as exc:
            LOG.error('Penjadwal peringatan proaktif gagal (%s).', type(exc).__name__)
        try:
            await asyncio.wait_for(stop.wait(), 30.0)
        except asyncio.TimeoutError:
            pass


def create_app(
    gateway,
    *,
    worker=True,
    rate_limit_per_min: int = 120,
    alerts_enabled: bool = False,
    alert_schedule: dict[str, str] | None = None,
):
    wake = asyncio.Event()
    recent_requests: deque[float] = deque()
    schedule_map = alert_schedule if alert_schedule is not None else gateway.alert_rules.schedule_map(ALERT_REGISTRY)

    @asynccontextmanager
    async def lifespan(app):
        stop = asyncio.Event()
        task = asyncio.create_task(_dispatch(gateway, stop, wake)) if worker else None
        alert_task = asyncio.create_task(_alert_scheduler(gateway, stop, schedule_map)) if (worker and alerts_enabled) else None
        try:
            yield
        finally:
            stop.set()
            wake.set()
            if task:
                await task
            if alert_task:
                await alert_task
            if gateway.llm_client is not None and hasattr(gateway.llm_client, 'close'):
                gateway.llm_client.close()
            if gateway.media_fetcher is not None and hasattr(gateway.media_fetcher, 'close'):
                gateway.media_fetcher.close()
            if gateway.invoice_extractor is not None and hasattr(gateway.invoice_extractor, 'close'):
                gateway.invoice_extractor.close()
            if str(gateway.path) != ':memory:':
                try:
                    with gateway.connect() as db:
                        db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
                except sqlite3.Error:
                    pass

    app = FastAPI(lifespan=lifespan, openapi_url=None)

    @app.get('/healthz')
    async def healthz():
        return {'status': 'ok'}

    @app.get('/readyz')
    async def readyz():
        ok, payload = await asyncio.to_thread(gateway.readiness)
        if not ok:
            return JSONResponse(status_code=503, content=payload, headers={'Retry-After': '5'})
        return payload

    @app.get('/admin/catalog/status')
    async def admin_catalog_status(request: Request):
        supplied = request.headers.get('x-admin-secret', '').encode('utf-8')
        if not supplied or not hmac.compare_digest(supplied, gateway.secret):
            raise HTTPException(401, 'Otorisasi admin tidak cocok.')
        return await asyncio.to_thread(gateway.catalog_status)

    @app.get('/admin/alerts/rules')
    async def admin_list_alert_rules(request: Request):
        supplied = request.headers.get('x-admin-secret', '').encode('utf-8')
        if not supplied or not hmac.compare_digest(supplied, gateway.secret):
            raise HTTPException(401, 'Otorisasi admin tidak cocok.')
        return gateway.list_alert_rules()

    @app.post('/admin/alerts/run')
    async def admin_run_alerts(request: Request):
        supplied = request.headers.get('x-admin-secret', '').encode('utf-8')
        if not supplied or not hmac.compare_digest(supplied, gateway.secret):
            raise HTTPException(401, 'Otorisasi admin tidak cocok.')
        try:
            raw_body = await request.body()
            body = json.loads(raw_body.decode('utf-8')) if raw_body.strip() else {}
        except ValueError:
            raise HTTPException(400, 'Payload JSON tidak sah.') from None
        if not isinstance(body, dict):
            raise HTTPException(400, 'Payload harus berupa objek JSON.')
        req_types = body.get('alert_types')
        force = bool(body.get('force', False))
        return await asyncio.to_thread(gateway.run_proactive_alerts, alert_types=req_types, force=force)

    @app.post('/webhooks/gowa', status_code=202)
    async def receive(request: Request):
        now = time.monotonic()
        while recent_requests and now - recent_requests[0] > 60.0:
            recent_requests.popleft()
        if len(recent_requests) >= rate_limit_per_min:
            return JSONResponse(
                status_code=429,
                content={'error': {'code': 'RATE_LIMITED', 'message': 'Terlalu banyak permintaan webhook.'}},
                headers={'Retry-After': '60'},
            )
        recent_requests.append(now)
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
        if status == 'queued':
            wake.set()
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
    if book not in ('kas', 'alpha', 'live', 'duckdb'):
        raise ValueError('Pilih buku kas, alpha, live, atau duckdb.')
    base_case = read_case(EXAMPLES / ('alpha_simulation.json' if book == 'alpha' else 'percakapan.json'))
    area = PILOT / book
    area.mkdir(exist_ok=True, parents=True)
    access = area / 'operator.json'
    catalog_provider: CatalogProvider | None = None
    sources = base_case['sources']
    if book == 'live':
        from .live_simulator import DummyTrialCatalogProvider
        catalog_provider = DummyTrialCatalogProvider(area / 'live_ledger.json')
        catalog_provider.sync_until(datetime.now(JAKARTA).date())
        sources = ()
    elif book == 'duckdb':
        import shlex
        db_raw = _required('DUCKDB_PATH')
        sync_cmd_raw = os.environ.get('VERIFAT_BOT_ACCOUNTING_SYNC_CMD', '').strip()
        sync_cmd = shlex.split(sync_cmd_raw) if sync_cmd_raw else None
        prof0 = base_case['directory'][0]['profile']
        catalog_provider = AccountingSyncCatalogProvider(
            Path(db_raw),
            company_id=prof0['company_id'],
            entities=prof0['entities'],
            pg_dsn=os.environ.get('VERIFAT_PG_DSN', '').strip() or None,
            sync_command=sync_cmd,
        )
        catalog_provider.sync_until(datetime.now(JAKARTA).date())
        sources = ()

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
        return {(device, jid, jid): base_case['directory'][0]['profile']}

    directory()
    from .llm.client import DailyQuotaStore, LLMClient, LLMConfig
    from .llm.memory import LearningStore, MistakeLogger
    llm_cfg = LLMConfig.from_env()
    llm_client = None
    narrator = None
    learning_store = LearningStore(area / 'llm_learning.sqlite3')
    mistake_logger = MistakeLogger(area / 'mistake_log.jsonl')
    metrics = RoutingMetricsStore(area / 'routing_metrics.sqlite3')
    web_api_url = os.environ.get('VERIFAT_WEB_API_URL', '').strip()
    bot_bridge_token = os.environ.get('VERIFAT_BOT_BRIDGE_TOKEN', '').strip()
    web_bridge = (
        WebDraftBridgeClient(web_api_url, bot_bridge_token)
        if (web_api_url and bot_bridge_token)
        else None
    )
    invoice_store = PendingInvoiceStore(area / 'pending_invoices.sqlite3', web_bridge=web_bridge)
    if web_bridge is not None:
        invoice_store.sync_pending_to_web()
    alert_store = ProactiveAlertStore(area / 'proactive_alerts.sqlite3')
    voice_on = media_feature_enabled('VERIFAT_BOT_VOICE_ENABLED', default=False)
    invoice_on = media_feature_enabled('VERIFAT_BOT_INVOICE_OCR_ENABLED', default=False)
    alerts_on = media_feature_enabled('VERIFAT_BOT_ALERTS_ENABLED', default=False)
    alert_rules = load_alert_rules(known_types=list_registered_alerts())
    env_schedule_overrides: dict[str, str] = {}
    env_ap_time = os.environ.get('VERIFAT_BOT_ALERT_AP_TIME', '').strip()
    if env_ap_time:
        env_schedule_overrides['ap_due_urgent'] = env_ap_time
    env_cash_time = os.environ.get('VERIFAT_BOT_ALERT_CASH_TIME', '').strip()
    if env_cash_time:
        env_schedule_overrides['cash_floor_warning'] = env_cash_time
        env_schedule_overrides['daily_digest'] = env_cash_time
    alert_schedule = alert_rules.schedule_map(ALERT_REGISTRY, env_overrides=env_schedule_overrides)
    quota_store = DailyQuotaStore(area / 'llm_usage.sqlite3') if (llm_cfg.enabled or invoice_on) else None
    if llm_cfg.enabled:
        llm_client = LLMClient(llm_cfg, quota=quota_store)
        if llm_cfg.mode == 'analyst':
            from .llm.narrator import narrate_tool_results
            narrator = narrate_tool_results
    media_fetcher = None
    transcriber = None
    invoice_extractor = None
    if voice_on or invoice_on:
        media_fetcher = GoWAMediaFetcher(
            f'http://127.0.0.1:{port}',
            _required('USER'),
            _required('PASSWORD'),
            device_id=slot,
        )
    if voice_on:
        transcriber = FasterWhisperTranscriber()
    if invoice_on and llm_cfg.provider == 'gemini' and llm_cfg.api_key:
        invoice_extractor = GeminiVisionInvoiceExtractor(
            api_key=llm_cfg.api_key,
            model=llm_cfg.model,
            max_daily_calls=llm_cfg.max_daily_calls,
            quota=quota_store,
        )
    return create_app(
        Gateway(area/'journal.sqlite3', secret, directory, sources,
                Sender(client, area/'receipts.json', metrics=metrics), slot=slot,
                llm_client=llm_client, narrator=narrator,
                learning_store=learning_store, mistake_logger=mistake_logger,
                metrics=metrics, media_fetcher=media_fetcher,
                transcriber=transcriber, invoice_extractor=invoice_extractor,
                invoice_store=invoice_store, alert_store=alert_store,
                alert_rules=alert_rules, catalog_provider=catalog_provider),
        alerts_enabled=alerts_on,
        alert_schedule=alert_schedule,
    )
