import hashlib
import hmac
import importlib.util
import json
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from wa_preview.replay import EXAMPLES, read_case, run_case

HAS_GATEWAY = all(importlib.util.find_spec(m) for m in ('fastapi', 'httpx'))


@unittest.skipUnless(HAS_GATEWAY, 'Gunakan Python veriFAT Web untuk uji webhook')
class GatewayTests(unittest.TestCase):
    def setUp(self):
        from fastapi.testclient import TestClient
        from wa_preview.gateway import Gateway, Sender, create_app

        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)
        self.case = read_case(EXAMPLES / 'percakapan.json')
        self.secret = self.case['fixture_secret'].encode()
        p = self.case['directory'][0]
        self.route = tuple(p[k] for k in ('device_id', 'chat_id', 'from'))
        self.directory = {self.route: p['profile']}
        self.sent = []
        self.arrived = threading.Event()
        self.sender = Sender(self, self.path / 'receipts.json')
        self.factory = lambda: Gateway(self.path / 'journal.sqlite3', self.secret,
                                       lambda: self.directory, self.case['sources'], self.sender)
        self.gateway = self.factory()
        self.client = TestClient(create_app(self.gateway, worker=False))
        self.addCleanup(self.client.close)

    def send_text_message(self, recipient, message):
        self.assertEqual(recipient, self.route[1])
        self.sent.append(message)
        self.arrived.set()
        return {'code': 'SUCCESS', 'results': {'message_id': f'out-{len(self.sent)}'}}

    def post(self, data, *, signature=None, client=None):
        raw = data if isinstance(data, bytes) else json.dumps(data).encode()
        if signature is None:
            signature = 'sha256=' + hmac.new(self.secret, raw, hashlib.sha256).hexdigest()
        return (client or self.client).post('/webhooks/gowa', content=raw,
                                             headers={'X-Hub-Signature-256': signature})

    def event(self, body, msg_id, **extra):
        obj = json.loads(self.case['events'][0]['raw'])
        obj['payload'].update(body=body, id=msg_id, **extra)
        return obj

    def test_parity_all_entries_replayed_after_restart_once(self):
        with closing(sqlite3.connect(':memory:')) as db:
            expected = run_case(self.case, journal=db)
        for entry in self.case['events'] * 2:
            response = self.post(entry['raw'].encode(), signature=entry['signature'])
            self.assertEqual(response.status_code, 202)
            self.assertNotIn('Rp', response.text)
        self.assertEqual(self.sent, [])
        self.factory().drain()
        self.assertEqual(self.sent, expected)
        self.factory().drain()
        self.assertEqual(self.sent, expected)

    def test_week_offer_survives_restart_and_duplicate_events(self):
        for n, message in enumerate(("harian ritel", "tdk", "ada di tgl brp saja yg ready?", "29 Nov 2026", "gas")):
            event = self.event(message, f"week-{n}")
            self.assertEqual(self.post(event).json()["status"], "queued")
            self.factory().drain()
            self.assertEqual(self.post(event).json()["status"], "duplicate")
            self.factory().drain()
            self.assertEqual(len(self.sent), n + 1)
        self.assertNotIn("Rp", self.sent[-2])
        self.assertIn("23 sampai 29 November", self.sent[-2])
        self.assertIn("*Saldo akhir Rp 1.984.573.834*", self.sent[-1])

    def test_authenticate_bytes_then_filter(self):
        entry = self.case['events'][0]
        self.assertEqual(self.post((entry['raw']+' ').encode(), signature=entry['signature']).status_code, 401)
        self.assertEqual(self.post(b'x'*65537).status_code, 413)
        for obj in [b'broken', [], self.event('menu','m',chat_id='group@g.us'),
                    self.event('menu','m',is_from_me=True), self.event('menu','m',image={}),
                    self.event('menu','m',**{'from':'other@s.whatsapp.net'})]:
            self.post(obj)
        self.gateway.drain()
        self.assertEqual(self.sent, [])

    def test_private_messages_do_not_select_new_profile(self):
        self.post(self.event('demo alpha', 'a'))
        self.post(self.event('kalau harga naik 5%?', 'b', company_id='holding_uji'))
        self.post(self.event('tdk', 'c'))
        self.gateway.drain()
        self.assertNotIn('149,85', ' '.join(self.sent))

    def test_reply_to_confirmed_id_after_restart_and_reject_old_quote(self):
        self.post(self.event('kas ritel 29 Nov','in-1'))
        self.post(self.event('tdk','in-2',replied_to_id='out-1'))
        self.gateway.drain()
        self.assertIn('Mau lihat kas mingguannya?', self.sent[-1])
        self.post(self.event('boleh dong','in-3',replied_to_id='out-2'))
        self.factory().drain()
        self.assertIn('Saldo awal Rp 1.964.728.096', self.sent[-1])
        self.post(self.event('kas jasa hari ini','in-4'))
        self.post(self.event('boleh','in-5',replied_to_id='out-2'))
        self.gateway.drain()
        self.assertNotIn('Rp', self.sent[-1])
        self.assertIn('kutipan', self.sent[-1].lower())

    def test_queue_rechecks_access(self):
        self.post(self.event('kas ritel hari ini','one'))
        self.directory.clear()
        self.factory().drain()
        self.assertFalse(self.sent)

    def test_uncertain_send_is_held_across_restart(self):
        self.post(self.event('kas ritel hari ini','one'))
        with patch.object(self, 'send_text_message', side_effect=TimeoutError) as sending:
            self.gateway.drain()
            self.factory().drain()
            self.assertEqual(sending.call_count, 1)
        self.post(self.event('tdk','two'))
        self.factory().drain()
        self.assertFalse(self.sent)
        self.assertEqual(self.gateway.status().get('PENDING'), 1)

    def test_worker_handles_existing_work_on_startup(self):
        from fastapi.testclient import TestClient
        from wa_preview.gateway import create_app
        self.post(self.event('kas ritel hari ini','msg'))
        with TestClient(create_app(self.factory())):
            self.assertTrue(self.arrived.wait(4))

    def test_pilot_is_explicit(self):
        from wa_preview.gateway import pilot_app
        with patch.dict('os.environ', {}, clear=True), self.assertRaises(ValueError):
            pilot_app()

    def test_staged_link_ignores_messages_until_both_identities_are_set(self):
        from fastapi.testclient import TestClient
        from wa_preview.gateway import pilot_app
        device, operator = '111111@s.whatsapp.net', '222222@s.whatsapp.net'
        area = self.path / 'kas'
        area.mkdir()
        (area / 'operator.json').write_text(json.dumps(operator))
        self.secret = b'test-only-private-webhook-signature'
        self.route = device, operator, operator
        env = dict(MODE='device-pilot', SECRET=self.secret.decode(), WAIT_FOR_LINK='1', SLOT='test',
                   GOWA_PORT='3008', USER='synthetic', PASSWORD='synthetic', BOOK='kas')
        obj = self.event('menu', 'in-1', chat_id=operator, **{'from': operator})
        obj.update(device_id=device, session_id='test')
        with patch.dict('os.environ', {'VERIFAT_BOT_'+k:v for k,v in env.items()}, clear=True), \
                patch('wa_preview.gateway.PILOT', self.path), patch('wa_preview.gateway.GoWAClient', return_value=self), \
                TestClient(pilot_app()) as client:
            self.assertEqual(self.post(obj, client=client).json()['status'], 'ignored')
            (area / 'device.json').write_text(json.dumps(device))
            self.assertEqual(self.post(obj, client=client).json()['status'], 'queued')
            self.assertTrue(self.arrived.wait(4))
            (area / 'device.json').unlink()
            obj['payload']['id'] = 'in-2'
            self.assertEqual(self.post(obj, client=client).json()['status'], 'ignored')
        self.assertEqual(len(self.sent), 1)

    def test_pilot_uses_configured_private_operator_only(self):
        from fastapi.testclient import TestClient
        from wa_preview.gateway import pilot_app
        device, operator = '111111@s.whatsapp.net', '222222@s.whatsapp.net'
        self.secret = b'test-only-private-webhook-signature'
        self.route = device, operator, operator
        settings = dict(MODE='device-pilot', SECRET=self.secret.decode(), DEVICE_JID=device, SLOT='demo-slot',
                        GOWA_PORT='3008', USER='synthetic', PASSWORD='synthetic', BOOK='kas')
        area = self.path / 'kas'
        area.mkdir()
        access = area / 'operator.json'
        access.write_text(json.dumps(operator))
        obj = self.event('kas ritel hari ini', 'in-1', chat_id=operator, **{'from':operator})
        obj.update(device_id=device, session_id='wrong-slot')
        env = {'VERIFAT_BOT_'+k:v for k,v in settings.items()}
        with patch.dict('os.environ', env), patch('wa_preview.gateway.PILOT', self.path), \
                patch('wa_preview.gateway.GoWAClient', return_value=self), TestClient(pilot_app()) as client:
            self.assertEqual(self.post(obj, client=client).json()['status'], 'ignored')
            obj['session_id'] = 'demo-slot'
            self.assertEqual(self.post(obj, client=client).json()['status'], 'queued')
            self.assertTrue(self.arrived.wait(4))
            access.unlink()
            obj['payload']['id'] = 'in-2'
            self.assertEqual(self.post(obj, client=client).json()['status'], 'ignored')
        self.assertEqual(len(self.sent), 1)
        self.assertIn('PDF', self.sent[0])

    def test_receipt_confirms_after_interrupted_journal_update(self):
        self.post(self.event('kas ritel hari ini', 'question'))
        with patch('wa_preview.backend._confirm', side_effect=RuntimeError), self.assertRaises(RuntimeError):
            self.gateway.drain()
        self.assertEqual(self.gateway.status(), {'PENDING': 1})
        self.post(self.event('tdk','answer',replied_to_id='out-1'))
        self.factory().drain()
        self.assertEqual(self.gateway.status(), {'SENT': 2})
        self.assertEqual(len(self.sent), 2)
        self.assertIn('1.984.573.834', self.sent[-1])

    def test_scenario_quote_must_refer_to_current_assumptions(self):
        from wa_preview.replay import message
        from wa_preview.webhook_preview import open_preview
        case = read_case(EXAMPLES / 'alpha_simulation.json')
        with open_preview(case) as bot:
            bot.receive(message(case, 'harga +5%'))
            bot.receive(message(case, 'tdk'))
            previous = bot.reply_id
            bot.receive(message(case, 'harga +10%'))
            answer = bot.receive(message(case, 'volume juga turun 5%', previous))
        self.assertIn('Kutipan', answer)
        self.assertNotIn('Rp', answer)
