# Rencana Implementasi Kas Rentang Tanggal Acak

**Tujuan:** Memungkinkan laporan kas menerima rentang tanggal acak (`first` sampai `last`) yang dihitung deterministik dari catatan kas harian (`28 September` sampai `6 Desember 2026`), menampilkan satu ringkasan gabungan ber-bullet dengan opsi `rincian` per hari, dan tetap jujur untuk tanggal di luar data harian.

**Spesifikasi:** `verifat-bot/docs/superpowers/specs/2026-12-06-kas-rentang-acak-design.md`

## Fokus Tinjauan (Review Focus)

1. Identitas saldo rentang acak (`opening(first) + sum(in) - sum(out) == closing(last)`) wajib diverifikasi *fail-closed* dengan `Decimal`.
2. Rentang Senin sampai Minggu utuh (1 pekan, 2 pekan, maupun pintasan bulan 5/10 pekan) tetap memakai tampilan mingguan per pekan tanpa regresi.
3. Pertanyaan lanjutan `"rincian"`, `"Kenapa saldo turun?"`, dan `"Untuk apa pembayarannya?"` bekerja pada rentang acak dengan mencocokkan pelunasan faktur tempo pada `[first, last]`.
4. Rentang yang sebagian atau seluruhnya berada di luar `28 September` sampai `6 Desember 2026` tidak mengarang angka harian dan menyebut secara jujur celah tanggal yang kosong.
5. Frasa `"kas kuliner 3 okt sampai 9 okt 2026"` dan `"alur kas ritel 1 okt sampai 15 okt"` diarahkan otomatis ke handler rentang kas.

---

### Task 1: Uji Gagal (RED) untuk Kas Rentang Tanggal Acak

**Berkas:**
- Create: `verifat-bot/tests/test_custom_cash_range.py`

- [ ] **Langkah 1:** Tulis uji untuk:
  - `"mingguan kuliner 3 okt sampai 9 okt 2026"` (7 hari non-Senin-Minggu) -> ringkasan gabungan ber-bullet, `Saldo awal` = `opening_balance` `3 Okt`, `Saldo akhir` = `closing_balance` `9 Okt`, lalu `"rincian"` menampilkan 7 baris harian.
  - `"mingguan ritel 1 okt sampai 15 okt 2026"` (15 hari lintas 3 pekan) -> ringkasan gabungan ber-bullet + `"Untuk apa pembayarannya?"` menampilkan pelunasan `PO-RTL-202610-01` (`15 Okt 2026`).
  - `"kas kuliner 10 nov sampai 14 nov 2026"` (awalan `kas` dengan rentang) -> otomatis menyajikan ringkasan gabungan 5 hari.
  - `"mingguan kuliner 1 des sampai 15 des 2026"` -> menyajikan ringkasan harian `1 sampai 6 Des`, pekan `7 sampai 13 Des`, dan menyebut `14 sampai 15 Des` belum tersedia.
  - `"mingguan kuliner 1 jan sampai 5 jan 2026"` -> menyatakan belum ada data kas untuk rentang tersebut (tanpa `Rp`).
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal (RED).

### Task 2: Implementasi Rentang Acak di `dialogue.py` dan `business_chat.py`

**Berkas:**
- Modify: `verifat-bot/wa_preview/dialogue.py`
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify: `verifat-bot/tests/test_business_chat.py` (selaraskan `test_range_complete_weeks_only` bila rentang `22 Nov sampai 6 Des` kini tercakup penuh oleh buku harian 70 hari, sambil menambah uji celah pada tanggal di luar buku harian!)

- [ ] **Langkah 1:** Pada `dialogue.py`, promosikan `topic == "kas"` ke `"mingguan"` bila `when` cocok dengan pola `INTERVAL` (`report_dates.INTERVAL`).
- [ ] **Langkah 2:** Pada `business_chat.py`, tambahkan helper `_custom_range_summary()` di `weekly()` untuk rentang yang bukan kelipatan pekan Senin sampai Minggu utuh:
  - Kumpulkan segmen harian berurutan pada `[first, last]` dari `catalog`.
  - Jika seluruh `[first, last]` tertutup data harian: tampilkan satu kartu ringkasan gabungan ber-bullet (mendukung `q.flow` tunggal, `q.detail` daftar per hari, serta `CASH_EXPLANATIONS` dengan `payments_in_range(start=first, end=last)`).
  - Jika hanya sebagian tertutup data harian: gabungkan segmen harian yang tersedia + pekan utuh `fact_cash_weekly` di luar segmen harian + catatan celah tanggal yang benar-benar kosong.
- [ ] **Langkah 3:** Jalankan seluruh `pytest tests -q` di `.verifat-web`, pastikan 100% lulus, lalu mulai ulang daemon WhatsApp port `18765`.
