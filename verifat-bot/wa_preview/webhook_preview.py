"""In-process HTTP exercise with a simulated GoWA text sender."""
import asyncio
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

import httpx

from .gateway import Gateway, Sender, create_app


class Preview:
    def __init__(self, case, path):
        self.secret = case['fixture_secret'].encode()
        self.outgoing = self.reply_id = None
        directory = {(d['device_id'], d['chat_id'], d['from']): d['profile'] for d in case['directory']}
        self.gateway = Gateway(path/'journal.sqlite3', self.secret, lambda: directory, case['sources'],
                               Sender(self, path/'receipts.json'),
                               today=date.fromisoformat(case['today']) if case.get('today') else None)
        self.app = create_app(self.gateway, worker=False)

    def send_text_message(self, recipient, message):
        self.outgoing = message
        self.reply_id = 'out-' + uuid4().hex
        return {'code': 'SUCCESS', 'results': {'message_id': self.reply_id}}

    async def _post(self, entry):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app),
                                     base_url='http://preview.invalid', trust_env=False) as client:
            return await client.post('/webhooks/gowa', content=entry['raw'].encode(),
                                     headers={'X-Hub-Signature-256': entry['signature']})

    def receive(self, entry):
        self.outgoing = self.reply_id = None
        r = asyncio.run(self._post(entry))
        if r.status_code in (401, 413):
            return None
        r.raise_for_status()
        self.gateway.drain()
        if self.gateway.status().get('PENDING'):
            raise OSError('Pengirim tiruan belum mengonfirmasi balasan.')
        return self.outgoing


@contextmanager
def open_preview(case):
    with TemporaryDirectory(prefix='verifat-bot-') as tmp:
        yield Preview(case, Path(tmp))
