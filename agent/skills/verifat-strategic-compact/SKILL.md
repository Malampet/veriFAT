---
name: verifat-strategic-compact
description: Aturan pemadatan konteks pada 3 batas fase aman (adaptasi ECC strategic-compact) saat menjalankan eksekusi multi-unit hingga 10 unit bisnis tanpa pernah memotong perhitungan tie-out atau audit JSON Pointer.
---

# `verifat-strategic-compact`

**Status:** `approved`  
**Pemilik Peran:** `agent-finance` (koordinator multi-unit 2 hingga 10 unit bisnis)

## 1. Tujuan Pemadatan Konteks Terarah

Saat memproses hingga 10 unit bisnis secara berurutan atau paralel, jendela konteks koordinator rentan terisi oleh log transaksi mentah. Pemadatan konteks (*strategic compaction*) hanya boleh dilakukan pada batas fase yang aman agar keputusan konsolidasi, status `PROVISIONAL`, dan *hash* audit tidak pernah hilang.

## 2. Tiga Batas Fase Aman untuk Pemadatan

1. **Batas Aman 1 (Pasca-Preflight 10 Konfigurasi):** Setelah seluruh `unit_driver_profile.json`, `group_coa_map.json`, dan `intercompany_rules.json` tervalidasi lolos kontrak, padatkan rincian mentah konfigurasi menjadi ringkasan daftar `entity_id`, `entity_name`, `sector`, dan `folder_id` aktif.
2. **Batas Aman 2 (Pasca-Eksekusi 10 *Ephemeral Worker*):** Setelah setiap *Ephemeral Worker* selesai menyetor bundel ringkas terverifikasi ke `verifat_history.duckdb` dan menyimpan `analytics_bundle.json`, lepaskan rincian baris transaksi per unit dari konteks koordinator dan simpan hanya `bundle_sha256`, KPI kunci, serta status `PROVISIONAL`.
3. **Batas Aman 3 (Pasca-Eliminasi Antarunit Sebelum Publikasi):** Setelah `group_consolidation_engine.py` membuktikan `SUM(unit dalam cakupan) - Eliminasi = Konsolidasi` (`revenue_tie_out_diff == 0.00`) dan `group_consolidation_bundle.json` tersimpan di disk, padatkan log kueri perantara sebelum menyusun memo direksi dan publikasi Google Sheets.

## 3. Zona Larangan Pemadatan Mutlak

Dilarang keras memadatkan konteks pada kondisi berikut:
- Di tengah perhitungan 6 kontrol silang (*tie-out*) 5 Laporan FAT atau pencocokan eliminasi seluruh unit dalam cakupan.
- Di tengah proses verifikasi *Maker-Checker* atau audit JSON Pointer oleh `auditor/analytics_auditor.py`.
- Di tengah urutan panggilan mutasi Google Sheets (`copy-sheet` -> `raw-batch` -> `readback`) sebelum `readback_receipt.json` tercatat lengkap.

## 4. Artefak Wajib Bertahan Pasca-Pemadatan

Setiap ringkasan hasil pemadatan wajib tetap mempertahankan: `company_id`, `period_id`, `preferensi_ekspor_pdf`, daftar `entity_id` dan `entity_name` aktif, daftar `provisional_entities`, seluruh `bundle_sha256`, dan peta `folder_id` dari registri folder aktif milik perusahaan.
