import copy
import unittest
from decimal import Decimal
from wa_preview.business_examples import COMPANY, UNITS, business_rows, load_books
from wa_preview.sources import index_sources


class BooksTests(unittest.TestCase):
    def test_book_totals_and_provenance(self):
        rows = business_rows(*load_books())
        catalog = index_sources(rows)
        for unit, amount in zip(UNITS, ("1367188225.82","1984573833.90","1281452798.08")):
            data = [r for r in rows if r["entity_id"] == unit]
            self.assertEqual(sum(r["cadence"] == "daily" for r in data), 70)
            self.assertEqual(sum(r["demo"]["source"] == "fact_cash_weekly" for r in data), 13)
            self.assertEqual(sum(r["demo"]["source"] == "fact_spend_monthly" for r in data), 1)
            self.assertEqual(sum(r["demo"]["source"] == "credit_purchases" for r in data), 1)
            self.assertIn((COMPANY, unit, "daily", "2026-10-01"), catalog)
            self.assertEqual(
                catalog[COMPANY, unit, "daily", "2026-10-04"]["demo"]["closing_balance"],
                catalog[COMPANY, unit, "weekly", "2026-10-04"]["demo"]["closing_balance"],
            )
            self.assertEqual(
                catalog[COMPANY, unit, "weekly", "2026-11-01"]["demo"]["closing_balance"],
                catalog[COMPANY, unit, "weekly", "2026-11-08"]["demo"]["opening_balance"],
            )
            oct_weeks = [
                catalog[COMPANY, unit, "weekly", closing]["demo"]
                for closing in ("2026-10-04", "2026-10-11", "2026-10-18", "2026-10-25", "2026-11-01")
            ]
            self.assertTrue(any(week["net_cash"] < 0 for week in oct_weeks))
            for cadence, closing in (("weekly","2026-11-29"),("daily","2026-12-06")):
                self.assertEqual(catalog[COMPANY,unit,cadence,closing]["demo"]["closing_balance"],Decimal(amount))
            first = catalog[COMPANY,unit,"daily","2026-11-30"]["demo"]
            self.assertEqual(first["opening_balance"],Decimal(amount))
            self.assertNotEqual(first["net_cash"],0)
            self.assertEqual(first["source"],"daily_transactions")
            self.assertEqual(first["closing_balance"],Decimal(amount)+first["cash_in"]-first["cash_out"])
            self.assertNotIn((COMPANY,unit,"daily","2026-12-08"),catalog)

    def test_invalid_transactions_fail_closed(self):
        snap, tx = load_books()
        for bad in [tx+[tx[0]],tx[2:], [dict(tx[0], amount="NaN"), *tx[1:]],
                    [dict(tx[0], amount="0.01"), *tx[1:]], [dict(tx[0],entity_id="other"),*tx[1:]]]:
            with self.assertRaises(ValueError):
                business_rows(snap,bad)
        for field, value in [("closing_balance","0"), ("company_id","other"),("entity_id","unknown")]:
            bad = copy.deepcopy(snap)
            bad["weeks"][0][field] = value
            with self.assertRaises(ValueError):
                business_rows(bad,tx)
        broken = copy.deepcopy(snap)
        broken["weeks"][0]["opening_balance"] = str(Decimal(broken["weeks"][0]["opening_balance"]) + Decimal("1.00"))
        broken["weeks"][0]["closing_balance"] = str(Decimal(broken["weeks"][0]["closing_balance"]) + Decimal("1.00"))
        with self.assertRaises(ValueError):
            business_rows(broken, tx)
