import unittest

from test_business_chat import talk


class CustomCashRangeTests(unittest.TestCase):
    def test_seven_day_non_monday_range_shows_combined_summary_and_daily_detail(self):
        summary, detail = talk("mingguan kuliner 3 okt sampai 9 okt 2026", "tdk", "rincian")[-2:]
        self.assertIn("Kas periode Kuliner", summary)
        self.assertIn("3 sampai 9 Oktober 2026 (7 hari)", summary)
        self.assertIn("- Saldo awal Rp", summary)
        self.assertIn("- Penjualan (kas masuk) Rp", summary)
        self.assertIn("- Kas keluar Rp", summary)
        self.assertIn("- *Saldo akhir Rp", summary)
        self.assertIn('Ketik "rincian"', summary)

        self.assertIn("Kas periode Kuliner (Rincian)", detail)
        self.assertIn("- 3 Okt:", detail)
        self.assertIn("- 9 Okt:", detail)
        self.assertIn("- *Saldo akhir periode Rp", detail)

    def test_fifteen_day_custom_range_supports_purpose_and_kas_prefix(self):
        summary, purpose = talk(
            "mingguan ritel 1 okt sampai 15 okt 2026", "tdk", "Untuk apa pembayarannya?"
        )[-2:]
        self.assertIn("1 sampai 15 Oktober 2026 (15 hari)", summary)
        self.assertIn("- *Saldo akhir Rp", summary)
        self.assertIn("PO-RTL-202610-01", purpose)
        self.assertIn("PT Distribusi Sembako Prima", purpose)
        self.assertIn("Rp 38.500.000", purpose)

        via_kas = talk("kas kuliner 10 nov sampai 14 nov 2026", "tdk")[-1]
        self.assertIn("Kas periode Kuliner", via_kas)
        self.assertIn("10 sampai 14 November 2026 (5 hari)", via_kas)

    def test_partial_range_extending_beyond_daily_book_stays_honest(self):
        partial = talk("mingguan kuliner 1 des sampai 15 des 2026", "tdk")[-1]
        self.assertIn("1 sampai 6 Desember 2026 (6 hari)", partial)
        self.assertIn("7 sampai 13 Desember 2026", partial)
        self.assertIn("14 Desember 2026 sampai 15 Desember 2026", partial)
        self.assertIn("Belum ada data kas untuk", partial)

        empty = talk("mingguan kuliner 1 jan sampai 5 jan 2026", "tdk")[-1]
        self.assertNotIn("Rp", empty)
        self.assertIn("Belum ada data kas untuk", empty)


if __name__ == "__main__":
    unittest.main()
