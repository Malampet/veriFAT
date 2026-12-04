# Panduan Ruang Kerja 11 Sheet, Kurasi Temuan, Proyeksi, Skenario, dan Simulasi What-If

**Status:** `approved`  
**Rujukan Untuk:** `fpa-analytical-forecasting-core/SKILL.md`  
**Kontrak Terikat:** `contracts/analyst-standard.schema.json` dan `config/templates/analyst_standard.approved.json`

## 1. Sumber Data, Isolasi Kueri, dan Struktur 11 Sheet

- Seluruh seri waktu historis dibaca dari `state/analytics/verifat_history.duckdb` dalam mode baca saja (`?access_mode=read_only`).
- Profil pendorong sektor dibaca dari `config/entities/<entity_id>/unit_driver_profile.json` untuk entitas aktif. Gunakan registri KPI tambahan bila perusahaan memilikinya dan sumber ambangnya disetujui.
- Untuk permintaan multi-unit, setiap `entity_id` diproses oleh *Ephemeral Worker* terpisah sehingga parameter biaya variabel, musiman, dan tolok ukur margin sektor tidak pernah bercampur.
- Urutan 11 sheet pada workbook `04 - Analyst/<Nama Bisnis>` terkunci: `Panduan_Taktis`, `Data_Fakta_Terpadu`, `Laba_Rugi`, `Neraca`, `Arus_Kas`, `Proyeksi_Kas`, `Pajak`, `Analisis_Pendukung`, `Skenario_dan_Target`, `Simulasi_WhatIf`, dan `Data_Deret_12B` (`hidden: true`).
- Palet warna terkunci: Teal `#0F3D3E` (header), `#E6F4F1` (subtotal), Hijau `#DCFCE7`/`#166534` (favorable `[F]` untuk `BvA` dan `FvA`), Merah `#FEE2E2`/`#991B1B` (unfavorable `[U]` untuk `BvA` dan `FvA`), Amber `#FEF3C7`/`#92400E` (peringatan/sorotan), Zebra `#F8FAFC`, dan Kuning `#FFFBEB` (sel input asumsi).

## 2. Aturan Tata Letak 5 Tab FAT Utama (Bulanan vs Triwulanan/Tahunan)

- Kolom `A:D` dibekukan (`frozenColumnCount: 4`). Setiap operasi `mergeCells` pada judul maupun blok di bawah tabel wajib dipecah di batas indeks kolom `4` (`0..4` dan `4..akhir`).
- **Siklus Bulanan (`18` kolom `A:R`):** hanya menampilkan `Blok 1: MTD (E:K)` (`Actual`, `Budget`, `BvA Rp`, `BvA %`, `FC Prev`, `FvA Rp`, `FvA %`), `Blok 2: YTD (L:Q)` (`Actual`, `Budget`, `BvA Rp`, `BvA %`, `PY`, `YoY %`), dan `Status (R)`. Format warna bersyarat `FvA Rp` dan `FvA %` disamakan persis dengan `BvA Rp` dan `BvA %` dengan polaritas `+1/-1` dan cabang pelindung `N/M`.
- **Siklus Triwulanan (`03`, `06`, `09`) dan Tahunan (`12`):** menambah `Blok 3: FY LE & FoF (S:X)` dan `Blok 4: Rolling 12M (Y:AA)` di sisi kanan, serta `Blok 5 (Deret Bulanan Ac+Fc 12B)` dan `Blok 6A/6B (Arsip Budget & FC Prev 12B)` di bawah blok kurasi temuan. Tidak ada kolom QTD tambahan di 5 tab utama.

## 3. Alur 3 Skill untuk Kurasi Temuan & Rekomendasi Live (`Analyst -> Reporting`)

- Untuk setiap produksi unit dan periode baru, penulisan 20 baris kurasi mengikuti kontrak `contracts/curated-findings.schema.json` (`curated-findings/1`) pada `reports/unit_findings/curated_findings_<entity_id>_<period_id>.json`:
  1. **Analisis Data (`fpa-analytical-forecasting-core`):** Tarik angka aktual dari deret DuckDB (`s12`), `statements`, `analytics_bundle.json`, dan tolok ukur resmi `unit_driver_profile.json`.
  2. **Penyuntingan Bahasa (`/humanizer-indonesia` & `/antislop-copywriting`):** Susun kalimat yang ringkas, lugas, dan alami sesuai konteks sektor unit tersebut; pastikan lolos `scripts/metrik.py` serta larangan mengarang angka target di luar data resmi, profil unit, atau ketentuan pajak (`R-17` & `R-36`).
  3. **Audit Otomatis (`validate_curated_findings`):** `auditor/analytics_auditor.py` menolak berkas bila ada angka tidak terdaftar pada kolam data resmi, ada frasa terlarang `/humanizer-indonesia` atau `/antislop-copywriting`, atau jumlah baris tercentang keluar dari rentang 1 hingga 3 per laporan.
- Tepat di bawah tabel utama masing-masing 5 tab FAT (di atas `Blok 5 & 6` saat Triwulanan/Tahunan), tersedia 4 kandidat baris kurasi pada blok `ANALISIS TEMUAN & REKOMENDASI`:
  - `Laba_Rugi` baris `21..24` -> `Data_Deret_12B!A78:H81`
  - `Arus_Kas` baris `21..24` -> `Data_Deret_12B!A82:H85`
  - `Proyeksi_Kas` baris `17..20` -> `Data_Deret_12B!A86:H89`
  - `Neraca` baris `21..24` -> `Data_Deret_12B!A90:H93`
  - `Pajak` baris `15..18` -> `Data_Deret_12B!A94:H97`
- Kolom `A` memakai validasi kotak centang native `BOOLEAN` (bawaan 2 baris teratas `TRUE`, 2 baris bawah `FALSE`; batas rapi A4 maksimal 3 baris tercentang). Kolom `B` memuat prioritas (`Tinggi`, `Sedang`, `Pantau`), `C:D` Topik/Pos, `E:K` Temuan Berbasis Data, `L:P` Rekomendasi Tindakan, dan `Q:R` PIC & Target.
- `Data_Deret_12B!A78:H97` memformat kolom `G` (`="• "&...`) dan kolom `H` (`="• "&...&" (PIC: "&...&")"`) secara dinamis sehingga saat pengguna mencentang/melepas centang di `04 - Analyst`, isi kotak `Temuan utama` dan `Rekomendasi tindakan` di `05 - Reporting` berubah otomatis tanpa skrip tambahan.

## 4. Lembar Konsolidasi & Simulasi What-If Opsi 3

- **`Analisis_Pendukung`** menyatukan 4 blok vertikal dengan visual persis standar: `Modal_Kerja`, `Belanja_Modal`, `Hist_Trend`, dan `Stat_Proj_FVA`.
- **`Skenario_dan_Target`** menyatukan 2 blok vertikal: `Target_Mat` (atas) dan `Scenario_RO` (bawah).
- **`Simulasi_WhatIf` (Opsi 3, `is_simulation_isolated: true`):**
  - **Blok A (Panel Input Asumsi):** dropdown periode di sel `B6` mencakup seluruh bulan historis (`YYYY-01..YYYY-MM`), `YTD`, `Q1`, `Q2`, `Q3`, `Q4`, dan `FY`; 5 tuas input kuning (`Perubahan Harga Jual %`, `Perubahan Volume %`, `Perubahan HPP %`, `Perubahan OpEx %`, `Tambahan Belanja Modal Rp`). Seluruh rumus penarik baseline dan anggaran bersifat non-volatil (`IF`/`SUM`/`INDEX` ke `Data_Deret_12B`, nol `INDIRECT`/`OFFSET`).
  - **Blok B (Ringkasan Dampak Simulasi):** membandingkan Baseline Periode, Hasil Simulasi, Selisih Rp & %, serta baris `Laba Bersih Simulasi vs Anggaran Periode` (menggunakan anggaran bulanan, YTD, Q1..Q4, atau FY sesuai `B6`).
  - **Blok C (Matriks Sensitivitas 5x5):** memetakan Laba Bersih pada kombinasi Perubahan Harga (`-10%` s.d. `+10%`) dan Perubahan Volume (`-10%` s.d. `+10%`).

## 5. Pemilihan Metode Proyeksi dan Aturan *Fallback*

| Panjang Histori | Metode Utama | Aturan Diagnostik & Batasan |
| :--- | :--- | :--- |
| `>= 12` bulan | `holt_winters_additive` atau `holt_winters_multiplicative` (sesuai `unit_driver_profile.json`) dan `ols_driver_regression` | Laporkan `r_squared`, `p_values` tiap pendorong, `std_error`, `mape_backtest_pct`, serta interval kepercayaan 95% (`lower_bound_95`, `upper_bound_95`). |
| `6` s.d. `11` bulan | *Fallback* ke `linear_trend` atau `exponential_smoothing_simple` | Setel `fallback_applied = true`, isi `fallback_reason` secara eksplisit, dan cantumkan batasan siklus musiman pada `limitations`. |
| `< 6` bulan | *Fallback* ke `moving_average_3m` | Setel `fallback_applied = true`, isi `fallback_reason`, dan tandai proyeksi sebagai indikatif berketidakpastian tinggi. |

Aturan penafsiran statistik: korelasi tinggi ($R^2$ tinggi atau *p-value* kecil) hanya dicatat sebagai sinyal statistik, bukan bukti sebab akibat bisnis tanpa bukti operasional. Hasil *backtesting* (`mape_backtest_pct`) dan `FVA_pp = WAPE_Algo - WAPE_Mgr` dipakai menilai keandalan proyeksi per unit.

## 6. Matriks Skenario & Formula Evaluasi Kriteria Target

- Setiap skenario (`Base`, `Upside`, `Downside`) mencatat `assumption_diffs` (`driver_id`, `delta_pct`, `basis_note`) dengan `is_simulation_isolated = true`.
- **Titik Impas (`breakeven`):** menghitung `breakeven_revenue`, `breakeven_volume`, dan `margin_of_safety_pct` dari struktur biaya pada `unit_driver_profile.json`.
- **Kapasitas Ekspansi (`expansion_capacity`):** menghitung `max_safe_capex` agar `post_expansion_runway_days >= min_cash_runway_days`.
- **Batas Kas 14 Hari (`cash_floor_14d`):** menghitung `required_floor_cash = 14 * peak_daily_burn`, lulus bila `projected_min_cash >= required_floor_cash` pada `Downside`.

## 7. Tata Kelola Konteks Eksternal (`/agent-reach`) & *Maker-Checker*

- Konteks publik hanya boleh dipanggil atas instruksi direksi, melewati `local-pii-guard`, disimpan di `external_context[]` dengan `source: "external_source"`, `source_status: "unverified"`, dan `used_in_formula: false`.
- Prosedur *Maker-Checker* 4 langkah sebelum penguncian rekomendasi: (1) *Maker* mengikat seluruh angka ke JSON Pointer `analytics_bundle.json`, (2) *Checker* menguji korelasi semu OLS, risiko kas 14 hari pada `Downside`, dan batas histori `< 12` bulan, (3) klaim tanpa bukti diturunkan ke `untested`, (4) gerbang `/humanizer-indonesia` (`check_indonesian_prose_hygiene`) dijalankan tanpa mengubah angka terverifikasi.

## 8. Templat Kueri SQL Baca Saja & Format Memo Keputusan

```sql
-- Pergerakan MoM, YoY, dan rolling 12 bulan untuk satu entity_id
SELECT period_id, group_account_code, actual_amount, mom_pct, yoy_pct, rolling_12m_sum
FROM vw_entity_monthly_mom_yoy
WHERE entity_id = ?
ORDER BY period_date;

-- Pemantauan ketahanan kas mingguan dan peak_daily_burn
SELECT week_start_date, closing_balance, peak_daily_burn, runway_days
FROM fact_cash_weekly
WHERE entity_id = ? AND data_status = 'actual'
ORDER BY week_start_date DESC
LIMIT 13;
```

Memo keputusan eksekutif (`render_executive_decision_memo`) mengikuti 5 bagian baku: (1) Ringkasan Keputusan Eksekutif, (2) Angka Resmi Terverifikasi (JSON Pointer RFC 6901), (3) Analisis Penyebab dan Tantangan *Maker-Checker*, (4) Risiko Skenario dan Konteks Eksternal (`unverified`), dan (5) Tindakan Berbatas Waktu.
