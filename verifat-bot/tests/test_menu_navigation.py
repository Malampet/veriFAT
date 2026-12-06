import unittest

from test_business_chat import talk


class MenuNavigationTests(unittest.TestCase):
    def test_menu_shows_unit_status_five_items_and_returns_to_menu_after_unit_selection(self):
        initial, unit_list, after_pick = talk("menu", "4", "2")
        self.assertIn("*Mau cek apa?*", initial)
        self.assertIn("Unit aktif: belum dipilih", initial)
        self.assertIn("4. Ganti unit", initial)
        self.assertIn("5. Bantuan petugas", initial)
        self.assertEqual(len(initial.split("\n\n")[1].splitlines()), 5)

        self.assertIn("Untuk unit mana?", unit_list)
        self.assertIn("Unit 02 Perdagangan Ritel Modern", unit_list)

        self.assertIn("*Mau cek apa?*", after_pick)
        self.assertIn("Unit aktif: Unit 02 Perdagangan Ritel Modern", after_pick)
        self.assertIn("4. Ganti unit", after_pick)
        self.assertIn("5. Bantuan petugas", after_pick)

    def test_ganti_unit_switches_active_unit_and_shows_menu_again(self):
        replies = talk("kas kuliner 6 des", "tdk", "menu", "4", "jasa", "1")
        self.assertIn("Unit aktif: Unit 01 Kuliner dan Restoran", replies[2])
        self.assertIn("Untuk unit mana?", replies[3])
        self.assertIn("*Mau cek apa?*", replies[4])
        self.assertIn("Unit aktif: Unit 03 Jasa Konsultasi Korporasi", replies[4])
        self.assertIn("Kas harian Jasa", replies[5])

    def test_option_five_triggers_bantuan_petugas(self):
        draft_prompt = talk("kas ritel 6 des", "tdk", "5")[-1]
        self.assertIn("Draf untuk tim keuangan", draft_prompt)
        self.assertIn("Unit 02 Perdagangan Ritel Modern", draft_prompt)


if __name__ == "__main__":
    unittest.main()
