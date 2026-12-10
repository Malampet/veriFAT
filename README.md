# `SOT_veriFAT_2` · Paket Mandiri Siap Pakai `veriFAT`

**Status:** `approved`  
**Piagam Agen & Aturan Kerja:** [AGENTS.md](AGENTS.md)  
**Blueprint Internal Lengkap:** [verifat_architecture_blueprint.html](verifat_architecture_blueprint.html)  
**Blueprint Publik (Kebutuhan Iklan):** [verifat_blueprint_publik.html](verifat_blueprint_publik.html)

Untuk membuka kertas kerja atau menjalankan penerbitan melalui peramban, gunakan [panduan veriFAT Web](web/README.md).

---

## 1. Struktur Paket

```text
SOT_veriFAT_2/
├── AGENTS.md                           # Piagam agen, daftar nama agen, aturan kerja, dan panduan onboarding
├── README.md                           # Panduan pemasangan dan eksekusi cepat
├── requirements.txt                    # Dependensi Python
├── verifat_architecture_blueprint.html # Blueprint arsitektur internal lengkap (approved)
├── verifat_blueprint_publik.html       # Blueprint publik ringkas untuk kebutuhan iklan/presentasi
├── agent/
│   └── skills/                         # 7 skill resmi + INDEX.md + panduan referensi lengkap
├── auditor/
│   └── analytics_auditor.py            # Auditor SHA-256, JSON Pointer, nol angka karangan, dan gerbang bahasa
├── config/
│   ├── templates/                      # 7 templat kontrak dan konfigurasi siap salin (approved)
│   ├── entities/                       # Tempatkan konfigurasi per entity_id di sini
│   └── group/                          # Tempatkan konfigurasi konsolidasi grup (jika multi-unit) di sini
├── contracts/                          # Skema JSON Draft 2020-12
├── db/
│   └── schema_verifat_history.sql      # Skema DDL DuckDB lokal bersih
├── engine/                             # Modul deterministik Python (5 FAT, konsolidasi, 3 siklus, GoWA WA, PII guard)
├── whatsapp_gateway/                   # Templat docker-compose.yml dan .env.example GoWA
├── tools/                              # Validator kontrak dan verifikator readback
├── state/                              # Direktori lokal DuckDB, learning, dan receipt WA (kosong siap pakai)
├── reports/                            # Direktori keluaran lokal teraudit (kosong siap pakai)
└── tests/                              # Uji mandiri integritas paket, kontrak, dan konektor WhatsApp GoWA
```

## 2. Pemasangan Cepat

```bash
# 1. Buat lingkungan virtual Python 3.12 dan pasang dependensi
python -m venv ../verifat-venv
../verifat-venv/Scripts/pip install -r requirements.txt

# 2. Jalankan uji mandiri paket (seluruh uji wajib lulus)
../verifat-venv/Scripts/python -m pytest tests -v
../verifat-venv/Scripts/python tools/validate_phase1_contracts.py

# 3. Aktifkan gateway WhatsApp GoWA lokal (opsional saat koneksi WA disiapkan)
cp whatsapp_gateway/.env.example whatsapp_gateway/.env
# Isi kredensial lokal pada whatsapp_gateway/.env, lalu jalankan:
docker compose -f whatsapp_gateway/docker-compose.yml up -d
../verifat-venv/Scripts/python engine/whatsapp_outbound.py --env whatsapp_gateway/.env --check-status
```

## 3. Panduan untuk Agen AI Lain

Arahkan agen AI baru untuk membaca `AGENTS.md` dan `agent/skills/INDEX.md` terlebih dahulu sebelum memproses data perusahaan. Seluruh konfigurasi entitas baru cukup dibuat dengan menyalin berkas templat dari `config/templates/` tanpa mengubah kode inti `engine/`.

## Pemeriksaan Reporting di Google Sheets

Gunakan workbook Reporting privat dengan tab yang sudah dibuat. Simpan hasil lengkap
`build_opsi1_reporting_batch_requests` atau `build_opsi1_group_reporting_batch_requests`
sebagai JSON. ID tab dalam rencana harus sama dengan workbook tujuan. Isi
`GOOGLE_OAUTH_ACCESS_TOKEN` melalui lingkungan proses. Berikan akses ke direksi
secara manual setelah pemeriksaan keuangan selesai.

```bash
python tools/verify_phase6_readback.py --action prepare --plan plan.json --reporting-id ID_REPORTING --receipt bukti.json
```

Buka `Data_5_FAT!K3` pada workbook tujuan dan izinkan akses ke Analyst jika diminta.
Setelah hasil impor muncul, jalankan tahap berikut. Tahap ini memeriksa angka,
menambahkan grafik, menyembunyikan tab data dan membaca ulang workbook.
Gunakan `--action verify` untuk memeriksa kembali isi yang sudah diterbitkan.
Jika pembacaan ulang menemukan selisih pada laporan yang sudah cocok, statusnya kembali ke `PENDING`.
Simpan bukti di lokasi internal terpisah untuk tiap workbook dan periode.
Distribusi laporan ke WhatsApp direksi ditahan secara bawaan melalui `VERIFAT_BOARD_DELIVERY_ENABLED=0`.

```bash
python tools/verify_phase6_readback.py --action finish --plan plan.json --reporting-id ID_REPORTING --receipt bukti.json
```
