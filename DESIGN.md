# Design System (`DESIGN.md`)

**Status:** `approved`  
**Cakupan:** Seluruh antarmuka produksi `veriFAT Web` (4 ruang kerja utama, Ruang Admin 4 sub-tab, Lonceng Notifikasi) dan pratinjau dokumen visual *bento-grid*  
**Naskah Kanonik Folder SOT:** [docs/sot/DESIGN_SYSTEM.md](docs/sot/DESIGN_SYSTEM.md)

---

## `01` Arah Desain

| Pilar | Penerapan |
| :--- | :--- |
| **Tenang & Terukur** | Kanvas terang lapang `#FBFCFD`, garis batas tipis `#E4E8F2`, dan elevasi halus agar angka keuangan mudah dipindai. |
| **Navigasi Malam vs Kanvas Terang** | Bilah navigasi atas dan bilah bawah ponsel berwarna biru malam `#141D2E`, terpisah tegas dari kanvas kerja `#FBFCFD`. |
| **Satu Aksi Utama per Layar** | Hanya satu tombol utama indigo `#5266EB` berbentuk kapsul penuh per konteks layar agar fokus operator tidak terpecah. |

---

## `02` Palet Warna

### Lima Warna Inti
- **Surface** `#FFFFFF`: Kartu, tabel, popover, laci geser.
- **Canvas** `#FBFCFD`: Latar utama halaman.
- **Tonal** `#F2F4FB`: Pita konteks atas, kepala tabel, baris total.
- **Indigo Aksi** `#5266EB`: Tombol utama `.btn-primary`, indikator aktif ponsel, fokus.
- **Biru Malam** `#141D2E`: Navigasi atas/bawah, segmen aktif, kartu KPI utama.

### Token Semantik

| Token CSS | Heksadesimal | Peran |
| :--- | :--- | :--- |
| `--bg` | `#FBFCFD` | Kanvas latar utama seluruh halaman |
| `--surface` | `#FFFFFF` | Permukaan kartu utama, tabel, popover, laci geser |
| `--surface-tonal` | `#F2F4FB` | Pita konteks atas, kepala tabel, baris total |
| `--surface-alt` | `#EDECFB` | Permukaan aksen sekunder lavender lembut (`.btn-soft`, baris aktif) |
| `--surface-hover` | `#F7F8FE` | Sorotan hover baris tabel dan daftar pilihan |
| `--border-subtle` | `#E4E8F2` | Garis batas kartu, pembatas bagian, sekat laci |
| `--border` | `#D2D9EA` | Garis batas masukan formulir, tombol sekunder, modal |
| `--ink` | `#1C1B29` | Teks utama, judul, dan nominal non-pembanding |
| `--ink-muted` | `#5B5876` | Label sekunder, subjudul, keterangan sumbu grafik |
| `--navy` / `--navy-dark` | `#141D2E` / `#0E1522` | Navigasi, segmen aktif, kartu KPI utama |
| `--blue` | `#5266EB` | Aksi utama `.btn-primary` (hover `#4054D6`) |
| `--blue-soft` / `--blue-border` | `#EDECFB` / `#C3C8F7` | Sorotan pilihan aktif dan tombol lembut |
| `--vs-pos` | `#0F6B43` | Pembanding *versus* membaik (`#86EFAC` di latar gelap) |
| `--vs-neg` | `#B42318` | Pembanding *versus* memburuk (`#FCA5A5` di latar gelap) |

**Aturan Warna *Versus*:** Warna hijau/merah hanya berlaku pada kolom pembanding (`BvA`, `FvA`, `YoY`, `FoF`, `Delta`). Nominal aktual, saldo, dan rasio non-pembanding selalu memakai warna netral; nilai kosong tampil `n.a.`.

---

## `03` Tipografi

- **Judul & Angka KPI (`--font-display`):** `"Sora", system-ui, -apple-system, sans-serif`
- **Isi & Tabel (`--font-sans`):** `"Public Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif`
- **Angka:** Wajib `font-variant-numeric: tabular-nums` dan rata kanan (`.num`).

| Elemen | Ukuran | Bobot | Jarak Huruf |
| :--- | :--- | :--- | :--- |
| Judul Halaman (`h1`) | `clamp(1.24rem, 2vw, 1.54rem)` | `500` | `-0.015em` |
| Judul Kartu (`h2`) | `1.02rem` | `500` | `-0.015em` |
| KPI Utama (`.kpi-hero-num`) | `clamp(1.85rem, 2.7vw, 2.45rem)` | `500` | `-0.02em` |
| KPI Kompak (`.kpi-compact-val`) | `clamp(0.86rem, 1.08vw, 0.98rem)` | `700` | `-0.02em` |
| Isi & Tabel | `0.87rem` sampai `1rem` | `400` sampai `600` | Normal |
| Label & Kepala Tabel | `0.74rem` | `700` | `0.04em` |

---

## `04` Spasi (*Spacing*) dan Elevasi

- **Skala Spasi (`4 px`):** `4`, `8`, `12`, `16`, `20`, `24`, `32 px`.
- **Lebar Maksimum Kanvas:** `1320 px` (`--canvas-max`).
- **Bantalan Horizontal:** `24 px` (desktop), `16 px` (tablet), `14 px` (ponsel).
- **Aturan Luapan:** Bebas gulir horizontal pada badan halaman (`scrollWidth <= innerWidth`); tabel lebar digulir di dalam `.table-scroll`.
- **Elevasi:** Kartu standar `0 2px 12px rgba(20, 29, 46, 0.045)`, kartu KPI utama `0 10px 26px rgba(20, 29, 46, 0.16)`, modal/laci `0 18px 36px` sampai `0 22px 48px`.

---

## `05` Radius Sudut (*Border Radius*)

| Radius | Penggunaan |
| :--- | :--- |
| **`12 px`** | Bidang masukan (`input`, `select`, `textarea`). Dilarang memakai `999 px` untuk masukan. |
| **`16 px`** | Kartu konten, tabel, kartu KPI 60:40, dan panel *bento-grid*. |
| **`22 px`** | Kartu masuk kaca buram (`.login-card`) dan modal besar. |
| **`999 px`** | Tombol kapsul (`.btn`, `.btn-primary`, `.btn-soft`), segmen, dan lencana status 1 baris. |

---

## `06` Komponen Inti

1. **Navigasi Atas & Lonceng (`header.focus-nav`):** Latar `#141D2E` (`64 px` desktop, 2 baris ringkas pada tablet `768` sampai `1120 px`, `56 px` ponsel), tepat 4 tab operasional utama (`Monitoring Harian`, `Anggaran & Prakiraan`, `Ruang Analis` dengan menu tarik-turun `Kertas Kerja 5 FAT` dan `Tren Perubahan`, `Laporan Resmi`) ditambah Ruang Admin, ikon Lonceng Notifikasi (memuat kotak masuk pengingat serta kartu persetujuan tertunda `APR-XXXX`), pemilih unit, dan tombol keluar.
2. **Asisten Web `Fiannce` (Obsidian Dock):** Peluncur bulat logo monogram `F` tanpa teks di sudut kanan bawah (tooltip `Fiannce`, aman di atas bilah bawah ponsel `390 x 844`), panel melayang kanan-bawah solid `#0E1522` berkepala `#141D2E` dan gelembung bot `#1A253B`, sapaan awal profesional, tombol perbesar melayang (`min(500px, calc(100vw - 40px))` x `min(82dvh, 740px)`, transisi FLIP `260 ms` patuh `prefers-reduced-motion`), pemilih siklus dan periode internal, `Pertanyaan Cepat (Paket Direksi)` lipat berisi 3 butir baku, indikator mengetik ala WhatsApp dengan kunci kirim saat proses berlangsung, gulir gelap tipis dengan tombol `Ke Bawah`, lencana bukti sitasi klikable, strip kartu persetujuan tertunda entitas aktif, dan tersembunyi pada `@media print`.
3. **Tombol & Segmen:** `.btn-primary` (`#5266EB`), `.btn-soft` (`#EDECFB`), segmen aktif `#141D2E`, target sentuh minimal `44 x 44 px`.
4. **Kartu KPI 60:40 (`.kpi-split-60-40`):** Kiri 60% gradasi biru malam dengan animasi balik 3D atas-bawah (`rotateX(180deg)`); kanan 40% tiga baris `.kpi-compact-row` berlatar `#FFFFFF` dengan lencana 1 baris (`white-space: nowrap`) dan menu terapung pemilihan metrik.
5. **Halaman `Tren Perubahan` (Opsi 3 *Earnings Supplement*):** Bilah pemilih 4 pos tren utama (kisi `2 x 2` di ponsel), kisi grafik desktop `55% / 45%` (komposisi batang bertumpuk dengan panel rincian sentuh non-*hover*, serta jembatan pendorong maksimal 5 faktor plus `Lainnya` yang bertransformasi menjadi daftar air terjun horizontal pada layar `<= 640 px`), tabel suplemen segmen (kolom pertama *sticky* di tablet, default kartu ringkas dengan sakelar `Kartu Ringkas | Tabel Penuh` di ponsel), tab `Neraca 3 Periode` plus 4 indikator likuiditas, dan laci audit *drill-down* `Rp 0` (`440 px` kanan di desktop/tablet, lembar bawah `86 dvh` di ponsel).
6. **Laci Geser Kanan (`.plan-side-dock`):** Lebar `400 px` (`max-width: 92vw`) pada `Anggaran & Prakiraan`, memuat 2 tab (`4 Pendorong`, `Sumber Data`), dapat ditutup lewat `Escape`.
7. **Grafik *Dark Glass & Spotlight*:** Gradien Mercury, garis panduan vertikal *crosshair*, peredupan batang non-aktif (`0.38`), dan tooltip kaca gelap (`rgba(20, 29, 46, 0.94)`).
8. **Halaman Masuk *Frosted Glass*:** Latar putih penuh `#FFFFFF` berpendar biru-indigo tipis, kartu kaca buram `22 px`, dan pilihan akun Mode Demo Baca-Saja.

---

## `07` Status Antarmuka (*States*)

| Status | Perilaku |
| :--- | :--- |
| **`Loading`** | Kerangka (*skeleton*) berdimensi stabil agar tata letak tidak bergeser, disertai keterangan singkat EYD. |
| **`Empty`** | Jelaskan alasan data kosong, tampilkan `n.a.` pada kolom pembanding kosong, dan beri tombol lanjut jika perlu. |
| **`Error`** | Kotak berbatas merah `#B42318` berbahasa EYD (termasuk `403` Mode Demo/RBAC) dengan tombol coba ulang. |

---

## `08` Responsif dan Cetak PDF A4

| Media | Ukuran | Perilaku |
| :--- | :--- | :--- |
| **Ponsel** | `<= 767 px` (`390 x 844`) | Navigasi pindah ke `nav.mobile-bottom-bar` (5 tombol), tombol `Analis` membuka lembar bawah `Kertas Kerja 5 FAT` dan `Tren Perubahan`, pemilih unit memakai `.mobile-sheet`, laci audit menjadi lembar bawah `86 dvh`. |
| **Tablet** | `768` sampai `1120 px` (`768 x 1024`) | Tab memakai jalur geser 1 baris (`.seg-scroll-rail`), kartu 2 kolom merapat rapi. |
| **Desktop** | `>= 1121 px` (`1440 x 900`) | Navigasi atas penuh, tata letak KPI 60:40, matriks 12 bulan lebar penuh. |
| **Cetak PDF A4** | `@media print` (`print.css`) | 6 bab Laporan Resmi tepat 1 halaman A4 per bab (Potret/Lanskap, skala `1,00`, `10 pt` sampai `11 pt`), tooltip dan *crosshair* disembunyikan. |

---

## `09` Aksesibilitas

- [x] Kontras teks dan angka memenuhi **WCAG AA** di atas latar gelap `#141D2E` maupun latar terang `#FFFFFF`.
- [x] Navigasi papan ketik penuh (`Tab` dan `Escape` untuk dropdown, modal, dan laci geser).
- [x] Indikator `:focus-visible` beraksen `#5266EB` selalu terlihat.
- [x] Target sentuh minimal `44 x 44 px`, label formal EYD, tanpa tanda pisah panjang, tanpa emoji dekoratif, dan tanpa label prototipe di antarmuka produksi.
