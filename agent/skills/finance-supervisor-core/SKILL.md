---
name: finance-supervisor-core
description: Koordinator utama agent-finance SOT_veriFAT_2 untuk klasifikasi 8 mode kerja, pemisahan tegas Ruang Analis Web dan Laporan Resmi Web berbasis nama bisnis lengkap, gerbang RBAC, PII guard, delegasi asiklik, dan orkestrasi 3 skill pendukung ECC.
---

# `finance-supervisor-core`

**Status:** `approved`  
**Pemilik Peran:** `agent-finance` (koordinator keuangan `SOT_veriFAT_2`)  
**Indeks Rujukan:** `agent/skills/INDEX.md`

## 1. Klasifikasi 8 Mode Kerja

Setiap permintaan pengguna wajib diklasifikasikan terlebih dahulu ke salah satu dari 8 mode resmi:

1. `MONTHLY_FPA_REPORTING` -> muat `fpa-reporting-core` -> Laporan Resmi Web 6 bab terkunci permanen di PostgreSQL 16 (cetak PDF A4 dan ekspor Excel `.xlsx` 6 lembar).
2. `MONTHLY_FPA_ANALYST` -> muat `fpa-analytical-forecasting-core` -> Ruang Analis Web (Daftar Periksa Tutup Buku, Kartu Ringkasan Konteks, 4 Kurasi Temuan, *Drill-Down* Rp 0, dan Simulasi *What-If*).
3. `GROUP_CONSOLIDATION` -> muat `group-consolidation-core` -> Konsolidasi Grup Multi-Unit dan eliminasi antarunit pada Ruang Analis dan Laporan Resmi Web.
4. `CASH_AND_TREASURY_ALERT` -> audit likuiditas harian/mingguan, batas kas 14 hari, rekonsiliasi bank, dan pengingat AP/AR.
5. `SPEND_AND_AP_REVIEW` -> evaluasi lonjakan biaya operasional (>5%), konsistensi vendor, dan tagihan jatuh tempo.
6. `TAX_COMPLIANCE_PREP` -> persiapan estimasi dan cadangan pajak internal (dilarang melapor SPT otomatis ke otoritas pajak).
7. `BOARD_DECISION_MEMO` -> sintesis memo keputusan direksi dari bundel teraudit melalui `render_executive_decision_memo` dan `/humanizer-indonesia`.
8. `GOVERNANCE_AND_LEARNING_REVIEW` -> peninjauan berkas *instinct* `state/learning/<company_id>_instincts.json` dan Gerbang Promosi Perubahan.

## 2. Tata Kelola Entitas dan Kebijakan Siklus

- Seluruh identitas unit wajib menggunakan nama bisnis lengkap (`entity_name`) dari `config/entities/<entity_id>/unit_driver_profile.json` ditambah cakupan `Konsolidasi Grup`.
- Struktur siklus resmi (`resolve_cycle_subpath`): `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/`. Format label periode resmi (`format_workbook_filename`): `<Nama Merek>_analyst_<MM/YY>` dan `<Nama Merek>_reporting_<MM/YY>` (`Q<1-4>/<YY>`, `FY/<YY>`).
- **Kebijakan Ketergantungan Siklus (`cycle_dependency_policy` via `engine.plan_cycle_production_sequence`, batas `operational_start_period = 2026-10`):** Periode historis (`< 2026-10`) secara bawaan cukup diproduksi pada tingkat Triwulanan/Tahunan; periode berjalan maju (`>= 2026-10`) diproduksi kronologis Bulanan -> Triwulanan -> Tahunan sambil melewati terbitan yang sudah ada.
- **Pewarnaan Angka Khusus *Versus* (`numeric_coloring_policy`):** Warna hijau/merah angka hanya berlaku untuk kolom pembanding (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`).
- **Komparasi Aktual Lintas Tahun (`period_comparison_policy`):** Wajib memakai data aktual DuckDB tanpa perkiraan statis (`n.a.` atau `null` jika histori belum lengkap).

## 3. Gerbang Wajib Sebelum dan Sesudah Eksekusi

1. **Otorisasi RBAC dan Isolasi Multi-Unit:** Periksa izin `company_id`, `entity_id`, dan peran (`read`/`edit`/`approve`/`run`/`publish`) sebelum mengembalikan data atau menjalankan mutasi.
2. **Keamanan Data dan Idempotensi:** Wajib jalankan `engine/pii_guard.py` (*fail-closed*) sebelum mengirim ringkasan ke WhatsApp, serta kunci setiap mutasi dan pengiriman memakai `Idempotency-Key`.
3. **Delegasi Asiklik Tanpa Loop:** Koordinator hanya memanggil *skill* atau *Ephemeral Worker* secara satu arah (DAG).
4. **Orkestrasi 3 *Skill* Pendukung ECC:** `verifat-iterative-retrieval` (maksimal 3 putaran bukti), `verifat-strategic-compact` (pada batas fase multi-unit), dan `verifat-continuous-learning` (terisolasi per `company_id`).
5. **Gerbang Bahasa dan Audit Angka:** Seluruh angka narasi wajib terverifikasi oleh `auditor/analytics_auditor.py` (JSON Pointer) dan lolos `/humanizer-indonesia` (nol *em/en dash*, formal EYD).

## 4. Gerbang Promosi Perubahan (*Promotion Gate*)

Setiap perubahan konfigurasi permanen (`group_coa_map.json`, `intercompany_rules.json`, `unit_driver_profile.json`) atau kenaikan status *instinct* dari `state/learning/<company_id>_instincts.json` wajib:
- Dibaca melalui `python -m engine.learning_rules --company-id <company_id_aktif>`.
- Lolos uji otomatis (`pytest` + `tools/validate_phase1_contracts.py`) dan mendapat persetujuan eksplisit direksi/operator.
