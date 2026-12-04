---
name: fpa-reporting-core
description: Use when building, updating, auditing, or publishing official monthly, quarterly, or annual executive 05 - Reporting workbooks for any business unit covering Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, and Pajak in native Google Sheets.
---

# `fpa-reporting-core`

**Status:** `approved`  
**Pemilik Peran:** `fpa-reporting-agent` (khusus mode pelaporan resmi direksi `05 - Reporting/<Nama Bisnis>`)  
**Kontrak & Rujukan:** `contracts/reporting-standard.schema.json`, `config/templates/reporting_standard.approved.json`, `references/statement-guide.md`, `references/humanizer-style-gate.md`

## 1. Langkah Wajib Awal Sesi & Masukan

1. Tanyakan secara eksplisit `preferensi_ekspor_pdf` (`ya` atau `tidak`). Jika `tidak`, periksa tampilan langsung di Google Sheets. Berkas PDF hanya boleh dibuat jika jawabannya `ya`.
2. Kunci cakupan kerja: `company_id`, `entity_id`, `entity_name` (`05 - Reporting/<Nama Bisnis>`), `period_id`, `period_type` (`Monthly`, `Quarterly`, atau `Yearly`), jalur folder `Bulanan/<YYYY>/` | `Triwulanan/<YYYY>/` | `Tahunan/` (`resolve_workbook_drive_subpath`, dibuat otomatis saat produksi), nama berkas resmi `<Nama Merek>_reporting_<MM/YY>` (atau `Q<1-4>/<YY>`, `FY/<YY>` via `format_workbook_filename`), serta ID live workbook `04 - Analyst/<Nama Bisnis>` yang menjadi sumber data.
3. Jalankan `engine.plan_cycle_production_sequence` (`cycle_dependency_policy`, `operational_start_period = 2026-10`) sebelum menerbitkan `Triwulanan` atau `Tahunan`: periode historis (`< 2026-10`) cukup Triwulanan/Tahunan, periode maju (`>= 2026-10`) penuh Bulanan -> Triwulanan -> Tahunan sambil melewati berkas yang sudah ada. Terapkan `numeric_coloring_policy`: warna hijau/merah angka hanya pada metrik *versus* (`vs Budget`, `vs Bulan Lalu`, `BvA`, `FvA`, `YoY`), bukan pada angka nominal non-*versus*.
4. Validasi kontrak entitas `approved` pada `config/entities/<entity_id>/` (`unit_driver_profile.json`, `group_coa_map.json`) melalui `python tools/validate_phase1_contracts.py`. Jika perusahaan punya dokumen tambahan seperti `company-context.json` atau `kpi-registry.json`, periksa identitas dan periode sebelum memakainya.

## 2. Kontrak Desain Visual, Rumus Live, dan 5 Tab FAT

Seluruh 5 tab presentasi wajib mematuhi kanvas **A4 Landscape** (`hideGridlines: true`, grid mikro 34 kolom lebar `1056 px`, palet WCAG 2.2 AA `#0F3D3E`/`#0D9488` `[F]` dan `#B91C1C`/`#C5221F` `[U]`, kartu KPI `#F4F6F7`, **tanpa `SPARKLINE`**), margin cetak **kiri `1,0 cm` (`0,39"`), kanan `1,0 cm` (`0,39"`), atas `0,2 cm` (`0,08"`), bawah `0,0 cm` (`0,00"`)**, tipografi **`10 pt`** isi tabel (`9 pt` header tebal, `20 pt` angka utama KPI, `10 pt` subbaris KPI dan `Temuan utama`, `9 pt` catatan kaki beserta **legenda 1 baris `Singkatan:` di setiap tab**, tinggi baris `22` hingga `26 px`), dan format label grafik `#,##0.0;(#,##0.0);"-"`.

### Rumus Live 100% (`IMPORTRANGE` Murni) & Temuan Kurasi Live
- Tab pendukung `Data_5_FAT` menyimpan ID live `04 - Analyst` di sel `B1` dan menarik tepat **7 blok array `=IMPORTRANGE($B$1, ...)` murni** (`Laba_Rugi`, `Arus_Kas`, `Proyeksi_Kas`, `Neraca`, `Pajak`, blok ke-6 `K69` untuk `Data_Deret_12B!A78:H97` berisi kurasi temuan dan rekomendasi, serta blok ke-7 `K95` untuk `Data_Deret_12B!A100:N145` berisi komparasi periode 3 siklus berbasis data aktual DuckDB tanpa perkiraan statis) **tanpa `IFERROR` cadangan angka statis**.
- Seluruh **15 kartu KPI** menggunakan rumus teks dinamis `=IF(ISNUMBER(...), "Rp "&...)`, seluruh 5 tabel utama dan 6 grafik mereferensi `Data_5_FAT`, serta kotak 2 kolom **`Temuan utama`** (kiri) dan **`Rekomendasi tindakan`** (kanan) pada setiap tab ditarik 100% live via `COUNTIFS` dan `TEXTJOIN(CHAR(10), TRUE, FILTER(...))` berdasarkan kotak centang di `04 - Analyst`.

### Rujukan Cepat Tata Letak 5 Tab Laporan FAT

| Tab | KPI | Grafik Native | Tabel & Blok Utama | Blok Terlarang di Tab |
| :--- | :---: | :--- | :--- | :--- |
| **Laba Rugi** | 3 | `Waterfall` + `COMBO` (Pendapatan, Laba Bersih & Margin EBITDA: 6B Aktual / 4 Kuartal) | Tabel 8 kolom sesuai siklus (`Bulanan`: MTD & YTD; `Triwulanan`: Qx & YTD; `Tahunan`: FY vs Budget & FY Lalu dengan `n.a.` bila belum lengkap) | `SPARKLINE` |
| **Arus Kas** | 3 | `Waterfall` Aliran Kas + `COMBO` Kualitas Laba vs Kas (6B Aktual / 4 Kuartal) | `Ringkasan Arus Kas` (kiri atas) + `Rekonsiliasi Saldo Bank` (kiri bawah) | `SPARKLINE` |
| **Proyeksi Kas** | 3 | `LINE` 4 Skenario 6 Bulan | Tabel proyeksi 6 bulan (`10 pt`, tinggi baris `26 px`) | `SPARKLINE` |
| **Neraca** | 3 | Tanpa grafik (presisi tabel penuh) | Tabel lebar penuh `B:AG` 3 titik sesuai siklus (`M-2..M`, `Q-2..Qx`, `FY-2..FY`) + `%` perubahan (`n.a.` bila belum lengkap); blok 4 kolom `Rasio Kesehatan Keuangan` (`CR`, `QR`, `NWC`, `DER`, `11 pt`) | `Kontrol Silang 3 Laporan`, `Utang Pajak`, `SPARKLINE` |
| **Pajak** | 3 | `BAR` Horizontal Komposisi Pajak | Matriks 6 kolom acuan Mahkota (`Taxes Borne` & `Taxes Collected`), `Rincian Utang Pajak Buku` (kiri bawah), `Kalender SPT` (kanan bawah) | `SPARKLINE` |

## 3. Alur Eksekusi & Penerbitan 2 Tahap Wajib

1. Susun paket 5 Laporan FAT deterministik (`engine/opsi1_reporting_builder.py`, `engine/sot_fat_5_reports_builder.py`) dan jalankan 6 kontrol silang (*tie-out*) sesuai `references/statement-guide.md`. Jika Neraca sumber belum seimbang, tetapkan status `PROVISIONAL` secara terbuka dan tahan injeksi pajak pasti ke Proyeksi Kas.
2. **Tahap A (Sel & Rumus):** Gunakan `python tools/verify_phase6_readback.py --action prepare` dengan rencana lengkap builder, ID Reporting tujuan, dan lokasi bukti. Contoh perintah tersedia di `README.md`. Baca `Data_5_FAT!K3` di workbook tujuan dan pastikan semua blok impor terisi tanpa galat sebelum mengirim grafik.
3. **Tahap B (Grafik & QA Visual):** Setelah akses impor disetujui, jalankan `--action finish` dengan rencana, ID, dan lokasi bukti yang sama. Perintah ini memeriksa angka, mengirim grafik dalam tahap tersendiri, menyembunyikan `Data_5_FAT`, dan membaca ulang workbook. Gunakan `--action verify` untuk pemeriksaan ulang. Periksa tampilan di Sheets. Ekspor PDF A4 Landscape melalui `engine/pdf_a4_exporter.py` hanya jika `preferensi_ekspor_pdf = ya`.
4. Setorkan ringkasan terverifikasi ke `state/analytics/verifat_history.duckdb`, audit seluruh angka narasi via `auditor/analytics_auditor.py` (JSON Pointer), jalankan `/humanizer-indonesia` (`check_indonesian_prose_hygiene`), dan kunci `readback_receipt.json` sebelum distribusi WA satu arah bebas PII (`local-pii-guard`, `idempotency_key`).

## 4. Kesalahan Umum & Larangan Mutlak (*Red Flags*)

| Pelanggaran yang Dilarang | Aturan Wajib |
| :--- | :--- |
| Mengisi angka KPI atau tabel secara manual / *hardcoded* | Seluruh 15 KPI dan 5 tabel wajib rumus live terhubung ke `Data_5_FAT` (`=IMPORTRANGE`). |
| Menaruh `IFERROR(IMPORTRANGE(...), angka_statis)` | Dilarang membungkus `IMPORTRANGE` dengan angka cadangan; galat koneksi harus terlihat jujur. |
| Mengirim `addChart` bersama `=IMPORTRANGE` baru dalam 1 `batchUpdate` | Wajib 2 tahap (Tahap A sel/rumus -> izin & evaluasi -> Tahap B grafik) agar Google Sheets tidak mereset gaya `Waterfall`/`COMBO`. |
| Menempatkan `Kontrol Silang` atau `Utang Pajak` di tab `Neraca` | Tab `Neraca` khusus 3 periode + `%` + 4 kartu Rasio Kesehatan; `Utang Pajak` ditempatkan di tab `Pajak`. |
| Memakai `SPARKLINE`, `generic_reporting.py`, `ReportLab`, atau mengunggah `.xlsx`/`.pdf`/`.json` ke Drive | Hanya 100% Google Sheets native pada `05 - Reporting/<Nama Bisnis>/`; larangan mencampur kertas kerja 11 sheet `04 - Analyst` atau mengirim SPT ke otoritas pajak. |

## 5. Kakas & *Skill* Pendukung

- Untuk audit internal gunakan `engine/pii_guard.py`, `auditor/analytics_auditor.py`, dan `/humanizer-indonesia`.
- Visual & UI/UX: `/ui-ux-pro-max`, `/generative_ui`.
- Publikasi Google Sheets memakai `tools/verify_phase6_readback.py`. Jalur dan kredensial diterangkan di `README.md`.
