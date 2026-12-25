# Architecture & Data (`ARCHITECTURE.md`)

**Status:** `approved`  
**Repositori:** `SOT_veriFAT_2`  
**Rujukan:** [flow_app.html](../../flow_app.html) | [web/contracts/openapi.yaml](../../web/contracts/openapi.yaml)

---

## `01` Gambaran Sistem

Data mengalir satu arah dari sumber masukan eksternal ke `DuckDB` dan `PostgreSQL 16`, diolah oleh satu layanan **FastAPI Core** (`11` modul `engine/` berbasis `Decimal` dan `3` agen *runtime*), lalu disajikan dengan angka identik ke `veriFAT Web` dan `WhatsApp`.

```mermaid
flowchart LR
  S["1. Sumber Data (Masukan)\nUnggah CSV / Excel (.xlsx)\nOAuth ERP (Accurate/Mekari)\nMutasi Bank & OCR WA"]
  D["2. Penyimpanan & Sync\nDuckDB 9 Tabel (_FairRWLock)\nPostgreSQL 16 (Migrasi 001-014)"]
  C["3. FastAPI Core\n11 Engine Decimal & Auditor\n3 Agen Runtime (bot_ai)\nDual-LLM + PII & llm-security"]
  O["4. Kanal Keluaran Resmi\nveriFAT Web (4+1 Ruang, Lonceng, PDF/Excel)\nWhatsApp (GoWA / Meta Cloud API)"]
  S --> D --> C --> O
```

| Tahap | Komponen Aktual (`SOT_veriFAT_2`) | Tugas Utama |
| :--- | :--- | :--- |
| **1. Sumber Data (Masukan)** | Unggah berkas `CSV` / Excel `.xlsx`, OAuth 2.0 `Accurate Online` & `Mekari Jurnal` (+ Sandbox), mutasi bank `CSV`/`MT940`, dan draf faktur OCR WA. | Memasok transaksi aktual, mutasi bank, dan tagihan ke lapisan pemetaan COA (`GRP-*`). |
| **2. Penyimpanan & Sync** | `DuckDB` (9 tabel + 2 *view*, antrean tulis serial `_FairRWLock`, `dim_entity` 3 tingkat) dan `PostgreSQL 16` (`pgvector/pgvector:pg16`, migrasi `001` sampai `014`). | DuckDB melayani baca analitik cepat bebas `SourceConflict`; PostgreSQL mengelola profil perusahaan, hierarki 3 tingkat, RBAC, sesi, notifikasi, koreksi, audit Admin, profil LLM multi-peran, memori 3 lapis, dokumen Hybrid RAG (`pgvector` HNSW + `tsvector`), jejak LLM (`steps_json`), tiket persetujuan HITL, deduplikasi webhook WA, dan arsip terkunci permanen. |
| **3. FastAPI Core** | 25 layanan backend, 11 modul `engine/` (`Decimal`), `auditor/`, `services/bot_ai/` (`agent-orchestra` -> `agent-finance` -> `verifat-bot Core`), Dual-LLM (Gemini, Ollama, Deterministik). | Menjalankan komputasi 5 FAT, konsolidasi grup, 5 aturan pengingat, audit `SHA-256`, dan pertahanan PII serta OWASP `llm-security`. |
| **4. Kanal Keluaran Resmi** | `veriFAT Web` (4 ruang kerja operasional dengan dropdown `Ruang Analis`: `Kertas Kerja 5 FAT` dan `Tren Perubahan` Opsi 3, Admin 4 sub-tab, Lonceng, Asisten Web **`Fiannce`**, PDF A4, Excel `.xlsx` 6 lembar laporan resmi dan 4 lembar suplemen tren) dan `WhatsApp` (`GoWA` / `Meta Cloud API`). | Menyajikan analisis, tren multi-periode, laporan resmi, notifikasi lonceng, dan tanya-jawab WA dari satu sumber angka yang sama. |

---

## `02` Susunan Teknologi (*Technology Stack*)

| Lapisan | Teknologi | Peran |
| :--- | :--- | :--- |
| **Frontend** | `Vite + TypeScript + CSS Modular` (`web/frontend/`) | Antarmuka Mercury 4+1 ruang kerja, Lonceng Notifikasi, grafik interaktif, cetak PDF A4 skala `1,00`. |
| **Backend API** | `FastAPI + Python 3.12 + Pydantic v2` (`web/backend/`) | Layanan `/api/v1/*` (termasuk `GET /api/v1/trends/earnings-supplement` dan ekspor `.xlsx` deterministik `Decimal`) terverifikasi 1:1 terhadap `web/contracts/openapi.yaml`. |
| **Engine & Audit** | `Decimal` Python (`engine/` 11 modul termasuk `fat_statements.py`, `auditor/`) | Hitung 5 FAT, konsolidasi, komparasi 3 siklus, 6 cek *tie-out* `Rp 0`, audit JSON Pointer, ekspor `.xlsx`. |
| **DB Analitik** | `DuckDB` lokal (`state/analytics/verifat_history.duckdb`) | 9 tabel + 2 *view* untuk kueri analitik cepat dengan kunci tulis serial `_FairRWLock`. |
| **DB Operasional** | `PostgreSQL 16` (`pgvector/pgvector:pg16`, migrasi `001` sampai `014`) | Profil perusahaan, hierarki 3 tingkat, akun `scrypt`, RBAC 5 izin, sesi, koreksi, arsip `publications` permanen, `admin_audit_logs`, `llm_provider_profiles`, memori 3 lapis, `company_knowledge_docs`, `company_knowledge_chunks` (`vector(768)` HNSW + `tsvector`), `llm_trace_logs` (`steps_json`), `approval_workflow_tickets`, `wa_webhook_dedup_events`, token Fernet, notifikasi, memori WA. |
| **AI & Suara** | `services/bot_ai/` (`orchestra.py`, `control_plane.py`, `core_analyzer.py`, `llm_provider.py`, `context_builder.py`, `prompts.py`, `semantic_layer.py`, `knowledge/rag_store.py`, `memory/store.py`, `observability/tracing.py`, `graphs/checkpointer.py`, `graphs/tools.py`, `graphs/investigation_graph.py`, `graphs/approval_graph.py`, `report_formatter.py`, `autonomous_formatter.py`, `security_guard.py`, `voice_queue.py`) | 3 agen *runtime*, perutean langsung kanal Web ke ReAct LangGraph (maks 5 iterasi, 10 alat `Decimal`, kamus semantik `config/semantic_metrics.yaml`, kalkulator `compute_financial_metrics`), auditor pembulatan ganda + rasio persen pecahan, memori 3 lapis dengan ringkasan 5 giliran bebas PII (`web:__thread__`), Hybrid RAG PG16 (`pgvector` HNSW + `tsvector` RRF dengan Pre-Retrieval RBAC di SQL), observabilitas per langkah `steps_json`, `evals/` 50 skenario + `benchmark_providers.py`, `approval_graph` HITL (`interrupt()`/`Command(resume=...)`, *maker-checker*, `FOR UPDATE`, *fail-closed staleness*, TTL 7 hari), pengecualian sempit balasan WA `SETUJU`/`TOLAK APR-XXXX`, pembatasan konkurensi *in-flight* (`HTTP 429`), deduplikasi webhook GoWA persisten, Dual-LLM + cadangan deterministik `Decimal`, dan antrean suara CPU. |
| **Transport WA** | `GowaTransport` & `MetaCloudApiTransport` | GoWA (1 sampai 20 pengguna internal) dan Meta Cloud API v21.0 (skala besar) via `VERIFAT_WA_TRANSPORT`. |
| **Deployment** | `Docker Multi-Stage` & `docker-compose.yml` (`web/infra/`) | Paket mandiri Node + Python 3.12, seed DuckDB, migrasi otomatis, dan `pgvector/pgvector:pg16` terikat `127.0.0.1`. |

---

## `03` Siklus Permintaan dan Alur Agen

1. **Klien (Web / WhatsApp):** Pengguna membuka ruang kerja Web atau mengirim pesan teks/suara WA.
2. **API & Keamanan (`FastAPI`):** Verifikasi sesi atau tautan WA, cek RBAC per `company_id`/`entity_id`, blokir tulis Mode Demo (`HTTP 403`), dan jalankan `security_guard.py`.
3. **3 Agen Runtime & Engine:** `agent-orchestra` (nahkoda kanal WhatsApp `/api/v1/bot/whatsapp/*`) menormalisasi maksud baku, memori 3 sampai 5 giliran, serta kendali terpandu (`source_status`, `trigger_sync` ke `preview`, `close_status`, `guarded_mutation_notice`), diteruskan ke `agent-finance` (cek angka, RBAC, PII, isolasi `entity_id`, eliminasi grup) dan `verifat-bot Core` (hitung `Decimal`, 5 aturan pengingat, 5 FAT).
4. **Basis Data:** Baca data terpetakan dari `DuckDB` (`_FairRWLock`) serta baca/tulis status operasional, notifikasi, dan arsip pada `PostgreSQL 16`.
5. **Auditor & Respons:** `analytics_auditor.py` mencocokkan setiap digit terhadap JSON sumber (`SHA-256`) dan aturan bahasa EYD, lalu mengirim hasil ke Web atau pesan vertikal WhatsApp.

### A. Alur Agen Pengembangan `veriFAT` (`Orchestrator`, `agent-backend`, `agent-frontend`)

```mermaid
flowchart LR
  subgraph ORCH["Orchestrator verifat-web"]
    O1["1. Terima & Kunci Lingkup\nBatas 1 Penulis / Berkas"]
    O2["6. Tinjau Lintas Peran\n& Rilis Produksi"]
  end
  subgraph BE["agent-backend (web/backend, bot_ai, PG16/DuckDB)"]
    B1["2. Kontrak OpenAPI 3.1\nContract-First"]
    B2["3. API, bot_ai & Uji\npytest + ruff"]
  end
  subgraph FE["agent-frontend (web/frontend)"]
    F1["4. Prototipe UI\nprototypes/ (PROTOTYPE)"]
    F2["5. Produksi Mercury\nsrc/ + Playwright 3 Layar"]
  end
  O1 --> B1 --> B2 --> O2
  B1 --> F1 --> F2 --> O2
```

### B. Alur Agen Runtime `veriFAT-Bot` (`agent-orchestra` -> `agent-finance` -> `verifat-bot Core`)

```mermaid
flowchart LR
  K["Klien Web & WA\nTeks & Suara"]
  subgraph RT["Zona Keamanan & 3 Agen Runtime"]
    A1["1. agent-orchestra\nIntent Baku, Memori 5 Giliran\nOWASP llm-security"]
    A2["2. agent-finance\nRBAC Unit/WA, PII Fail-Closed\nEliminasi Grup"]
    A3["3. verifat-bot Core\nDecimal 5 FAT, 5 Pengingat\nAuditor SHA-256"]
    A1 --> A2 --> A3
  end
  DB["DuckDB & PostgreSQL 16\n_FairRWLock & Arsip Tetap"]
  LLM["Dual-LLM & Fallback\nGemini | Ollama | Deterministik"]
  W["veriFAT Web\nKartu Konteks & Lonceng"]
  WA["WhatsApp\nPesan Vertikal Terikat RBAC"]
  K --> A1
  A3 <--> DB
  A3 <--> LLM
  A3 --> W
  A3 --> WA
```

---

## `04` Model Data Inti

### A. PostgreSQL 16 (Migrasi `001` sampai `014`)

| Migrasi | Tabel Utama | Fungsi |
| :--- | :--- | :--- |
| `001_init.sql` | `app_users`, `user_scopes`, `user_sessions`, `workspace_drafts`, `approved_corrections`, `verification_runs`, `publications`, `idempotency_keys` | Autentikasi `scrypt`, RBAC 5 izin (1 `app_users` -> banyak `user_scopes`), koreksi atomik, dan pemicu arsip `publications` permanen. |
| `002` & `003_planning_*` | `planning_scenarios`, `planning_versions`, `actuals_data_sources`, `coa_mapping_overrides`, `actuals_import_batches` | 9 metode Anggaran/Prakiraan, versi rencana permanen, dan pemetaan unggah berkas `CSV`/`XLSX`. |
| `004_bot_bridge_*` | `monitoring_invoice_drafts`, `publication_wa_dispatches` | Antrean draf faktur OCR WA dan log persetujuan kirim terbitan ke WA. |
| `005_admin_entities_*` | `entity_registry` (+ `app_users.is_demo`) | Registri entitas bisnis Admin dan penanda akun Demo Baca-Saja. |
| `006_erp_oauth_ar_*` | `erp_oauth_states`, `erp_oauth_tokens`, `monitoring_ar_invoices`, `bank_statement_lines`, `bank_recon_matches` | Token OAuth 2.0 Fernet, AR Aging 5 umur, dan rekonsiliasi mutasi bank. |
| `007_drilldown_close_*` | `journal_entry_lines`, `close_checklist_items` | Rincian jurnal *drill-down* `Rp 0` dan Daftar Periksa Tutup Buku 4 tahap. |
| `008_verifat_bot_*` | `user_wa_bindings`, `alert_rule_configs`, `web_notifications`, `wa_conversation_state`, `llm_provider_configs`, `alert_dispatch_logs` | Tautan WA ke RBAC, 5 aturan pengingat WIB, Lonceng Web, memori 5 giliran per `(user_id, company_id)`, konfigurasi Dual-LLM Fernet, dan log idempotensi harian. |
| `009_automation_scheduler_*` | `automation_scheduler_settings`, `automation_run_logs`, `live_source_credentials` | Pengaturan penjadwal otomatis berbasis WIB (harian, mingguan, bulanan), riwayat eksekusi, kredensial Fernet spreadsheet daring privat, serta perluasan `source_type` (`google_sheets_live`, `local_folder_sync`). |
| `010_entity_hierarchy_*` | `company_profiles`, perluasan `entity_registry` (`entity_level`, `parent_entity_id`, `reporting_scope`, `wa_aliases`, `erp_branch_code`) | Inisialisasi mandiri perusahaan baru pada paket produksi bersih (`config/` terpisah dari `fixtures/demo/config/`) dan dukungan hierarki 3 tingkat (`group`, `unit`, `branch`) dengan pewarisan RBAC ke bawah. |
| `011_wa_autonomous_*` | Perluasan `user_wa_bindings` (`recipient_role_profile`, `digest_daily_cash`, `digest_urgent_bills`, `digest_weekly_cash`, `digest_monthly_report`) | Pengaturan profil peran penerima dan 4 pilihan pesan otonom WhatsApp per pengguna pada panel Admin. |
| `012_admin_crud_and_audit.sql` | `admin_audit_logs`, `llm_provider_profiles`, serta kolom `archived_at` dan `archived_by` pada `app_users` dan `entity_registry` | Log audit Admin permanen (trigger tolak `UPDATE`/`DELETE`), profil penyedia LLM multi-peran (`primary`, `fallback`, `standby`), serta penanda arsip operator dan entitas. |
| `013_context_memory_and_langgraph.sql` | `company_context_entries`, `entity_context_notes`, `llm_trace_logs`, `approval_workflow_tickets`, `wa_webhook_dedup_events`, serta kolom `wa_conversation_state.entity_states_json` | Memori 3 lapis (konteks perusahaan, catatan unit, status percakapan terisolasi per kanal dan entitas), observabilitas serta kuota harian LLM, skema tiket persetujuan hibrida Web/WA, deduplikasi webhook WA persisten, dan perluasan kategori audit `company_context`. |
| `014_company_knowledge_hybrid_rag_and_trace_steps.sql` | `company_knowledge_docs`, `company_knowledge_chunks` (`search_tsv` GIN, `embedding` `vector(768)` HNSW, `embedding_vec`), ekstensi `pg_trgm` dan `vector`, serta kolom `llm_trace_logs.steps_json` | Kamus semantik dan Hybrid RAG (RRF) berpagar Pre-Retrieval RBAC di SQL, pelacakan langkah per iterasi ReAct (`steps_json`), dan perluasan kategori audit `company_knowledge`. |

### B. DuckDB Analitik (9 Tabel + 2 *View*) & Kontrak JSON
- **Dimensi & Metadata:** `dim_entity`, `dim_coa_map`, `meta_ingestion_runs`.
- **Fakta:** `fact_ledger_monthly`, `fact_cash_weekly`, `fact_spend_monthly` (AP), `fact_ar_invoices` (AR), `fact_intercompany_elim`, `fact_tax_evidence`.
- **Kontrak JSON:** 12 skema JSON Draft 2020-12 di `contracts/` memvalidasi seluruh paket analitik, pelaporan, konsolidasi, dan pengingat.

---

## `05` Aturan Dependensi

| Aturan | Ketentuan |
| :--- | :--- |
| **UI Lewat OpenAPI** | `web/frontend/` hanya memanggil `web/contracts/openapi.yaml` (paritas 1:1), dilarang menyentuh basis data atau `engine/`. |
| **Angka Wajib `Decimal`** | Seluruh nilai uang dihitung Python `Decimal` dengan 6 cek *tie-out* `Rp 0`, tidak pernah dihitung LLM. |
| **Skema & Tulis Terkendali** | Perubahan PostgreSQL wajib via migrasi bernomor; seluruh tulis DuckDB wajib lewat `duckdb_sync_worker.py` (`_FairRWLock`). |

---

## `06` Keamanan

1. **Autentikasi:** Kata sandi `scrypt`, sesi token privat, kunci API LLM dan token OAuth terenkripsi **Fernet**, serta Mode Demo Baca-Saja menolak mutasi (`HTTP 403`).
2. **Otorisasi (RBAC):** 5 tingkat izin (`read`, `edit`, `approve`, `run`, `publish`) per `(company_id, entity_id)` dan grup. Nomor WA terikat ke `user_wa_bindings` sehingga pesan WA mengikuti RBAC akun; ubah aturan pengingat khusus izin `approve`/`publish`.
3. **Validasi & Pertahanan AI:** Validasi Pydantic v2 + 12 JSON Schema, penyaring `pii_guard.py` *fail-closed*, dan `security_guard.py` (OWASP `llm-security`) memblokir *prompt injection*, jailbreak, Base64, homoglyph, *zero-width*, dan penyalahgunaan *tool*.

---

## `07` Penanganan Kegagalan (*Failure Handling*)

| Skenario | Penanganan |
| :--- | :--- |
| **LLM gagal, kuota habis, atau narasi tidak cocok angka** | Beralih otomatis ke Ollama lokal atau **fallback deterministik `Decimal`**. |
| **Sync data bersamaan dengan baca laporan DuckDB** | Antrean tulis serial `_FairRWLock` + `CHECKPOINT` atomik mencegah `SourceConflict` WAL. |
| **Eliminasi grup `blocked_mismatch`** | Penerbitan Laporan Konsolidasi diblokir hingga selisih eliminasi bernilai `Rp 0`. |
| **Data pembanding periode sebelumnya kosong** | Tampilkan `"n.a."` atau `null` tanpa perkiraan statis. |
| **Muatan PII mentah atau *prompt injection*** | Tolak *fail-closed* lewat `pii_guard.py` dan `security_guard.py` dengan pesan formal EYD. |
| **Permintaan ubah data di Mode Demo atau `publications`** | Tolak `HTTP 403` pada Mode Demo; pemicu PostgreSQL menolak ubah/hapus baris `publications`. |
| **Tiket persetujuan `APR-XXXX` usang, bentrok, atau kedaluwarsa** | Kunci baris `FOR UPDATE` mencegah eksekusi ganda; perubahan revisi atau `SHA-256` DuckDB membatalkan tiket menjadi `stale_cancelled`; tiket lewat 7 hari ditandai `expired` oleh `automation_scheduler.py`. |
