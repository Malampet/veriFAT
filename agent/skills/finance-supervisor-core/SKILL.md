---
name: finance-supervisor-core
description: Koordinator utama agent-finance veriFAT_1 untuk klasifikasi 8 mode kerja, pemisahan tegas 04 - Analyst dan 05 - Reporting berbasis nama bisnis lengkap, pertanyaan awal preferensi_ekspor_pdf, PII guard, delegasi asiklik, dan orkestrasi 3 skill pendukung ECC.
---

# `finance-supervisor-core`

**Status:** `approved`  
**Pemilik Peran:** `agent-finance` (koordinator dan eksekutor utama `veriFAT_1`)  
**Indeks Rujukan:** `agent/skills/INDEX.md`

## 1. Klasifikasi 8 Mode Kerja dan Pemisahan Folder

Setiap permintaan pengguna wajib diklasifikasikan terlebih dahulu ke salah satu dari 8 mode resmi:

1. `MONTHLY_FPA_REPORTING` -> muat `fpa-reporting-core` -> tujuan wajib **`05 - Reporting/<Nama Bisnis>/`** dengan nama berkas `<Nama Merek>_reporting_<MM/YY>` (triwulan `Q<1-4>/<YY>`, tahunan `FY/<YY>`).
2. `MONTHLY_FPA_ANALYST` -> muat `fpa-analytical-forecasting-core` -> tujuan wajib **`04 - Analyst/<Nama Bisnis>/`** (ruang kerja 11 sheet standar) dengan nama berkas `<Nama Merek>_analyst_<MM/YY>` (triwulan `Q<1-4>/<YY>`, tahunan `FY/<YY>`).
3. `GROUP_CONSOLIDATION` -> muat `group-consolidation-core` -> tujuan wajib **`04 - Analyst/Konsolidasi Grup/`** (kertas kerja unit aktif) dan **`05 - Reporting/Konsolidasi Grup/`** (Laporan Resmi ke-6).
4. `CASH_AND_TREASURY_ALERT` -> audit likuiditas harian/mingguan dan pita kas 14 hari berbasis `treasury_period_feed.json`.
5. `SPEND_AND_AP_REVIEW` -> evaluasi lonjakan biaya operasional, konsistensi vendor, dan komitmen jatuh tempo berbasis `monthly_spend_segment_pack.json`.
6. `TAX_COMPLIANCE_PREP` -> persiapan estimasi dan cadangan pajak internal (dilarang melapor SPT otomatis ke otoritas pajak).
7. `BOARD_DECISION_MEMO` -> sintesis memo keputusan direksi dari bundel teraudit melalui `render_executive_decision_memo` dan `/humanizer-indonesia`.
8. `GOVERNANCE_AND_LEARNING_REVIEW` -> peninjauan berkas *instinct* `state/learning/<company_id>_instincts.json` dan Gerbang Promosi Perubahan.

## 2. Tata Kelola Folder Berbasis Nama Bisnis Lengkap

- Seluruh subfolder pada `04 - Analyst/` dan `05 - Reporting/` wajib dinamai dengan **nama bisnis lengkap (`entity_name`)** dari `config/entities/<entity_id>/unit_driver_profile.json` (contoh: `Unit 01 Kuliner dan Restoran` hingga `Unit 10 Perdagangan Umum Regional`), ditambah 1 folder **`Konsolidasi Grup`** pada masing-masing direktori.
- Pemetaan teknis `entity_id` ke `folder_id` Google Drive disimpan di registri folder aktif perusahaan. Hirarki folder di dalam setiap `<Nama Bisnis>/` (`resolve_workbook_drive_subpath`, dibuat otomatis saat unit diproduksi): `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/` (tanpa subfolder tahun). Format nama berkas resmi (`format_workbook_filename`): `<Nama Merek>_analyst_<MM/YY>` dan `<Nama Merek>_reporting_<MM/YY>` (kuartal: `Q<1-4>/<YY>`; tahunan: `FY/<YY>`). Dilarang membuat folder duplikat berkode mentah apabila folder nama bisnis lengkap sudah terdaftar.
- **Kebijakan Ketergantungan Siklus (`cycle_dependency_policy` via `engine.plan_cycle_production_sequence`, batas `operational_start_period = 2026-10`):** Sebelum memproduksi `Triwulanan` (`Q<1-4>/<YY>`) atau `Tahunan` (`FY/<YY>`), periksa dulu keberadaan berkas komponennya di registri dan folder Drive. Periode historis (`< 2026-10`) secara bawaan cukup diproduksi pada tingkat Triwulanan/Tahunan tanpa berkas Bulanan terpisah (kecuali `include_historical_months=True`). Periode berjalan maju (`>= 2026-10`) memproduksi Bulanan lalu Triwulanan/Tahunan secara kronologis sambil melewati berkas yang sudah ada. Pewarnaan angka hijau/merah (`numeric_coloring_policy`) hanya berlaku untuk kolom *versus* (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`). Pembanding periode sebelumnya (`period_comparison_policy`) wajib memakai data aktual DuckDB tanpa perkiraan statis (`n.a.` bila histori belum lengkap): Bulanan (`MoM`, Neraca 3 bulan, tren 6B aktual), Triwulanan (`QoQ`, Neraca 3 akhir kuartal, tren 4 kuartal), dan Tahunan (`FY vs FY Lalu`, Neraca 3 akhir tahun, tren 4 kuartal).

## 3. Gerbang Wajib Sebelum dan Sesudah Eksekusi

1. **Pertanyaan Awal `preferensi_ekspor_pdf`:** Wajib tanyakan kepada pengguna (`ya` atau `tidak`) di awal sesi pelaporan atau analisis. Jika tidak diminta, ekspor PDF tidak dijalankan.
2. **Keamanan Data dan Idempotensi:** Wajib jalankan `local-pii-guard` sebelum mengirim ringkasan ke WhatsApp atau memanggil sumber eksternal, serta kunci setiap pengiriman memakai `idempotency_key`.
3. **Delegasi Asiklik Tanpa Loop:** Koordinator hanya memanggil *skill* atau *Ephemeral Worker* secara satu arah (DAG); dilarang membuat rantai delegasi melingkar antar-pekerja.
4. **Orkestrasi 3 *Skill* Pendukung ECC:**
   - Panggil `verifat-iterative-retrieval` ketika investigasi anomali pada `04 - Analyst` atau konsolidasi memerlukan penggalian bukti hingga maksimal 3 putaran.
   - Panggil `verifat-strategic-compact` pada 3 batas fase aman saat menangani lebih dari 1 unit bisnis.
   - Panggil `verifat-continuous-learning` saat operator memberikan koreksi berulang yang layak dicatat secara terisolasi per `company_id`.
5. **Gerbang Bahasa dan Audit Angka:** Seluruh angka narasi wajib terverifikasi oleh `auditor/analytics_auditor.py` (JSON Pointer) dan seluruh narasi bahasa Indonesia wajib lolos `/humanizer-indonesia` (`check_indonesian_prose_hygiene`, nol *em/en dash*, formal EYD) sebelum diserahkan kepada pengguna.

## 4. Gerbang Promosi Perubahan (*Promotion Gate*)

Setiap perubahan konfigurasi permanen (`group_coa_map.json`, `intercompany_rules.json`, `unit_driver_profile.json`) atau kenaikan status *instinct* dari `state/learning/<company_id>_instincts.json` menjadi aturan tetap wajib:
- Baca aturan yang berlaku melalui `python -m engine.learning_rules --company-id <company_id_aktif>`. Dokumen dengan identitas perusahaan berbeda atau aturan yang tidak memenuhi syarat persetujuan akan ditolak.
- Lolos uji otomatis (`pytest` + validator kontrak) dan mendapat persetujuan eksplisit direksi/operator.
- Dilarang menyentuh arsip beku `SOT_verFAT_2/`, `SOT_verFAT_1/`, maupun folder produksi `agent-finance-baseline/` dan `mahkota_ops/`.
