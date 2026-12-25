# AI Agent Instructions (`AGENTS.md`)

**Status:** `approved`  
**Repositori:** `SOT_veriFAT_2`  
**Pusat 4 Dokumen SOT:** [docs/sot/README.md](docs/sot/README.md) (`PRD.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `AGENTS.md`)  
**Indeks *Skill*:** [agent/skills/INDEX.md](agent/skills/INDEX.md)

---

## `01` Konteks Proyek

> **Baca dokumen rujukan. Pahami kontrak kode. Ubah secara terukur.**  
> `veriFAT` (`SOT_veriFAT_2`) dibangun di atas `FastAPI Core`, `DuckDB`, `PostgreSQL 16`, dan `Vite TypeScript`. Pisahkan tegas antara **agen *runtime* produk** dan **tim agen pengembang repositori**.

### A. Agen *Runtime* (`veriFAT Bot` & Pelaporan di Web dan WhatsApp)

| Agen *Runtime* | Peran | *Skill* Wajib |
| :--- | :--- | :--- |
| **`agent-orchestra`** | Otomatis menjadi nahkoda percakapan WhatsApp (`/api/v1/bot/whatsapp/*`): klasifikasi maksud 2 lapis, memori 3 sampai 5 giliran per `(user_id, company_id)`, keamanan OWASP, kendali terpandu sumber data/tutup buku, dan keluaran seragam antar-pengguna. | `verifat-orchestra-router`, `verifat-output-standardizer`, `verifat-session-memory-guard`, `verifat-consistency-eval`, `llm-security`, `chief-of-staff` |
| **`agent-finance`** | Memeriksa angka, RBAC per unit/perusahaan, PII (*fail-closed*), isolasi proses & pengingat per `entity_id`, cek kesehatan data, eliminasi grup, dan Gerbang Promosi. | `finance-supervisor-core`, `group-consolidation-core`, `verifat-continuous-learning`, `verifat-strategic-compact` |
| **`verifat-bot Core` / `fpa-reporting-agent`** | Menjalankan analitik `Decimal`, asisten web `Fiannce`, Laporan Resmi 6 bab terkunci permanen, 5 aturan pengingat AP/AR/Kas/Lonjakan, dan audit angka terhadap JSON sumber. | `fpa-analytical-forecasting-core`, `fpa-reporting-core`, `verifat-iterative-retrieval`, `humanizer-indonesia` |
| ***Ephemeral Worker* (per `entity_id`)** | Pekerja terisolasi sekali pakai per unit bisnis saat memproses multi-entitas agar parameter sektor, profil pendorong, dan data buku besar tidak bercampur lintas entitas. | Mengikuti *skill* yang didelegasikan `agent-finance` secara asiklik (DAG) |

### B. Tim Pengembang (Di Luar *Runtime*)

| Peran | Kepemilikan Folder & Berkas |
| :--- | :--- |
| **Orchestrator `verifat-web`** | `.agents/skills/verifat-web/SKILL.md`, `docs/sot/`, persetujuan `web/contracts/openapi.yaml`, dan tinjauan lintas peran. |
| **`agent-frontend`** | `web/frontend/` (`prototypes/`, `src/`, uji Playwright dan visual 3 layar). |
| **`agent-backend`** | `web/backend/` (termasuk `services/bot_ai/`), `web/infra/`, `web/contracts/openapi.yaml`, `db/schema_verifat_history.sql`, dan `tests/bot_ai/`. |

---

## `02` Peta Sumber Kebenaran (*Source of Truth*)

1. **[docs/sot/PRD.md](docs/sot/PRD.md):** Ringkasan produk, pengguna, 6 fitur inti, ruang lingkup, dan kriteria selesai.
2. **[docs/sot/DESIGN_SYSTEM.md](docs/sot/DESIGN_SYSTEM.md) / [DESIGN.md](DESIGN.md):** Palet Mercury, tipografi `Sora` + `Public Sans`, spasi, radius, komponen, *states*, responsif, dan cetak A4.
3. **[docs/sot/ARCHITECTURE.md](docs/sot/ARCHITECTURE.md) / [flow_app.html](flow_app.html):** Alur 4 tahap, *stack*, 14 migrasi PG16, 9 tabel DuckDB, 11 `engine/`, keamanan, dan *failure handling*.
4. **[web/contracts/openapi.yaml](web/contracts/openapi.yaml) & [agent/skills/INDEX.md](agent/skills/INDEX.md):** Kontrak API 1:1 dan 14 *skill* mandiri lokal untuk 3 agen utama.
5. **[README.md](README.md) & [docs/sot/PANDUAN_SUMBER_DATA_LIVE.md](docs/sot/PANDUAN_SUMBER_DATA_LIVE.md):** Tata cara pengaturan dari nol, SOP unggah manual/spreadsheet daring privat/OAuth ERP, serta ringkasan *Do & Don't* tiap agen.

---

## `03` Alur Kerja (6 Langkah, 8 Mode Kerja, dan Aktivasi Perusahaan Baru)

### Enam Langkah Kerja Agen
1. **`Inspect`:** Baca 4 dokumen di `docs/sot/`, `openapi.yaml`, dan konfigurasi entitas.
2. **`Plan`:** Tetapkan ruang lingkup, batas kepemilikan berkas satu penulis, dan rencana uji.
3. **`Implement`:** Ubah seminimal mungkin sesuai kontrak; pisahkan `prototypes/` dari `src/`.
4. **`Test`:** Jalankan uji otomatis backend, `bot_ai`, frontend, dan 6 cek *tie-out* `Rp 0`.
5. **`Review`:** Cek paritas OpenAPI 1:1, keamanan RBAC/PII/OWASP, dan bahasa EYD.
6. **`Document`:** Perbarui kontrak dan dokumen dengan menyajikan keadaan terbaru saja.

### Delapan Mode Kerja Resmi FAT (Asiklik DAG)
1. `MONTHLY_FPA_REPORTING`: Laporan Resmi Web 6 bab terkunci permanen (cetak PDF A4 & ekspor Excel `.xlsx` 6 lembar).
2. `MONTHLY_FPA_ANALYST`: Ruang Analis Web (`Kertas Kerja 5 FAT` 6 sub-tab inti dan `Tren Perubahan` Opsi 3, Tutup Buku 4 tahap, 4 Kurasi Temuan, *Drill-Down* `Rp 0`), serta `Simulasi What-If` di `Anggaran & Prakiraan`.
3. `GROUP_CONSOLIDATION`: Konsolidasi Grup Multi-Unit dan eliminasi antarunit.
4. `CASH_AND_TREASURY_ALERT`: Audit likuiditas, batas kas 14 hari, rekonsiliasi bank, dan pengingat AP/AR.
5. `SPEND_AND_AP_REVIEW`: Evaluasi lonjakan biaya (>5%) dan tagihan jatuh tempo.
6. `TAX_COMPLIANCE_PREP`: Estimasi cadangan kas pajak internal (tanpa lapor SPT otomatis).
7. `BOARD_DECISION_MEMO`: Memo direksi 5 bagian teraudit JSON Pointer dan `/humanizer-indonesia`.
8. `GOVERNANCE_AND_LEARNING_REVIEW`: Tinjauan *instinct* per `company_id` dan Gerbang Promosi Perubahan.

### Prosedur Aktivasi bagi Agen Baru pada Perusahaan Baru
1. Baca [README.md](README.md), [docs/sot/README.md](docs/sot/README.md), berkas ini, dan [agent/skills/INDEX.md](agent/skills/INDEX.md), lalu jalankan `pytest tests/test_package_integrity.py -v`.
2. Jalankan inisialisasi mandiri perusahaan baru melalui `POST /api/v1/onboarding/bootstrap` (atau salin templat dari `config/templates/` ke `config/entities/<entity_id>/` dan `config/group/`); data demo terisolasi pada `fixtures/demo/config/`.
3. Validasi seluruh konfigurasi menggunakan `python tools/validate_phase1_contracts.py`.
4. Inisialisasi DuckDB dari `db/schema_verifat_history.sql`, lalu pasok data aktual melalui unggah `CSV`/`.xlsx`, spreadsheet daring privat (`google_sheets_live`), folder sinkronisasi lokal (`local_folder_sync`), atau OAuth 2.0 ERP (`Accurate Online`/`Mekari Jurnal`) sesuai [docs/sot/PANDUAN_SUMBER_DATA_LIVE.md](docs/sot/PANDUAN_SUMBER_DATA_LIVE.md) dan [web/README.md](web/README.md).
5. Jalankan PostgreSQL 16, veriFAT Web, dan gateway WhatsApp sesuai `web/README.md` dan `web/infra/docker-compose.yml`.

---

## `04` Aturan Kerja (*Wajib vs Dilarang*)

| Wajib Dilakukan (*Do*) | Garis Merah Mutlak (*Avoid*) |
| :--- | :--- |
| Pakai komponen Mercury, `Decimal` Python, dan kontrak OpenAPI 3.1 yang ada. | Dilarang memakai angka *hardcoded* atau melewati 6 *tie-out* `Rp 0` pada Laporan Resmi, Ruang Analis, dan kartu WhatsApp. |
| Tegakkan audit angka ketat 100% pada Laporan Resmi, Ruang Analis, `context_summary`, dan kartu WhatsApp; untuk Bot Web (`investigation_graph`), wajibkan grounding alat DuckDB/PG serta beri penanda estimasi (*soft-flag*) pada angka simulasi atau turunan. | Dilarang menampilkan angka simulasi tanpa grounding alat atau menyamarkannya sebagai angka pembukuan resmi. |
| Warna hijau/merah khusus kolom *versus* (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`); pembanding aktual DuckDB (`period_comparison_policy`) tanpa proxy statis (`0,92x`), kosong tampil `"n.a."` atau `null`. | Dilarang mengubah atau menghapus arsip terbitan pada tabel `publications`. |
| Jalankan `engine.plan_cycle_production_sequence` (`cycle_dependency_policy`) dengan struktur siklus `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/` memakai nama bisnis lengkap (`entity_name`). | Dilarang menerbitkan konsolidasi jika `consolidation_status == "blocked_mismatch"`. |
| Bahasa Indonesia formal EYD, format vertikal WA, tanpa narasi riwayat perubahan, tahan kirim WA direksi saat `VERIFAT_BOARD_DELIVERY_ENABLED=0` (dikecualikan khusus permintaan persetujuan tiket `APR-XXXX` ke peninjau terdaftar). | Dilarang mengirim PII mentah, pipa `|`, emoji, atau tanda pisah panjang (*em/en dash*). |
| Tegakkan RBAC per unit/nomor WA dan batas satu penulis per berkas. | Dilarang membuka akses tulis di Mode Demo (`HTTP 403`) atau melapor SPT otomatis. |

---

## `05` Daftar Cek Validasi

- [ ] **Paket & Kontrak:** `pytest tests -v` dan `python tools/validate_phase1_contracts.py`.
- [ ] **Backend & Bot AI:** `ruff check web/backend`, `pytest web/backend/tests -v`, dan `pytest tests/bot_ai -v`.
- [ ] **Frontend Build:** `npm --prefix web/frontend run typecheck` dan `npm --prefix web/frontend run build`.
- [ ] **UI & E2E:** `npm --prefix web/frontend test` dan `npm --prefix web/frontend run test:e2e` (`1440x900`, `768x1024`, `390x844`).
- [ ] **Audit:** Paritas OpenAPI 1:1, 6 *tie-out* `Rp 0`, dan `auditor/analytics_auditor.py` bersih.

---

## `06` Protokol Penanganan Konflik

> **Identifikasi konflik sebelum berasumsi.** Cek dokumen, bandingkan dengan kode, lalu minta keputusan pengguna.

1. Periksa 4 dokumen inti pada `docs/sot/` (`PRD.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `AGENTS.md`).
2. Bandingkan dengan `web/contracts/openapi.yaml`, migrasi PostgreSQL, dan `db/schema_verifat_history.sql`.
3. Nyatakan konflik atau ketidakpastian secara singkat dan objektif.
4. Minta keputusan pengguna daripada menebak asumsi.

---

## `07` Definisi Selesai (*Definition of Done*)

| Pilar | Syarat |
| :--- | :--- |
| **Kebutuhan Terpenuhi** | Fitur sesuai `docs/sot/PRD.md`, 6 *tie-out* `Rp 0`, angka Web/PDF/Excel/WA identik. |
| **Terverifikasi** | Seluruh uji otomatis, keamanan RBAC/PII/OWASP, lint, dan tipe lulus penuh. |
| **Dokumen Mutakhir** | `openapi.yaml`, kontrak JSON, dan 4 dokumen di `docs/sot/` selaras dalam EYD tanpa riwayat perubahan. |
