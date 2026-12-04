---
name: group-consolidation-core
description: Jalankan konsolidasi unit bisnis yang tercantum pada konfigurasi aktif dengan pemisahan tegas antara kertas kerja 12 tab 04 - Analyst/Konsolidasi Grup dan 6 tab A4 Landscape 05 - Reporting/Konsolidasi Grup (100% live IMPORTRANGE), eliminasi antarunit, kontrol nol selisih, dan arsitektur temuan 2 lapis.
---

# `group-consolidation-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (mode konsolidasi direksi induk)  
**Rujukan Detail:** `references/consolidation-rules.md` dan `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi

1. Konfirmasi `preferensi_ekspor_pdf` (`ya` atau `tidak`) untuk memo eksekutif konsolidasi lokal. Jika tidak diminta, ekspor PDF tidak dijalankan.
2. Kunci daftar `entity_id` cakupan sesuai `group_scope_entity_ids` beserta `entity_name`, `period_id`, siklus (`Triwulanan` atau `Tahunan`), dan jalur folder `Triwulanan/<YYYY>/` atau `Tahunan/` (`Konsolidasi Grup_analyst_Q<1-4>/<YY>` / `FY/<YY>` dan `Konsolidasi Grup_reporting_Q<1-4>/<YY>` / `FY/<YY>`). Terapkan `cycle_dependency_policy` (`operational_start_period = 2026-10`), `numeric_coloring_policy` (hijau/merah khusus kolom *versus*), dan `period_comparison_policy` (pembanding lintas tahun wajib mencakup seluruh unit aktif pada periode pembanding; tampilkan `n.a.` bila cakupan belum setara).
3. Aktifkan `verifat-strategic-compact` untuk menjaga pemadatan konteks pada 3 batas fase saat memproses seluruh unit.

## 2. Kontrak Masukan Wajib

- `config/group/group_consolidation_map.json` dan `config/group/intercompany_rules.json`.
- Berkas tiap unit: `config/entities/<entity_id>/group_coa_map.json` dan `unit_driver_profile.json`.
- Snapshot `state/analytics/verifat_history.duckdb` mode baca saja berisi deret historis terverifikasi per `entity_id`, serta arsip `reports/unit_findings/curated_findings_<entity_id>_<period>_<cycle>.json`.

## 3. Alur Konsolidasi Deterministik (Split `04 - Analyst` dan `05 - Reporting`)

1. **Agregasi 5 FAT *Bottom-Up* (`engine/group_5_fat_aggregator.py`):** Muat seluruh unit aktif dari `verifat_history.duckdb` (`read_only`), petakan ke COA Grup, lalu hitung `SUM(unit dalam cakupan) - Eliminasi IC = Konsolidasi` dengan Python `Decimal`.
2. **Eliminasi antarunit per bulan.** Periksa setiap unit dan setiap bulan dalam siklus. Cocokkan bukti pasangan penjual dan pembeli untuk setiap aturan aktif di `intercompany_rules.json`. Sajikan hasil di `Eliminasi_IC_dan_COA`. Unit yang belum memberikan buku tetap dicatat sebagai belum lengkap.
3. **Kontrol Rekonsiliasi Grup Wajib (`Rp 0`):** Kunci persamaan `SUM(unit dalam cakupan) - Eliminasi = Konsolidasi` pada penutup `MTD`, akumulasi siklus (`Qx` atau `FY`), `YTD`, `Neraca`, `Arus Kas`, `Proyeksi Kas`, dan `Pajak`. Jika status `blocked_mismatch`, tahan penerbitan `05 - Reporting/Konsolidasi Grup`.
4. **Propagasi Status `PROVISIONAL` dan Pita Risiko Tiap Unit:** Cocokkan pita risiko kas tiap unit (`red` `< 14H`, `amber` `< 28H`, `green` `>= 28H`) secara *bottom-up* dengan workbook unit serta cantumkan tolok ukur sektor (`sector_net_margin_min_pct`).
5. **Arsitektur Temuan 2 Lapis:**
   - **Lapis 1 (Log Eskalasi Otomatis):** Saring hanya temuan `priority == "Tinggi"` milik unit berisiko (`red`/`amber`, margin di bawah sektor, `PROVISIONAL`, atau gagal lantai 14H) ke Blok D tab `Peringkat_dan_Atribusi_Unit`.
   - **Lapis 2 (24 Temuan Strategis Grup):** Kurasi 6 tab x 4 kandidat (`Ringkasan_Grup`, `Laba_Rugi`, `Arus_Kas`, `Proyeksi_Kas`, `Neraca`, `Pajak`) tervalidasi `validate_group_curated_findings`, letakkan Blok C `Ringkasan_Grup` pada baris tetap di atas Blok D, lalu alirkan live ke Reporting melalui `Data_Deret_12B!A80:H103`.

## 4. Keluaran Resmi (Terpisah Tegas di Dua Folder `Konsolidasi Grup`)

- **`04 - Analyst/Konsolidasi Grup/` (`opsi1_group_analyst_builder.py`, 12 Tab Hibrida):** `Panduan_Taktis`, `Data_Fakta_Grup`, 5 Tab FAT Konsolidasi dengan 1 kolom utama `Konsolidasi` (rincian `jumlah seluruh unit aktif - Eliminasi IC` terpusat pada `Data_Fakta_Grup` dan `Eliminasi_IC_dan_COA`, tanpa proxy statis `0,92x`), `Eliminasi_IC_dan_COA`, `Peringkat_dan_Atribusi_Unit` (pengganti PVM homogen + Blok C Kurasi + Blok D Log Eskalasi), `Analisis_Pendukung_Grup`, `Simulasi_Portofolio_Grup` (terisolasi penuh `is_simulation_isolated: true` dengan lintasan proyeksi 3 triwulan ke depan), dan `Data_Deret_12B` (tersembunyi, komparasi periode di `A106:N151` dan identitas sumber di `A154:D154`).
- **`05 - Reporting/Konsolidasi Grup/` (`opsi1_group_reporting_builder.py`, 8 Tab / 6 A4 Landscape):** `Ringkasan Grup` (3 KPI live, papan peringkat unit aktif dengan akumulasi siklus `Qx`/`FY` dan penutup bulan terpisah, 1 grafik BAR Horizontal) + 5 Tab FAT A4 Landscape (6 grafik native, total 7 grafik; komparasi 3 siklus dan Neraca `Q-2..Qx` / `FY-2..FY` dengan pelindung `n.a.`; tab `Pajak` menegaskan agregasi TTC unit aktif non-konsolidasi fiskal SPT Badan RI) + `Data_5_FAT` (8 blok `=IMPORTRANGE` murni termasuk `K108` tanpa `IFERROR` cadangan, terbit 2 tahap) + `Jejak_Audit` (5 *Tie-Out* live termasuk eliminasi IC).
- Blok pajak mengambil `E59:AC67`. Blok ringkasan unit dimulai di `A68` bila cakupan paling banyak 10 unit, atau `A158` untuk cakupan lebih besar. Jumlah baris mengikuti jumlah unit ditambah satu baris tajuk.
- Gunakan `tools/verify_phase6_readback.py` dengan `--action prepare`, lalu `--action finish` sesuai `README.md`. `Jejak_Audit!B13` tetap `PENDING` hingga pemeriksaan akhir menentukan `MATCHED`. Untuk membaca ulang workbook, gunakan `--action verify`.
- Arsip lokal teraudit: `group_consolidation_bundle_<period>.json`, `analytics_findings_group_<period>.json` (JSON Pointer), dan Memo Keputusan Direksi Induk (`render_executive_decision_memo`), tanpa ekspor PDF bila tidak diminta.

## 5. Batasan dan Larangan Mutlak

- Dilarang memuat transaksi mentah 10 unit bisnis sekaligus ke dalam satu prompt koordinator; gunakan bundel ringkas terverifikasi dari `verifat_history.duckdb`.
- Dilarang membandingkan margin mentah lintas sektor tanpa tolok ukur sektor dari `unit_driver_profile.json` atau mengompensasikan rugi pajak lintas badan hukum PT.
- Dilarang menerbitkan `05 - Reporting/Konsolidasi Grup` saat `consolidation_status == "blocked_mismatch"`, memakai `INDIRECT`/`OFFSET`, atau menggunakan `IFERROR` cadangan angka pada `IMPORTRANGE`.
- Dilarang menjumlahkan angka konsolidasi secara manual di teks percakapan.
