# Panduan Sumber Data Live dan Penjadwal Otomatis (`veriFAT Web`)

**Status:** `approved`  
**Berlaku untuk:** `SOT_veriFAT_2` (`veriFAT Web` dan `verifat-bot` WhatsApp)

Dokumen ini menjelaskan cara menghubungkan sumber data spreadsheet secara langsung (*live*) sebagai alternatif non-ERP pada unit bisnis tertentu, cara kerja penjadwal latar belakang berbasis WIB, serta cara menonaktifkan tugas pilot Windows lama bila sudah tidak dipakai.

---

## `01` Aturan Pembaruan Data Otomatis

Seluruh sumber data masuk (ERP OAuth 2.0, Google Sheets Privat, maupun Folder Sinkronisasi Lokal) melewati satu gerbang validasi yang sama:

1. **Transaksi Kas Harian (`daily_cash`):** baris yang lolos validasi kolom, nominal `Decimal > 0`, dan anti-duplikat SHA-256 langsung ditulis secara serial ke `daily_transactions_2026_full.csv` dan agregasi `fact_cash_weekly` di `DuckDB`. Bila terdapat baris galat, data `DuckDB` tidak diubah dan sistem mengirim notifikasi `sync_warning` ke Lonceng Web.
2. **Neraca Saldo Bulanan (`trial_balance`):** selalu dimasukkan ke antrean pratinjau (*preview*) agar pemetaan COA (`GRP-*`) tetap diperiksa dan disetujui manual (`upload-commit`) sebelum masuk laporan keuangan resmi.

---

## `02` Opsi 1: Menghubungkan Google Sheets Privat (*Service Account*)

Gunakan opsi ini jika tim keuangan perusahaan mencatat transaksi pada Google Sheets dan Anda tidak ingin membuka akses publik pada berkas keuangan tersebut.

### A. Format Kolom Spreadsheet
- **Tab Kas Harian (`daily_cash`):** kolom wajib `date` (`YYYY-MM-DD` atau `DD/MM/YYYY`), `direction` (`in` untuk kas masuk atau `out` untuk kas keluar), dan `amount` (nominal rupiah). Kolom opsional `id` untuk kode transaksi unik.
- **Tab Neraca Saldo (`trial_balance`):** kolom `period_id` (`YYYY-MM`), `local_account_code`, `local_account_name`, serta `amount` (atau pasangan `debit` dan `credit`).

### B. Penyiapan Google Cloud (Satu Kali per Perusahaan)
1. Buka Google Cloud Console, aktifkan **Google Sheets API**.
2. Buat **Service Account** baru dan unduh berkas kunci berformat JSON (`private_key` dan `client_email`).
3. Buka Google Sheets milik unit bisnis terkait, klik **Share**, lalu tambahkan alamat `client_email` *Service Account* tersebut dengan izin **Viewer** (baca saja).

### C. Pengaktifan pada `veriFAT Web`
1. Buka ruang **Anggaran & Prakiraan** (panel **Sumber Data**) lalu pilih unit bisnis target.
2. Pilih mode **Google Sheets Privat (Live)** (`google_sheets_live`).
3. Isi **Tautan Google Sheets** (atau ID spreadsheet), **Rentang Tab** (misalnya `KasHarian!A1:F500`), dan **Jenis Data** (`Kas Harian` atau `Neraca Saldo`).
4. Tempel isi JSON *Service Account* pada kolom kredensial (disimpan terenkripsi Fernet di PostgreSQL dan tidak pernah ditampilkan ulang), atau letakkan jalur berkas JSON pada variabel lingkungan server `VERIFAT_GSHEETS_SA_JSON_PATH`.
5. Klik **Simpan Pengaturan**, klik **Uji Koneksi**, lalu klik **Tarik Sekarang** untuk verifikasi awal. Setelah itu penjadwal `DuckDBSyncScheduler` akan menarik pembaruan secara otomatis sesuai interval menit pada halaman Admin.

---

## `03` Opsi 4: Pantauan Folder Sinkronisasi Lokal (Excel / CSV)

Gunakan opsi ini jika tim keuangan tetap bekerja memakai berkas Microsoft Excel (`.xlsx`) atau `.csv` desktop yang tersinkron lewat Google Drive Desktop atau OneDrive Sync pada mesin yang sama dengan server `veriFAT Web`.

### A. Penyiapan Folder Izin Server
1. Secara bawaan, server hanya mengizinkan pembacaan berkas di bawah `<root>/state/sync_inbox` guna mencegah akses jalur di luar direktori kerja.
2. Untuk mengarahkan ke folder sinkronisasi Google Drive Desktop atau OneDrive, tambahkan jalur akar yang diizinkan pada variabel lingkungan `VERIFAT_ALLOWED_SYNC_ROOTS` (dipisahkan titik koma `;` di Windows atau `:` di Linux).
3. Buat subfolder per unit (misalnya `state/sync_inbox/bu_01_fnb/`) dan letakkan berkas `.xlsx` atau `.csv` dengan struktur kolom yang sama seperti Bab `02`.

### B. Pengaktifan pada `veriFAT Web`
1. Buka panel **Sumber Data** untuk unit bisnis target, lalu pilih mode **Folder Sinkronisasi Lokal** (`local_folder_sync`).
2. Isi **Jalur Folder/Berkas** relatif di bawah akar izin (misalnya `bu_01_fnb`) dan pilih **Jenis Data** (`Kas Harian` atau `Neraca Saldo`).
3. Klik **Simpan Pengaturan**, klik **Uji Jalur**, lalu klik **Tarik Sekarang**.
4. Sistem menghitung hash SHA-256 berkas terbaru pada setiap siklus; berkas yang belum berubah akan dilewati otomatis (`skipped`) sehingga tidak terjadi duplikasi.

---

## `04` Penjadwal Otomatis Berbasis WIB

Penjadwal latar belakang (`WibAutomationScheduler`) berjalan otomatis pada zona waktu `Asia/Jakarta` (WIB) dan dapat dikendalikan melalui halaman **Admin** tab **Pengingat**:

- **Pengingat Harian (5 Aturan):** berjalan mengikuti jam `schedule_wib` tiap aturan (`ap_due_urgent`, `ar_due_urgent`, `cash_floor_warning`, `spend_price_spike`, `daily_digest`) pada jendela tepat waktu 5 menit dan dilindungi anti-duplikat harian (`alert_dispatch_logs`).
- **Ringkasan Mingguan:** bawaan setiap **Senin pukul 08:00 WIB**, mengirim rekap kas mingguan dan posisi tagihan ke Lonceng Web dan WhatsApp.
- **Ringkasan Bulanan:** bawaan setiap **tanggal 1 pukul 08:30 WIB**, hanya berjalan untuk periode yang sudah memiliki arsip sah pada tabel `publications`. Pengiriman WhatsApp direksi tetap mengikuti pagar `VERIFAT_BOARD_DELIVERY_ENABLED`.
- **Uji Kapan Saja:** gunakan tombol **Jalankan Sekarang** pada halaman Admin (dengan opsi *Dry-Run* untuk pratinjau aman tanpa mengirim pesan keluar).

---

## `05` Menonaktifkan Tugas Pilot Lama Windows (Opsional)

Jika pada komputer Windows sebelumnya terpasang tugas pilot lama `veriFAT-Bot-Pilot-LiveAutoStart` yang menjalankan `verifat-bot/tools/Start-WhatsAppPilot.ps1`, nonaktifkan tugas tersebut agar tidak bentrok dengan `veriFAT Web`:

```powershell
Disable-ScheduledTask -TaskName "veriFAT-Bot-Pilot-LiveAutoStart"
```

Untuk memeriksa status tugas setelah dinonaktifkan:

```powershell
Get-ScheduledTask -TaskName "veriFAT-Bot-Pilot-LiveAutoStart" | Select-Object TaskName, State
```
