# Panduan Operasional veriFAT Web

**Status:** `approved`  
**Panduan Utama Repo & Tupoksi Agen:** [README.md](../README.md)  
**Panduan Sumber Data Live (Google Sheets Privat & Folder Lokal):** [PANDUAN_SUMBER_DATA_LIVE.md](../docs/sot/PANDUAN_SUMBER_DATA_LIVE.md)

veriFAT Web adalah aplikasi web privat untuk memantau kas harian dan tagihan belum dibayar, menyusun anggaran dan prakiraan, mengelola kertas kerja analis serta tutup buku 5 Laporan FAT, menjalankan simulasi terisolasi, dan menerbitkan arsip laporan direksi yang bersifat tetap (*immutable*).

## Arsitektur Ringkas

- **Antarmuka:** Vite + TypeScript + HTML/CSS pada `web/frontend/` (hasil bangun statis di `web/frontend/dist/`).
- **Layanan API:** FastAPI + Pydantic v2 pada `web/backend/` dengan kontrak tunggal OpenAPI 3.1 di [web/contracts/openapi.yaml](contracts/openapi.yaml).
- **Kendali Terpandu 3 Agen Runtime:** `web/backend/services/bot_ai/` (`agent-orchestra` lewat WhatsApp `/api/v1/bot/whatsapp/*` -> `agent-finance` -> `verifat-bot Core`).
- **Basis Data Analitik:** DuckDB lokal di `state/analytics/verifat_history.duckdb` dengan kunci tulis serial `_FairRWLock`.
- **Basis Data Operasional:** PostgreSQL 16 *self-hosted* via Docker (`web/infra/docker-compose.yml`, 12 migrasi `001` sampai `012`).

## 1. Menyiapkan Lingkungan Python dan PostgreSQL Lokal

Jalankan seluruh perintah dari akar repositori (`SOT_veriFAT_2`).

```powershell
py -3.12 -m venv "$env:USERPROFILE\.verifat-web"
$pythonVerifat = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $pythonVerifat -m pip install -r web/backend/requirements.txt
```

Salin `web/infra/.env.example` menjadi `web/infra/.env`, isi rahasia yang kuat (`VERIFAT_PG_PASSWORD`, `VERIFAT_PG_DSN`, `VERIFAT_SESSION_SECRET`, `VERIFAT_OAUTH_ENCRYPTION_KEY`, `GOWA_BASIC_AUTH_USER`, `GOWA_BASIC_AUTH_PASSWORD`), lalu jalankan PostgreSQL, GoWA, dan migrasi:

```powershell
docker compose -f web/infra/docker-compose.yml --env-file web/infra/.env up -d
$env:VERIFAT_PG_DSN = "postgresql://verifat_app:<sandi_anda>@127.0.0.1:5432/verifat_web"
& $pythonVerifat -c "from web.backend.db import apply_migrations; print(apply_migrations())"
```

## 2. Jalur Produksi Bersih (Perusahaan Baru, Tanpa Data Dummy)

Repositori utama menjaga `config/entities/` dan `config/group/` tetap bersih. Untuk memulai perusahaan baru:

1. Nyalakan paket terpadu (`PostgreSQL`, `GoWA`, dan `veriFAT Web`):

```powershell
npm.cmd --prefix web/frontend install
npm.cmd --prefix web/frontend run build
powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\start-verifat.ps1
```

2. Buka `http://127.0.0.1:8770`, lalu lakukan inisialisasi perusahaan pertama melalui layar **Onboarding** (memanggil `POST /api/v1/onboarding/bootstrap`).
3. Tambahkan data transaksi aktual melalui panel **Sumber Data** di ruang **Anggaran & Prakiraan**:
   - **Unggah Manual (`CSV`/`.xlsx`):** `upload-preview` -> pemetaan akun `GRP-*` -> `upload-commit/{batch_id}`.
   - **Spreadsheet Live (`google_sheets_live` / `local_folder_sync`):** ikuti [PANDUAN_SUMBER_DATA_LIVE.md](../docs/sot/PANDUAN_SUMBER_DATA_LIVE.md).
   - **API ERP OAuth 2.0 (`Accurate Online` / `Mekari Jurnal`):** isi `VERIFAT_ACCURATE_CLIENT_ID` & `SECRET` (atau `VERIFAT_JURNAL_*`) di `web/infra/.env`, jalankan otorisasi melalui panel **Sumber Data** (`oauth/start` -> `oauth/complete`), lalu tarik `fetch_coa` dan `fetch_trial_balance` ke antrean `preview`. Token produksi disimpan terenkripsi Fernet di tabel `erp_oauth_tokens` dan dipakai langsung oleh konektor mode `live` serta penjadwal otomatis WIB.

## 3. Jalur Mode Demo dan Pengujian (Terisolasi)

Konfigurasi contoh berada terisolasi di `fixtures/demo/config/` dan tidak aktif pada mode produksi. Untuk mencoba demo atau menjalankan rangkaian `pytest`:

```powershell
$env:VERIFAT_CONFIG_PROFILE = "demo"
$env:VERIFAT_DEMO_MODE = "true"
& $pythonVerifat tools/validate_phase1_contracts.py
& $pythonVerifat -m web.backend.tools.seed_2026_jan_sep
```

## 4. Pengelolaan Server Harian

- Menyalakan server web, PostgreSQL, dan GoWA: `powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\start-verifat.ps1`
- Memeriksa kesehatan layanan: `GET http://127.0.0.1:8770/api/v1/health`
- Menghentikan server web: `powershell -NoProfile -ExecutionPolicy Bypass -File web\infra\stop-verifat.ps1` (tambahkan `-StopDocker` untuk ikut menghentikan kontainer)
- Memicu perintah operasional terpandu lewat `agent-orchestra`: kanal WhatsApp (`/api/v1/bot/whatsapp/incoming`, `/api/v1/bot/whatsapp/gowa-webhook`) untuk memeriksa status sumber data, memicu sinkronisasi ke `preview` sesuai RBAC, memeriksa progres tutup buku, dan memblokir mutasi permanen tanpa konfirmasi Web

## 5. Pengujian Otomatis

Arahkan `VERIFAT_PG_TEST_DSN` ke basis data uji PostgreSQL 16 terisolasi (`verifat_web_test`):

```powershell
$env:VERIFAT_PG_TEST_DSN = "postgresql://verifat_app:<sandi_uji>@127.0.0.1:5432/verifat_web_test"
& $pythonVerifat -m pytest web/backend/tests -v
& $pythonVerifat -m pytest tests/bot_ai tests/test_package_integrity.py -v
npm.cmd --prefix web/frontend test
```

Acuan tambahan:
- Pusat 4 Dokumen SOT (`PRD`, `DESIGN_SYSTEM`, `ARCHITECTURE`, `AGENTS`): [docs/sot/README.md](../docs/sot/README.md)
- Kontrak API OpenAPI 3.1: [web/contracts/openapi.yaml](contracts/openapi.yaml)
- Indeks 14 *skill* mandiri: [agent/skills/INDEX.md](../agent/skills/INDEX.md)
