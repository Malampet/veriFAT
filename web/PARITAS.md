# Perbandingan Sheets dan Persetujuan Peralihan

**Status:** `approved`

Tim keuangan mengambil satu terbitan web dan satu workbook privat `05 - Reporting` untuk perusahaan, entitas, siklus, dan bulan penutup yang sama. Operator mencatat persetujuan untuk satu versi terbitan web setelah kedua hasil cocok. Register ini menjadi bukti keputusan. Pengalihan pekerjaan operator dan penetapan sumber resmi tetap mengikuti keputusan tim keuangan untuk cakupan tersebut.

## Siapkan Bukti Privat

Gunakan lingkungan Python aplikasi (`$env:USERPROFILE\.verifat-web\Scripts\python.exe`) dan jalankan perintah dari akar repositori. Tempatkan berkas bukti serta register di direktori lokal yang hanya dapat diakses operator berwenang.

1. Simpan respons utuh `GET /api/v1/work/{company}/{entity}/{cycle}/{period}/publications/{pub_id}` sebagai `publication.json`. Gunakan token sesi operator dengan izin `read`. Respons memuat versi, temuan terpilih, laporan, dan bukti `verifat-web-readback/1`.
2. Ambil bukti `verifat-reporting-readback/1` berstatus `MATCHED` dari prosedur `verify` untuk workbook dan rencana penerbitan yang sama, lalu simpan sebagai `sheets-receipt.json`. ID workbook Reporting, ID Analyst, cakupan, dan hash rencana mengikat bukti itu pada edisi Sheets.
3. Setelah penutupan Sheets selesai, baca grid utuh dengan token Google yang memiliki akses baca ke workbook. Perintah `capture` memakai `spreadsheets.get` untuk mengambil hasil evaluasi sel secara independen. Gunakan nama berkas baru setiap kali mengambil bukti.

```powershell
$pythonVerifat = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $pythonVerifat -m web.backend.services.parity capture --reporting-id $reportingId --output reporting-grid.json
```

Perintah ini membaca token dari `GOOGLE_OAUTH_ACCESS_TOKEN`. Ekstrak dari klien Google Sheets lain juga dapat digunakan apabila memuat `spreadsheetId` dan seluruh tab dengan `properties(title,sheetId,hidden)` serta `data(startRow,startColumn,rowData(values(userEnteredValue,effectiveValue)))`. Simpan respons API mentah.

## Bandingkan Hasil

```powershell
$inputFiles = @('--publication','publication.json','--grid','reporting-grid.json','--sheets-receipt','sheets-receipt.json')
$comparison = & $pythonVerifat -m web.backend.services.parity compare @inputFiles
$status = $LASTEXITCODE
$comparison
```

| Pemeriksaan versi `verifat-web-parity/2` | Cakupan |
| :--- | :--- |
| Lima laporan FAT | Setiap akun pada cermin laporan dibandingkan menurut nilai, anggaran, dan delta. Untuk baris dengan prakiraan dan pembanding, alat juga memeriksa prakiraan, FvA nominal, BvA persen, dan FvA persen. Untuk proyeksi kas, alat membandingkan sembilan baris selama enam bulan dan urutan bulannya. Pada tab Pajak, kolom R dan T pada baris 19, 20, 23, 24, dan 25 memberikan lima nilai setoran beserta status SPT masing-masing. |
| Tahun berjalan (YTD) | Untuk setiap akun laba rugi, arus kas, neraca, dan pajak, kolom R sampai W pada `Data_5_FAT` memberikan enam pembanding dalam urutan aktual, anggaran, BvA nominal, BvA persen, aktual tahun lalu, dan YoY persen. |
| Riwayat | Periode sebelumnya pada laba rugi dan neraca, pembanding tahun lalu dan YoY laba rugi bila tersedia pada terbitan, seluruh akun neraca tiga periode, serta lima deret tren enam bulan atau empat kuartal beserta label. |
| Temuan | Alat membaca empat kotak centang per tab Sheets lalu membandingkan urutan, jumlah, prioritas, topik, isi, rekomendasi, dan PIC/target temuan terpilih dengan terbitan web. Hasil penggabungan kandidat terpilih pada dua kotak setiap tab juga harus sama. |
| Rekonsiliasi | Sel kontrol dan indikator status Sheets, nilai hasil *readback*, serta enam pemeriksaan web per anggota dan bulan. Semua selisih rekonsiliasi harus tepat nol. Untuk grup, semua bulan juga memerlukan pemeriksaan tingkat konsolidasi. |
| Ringkasan grup | Daftar anggota, pendapatan, laba bersih, dan kas akhir tiap unit, pendapatan bruto, eliminasi, dan pendapatan konsolidasian. |

Format persentase Sheets diubah dari pecahan menjadi poin persen. Nominal, poin persen, dan hari dibandingkan pada dua desimal sesuai tampilan web. Deret tren memakai presisi datanya. Angka nol, sel hilang, galat formula, dan teks `n.a.` memiliki arti berbeda. Nilai `null` pada web hanya cocok dengan teks Sheets eksplisit `n.a.`.

Kode keluar `0` berarti `MATCHED`. Kode `1` berarti terdapat perbedaan (`differences` memuat alamat sel dan bidang web terkait). Kode `2` berarti bukti, cakupan, versi, akses, atau pemeriksaan wajib belum sah.

## Catat Persetujuan

Operator meninjau hasil `MATCHED`, jumlah pemeriksaan, ID workbook, dan versi web. Gunakan hash `comparison_sha256` yang disalin dari hasil yang telah ditinjau. Alat terhubung langsung ke basis data PostgreSQL operasional (`--dsn` atau `VERIFAT_PG_DSN`) dan salinan baca DuckDB (`--db`), lalu mencatat tanda terima keputusan ke register SQLite terpisah.

```powershell
$reviewedHash = Read-Host 'Hash comparison_sha256 yang telah ditinjau'
& $pythonVerifat -m web.backend.services.parity approve @inputFiles `
  --comparison-sha256 $reviewedHash `
  --dsn $env:VERIFAT_PG_DSN `
  --db state/analytics/verifat_history.duckdb `
  --register cutover-decisions.sqlite3
```

Saat diminta, operator memasukkan token sesi veriFAT (`POST /api/v1/auth/login`) dengan izin `approve` pada entitas terkait. Untuk grup, akun juga memerlukan hak grup dan cakupan seluruh anggota. Dalam sesi terkelola, token dapat dipasok melalui `VERIFAT_PARITY_TOKEN`. Gunakan `--root` atau `VERIFAT_ROOT` apabila konfigurasi keuangan berada di akar proyek lain.

Tanda terima `verifat-cutover-decision/2` mencatat identitas operator, waktu UTC, cakupan, versi web, hash bukti, serta jumlah pemeriksaan. Bagian `evidence` mencatat sidik jari arsip PostgreSQL, sidik jari sumber DuckDB, hash laporan hasil perhitungan ulang, dan ID koreksi terakhir. Pengulangan dengan bukti identik yang masih berlaku mengembalikan tanda terima pertama.
