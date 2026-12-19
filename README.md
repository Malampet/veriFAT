# `SOT_veriFAT_2` · Paket Mandiri Siap Pakai `veriFAT`

**Status:** `approved`  
**Pusat 4 Dokumen SOT:** [docs/sot/README.md](docs/sot/README.md) (`PRD.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `AGENTS.md`)  
**Piagam Agen & Aturan Kerja:** [AGENTS.md](AGENTS.md)  
**Blueprint Internal Lengkap:** [verifat_architecture_blueprint.html](verifat_architecture_blueprint.html)  
**Blueprint Publik (Solusi & Portofolio):** [verifat_blueprint_publik.html](verifat_blueprint_publik.html)

Untuk membuka ruang kerja web, mengelola entitas, atau menerbitkan laporan resmi melalui peramban, gunakan [panduan veriFAT Web](web/README.md).

---

## 1. Struktur Paket

```text
SOT_veriFAT_2/
├── AGENTS.md                           # Piagam agen, daftar nama agen, aturan kerja, dan panduan onboarding
├── README.md                           # Panduan pemasangan dan eksekusi cepat
├── DESIGN.md                           # Spesifikasi sistem desain Mercury untuk antarmuka veriFAT Web
├── requirements.txt                    # Dependensi Python
├── verifat_architecture_blueprint.html # Blueprint arsitektur internal lengkap (approved)
├── verifat_blueprint_publik.html       # Blueprint publik ringkas untuk presentasi dan portofolio
├── agent/
│   └── skills/                         # 7 skill resmi + INDEX.md + panduan referensi lengkap
├── auditor/
│   └── analytics_auditor.py            # Auditor SHA-256, JSON Pointer, nol angka karangan, dan gerbang bahasa
├── config/
│   ├── templates/                      # 7 templat kontrak dan konfigurasi siap salin (approved)
│   ├── entities/                       # Tempatkan konfigurasi per entity_id di sini
│   └── group/                          # Tempatkan konfigurasi konsolidasi grup (jika multi-unit) di sini
├── contracts/                          # 12 Skema JSON Draft 2020-12
├── db/
│   └── schema_verifat_history.sql      # Skema DDL DuckDB lokal bersih (9 tabel + 2 view)
├── docs/
│   └── sot/                            # 4 dokumen inti SOT utuh (PRD, DESIGN_SYSTEM, ARCHITECTURE, AGENTS) + README.md
├── engine/                             # 11 modul inti Python (5 FAT, konsolidasi, 3 siklus, WA, PII guard)
├── web/                                # Aplikasi veriFAT Web (FastAPI Core, bot_ai, PostgreSQL 16, Vite TS, Docker)
├── whatsapp_gateway/                   # Templat docker-compose.yml dan .env.example GoWA
├── tools/                              # Validator kontrak konfigurasi (validate_phase1_contracts.py)
├── state/                              # Direktori lokal DuckDB, learning, dan receipt WA
├── reports/                            # Direktori keluaran lokal teraudit
└── tests/                              # Uji mandiri integritas paket, kontrak, bot_ai, dan konektor WhatsApp
```

## 2. Pemasangan Cepat

```bash
# 1. Buat lingkungan virtual Python 3.12 dan pasang dependensi
python -m venv ../verifat-venv
../verifat-venv/Scripts/pip install -r requirements.txt

# 2. Jalankan uji mandiri paket (seluruh uji wajib lulus)
../verifat-venv/Scripts/python -m pytest tests -v
../verifat-venv/Scripts/python tools/validate_phase1_contracts.py

# 3. Jalankan veriFAT Web dan PostgreSQL 16 sesuai panduan web/README.md
# 4. Aktifkan gateway WhatsApp GoWA lokal (opsional saat koneksi WA disiapkan)
cp whatsapp_gateway/.env.example whatsapp_gateway/.env
docker compose -f whatsapp_gateway/docker-compose.yml up -d
../verifat-venv/Scripts/python engine/whatsapp_outbound.py --env whatsapp_gateway/.env --check-status
```

## 3. Panduan untuk Agen AI Lain

Arahkan agen AI baru untuk membaca `AGENTS.md` dan `agent/skills/INDEX.md` terlebih dahulu sebelum memproses data perusahaan. Seluruh konfigurasi entitas baru cukup dibuat dengan menyalin berkas templat dari `config/templates/` tanpa mengubah kode inti `engine/`.
