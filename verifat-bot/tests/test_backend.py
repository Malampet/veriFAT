import json
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from dataclasses import replace
from datetime import date
from pathlib import Path
from unittest.mock import Mock, patch

from test_intake import DIRECTORY, PROFILE
from test_sources import FIXTURES
from wa_preview.backend import (deliver_next, enqueue, event_key, initialize,
                                reconcile_pending, route_key, transact)
from wa_preview.intake import Turn
from wa_preview.sources import index_sources


ROUTE = next(iter(DIRECTORY))
TODAY = date(2026, 12, 6)


def turn(body, event, quoted=None, profile=PROFILE):
    return Turn(**profile, body=body, timestamp="", event_id=f"in-{event}", reply_to=quoted)


class JournalTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "test.sqlite"
        self.open()
        self.catalog = index_sources(json.loads((FIXTURES / "sources.json").read_text()))
        self.sent = []

    def open(self):
        self.db = sqlite3.connect(self.path)
        self.addCleanup(self.db.close)
        initialize(self.db)

    def add(self, body, event, quoted=None, route=ROUTE, profile=PROFILE):
        return enqueue(self.db, turn(body, event, quoted, profile), TODAY, route_key=route_key(route))

    def send(self, route, text, key):
        self.sent.append((route, text, key))
        return f"out-{len(self.sent)}"

    def deliver(self, directory=DIRECTORY, send=None):
        return deliver_next(self.db, directory=directory, catalog=self.catalog, send=send or self.send)

    def test_restart_dedup_queued_quotes_and_parity(self):
        messages = ["kas", "tidak", "1", "rincian"]
        with closing(sqlite3.connect(":memory:")) as local:
            initialize(local)
            expected = [transact(local, turn(m, n), TODAY, self.catalog, False)
                        for n, m in enumerate(messages)]
        for n, m in enumerate(messages):
            self.assertTrue(self.add(m, n, f"out-{n}" if n else None))
        self.db.close()
        self.open()
        self.assertFalse(self.add("tagihan", 0))
        for _ in messages:
            self.assertEqual(self.deliver(), "SENT")
        self.assertEqual([x[1] for x in self.sent], expected)
        self.assertIn("Rp 5.200.000", expected[2])
        self.assertIsNone(self.deliver())
        self.assertEqual(len({x[2] for x in self.sent}), 4)
        self.assertFalse(self.add("kas", 0))
        self.assertNotIn("Rp", "\n".join(self.db.iterdump()))

    def test_inbound_id_and_obsolete_prompt_rejected(self):
        self.add("kas", 1)
        self.deliver()
        self.add("tidak", 2, "in-1")
        self.deliver()
        self.assertIn("Kutipan", self.sent[-1][1])
        self.add("kas", 3)
        self.deliver()
        self.add("tidak", 4, "out-1")
        self.deliver()
        self.assertIn("Kutipan", self.sent[-1][1])

    def test_lost_confirmation_blocks_one_scope_and_recovers_with_receipt(self):
        receipts = {}

        def lost(route, text, key):
            receipts[(route, key)] = self.send(route, text, key)
            raise TimeoutError()

        self.add("kas", 1)
        self.add("tidak", 2, "out-1")
        self.assertEqual(self.deliver(send=lost), "PENDING")
        self.assertEqual(self.db.execute("SELECT count(*) FROM sessions").fetchone()[0], 0)
        self.db.close()
        self.open()
        other = ("other", ROUTE[1], ROUTE[2])
        directory = {**DIRECTORY, other: PROFILE}
        self.add("kas", 1, route=other)
        self.assertEqual(self.deliver(directory), "SENT")
        self.assertEqual(self.sent[-1][0], other)
        self.assertIsNone(self.deliver(directory))
        self.assertFalse(self.add("kas", 1))

        def check(directory, lookup):
            return reconcile_pending(self.db, directory=directory, lookup=lookup)

        lookup = lambda r, k: receipts.get((r, k))
        self.assertEqual(check({}, lookup), 0)
        self.assertEqual(check(directory, lambda *_: " "), 0)
        self.assertEqual(check(directory, lookup), 1)
        self.assertEqual(check(directory, lookup), 0)
        self.assertEqual(self.deliver(directory), "SENT")
        self.assertIn("Unit Alfa", self.sent[-1][1])
        self.assertEqual(len(self.sent), 3)

    def test_crash_during_send_and_concurrent_worker(self):
        self.add("kas", 1)
        self.add("tidak", 2)

        def crash(*_):
            with closing(sqlite3.connect(self.path)) as another:
                self.assertIsNone(deliver_next(another, directory=DIRECTORY, catalog=self.catalog, send=self.send))
            raise SystemExit()

        with self.assertRaises(SystemExit):
            self.deliver(send=crash)
        self.db.close()
        self.open()
        self.assertIsNone(self.deliver())
        self.assertEqual(self.sent, [])

    def test_scope_reassigned_or_access_order_changed(self):
        self.add("kas", 1)
        self.assertEqual(self.deliver({}), "REVOKED")
        self.add("kas", 2)
        altered = dict(PROFILE, actor_key="other")
        self.assertEqual(self.deliver({ROUTE: altered}), "REVOKED")
        self.assertEqual(self.sent, [])
        self.add("kas", 3)
        self.add("tidak", 4)
        self.deliver()
        self.deliver()
        self.add("1", 5)
        reordered = dict(PROFILE, entities=dict(reversed(PROFILE["entities"].items())))
        self.assertEqual(self.deliver({ROUTE: reordered}), "REVOKED")
        self.add("1", 6, profile=reordered)
        self.deliver({ROUTE: reordered})
        self.assertNotIn("Rp", self.sent[-1][1])

    def test_access_reload_after_preparation_stops_send(self):
        self.add("kas", 1)
        snapshots = iter([DIRECTORY, {}])
        self.assertEqual(self.deliver(lambda: next(snapshots)), "REVOKED")
        self.assertEqual(self.sent, [])
        self.assertEqual(self.db.execute("SELECT count(*) FROM sessions").fetchone()[0], 0)

    def test_access_reload_failure_is_safe_to_retry_before_send(self):
        self.add("kas", 1)
        loader = Mock(side_effect=[DIRECTORY, OSError()])
        with self.assertRaises(OSError):
            self.deliver(loader)
        self.assertEqual(self.sent, [])
        self.assertEqual(self.deliver(), "SENT")

    def test_malformed_source_or_unsupported_date_does_not_block_queue(self):
        for i, error in enumerate([KeyError("bank ref"), OverflowError("bank ref")]):
            self.add("kas", f"bad-{i}")
            self.add("kas", f"next-{i}")
            with patch("wa_preview.backend.advance", side_effect=error):
                self.assertEqual(self.deliver(), "SENT")
            self.assertNotIn("bank ref", self.sent[-1][1])
            self.assertIn("menu", self.sent[-1][1])
            self.assertEqual(self.deliver(), "SENT")
            self.assertIn("PDF", self.sent[-1][1])

    def test_worker_scrubs_text_on_reopened_connection(self):
        self.add("private fixture phrase", 1)
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("PRAGMA secure_delete=OFF")
            self.assertEqual(deliver_next(db, directory=DIRECTORY, catalog=self.catalog, send=self.send), "SENT")
            self.assertEqual(db.execute("PRAGMA secure_delete").fetchone()[0], 1)
        self.assertNotIn(b"private fixture phrase", self.path.read_bytes())

    def test_no_raw_identity_or_private_message_persisted(self):
        p = dict(PROFILE, actor_key="raw-actor-code")
        private = "Periksa rekening 1234567890 dan user@example.test"
        self.add(private, "user@example.test", profile=p)
        self.assertEqual(self.deliver({ROUTE: p}), "SENT")
        self.assertIn("pribadi", self.sent[-1][1])
        content = self.path.read_bytes()
        for value in ("raw-actor-code", "user@example.test", "1234567890", ROUTE[1], "out-1"):
            self.assertNotIn(value.encode(), content)

    def test_preparation_failure_rolls_back_claim(self):
        self.add("kas", 1)
        with patch("wa_preview.backend.advance", side_effect=RuntimeError()):
            with self.assertRaises(RuntimeError):
                self.deliver()
        self.assertEqual(self.deliver(), "SENT")

    def test_concurrent_enqueues_commit_once(self):
        def submit(n):
            with closing(sqlite3.connect(self.path)) as db:
                return enqueue(db, turn("kas", 1), TODAY, route_key=route_key(ROUTE))

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(submit, range(2))), 1)
        self.assertEqual(self.deliver(), "SENT")
        self.assertIsNone(self.deliver())

    def test_local_legacy_journal_keeps_ids_and_prompt(self):
        with closing(sqlite3.connect(":memory:")) as db:
            scope = json.dumps([PROFILE[k] for k in ("company_id", "device_key", "chat_key", "actor_key")])
            key = event_key("in-1")
            db.execute("CREATE TABLE sessions(scope TEXT PRIMARY KEY, state TEXT)")
            db.execute("CREATE TABLE turns(scope TEXT, event_key TEXT, entity TEXT, topic TEXT, period TEXT, PRIMARY KEY(scope,event_key))")
            db.execute("INSERT INTO sessions VALUES(?,?)", (scope, json.dumps(dict(waiting="pdf", topic="kas", offer_id=key))))
            db.execute("INSERT INTO turns VALUES(?,?,?,?,?)", (scope, key, "", "kas", ""))
            db.commit()
            initialize(db)
            self.assertIsNone(transact(db, turn("kas", 1), TODAY, self.catalog, False))
            self.assertIn("Unit Alfa", transact(db, turn("tidak", 2, "in-1"), TODAY, self.catalog, False))
