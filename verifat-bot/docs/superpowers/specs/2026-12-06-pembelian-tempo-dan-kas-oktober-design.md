# Rancangan Transaksi Pembelian Bahan Baku Tempo, Kas Mingguan Oktober sampai Desember, dan Peta Jalan Bot WhatsApp veriFAT

**Status:** `pilot` (`prototype` dengan buku uji sintetis)  
**Tanggal:** 6 Desember 2026  
**Ruang Lingkup Proyek:** `verifat-bot` pada `SOT_veriFAT_2`  
**Unit Bisnis Tercakup:** Unit 01 Kuliner dan Restoran (`bu_01_fnb`), Unit 02 Perdagangan Ritel Modern (`bu_02_retail`), Unit 03 Jasa Konsultasi Korporasi (`bu_03_services`)

---

## 1. Tujuan dan Latar Belakang

Pengembangan `verifat-bot` bertujuan menyediakan tanya jawab laporan keuangan dan analisis operasional melalui WhatsApp (serta terminal lokal dengan inti percakapan yang sama) berdasarkan data keuangan yang dimiliki perusahaan, tanpa perlu meniru chatbot umum serbabisa.

Saat ini buku uji `verifat-bot` memiliki dua celah utama yang perlu dilengkapi untuk uji percakapan yang realistis:

1. **Kas mingguan bulan Oktober 2026 masih kosong.** Cuplikan kas mingguan pada `examples/duckdb_snapshot.json` baru dimulai pada Senin, 2 November 2026, sehingga pertanyaan kas mingguan atau kas harian bulan Oktober belum dapat dijawab.
2. **Transaksi pembelian bahan baku secara tempo belum tercatat.** Catatan harian pada `examples/daily_transactions.csv` hanya memuat arus kas masuk dan keluar tanpa rincian pemasok atau tujuan pembayaran, sedangkan data belanja bulanan hanya memuat tiga baris agregat November 2026. Akibatnya, pertanyaan tentang tagihan jatuh tempo pekan ini atau tujuan pembayaran harian belum memiliki data faktur untuk dijawab.

Selain melengkapi kedua data tersebut beserta alur tanya jawabnya pada inti bot deterministik lokal, rancangan ini juga menetapkan peta jalan arsitektur yang jelas agar pengembangan tahap berikutnya menuju pendekatan hibrida LLM tetap terkendali dan bebas angka karangan.

---

## 2. Tujuan, Bukan Tujuan, dan Anti-Tujuan

### Tujuan
- Melengkapi kas mingguan Unit 1, 2, dan 3 secara utuh dari Oktober 2026 sampai tanggal acuan simulasi **6 Desember 2026** (termasuk pekan perbatasan 28 September sampai 4 Oktober 2026 agar tanggal 1 sampai 4 Oktober tidak kosong), dengan kontinuitas saldo `Rp 0` selisih terhadap buku November yang sudah ada.
- Menyajikan kas mingguan secara adaptif di WhatsApp: blok penuh untuk 1 sampai 3 pekan, dan daftar ringkas per pekan plus total periode untuk 4 pekan atau lebih, lengkap dengan pintasan nama bulan (seperti `"mingguan kuliner oktober"` dan `"mingguan ritel oktober sampai sekarang"`).
- Menambahkan buku transaksi pembelian bahan baku/persediaan/perlengkapan secara tempo untuk ketiga unit sepanjang Oktober sampai 6 Desember 2026.
- Memungkinkan bot menjawab pertanyaan tagihan tempo (jatuh tempo 0 sampai 7 hari, lewat tempo aktif 1 sampai 21 hari, nota lama lebih dari 21 hari, belum jatuh tempo lebih dari 7 hari), rekap pembelian bahan baku tempo, dan penjelasan pelunasan bahan baku tempo saat pengguna menanyakan tujuan kas keluar harian maupun kas mingguan satu pekan.
- Menyediakan peta jalan tertulis menuju pendekatan bot hibrida LLM di atas mesin deterministik `veriFAT`.

### Bukan Tujuan
- Mengintegrasikan API LLM (Gemini, OpenAI, atau model lokal) pada tahap implementasi ini.
- Mengubah buku uji simulasi *what-if* `alpha_simulation.json` maupun buku laporan resmi `sources.json` (Unit Alfa).
- Mengubah angka saldo akhir kas harian (`30 November` sampai `6 Desember 2026`) atau angka rekap belanja bulanan DuckDB November (`fact_spend_monthly`) yang sudah teruji.
- Mengirim laporan resmi produksi (`05 - Reporting`) ke direksi melalui WhatsApp.

### Anti-Tujuan (Hal yang Dianggap Gagal Meski Kode Berjalan)
- Bot mengarang angka, menaksir saldo harian dari saldo mingguan, atau mencampur angka rekap DuckDB November dengan buku faktur tempo tanpa keterangan sumber yang jelas.
- Jumlah pelunasan faktur bahan baku tempo pada suatu tanggal harian (`30 November` sampai `6 Desember 2026`) atau pekan (`28 September` sampai `6 Desember 2026`) melebihi `cash_out` harian maupun mingguan unit tersebut.
- Pesan WhatsApp melanggar aturan tata letak `veriFAT` (mengandung karakter pipa `|`, emoji, tanda pisah *em/en dash*, atau data pribadi/PII mentah).
- Pembukaan rentang panjang 5 sampai 10 pekan mengirim puluhan baris tak terbaca secara otomatis tanpa peringkasan di layar HP.

---

## 3. Batasan dan Aturan Inti

Seluruh implementasi wajib mematuhi aturan `SOT_veriFAT_2` dan `verifat-bot`:

1. **Deterministik dan presisi `Decimal`:** Seluruh nominal uang disimpan dan divalidasi menggunakan `Decimal` dengan 2 angka di belakang koma, lalu dibulatkan ke rupiah dengan satu spasi setelah `Rp` saat ditampilkan (`Rp 1.984.573.834`).
2. **Satu inti untuk terminal dan WhatsApp:** Seluruh logika dialog dan pembaca data berada di `verifat-bot/wa_preview/` agar perilaku terminal (`replay.py`) dan webhook GoWA (`gateway.py`) selalu identik.
3. **Gagal tertutup (*fail-closed*):** Kesalahan saldo, duplikasi nomor faktur, tanggal jatuh tempo tidak sesuai termin, pelunasan melebihi kas keluar harian maupun mingguan, atau kebocoran hak akses unit harus memicu galat validasi dan tidak pernah menampilkan angka mentah yang meragukan.
4. **Kepatuhan tata letak WhatsApp dan PII Guard:** Setiap balasan wajib lolos `_assert_clean_wa_layout` (format vertikal murni, satu poin per baris, tanpa `|`, tanpa emoji, tanpa tanda pisah *em/en dash*, tebal hanya pada angka utama dengan `*teks*`) dan lolos `find_pii_violations` (nama pemasok sintetis tidak boleh memuat nomor telepon, rekening, NPWP, NIK, atau email).
5. **Tanpa ketergantungan DuckDB saat runtime:** Bot harus tetap dapat berjalan dan diuji dengan Python standar (beserta paket uji yang sudah ada) tanpa mengharuskan paket `duckdb` terpasang untuk menjalankan sesi chat.
6. **Batas status `pilot`:** Semua keluaran dari data baru mencantumkan keterangan sumber yang menandakan buku uji sintetis.

---

## 4. Pendekatan Teknis yang Dipertimbangkan

Tiga pendekatan dipertimbangkan untuk menampung data baru dan menghubungkannya ke `verifat-bot`:

1. **Pendekatan A: Berkas CSV Lokal Modular + Modul Pembaca Terpisah**
   Menambah `october_cash_weekly.csv` dan `credit_purchases.csv` di `examples/`, mempertahankan `duckdb_snapshot.json` utuh tanpa modifikasi. Tukarannya adalah menambah dua berkas sumber lokal yang harus dimuat bersama oleh `load_books()`.
2. **Pendekatan B: Penggabungan Data Tambahan ke Dalam `examples/duckdb_snapshot.json` (Dipilih Pengguna)**
   Memasukkan 15 baris kas mingguan Oktober langsung ke larik `weeks` dan menambahkan larik `credit_purchases` di dalam `examples/duckdb_snapshot.json`, sehingga seluruh buku uji non-harian terpusat dalam satu berkas JSON. Tukarannya adalah `duckdb_snapshot.json` tidak lagi identik mentah dengan hasil ekspor `extract_snapshot` tunggal, sehingga berkas harus menandai secara eksplisit metadata perpanjangan data uji dan `extract_snapshot` tidak boleh menimpa data tambahan secara tidak sengaja tanpa disadari.
3. **Pendekatan C: Basis Data DuckDB Uji Lokal Khusus Bot (`pilot_books.duckdb`)**
   Menyimpan seluruh data uji dalam berkas biner `.duckdb` dan menjalankan kueri SQL saat chat berjalan. Tukarannya adalah menambah ketergantungan paket `duckdb` saat runtime dan mengurangi kemudahan inspeksi manual berkas uji.

**Keputusan Terpilih:** Pengguna memilih **Pendekatan B** agar seluruh data uji kas mingguan, rekap belanja, dan faktur pembelian tempo tersimpan terpusat di `verifat-bot/examples/duckdb_snapshot.json` (sementara transaksi harian tetap di `verifat-bot/examples/daily_transactions.csv`). Pada lapisan kode Python, logika validasi dan agregasi faktur pembelian tempo tetap diorganisasi secara modular pada modul khusus `wa_preview/credit_purchases.py` agar `business_chat.py` tetap bersih dan fungsi kueri siap dipakai ulang sebagai *tool* pada tahap hibrida LLM.

---

## 5. Rancangan Data pada `examples/duckdb_snapshot.json`

### 5.1 Metadata Berkas
Pertahankan kunci `"database"` dan `"sha256"` sebagai catatan rujukan basis cuplikan DuckDB awal, lalu tambahkan dua kunci metadata eksplisit:
- `"pilot_extensions"`: `["october_weekly_cash", "credit_purchases"]` agar status gabungan buku uji terlihat jelas.
- `"as_of"`: `"2026-12-06"` **[Keputusan Teknis Pelaksana]** sebagai tanggal potong tetap buku faktur tempo sintetis. Semua perhitungan umur utang dan status lunas/terbuka mengacu pada tanggal potong ini (ditampilkan sebagai `Per 6 Desember 2026`) agar angka selalu konsisten baik di terminal maupun pada pengujian WhatsApp langsung (`pilot_app()`) tanpa mengubah arti kata `"hari ini"` pada kas harian.

### 5.2 Kas Mingguan Oktober 2026 (`weeks`)
Tambahkan **15 catatan baru** (5 pekan x 3 unit) ke larik `"weeks"`, diurutkan kronologis per `entity_id` sebelum pekan `2026-11-02`:

| No | `week_start_date` (Senin) | Penutupan Pekan (Minggu) | Keterangan |
| :--- | :--- | :--- | :--- |
| 1 | `2026-09-28` | `2026-10-04` | Pekan perbatasan mencakup 1 sampai 4 Oktober 2026 |
| 2 | `2026-10-05` | `2026-10-11` | Pekan ke-2 Oktober 2026 |
| 3 | `2026-10-12` | `2026-10-18` | Pekan ke-3 Oktober 2026 |
| 4 | `2026-10-19` | `2026-10-25` | Pekan ke-4 Oktober 2026 |
| 5 | `2026-10-26` | `2026-11-01` | Penutupan bersambung persis ke saldo awal `2026-11-02` |

**Aturan Validasi Kas Mingguan:**
- Struktur tiap baris mengikuti format `weeks` yang ada: `company_id`, `entity_id`, `entity_name`, `week_start_date`, `opening_balance`, `cash_in`, `cash_out`, `net_cash`, `closing_balance`.
- Setiap `week_start_date` wajib hari Senin (`weekday() == 0`).
- Identitas per pekan: `cash_in >= 0`, `cash_out >= 0`, `net_cash == cash_in - cash_out`, dan `closing_balance == opening_balance + net_cash`.
- **Rantai kontinuitas antarpekan:** Untuk setiap unit, jika pekan berikutnya dimulai tepat 7 hari setelah pekan sebelumnya (`next_start == prev_start + 7 hari`), maka `prev.closing_balance == next.opening_balance` wajib tepat `0.00` selisih.
- Saldo akhir pekan `2026-10-26` (`2026-11-01`) wajib sama persis dengan saldo pembuka `2026-11-02` yang sudah ada:
  - `bu_01_fnb`: `1317256134.10`
  - `bu_02_retail`: `1905190880.54`
  - `bu_03_services`: `1240052015.36`
- Saldo penutupan `2026-11-29` dan `2026-12-06` beserta pekan Desember (`2026-12-07` sampai `2027-01-03`) tidak berubah.
- Skala nominal mingguan Oktober tiap unit dibuat realistis dan bervariasi antarpekan sesuai skala usaha masing-masing unit (Kuliner sekitar Rp 200 juta sampai Rp 230 juta per pekan, Ritel sekitar Rp 320 juta sampai Rp 360 juta per pekan, Jasa sekitar Rp 165 juta sampai Rp 190 juta per pekan), termasuk minimal satu pekan dengan arus kas bersih negatif atau menipis agar uji penjelasan naik/turun menjadi nyata.

### 5.3 Transaksi Pembelian Bahan Baku Tempo (`credit_purchases`)
Tambahkan larik baru `"credit_purchases"` di `examples/duckdb_snapshot.json`. Setiap elemen merepresentasikan satu faktur pembelian tempo dengan skema wajib berikut:

| Bidang | Tipe | Aturan Validasi |
| :--- | :--- | :--- |
| `invoice_id` | `str` | Wajib unik lintas seluruh buku, non-kosong (contoh: `PO-FNB-202610-01`) |
| `company_id` | `str` | Wajib `"induk_group_01"` |
| `entity_id` | `str` | Wajib salah satu dari `bu_01_fnb`, `bu_02_retail`, `bu_03_services` |
| `entity_name` | `str` | Wajib cocok persis dengan `UNITS[entity_id]` |
| `purchase_date` | `str` (`YYYY-MM-DD`) | Tanggal faktur pembelian (`2026-10-01` sampai `2026-12-06`) |
| `supplier_name` | `str` | Nama badan usaha sintetis non-PII, lulus `find_pii_violations` |
| `item_category` | `str` | `bahan_baku` (Unit 1), `barang_dagangan` (Unit 2), `perlengkapan_proyek` (Unit 3) |
| `item_name` | `str` | Deskripsi bahan baku/persediaan/perlengkapan non-PII |
| `amount` | `str` (desimal 2 digit) | Wajib `Decimal > 0.00` |
| `term_days` | `int` | Wajib bilangan bulat positif (`7`, `14`, `21`, atau `30`) |
| `due_date` | `str` (`YYYY-MM-DD`) | Wajib tepat `purchase_date + timedelta(days=term_days)` |
| `status` | `str` | Wajib `"open"` atau `"paid"` |
| `paid_date` | `str` | Kosong (`""`) bila `status == "open"`; tanggal ISO valid (`purchase_date <= paid_date <= 2026-12-06`) bila `status == "paid"` |

**Aturan Keterkaitan Akuntansi dan Cakupan Uji per Unit (per 6 Desember 2026):**
1. **Kelompok umur utang (selaras dengan kontrak `veriFAT`):** Setiap unit memiliki minimal 1 faktur pada masing-masing kelompok berikut per tanggal acuan `2026-12-06`:
   - **Nota lama lewat 21 hari:** `status == "open"` dengan `(as_of - due_date).days > 21` (jatuh tempo sebelum `2026-11-15`).
   - **Lewat tempo aktif 1 sampai 21 hari:** `status == "open"` dengan `1 <= (as_of - due_date).days <= 21` (jatuh tempo `2026-11-15` sampai `2026-12-05`).
   - **Jatuh tempo 0 sampai 7 hari:** `status == "open"` dengan `0 <= (due_date - as_of).days <= 7` (jatuh tempo `2026-12-06` sampai `2026-12-13`), termasuk faktur yang jatuh tempo di pekan berjalan `30 November` sampai `6 Desember 2026`.
   - **Belum jatuh tempo lebih dari 7 hari:** `status == "open"` dengan `(due_date - as_of).days > 7` (jatuh tempo setelah `2026-12-13`).
   - **Sudah lunas (`paid`):** mencakup pelunasan bulan Oktober dan November serta pelunasan pada rentang harian `30 November` sampai `6 Desember 2026`.
2. **Batas pelunasan terhadap kas keluar harian dan mingguan:**
   - Untuk setiap `(entity_id, day)` pada `30 November` sampai `6 Desember 2026`, jumlah nominal faktur dengan `status == "paid"` dan `paid_date == day` wajib `<= cash_out` hari tersebut pada `daily_transactions.csv`.
   - Untuk setiap pekan `(entity_id, start..end)` dari `28 September` sampai `6 Desember 2026`, jumlah nominal faktur dengan `status == "paid"` dan `start <= paid_date <= end` wajib `<= cash_out` pekan tersebut agar penjelasan tujuan pembayaran pada kas mingguan selalu konsisten dengan total kas keluar pekan.
3. **Cakupan uji kondisi harian dan mingguan:**
   - Setiap unit memiliki minimal 2 hari pada rentang `30 November` sampai `6 Desember 2026` (termasuk `2026-12-06`) yang memuat pelunasan faktur tempo, dan minimal 1 hari (misalnya `2026-12-03`) tanpa pelunasan faktur tempo agar kedua skenario penjelasan tujuan pembayaran dapat diuji.
   - Setiap unit memiliki minimal 1 pekan di bulan Oktober yang saldonya turun sekaligus memiliki catatan pelunasan faktur tempo pada pekan tersebut, serta minimal 1 pekan Oktober atau November tanpa pelunasan faktur tempo.
4. **Pemisahan dari `fact_spend_monthly`:** Rekap belanja bulanan DuckDB November (`2026-11`) tetap dipertahankan apa adanya dengan label sumber `cuplikan belanja bulanan DuckDB dummy`. Buku faktur tempo membawa label sumber tersendiri: `buku pembelian bahan baku tempo uji`.

---

## 6. Rancangan Alur Percakapan dan Tampilan WhatsApp

### 6.1 Pintasan Tanggal dan Kas Mingguan Adaptif

**Ekstensi Pengenalan Periode (`report_dates.py`):**
- Pada topik `mingguan` dan `pembelian`, dukung frasa bulan Indonesia (seperti `"oktober"`, `"okt"`, `"oktober 2026"`, `"november"`, `"bulan lalu"`, `"bulan ini"`) serta rentang antarbulan dan batas sekarang (seperti `"oktober sampai sekarang"`, `"oktober sampai hari ini"`, `"oktober sampai desember"`, `"okt sampai des 2026"`).
- Khusus topik `mingguan`:
  - Pintasan berbasis bulan (misalnya `"oktober"` atau `"oktober sampai sekarang"`) dipetakan ke batas pekan Senin pertama yang menyentuh awal bulan sampai Minggu terakhir yang menyentuh akhir bulan (`2026-09-28 sampai 2026-11-01` untuk `"oktober"`).
  - **[Keputusan Teknis Pelaksana]** Untuk pintasan bulan yang menyentuh bulan berjalan saat `today = 2026-12-06` (`"bulan ini"`, `"desember"`, `"oktober sampai sekarang"`, `"oktober sampai desember"`), batas akhir dibatasi sampai penutupan pekan berjalan (`2026-12-06`) agar 4 pekan setelah `6 Desember 2026` pada cuplikan DuckDB tidak ikut tercampur. Rentang tanggal eksplisit (seperti `"28 Des 2026 sampai 3 Jan 2027"` atau `"22 Nov sampai 6 Des 2026"`) tetap memakai aturan ketat pekan utuh yang sudah berlaku dan menyebut celah tanggal di luar pekan utuh.
- Pada topik `kas` / `harian`, permintaan tanggal di bulan Oktober (misalnya `"kas kuliner 15 okt"`) tetap mengikuti alur yang sudah ada: memberi tahu data harian belum tersedia lalu menawarkan rekap pekan yang memuat tanggal tersebut (`12 sampai 18 Oktober`).

**Tampilan Kas Mingguan Adaptif (`business_chat.py`):**
- **1 sampai 3 pekan utuh:** Tetap menggunakan blok penuh seperti saat ini (Saldo awal, Kas masuk, Kas keluar, Saldo naik/turun, `*Saldo akhir*`, sumber).
- **4 pekan utuh atau lebih (dan `detail=False`):** Menggunakan daftar ringkas per pekan plus rekap total rentang:

```text
Kas mingguan Kuliner
28 September sampai 1 November 2026 (5 pekan)

28 Sep sampai 4 Okt: naik Rp 9.500.000, akhir Rp 1.280.100.000
5 sampai 11 Okt: naik Rp 11.200.000, akhir Rp 1.291.300.000
12 sampai 18 Okt: turun Rp 4.100.000, akhir Rp 1.287.200.000
19 sampai 25 Okt: naik Rp 14.300.000, akhir Rp 1.301.500.000
26 Okt sampai 1 Nov: naik Rp 15.756.134, akhir Rp 1.317.256.134

Saldo awal periode Rp 1.270.600.000
Total kas masuk Rp 1.095.000.000
Total kas keluar Rp 1.048.343.866
Saldo naik Rp 46.656.134
*Saldo akhir periode Rp 1.317.256.134*

Angka dari buku kas mingguan uji.

Ketik "rincian" atau sebutkan satu pekan untuk melihat detail per pekan.
```

- Jika pengguna menanyakan satu aliran tertentu (misalnya `"kas masuk kuliner oktober"`), daftar ringkas tiap pekan menampilkan nilai aliran tersebut (`28 Sep sampai 4 Okt: Kas masuk Rp ...`) disertai total aliran periode.
- Jika pengguna membalas `"rincian"` pada rentang panjang, bot membuka blok lengkap untuk tiap pekan dalam rentang tersebut.
- Jika rentang mencampurkan pekan dari `fact_cash_weekly` dan pekan `30 November sampai 6 Desember` dari `daily_transactions`, baris sumber menyebut keduanya: `Sumber: buku kas mingguan uji dan transaksi harian dummy.`

### 6.2 Tanya Jawab Tagihan Tempo (`topic == "tagihan"`)

Seluruh status `"sudah lunas"` dan `"masih terbuka"` pada kueri tagihan maupun pembelian dievaluasi menurut **status terkini per tanggal potong buku (`as_of = 2026-12-06`)**, sehingga operator langsung melihat faktur periode mana yang sampai tanggal potong sudah lunas dan mana yang masih menunggak.

**Empat Mode Pertanyaan Tagihan (`[Keputusan Teknis Pelaksana]` untuk pembedaan saringan dan penyimpanan saringan pada `Offer`/sesi):**
1. **Posisi tagihan terbuka lengkap (`tagihan`, `tagihan kuliner`, `tagihan ritel pekan ini`, `tagihan mana yang jatuh tempo`, `utang usaha jasa`):** Menampilkan ringkasan 4 kelompok umur utang per tanggal potong buku (`as_of`), lalu menawarkan rincian seluruh faktur terbuka.
2. **Fokus lewat tempo (`tagihan lewat tempo kuliner`, `faktur lewat tempo ritel`):** Menampilkan kartu ringkasan tersaring khusus faktur yang sudah lewat jatuh tempo (total lewat tempo, dipisah `Lewat tempo 1 sampai 21 hari` dan `Nota lama lewat 21 hari`), lalu menawarkan rincian khusus faktur lewat tempo.
3. **Fokus jatuh tempo mendesak (`tagihan jatuh tempo jasa`):** Menampilkan kartu ringkasan tersaring khusus tagihan mendesak (gabungan lewat tempo dan jatuh tempo `0 sampai 7 hari`, tidak termasuk belum jatuh tempo lebih dari 7 hari), lalu menawarkan rincian khusus faktur mendesak.
4. **Saringan jatuh tempo pada pekan tertentu (`tagihan kuliner pekan lalu`, `tagihan ritel 23 Nov sampai 29 Nov 2026`, `tagihan ritel 30 Nov sampai 6 Des 2026`):** Rentang tanggal eksplisit atau `"pekan lalu"` menyaring faktur yang `due_date`-nya jatuh dalam pekan tersebut, menampilkan total jatuh tempo pekan itu, bagian sudah lunas (status per `6 Desember 2026`), dan bagian masih terbuka (status per `6 Desember 2026`), lalu menawarkan rincian seluruh faktur yang jatuh tempo di pekan tersebut.

**Aturan Tawaran dan Rincian Tersaring:**
- Setiap mode di atas menyimpan penanda saringan (`flow`) pada `Offer` dan konteks sesi sehingga balasan `"ya"`, `"boleh"`, `"gas"`, atau `"rincian"` hanya membuka daftar faktur yang sesuai dengan saringan aktif pada ringkasan sebelumnya.

**Contoh Tampilan Ringkas Tagihan Posisi Terbuka (`not detail`):**

```text
Tagihan tempo Kuliner
Per 6 Desember 2026

*Total tagihan terbuka Rp 142.500.000 (6 faktur)*
Jatuh tempo 0 sampai 7 hari Rp 34.000.000 (2 faktur)
Lewat tempo 1 sampai 21 hari Rp 41.500.000 (2 faktur)
Nota lama lewat 21 hari Rp 19.000.000 (1 faktur)
Belum jatuh tempo lebih dari 7 hari Rp 48.000.000 (1 faktur)

Sumber: buku pembelian bahan baku tempo uji

Mau lihat rincian daftar faktur dan pemasoknya?
```

**Contoh Tampilan Ringkas Fokus Lewat Tempo (`not detail`):**

```text
Tagihan lewat tempo Kuliner
Per 6 Desember 2026

*Total lewat tempo Rp 60.500.000 (3 faktur)*
Lewat tempo 1 sampai 21 hari Rp 41.500.000 (2 faktur)
Nota lama lewat 21 hari Rp 19.000.000 (1 faktur)

Sumber: buku pembelian bahan baku tempo uji

Mau lihat rincian faktur lewat temponya?
```

**Contoh Tampilan Rincian Faktur (vertikal murni, tanpa tabel pipa):**

```text
Tagihan tempo Kuliner (Rincian)
Per 6 Desember 2026

1. PO-FNB-202610-02 · CV Sumber Pangan Nusantara
Bahan: Daging sapi dan unggas segar
Nominal Rp 19.000.000
Jatuh tempo 10 November 2026 (lewat 26 hari)
```

- Urutan daftar rincian mendahulukan faktur paling mendesak (nota lama lewat 21 hari, lalu lewat tempo 1 sampai 21 hari, jatuh tempo 0 sampai 7 hari, lalu belum jatuh tempo; untuk mode pekan tertentu diurutkan berdasarkan `due_date` lalu `invoice_id`).
- Jika katalog unit tidak memiliki entri `credit_purchases` (misalnya pada skenario uji tanpa buku tempo), perilaku tetap jatuh kembali ke penawaran rekap `fact_spend_monthly` November.

### 6.3 Tanya Jawab Pembelian Bahan Baku Tempo (`topic == "pembelian"`)

**Pola Pertanyaan yang Didukung:**
- `"pembelian bahan baku kuliner"`, `"pembelian tempo ritel"`, `"beli bahan baku kuliner oktober"`, `"beli tempo jasa bulan lalu"`, `"faktur bahan baku ritel oktober sampai sekarang"`.
- Jika periode tidak disebut, bot menampilkan seluruh periode yang tersedia pada buku (`Oktober sampai 6 Desember 2026`) atau mengikuti bulan/rentang yang disebut pengguna.
- Status `"Sudah lunas"`, `"Masih terbuka"`, dan `"Termasuk lewat tempo"` pada setiap periode dievaluasi menggunakan status terkini per tanggal potong buku (`6 Desember 2026`) untuk faktur yang `purchase_date`-nya berada pada periode yang diminta.

**Contoh Tampilan Ringkas Pembelian Tempo (`not detail`):**

```text
Pembelian bahan baku tempo Kuliner
Oktober sampai 6 Desember 2026

*Total pembelian tempo Rp 268.000.000 (11 faktur)*
Sudah lunas Rp 125.500.000 (5 faktur)
Masih terbuka Rp 142.500.000 (6 faktur)
Termasuk lewat tempo Rp 60.500.000 (3 faktur)

Sumber: buku pembelian bahan baku tempo uji

Mau lihat rincian per faktur?
```

- Jika pengguna menyetujui tawaran atau mengetik `"rincian"`, bot menampilkan daftar faktur pada periode tersebut beserta tanggal beli, pemasok, nama barang, nominal, termin, jatuh tempo, dan status terkini per `6 Desember 2026` (`Lunas <tanggal>` / `Lewat tempo <N> hari` / `Jatuh tempo <tanggal>`).

### 6.4 Keterkaitan dengan Pertanyaan `"Kenapa saldo turun?"` dan `"Untuk apa pembayarannya?"` pada Kas Harian dan Kas Mingguan Satu Pekan

Dukungan pertanyaan penjelasan (`flow == "purpose"`, `flow == "movement"`, dan `flow == "net_definition"`) aktif pada topik `kas`, `harian`, dan **kas `mingguan` satu pekan** (`session.topic in ("kas", "harian", "mingguan")`):

- **Kas harian (`q.period` berupa satu tanggal) atau kas mingguan satu pekan (`bounds(q.period)` tepat satu pekan utuh 7 hari):**
  - Cari seluruh faktur pada `credit_purchases` dengan `status == "paid"` dan `paid_date` jatuh pada tanggal harian tersebut (atau berada di dalam rentang `start <= paid_date <= end` untuk kas mingguan satu pekan).
  - **Jika ada pelunasan faktur bahan baku tempo pada tanggal atau pekan tersebut:**
    - Pada `purpose`: tampilkan daftar pelunasan bahan baku tempo (pemasok, bahan, nominal, nomor faktur, serta tanggal bayar untuk kas mingguan) dan totalnya. Jika `total_pelunasan < cash_out`, sertakan kalimat jujur: `"Sisa kas keluar Rp <sisa> di luar pelunasan bahan baku tempo belum dirinci pada buku kas uji."`
    - Pada `movement`: tetap tampilkan kas masuk, kas keluar, dan arah perubahan saldo, ditambah ringkasan pelunasan bahan baku tempo yang tercatat pada tanggal/pekan tersebut beserta sisa kas keluar yang belum dirinci.
  - **Jika tidak ada pelunasan faktur bahan baku tempo pada tanggal atau pekan tersebut:**
    - Sampaikan secara jujur bahwa tidak ada pelunasan pembelian bahan baku tempo yang tercatat pada tanggal/pekan tersebut dan buku kas uji belum mencatat tujuan pembayaran lainnya.
- **Kas mingguan rentang banyak pekan (`> 1` pekan):**
  - Jika pengguna menanyakan `"Kenapa saldo turun?"` atau `"Untuk apa pembayarannya?"` saat konteks aktif mencakup lebih dari satu pekan, bot meminta pengguna memilih satu pekan tertentu terlebih dahulu agar penjelasannya tepat sasaran.

---

## 7. Peta Jalan Pendekatan Bot Reporting dan Analyst

Bagian ini menjawab kebingungan pendekatan pengembangan bot keuangan di WhatsApp agar pengembangan tetap terarah dan tidak terseret membangun chatbot umum seperti Gemini atau ChatGPT.

| Tahap | Arsitektur | Cara Kerja | Biaya & Risiko | Kapan Dipakai |
| :--- | :--- | :--- | :--- | :--- |
| **Tahap 1 (Aktif sekarang)** | **Deterministik Lokal** | Pola kata kunci, koreksi ejaan, mesin sesi, dan pembaca data Python lokal (`verifat-bot`) | Biaya API Rp 0; nol halusinasi angka; kaku terhadap variasi kalimat bebas yang belum diprogram | Uji alur dasar WhatsApp, cek rutin kas harian/mingguan, tagihan tempo, dan pembelian bahan baku |
| **Tahap 2 (Target berikutnya)** | **Hibrida: LLM *Tool-Calling* Terkunci di Atas Mesin `veriFAT`** | LLM ringan (Gemini API atau model lokal) **hanya** menerjemahkan pertanyaan bebas menjadi pemanggilan fungsi Python terverifikasi (mis. `get_cash_weekly`, `get_credit_purchases`, `get_overdue_ap`, `simulate_what_if`), lalu menyusun kalimat jawaban dari hasil JSON fungsi tersebut | Biaya API kecil per pesan; pemahaman kalimat bebas jauh lebih luwes; angka tetap 100% deterministik dan diaudit `analytics_auditor.py` sebelum dikirim | Saat operator mulai bertanya lintas metrik dalam bahasa alami (contoh: *"pemasok mana yang paling sering lewat tempo sejak Oktober?"* atau *"bandingkan arus kas Oktober dan November"*) |
| **Tahap 3 (Produksi penuh)** | **Analis Terpandu dari DuckDB & 5 FAT Resmi** | *Tool* deterministik Tahap 2 disambungkan langsung ke DuckDB operasional (`verifat_history.duckdb`), bukti baca balik `05 - Reporting`, konsolidasi grup, dan simulasi *what-if* per unit | Memerlukan integrasi data aktual dan persetujuan izin distribusi `VERIFAT_BOARD_DELIVERY_ENABLED` | Operasional harian tim keuangan dan direksi pada data aktual (`approved`) |

**Aturan Desain Wajib untuk Menuju Tahap 2:**
1. LLM **dilarang** menghitung saldo, selisih, atau persentase sendiri; semua komputasi berasal dari fungsi Python (`Decimal`).
2. Setiap masukan pengguna wajib melewati `find_pii_violations` **sebelum** dikirim ke penyedia LLM eksternal.
3. Hak akses `entity_id` ditetapkan oleh direktori webhook GoWA di sisi server, bukan dipilih secara bebas oleh prompt LLM.
4. Modul `wa_preview/credit_purchases.py` dan pembaca kas mingguan pada tahap ini dirancang berparameter bersih (`company_id`, `entity_id`, rentang tanggal, jenis ringkasan) sehingga kelak tinggal didaftarkan sebagai deklarasi *tool* tanpa menulis ulang logika bisnis.

---

## 8. Hal yang Diserahkan kepada Pelaksana Rencana dan Kode

Beberapa detail teknis berikut diserahkan kepada tahap penyusunan rencana dan implementasi selama seluruh aturan pada Bagian 3, 5, dan 6 terpenuhi:
- Pilihan nilai sintetis spesifik per pekan Oktober (selama realistis terhadap skala usaha unit, bervariasi, memenuhi identitas matematis `Decimal`, dan bersambung tepat ke saldo awal `2026-11-02`).
- Jumlah pasti faktur per unit (disarankan 10 sampai 12 faktur per unit, total sekitar 30 sampai 36 faktur) serta nama pemasok sintetis dan rincian barang selama bebas PII dan memenuhi semua kelompok umur utang serta batas `cash_out` harian.
- Pembagian rinci fungsi bantu internal antara `wa_preview/credit_purchases.py`, `wa_preview/business_examples.py`, `wa_preview/report_dates.py`, `wa_preview/chat_words.py`, `wa_preview/dialogue.py`, dan `wa_preview/business_chat.py`.
- Pembaruan pengujian pada `verifat-bot/tests/` untuk mencakup kontrak baru sekaligus menjaga seluruh pengujian lintas fitur (akses unit, kutipan pesan, PII guard, idempotensi, dan kesamaan terminal dengan webhook GoWA) tetap lulus 100%.
