# Dokumen Handoff: veriFAT Web (`v0.1`, Cabang `beta`)

**Versi:** `0.1`  
**Status sistem:** `approved`  
**Waktu pembaruan:** 10 Desember 2026

---

## 1. Arsitektur dan Pembagian Peran Agen

- **Frontend (`web/frontend/`):** Vite + TypeScript + CSS modular (`web/frontend/dist/` disajikan langsung oleh FastAPI). Kontrak peran: [web/frontend/KONTRAK.md](frontend/KONTRAK.md).
- **Backend (`web/backend/`, `web/infra/`, `web/contracts/`):** FastAPI (13 endpoint `/api/v1/*`), PostgreSQL 16 self-hosted (Docker `verifat-web-postgres`, 9 tabel dengan trigger arsip terbitan terkunci permanen), dan DuckDB historis 2026 (`state/analytics/verifat_history.duckdb`, 12 bulan penuh `2026-01` sampai `2026-12`). Kontrak peran: [web/backend/KONTRAK.md](backend/KONTRAK.md) dan [openapi.yaml](contracts/openapi.yaml).
- **Entitas aktif:** 3 unit bisnis (`bu_01_fnb`, `bu_02_retail`, `bu_03_services`) dan 1 konsolidasi grup (`induk_group_01`).
- **Dokumen rujukan utama:** [AGENTS.md](../AGENTS.md), [web/README.md](README.md), dan [web/PARITAS.md](PARITAS.md).

---

## 2. Fitur, Fungsi, dan Output Utama

### A. Navigasi dan Tata Letak Global
- Satu bilah navigasi atas berisi pemilih unit bisnis/grup tunggal, 3 ruang kerja utama (**Monitoring Harian**, **Ruang Analis**, **Laporan Resmi**), dan navigasi bawah di layar ponsel (`<= 640 px`).
- Pemilih waktu kontekstual: rentang tanggal khusus di Monitoring Harian; pemilih siklus adaptif (**Bulanan**, **Triwulanan**, **Tahunan**) dan periode di Ruang Analis serta Laporan Resmi.
- Seluruh diksi memakai bahasa Indonesia formal sesuai EYD tanpa istilah teknis mentah dan tanpa judul berbentuk pertanyaan. Pewarnaan hijau/merah khusus pada kolom pembanding (*versus*) mengikuti arah akuntansi (`higher_is_better`), sedangkan data kosong selalu tampil `"n.a."`.

### B. Kartu KPI 60:40 Interaktif (Monitoring Harian dan Laporan Resmi)
- **Proporsi:** Desktop 60% kartu utama biru kelasi di kiri dan 40% berisi 3 kartu ringkas sejajar di kanan (turun menjadi 1 kolom di ponsel); nilai sekunder hanya menampilkan persentase perubahan, dengan lencana kartu kanan terkunci 1 baris tanpa turun ke bawah.
- **Kartu utama kiri (balik kartu 3D atas-bawah):** Klik kartu memutar kartu secara fisik (`rotateX(180deg)`) tanpa mengubah tinggi kartu. Sisi belakang menampilkan daftar pilihan 1 kolom penuh dengan *scrollbar* tipis halus dan rel ikon kanan berisi tombol Tutup serta Atur Ulang Bawaan (`26 x 26 px`).
- **3 Kartu kecil kanan (menu terapung *spring*):** Klik kartu membuka menu terapung (atau lembar bawah pada ponsel) berisi daftar variabel cakupan halaman/bab aktif dan pratinjau nilai.
- **Perilaku:** Variabel terikat ketat per halaman/bab, bertukar posisi otomatis (*swap*) jika memilih variabel yang sedang tampil di kartu lain, tersimpan otomatis di `localStorage` (`verifat_kpi_slots_v1`), dan tersinkron otomatis ke dokumen cetak PDF.

### C. Ruang 1: Monitoring Harian
- **Fungsi:** Pemantauan kas likuid, ketahanan kas terhadap **Batas Aman Kas 14 Hari**, tren kas harian/mingguan interaktif, dan daftar faktur pemasok (filter status, pencarian, serta panel rincian faktur di sisi kanan).
- **Output:** 4 kartu KPI interaktif (11 variabel harian), grafik tren kas dengan garis batas aman 14 hari, dan tabel kewajiban tagihan pemasok.

### D. Ruang 2: Ruang Analis
- **Fungsi:** Pemeriksaan 5 laporan keuangan, pencatatan penjelasan dan usulan koreksi saldo melalui panel inspeksi akun, simulasi sensitivitas, kurasi 4 temuan dan rekomendasi (mendukung pembuatan otomatis 4 kandidat temuan teraudit via `POST .../analyze-findings`), serta **Rekonsiliasi Laporan** (6 pemeriksaan silang `Rp 0`).
- **Output:** Draf kertas kerja tersimpan di PostgreSQL dan eksekusi terverifikasi (`runs`) siap diterbitkan.

### E. Ruang 3: Laporan Resmi (6 Bab)
- **Fungsi:** Penerbitan arsip versi resmi yang terkunci permanen di PostgreSQL (memblokir penerbitan konsolidasi jika `blocked_mismatch`), pemilihan edisi terbit, dan cetak PDF langsung.
- **Struktur 6 Bab:**
  1. **Ringkasan Laporan:** 4 kartu KPI 60:40 + (untuk unit bisnis) grafik berdampingan **Aliran Penjualan ke Laba Bersih** (*Waterfall* 6 langkah) dan **Tren Pendapatan dan Laba Bersih**, atau (untuk konsolidasi grup) **Tabel Matriks Kontribusi Unit dan Eliminasi** tepat 5 baris (3 unit dengan Pendapatan, Porsi %, Laba Bersih, Margin %, Kas Akhir + 1 baris Eliminasi Antarunit + 1 baris Total Konsolidasi) + maksimal 3 Temuan Utama dan Tindak Lanjut.
  2. **Laba Rugi:** 4 kartu KPI + grafik Waterfall 6 langkah & Tren + tabel rincian + Temuan & Rekomendasi.
  3. **Arus Kas:** 4 kartu KPI + grafik Tren Arus Kas Operasi & Konversi Kas + tabel rincian + Temuan & Rekomendasi.
  4. **Neraca:** 4 kartu KPI + 1 tabel utama **Neraca** dengan 13 nama pos bahasa Indonesia resmi (tanpa kode mentah `GRP-*`) beserta tombol pengalih `Posisi 3 Periode` dan `Perbandingan Anggaran` + Temuan & Rekomendasi.
  5. **Proyeksi Kas:** 4 kartu KPI + grafik Proyeksi Saldo Kas 6 Bulan + tabel proyeksi 6 bulan + Temuan & Rekomendasi.
  6. **Pajak:** 4 kartu KPI + tabel Estimasi Pajak Internal dan status bukti setor + Temuan & Rekomendasi.

### F. Output Cetak PDF A4 (Potret dan Lanskap, Tepat 1 Lembar per Bab)
- **Kontrol cetak:** Pemilih orientasi **`Potret`** | **`Lanskap`** (mengatur aturan `@page` dinamis margin `7mm 8mm`), tombol **`Cetak PDF Bab Ini`** (tepat 1 halaman), dan **`Cetak Paket 6 Bab`** (tepat 6 halaman).
- **Tipografi ramah baca usia 40+:** Skala cetak alami `1,00` pada seluruh 6 bab tanpa penyusutan paksa. Kartu utama `23` sampai `24 pt`, kartu kecil `11,5 pt`, tabel `9,8` sampai `11 pt`, kotak Temuan & Rekomendasi 2 kolom warna batu tulis `10,2` sampai `11 pt`, dan angka SVG grafik cetak `font-size 14,5` (sekitar `10` sampai `11,5 pt` fisik).
- **Penyesuaian khusus cetak per grafik dan bab:**
  - Catatan interaktif bawah grafik (`.chart-bar-info`) disembunyikan saat cetak; grafik **Tren Pendapatan dan Laba Bersih** menampilkan legenda `(Rp juta)` dan angka bulat per batang khusus cetak.
  - **Bab 3 (`Arus Kas`):** Tabel cetak diringkas menjadi 7 baris inti PSAK 2 (`CF-CFO`, `CF-CFI`, `CF-CFF`, `CF-FCF`, `CF-NET`, `CF-BEGIN`, `CF-END`) berhuruf `11 pt`.
  - **Bab 5 (`Proyeksi Kas`):** Tabel cetak 6 bulan memakai lebar penuh 100% dalam satuan `Rp juta` (`Jan '27` sampai `Jun '27`), terpisah bersih dari grafik sehingga nol tumpang tindih di Potret maupun Lanskap.

---

## 3. Kondisi Operasional dan Verifikasi Terakhir

- **Server lokal:** FastAPI/Uvicorn berjalan di `http://127.0.0.1:8770` terhubung ke PostgreSQL 16 Docker (`127.0.0.1:5432`) dan DuckDB 2026. Konfigurasi kredensial tersimpan lokal di `web/infra/.env` (tidak disertakan dalam repositori).
- **Backend:** `ruff check web/backend` lulus (0 galat); `pytest web/backend/tests -v` lulus 44/44 (basis data uji terisolasi `verifat_web_test`).
- **Frontend:** `npm --prefix web/frontend run typecheck` lulus; `build` lulus; `test` (`ui.spec.mjs`) lulus 7/7 pada `1440x900`, `768x1024`, dan `390x844` (termasuk uji geometris nol tumpang tindih lintas 6 bab, skala cetak `1,00`, serta uji PDF nyata Chrome Headless tepat 1 dan 6 halaman untuk Potret dan Lanskap); `test:e2e` lulus 1/1 terhadap server lokal.

---

## 4. Skill yang Disarankan untuk Sesi Berikutnya

- `verifat-web`: Panduan orkestrasi pembagian tugas `agent-frontend` dan `agent-backend`.
- `antislop-ui` dan `antislop-layoutmobile`: Menjaga kualitas kontras, tata letak responsif, dan target sentuh.
- `humanizer-indonesia`: Menjaga kejelasan dan keformalan diksi bahasa Indonesia.
- `verification-before-completion`: Memastikan setiap perubahan diverifikasi lewat uji nyata sebelum dilaporkan selesai.
