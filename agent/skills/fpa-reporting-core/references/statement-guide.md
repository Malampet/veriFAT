# Panduan 5 Laporan FAT, Kontrak Live IMPORTRANGE, 6 Kontrol Silang, dan Penerbitan Native

**Status:** `approved`  
**Rujukan Untuk:** `fpa-reporting-core/SKILL.md`  
**Kontrak Terikat:** `contracts/reporting-standard.schema.json` dan `config/templates/reporting_standard.approved.json`

## 1. Spesifikasi Kanvas, Tipografi, dan Margin Cetak

Seluruh 5 tab presentasi `05 - Reporting/<Nama Bisnis>` mengikuti `config/templates/reporting_standard.approved.json`:

| Elemen | Standar Resmi (`approved`) |
| :--- | :--- |
| Orientasi & Kisi | A4 Landscape, 34 kolom grid mikro (`1056 px`), `hideGridlines: true`, nol `SPARKLINE` |
| Margin Cetak PDF | Kiri `1,0 cm` (`0,39"`), Kanan `1,0 cm` (`0,39"`), Atas `0,2 cm` (`0,08"`), Bawah `0,0 cm` (`0,00"`) |
| Tipografi Utama | Angka KPI utama `20 pt`, Rasio Kesehatan `11 pt`, Isi tabel & `Temuan utama` & subbaris KPI `10 pt`, Header tabel `9 pt` tebal, Kaki halaman & legenda `Singkatan:` `9 pt` |
| Tinggi Baris | `22` hingga `25 px` pada tabel umum; `26 px` pada tabel `Proyeksi Kas` |
| Palet Kontras WCAG AA | Teal `#0F3D3E` / `#0D9488` (`[F]`), Crimson `#B91C1C` / `#C5221F` (`[U]`), Amber `#D97706` (Margin/Target), Kartu KPI `#F4F6F7`; pewarnaan hijau/merah angka khusus kolom *versus* (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`) sesuai `numeric_coloring_policy` |
| Label Data Grafik | Sel sumber grafik di `Data_5_FAT` wajib berformat `#,##0.0;(#,##0.0);"-"` (nominal Rp Juta 1 desimal) dan `0.0%` (persentase) |
| Legenda Singkatan | Wajib 1 baris utuh `Singkatan: ...` pada blok kaki halaman abu-abu di setiap tab (tidak terpotong tepi kanan) |

## 2. Arsitektur 100% Rumus Live (`Data_5_FAT` -> 5 Tab Presentasi)

1. **Sel Referensi Sumber:** `Data_5_FAT!B1` menyimpan ID live workbook `04 - Analyst/<Nama Bisnis>`.
2. **Tujuh Blok Array `=IMPORTRANGE($B$1, ...)` Murni:**
   - `K3`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!E3:AC15")` (Laba Rugi)
   - `K18`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!E18:AC30")` (Arus Kas)
   - `K33`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!E33:W41")` (Proyeksi Kas)
   - `K44`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!E44:AC56")` (Neraca)
   - `K59`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!E59:AC67")` (Pajak)
   - `K69`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!A78:H97")` (Kurasi Temuan & Rekomendasi 5 Laporan FAT)
   - `K95`: `=IMPORTRANGE($B$1,"'Data_Deret_12B'!A100:N145")` (Blok Komparasi 3 Siklus berbasis data aktual DuckDB lintas tahun tanpa proxy statis)
   Dilarang membungkus rumus di atas dengan `IFERROR(..., nilai_statis)` agar setiap putusnya izin akses langsung terlihat. Gunakan rumus `IF` bersarang (`=IF(NOT(ISNUMBER(...)),"n.a.",...)`) untuk menghindari evaluasi `#VALUE!` pada Google Sheets.
3. **Kotak 2 Kolom Temuan & Rekomendasi Live:** Pada setiap tab presentasi, kotak narasi dibagi 2 kolom sejajar: **`Temuan utama`** (kiri, kolom `B:Q`) dan **`Rekomendasi tindakan`** (kanan, kolom `S:AG`), diisi rumus `=IF(COUNTIFS('Data_5_FAT'!$K$69:$K$88,"<Tab>",'Data_5_FAT'!$O$69:$O$88,TRUE)=0,"...",TEXTJOIN(CHAR(10),TRUE,FILTER('Data_5_FAT'!$Q$69:$Q$88,'Data_5_FAT'!$K$69:$K$88="<Tab>",'Data_5_FAT'!$O$69:$O$88=TRUE)))` (kolom `Q` untuk Temuan, kolom `R` untuk Rekomendasi beserta PIC).
4. **Kartu KPI Dinamis:** Seluruh 15 kartu KPI menggunakan rumus teks dinamis `=IF(ISNUMBER(ref),"Rp "&SUBSTITUTE(TEXT(ref/IF(ABS(ref)>=1000000000,1000000000,1000000),"0.00"),".",",")&IF(ABS(ref)>=1000000000," Miliar"," Juta"),"n.a.")`.
5. **Protokol Penerbitan 2 Tahap:**
   - **Tahap A:** Jalankan `tools/verify_phase6_readback.py --action prepare` dengan rencana, ID workbook, dan lokasi bukti sesuai `README.md`. Pastikan operator menyetujui akses `IMPORTRANGE` (tombol *Izinkan akses* pada `Data_5_FAT!K3` bila koneksi baru) hingga *readback* menampilkan angka penuh dan `0 #REF!`.
   - **Tahap B:** Jalankan `--action finish` agar pemeriksaan impor mendahului penambahan grafik, penyembunyian tab data, serta pembacaan akhir di workbook tujuan. Gunakan `--action verify` untuk menguji ulang. Pemisahan tahap ini mencegah backend Google Sheets menghapus spesifikasi `WaterfallChartSpec` (`hideTrailingSubtotal`, `customSubtotals`, warna batang) dan sumbu ganda `COMBO` saat data `IMPORTRANGE` belum terevaluasi.

## 3. Definisi dan Tata Letak 5 Laporan FAT Lengkap

Setiap siklus pelaporan menghasilkan tepat 5 laporan FAT tanpa menyingkat nama laporan ke kode template internal:

1. **Laba Rugi:** 3 kartu KPI atas (subbaris kanan menyesuaikan siklus: `vs Bulan Lalu` untuk Bulanan, `vs Kuartal Lalu` untuk Triwulanan, `vs Tahun Lalu` untuk Tahunan); baris tengah kiri grafik `Waterfall` Struktur Laba Rugi (Rp Juta) dan kanan grafik `COMBO` Tren Pendapatan, Laba Bersih, dan Margin EBITDA (`6 Bulan Aktual` untuk Bulanan; `4 Kuartal` untuk Triwulanan/Tahunan); bagian bawah tabel 8 kolom sesuai siklus (`Bulanan`: MTD & YTD; `Triwulanan`: Qx & YTD; `Tahunan`: FY Actual, FY Budget, BvA Rp/%, FY Lalu Actual, dan YoY Rp/% dengan pelindung `n.a.` bila histori tahun lalu belum lengkap).
2. **Arus Kas:** 3 kartu KPI atas; panel kiri atas tabel `Ringkasan Arus Kas` dan kiri bawah tabel `Rekonsiliasi Saldo Bank`; panel kanan atas grafik `Waterfall` Aliran Kas Rekonsiliasi (Rp Juta) dan kanan bawah grafik `COMBO` Kualitas Laba vs Kas (`6 Bulan Aktual` untuk Bulanan; `4 Kuartal` untuk Triwulanan/Tahunan).
3. **Proyeksi Kas:** 3 kartu KPI atas; grafik `LINE` 4 skenario proyeksi saldo kas 6 bulan (Dasar, Piutang Mundur, Tekanan Ganda, dan Batas Minimum 14H); tabel proyeksi 6 bulan (`10 pt`, tinggi baris `26 px`) yang mencakup komitmen operasional serta pajak `T -> T+1`.
4. **Neraca:** 3 kartu KPI atas; tabel komparatif lebar penuh (`B:AG`) berstandar PSAK 201 memuat 3 titik posisi sesuai siklus (`Bulanan`: `M-2`, `M-1`, `M`; `Triwulanan`: `Q-2`, `Q-1`, `Qx`; `Tahunan`: `FY-2`, `FY-1`, `FY`) lengkap dengan perubahan persentase antarperiode (`n.a.` bila data pembanding belum lengkap) dan persamaan `Aset = Liabilitas + Ekuitas`; tepat di bawahnya blok horizontal 4 kolom `Rasio Kesehatan Keuangan` (`CR`, `QR`, `NWC`, `DER`, huruf nilai `11 pt`). Tab `Neraca` tidak memuat blok `Kontrol Silang 3 Laporan` maupun rincian `Utang Pajak`.
5. **Pajak:** 3 kartu KPI atas; panel kiri atas matriks 6 kolom acuan Mahkota Catering (`Taxes Borne` dan `Taxes Collected` beserta `TOTAL KONTRIBUSI PAJAK (TTC)`); panel kiri bawah blok `Kontrol Rekonsiliasi & Rincian Utang Pajak Buku` (Utang PPh Badan Kini Neraca, PPN Neto Terutang T+1, Total Utang Pajak Buku, Selisih TTC vs Utang Pajak Buku); panel kanan atas grafik `BAR` horizontal Komposisi Pajak (Rp Juta) dan kanan bawah tabel `Kalender SPT`. Tidak mengirim SPT otomatis ke otoritas pajak.

## 4. Enam Titik Kontrol Silang (*Tie-Out*) Wajib & Status `PROVISIONAL`

1. **Collecting ke Mapping:** Total debit dan kredit `02 - Collecting` sama dengan total akun terpetakan `03 - Mapping` (selisih = 0).
2. **Laba Bersih ke Ekuitas:** Laba bersih periode berjalan pada Laba Rugi masuk tepat ke pos ekuitas laba berjalan pada Neraca.
3. **Arus Kas ke Kas Neraca:** Saldo kas akhir Arus Kas sama persis dengan saldo kas Neraca.
4. **Keseimbangan Neraca:** Total Aset sama dengan Total Liabilitas ditambah Total Ekuitas. Jika berselisih, status paket turun menjadi `PROVISIONAL` di tajuk laporan dan injeksi otomatis pajak pasti ke Proyeksi Kas ditahan.
5. **Kas Awal Proyeksi Kas:** Saldo awal periode ke-1 Proyeksi Kas sama dengan saldo kas akhir periode penutupan.
6. **Komitmen Pajak ke Proyeksi Kas:** Estimasi kewajiban pajak diteruskan ke umpan `T -> T+1` hanya jika status paket final (bukan `PROVISIONAL`).

## 5. Pewarisan Native, Preferensi Ekspor PDF, dan Histori DuckDB

- **Google Drive:** Seluruh publikasi memakai jalur Google Sheets API v4 native melalui `tools/verify_phase6_readback.py` pada workbook tujuan perusahaan aktif dan menghasilkan `readback_receipt.json`. `generic_reporting.py`, ReportLab, dan unggahan `.xlsx`/`.pdf`/`.duckdb`/`.json` ke Drive dilarang.
- **Ekspor PDF (`preferensi_ekspor_pdf`):** Jika `ya`, ekspor PDF native 5 halaman A4 Landscape disimpan ke arsip lokal terkendali dengan margin `1,0 / 1,0 / 0,2 / 0,0 cm` dan *backoff* `HTTP 429`. Jika `tidak`, periksa tata letak langsung di Sheets. Pilihan ini menghasilkan nol berkas PDF lokal.
- **Histori DuckDB:** Setelah lolos verifikasi *readback* dan 6 *tie-out*, lapisan Python menyetorkan salinan terverifikasi ke `state/analytics/verifat_history.duckdb` pada tabel `fact_ledger_monthly`, `fact_cash_weekly`, `fact_spend_monthly`, dan `meta_ingestion_runs` berdasarkan `entity_id` dan `period_id` dengan kunci idempotensi.
