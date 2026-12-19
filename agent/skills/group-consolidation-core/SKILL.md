---
name: group-consolidation-core
description: Jalankan konsolidasi grup multi-unit bisnis di veriFAT Web dengan agregasi bottom-up, eliminasi antarunit per bulan, kontrol nol selisih Rp 0, blokir otomatis saat blocked_mismatch, dan penerbitan Laporan Resmi Konsolidasi Grup terkunci permanen.
---

# `group-consolidation-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (mode konsolidasi direksi induk)  
**Rujukan Detail:** `references/consolidation-rules.md` dan `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi

1. Kunci daftar `entity_id` cakupan sesuai `group_scope_entity_ids` beserta `entity_name`, `period_id`, dan siklus (`Bulanan`, `Triwulanan`, atau `Tahunan`).
2. Terapkan `cycle_dependency_policy`, `numeric_coloring_policy` (hijau/merah khusus kolom *versus*), dan `period_comparison_policy` (pembanding lintas tahun wajib mencakup seluruh unit aktif pada periode pembanding; tampilkan `n.a.`/`null` jika cakupan belum setara).
3. Aktifkan `verifat-strategic-compact` pada batas fase saat memproses banyak unit bisnis.

## 2. Kontrak Masukan Wajib

- `config/group/group_consolidation_map.json` dan `config/group/intercompany_rules.json`.
- Berkas tiap unit: `config/entities/<entity_id>/group_coa_map.json` dan `unit_driver_profile.json`.
- Snapshot `state/analytics/verifat_history.duckdb` mode baca saja berisi deret historis terverifikasi per `entity_id`.

## 3. Alur Konsolidasi Deterministik (Ruang Analis -> Laporan Resmi Web)

1. **Agregasi 5 FAT *Bottom-Up* (`engine/group_5_fat_aggregator.py`):** Muat seluruh unit aktif dari DuckDB (`read_only`), petakan ke COA Grup, lalu hitung `SUM(unit dalam cakupan) - Eliminasi IC = Konsolidasi` dengan Python `Decimal`.
2. **Eliminasi Antarunit Per Bulan:** Periksa setiap unit dan setiap bulan dalam siklus. Cocokkan bukti pasangan penjual dan pembeli untuk setiap aturan aktif di `intercompany_rules.json`. Unit yang belum menyerahkan buku dicatat pada `provisional_entities`.
3. **Kontrol Rekonsiliasi Grup Wajib (`Rp 0`):** Kunci persamaan `SUM(unit) - Eliminasi = Konsolidasi` pada Laba Rugi, Neraca, Arus Kas, Proyeksi Kas, dan Pajak. Jika `consolidation_status == "blocked_mismatch"`, sistem wajib menolak penerbitan Laporan Resmi Konsolidasi Grup (`HTTP 422`).
4. **Propagasi Status `PROVISIONAL` dan Pita Risiko Unit:** Cocokkan pita risiko kas tiap unit (`red` `< 14H`, `amber` `< 28H`, `green` `>= 28H`) secara *bottom-up* dan cantumkan tolok ukur sektor (`sector_net_margin_min_pct`).
5. **Temuan Strategis Grup:** Kurasi temuan grup tervalidasi `auditor/analytics_auditor.py` sebelum menerbitkan Laporan Resmi Konsolidasi Grup ke PostgreSQL 16 (siap cetak PDF A4 dan ekspor Excel `.xlsx` 6 lembar).

## 4. Batasan dan Larangan Mutlak

- Dilarang memuat transaksi mentah seluruh unit sekaligus ke satu prompt koordinator; gunakan bundel ringkas terverifikasi dari DuckDB.
- Dilarang membandingkan margin mentah lintas sektor tanpa tolok ukur sektor atau mengompensasikan rugi pajak lintas badan hukum PT.
- Dilarang menerbitkan Laporan Resmi Konsolidasi Grup saat `consolidation_status == "blocked_mismatch"` atau menjumlahkan angka konsolidasi secara manual di teks percakapan.
