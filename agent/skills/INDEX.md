# Indeks Ekosistem 7 Skill `agent-finance` (`veriFAT_1`)

**Status:** `approved`  
**Prinsip Muat (*Progressive Disclosure*):** Muat hanya satu skill inti FP&A per permintaan sesuai klasifikasi tugas, disertai skill pendukung ECC hanya ketika pemicunya aktif. Baca berkas pada folder `references/` hanya bila detail teknis tambahan diperlukan.

## 1. Koordinator Utama (`agent-finance`)

| Peran | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| Orkestrasi 8 mode kerja, resolusi folder berbasis nama bisnis lengkap (`04 - Analyst/<Nama Bisnis>` dan `05 - Reporting/<Nama Bisnis>`), pertanyaan awal `preferensi_ekspor_pdf`, `local-pii-guard`, dan Gerbang Promosi Perubahan. | `finance-supervisor-core` | `finance-supervisor-core/SKILL.md` |

## 2. Tiga Skill Utama FP&A (Batas Tegas `04 - Analyst` vs `05 - Reporting`)

| Cakupan Tugas dan Folder Tujuan | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| **KHUSUS `05 - Reporting/<Nama Bisnis>`:** Paket resmi direksi 5 laporan FAT (**Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, Pajak**) A4 Landscape 100% rumus live 7 blok `IMPORTRANGE` dari `04 - Analyst` (termasuk kotak 2 kolom `Temuan utama` & `Rekomendasi tindakan` live), penerbitan 2 tahap, tipografi `10 pt`, margin `1,0/1,0/0,2/0,0 cm`, 6 *tie-out*, PDF opsional, WA bulanan, dan setor histori DuckDB. | `fpa-reporting-core` | `fpa-reporting-core/SKILL.md` |
| **KHUSUS `04 - Analyst/<Nama Bisnis>`:** Ruang kerja analitik 11 sheet (`Panduan_Taktis`, `Data_Fakta_Terpadu`, 5 tab FAT utama `A:R` Bulanan dengan blok kurasi centang 4 kandidat, `Analisis_Pendukung` 4 blok, `Skenario_dan_Target` 2 blok, `Simulasi_WhatIf` Opsi 3 Bulanan/YTD/Q1-Q4/FY, dan `Data_Deret_12B` tersembunyi), *deep dive* akar penyebab, *Holt-Winters*/`OLS`, skenario `Base/Upside/Downside`, dan *solver* target. | `fpa-analytical-forecasting-core` | `fpa-analytical-forecasting-core/SKILL.md` |
| **KHUSUS Konsolidasi Grup:** Kertas kerja **`04 - Analyst/Konsolidasi Grup`** (pemetaan COA dan pasangan antarunit sesuai konfigurasi aktif, investigasi unit `red`/`amber`) dan Laporan Resmi ke-6 **`05 - Reporting/Konsolidasi Grup`** berdesain kloning SOT. | `group-consolidation-core` | `group-consolidation-core/SKILL.md` |

## 3. Tiga Skill Pendukung Eksekutor (Adaptasi ECC)

| Pemicu Aktif | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| Investigasi anomali margin, lonjakan biaya, atau pita kas `red`/`amber` di `04 - Analyst` dan konsolidasi yang belum terjawab oleh kueri putaran pertama (maksimal 3 putaran bukti). | `verifat-iterative-retrieval` | `verifat-iterative-retrieval/SKILL.md` |
| Eksekusi multi-unit (hingga 10 unit bisnis) untuk pemadatan konteks pada 3 batas fase aman tanpa memotong perhitungan *tie-out* atau audit JSON Pointer. | `verifat-strategic-compact` | `verifat-strategic-compact/SKILL.md` |
| Koreksi berulang dari operator atau direksi yang perlu dicatat sebagai *instinct* lokal per `company_id` pada `state/learning/<company_id>_instincts.json` sebelum melewati Gerbang Promosi Perubahan. | `verifat-continuous-learning` | `verifat-continuous-learning/SKILL.md` |

## 4. Aturan Pengarahan Ringkas

1. Tanyakan `preferensi_ekspor_pdf` (`ya` atau `tidak`) di awal sesi; jika tidak diminta, ekspor PDF tidak dijalankan.
2. Selalu pisahkan keluaran **`04 - Analyst/<Nama Bisnis>`** (kertas kerja analisis 11 sheet dan investigasi) dari **`05 - Reporting/<Nama Bisnis>`** (paket resmi direksi 5 Laporan FAT dan Laporan Konsolidasi ke-6).
3. Seluruh nama subfolder pada `04 - Analyst/` dan `05 - Reporting/` wajib memakai **nama bisnis lengkap (`entity_name`)** serta **`Konsolidasi Grup`**, dengan struktur siklus **`Bulanan/<YYYY>/`**, **`Triwulanan/<YYYY>/`**, dan **`Tahunan/`** (tanpa subfolder tahun) serta format nama berkas ringkas **`<Nama Merek>_analyst_<MM/YY>`** dan **`<Nama Merek>_reporting_<MM/YY>`** (`Q<1-4>/<YY>`, `FY/<YY>`).
4. Seluruh angka resmi wajib berasal dari lapisan Python deterministik dan tervalidasi `auditor/analytics_auditor.py` serta lolos gerbang bahasa `/humanizer-indonesia`.
