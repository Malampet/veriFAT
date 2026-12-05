import importlib.util
import subprocess
import sys
import unittest

from wa_preview.replay import EXAMPLES

SIM = all(importlib.util.find_spec(m) for m in ('duckdb','jsonschema'))
WEBHOOK = all(importlib.util.find_spec(m) for m in ('fastapi','httpx'))


def console(args, lines=()):
    p = subprocess.run([sys.executable, '-B', '-X', 'utf8', '-m', 'wa_preview.replay', *args],
                       input='\n'.join(lines), encoding='utf-8', capture_output=True, timeout=40,
                       cwd=EXAMPLES.parent)
    if p.returncode:
        raise AssertionError(p.stderr)
    return p.stdout


class ConsoleTests(unittest.TestCase):
    @unittest.skipUnless(SIM, 'Gunakan Python veriFAT Web untuk simulasi Alpha')
    def test_switch_book_starts_fresh_session(self):
        out = console([], ['kas ritel hari ini','tdk','demo alpha','kalau harga naik 5%?',
                           'tdk','kalau volumenya juga turun 5%?','demo kas','kas ritel hari ini','keluar'])
        self.assertIn('149,85', out)
        self.assertIn('139,66', out)
        self.assertIn('PDF', out.rsplit('Anda>', 2)[-2])

    @unittest.skipUnless(SIM and WEBHOOK, 'Gunakan Python veriFAT Web untuk tur lengkap')
    def test_tour_matches_over_webhook(self):
        direct = console(['--tur']).splitlines()[1:]
        over_webhook = console(['--tur','--webhook']).splitlines()[1:]
        self.assertEqual(direct, over_webhook)
        for value in ('16.000.000','149,85','139,66'):
            self.assertIn(value, ' '.join(direct))

    @unittest.skipUnless(WEBHOOK, 'Gunakan Python veriFAT Web untuk uji webhook')
    def test_quote_numbers_survive_inactive_scope_without_resolving(self):
        out = console(['--webhook'], ['kas ritel hari ini','balas 1 tdk','balas 2 boleh',
                                       'kas jasa hari ini','balas 2 boleh','keluar'])
        self.assertIn('Saldo awal Rp 2.000.573.834', out)
        self.assertIn('kutipan', out.lower())
