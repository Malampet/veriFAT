import unittest

from test_business_chat import talk


class WeeklyAdaptiveAndExplanationTests(unittest.TestCase):
    def test_october_weekly_cash_uses_compact_adaptive_layout_and_detail_expands(self):
        compact, expanded = talk("mingguan kuliner oktober", "tdk", "rincian")[-2:]
        self.assertIn("Kas mingguan Kuliner", compact)
        self.assertIn("(5 pekan)", compact)
        self.assertIn("Saldo awal periode Rp 1.276.486.134", compact)
        self.assertIn("*Saldo akhir periode Rp 1.317.256.134*", compact)
        self.assertIn("turun Rp 6.200.000", compact)
        self.assertIn('Ketik "rincian"', compact)
        self.assertEqual(expanded.count("Saldo awal Rp"), 5)
        self.assertIn("Arus kas bersih -Rp 6.200.000", expanded)

    def test_october_to_now_spans_ten_weeks_and_cites_both_sources(self):
        reply = talk("mingguan ritel oktober sampai sekarang", "tdk")[-1]
        self.assertIn("Kas mingguan Ritel", reply)
        self.assertIn("(10 pekan)", reply)
        self.assertIn("*Saldo akhir periode Rp 1.984.573.834*", reply)
        self.assertIn("buku kas mingguan uji", reply)
        self.assertIn("transaksi harian dummy", reply)

    def test_single_flow_on_long_weekly_range(self):
        reply = talk("kas masuk kuliner oktober", "tdk")[-1]
        self.assertIn("(5 pekan)", reply)
        self.assertIn("Total penjualan (kas masuk) Rp", reply)
        self.assertNotIn("Kas keluar", reply)

    def test_october_first_daily_cash_is_available_and_future_day_offers_week(self):
        oct1 = talk("kas kuliner 1 okt", "tdk")[-1]
        self.assertIn("Kas harian Kuliner", oct1)
        self.assertIn("1 Oktober 2026", oct1)
        self.assertIn("Saldo akhir Rp", oct1)

        offer, week = talk("kas ritel 8 des", "tdk", "gas")[-2:]
        self.assertIn("7 sampai 13 Desember", offer)
        self.assertIn("Kas mingguan Ritel", week)
        self.assertIn("Saldo akhir Rp 1.989.700.000"[:18], week)

    def test_october_week_supports_movement_and_purpose(self):
        week, why, purpose = talk(
            "mingguan kuliner 12 okt sampai 18 okt 2026", "tdk", "Kenapa saldo turun?", "Untuk apa pembayarannya?"
        )[-3:]
        self.assertIn("Saldo turun Rp 6.200.000", week)
        self.assertIn("Saldo turun Rp 6.200.000", why)
        self.assertIn("CV Sumber Pangan Nusantara", why)
        self.assertIn("PO-FNB-202610-01", purpose)
        self.assertIn("Rp 24.500.000", purpose)
        self.assertIn("belum dirinci", purpose)

    def test_multi_week_explanation_asks_for_one_week(self):
        reply = talk("mingguan kuliner oktober", "tdk", "Kenapa saldo turun?")[-1]
        self.assertNotIn("Rp", reply)
        self.assertIn("satu pekan", reply.lower())


if __name__ == "__main__":
    unittest.main()
