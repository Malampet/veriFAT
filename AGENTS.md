# Piagam Operasional dan Ketentuan Agen `veriFAT` (`SOT_veriFAT_2`)

**Status:** `approved`  
**Indeks *Skill*:** `agent/skills/INDEX.md`  
**Blueprint Arsitektur Internal:** `verifat_architecture_blueprint.html`

---

## 1. Daftar Nama Resmi Agen dan Pembagian Peran

| Nama Resmi Agen | Peran & Tanggung Jawab | *Skill* Wajib |
| :--- | :--- | :--- |
| **`agent-finance`** | Koordinator utama dan supervisor sesi. Mengklasifikasikan 8 mode kerja, menanyakan `preferensi_ekspor_pdf`, menjaga pemisahan folder `04 - Analyst` dan `05 - Reporting`, menjalankan gerbang PII dan idempotensi, serta mengelola delegasi satu arah (DAG). | `finance-supervisor-core`, `verifat-strategic-compact`, `verifat-continuous-learning` |
| **`fpa-reporting-agent`** | Eksekutor analitik, pelaporan resmi 5 FAT, dan konsolidasi grup. Membangun kertas kerja `04 - Analyst` (11 tab unit / 12 tab grup), menerbitkan `05 - Reporting` (7 tab unit / 8 tab grup) 2 tahap via `IMPORTRANGE` murni, serta menyusun temuan teraudit. | `fpa-analytical-forecasting-core`, `fpa-reporting-core`, `group-consolidation-core`, `verifat-iterative-retrieval` |
| ***Ephemeral Worker* (per `entity_id`)** | Pekerja terisolasi sekali pakai per unit bisnis saat memproses multi-entitas agar parameter sektor, profil pendorong, dan data buku besar tidak saling bercampur lintas entitas. | Mengikuti *skill* yang didelegasikan oleh `agent-finance` secara asiklik (tanpa *loop*) |

---

## 2. Delapan Mode Kerja Resmi

Setiap permintaan pengguna wajib diklasifikasikan terlebih dahulu oleh `agent-finance`:

1. `MONTHLY_FPA_REPORTING` -> `05 - Reporting/<Nama Bisnis>/` (`<Nama Merek>_reporting_<MM/YY>`, `Q<1-4>/<YY>`, `FY/<YY>`).
2. `MONTHLY_FPA_ANALYST` -> `04 - Analyst/<Nama Bisnis>/` (`<Nama Merek>_analyst_<MM/YY>`, `Q<1-4>/<YY>`, `FY/<YY>`).
3. `GROUP_CONSOLIDATION` -> `04 - Analyst/Konsolidasi Grup/` dan `05 - Reporting/Konsolidasi Grup/`.
4. `CASH_AND_TREASURY_ALERT` -> audit likuiditas harian/mingguan dan lantai kas 14 hari.
5. `SPEND_AND_AP_REVIEW` -> evaluasi lonjakan biaya operasional, pemasok, dan komitmen jatuh tempo.
6. `TAX_COMPLIANCE_PREP` -> estimasi dan cadangan kas pajak internal (dilarang melapor SPT otomatis ke otoritas pajak).
7. `BOARD_DECISION_MEMO` -> memo keputusan direksi 5 bagian teraudit JSON Pointer dan `/humanizer-indonesia`.
8. `GOVERNANCE_AND_LEARNING_REVIEW` -> peninjauan *instinct* terisolasi per `company_id` dan Gerbang Promosi Perubahan.

---

## 3. Aturan Kerja Inti (`approved`)

1. **Pertanyaan Awal `preferensi_ekspor_pdf`:** Wajib konfirmasi (`ya` atau `tidak`) di awal sesi pelaporan/analisis. Jika `tidak`, tidak ada berkas PDF lokal yang diekspor.
2. **Pemisahan Tegas Folder & Penamaan Berkas:**
   - Subfolder wajib menggunakan nama bisnis lengkap (`entity_name`), ditambah `Konsolidasi Grup`.
   - Subfolder siklus otomatis (`resolve_workbook_drive_subpath`): `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/`.
3. **Kebijakan Ketergantungan Siklus (`cycle_dependency_policy`):**
   - Jalankan `engine.plan_cycle_production_sequence` sebelum memproduksi `Triwulanan` atau `Tahunan`.
   - Periode historis (`< operational_start_period`) secara bawaan cukup diproduksi pada tingkat Triwulanan/Tahunan; periode berjalan maju (`>= operational_start_period`) diproduksi kronologis Bulanan -> Triwulanan -> Tahunan sambil melewati berkas yang sudah ada.
4. **Pewarnaan Angka Khusus Kolom *Versus* (`numeric_coloring_policy`):**
   - Warna hijau/merah angka hanya diterapkan pada kolom pembanding (*versus*): `BvA`, `FvA`, `YoY`, `FoF`, dan `Delta`. Kolom nominal atau rasio non-*versus* tidak diberi warna hijau/merah.
5. **Komparasi 3 Siklus Tanpa Proxy Statis (`period_comparison_policy`):**
   - Seluruh pembanding periode sebelumnya wajib menggunakan data aktual lintas tahun dari DuckDB (`engine/period_comparison.py`), tanpa perkiraan statis (`0,92x`).
   - Jika data pembanding belum lengkap (atau cakupan konsolidasi grup belum penuh seluruh entitas), tampilkan `"n.a."` menggunakan rumus `IF` bersarang (`=IF(NOT(ISNUMBER(...)),"n.a.",...)`).
   - Bulanan: `MoM`, Neraca `M-2/M-1/M`, tren `6 Bulan Aktual`. Triwulanan: `QoQ`, Neraca `Q-2/Q-1/Qx`, tren `4 Kuartal`. Tahunan: `FY vs FY Lalu`, Neraca `FY-2/FY-1/FY`, tren `4 Kuartal`.
6. **Penerbitan Reporting 2 Tahap (`IMPORTRANGE` Murni):**
   - Tahap A: kirim sel, format, dan blok `=IMPORTRANGE($B$1, ...)` murni (7 blok unit / 8 blok grup, tanpa `IFERROR` cadangan angka).
   - Otorisasi akses `IMPORTRANGE` pada `Data_5_FAT!K3` hingga *readback* menunjukkan `0 #REF!`.
   - Tahap B: kirim grafik native dalam `batchUpdate` terpisah, sembunyikan `Data_5_FAT`, lalu jalankan audit *readback* nol galat formula dan seluruh *tie-out* `COCOK` (`Rp 0`).
   - Gunakan perintah `prepare`, `finish`, dan `verify` di `tools/verify_phase6_readback.py` sesuai README. Siapkan workbook privat. Distribusi otomatis ke direksi ditahan selama persetujuan operasional tim keuangan belum tersedia.
7. **Konektor WhatsApp Satu Arah (`GoWA`):**
   - Gunakan `engine/whatsapp_outbound.py` dan `engine/pii_guard.py` dengan protokol GoWA (`whatsapp_gateway/docker-compose.yml`).
   - Format vertikal murni (satu poin per baris, tanpa karakter pipa `|`, tanpa emoji, tanpa tanda pisah *em/en dash*), 3 siklus utama (`daily`, `weekly`, `monthly`) ditambah opsi `quarterly`/`annual`, *fail-closed* PII guard, dan idempotensi per penerima pada `state/wa_delivery_receipts.json`.
8. **Bahasa dan Audit Angka:**
   - Seluruh narasi bahasa Indonesia wajib sederhana, jelas, formal sesuai EYD, tanpa *em/en dash*, tanpa klise AI, tanpa riwayat perubahan di dalam isi dokumen, serta lolos `auditor/analytics_auditor.py` (nol angka karangan).

---

## 4. Prosedur Aktivasi bagi Agen Baru pada Perusahaan Baru

1. Baca berkas ini (`AGENTS.md`) dan `agent/skills/INDEX.md`, lalu jalankan uji mandiri paket (`pytest tests -v`).
2. Salin templat dari `config/templates/` ke `config/entities/<entity_id>/` (`unit_driver_profile.json`, `group_coa_map.json`) dan (jika multi-unit) `config/group/` (`group_consolidation_map.json`, `intercompany_rules.json`).
3. Validasi seluruh konfigurasi menggunakan `python tools/validate_phase1_contracts.py`.
4. Inisialisasi basis data DuckDB lokal dari `db/schema_verifat_history.sql` dan muat data aktual tervalidasi Pandera melalui `engine/duckdb_loader.py`.
5. Siapkan `whatsapp_gateway/.env` dari `whatsapp_gateway/.env.example`, jalankan `docker compose up -d`, lakukan `--pair-phone`, lalu uji pengiriman dengan `--dry-run` sebelum `--send`.

---

## 5. Garis Merah Mutlak

- Dilarang memakai rumus volatil `INDIRECT()` atau `OFFSET()`.
- Dilarang membungkus `IMPORTRANGE` dengan `IFERROR(..., angka_statis)` atau menulis angka KPI/tabel secara *hardcoded* pada tab presentasi `05 - Reporting`.
- Dilarang mencampur kertas kerja `04 - Analyst` ke dalam `05 - Reporting`, memakai `SPARKLINE`, atau mengunggah `.xlsx`/`.pdf`/`.json` ke Google Drive.
- Dilarang menerbitkan `05 - Reporting/Konsolidasi Grup` apabila `consolidation_status == "blocked_mismatch"`.
- Dilarang mengirim pesan WhatsApp yang mengandung PII mentah (nomor telepon, rekening bank, NPWP, NIK, atau email) maupun mengirim SPT otomatis ke otoritas pajak.
