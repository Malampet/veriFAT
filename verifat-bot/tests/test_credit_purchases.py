import copy
import unittest
from datetime import date
from decimal import Decimal

from wa_preview.business_examples import COMPANY, UNITS, business_rows, load_books
from wa_preview.credit_purchases import (
    payments_in_range,
    summarize_due_week,
    summarize_open_ap,
    summarize_purchases,
    validate_credit_purchases,
)
from wa_preview.sources import index_sources


AS_OF = date(2026, 12, 6)


class CreditPurchasesTests(unittest.TestCase):
    def test_snapshot_contains_valid_credit_purchases_for_all_three_units(self):
        snap, tx = load_books()
        self.assertEqual(snap.get("as_of"), "2026-12-06")
        self.assertIn("october_weekly_cash", snap.get("pilot_extensions", []))
        self.assertIn("credit_purchases", snap.get("pilot_extensions", []))
        rows = business_rows(snap, tx)
        catalog = index_sources(rows)
        for unit in UNITS:
            row = catalog[(COMPANY, unit, "credit_purchases", "active")]
            invoices = row["demo"]["invoices"]
            self.assertGreaterEqual(len(invoices), 10)
            summary = summarize_open_ap(invoices, as_of=AS_OF)
            for bucket in (
                "due_lt_7",
                "due_lt_14",
                "due_lt_21",
                "due_ge_21",
                "overdue_lt_7",
                "overdue_lt_14",
                "overdue_lt_21",
                "stale_ge_21",
            ):
                self.assertGreater(summary[bucket]["count"], 0, msg=f"{unit} missing {bucket}")
            self.assertEqual(
                summary["total_open"]["amount"],
                sum(
                    (
                        summary[b]["amount"]
                        for b in (
                            "due_lt_7",
                            "due_lt_14",
                            "due_lt_21",
                            "due_ge_21",
                            "overdue_lt_7",
                            "overdue_lt_14",
                            "overdue_lt_21",
                            "stale_ge_21",
                        )
                    ),
                    Decimal("0.00"),
                ),
            )
            paid_dec6 = payments_in_range(invoices, start=date(2026, 12, 6), end=date(2026, 12, 6))
            paid_dec3 = payments_in_range(invoices, start=date(2026, 12, 3), end=date(2026, 12, 3))
            self.assertGreater(len(paid_dec6), 0)
            self.assertEqual(len(paid_dec3), 0)

    def test_due_week_and_purchase_summaries_use_current_status(self):
        snap, tx = load_books()
        catalog = index_sources(business_rows(snap, tx))
        invoices = catalog[(COMPANY, "bu_01_fnb", "credit_purchases", "active")]["demo"]["invoices"]
        oct_summary = summarize_purchases(
            invoices, start=date(2026, 10, 1), end=date(2026, 10, 31), as_of=AS_OF
        )
        self.assertGreater(oct_summary["total"]["count"], 0)
        self.assertEqual(
            oct_summary["total"]["amount"],
            oct_summary["paid"]["amount"] + oct_summary["open"]["amount"],
        )
        week_summary = summarize_due_week(
            invoices, start=date(2026, 11, 23), end=date(2026, 11, 29), as_of=AS_OF
        )
        self.assertEqual(
            week_summary["total"]["amount"],
            week_summary["paid"]["amount"] + week_summary["open"]["amount"],
        )

    def test_validation_fails_closed_on_bad_credit_purchase_records(self):
        base = {
            "invoice_id": "PO-TEST-01",
            "company_id": COMPANY,
            "entity_id": "bu_01_fnb",
            "entity_name": UNITS["bu_01_fnb"],
            "purchase_date": "2026-11-20",
            "supplier_name": "CV Sumber Pangan Nusantara",
            "item_category": "bahan_baku",
            "item_name": "Beras premium",
            "amount": "10000000.00",
            "term_days": 14,
            "due_date": "2026-12-04",
            "status": "paid",
            "paid_date": "2026-12-06",
        }
        daily_out = {("bu_01_fnb", "2026-12-06"): Decimal("59000000.00")}
        weekly_out = {("bu_01_fnb", date(2026, 11, 30), date(2026, 12, 6)): Decimal("236000000.00")}
        valid = validate_credit_purchases(
            [base], as_of=AS_OF, daily_cash_out=daily_out, weekly_cash_out=weekly_out
        )
        self.assertEqual(len(valid["bu_01_fnb"]), 1)

        bad_cases = [
            [base, base],  # duplicate invoice_id
            [dict(base, due_date="2026-12-05")],  # due_date != purchase_date + term_days
            [dict(base, amount="0.00")],  # non-positive amount
            [dict(base, status="open", paid_date="2026-12-06")],  # open with paid_date
            [dict(base, status="paid", paid_date="")],  # paid without paid_date
            [dict(base, status="paid", paid_date="2026-11-19")],  # paid before purchase
            [dict(base, supplier_name="CV Pangan admin@example.com")],  # PII violation
            [dict(base, supplier_name=None)],  # JSON null must fail closed
            [dict(base, item_name=None)],  # JSON null item must fail closed
            [dict(base, purchase_date="2026-09-15", due_date="2026-09-29", paid_date="2026-09-25")],  # before Oct 1
            [dict(base, amount="60000000.00")],  # exceeds daily cash_out
        ]
        for records in bad_cases:
            with self.subTest(records=records):
                with self.assertRaises(ValueError):
                    validate_credit_purchases(
                        records, as_of=AS_OF, daily_cash_out=daily_out, weekly_cash_out=weekly_out
                    )

    def test_weekly_cash_out_limit_enforced_for_october_payments(self):
        rec = {
            "invoice_id": "PO-OCT-01",
            "company_id": COMPANY,
            "entity_id": "bu_01_fnb",
            "entity_name": UNITS["bu_01_fnb"],
            "purchase_date": "2026-10-01",
            "supplier_name": "CV Sumber Pangan Nusantara",
            "item_category": "bahan_baku",
            "item_name": "Beras premium",
            "amount": "250000000.00",
            "term_days": 14,
            "due_date": "2026-10-15",
            "status": "paid",
            "paid_date": "2026-10-14",
        }
        weekly_out = {("bu_01_fnb", date(2026, 10, 12), date(2026, 10, 18)): Decimal("200000000.00")}
        with self.assertRaises(ValueError):
            validate_credit_purchases([rec], as_of=AS_OF, daily_cash_out={}, weekly_cash_out=weekly_out)


if __name__ == "__main__":
    unittest.main()
