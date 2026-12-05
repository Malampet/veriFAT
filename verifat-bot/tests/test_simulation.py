import sqlite3
import unittest
from contextlib import closing
from dataclasses import replace
from datetime import date
from importlib.util import find_spec

from wa_preview.dialogue import Session, advance
from wa_preview.intake import Turn
from wa_preview.replay import run_case
from wa_preview.simulation import alpha_case
from wa_preview.sources import index_sources, respond


def ask(body, session=None, profile=None):
    actor = profile or alpha_case()["directory"][0]["profile"]
    turn = Turn(**actor, event_id="test", body=body, timestamp="2026-12-06T09:00:00+07:00",
                reply_to=None)
    return advance(turn, session or Session(pdf="tidak"), today=date(2026, 12, 6))


def show(query, case=None):
    sources = (case or alpha_case())["sources"]
    return respond(query, catalog=index_sources(sources), board_delivery_enabled=False).text


try:
    from web.backend.finance import simulate
except ImportError:
    simulate = None
with_engine = unittest.skipUnless(simulate, "Memerlukan lingkungan Python veriFAT Web.")


class SimulationTests(unittest.TestCase):
    @with_engine
    def test_price_then_volume_compare_with_one_validated_quarter(self):
        with closing(sqlite3.connect(":memory:")) as db:
            pdf, price, volume = run_case(alpha_case(), journal=db)
        self.assertIn("PDF", pdf)
        for result in (price, volume):
            for text in ("Simulasi", "Alpha", "triwulan I 2026", "20 dari 20",
                         "Harga naik 5%", "Laba bersih dasar Rp 135,00"):
                self.assertIn(text, result)
        self.assertIn("volume tetap", price.lower())
        self.assertIn("Laba bersih simulasi Rp 149,85", price)
        self.assertIn("Selisih dari dasar +Rp 14,85", price)
        self.assertIn("volume turun 5%", volume.lower())
        self.assertIn("Laba bersih simulasi Rp 139,66", volume)
        self.assertIn("Selisih dari dasar +Rp 4,66", volume)

    def test_other_company_or_selected_unit_cannot_run_alpha(self):
        profile = alpha_case()["directory"][0]["profile"]
        for actor, entity in [
            ({**profile, "company_id": "other"}, ""),
            ({**profile, "entities": {"other": "Other"}}, ""),
            ({**profile, "entities": {**profile["entities"], "other": "Other"}}, "other"),
        ]:
            with self.subTest(actor=actor):
                result = ask("Kalau harga naik 5%?", Session(pdf="tidak", entity=entity), actor)
                self.assertIsNone(result.query)
                self.assertIsNone(result.session.scenario)
                self.assertIn("demo alpha", result.text)

    def test_direct_read_must_match_the_authorized_scope(self):
        query = ask("harga +5%").query
        for field in ("company_id", "entity_id", "period", "cadence"):
            with self.subTest(field=field):
                self.assertNotIn("Rp", show(replace(query, **{field: "other"})))

    def test_unverified_or_changed_snapshot_is_refused(self):
        query = ask("harga +5%").query
        for change in (
            lambda r: r.update(status="incomplete"),
            lambda r: r["checks"].pop(),
            lambda r: r["checks"][0].update(passed=False),
            lambda r: r["simulation_inputs"]["monthly"]["2026-01"].update({"GRP-4100": "1"}),
        ):
            case = alpha_case()
            change(case["sources"][0]["report"])
            self.assertIn("belum dapat diverifikasi", show(query, case))
        changed = replace(query, scenario={**query.scenario, "source_sha256": "lama"})
        self.assertIn("belum dapat diverifikasi", show(changed))

    def test_followup_after_cancel_requires_new_first_assumption(self):
        price = ask("harga +5%")
        for command in ("batal", "menu", "kas hari ini", "ganti unit"):
            left = ask(command, price.session)
            self.assertIsNone(ask("Kalau volumenya juga turun 5%?", left.session).query)

    def test_invalid_volume_does_not_replace_previous_assumption(self):
        previous = ask("harga +5%")
        followup = ask("volume turun 101%", previous.session)
        self.assertIsNone(followup.query)
        self.assertEqual(followup.session.scenario, previous.session.scenario)
        self.assertIn("100%", followup.text)

    def test_casual_questions_and_explicit_pair_preserve_both_assumptions(self):
        pair = ask("kalau harga naik 5 persen dan volume turun 5%").query
        self.assertEqual((pair.scenario["harga_pct"], pair.scenario["volume_pct"]), ("5", "-5"))
        for text in ("kalo hrg naek 5 persen", "gimana kalau harga naik 5%?"):
            price = ask(text)
            volume = ask("vol jg trun 5%", price.session)
            self.assertEqual(volume.query.scenario, pair.scenario)

    def test_unrelated_conditional_does_not_switch_topic(self):
        actor = {**alpha_case()["directory"][0]["profile"], "company_id": "other"}
        self.assertNotIn("alpha", ask("kalau kas ritel?", profile=actor).text.lower())
        for word in ("what if", "kalau", "simulasi"):
            self.assertIn("eksperimen", ask(word, profile=actor).text.lower())

    @with_engine
    def test_control_matches_base_and_different_price_runs_engine(self):
        self.assertIn("Selisih dari dasar Rp 0,00", show(ask("harga tetap").query))
        self.assertIn("Laba bersih simulasi Rp 164,70", show(ask("harga naik 10 persen").query))

    @with_engine
    @unittest.skipUnless(all(find_spec(k) for k in ("duckdb", "pytest", "fastapi", "httpx")),
                         "Memerlukan dependensi pengujian veriFAT Web.")
    def test_snapshot_matches_recalculation_from_web_test_books(self):
        from wa_preview.build_alpha_case import build_source

        self.assertEqual(alpha_case()["sources"][0], build_source())
