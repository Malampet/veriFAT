---
name: fpa-analytical-forecasting-core
description: Use when building, updating, auditing, or running the 11-sheet 04 - Analyst workbook for any business unit covering 5 FAT working tabs, curated checkbox findings and recommendations, Analisis_Pendukung, Skenario_dan_Target, Simulasi_WhatIf Opsi 3, Holt-Winters/OLS forecasting, and root-cause analysis.
---

# `fpa-analytical-forecasting-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (khusus ruang kerja analitik `04 - Analyst/<Nama Bisnis>`)  
**Kontrak & Rujukan:** `contracts/analyst-standard.schema.json`, `config/templates/analyst_standard.approved.json`, `references/forecasting-and-scenarios.md`, `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi & Isolasi Multi-Unit

1. Tanyakan `preferensi_ekspor_pdf` (`ya` atau `tidak`) untuk memo analisis lokal. Jika `tidak`, periksa tata letak di Sheets tanpa membuat PDF lokal.

Pada temuan kuantitatif, tulis satu metrik per kalimat dengan nama metrik, nilai, dan satuan yang sesuai rujukan. Contohnya, kalimat `Laba bersih tercatat Rp100.` memerlukan nilai `100` pada `statements.laba_rugi.net_income` di `evidence_refs`. Dalam memo, isi `verified_values[].bundle_path` dengan JSON Pointer ke metrik yang disebut.
2. Kunci `entity_id`, `entity_name` (`04 - Analyst/<Nama Bisnis>`), `period_id`, siklus (`Bulanan`, `Triwulanan`, atau `Tahunan`), jalur folder `Bulanan/<YYYY>/` | `Triwulanan/<YYYY>/` | `Tahunan/` (`resolve_workbook_drive_subpath`, dibuat otomatis saat produksi), nama berkas resmi `<Nama Merek>_analyst_<MM/YY>` (atau `Q<1-4>/<YY>`, `FY/<YY>` via `format_workbook_filename`), `unit_driver_profile.json`. Catat asumsi uji dan gunakan registri KPI tambahan jika perusahaan menyediakannya.
3. Jalankan `engine.plan_cycle_production_sequence` (`cycle_dependency_policy`, `operational_start_period = 2026-10`) sebelum membangun `Triwulanan` atau `Tahunan`: periode historis (`< 2026-10`) cukup Triwulanan/Tahunan (kecuali `include_historical_months=True`), periode maju (`>= 2026-10`) penuh Bulanan -> Triwulanan -> Tahunan sambil melewati komponen yang sudah ada. Terapkan `numeric_coloring_policy`: warna hijau/merah angka hanya pada kolom *versus* (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`).
4. Pada analisis multi-unit, jalankan pola *Ephemeral Worker* per `entity_id` dan aktifkan `verifat-strategic-compact` pada batas antar-unit agar parameter sektor tidak bercampur.

## 2. Kontrak 11 Sheet Standar (`04 - Analyst/<Nama Bisnis>`)

Seluruh komputasi dijalankan lewat `engine/fpa_analytics_engine.py`, `engine/opsi1_analyst_builder.py`, dan `engine/sot_fat_5_reports_builder.py` dengan `state/analytics/verifat_history.duckdb` mode baca saja (`?access_mode=read_only`). Palet warna terkunci: header Teal `#0F3D3E`, subtotal `#E6F4F1`, favorable `#DCFCE7`/`#166534`, unfavorable `#FEE2E2`/`#991B1B`, peringatan Amber `#FEF3C7`/`#92400E`, zebra `#F8FAFC`, dan sel input kuning `#FFFBEB`.

| Urutan Sheet | Peran & Struktur Wajib (`approved`) |
| :--- | :--- |
| 1. `Panduan_Taktis` | Panduan cara baca, fungsi 11 sheet, singkatan, kurasi centang, dan prosedur `Simulasi_WhatIf`. |
| 2. `Data_Fakta_Terpadu` | Lapisan sumber fakta terpadu seluruh periode (`Table` + `ProtectedRange` historis). |
| 3-7. `Laba_Rugi`, `Neraca`, `Arus_Kas`, `Proyeksi_Kas`, `Pajak` | **5 Tab FAT Utama** (`A:D` beku, `frozenColumnCount: 4`, polaritas `+1/-1`, pelindung `N/M`, rumus non-volatil). **Bulanan (18 kolom `A:R`):** `Blok 1: MTD (E:K)` lengkap `FvA Rp` & `FvA %` berformat warna identik `BvA Rp/%`, `Blok 2: YTD (L:Q)`, `Status (R)`. **Triwulanan/Tahunan:** tambah `Blok 3: FY LE & FoF (S:X)` dan `Blok 4: Rolling 12M (Y:AA)` di kanan, serta `Blok 5 (Deret Bulanan Ac+Fc 12B)` dan `Blok 6A/6B (Arsip Budget & FC Prev 12B)` di bawah blok kurasi (tanpa kolom QTD tambahan). |
| 8. `Analisis_Pendukung` | 4 blok tersusun vertikal: `Modal_Kerja`, `Belanja_Modal`, `Hist_Trend` (`MoM`, `YoY`, `3Y CAGR`, rolling 12B), dan `Stat_Proj_FVA` (*Holt-Winters*, `OLS`, `WAPE`, `FVA_pp`, aturan `fallback` jika histori `< 12` bulan). |
| 9. `Skenario_dan_Target` | 2 blok vertikal: `Target_Mat` di atas (*solver* `breakeven`, `expansion_capacity`, lantai kas 14 hari `peak_daily_burn`, Matriks Materialitas Tier 1-3) dan `Scenario_RO` di bawah (`Base`, `Upside`, `Downside` terisolasi, PVM 3 faktor residu nol, Register Risiko & Peluang). |
| 10. `Simulasi_WhatIf` | **Opsi 3 terisolasi (`is_simulation_isolated: true`):** Blok A Panel Input Asumsi (`B6` dropdown `YYYY-01..YYYY-MM`, `YTD`, `Q1`, `Q2`, `Q3`, `Q4`, `FY`), Blok B Dampak Simulasi vs Baseline & `Laba Bersih Simulasi vs Anggaran Periode`, Blok C Matriks Sensitivitas Laba Bersih `5x5`. |
| 11. `Data_Deret_12B` | **Sheet tersembunyi (`hidden: true`, 146 baris):** jembatan angka 5 FAT (`E3:AC65`), tabel kurasi (`A78:H97`), dan blok komparasi 3 siklus (`A100:N145`, data aktual lintas tahun dari DuckDB dengan `n.a.` bila belum lengkap, tanpa faktor perkiraan `0,92x`) untuk 7 array `=IMPORTRANGE` di `05 - Reporting`. |

## 3. Alur 3 Skill untuk Kurasi Temuan & Rekomendasi Live (`Analyst -> Reporting`)

Penulisan 20 kandidat temuan dan rekomendasi (4 baris per laporan FAT) mengikuti alur 3 tahap terikat kontrak `contracts/curated-findings.schema.json` (`curated-findings/1`):

1. **Komputasi & Diagnostik (Python):** Jalankan mesin hitung untuk menghasilkan `statements`, `analytics_bundle.json`, dan baca `unit_driver_profile.json` beserta deret DuckDB unit bersangkutan.
2. **Penulisan Kontekstual oleh Agent (3 Skill):** Gali anomali (maksimal 3 putaran `verifat-iterative-retrieval`) dan uji silang *Maker-Checker*, lalu tulis `reports/unit_findings/curated_findings_<entity_id>_<period_id>.json` menggunakan **`fpa-analytical-forecasting-core`**, **`/humanizer-indonesia`** (termasuk cek `scripts/metrik.py`), dan **`/antislop-copywriting`** (nol angka karangan di luar data, bundel, profil unit, atau ketentuan pajak).
3. **Audit & Cetak Live (Python):** `auditor/analytics_auditor.py` (`validate_curated_findings`) mengaudit skema, batas 1 hingga 3 centang per laporan, gerbang bahasa, serta penjaga nol angka karangan sebelum `opsi1_analyst_builder.py` menaruhnya ke blok **`ANALISIS TEMUAN & REKOMENDASI`** (di bawah 5 tab FAT, di atas `Blok 5 & 6` saat Triwulanan/Tahunan):
   - Kolom `A`: Kotak centang native (`BOOLEAN`), bawaan 2 baris teratas `TRUE`, batas aman cetak A4 maksimal 3 baris.
   - Kolom `B`: Prioritas (`Tinggi`, `Sedang`, `Pantau`); `C:D`: Topik/Pos; `E:K`: Temuan Berbasis Data; `L:P`: Rekomendasi Tindakan; `Q:R`: PIC & Target (mematuhi `frozenColumnCount: 4`), dicerminkan otomatis ke `Data_Deret_12B!A78:H97` -> `05 - Reporting`.

## 4. Kesalahan Umum & Larangan Mutlak (*Red Flags*)

| Pelanggaran yang Dilarang | Aturan Wajib |
| :--- | :--- |
| Memakai rumus volatil `INDIRECT()` atau `OFFSET()` | Wajib rumus non-volatil (`IF`, `SUM`, `SUMPRODUCT`, `INDEX`) di seluruh 11 sheet. |
| Menggabungkan sel (*merge*) melintasi batas kolom beku `D -> E` | Pecah seluruh banner/baris judul pada `(0, 4)` dan `(4, end)` pada tab dengan `frozenColumnCount: 4`. |
| Menampilkan `Blok 3..6` pada siklus Bulanan atau menambah kolom QTD | Bulanan ketat `A:R`; Triwulanan/Tahunan menambah `Blok 3..6` tanpa kolom QTD tambahan. |
| Menulis kode Pandas/Python bebas LLM (`--allow-dangerous-code`) | Hanya modul deterministik teruji; simulasi dilarang menimpa angka resmi `Actual/Budget/Forecast`. |
| Menerbitkan kertas kerja `04 - Analyst` ke `05 - Reporting` | Pisahkan tegas; konteks `/agent-reach` hanya atas perintah direksi, berlabel `external_source`, `source_status: unverified`, dan `used_in_formula: false`. |

## 5. Kakas & *Skill* Pendukung

- Wajib: `DuckDB` baca saja, `statsmodels`, `scipy`, `numpy`, `pandas`, `Decimal`, JSON Schema, `auditor/analytics_auditor.py` (`validate_curated_findings`), `verifat-iterative-retrieval`, `/humanizer-indonesia`, `/antislop-copywriting`, `/ui-ux-pro-max`, `/generative_ui`.
- Opsional terbatas: `/agent-reach` (hanya konteks sekunder `unverified`).
