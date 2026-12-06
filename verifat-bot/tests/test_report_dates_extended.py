import unittest
from datetime import date

from wa_preview.report_dates import report_period


TODAY = date(2026, 12, 6)


class ExtendedReportDatesTests(unittest.TestCase):
    def test_weekly_month_shortcuts_align_to_full_weeks(self):
        self.assertEqual(report_period("mingguan", "oktober", TODAY), "2026-09-28 sampai 2026-11-01")
        self.assertEqual(report_period("mingguan", "okt 2026", TODAY), "2026-09-28 sampai 2026-11-01")
        self.assertEqual(report_period("mingguan", "bulan oktober", TODAY), "2026-09-28 sampai 2026-11-01")
        self.assertEqual(report_period("mingguan", "november", TODAY), "2026-10-26 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "bulan lalu", TODAY), "2026-10-26 sampai 2026-12-06")

    def test_weekly_shortcuts_touching_december_cap_at_today_week_end(self):
        self.assertEqual(report_period("mingguan", "bulan ini", TODAY), "2026-11-30 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "desember", TODAY), "2026-11-30 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "oktober sampai sekarang", TODAY), "2026-09-28 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "oktober sampai hari ini", TODAY), "2026-09-28 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "oktober sampai desember", TODAY), "2026-09-28 sampai 2026-12-06")
        self.assertEqual(report_period("mingguan", "okt sampai des 2026", TODAY), "2026-09-28 sampai 2026-12-06")

    def test_explicit_weekly_ranges_remain_unchanged(self):
        self.assertEqual(report_period("mingguan", "28 des 2026 sampai 3 jan 2027", TODAY), "2026-12-28 sampai 2027-01-03")
        self.assertEqual(report_period("mingguan", "22 nov sampai 6 des 2026", TODAY), "2026-11-22 sampai 2026-12-06")

    def test_pembelian_month_and_range_shortcuts_use_calendar_bounds(self):
        self.assertEqual(report_period("pembelian", "oktober", TODAY), "2026-10-01 sampai 2026-10-31")
        self.assertEqual(report_period("pembelian", "bulan lalu", TODAY), "2026-11-01 sampai 2026-11-30")
        self.assertEqual(report_period("pembelian", "bulan ini", TODAY), "2026-12-01 sampai 2026-12-06")
        self.assertEqual(report_period("pembelian", "oktober sampai sekarang", TODAY), "2026-10-01 sampai 2026-12-06")
        self.assertEqual(report_period("pembelian", "oktober sampai desember", TODAY), "2026-10-01 sampai 2026-12-06")


    def test_future_month_shortcut_never_inverts_bounds(self):
        self.assertEqual(report_period("mingguan", "januari 2027", TODAY), "2026-12-28 sampai 2027-01-31")
        self.assertEqual(report_period("pembelian", "januari 2027", TODAY), "2027-01-01 sampai 2027-01-31")


if __name__ == "__main__":
    unittest.main()
