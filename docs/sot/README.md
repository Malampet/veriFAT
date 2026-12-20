# Pusat Dokumen Sumber Kebenaran (`docs/sot/`)

**Status:** `approved`  
**Produk:** `veriFAT` (`SOT_veriFAT_2`)  
**Pratinjau Visual (*Prototype*):** [docs-blueprint.html](../../web/frontend/prototypes/docs-blueprint.html)

Folder ini menyimpan tepat 4 dokumen inti produk, desain, arsitektur, dan panduan operasional agen dalam satu tempat yang terstruktur. Seluruh angka, kontrak API, skema basis data, serta aturan kerja diselaraskan dengan kondisi kode produksi `SOT_veriFAT_2`.

## Peta Baca Cepat 4 Dokumen Inti

| Urutan | Dokumen | Cakupan Utama | Jumlah Bab |
| :---: | :--- | :--- | :---: |
| 1 | [PRD.md](PRD.md) | Ringkasan produk, masalah, pengguna target, 6 fitur inti, ruang lingkup, dan kriteria selesai. | `6` (`01` sampai `06`) |
| 2 | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Arah desain Mercury, palet warna dan aturan *versus*, tipografi `Sora` + `Public Sans`, spasi, radius, komponen, status antarmuka, responsif/cetak A4, dan aksesibilitas WCAG AA. | `9` (`01` sampai `09`) |
| 3 | [ARCHITECTURE.md](ARCHITECTURE.md) | Alur data 4 tahap, susunan teknologi, siklus permintaan, model data PG16 (12 migrasi) dan DuckDB (9 tabel), aturan dependensi, keamanan, serta penanganan kegagalan. | `7` (`01` sampai `07`) |
| 4 | [AGENTS.md](AGENTS.md) | Konteks proyek, 3 agen *runtime* dan tim pengembang, peta sumber kebenaran, alur 6 langkah + 8 mode kerja, prosedur aktivasi perusahaan baru, wajib vs garis merah, daftar cek validasi, protokol konflik, dan definisi selesai. | `7` (`01` sampai `07`) |

## Rujukan Teknis Pendamping

- Kontrak API 1:1 OpenAPI 3.1: [web/contracts/openapi.yaml](../../web/contracts/openapi.yaml)
- Indeks 14 *Skill* Mandiri Lokal (3 Agen Utama): [agent/skills/INDEX.md](../../agent/skills/INDEX.md)
- Panduan Pengaturan & Tupoksi Agen Terpadu: [README.md](../../README.md)
- Blueprint Arsitektur Internal HTML: [verifat_architecture_blueprint.html](../../verifat_architecture_blueprint.html)
- Blueprint Ringkasan Solusi Publik HTML: [verifat_blueprint_publik.html](../../verifat_blueprint_publik.html)
- Gerbang Root Sinkron: [AGENTS.md](../../AGENTS.md) dan [DESIGN.md](../../DESIGN.md)
- Panduan Sumber Data Live & Penjadwal WIB: [PANDUAN_SUMBER_DATA_LIVE.md](PANDUAN_SUMBER_DATA_LIVE.md)
