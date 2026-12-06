# Rencana Implementasi Penyesuaian Uji WhatsApp veriFAT

> **Untuk pelaksana:** Jalankan tugas secara berurutan memakai TDD (tulis uji gagal lebih dulu, pastikan gagal, tulis implementasi minimal, pastikan seluruh rangkaian lulus), lalu mulai ulang daemon WhatsApp pada port `18765` dan verifikasi ulang.

**Tujuan:** Menerapkan 5 penyesuaian hasil uji WhatsApp di `verifat-bot`: interval tagihan `7/14/21/21+` pada sisi akan jatuh tempo dan lewat tempo, kas harian lengkap `28 September` sampai `6 Desember 2026` yang cocok `Rp 0` dengan kas mingguan, laporan bulanan uji Oktober dan November 2026 beserta bahasa bulan alami, serta menu `*Mau cek apa?*` dinamis dengan unit aktif, `4. Ganti unit`, `5. Bantuan petugas`, dan kembali ke menu sesudah pilih unit.

**Arsitektur:** Seluruh data tambahan tetap berada di `examples/duckdb_snapshot.json` (faktur tempo + `monthly_reports`) dan `examples/daily_transactions.csv` (70 hari kas harian). Logika interval umur utang ada di `wa_preview/credit_purchases.py`, validasi harian-ke-mingguan dan laporan bulanan di `wa_preview/business_examples.py`, pengenalan bulan alami di `wa_preview/report_dates.py`, menu dinamis di `wa_preview/dialogue.py`, dan format balasan WhatsApp di `wa_preview/business_chat.py`.

**Tech Stack:** Python standar (`Decimal`, `datetime`, `csv`, `json`, `re`, `unittest`), modul `verifat-bot/wa_preview/`, serta gerbang tata letak dan PII `engine/`.

**Spesifikasi:** `verifat-bot/docs/superpowers/specs/2026-12-06-penyesuaian-uji-whatsapp-design.md`

## Batasan Global

- Status seluruh data adalah `pilot` (`prototype` dengan buku uji sintetis).
- Seluruh nominal memakai `Decimal` 2 desimal, dibulatkan ke rupiah dengan satu spasi setelah `Rp`.
- Semua balasan wajib lolos `_assert_clean_wa_layout` (vertikal murni, tanpa `|`, tanpa emoji, tanpa tanda pisah *em/en dash*) dan `find_pii_violations`.
- 42 baris kas harian `30 November` sampai `6 Desember 2026` serta seluruh saldo mingguan existing tidak berubah.
- Teks balasan mematuhi `antislop-copywriting` (mode `DURING`).

## Fokus Tinjauan (Review Focus)

1. Seluruh 8 kelompok umur tagihan (`kurang dari 7`, `14`, `21`, dan `21+` pada sisi akan jatuh tempo dan lewat tempo) berjumlah sama persis dengan `total_open` tanpa tumpang tindih batas hari (`0..6`, `7..13`, `14..20`, `>=21` dan `1..6`, `7..13`, `14..20`, `>=21`).
2. Penjumlahan harian `cash_in` dan `cash_out` pada `daily_transactions.csv` untuk setiap pekan dari `28 September` sampai `6 Desember 2026` cocok tepat `0.00` selisih terhadap `fact_cash_weekly`, dan setiap tanggal `paid_date` memiliki `cash_out >= total pelunasan hari itu`.
3. Kueri `"bulanan oktober"`, `"bulanan kuliner november"`, `"bulanan-2026-11"`, dan `"laporan"` -> `"3"` -> `"oktober"` berjalan mulus tanpa memaksa format `YYYY-MM`, menampilkan MoM aktual untuk November dan `n.a.` untuk Oktober.
4. Menu `*Mau cek apa?*` selalu menyebut `Unit aktif`, opsi `4` membuka `Ganti unit`, opsi `5` membuka `Bantuan petugas`, dan memilih unit dari `4` / `"ganti unit"` langsung menampilkan kembali `*Mau cek apa?*` dengan unit yang baru dipilih.
5. Seluruh pengujian regresi (akses unit, kutipan, PII, fallback tanpa buku tempo, dan penawaran mingguan untuk tanggal tanpa data harian seperti `8 Desember 2026`) tetap lulus 100%.

---

### Task 1: Interval Tagihan `7/14/21/21+` pada Kedua Sisi (`credit_purchases.py`, `duckdb_snapshot.json`, `business_chat.py`)

**Berkas:**
- Modify: `verifat-bot/wa_preview/credit_purchases.py`
- Modify: `verifat-bot/examples/duckdb_snapshot.json`
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify: `verifat-bot/tests/test_credit_purchases.py`
- Modify: `verifat-bot/tests/test_credit_chat.py`

**Antarmuka:**
- Produces (`credit_purchases.py`): `summarize_open_ap(records, *, as_of)` mengembalikan 8 bucket (`due_lt_7`, `due_lt_14`, `due_lt_21`, `due_ge_21`, `overdue_lt_7`, `overdue_lt_14`, `overdue_lt_21`, `stale_ge_21`) ditambah `due_total`, `overdue_total`, `urgent_total`, dan `total_open`.

- [ ] **Langkah 1:** Perbarui uji di `tests/test_credit_purchases.py` dan `tests/test_credit_chat.py` untuk 8 kelompok umur tagihan baru dan redaksi `Jatuh tempo kurang dari 7/14/21 hari`, `Jatuh tempo lebih dari 21 hari`, `Lewat tempo kurang dari 7/14/21 hari`, dan `Nota lama lewat 21 hari`.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal (RED).
- [ ] **Langkah 3:** Implementasikan 8 bucket di `credit_purchases.py`, lengkapi faktur contoh tiap bucket pada `examples/duckdb_snapshot.json`, dan perbarui format ringkasan `tagihan` di `business_chat.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan lulus (GREEN).

---

### Task 2: Kas Harian Lengkap `28 September` sampai `6 Desember 2026` (`daily_transactions.csv`, `business_examples.py`, `business_chat.py`)

**Berkas:**
- Modify: `verifat-bot/examples/daily_transactions.csv`
- Modify: `verifat-bot/wa_preview/business_examples.py`
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify: `verifat-bot/tests/test_business_examples.py`
- Modify: `verifat-bot/tests/test_business_chat.py`
- Modify: `verifat-bot/tests/test_cash_conversation.py`
- Modify: `verifat-bot/tests/test_layouts.py`
- Modify: `verifat-bot/tests/test_weekly_adaptive.py`

**Antarmuka:**
- Produces (`business_examples.py`): `DAYS` mencakup 70 hari (`2026-09-28` sampai `2026-12-06`); `business_rows()` memvalidasi kesesuaian total harian tiap pekan terhadap `fact_cash_weekly` dan batas `paid_date <= daily_cash_out` sepanjang 70 hari.

- [ ] **Langkah 1:** Perbarui uji di `tests/test_business_examples.py` (70 hari kas harian per unit, `1 Oktober 2026` tersedia harian, validasi tie-out harian-ke-mingguan) dan tambahkan uji `"kas kuliner 1 okt"` serta penawaran mingguan untuk tanggal di pekan `7 sampai 13 Desember` (`8 Desember 2026`).
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji baru gagal (RED).
- [ ] **Langkah 3:** Bangun 420 baris `examples/daily_transactions.csv` (`2026-09-28` sampai `2026-12-06`, mempertahankan 42 baris existing `30 Nov` sampai `6 Des` dan cocok `0.00` ke setiap pekan di `duckdb_snapshot.json`), lalu perbarui `business_examples.py`, `business_chat.py`, serta selaraskan uji yang sebelumnya mengasumsikan `29 Nov`/`15 Okt` kosong harian agar memakai tanggal di luar buku harian (`8 Des 2026` atau katalog tanpa baris harian).
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan seluruh uji terkait lulus (GREEN).

---

### Task 3: Laporan Bulanan Uji Oktober & November 2026 dan Bahasa Bulan Alami (`duckdb_snapshot.json`, `business_examples.py`, `report_dates.py`, `dialogue.py`, `business_chat.py`)

**Berkas:**
- Modify: `verifat-bot/examples/duckdb_snapshot.json`
- Modify: `verifat-bot/wa_preview/business_examples.py`
- Modify: `verifat-bot/wa_preview/report_dates.py`
- Modify: `verifat-bot/wa_preview/dialogue.py`
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Create: `verifat-bot/tests/test_monthly_reports.py`

**Antarmuka:**
- Produces (`business_examples.py`): baris katalog `cadence="monthly"`, `period="2026-10"` dan `"2026-11"` dengan `demo={"source": "monthly_reports", ...}` untuk Unit 1, 2, dan 3.
- Produces (`dialogue.py`): `period_for("bulanan", value, today)` menerima `"oktober"`, `"november"`, `"okt 2026"`, `"bulan lalu"`, `"bulan ini"`, `"2026-11"`, dan `"-2026-11"`; saat kosong pada buku bisnis, meminta pilihan bulan yang tersedia (`Oktober 2026`, `November 2026`).

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_monthly_reports.py` untuk `"bulanan kuliner oktober"`, `"bulanan ritel november"`, `"bulanan-2026-11"`, `"laporan"` -> `"3"` -> `"oktober"`, pembanding MoM November vs Oktober (`n.a.` pada Oktober), dan label sumber `buku laporan bulanan uji`.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal (RED).
- [ ] **Langkah 3:** Tambahkan 6 catatan `monthly_reports` pada `examples/duckdb_snapshot.json`, validasi di `business_examples.py`, pengenalan periode bulanan di `report_dates.py` dan `dialogue.py`, serta penyusun balasan di `business_chat.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan lulus (GREEN).

---

### Task 4: Menu Utama Dinamis (`Mau cek apa?` + Unit Aktif + `4. Ganti unit` + `5. Bantuan petugas` + Kembali ke Menu Setelah Pilih Unit)

**Berkas:**
- Modify: `verifat-bot/wa_preview/dialogue.py`
- Modify: `verifat-bot/tests/test_dialogue.py`
- Modify: `verifat-bot/tests/test_layouts.py`
- Create: `verifat-bot/tests/test_menu_navigation.py`

**Antarmuka:**
- Produces (`dialogue.py`): `main_menu(turn, session) -> str` menampilkan `*Mau cek apa?*`, `Unit aktif: ...`, 5 pilihan bernomor (`1. Kas hari ini`, `2. Tagihan`, `3. Laporan`, `4. Ganti unit`, `5. Bantuan petugas`). Memilih `4` -> pilih unit -> kembali menampilkan `main_menu` dengan unit aktif yang baru.

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_menu_navigation.py` (menu menyebut unit aktif, `4` membuka ganti unit, pilih unit langsung menampilkan lagi `*Mau cek apa?*` dengan unit baru, `5` membuka bantuan petugas, dan menu tanpa unit menyebut `Unit aktif: belum dipilih`) dan perbarui `tests/test_layouts.py` (5 baris menu).
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal (RED).
- [ ] **Langkah 3:** Implementasikan `main_menu(turn, session)`, pemetaan angka `4` dan `5`, dan pengembalian menu setelah pilih unit di `wa_preview/dialogue.py`.
- [ ] **Langkah 4:** Jalankan seluruh `unittest discover -s tests` dan pastikan lulus 100% (GREEN).

---

### Task 5: Verifikasi Penuh, Tinjauan Akhir Independen, dan Penyalaan Ulang Daemon WhatsApp

- [ ] **Langkah 1:** Jalankan seluruh uji `unittest discover -s tests` di `verifat-bot` dan `wa_preview.replay --demo`.
- [ ] **Langkah 2:** Kirim tinjauan akhir independen (subagent) untuk memeriksa 5 Fokus Tinjauan dan aturan `antislop-copywriting`; perbaiki jika ada temuan Critical/Important.
- [ ] **Langkah 3:** Mulai ulang daemon WhatsApp pada port `18765` dan verifikasi respons webhook `HTTP 401` agar seluruh perubahan langsung aktif di HP Anda.
