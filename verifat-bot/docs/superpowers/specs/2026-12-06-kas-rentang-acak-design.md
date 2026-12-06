# Rancangan Laporan Kas Rentang Tanggal Acak (`verifat-bot`)

**Status:** `pilot` (`prototype` dengan buku uji sintetis)  
**Tanggal:** 6 Desember 2026  
**Ruang Lingkup:** `verifat-bot/wa_preview/business_chat.py`, `report_dates.py`, `dialogue.py`

---

## 1. Tujuan

Memungkinkan operator meminta laporan kas untuk **rentang tanggal acak** (tidak harus Senin sampai Minggu), misalnya `"mingguan kuliner 3 okt sampai 9 okt 2026"`, `"mingguan ritel 1 okt sampai 15 okt 2026"`, atau `"kas kuliner 10 nov sampai 14 nov 2026"`, dengan menghitung saldo secara deterministik dari 70 hari catatan kas harian (`28 September` sampai `6 Desember 2026`) yang sudah tersedia di `examples/daily_transactions.csv`.

---

## 2. Aturan Perilaku

1. **Pembedaan rentang pekan standar vs rentang tanggal acak:**
   - Jika rentang yang diminta berawal hari Senin, berakhir hari Minggu, dan panjangnya kelipatan 7 hari (termasuk pintasan bulan seperti `"mingguan kuliner oktober"` dan `"mingguan ritel oktober sampai sekarang"`), bot tetap menampilkan format kas mingguan per pekan Senin sampai Minggu seperti sekarang (blok penuh untuk 1 sampai 3 pekan, daftar ringkas adaptif untuk 4 pekan atau lebih).
   - Jika rentang yang diminta **bukan** pekan Senin sampai Minggu utuh (rentang acak, misalnya `3 okt sampai 9 okt`, `1 okt sampai 15 okt`, `22 nov sampai 6 des`), bot membaca seluruh catatan kas harian (`cadence == "daily"`) pada rentang `[first, last]`.
2. **Perhitungan ringkasan gabungan rentang acak (saat seluruh hari pada `[first, last]` tersedia di buku harian):**
   - `opening_balance` = `opening_balance` pada tanggal `first`.
   - `cash_in` = jumlah `cash_in` harian dari `first` sampai `last` (`Decimal`).
   - `cash_out` = jumlah `cash_out` harian dari `first` sampai `last` (`Decimal`).
   - `net_cash` = `cash_in - cash_out`.
   - `closing_balance` = `closing_balance` pada tanggal `last` (wajib sama dengan `opening_balance + net_cash`, gagal tertutup jika berbeda).
   - Mendukung aliran tunggal (`q.flow` = `masuk`, `keluar`, `saldo awal`, `masuk dan kas keluar`) serta penjelasan `"Kenapa saldo turun?"` dan `"Untuk apa pembayarannya?"` menggunakan `payments_in_range(start=first, end=last)`.
3. **Tampilan WhatsApp (bullet point `- `, vertikal murni):**
   - **Ringkasan (`detail=False`):**
     ```text
     Kas periode Kuliner
     3 sampai 9 Oktober 2026 (7 hari)

     - Saldo awal Rp ...
     - Kas masuk Rp ...
     - Kas keluar Rp ...
     - Saldo naik/turun Rp ...
     - *Saldo akhir Rp ...*

     Sumber: transaksi harian dummy

     Ketik "rincian" untuk melihat per hari.
     ```
   - **Rincian (`detail=True`, setelah mengetik `"rincian"`):**
     Menampilkan ringkasan satu baris ber-bullet per hari (`- 3 Okt: masuk Rp ..., keluar Rp ..., akhir Rp ...`) ditambah blok total periode di bagian bawah.
4. **Cakupan di luar rentang harian (`< 28 September 2026` atau `> 6 Desember 2026`):**
   - Bot tidak pernah mengarang angka harian untuk tanggal tanpa catatan harian.
   - Jika rentang sebagian tercakup harian dan sebagian tidak (misalnya `1 sampai 15 Desember 2026`), bot menampilkan ringkasan bagian harian yang tersedia (`1 sampai 6 Desember 2026`), menampilkan pekan utuh `fact_cash_weekly` bila ada (`7 sampai 13 Desember 2026`), dan menyebut secara jujur tanggal yang belum memiliki data (`14 sampai 15 Desember 2026`).
   - Jika seluruh rentang acak berada di luar data harian maupun pekan utuh (misalnya `1 sampai 5 Januari 2026`), bot menyatakan belum ada data kas untuk rentang tersebut.
5. **Penerimaan rentang pada topik `kas`:**
   - Saat pengguna mengetik rentang tanggal langsung dengan awalan `kas` atau `alur kas` (misalnya `"kas kuliner 3 okt sampai 9 okt 2026"` atau `"alur kas ritel 1 okt sampai 15 okt"`), `dialogue.py` mengarahkannya ke topik `mingguan` agar langsung dilayani oleh mesin rentang kas tanpa ditolak oleh batas satu tanggal pada `harian`.

---

## 3. Pendekatan Teknis

Semua perhitungan berada di `wa_preview/business_chat.py` (membaca langsung baris `daily` yang sudah divalidasi oleh `business_examples.py` di `catalog`) serta promosi rentang `kas` ke `mingguan` pada `wa_preview/dialogue.py`. Tidak ada berkas data baru atau dependensi baru yang perlu ditambahkan.
