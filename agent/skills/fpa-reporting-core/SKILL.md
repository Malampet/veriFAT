---
name: fpa-reporting-core
description: Use when building, auditing, or publishing official monthly, quarterly, or annual executive 6-chapter Laporan Resmi in veriFAT Web (PDF A4, local Excel .xlsx, and WhatsApp summary) for any business unit.
---

# `fpa-reporting-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (pelaporan resmi direksi veriFAT Web)  
**Kontrak & Rujukan:** `contracts/reporting-standard.schema.json`, `references/statement-guide.md`, `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi & Validasi Masukan

1. Kunci cakupan kerja: `company_id`, `entity_id`, `entity_name`, `period_id`, dan siklus (`Bulanan`, `Triwulanan`, atau `Tahunan`).
2. Validasi kontrak entitas pada `config/entities/<entity_id>/` (`unit_driver_profile.json`, `group_coa_map.json`) melalui `python tools/validate_phase1_contracts.py`.
3. Terapkan `cycle_dependency_policy` (`engine.plan_cycle_production_sequence`), `numeric_coloring_policy` (hijau/merah khusus kolom *versus*), dan `period_comparison_policy` (data aktual lintas tahun dari DuckDB, tampilkan `n.a.`/`null` jika belum lengkap).

## 2. Struktur 6 Bab Laporan Resmi Web dan Keluaran Cetak

1. **Ikhtisar Eksekutif:** Ringkasan kartu KPI utama, sorotan varians, dan status kesehatan kas.
2. **Laba Rugi:** Grafik *Waterfall* aliran penjualan ke laba bersih, grafik tren pendapatan/laba bersih, dan tabel komparasi siklus.
3. **Arus Kas:** Grafik aliran kas operasi, investasi, pendanaan, serta tabel ringkasan arus kas dan rekonsiliasi saldo kas akhir.
4. **Proyeksi Kas:** Grafik 4 skenario kas 6 bulan ke depan terhadap batas minimum kas 14 hari dan tabel proyeksi bulanan.
5. **Neraca:** Tabel 3 periode sesuai siklus (`M-2..M`, `Q-2..Qx`, `FY-2..FY`) beserta 4 kartu Rasio Kesehatan Keuangan (`CR`, `QR`, `NWC`, `DER`).
6. **Pajak:** Komposisi pajak (`Taxes Borne` dan `Taxes Collected`), rincian utang pajak buku, dan status pelaporan internal.

Keluaran resmi:
- **Arsip Terkunci Permanen:** Disimpan pada tabel `publications` PostgreSQL 16 (bersifat baca-saja permanen setelah terbit).
- **Cetak PDF A4:** Skala `1.00`, tepat 1 halaman per bab, mendukung orientasi Potret maupun Lanskap.
- **Ekspor Lokal Excel `.xlsx`:** 6 lembar kerja terstruktur (`openpyxl`) langsung dari veriFAT Web.
- **Ringkasan WhatsApp:** Dikirim melalui `verifat-bot` hanya setelah terbitan berstatus `VERIFIED`, bebas PII (`engine/pii_guard.py`), dan izin `VERIFAT_BOARD_DELIVERY_ENABLED` aktif.

## 3. Alur Eksekusi Wajib

1. Hitung 5 Laporan FAT deterministik melalui `engine/fat_statements.py` dan `web/backend/services/financial_reports.py`.
2. Jalankan 6 pemeriksaan keseimbangan (`TO-1` sampai `TO-6`) hingga seluruh selisih `Rp 0`. Jika Neraca belum seimbang, tandai `is_provisional: true` dan tahan penerbitan resmi.
3. Audit seluruh narasi temuan dan rekomendasi via `auditor/analytics_auditor.py` (nol angka karangan) dan `/humanizer-indonesia`.
4. Terbitkan ke arsip terkunci `publications` dengan `Idempotency-Key` dan otorisasi peran `publish`.

## 4. Larangan Mutlak (*Red Flags*)

- Dilarang menerbitkan laporan resmi yang memiliki selisih *tie-out* bukan `Rp 0` atau angka hardcoded di luar mesin hitung `Decimal`.
- Dilarang mengubah atau menimpa baris arsip pada tabel `publications`; koreksi wajib diterbitkan sebagai edisi baru.
- Dilarang mengirim pesan WhatsApp yang mengandung PII mentah atau mengirim SPT otomatis ke otoritas pajak.
