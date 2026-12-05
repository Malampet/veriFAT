import hashlib
import hmac
import json
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from test_intake import CHAT, PROFILE, SECRET, event, envelope
from test_sources import FIXTURES
from wa_preview.replay import run_case


def entry(obj):
    raw, sig = envelope(obj)
    return {"raw": raw.decode(), "signature": sig}


def case_for(*messages):
    return {"today": "2026-12-06", "fixture_secret": SECRET.decode(),
            "directory": [{"device_id":"demo-device", "chat_id":CHAT, "from":CHAT, "profile":PROFILE}],
            "sources": json.loads((FIXTURES / "sources.json").read_text()),
            "events": [entry(event(message, f"msg-{i}")) for i, message in enumerate(messages)]}


class ReplayTests(unittest.TestCase):
    def test_replay_commits_each_inbound_turn_once(self):
        db = sqlite3.connect(":memory:")
        c = case_for("kas", "tidak", "1", "rincian", "rincian")
        result = run_case(c, journal=db)
        self.assertIn("PDF", result[0])
        self.assertIn("Rp 5.200.000", result[2])
        self.assertEqual(result[3], result[4])
        self.assertEqual(run_case(c, journal=db), [])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "test.sqlite"
            def run(_):
                conn = sqlite3.connect(path)
                try:
                    return run_case(case_for("kas"), journal=conn)
                finally:
                    conn.close()
            with ThreadPoolExecutor(2) as ex:
                self.assertEqual(sorted(map(len, ex.map(run, range(2)))), [0, 1])

    def test_rollback_and_redaction(self):
        db = sqlite3.connect(":memory:")
        c = case_for("kas", "tidak", "1")
        with patch("wa_preview.backend.respond", side_effect=RuntimeError("fixture interruption")):
            with self.assertRaises(RuntimeError):
                run_case(c, journal=db)
        self.assertEqual(len(run_case(c, journal=db)), 1)
        c["events"] = [entry(event("mohon demo@example.test", "pvt"))]
        self.assertIn("pribadi", run_case(c, journal=db)[0])
        saved = "\n".join(db.iterdump())
        self.assertNotIn("@", saved)
        self.assertNotIn("Rp", saved)

    def test_quotes_and_identity_scope(self):
        c = case_for("kas", "tidak", "1")
        db = sqlite3.connect(":memory:")
        run_case(c, journal=db)
        c["events"] = [entry(event("rincian", "q1", replied_to_id="missing", quoted_body="Rp 999"))]
        self.assertNotIn("Rp", run_case(c, journal=db)[0])
        c["events"] = [entry(event("ganti unit","q2")), entry(event("2","q3")),
                       entry(event("rincian","q4",replied_to_id="msg-2"))]
        self.assertNotIn("Rp", run_case(c, journal=db)[-1])
        c["directory"][0]["profile"] = dict(PROFILE, actor_key="operator-lain")
        c["events"] = [entry(event("rincian","q1",replied_to_id="msg-2"))]
        self.assertNotIn("Rp", run_case(c, journal=db)[0])
        c["events"] = [dict(entry(event("rincian","bad")),signature="invalid")]
        self.assertEqual(run_case(c,journal=db), [])

    def test_relative_date_uses_jakarta_and_access_is_rechecked(self):
        c = case_for("kas", "tidak", "1")
        c.pop("today")
        c["events"] = [entry(event(s,f"night-{i}",timestamp="2026-12-05T17:05:00Z"))
                       for i,s in enumerate(("kas", "tidak", "1"))]
        db = sqlite3.connect(":memory:")
        self.assertIn("2026-12-06", run_case(c,journal=db)[-1])
        c["directory"][0]["profile"] = dict(PROFILE, entities={"beta":"Unit Beta"})
        c["events"] = [entry(event("rincian","new-scope"))]
        self.assertNotIn("Rp", run_case(c,journal=db)[0])

    def test_interactive_and_replay_entrypoints_are_offline(self):
        audit = """import sys, runpy, os
def guard(event, args):
    if event.startswith('socket.') and event != 'socket.gethostname':
        raise AssertionError('Unexpected network I/O: ' + event)
    if event == 'open' and args[0] != os.devnull and args[2] & (os.O_WRONLY | os.O_RDWR | os.O_CREAT):
        raise AssertionError('Unexpected disk write: ' + str(args[0]))
sys.addaudithook(guard)
runpy.run_module('wa_preview.replay', run_name='__main__')
"""
        for args, entries in [(["--demo"], ""), (["--chat"], "kas hari ini\ntidak\n1\nrincian\nkeluar\n")]:
            proc = subprocess.run([sys.executable, "-B", "-c", audit, *args], input=entries, text=True,
                                  capture_output=True, cwd=FIXTURES.parent, timeout=20)
            self.assertEqual(proc.returncode, 0, proc.stderr)
            self.assertIn("Rp 1.367.188.226", proc.stdout)
            self.assertIn("sintetis", proc.stdout.lower())

    def test_replay_exercises_operator_routes(self):
        c = case_for("tagihan", "tidak", "1", "rincian", "ganti periode", "2026-11-29",
                     "ganti periode", "2026-12-06", "petugas", "batal",
                     "bulan lalu", "triwulan lalu", "tahun lalu")
        replies = run_case(c, journal=sqlite3.connect(":memory:"))
        self.assertIn("Rp 750.000", replies[2])
        self.assertIn("Rp 0", replies[3])
        self.assertIn("belum tersedia", replies[5])
        self.assertIn("Rp 750.000", replies[7])
        self.assertIn("dibatalkan", replies[9])
        for r in replies[-3:]:
            self.assertIn("ditahan", r)
        c["board_delivery_enabled"] = True
        for r in run_case(c, journal=sqlite3.connect(":memory:"))[-3:]:
            self.assertIn("Sumber: 05 - Reporting", r)
