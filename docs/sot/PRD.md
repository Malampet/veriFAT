# Product Requirements Document (`PRD.md`)

**Status:** `approved`  
**Produk:** `veriFAT` (`SOT_veriFAT_2`)  
**Rujukan:** [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | [ARCHITECTURE.md](ARCHITECTURE.md) | [AGENTS.md](AGENTS.md)

---

## `01` Ringkasan Produk

| Atribut | Ketentuan |
| :--- | :--- |
| **Produk** | **veriFAT**, aplikasi kendali keuangan, perencanaan, pelaporan 5 FAT, dan pengingat WhatsApp berbasis angka `Decimal` teraudit. |
| **Platform** | Aplikasi web (`Vite + TypeScript` dan `FastAPI Core`) serta kanal WhatsApp (`verifat-bot`). |
| **Pengguna** | Pemilik usaha, direksi, dan tim keuangan. |
| **Tujuan** | Menyatukan pencatatan, anggaran, laporan 5 FAT, konsolidasi grup, dan pengingat WhatsApp dengan satu angka identik (selisih `Rp 0`). |

---

## `02` Masalah dan Tujuan

### Masalah yang Diselesaikan
1. **Budgeting, forecasting, dan analisis varians masih terpisah.** Tim keuangan mengerjakan anggaran tahunan, prakiraan, dan analisis selisih pada berkas berbeda. Saat angka aktual berubah, proyeksi dan penyebab selisih harus dihitung ulang dari awal.
2. **Akses data dan pengingat masih lambat tanpa WhatsApp.** Pemilik usaha dan direksi tidak selalu sempat membuka web setiap hari untuk memantau kas atau menanyakan kondisi unit, sedangkan meminta rekap manual ke tim keuangan memakan waktu.
3. **Tutup buku dan konsolidasi multi-unit rawan selisih.** Penggabungan laporan keuangan lintas unit dan pencocokan transaksi antarunit secara manual memperlambat tutup buku serta membuat pendapatan grup rawan terhitung ganda.

### Tujuan veriFAT
1. **Satu platform untuk anggaran, prakiraan, dan analisis varians.** Menyatukan penyusunan anggaran, prakiraan berkala, dan analisis selisih realisasi pada satu ruang kerja yang langsung terhubung ke data aktual buku besar.
2. **Asisten `veriFAT-Bot` langsung di WhatsApp.** Menyediakan pengingat jatuh tempo dan tanya-jawab angka keuangan di WhatsApp sesuai hak akses unit, dengan angka yang sama persis seperti di web.
3. **Tutup buku 5 Laporan Keuangan dan konsolidasi berselisih `Rp 0`.** Menghasilkan 5 Laporan Keuangan serta Konsolidasi Grup otomatis yang hanya boleh terbit jika enam cek keseimbangan dan eliminasi antarunit cocok penuh.

---

## `03` Pengguna Target

| Peran | Tanggung Jawab | Aktivitas Inti |
| :--- | :--- | :--- |
| **Pemilik Usaha** | Memantau kas harian, tagihan jatuh tempo, dan menerima pengingat langsung di WhatsApp. | `Pantau Kas` · `Cek Jatuh Tempo` · `Tanya WA` |
| **Direksi** | Membaca 6 bab Laporan Resmi, meninjau konsolidasi grup, dan menetapkan keputusan bisnis. | `Tinjau Laporan` · `Evaluasi Grup` · `Putuskan` |
| **Tim Keuangan** | Menutup buku 5 FAT, menyusun anggaran dan prakiraan, merekonsiliasi akun, serta mengelola RBAC, entitas, dan aturan pengingat. | `Tutup Buku` · `Susun Anggaran` · `Kelola Sistem` |

---

## `04` Fitur Inti

1. **Monitoring Harian:** KPI 60:40, batas kas 14 hari, utang pemasok (AP + antrean OCR WA), piutang 5 kelompok umur (AR Aging), dan rekonsiliasi mutasi bank (`CSV`/`MT940`).
2. **Anggaran & Prakiraan (9 Metode & Simulasi What-If):** Matriks 12 bulan (`2025` sampai `2028`), 4 metode anggaran (`Driver-Based`, `Incremental`, `Zero-Based`, `Flexible`), 5 metode prakiraan (`Driver-Based`, `Holt-Winters`, `Hybrid`, `Linear Trend`, `Moving Average 3M`), 4 pendorong berbobot 100, tab `Simulasi What-If` terisolasi dari buku besar resmi (nonaktif pada Mode Demo baca-saja), serta unggah `CSV`/`XLSX` dan OAuth 2.0 `Accurate Online` / `Mekari Jurnal`.
3. **Ruang Analis (Dropdown `Kertas Kerja 5 FAT` & `Tren Perubahan`):**
   - **`Kertas Kerja 5 FAT` (6 sub-tab inti):** Daftar Periksa Tutup Buku 4 tahap (default terlipat), toolbar revisi dan banner periode terbuka (`Pro-Rata Berjalan` vs `Periode Penuh`), 5 tabel FAT (`Laba Rugi`, `Arus Kas`, `Neraca`, `Pajak`, `Proyeksi Kas`) beserta `Ringkasan Grup` khusus konsolidasi, *drill-down* jurnal `Rp 0`, laci koreksi atomik, `Rekonsiliasi Laporan`, kurasi 4 temuan, dan panel kolapsibel **Catatan Konteks Unit (Lapis 2)** (default terlipat).
   - **`Tren Perubahan` (Opsi 3 *Earnings Supplement*):** Perkembangan kinerja lintas periode (`Bulanan` 3/6/12 bulan, `Triwulanan`, `Tahunan`) untuk `Pendapatan Bersih`, `EBITDA`, `Laba Usaha`, dan `Arus Kas Operasi` berbasis `Decimal` DuckDB (`Rp 0`), grafik batang bertumpuk (`Nominal (Rp)` / `Porsi (100%)`), jembatan pendorong maksimal 5 faktor plus `Lainnya` (`Rentang`, `MoM`, `vs Anggaran`), tabel suplemen segmen (kolom *versus* hijau/merah, kosong `n.a.`), tab `Neraca 3 Periode` beserta 4 indikator likuiditas dan tabel analisis pendukung, laci audit *drill-down* `Rp 0`, serta ekspor lokal `.xlsx` 4 lembar.
4. **Laporan Resmi Direksi (6 Bab):** Arsip terkunci permanen di PostgreSQL 16 (Ringkasan, Laba Rugi, Arus Kas PSAK 2, Neraca 13 pos, Proyeksi Kas 6 Bulan, Pajak), cetak PDF A4 skala `1,00` (Potret dan Lanskap), dan ekspor lokal `.xlsx` 6 lembar.
5. **Konsolidasi Grup & Hierarki 3 Tingkat:** Penggabungan kinerja grup, unit bisnis, dan cabang (termasuk cabang `full_5_fat` serta `pnl_cash_only` dengan sub-konsolidasi ke Unit Induk tanpa penghitungan ganda) serta eliminasi transaksi antarunit otomatis dan blokir terbit jika status `blocked_mismatch`.
6. **Pengingat WA, Lonceng, Persetujuan HITL & Admin:** Lonceng Notifikasi Web (dilengkapi kartu persetujuan tertunda `APR-XXXX`), 5 aturan pengingat WIB, tanya-jawab teks/suara WA terikat RBAC, persetujuan hibrida Web dan WA (`SETUJU`/`TOLAK APR-XXXX` dengan *maker-checker*, cek data usang *fail-closed*, dan TTL 7 hari), Ruang Admin 4 sub-tab (termasuk Konteks Perusahaan Lapis 1, Dokumen Pengetahuan Hybrid RAG, Kamus Metrik Resmi, serta Kuota dan Jejak LLM per langkah `steps`), dan Mode Demo Baca-Saja (`HTTP 403`).

---

## `05` Ruang Lingkup Produk

### Inti Produksi Aktif (`SOT_veriFAT_2`)
- Autentikasi `scrypt`, inisialisasi mandiri perusahaan baru pada paket produksi bersih (`config/` terpisah dari `fixtures/demo/config/`), RBAC 5 tingkat dengan pewarisan `Unit -> Cabang`, dan Mode Demo Baca-Saja.
- 4 ruang kerja utama, 1 Ruang Admin 4 sub-tab, dan Lonceng Notifikasi bergaya Mercury.
- DuckDB 9 tabel (tulis serial `_FairRWLock`, `dim_entity` 3 tingkat) dan PostgreSQL 16 (`pgvector/pgvector:pg16`, 14 migrasi, pemicu arsip permanen, log audit Admin, memori 3 lapis, Hybrid RAG `pgvector` HNSW + `tsvector`, dan jejak LLM `steps_json`).
- Mesin 5 FAT (`11` modul `engine/`), 9 metode perencanaan, konsolidasi grup, cetak PDF A4 6 halaman, dan ekspor Excel 6 lembar.
- Runtime `verifat-bot` 3 agen (`agent-orchestra`, `agent-finance`, `verifat-bot Core`), memori 3 lapis dengan ringkasan bergulir 5 giliran bebas PII (`web:__thread__` berlabel `[Entitas | Periode]`), `investigation_graph` LangGraph berbasis ReAct Tool-Calling Loop (`PostgresSaver`, `LANGGRAPH_STRICT_MSGPACK=true`, maksimal 5 iterasi, 10 alat baca-saja `Decimal` termasuk kalkulator `compute_financial_metrics`, perbandingan lintas unit `compare_entities_metrics`, tren `get_multi_period_trend`, serta `search_company_knowledge` dengan Pre-Retrieval RBAC di SQL), kamus semantik `config/semantic_metrics.yaml` (13 metrik resmi), `approval_graph` HITL hibrida Web dan WhatsApp (`interrupt()`/`Command(resume=...)`, `APR-XXXX`, *maker-checker*, kunci `FOR UPDATE`, cek data usang *fail-closed*, TTL 7 hari), asisten web **`Fiannce`** bergaya **Obsidian Dock** (peluncur bulat logo monogram `F`, sapaan awal, perbesar melayang non-sidebar, indikator mengetik ala WhatsApp dengan kunci kirim ganda, gulir gelap dengan tombol `Ke Bawah`, pemilih siklus dan periode internal, `Pertanyaan Cepat (Paket Direksi)` lipat berisi 3 butir baku, lencana bukti klikable, dan strip persetujuan tertunda), rangkaian evaluasi `evals/` (50 skenario + uji banding penyedia), Dual-LLM (Gemini/Ollama/Deterministik), OWASP `llm-security`, antrean suara `faster-whisper`, dan transport `GoWA` / `Meta Cloud API`.

### Tahap Lanjut (Ekspansi)
- Konektor ERP tambahan di luar `Accurate Online` dan `Mekari Jurnal`.
- Skalabilitas di atas 10 entitas lintas sektor dengan cadangan otomatis klaster.
- Skenario *What-If* lintas industri dan promosi tampilan dokumen visual *bento-grid* setelah peninjauan.

---

## `06` Kriteria Selesai (*Acceptance Criteria*)

| Kriteria | Ukuran Lulus |
| :--- | :--- |
| **Alur Kritis & Keseimbangan** | Seluruh 4+1 ruang kerja, 6 cek *tie-out* `Rp 0`, PDF A4, Excel `.xlsx`, dan pengingat Web/WA menampilkan angka identik. |
| **Keamanan & Batas Akses** | RBAC unit dan nomor WA ditegakkan (`403` untuk akses tidak sah dan Mode Demo), PII diblokir *fail-closed*, dan uji OWASP `llm-security` lulus. |
| **Build, Kontrak & Uji** | Paritas OpenAPI 3.1 1:1, `pytest` backend & `tests/bot_ai/`, `validate_phase1_contracts.py`, `ruff check`, serta `typecheck`, `build`, `test`, dan `test:e2e` frontend lulus penuh. |
