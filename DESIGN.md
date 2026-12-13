# Spesifikasi Sistem Desain veriFAT Web (`DESIGN.md`)

**Status:** `approved`  
**Cakupan:** Seluruh antarmuka web produksi veriFAT (`Monitoring Harian`, `Anggaran & Prakiraan`, `Ruang Analis`, dan `Laporan Resmi`).  
**Referensi Arsitektur Visual:** Adaptasi sistem desain Mercury untuk aplikasi analitik keuangan dan pelaporan eksekutif.

---

## 1. Tema Visual dan Atmosfer

veriFAT Web menerapkan pemisahan tegas antara kerangka navigasi dan ruang isi keuangan:
- **Kerangka navigasi malam:** Bilah navigasi atas (`header.focus-nav`) dan bilah navigasi bawah ponsel (`nav.mobile-bottom-bar`) menggunakan warna biru malam pekat `#141D2E` dengan teks terang agar arah ruang kerja langsung terbaca terpisah dari tabel angka.
- **Kanvas kerja terang dan tenang:** Seluruh konten keuangan berada di atas kanvas putih sejuk `#FBFCFD` dan kartu putih murni `#FFFFFF` beradius lega `16 px` dengan garis batas tipis `#E4E8F2` serta bayangan halus.
- **Satu aksi utama per layar:** Setiap layar hanya menonjolkan satu tombol aksi utama berwarna indigo `#5266EB` berbentuk kapsul penuh (`999 px`). Aksi sekunder memakai kapsul putih atau lavender lembut `#EDECFB`.

---

## 2. Palet Warna dan Peran Semantik

| Token CSS | Nilai Heksadesimal | Peran Visual |
| :--- | :--- | :--- |
| `--bg` | `#FBFCFD` | Kanvas latar utama seluruh halaman |
| `--surface` | `#FFFFFF` | Permukaan kartu utama, tabel, popover, dan laci geser |
| `--surface-tonal` | `#F2F4FB` | Pita konteks atas (`section.tonal-band`), kepala tabel, baris total |
| `--surface-alt` | `#EDECFB` | Permukaan aksen sekunder lavender lembut (`.btn-soft`, baris aktif) |
| `--surface-hover` | `#F7F8FE` | Sorotan hover baris tabel dan daftar pilihan |
| `--border-subtle` | `#E4E8F2` | Garis batas kartu, pembatas bagian, dan sekat laci |
| `--border` | `#D2D9EA` | Garis batas masukan formulir, tombol sekunder, dan modal |
| `--ink` | `#1C1B29` | Teks utama, judul, dan angka nominal non-pembanding |
| `--ink-muted` | `#5B5876` | Label sekunder, subjudul, dan keterangan sumbu grafik |
| `--navy` | `#141D2E` | Bilah navigasi atas, bilah bawah ponsel, segmen aktif, kartu KPI utama |
| `--navy-dark` | `#0E1522` | Keadaan hover gelap untuk permukaan biru malam |
| `--blue` | `#5266EB` | Aksi utama (`.btn-primary`), lencana aktif navigasi ponsel, indikator fokus |
| `--blue-soft` | `#EDECFB` | Latar sorotan pilihan aktif dan tombol sekunder lembut |
| `--blue-border` | `#C3C8F7` | Garis batas sorotan pilihan aktif |
| `--vs-pos` | `#0F6B43` | Angka pembanding (*versus*) membaik |
| `--vs-neg` | `#B42318` | Angka pembanding (*versus*) memburuk |

### Aturan Ketat Pewarnaan Angka Pembanding (*Versus*)
- Warna hijau (`#0F6B43` di atas terang, `#86EFAC` di atas gelap) dan merah (`#B42318` di atas terang, `#FCA5A5` di atas gelap) hanya diterapkan pada kolom atau nilai pembanding (`BvA`, `FvA`, `YoY`, `FoF`, dan `Delta`).
- Nilai nominal aktual, saldo, maupun rasio non-pembanding selalu menggunakan warna tinta netral (`--ink` atau `#FFFFFF` pada kartu gelap).
- Nilai pembanding yang tidak tersedia wajib ditampilkan sebagai `n.a.` dengan gaya `.val-na`.

---

## 3. Skala dan Bobot Tipografi

- **Font Judul dan Angka KPI (`--font-display`):** `"Sora", system-ui, -apple-system, sans-serif`.
- **Font Isi dan Tabel (`--font-sans`):** `"Public Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif`.
- **Angka Tabular:** Seluruh kolom angka, nominal, persentase, dan KPI wajib memakai `font-variant-numeric: tabular-nums` dan rata kanan (`.num`).

| Elemen | Ukuran | Bobot | Jarak Huruf |
| :--- | :--- | :--- | :--- |
| Judul Halaman (`h1`) | `clamp(1.24rem, 2vw, 1.54rem)` | `500` | `-0.015em` |
| Judul Kartu (`h2`) | `1.02rem` | `500` | `-0.015em` |
| Angka KPI Utama (`.kpi-hero-num`) | `clamp(1.85rem, 2.7vw, 2.45rem)` | `500` | `-0.02em` |
| Angka KPI Kompak (`.kpi-compact-val`) | `clamp(0.86rem, 1.08vw, 0.98rem)` | `700` | `-0.02em` |
| Isi Tabel dan Paragraf | `0.87rem` sampai `1rem` | `400` sampai `600` | Normal |
| Label Bidang dan Kepala Tabel | `0.74rem` | `700` | `0.04em` (kepala tabel) |

---

## 4. Spesifikasi Komponen Inti

1. **Bilah Navigasi Atas (`header.focus-nav`):** Latar `#141D2E`, tinggi minimal `64 px` di desktop (`56 px` di ponsel), logo `.brand-mark` bulat penuh (`999 px`) berwarna `#5266EB`, teks tab aktif `#FFFFFF` bergaris bawah `#9CB4E8`, serta pemilih unit (`.unit-trigger`) dan tombol `Keluar` (`#btn-logout`) berbentuk kapsul transparan `rgba(255, 255, 255, 0.10)` dengan teks `#FFFFFF`. Menu dropdown `.unit-popover` tetap putih `#FFFFFF` bertinta `#1C1B29`.
2. **Bilah Bawah Ponsel (`nav.mobile-bottom-bar`):** Latar `#141D2E` bergaris atas `rgba(255, 255, 255, 0.14)`, tombol `.mob-btn` radius `999 px` bertinta `#9FB0CF`, tombol aktif berwarna `#5266EB` bertinta `#FFFFFF`.
3. **Kartu KPI 60:40 Interaktif (`.kpi-split-60-40`):**
   - Kiri 60%: `.kpi-hero-card` bergradasi `linear-gradient(135deg, #141D2E 0%, #232B4D 100%)`, radius `16 px`, angka putih berbobot `500`, mendukung animasi balik 3D atas-bawah (`rotateX(180deg)`) dengan sisi belakang gelap `#141D2E`.
   - Kanan 40%: 3 baris `.kpi-compact-row` berlatar `#FFFFFF`, garis `1px solid #E4E8F2`, radius `16 px`, lencana 1 baris tanpa turun baris (`white-space: nowrap`), mendukung menu terapung pemilihan metrik.
4. **Tombol dan Kontrol Segmen:**
   - `.btn` dan `.btn-primary`: kapsul penuh `border-radius: 999px`, target sentuh minimal `44 x 44 px`.
   - `.btn-primary`: latar `#5266EB`, teks `#FFFFFF`, hover `#4054D6`.
   - `.btn-soft`: latar `#EDECFB`, garis `#D5D7F8`, teks `#28253B` untuk aksi sekunder penting seperti `Simpan Draf`.
   - `.seg-group` dan `.seg-btn`: jalur `#E8EBF7` kapsul penuh `999 px`, segmen aktif `#141D2E` teks `#FFFFFF`.
5. **Kolom Masukan Formulir:** Seluruh `input`, `select`, dan `textarea` dikunci pada `border-radius: 12px` (`--radius-input`) agar isi teks panjang tidak terpotong di sudut.
6. **Laci Geser Kanan `Anggaran & Prakiraan` (`.plan-side-dock`):**
   - Halaman `Anggaran & Prakiraan` selalu dibuka dengan kanvas matriks 12 bulan lebar penuh (`planDockOpen: false`).
   - Tombol `4 Pendorong & Sumber Data` membuka laci geser kanan berposisi `fixed` (`width: 400px; max-width: 92vw`) dengan latar penutup gelap `.plan-dock-backdrop`, tombol `Tutup`, dan dukungan penutupan lewat tombol `Escape`.
   - Isi laci difokuskan pada tepat 2 tab: `4 Pendorong` dan `Sumber Data`.
7. **Halaman Masuk Operator (`main.login-page` dan `.login-card`):**
   - Menggunakan satu warna latar putih penuh selebar layar (`#FFFFFF`, `max-width: none`, tanpa celah tepi kiri-kanan) dengan pendaran radial tipis bernuansa biru-indigo Mercury di belakang area tengah.
   - Kartu masuk di tengah memakai permukaan kaca buram (*frosted glass*: `rgba(255, 255, 255, 0.68)`, `backdrop-filter: blur(20px) saturate(160%)`, radius `22 px`) dengan kolom masukan semi-solid `rgba(255, 255, 255, 0.88)`.
8. **Grafik Interaktif Mercury Dark Glass & Spotlight (`.chart-stage` dan `.vf-chart-tooltip`):**
   - Seluruh grafik layar (Lintasan 12 Bulan, Tren Saldo Kas, Waterfall Aliran Laba, Tren Dual, dan Proyeksi Kas 6 Bulan) menampilkan gradien Mercury, garis panduan vertikal *crosshair*, efek *spotlight* (batang aktif menyala, batang lain meredup `0.38`), cincin halo titik kas, dan kartu tooltip kaca gelap (`rgba(20, 29, 46, 0.94)` + `backdrop-filter: blur(14px)`) yang otomatis menghindar dari tepi layar serta mendukung ketuk ponsel dan penutupan `Escape`. Seluruh elemen tooltip dan *crosshair* disembunyikan pada mode cetak PDF A4.

---

## 5. Prinsip Tata Letak dan Skala Spasi

- Lebar maksimum kanvas: `1320 px` (`--canvas-max`) dengan bantalan horizontal `24 px` di desktop, `16 px` di tablet, dan `14 px` di ponsel.
- Skala jarak mengikuti kelipatan `4 px` (`4`, `8`, `12`, `16`, `20`, `24 px`).
- Seluruh ruang kerja bebas luapan horizontal (`scrollWidth <= innerWidth`) pada seluruh ukuran layar; tabel lebar digulir di dalam `.table-scroll`.

---

## 6. Kedalaman dan Elevasi

- Permukaan kartu standar memakai elevasi sangat halus: `0 2px 12px rgba(20, 29, 46, 0.045)`.
- Kartu KPI utama memakai elevasi sedang: `0 10px 26px rgba(20, 29, 46, 0.16)`.
- Modal, popover, dan laci geser kanan memakai elevasi tinggi (`0 18px 36px` sampai `0 22px 48px`) di atas latar penutup gelap semi-transparan.

---

## 7. Aturan Wajib dan Larangan

- **Wajib:** Memastikan rasio kontras teks memenuhi keterbacaan tinggi di atas latar gelap `#141D2E` maupun latar terang `#FFFFFF`.
- **Wajib:** Menggunakan satu tombol `.btn-primary` per konteks layar agar fokus aksi operator tidak terpecah.
- **Wajib:** Menyediakan dukungan papan ketik penuh (`:focus-visible`, tombol `Escape` untuk menutup popover, modal, dan laci geser).
- **Dilarang:** Menggunakan warna hijau/merah pada kolom nominal atau rasio di luar kolom *versus*.
- **Dilarang:** Menggunakan radius `999 px` pada bidang teks, dropdown `<select>`, atau `<textarea>`.
- **Dilarang:** Menggunakan tanda pisah em/en dash, emoji dekoratif, atau label prototipe di dalam antarmuka produksi.

---

## 8. Perilaku Responsif

- **Desktop (`>= 1121 px`, acuan `1440 x 900`):** Navigasi atas tunggal penuh, tata letak KPI 60:40, kanvas matriks `Anggaran & Prakiraan` penuh dengan laci geser kanan opsional.
- **Tablet (`768 px` sampai `1120 px`, acuan `768 x 1024`):** Tab banyak berubah menjadi jalur geser horizontal 1 baris (`.seg-scroll-rail`), kartu 2 kolom merapat rapi.
- **Ponsel (`<= 767 px`, acuan `390 x 844`):** Navigasi pindah ke bilah bawah biru malam `nav.mobile-bottom-bar` (5 tombol), pemilih unit tampil lewat `.mobile-sheet`, lencana kartu kanan tetap 1 baris tanpa turun baris.

---

## 9. Pelestarian Cetak PDF A4

Seluruh gaya cetak di `web/frontend/src/styles/print.css` diisolasi di dalam `#print-report` dan `@media print` dengan warna cetak eksplisit untuk menjaga:
- Seluruh 6 bab `Laporan Resmi` tercetak tepat 1 lembar A4 pada orientasi Potret maupun Lanskap.
- Tipografi ramah baca usia 40+ (`10 pt` sampai `11 pt` pada tabel/temuan dan angka nilai di atas batang grafik tren).
- Nol tumpang tindih geometris antara grafik, tabel, dan kotak temuan.
