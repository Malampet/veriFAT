# `SOT_veriFAT_2`: Panduan Pengaturan, Sumber Data, dan Tupoksi Agen `veriFAT`

**Status:** `approved`  
**Pusat 4 Dokumen SOT:** [docs/sot/README.md](docs/sot/README.md) (`PRD.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `AGENTS.md`)  
**Piagam Agen & Aturan Kerja:** [AGENTS.md](AGENTS.md)  
**Indeks 14 *Skill* Mandiri:** [agent/skills/INDEX.md](agent/skills/INDEX.md)  
**Panduan Web Terperinci:** [web/README.md](web/README.md)  
**Panduan Sumber Data Live & Penjadwal WIB:** [docs/sot/PANDUAN_SUMBER_DATA_LIVE.md](docs/sot/PANDUAN_SUMBER_DATA_LIVE.md)  
**Blueprint Internal:** [verifat_architecture_blueprint.html](verifat_architecture_blueprint.html) | **Blueprint Publik:** [verifat_blueprint_publik.html](verifat_blueprint_publik.html)

---

## 1. Status Paket Produksi Bersih vs Mode Demo

Repositori GitHub ini disiapkan dalam kondisi produksi bersih:

- **Kosong dari data operasional dan rahasia:** `config/entities/` serta `config/group/` hanya berisi `.gitkeep`. Seluruh berkas `.env`, `*.duckdb`, `*.duckdb.wal`, `state/`, `reports/`, dan sesi login WhatsApp (`whatsapp_gateway/storages/`) dikecualikan melalui `.gitignore`.
- **Terisolasi untuk pengujian dan demo:** folder `fixtures/demo/config/` dan skrip pembangkit `web/backend/tools/seed_2026_jan_sep.py` hanya dipakai oleh pengujian otomatis (`pytest`) atau saat operator secara eksplisit mengaktifkan `VERIFAT_CONFIG_PROFILE=demo` dan `VERIFAT_DEMO_MODE=true`.
- **Seluruh 14 *skill* tersimpan lokal di repo:** seluruh *skill* utama maupun *skill* pendukung (`llm-security`, `chief-of-staff`, `humanizer-indonesia`) sudah berada di `agent/skills/` sehingga proyek dapat langsung dipakai tanpa dependensi folder eksternal.

---

## 2. Tata Cara Setting `veriFAT` dari Nol sampai Aktif

### A. Prasyarat
- Python `3.12`
- Node.js `20+` dan `npm`
- Docker Desktop (untuk PostgreSQL 16 dan gateway WhatsApp GoWA)

### B. Menyiapkan Lingkungan Python dan Frontend

Jalankan seluruh perintah dari akar repositori (`SOT_veriFAT_2`).

```powershell
py -3.12 -m venv "$env:USERPROFILE\.verifat-web"
$py = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $py -m pip install -r web/backend/requirements.txt

npm.cmd --prefix web/frontend install
npm.cmd --prefix web/frontend run build
```

### C. Menyiapkan Konfigurasi Rahasia (`.env`)

Salin `web/infra/.env.example` menjadi `web/infra/.env`, lalu isi minimal nilai berikut dengan kunci kuat:

- `VERIFAT_PG_PASSWORD` dan `VERIFAT_PG_DSN` (arah basis data PostgreSQL 16 lokal `verifat_web`)
- `VERIFAT_SESSION_SECRET` (kunci tanda tangan sesi login Web)
- `VERIFAT_OAUTH_ENCRYPTION_KEY` (kunci enkripsi Fernet untuk nomor WA, kunci API LLM, token OAuth ERP, dan kredensial spreadsheet daring privat)
- `GOWA_WEBHOOK_SECRET`, `GOWA_BASIC_AUTH_USER`, `GOWA_BASIC_AUTH_PASSWORD` (untuk gateway WhatsApp GoWA)
- `GEMINI_API_KEY` (opsional jika menggunakan Google AI Studio sebagai penyedia LLM; dapat juga diatur dari halaman Admin)
- `VERIFAT_BOARD_DELIVERY_ENABLED=0` (biarkan `0` sampai siap mengirim laporan direksi ke WhatsApp)

### D. Menyalakan PostgreSQL 16, GoWA, dan Menerapkan 12 Migrasi

```powershell
docker compose -f web/infra/docker-compose.yml --env-file web/infra/.env up -d
$env:VERIFAT_PG_DSN = "postgresql://verifat_app:<sandi_anda>@127.0.0.1:5432/verifat_web"
& $py -c "from web.backend.db import apply_migrations; print(apply_migrations())"
```

### E. Inisialisasi Perusahaan Baru (Tanpa Data Dummy)

1. Nyalakan paket terpadu (`PostgreSQL`, `GoWA`, dan `veriFAT Web`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\start-verifat.ps1
```

2. Buka `http://127.0.0.1:8770` pada peramban, lalu selesaikan formulir **Onboarding Perusahaan Baru** (atau kirim `POST /api/v1/onboarding/bootstrap`). Langkah ini otomatis membuat `company_profiles`, konfigurasi bersih `config/entities/<entity_id>/` dan `config/group/`, struktur `dim_entity` DuckDB, serta akun Admin pertama.
3. Periksa status operasional layanan melalui `http://127.0.0.1:8770/api/v1/health` (`postgres: "ok"`, `duckdb: "ok"`, `whatsapp_bot.status: "active"`).
4. Masuk ke halaman **Admin** untuk:
   - Menambahkan operator dan matriks hak akses per entitas (`Operator & Hak Akses`).
   - Menambahkan unit bisnis atau cabang 3 tingkat (`Entitas Bisnis`, 10 sektor baku).
   - Mengatur urutan penyedia LLM `Utama -> Cadangan -> Deterministik` (`Konfigurasi LLM`).
   - Menautkan nomor WhatsApp operator, mengatur 5 aturan pengingat WIB, dan memantau gateway GoWA (`Pengingat & WA`).
5. Untuk menghentikan server web gunakan `web\infra\stop-verifat.ps1` (tambahkan `-StopDocker` untuk ikut menghentikan kontainer).

### F. Pembaruan Aman dari Repositori

Saat menarik pembaruan baru dari GitHub tanpa menghilangkan data PostgreSQL, DuckDB, berkas `.env`, maupun konfigurasi perusahaan di `config/entities/` dan `config/group/`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\update-verifat.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\start-verifat.ps1
```

---

## 3. Prosedur Menambah dan Menyinkronkan Data Perusahaan

Seluruh data masuk melewati gerbang validasi `Decimal`, pemeriksaan duplikasi `SHA-256`, dan pemetaan bagan akun (`GRP-*`). Neraca saldo selalu masuk ke antrean `preview` agar disetujui manual (`approve`) sebelum mengubah angka laporan resmi.

### Jalur 1: Unggah Spreadsheet Manual (`CSV` atau `.xlsx`)
1. Buka ruang **Anggaran & Prakiraan**, pilih unit bisnis sasaran, lalu buka panel **Sumber Data**.
2. Unggah berkas `.csv` atau `.xlsx` (tab neraca saldo dengan kolom `period_id`, `local_account_code`, `local_account_name`, serta `amount` atau pasangan `debit`/`credit`).
3. Jalankan pratinjau (`POST /api/v1/sources/{company_id}/{entity_id}/upload-preview`), perbaiki pemetaan akun yang belum terpetakan ke kode `GRP-*`, lalu sahkan melalui `upload-commit/{batch_id}` dengan izin `approve`.

### Jalur 2: Spreadsheet Live (`google_sheets_live` dan `local_folder_sync`)
- **Google Sheets Privat (`google_sheets_live`):** Gunakan kredensial *Service Account* JSON (disimpan terenkripsi Fernet di PostgreSQL atau lewat `VERIFAT_GSHEETS_SA_JSON_PATH`), bagikan spreadsheet sebagai **Viewer** ke alamat `client_email` *Service Account*, lalu isi tautan spreadsheet dan rentang tab pada panel **Sumber Data**.
- **Folder Sinkronisasi Lokal (`local_folder_sync`):** Arahkan ke subfolder di bawah `state/sync_inbox` (atau daftar akar yang diizinkan di `VERIFAT_ALLOWED_SYNC_ROOTS`) agar berkas `.xlsx`/`.csv` dari Google Drive Desktop atau OneDrive dipantau otomatis berdasarkan hash `SHA-256`.
- Prosedur kolom dan penjadwal lengkap tersedia di [docs/sot/PANDUAN_SUMBER_DATA_LIVE.md](docs/sot/PANDUAN_SUMBER_DATA_LIVE.md).

### Jalur 3: API ERP OAuth 2.0 (`Accurate Online` dan `Mekari Jurnal`)
1. Isi kredensial aplikasi OAuth perusahaan di `web/infra/.env`:
   - Accurate Online: `VERIFAT_ACCURATE_CLIENT_ID`, `VERIFAT_ACCURATE_CLIENT_SECRET` (opsional `VERIFAT_ACCURATE_API_BASE`).
   - Mekari Jurnal: `VERIFAT_JURNAL_CLIENT_ID`, `VERIFAT_JURNAL_CLIENT_SECRET` (opsional `VERIFAT_JURNAL_API_BASE`).
2. Hubungkan unit bisnis melalui panel **Sumber Data** (alur `POST /oauth/{provider}/start` -> otorisasi ERP -> `POST /oauth/{provider}/complete`). Token produksi (`access_token`, `refresh_token`, dan `X-Session-ID` untuk Accurate) disimpan terenkripsi Fernet di tabel PostgreSQL `erp_oauth_tokens` dan langsung dipakai oleh konektor mode `live` tanpa perlu menyalin token ke `.env`.
3. Tarik bagan akun (`action: "fetch_coa"`) untuk memeriksa pemetaan akun lokal ke `GRP-*`, lalu tarik neraca saldo (`action: "fetch_trial_balance"`).
4. Hasil penarikan otomatis tersimpan sebagai batch berstatus `preview`. Tinjau dan sahkan melalui `upload-commit/{batch_id}` dengan izin `approve`.
5. Saat penjadwal otomatis WIB aktif, sistem menarik neraca saldo periode bulan WIB berjalan (`YYYY-MM`) ke antrean `preview` secara berkala tanpa pernah melakukan *auto-commit* ke DuckDB.

---

## 4. Arsitektur 3 Agen Utama: Tupoksi, *Do & Don't*, dan *Skill*

Pada setiap perusahaan atau proyek baru, alur runtime selalu berjalan satu arah dan dipimpin oleh **`agent-orchestra`**:

```text
Pengguna (WhatsApp / Web /api/v1/bot/command)
  -> 1. agent-orchestra  (nahkoda percakapan, keamanan OWASP, memori, kendali terpandu)
  -> 2. agent-finance    (verifikator angka, RBAC, PII fail-closed, eliminasi grup, Gerbang Konfirmasi)
  -> 3. verifat-bot Core / fpa-reporting-agent (hitung Decimal, Laporan Resmi 6 bab, analisis lanjutan)
  -> Auditor SHA-256 & Keluaran Resmi (Web, PDF A4, Excel 6 lembar, WhatsApp)
```

### A. Tiga Agen Utama *Runtime* (dan *Ephemeral Worker*)

| Agen *Runtime* | Tupoksi Utama | Wajib Dilakukan (*Do*) | Dilarang (*Don't*) | *Skill* Lokal di `agent/skills/` |
| :--- | :--- | :--- | :--- | :--- |
| **`agent-orchestra`** | Otomatis menjadi **nahkoda** setiap percakapan dan perintah operasional Web (`/api/v1/bot/command`) maupun WhatsApp (`/api/v1/bot/whatsapp/*`). Mengatur maksud 2 lapis, memori 3 sampai 5 giliran per `(user_id, company_id)`, keamanan OWASP, dan penyeragaman keluaran. | Arahkan setiap permintaan melewati `agent-finance`. Izinkan perintah baca (`source_status`, `close_status`) dan penyiapan (`trigger_sync` ke `preview`) sesuai RBAC. Tolak mutasi permanen via chat dengan `guarded_mutation_notice`. | Dilarang menghitung ulang angka keuangan di prompt/LLM. Dilarang mencampur memori lintas pengguna/perusahaan. Dilarang mengeksekusi `commit`, `approve`, `publish`, atau ubah Admin/RBAC/API key langsung dari percakapan. | `verifat-orchestra-router`, `verifat-output-standardizer`, `verifat-session-memory-guard`, `verifat-consistency-eval`, `llm-security`, `chief-of-staff` |
| **`agent-finance`** | **Memastikan dan mengontrol kebenaran angka** serta kepatuhan akses: pemeriksaan RBAC per `company_id`/`entity_id`, penjagaan PII (*fail-closed*), cek kesehatan data/COA, eliminasi transaksi antarunit grup, dan Gerbang Promosi Perubahan. | Periksa izin (`read`/`edit`/`approve`/`run`/`publish`) sebelum data dibuka atau sinkronisasi dijalankan. Blokir penerbitan jika `consolidation_status == "blocked_mismatch"`. Wajibkan 6 *tie-out* `Rp 0` dan konfirmasi manusia sebelum mutasi permanen. | Dilarang meloloskan PII mentah atau kredensial. Dilarang mengizinkan tulis pada Mode Demo (`HTTP 403`). Dilarang menerbitkan perubahan konfigurasi permanen tanpa lolos uji otomatis dan persetujuan direksi. | `finance-supervisor-core`, `group-consolidation-core`, `verifat-continuous-learning`, `verifat-strategic-compact` |
| **`verifat-bot Core` / `fpa-reporting-agent`** | **Membuat laporan resmi dan analisis lanjutan**: menyusun Laporan Resmi 6 bab terkunci permanen, ekspor PDF A4 & Excel `.xlsx` 6 lembar, Kartu Ringkasan Konteks, 4 Kurasi Temuan, *Drill-Down* `Rp 0`, 9 metode Anggaran/Prakiraan, Simulasi *What-If*, dan 5 aturan pengingat AP/AR/Kas. | Gunakan lapisan Python `Decimal` deterministik dan data aktual DuckDB (`n.a.` jika kosong). Validasi setiap digit narasi terhadap JSON sumber (`SHA-256`) dan rapikan bahasa dengan `humanizer-indonesia`. | Dilarang mengarang angka atau memakai faktor *proxy* statis. Dilarang mengubah/menghapus arsip `publications`. Dilarang melapor SPT otomatis ke otoritas pajak atau mengirim pipa `|`, *em/en dash*, serta emoji ke WhatsApp. | `fpa-reporting-core`, `fpa-analytical-forecasting-core`, `verifat-iterative-retrieval`, `humanizer-indonesia` |
| ***Ephemeral Worker* (per `entity_id`)** | Pekerja terisolasi sekali pakai saat memproses multi-entitas agar profil sektor, pendorong, dan buku besar tidak tercampur lintas unit. | Ikuti *skill* yang didelegasikan `agent-finance` secara satu arah (DAG). | Dilarang membaca atau menulis konteks milik `entity_id` lain di luar penugasan. | Mengikuti delegasi `agent-finance` |

### B. Tim Agen Pengembang (Di Luar *Runtime* Produk)

| Peran | Kepemilikan Berkas & Tanggung Jawab |
| :--- | :--- |
| **Orchestrator `verifat-web`** | `docs/sot/`, `AGENTS.md`, `README.md`, persetujuan `web/contracts/openapi.yaml`, dan tinjauan lintas peran. |
| **`agent-frontend`** | `web/frontend/` (`prototypes/`, `src/`, uji format dan Playwright 3 ukuran layar). |
| **`agent-backend`** | `web/backend/` (termasuk `services/bot_ai/`), `web/infra/`, `web/contracts/openapi.yaml`, `db/schema_verifat_history.sql`, dan `tests/bot_ai/`. |

---

## 5. Daftar Perintah Verifikasi Wajib

```powershell
$py = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $py tools/validate_phase1_contracts.py
& $py -m ruff check web/backend tests/bot_ai tests/test_package_integrity.py
& $py -m pytest tests/test_package_integrity.py -v
& $py -m pytest tests/bot_ai/ -v
npm.cmd --prefix web/frontend run typecheck
npm.cmd --prefix web/frontend run build
npm.cmd --prefix web/frontend test
```

Catatan: saat menjalankan `pytest web/backend/tests`, arahkan `VERIFAT_PG_TEST_DSN` ke basis data uji PostgreSQL 16 terisolasi (`verifat_web_test`) agar data operasional `verifat_web` tidak pernah terganggu.
