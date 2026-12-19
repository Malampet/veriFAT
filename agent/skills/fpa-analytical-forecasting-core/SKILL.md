---
name: fpa-analytical-forecasting-core
description: Use when building, updating, auditing, or running Ruang Analis Web and Anggaran & Prakiraan for any business unit covering 5 FAT statements, curated findings, Drill-Down, 9 budgeting/forecasting methods, and What-If simulation.
---

# `fpa-analytical-forecasting-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (Ruang Analis dan Perencanaan veriFAT Web)  
**Kontrak & Rujukan:** `contracts/analyst-standard.schema.json`, `references/forecasting-and-scenarios.md`, `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi & Isolasi Multi-Unit

1. Kunci cakupan `company_id`, `entity_id`, `entity_name`, `period_id`, siklus (`Bulanan`, `Triwulanan`, atau `Tahunan`), serta profil unit pada `config/entities/<entity_id>/unit_driver_profile.json`.
2. Pada temuan kuantitatif, tulis satu metrik per kalimat dengan nama metrik, nilai, dan satuan yang sesuai rujukan. Isi `evidence_refs` atau `verified_values[].bundle_path` dengan jalur tepat ke metrik yang disebut.
3. Jalankan `engine.plan_cycle_production_sequence` sebelum membangun `Triwulanan` atau `Tahunan` dan terapkan `numeric_coloring_policy` (warna hijau/merah khusus kolom *versus*: `BvA`, `FvA`, `YoY`, `FoF`, `Delta`).
4. Pada analisis multi-unit, jalankan pola *Ephemeral Worker* per `entity_id` dan aktifkan `verifat-strategic-compact` agar parameter sektor tidak bercampur.

## 2. Mesin Perhitungan dan Komponen Ruang Analis Web

Seluruh komputasi dijalankan lewat `engine/fat_statements.py`, `engine/fpa_analytics_engine.py`, `engine/period_comparison.py`, dan `web/backend/services/financial_reports.py` dengan pembacaan DuckDB mode baca saja (`read_only`).

- **Daftar Periksa Tutup Buku:** Papan 4 tahap lintas unit (`Unggah Aktual`, `Rekonsiliasi Bank`, `Kurasi Temuan`, `Terbit Laporan`).
- **Kartu Ringkasan Konteks:** Sorotan otomatis maksimal 3 metrik varians sesuai bab aktif (tanpa kotak chat di Web).
- **Kurasi 4 Kandidat Temuan:** 4 baris per laporan FAT (minimal 1, maksimal 3 terpilih) tervalidasi `auditor/analytics_auditor.py` (`validate_curated_findings`) sebelum diterbitkan ke Laporan Resmi Web.
- **Penelusuran Akun (*Drill-Down*):** Rincian buku besar dan jembatan varians hingga selisih `Rp 0`.
- **Anggaran & Prakiraan (9 Metode):** 4 metode anggaran (`Driver-Based`, `Incremental`, `Zero-Based`, `Flexible`) dan 5 metode prakiraan (`Driver-Based`, `Holt-Winters`, `Hybrid`, `Linear Trend`, `Moving Average 3M`) dengan 4 pendorong berskor (bobot 100).
- **Simulasi *What-If* Terisolasi:** Skenario perubahan pendapatan, biaya, dan kas yang tidak pernah menimpa angka buku besar aktual.

## 3. Larangan Mutlak (*Red Flags*)

- Dilarang menimpa angka aktual resmi dengan hasil simulasi *What-If* atau menebak angka di luar sumber `Decimal`.
- Dilarang mencampur draf Ruang Analis yang belum lolos 6 *tie-out* `Rp 0` ke arsip Laporan Resmi Web.
- Konteks eksternal (jika diminta direksi) wajib berlabel `external_source`, `source_status: unverified`, dan `used_in_formula: false`.
