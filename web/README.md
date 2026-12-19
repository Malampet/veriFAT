# Panduan Operasional veriFAT Web

**Status:** `approved`

veriFAT Web adalah aplikasi web privat untuk memantau kas harian dan tagihan belum dibayar, mengelola kertas kerja analis serta tutup buku 5 Laporan FAT, menjalankan simulasi terisolasi, dan menerbitkan arsip laporan direksi yang bersifat tetap (*immutable*).

## Arsitektur Ringkas

- **Antarmuka:** Vite + TypeScript + HTML/CSS pada `web/frontend/` (hasil bangun statis di `web/frontend/dist/`).
- **Layanan API:** FastAPI + Pydantic v2 pada `web/backend/` dengan kontrak tunggal OpenAPI 3.1 di [web/contracts/openapi.yaml](contracts/openapi.yaml).
- **Basis Data Analitik:** DuckDB lokal di `state/analytics/verifat_history.duckdb` sebagai sumber angka 5 FAT, pembanding lintas periode, konsolidasi grup, kas mingguan, dan belanja/AP melalui modul deterministik `engine/` dan `auditor/`.
- **Basis Data Operasional:** PostgreSQL 16 *self-hosted* via Docker (`web/infra/docker-compose.yml`, terikat khusus ke `127.0.0.1`) untuk akun operator, RBAC per perusahaan dan unit bisnis, sesi token privat, draf berversi (`revision`), koreksi saldo resmi teraudit, hasil pemeriksaan, kunci idempotensi, dan arsip terbitan *immutable* (`publications`).

## 1. Menyiapkan Lingkungan Python dan PostgreSQL Lokal

Jalankan seluruh perintah dari akar repositori (`d:\Project\SOT_veriFAT_2`).

### Lingkungan Python

```powershell
py -3.12 -m venv "$env:USERPROFILE\.verifat-web"
$pythonVerifat = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $pythonVerifat -m pip install -r web/backend/requirements.txt
```

### Menyalakan PostgreSQL 16 dan Menjalankan Migrasi

1. Salin `web/infra/.env.example` menjadi `web/infra/.env`, lalu ubah `VERIFAT_PG_PASSWORD`, `VERIFAT_PG_DSN`, dan `VERIFAT_SESSION_SECRET` menggunakan nilai rahasia yang kuat.
2. Nyalakan layanan PostgreSQL lokal dan jalankan migrasi skema operasional:

```powershell
docker compose -f web/infra/docker-compose.yml --env-file web/infra/.env up -d
$env:VERIFAT_PG_DSN = "postgresql://verifat_app:<sandi_anda>@127.0.0.1:5432/verifat_web"
& $pythonVerifat -c "from web.backend.db import apply_migrations; print(apply_migrations())"
```

## 2. Membangkitkan Dataset 12 Bulan 2026 dan Validasi Kontrak

Konfigurasi 3 unit bisnis (`bu_01_fnb`, `bu_02_retail`, `bu_03_services`) dan konsolidasi grup (`induk_group_01`) berada pada `config/entities/` dan `config/group/`.

```powershell
& $pythonVerifat tools/validate_phase1_contracts.py
& $pythonVerifat -m web.backend.tools.seed_2026_jan_sep
```

Skrip pembangkit deterministik mengisi `state/analytics/verifat_history.duckdb` secara lengkap untuk 12 bulan (`2026-01` sampai `2026-12`) dengan seluruh 6 *tie-out* bernilai selisih `Rp 0.00`, eliminasi antarunit berstatus `matched`, serta artefak histori penuh pada `state/analytics/`.

## 3. Membuat Akun Operator di PostgreSQL

Tambahkan operator sesuai cakupan unit dan hak akses (`read`, `edit`, `approve`, `run`, `publish`). Tambahkan opsi `--group` apabila operator berwenang mengakses konsolidasi grup.

```powershell
& $pythonVerifat -m web.backend.services.auth create-user `
  --username direktur_keuangan `
  --full-name "Direktur Keuangan" `
  --company induk_group_01 `
  --entities bu_01_fnb bu_02_retail bu_03_services `
  --permissions read edit approve run publish `
  --group

& $pythonVerifat -m web.backend.services.auth create-user `
  --username analis_fnb `
  --full-name "Analis Unit Kuliner" `
  --company induk_group_01 `
  --entities bu_01_fnb `
  --permissions read edit run
```

## 4. Menyalakan Paket Terpadu (PostgreSQL, GoWA, dan Server Web)

Gunakan satu skrip operasional terpadu agar PostgreSQL, gateway WhatsApp GoWA (`veriFAT-bot`), dan server `veriFAT Web` selalu menyala bersamaan dengan konfigurasi dari `web/infra/.env`:

```powershell
npm --prefix web/frontend install
npm --prefix web/frontend run build
.\web\infra\start-verifat.ps1
```

Gunakan parameter `-Background` untuk menjalankan server di latar belakang (log tersimpan di `state/verifat-web.log` dan `state/verifat-web.err.log`), lalu periksa `http://127.0.0.1:8770/api/v1/health` untuk memantau status PostgreSQL, DuckDB, dan `whatsapp_bot`.

Untuk menghentikan server web gunakan:

```powershell
.\web\infra\stop-verifat.ps1
```

Tambahkan `-StopDocker` apabila ingin turut menghentikan kontainer `postgres` dan `gowa`.

Buka `http://127.0.0.1:8770` pada peramban dan masuk menggunakan nama pengguna serta kata sandi operator. Status koneksi gateway WhatsApp dapat dipantau langsung dari menu Admin pada tab **Pengingat & WA**.

## 5. Tiga Ruang Kerja Utama

1. **Monitoring Harian dan Tagihan Belum Dibayar:** Menampilkan kas likuid terkini, lantai kas 14 hari, ketahanan kas (*runway*), arus kas harian dan mingguan dengan filter tanggal sepanjang Januari sampai Desember 2026, serta rincian tagihan pemasok (total terbuka, lewat tempo, jatuh tempo 7 hari, dan pencarian).
2. **Analis dan Tutup Buku:** Memuat 5 Laporan FAT (Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, dan Pajak) dengan pewarnaan khusus kolom pembanding (*versus*), tabel pendukung Analyst, catatan per pos dan catatan umum, usulan koreksi saldo unit bulanan dengan pengesahan atomik 6 *tie-out*, simulasi *What-If* unit dan portofolio grup berlabel `Simulasi`, serta pemeriksaan prasyarat siklus dan kurasi 4 kandidat temuan (1 sampai 3 terpilih).
3. **Laporan Resmi Direksi dan Arsip:** Menampilkan edisi terbitan *immutable* beserta bukti verifikasi, tanda `Periksa kembali` bila terdapat koreksi baru, cetak A4 saat preferensi PDF aktif, dan susunan 6 bab utama:
   - Bab 1: Ringkasan Eksekutif dan KPI Utama (termasuk Ringkasan Grup pada mode konsolidasi)
   - Bab 2: Laba Rugi dan Grafik Aliran Laba
   - Bab 3: Arus Kas dan Ketahanan Likuiditas
   - Bab 4: Proyeksi Kas 6 Bulan ke Depan
   - Bab 5: Neraca dan Komparasi 3 Periode
   - Bab 6: Pajak, Temuan Terpilih, dan Bukti Verifikasi

## 6. Pengujian Otomatis dan Verifikasi Paritas

Jalankan seluruh pengujian berikut dari akar repositori (pastikan `VERIFAT_PG_TEST_DSN` diarahkan ke basis data uji PostgreSQL 16 terisolasi agar data operasional tidak terhapus):

```powershell
$env:VERIFAT_PG_TEST_DSN = "postgresql://verifat_app:<sandi_uji>@127.0.0.1:15432/verifat_web"
& $pythonVerifat -m pytest web/backend/tests -v
npm --prefix web/frontend test
npm --prefix web/frontend run test:e2e
```

Acuan tambahan:
- Pusat 4 Dokumen SOT (`PRD`, `DESIGN_SYSTEM`, `ARCHITECTURE`, `AGENTS`): [docs/sot/README.md](../docs/sot/README.md)
- Kontrak API OpenAPI 3.1: [web/contracts/openapi.yaml](contracts/openapi.yaml)
- Piagam operasional inti: [AGENTS.md](../AGENTS.md)
