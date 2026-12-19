---
name: verifat-web
description: Panduan Orchestrator untuk membagi pengembangan dan verifikasi veriFAT Web antara agent-frontend (HTML/TypeScript Vite) dan agent-backend (FastAPI/Python/DuckDB/PostgreSQL self-hosted).
---

# Panduan Kerja Orchestrator veriFAT Web

**Status:** `approved`

Percakapan utama bertindak sebagai **Orchestrator**. Orchestrator bertugas menetapkan ruang lingkup, menyusun kesepakatan kontrak lintas peran, menjaga aturan satu penulis per berkas, mendelegasikan seluruh pekerjaan teknis kepada subagent sesuai perannya, meninjau hasil serta bukti pengujian, dan melaporkan status kepada pengguna.

**Aturan Mutlak:** Orchestrator dilarang menulis atau menyunting kode aplikasi pada `web/frontend/` maupun `web/backend/` secara langsung.

## Pembagian Peran dan Kepemilikan Folder

| Peran | Kepemilikan Folder dan Berkas | Batas Larangan |
| :--- | :--- | :--- |
| **Orchestrator** | `.agents/skills/verifat-web/SKILL.md`, koordinasi persetujuan `web/contracts/openapi.yaml`, dan tinjauan lintas peran. | Dilarang mengedit kode aplikasi frontend maupun backend. |
| **`agent-frontend`** | `web/frontend/` (kode produksi `approved` di `src/`, pengujian Playwright, dan eksplorasi `prototype` di `prototypes/`). Kontrak: [web/frontend/KONTRAK.md](../../../web/frontend/KONTRAK.md). | Dilarang menyentuh `web/backend/`, `web/infra/`, kueri DuckDB/PostgreSQL, atau `engine/`. |
| **`agent-backend`** | `web/backend/` (termasuk `web/backend/services/bot_ai/`), `web/infra/`, `web/contracts/openapi.yaml`, `db/schema_verifat_history.sql`, serta `tests/bot_ai/`. Kontrak: [web/backend/KONTRAK.md](../../../web/backend/KONTRAK.md). | Dilarang menyentuh HTML, CSS, TypeScript, atau pengujian antarmuka pada `web/frontend/`. |

## Aturan Koordinasi dan Handoff

1. Baca [AGENTS.md](../../../AGENTS.md) dan [agent/skills/INDEX.md](../../../agent/skills/INDEX.md) sebelum membagi tugas yang menyentuh aturan pelaporan, rekonsiliasi, atau konsolidasi.
2. Terapkan pendekatan *contract-first*: `agent-backend` menyusun atau memperbarui `web/contracts/openapi.yaml`, lalu menyerahkan ringkasan endpoint, skema masukan/keluaran tersamarkan, kode galat, dan perilaku *idempotency* melalui Orchestrator kepada `agent-frontend`.
3. Bedakan secara tegas hasil berstatus `prototype` (disimpan pada `web/frontend/prototypes/` dengan penanda visual `PROTOTYPE`) dari hasil berstatus `approved` (kode produksi pada `web/frontend/src/`). Sistem desain produksi hanya dimulai setelah pengguna menyetujui pilihan `prototype`.
4. Setiap subagent wajib mengembalikan ringkasan berkas berubah, perintah uji yang dijalankan, hasil aktual (`PASS`, `NOT_RUN`, atau `BLOCKED` beserta alasannya), serta kebutuhan lintas peran bila ada.

## Daftar Skill Eksternal Wajib

Seluruh skill merujuk pada direktori skill aktif `C:/Users/rifqi/.gemini/config/skills/`.

### Skill Orchestrator
- `ask-matt`: memilih alur kerja saat jalur implementasi belum pasti.
- `codebase-design`: menjaga batas arsitektur antara UI, kontrak API, PostgreSQL operasional, dan mesin keuangan DuckDB.
- `code-review`: meninjau perubahan subagent terhadap spesifikasi dan standar repositori.
- `agent-reach`: membaca referensi eksternal bila dibutuhkan saat menyiapkan tugas atau memeriksa bukti.

### Skill Bersama (`agent-frontend` dan `agent-backend`)
- `ponytail` (mode `full`): memilih solusi paling ringkas yang memenuhi seluruh kebutuhan tanpa *over-engineering*.
- `antislop` dan `antislop-code`: menjaga kualitas keluaran pengguna serta kebersihan komentar kode.
- `humanizer-indonesia`: memastikan seluruh label, status, dan pesan galat berbahasa Indonesia yang sederhana, baik, formal sesuai EYD, tanpa tanda pisah panjang (*em/en dash*) dan tanpa klise AI.

### Skill Khusus `agent-frontend`
- `ui-ux-pro-max`, `frontend-design-direction`, `frontend-a11y`, `dashboard-builder`, `animate`, `antislop-ui`, `antislop-layoutmobile`.

### Skill Khusus `agent-backend`
- `api-design`, `contract-first`, `python-patterns`, `python-testing`, `security-audit`.
