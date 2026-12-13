# Dokumen Handoff: veriFAT Web (`v0.2`, Cabang `beta`)

**Versi:** `0.2`  
**Status sistem:** `approved`  
**Waktu pembaruan:** 13 Desember 2026

---

## 1. Arsitektur dan Pembagian Peran Agen

- **Frontend (`web/frontend/`):** Vite + TypeScript + CSS modular (`web/frontend/dist/` disajikan langsung oleh FastAPI) mengikuti spesifikasi sistem desain adaptasi Mercury pada [DESIGN.md](../DESIGN.md). Kontrak peran: [web/frontend/KONTRAK.md](frontend/KONTRAK.md).
- **Backend (`web/backend/`, `web/infra/`, `web/contracts/`):** FastAPI (`/api/v1/*` mencakup Monitoring, Anggaran & Prakiraan, Sumber Data Aktual, Ruang Analis, dan Laporan Resmi), PostgreSQL 16 self-hosted (Docker `verifat-web-postgres`, migrasi `001` sampai `003` dengan trigger arsip terbitan dan versi rencana terkunci permanen), serta DuckDB historis 2026 (`state/analytics/verifat_history.duckdb`, 12 bulan penuh `2026-01` sampai `2026-12`). Kontrak peran: [web/backend/KONTRAK.md](backend/KONTRAK.md) dan [openapi.yaml](contracts/openapi.yaml).
- **Entitas aktif:** 3 unit bisnis (`bu_01_fnb`, `bu_02_retail`, `bu_03_services`) dan 1 konsolidasi grup (`induk_group_01`).
- **Dokumen rujukan utama:** [AGENTS.md](../AGENTS.md), [DESIGN.md](../DESIGN.md), [web/README.md](README.md), dan [web/PARITAS.md](PARITAS.md).

---

## 2. Fitur, Fungsi, dan Output Utama

### A. Sistem Desain Mercury, Navigasi Global, dan Halaman Masuk Glassy
- **Halaman masuk operator:** Latar satu warna putih penuh `100%` (`#FFFFFF`) dengan pendaran radial tipis bernuansa biru-indigo Mercury dan kartu masuk kaca buram (*frosted glass*).
- **Kerangka navigasi:** Bilah navigasi atas dan bilah navigasi bawah ponsel (`<= 767 px`) berwarna biru malam `#141D2E` dengan pemilih unit bisnis/grup tunggal, 4 ruang kerja utama (**Monitoring Harian**, **Anggaran & Prakiraan**, **Ruang Analis**, **Laporan Resmi**), tombol kapsul penuh `999 px` beraksen utama indigo `#5266EB`, kartu beradius `16 px` di atas kanvas `#FBFCFD`, serta bidang masukan beradius `12 px`.
- **Bahasa dan pewarnaan:** Diksi bahasa Indonesia formal sesuai EYD tanpa istilah teknis mentah. Pewarnaan hijau/merah khusus pada kolom pembanding (*versus*) mengikuti arah akuntansi (`higher_is_better`), sedangkan data kosong tampil `"n.a."`.

### B. Kartu KPI 60:40 Interaktif dan Grafik Mercury Dark Glass & Spotlight
- **Kartu KPI 60:40:** Desktop 60% kartu utama gradasi biru malam (angka putih berbobot `500`) di kiri dengan animasi balik 3D atas-bawah (`rotateX(180deg)`) dan 40% berisi 3 kartu ringkas sejajar di kanan dengan menu terapung *spring* (lencana terkunci 1 baris, tersimpan di `localStorage` `verifat_kpi_slots_v1`, tersinkron ke cetak PDF).
- **Grafik Interaktif Mercury Dark Glass & Spotlight ([chart_interact.ts](frontend/src/components/chart_interact.ts)):** Berlaku seragam pada seluruh 5 grafik layar (`Lintasan 12 Bulan`, `Tren Saldo Kas`, `Waterfall Aliran Laba`, `Tren Dual`, dan `Proyeksi Kas 6 Bulan`) dengan gradien batang Mercury, sapuan area saldo kas, garis panduan vertikal *crosshair*, efek *spotlight* peredupan batang non-aktif, cincin halo titik kas, dan kartu tooltip kaca gelap (`rgba(20, 29, 46, 0.94)` buram) anti-terpotong tepi layar (ramah desktop, ketuk ponsel, dan papan ketik `Tab`/`Escape`).

### C. Ruang 1: Monitoring Harian
- **Fungsi:** Pemantauan kas likuid, ketahanan kas terhadap **Batas Aman Kas 14 Hari**, tren kas harian/mingguan interaktif, dan daftar faktur pemasok (filter status, pencarian, serta panel rincian faktur di sisi kanan).
- **Output:** 4 kartu KPI interaktif (11 variabel harian), grafik tren kas interaktif dengan garis batas aman 14 hari, dan tabel kewajiban tagihan pemasok.

### D. Ruang 2: Anggaran & Prakiraan (`Budgeting & Forecasting`)
- **Pemisahan Mode dan Metode:**
  - **Mode Anggaran (`budget`, lintas tahun fiskal `2025` sampai `2028`):** 4 metode terstruktur (`Driver-Based Budgeting` skor 94, `Incremental Budgeting` skor 86, `Zero-Based Budgeting / ZBB` skor 84 dimulai dari `Rp 0` melalui 4 pos paket beban COA `GRP-6100` sampai `GRP-6400` beserta alasan pengajuan, dan `Flexible Budgeting` skor 81 memisahkan biaya tetap bulanan dan biaya variabel `%`).
  - **Mode Prakiraan (`forecast`, ritme Bulanan dan Triwulanan `FvB`):** 5 metode terstruktur (`Driver-Based Rolling Forecast` skor 95, `Holt-Winters Musiman` skor 87, `Hibrida` skor 85, `Regresi Tren Linear` skor 82, dan `Rata-Rata Bergerak 3 Bulan` skor 79).
  - Konfigurasi metode `Anggaran` dan `Prakiraan` tersimpan terpisah pada `planning_scenarios.method_config_json` dan terpisah dari 3 Skenario sensitivitas (`Dasar`, `Optimis`, `Konservatif`).
- **Tata Letak dan Sumber Data:** Matriks kerja 12 bulan lebar penuh (kolom aktual terkunci, kolom proyeksi dapat disunting dalam `Rp juta`), grafik lintasan 12 bulan interaktif, laci geser kanan 2 tab (**Metode & 4 Pendorong** dengan 4 indikator berskor total 100 dan parameter khusus metode, serta **Sumber Data** untuk Data Simulasi, unggah CSV/XLSX pemetaan COA `GRP-*`, dan konektor OAuth Accurate Online & Mekari Jurnal), serta penetapan versi resmi terkunci permanen ke DuckDB (`BvA`, `FvA`, `Proyeksi Kas`).

### E. Ruang 3: Ruang Analis
- **Fungsi:** Pemeriksaan 5 laporan keuangan, pencatatan penjelasan dan usulan koreksi saldo melalui panel inspeksi akun, simulasi sensitivitas, kurasi 4 temuan dan rekomendasi (mendukung pembuatan otomatis via `POST .../analyze-findings`), serta **Rekonsiliasi Laporan** (6 pemeriksaan silang `Rp 0`).
- **Output:** Draf kertas kerja tersimpan di PostgreSQL dan eksekusi terverifikasi (`runs`) siap diterbitkan.

### F. Ruang 4: Laporan Resmi (6 Bab) dan Cetak PDF A4
- **Fungsi:** Penerbitan arsip versi resmi terkunci permanen di PostgreSQL (memblokir penerbitan konsolidasi jika `blocked_mismatch`), pemilihan edisi terbit, dan cetak PDF langsung.
- **Struktur 6 Bab:** Ringkasan Laporan (Waterfall & Tren untuk unit; Matriks Kontribusi Unit & Eliminasi 5 baris untuk konsolidasi grup), Laba Rugi, Arus Kas, Neraca (13 pos bahasa Indonesia resmi dengan pengalih `Posisi 3 Periode` dan `Perbandingan Anggaran`), Proyeksi Kas 6 Bulan, dan Pajak.
- **Output Cetak PDF A4:** Pemilih orientasi **`Potret`** | **`Lanskap`** (`margin 7mm 8mm`), tombol **`Cetak PDF Bab Ini`** (tepat 1 halaman) dan **`Cetak Paket 6 Bab`** (tepat 6 halaman), skala cetak alami `1,00`, tipografi ramah baca usia 40+, Bab 3 Arus Kas 7 baris inti PSAK 2 (`11 pt`), Bab 5 Proyeksi Kas tabel lebar penuh `Rp juta`, serta seluruh elemen tooltip dan *crosshair* disembunyikan saat cetak.

---

## 3. Kondisi Operasional dan Verifikasi Terakhir

- **Server lokal:** FastAPI/Uvicorn berjalan di `http://127.0.0.1:8770` terhubung ke PostgreSQL 16 Docker (`127.0.0.1:5432`) dan DuckDB 2026. Kredensial tersimpan lokal di `web/infra/.env` (tidak disertakan dalam repositori).
- **Backend:** `ruff check web/backend` lulus (0 galat); `pytest web/backend/tests/test_planning_and_sources.py -v` lulus 7/7 terhadap basis data uji terisolasi `verifat_web_test`; migrasi `003_planning_methodologies` aktif pada `verifat_web`.
- **Frontend:** `npm.cmd --prefix web/frontend run typecheck` lulus; `build` lulus; `test` (`format.test.mjs` + `ui.spec.mjs`) lulus 7/7 pada `1440x900`, `768x1024`, dan `390x844` (termasuk uji higiene bahasa, halaman masuk putih penuh glassy, 4 metode Budgeting + 5 metode Forecasting, hover tooltip kaca gelap anti-terpotong, serta cetak PDF A4 6 bab skala `1,00`); `test:e2e` lulus 1/1 terhadap server lokal.

---

## 4. Skill yang Disarankan untuk Sesi Berikutnya

- `verifat-web`: Panduan orkestrasi pembagian tugas `agent-frontend` dan `agent-backend`.
- `antislop-ui` dan `antislop-layoutmobile`: Menjaga kualitas kontras, tata letak responsif, dan target sentuh.
- `humanizer-indonesia`: Menjaga kejelasan dan keformalan diksi bahasa Indonesia.
- `verification-before-completion`: Memastikan setiap perubahan diverifikasi lewat uji nyata sebelum dilaporkan selesai.
