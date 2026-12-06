# Rancangan Penyesuaian Uji WhatsApp veriFAT (Tagihan 7/14/21/21+, Kas Harian Oktober, Laporan Bulanan, dan Menu Unit)

**Status:** `pilot` (`prototype` dengan buku uji sintetis)  
**Tanggal:** 6 Desember 2026  
**Ruang Lingkup Proyek:** `verifat-bot` pada `SOT_veriFAT_2`  
**Unit Bisnis Tercakup:** Unit 01 Kuliner dan Restoran (`bu_01_fnb`), Unit 02 Perdagangan Ritel Modern (`bu_02_retail`), Unit 03 Jasa Konsultasi Korporasi (`bu_03_services`)

---

## 1. Tujuan dan Latar Belakang

Hasil uji langsung di WhatsApp menunjukkan lima kebutuhan perbaikan agar percakapan laporan keuangan terasa alami, konsisten antarperiode, dan mudah dibaca di layar ponsel:

1. **Interval umur tagihan lebih terstruktur:** Mengubah tampilan kelompok tagihan dari rentang kaku menjadi interval `kurang dari 7 hari`, `kurang dari 14 hari`, `kurang dari 21 hari`, dan `lebih dari 21 hari` (`21+`) pada sisi akan jatuh tempo maupun sisi sudah lewat tempo.
2. **Keselarasan kas harian dengan kas mingguan:** Melengkapi catatan kas harian dari `28 September` sampai `6 Desember 2026` sehingga seluruh tanggal Oktober (termasuk `1 Oktober 2026`) sampai sekarang tersedia harian dan jumlah tiap pekannya cocok `Rp 0` dengan kas mingguan.
3. **Akses laporan bulanan yang fleksibel dan terisi:** Menambahkan ringkasan laporan bulanan uji untuk Oktober dan November 2026 pada ketiga unit serta mengenali nama bulan Indonesia tanpa memaksa format `bulanan-2026-11`.
4. **Menu utama yang menyebut unit aktif dan menyediakan tombol ganti unit:** Menampilkan identitas unit bisnis aktif pada menu `*Mau cek apa?*`, menjadikan `4. Ganti unit`, dan menggeser `Bantuan petugas` ke nomor `5`.
5. **Alur mulus sesudah memilih unit:** Setelah pengguna memilih unit dari menu ganti unit, bot langsung menampilkan kembali `*Mau cek apa?*` beserta nama unit yang baru dipilih.

---

## 2. Batasan dan Aturan Inti

- Seluruh nominal tetap dihitung memakai `Decimal` (2 angka di belakang koma), dibulatkan ke rupiah dengan satu spasi setelah `Rp` saat ditampilkan.
- Semua balasan WhatsApp wajib lolos `_assert_clean_wa_layout` (format vertikal murni, tanpa `|`, tanpa emoji, tanpa tanda pisah *em/en dash*, tebal hanya pada angka/judul utama) dan `find_pii_violations`.
- Teks balasan mengikuti kaidah `antislop-copywriting` dan bahasa Indonesia formal sederhana sesuai EYD: langsung pada pokoknya, tanpa kata promosi kosong, tanpa kalimat pasif yang menyembunyikan subjek, dan mencantumkan sumber uji secara jujur.
- Saldo harian `30 November` sampai `6 Desember 2026` serta saldo mingguan `28 September` sampai `3 Januari 2027` tidak berubah nilainya.
- Data laporan bulanan uji berstatus `pilot` dengan label sumber `buku laporan bulanan uji`, terpisah dari izin distribusi laporan resmi produksi `05 - Reporting`.

---

## 3. Rancangan Rinci

### 3.1 Interval Tagihan `7`, `14`, `21`, dan `21+` Hari (`credit_purchases.py`, `business_chat.py`, `duckdb_snapshot.json`)

Semua interval dibuat berjenjang dan tidak saling tumpang tindih agar penjumlahan seluruh baris selalu sama persis dengan `*Total tagihan terbuka*` pada tanggal potong `as_of = 2026-12-06`:

- **Akan jatuh tempo** (`status == "open"`, `days_until = (due_date - as_of).days >= 0`):
  - `Jatuh tempo kurang dari 7 hari`: `0 <= days_until < 7` (0 sampai 6 hari)
  - `Jatuh tempo kurang dari 14 hari`: `7 <= days_until < 14` (7 sampai 13 hari)
  - `Jatuh tempo kurang dari 21 hari`: `14 <= days_until < 21` (14 sampai 20 hari)
  - `Jatuh tempo lebih dari 21 hari`: `days_until >= 21` (21 hari atau lebih)
- **Sudah lewat tempo** (`status == "open"`, `days_past = (as_of - due_date).days >= 1`):
  - `Lewat tempo kurang dari 7 hari`: `1 <= days_past < 7` (1 sampai 6 hari)
  - `Lewat tempo kurang dari 14 hari`: `7 <= days_past < 14` (7 sampai 13 hari)
  - `Lewat tempo kurang dari 21 hari`: `14 <= days_past < 21` (14 sampai 20 hari)
  - `Nota lama lewat 21 hari`: `days_past >= 21` (21 hari atau lebih)

**Tampilan ringkas `tagihan` di WhatsApp:**

```text
Tagihan tempo Kuliner
Per 6 Desember 2026

*Total tagihan terbuka Rp ... (N faktur)*

Akan jatuh tempo
Jatuh tempo kurang dari 7 hari Rp ... (N faktur)
Jatuh tempo kurang dari 14 hari Rp ... (N faktur)
Jatuh tempo kurang dari 21 hari Rp ... (N faktur)
Jatuh tempo lebih dari 21 hari Rp ... (N faktur)

Sudah lewat tempo
Lewat tempo kurang dari 7 hari Rp ... (N faktur)
Lewat tempo kurang dari 14 hari Rp ... (N faktur)
Lewat tempo kurang dari 21 hari Rp ... (N faktur)
Nota lama lewat 21 hari Rp ... (N faktur)

Sumber: buku pembelian bahan baku tempo uji

Mau lihat rincian daftar faktur dan pemasoknya?
```

- Pada mode saringan `tagihan lewat tempo <unit>`, bot menampilkan `*Total lewat tempo*` dan keempat baris kelompok `Sudah lewat tempo` (`kurang dari 7`, `kurang dari 14`, `kurang dari 21`, dan `Nota lama lewat 21 hari`).
- Pada mode saringan `tagihan jatuh tempo <unit>`, bot menampilkan `*Total tagihan mendesak*` berupa kelompok `Jatuh tempo kurang dari 7 hari` ditambah seluruh kelompok `Sudah lewat tempo`.
- Pada `examples/duckdb_snapshot.json`, setiap unit dilengkapi faktur terbuka sehingga seluruh 8 sub-kelompok (4 akan jatuh tempo dan 4 lewat tempo) memiliki minimal 1 faktur contoh untuk diuji.

### 3.2 Kas Harian `28 September` sampai `6 Desember 2026` (`daily_transactions.csv`, `business_examples.py`)

- Perluas `examples/daily_transactions.csv` agar memuat transaksi harian (`in` dan `out`) untuk ketiga unit sepanjang **70 hari** (`2026-09-28` sampai `2026-12-06`, tepat 10 pekan penuh).
- Pertahankan 42 baris existing (`2026-11-30` sampai `2026-12-06`, `demo-1` sampai `demo-42`) tanpa perubahan angka sedikit pun.
- Untuk 9 pekan awal (`2026-09-28` sampai `2026-11-29`), rincian harian disusun bervariasi wajar antarhari dengan ketentuan wajib:
  - Jumlah `cash_in` harian pada tiap pekan sama persis (`0.00` selisih) dengan `cash_in` pekan tersebut pada `duckdb_snapshot.json`.
  - Jumlah `cash_out` harian pada tiap pekan sama persis (`0.00` selisih) dengan `cash_out` pekan tersebut pada `duckdb_snapshot.json`.
  - Saldo harian berjalan dari `opening_balance` pekan `2026-09-28` secara berkesinambungan dan menutup setiap hari Minggu tepat sama dengan `closing_balance` pekan di `duckdb_snapshot.json`.
  - Untuk setiap tanggal `2026-09-28` sampai `2026-12-06` yang memiliki pelunasan faktur tempo (`paid_date`), `cash_out` harian pada tanggal tersebut wajib `>= total pelunasan faktur tempo` pada tanggal tersebut.
- Pada `business_examples.py`, rentang `DAYS` diperluas menjadi 70 hari (`2026-09-28` sampai `2026-12-06`), dan validasi harian-ke-mingguan memastikan setiap pekan di rentang tersebut cocok persis terhadap `fact_cash_weekly`.
- Pertanyaan `"kas kuliner 1 okt"` atau `"kas ritel 29 nov"` kini langsung menampilkan ringkasan kas harian tanggal tersebut. Untuk tanggal pada 4 pekan masa depan (`7 Desember 2026` sampai `3 Januari 2027`) yang belum memiliki catatan harian, alur penawaran rekap mingguan tetap berfungsi seperti semula.

### 3.3 Laporan Bulanan Uji Oktober dan November 2026 (`duckdb_snapshot.json`, `report_dates.py`, `dialogue.py`, `business_chat.py`)

**Data Laporan Bulanan Uji (`monthly_reports` di `examples/duckdb_snapshot.json`):**
Tambahkan larik `"monthly_reports"` berisi 6 catatan (Oktober `2026-10` dan November `2026-11` untuk Unit 1, 2, dan 3), masing-masing memuat:
- `company_id`, `entity_id`, `entity_name`, `period_id` (`"2026-10"` atau `"2026-11"`)
- `revenue` (Pendapatan bulan berjalan, `Decimal > 0`)
- `net_income` (Laba bersih bulan berjalan, `Decimal`)
- `total_assets` (Total aset saat penutupan bulan, `Decimal > 0`)
- `operating_cashflow` (Kas bersih dari operasi bulan berjalan, `Decimal`)
- `estimated_cit` (Estimasi PPh badan bulan berjalan, `Decimal >= 0`)

**Validasi dan Pembanding MoM:**
- Semua angka divalidasi `Decimal` di `business_examples.py`.
- Untuk `2026-11`, perubahan pendapatan MoM dihitung langsung dari `revenue(2026-11) - revenue(2026-10)` dengan tanda `+`/`-`. Untuk `2026-10` (belum ada September), MoM tampil sebagai `n.a.`.
- Tampilan laporan bulanan uji mengikuti 4 bagian ringkas `veriFAT` (Laba rugi, Neraca, Arus kas, Pajak) dengan sumber tegas `Sumber: buku laporan bulanan uji (pilot)`, plus tawaran `rincian` atau rujukan ke belanja bulanan bila diinginkan.

**Pengenalan Periode Alami pada `bulanan` (`report_dates.py` dan `dialogue.py`):**
- Dukung frasa: `"bulanan oktober"`, `"bulanan kuliner oktober"`, `"bulanan november 2026"`, `"bulanan okt 26"`, `"bulanan bulan lalu"`, `"bulanan bulan ini"`, `"bulanan-2026-11"`, `"bulanan 2026-11"`, dan `"laporan bulanan ritel oktober"`.
- Jika pengguna mengetik `"bulanan"` saja (atau memilih `3. Bulanan` dari menu `Laporan`), bot menanyakan bulan yang ingin dilihat beserta daftar bulan yang tersedia (`Oktober 2026`, `November 2026`), lalu balasan seperti `"oktober"`, `"november"`, `"okt"`, atau `"2026-11"` langsung membuka laporan bulan tersebut.

### 3.4 Menu `"Mau cek apa?"`, Identitas Unit Aktif, `4. Ganti unit`, `5. Bantuan petugas`, dan Alur Pilih Unit (`dialogue.py`)

- Ganti konstanta `MENU` dengan fungsi `main_menu(turn, session)`:

```text
*Mau cek apa?*
Unit aktif: Unit 01 Kuliner dan Restoran

1. Kas hari ini
2. Tagihan
3. Laporan
4. Ganti unit
5. Bantuan petugas

Balas angka atau langsung ketik pertanyaan.
```

- Jika `session.entity` kosong atau belum dipilih, baris kedua berbunyi `Unit aktif: belum dipilih`.
- Pemetaan angka pada menu utama (saat `not session.waiting`):
  - `1` -> `kas hari ini`
  - `2` -> `tagihan`
  - `3` -> `laporan`
  - `4` -> `ganti unit`
  - `5` -> `bantuan petugas` (perintah teks `"petugas"` dan `"bantuan petugas"` tetap berfungsi).
- Saat pengguna memilih `4` atau mengetik `"ganti unit"`, bot langsung menampilkan daftar pilihan unit (`unit_menu(turn)`). Setelah pengguna membalas nomor atau nama unit, `session.entity` diperbarui dan bot langsung menampilkan kembali `main_menu(turn, session)` dengan baris `Unit aktif` yang baru.
- Jika pengguna sebelumnya sedang menanyakan topik spesifik (misalnya `"kas hari ini"`) lalu diminta memilih unit, setelah memilih unit bot tetap langsung menjalankan pertanyaan topik tersebut tanpa menunda ke menu.

---

## 4. Pendekatan Teknis

Pendekatan yang dipilih adalah memperluas langsung struktur `verifat-bot` yang sudah berjalan (`duckdb_snapshot.json`, `daily_transactions.csv`, `credit_purchases.py`, `business_examples.py`, `report_dates.py`, `dialogue.py`, dan `business_chat.py`) tanpa menambah dependensi baru, sehingga seluruh perbaikan langsung aktif pada terminal maupun daemon WhatsApp port `18765` setelah penyalaan ulang.
