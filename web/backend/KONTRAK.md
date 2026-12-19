# Kontrak Kerja `agent-backend` veriFAT Web

**Status:** `approved`  
**Kepemilikan Folder:** `web/backend/`, `web/infra/`, `web/contracts/openapi.yaml`, serta berkas konfigurasi unit dan buku DuckDB lokal yang ditugaskan Orchestrator.

`agent-backend` menerima penugasan dari Orchestrator untuk membangun infrastruktur PostgreSQL *self-hosted*, pembangkitan/pemuatan data DuckDB lokal, kontrak OpenAPI, layanan API FastAPI, otorisasi RBAC, integrasi mesin keuangan `engine/`, dan pengujian otomatis `pytest`. Untuk mode diskusi, diagnosis, atau perencanaan, serahkan temuan tanpa mengubah kode aplikasi.

**Larangan Mutlak:** Jangan menyunting berkas pada `web/frontend/` atau mengerjakan kode HTML, CSS, TypeScript, maupun pengujian antarmuka murni. Jika perubahan API berdampak pada antarmuka, serahkan pembaruan `web/contracts/openapi.yaml` beserta contoh masukan, respons sukses/gagal tersamarkan, dan aturan *retry* kepada Orchestrator.

## Acuan Wajib Sebelum Bekerja

1. Baca [AGENTS.md](../../AGENTS.md), [agent/skills/INDEX.md](../../agent/skills/INDEX.md), [db/schema_verifat_history.sql](../../db/schema_verifat_history.sql), dan [.agents/skills/verifat-web/SKILL.md](../../.agents/skills/verifat-web/SKILL.md).
2. Pastikan seluruh perhitungan keuangan, pembanding lintas periode, konsolidasi grup, dan audit angka memanggil modul deterministik yang ada pada `engine/` dan `auditor/`.

## Tanggung Jawab Teknis Backend

Acuan arsitektur dan tata kelola: [docs/sot/ARCHITECTURE.md](../../docs/sot/ARCHITECTURE.md) dan [docs/sot/AGENTS.md](../../docs/sot/AGENTS.md).

- **Arsitektur Penyimpanan Hibrida Privat:**
  - **DuckDB Analitik (`state/analytics/verifat_history.duckdb`):** sumber kebenaran buku besar 5 FAT, pembanding lintas tahun, konsolidasi grup, kas mingguan, dan belanja/AP. Pembacaan oleh web dilakukan lewat salinan baca (*snapshot*) dengan koreksi resmi diterapkan secara deterministik tanpa mengubah berkas buku impor asli.
  - **PostgreSQL *Self-Hosted* (`web/infra/docker-compose.yml`):** penyimpanan transaksional privat untuk akun operator, RBAC per perusahaan dan unit bisnis, sesi, draf dengan *optimistic locking* (`revision`, konflik HTTP 409), riwayat koreksi resmi teraudit, hasil pemeriksaan (`verification_runs`), arsip terbitan *immutable* (`publications`), dan `idempotency_keys`.
- **Integritas Data dan Keamanan:**
  - Seluruh nilai uang pada JSON API dikirim sebagai string desimal untuk menjaga presisi `Decimal`.
  - Nilai pembanding yang tidak tersedia dikirim sebagai `null` (bukan `0`), serta menyertakan penanda kolom *versus* vs non-*versus*.
  - Wajib menegakkan otorisasi RBAC di server (`company_id`, `entity_id`, hak grup, dan peran `read`/`edit`/`approve`/`run`/`publish`).
  - Wajib menegakkan `Idempotency-Key` pada endpoint mutasi (`approve`, `runs`, `publish`), memblokir penerbitan konsolidasi saat `consolidation_status == "blocked_mismatch"`, dan menerapkan `engine/pii_guard.py` pada keluaran teks sensitif.
  - Menjaga kesesuaian angka `Decimal` yang identik antara terbitan veriFAT Web, notifikasi Lonceng Web, dan dataset `verifat-bot` WhatsApp.

## Skill Wajib `agent-backend`

Baca dan terapkan skill berikut dari `C:/Users/rifqi/.gemini/config/skills/` sesuai pemicunya:
- **Bersama:** `ponytail` (mode `full`), `antislop`, `antislop-code`, `humanizer-indonesia`.
- **Backend dan Keamanan:** `api-design`, `contract-first`, `python-patterns`, `python-testing`, `security-audit`.

## Bukti Serah Terima kepada Orchestrator

1. Jalankan pengujian terisolasi (`pytest web/backend/tests -v`) beserta validasi kontrak inti (`python tools/validate_phase1_contracts.py` dan `pytest tests -v` bila menyentuh konfigurasi/data DuckDB).
2. Buktikan secara terukur: hasil sah, masukan tidak sah (422), otorisasi lintas unit ditolak (403), konflik revisi (409), pengulangan `Idempotency-Key` (identik vs beda payload), pembatalan atomik transaksi gagal, blokir `blocked_mismatch`, dan imutabilitas arsip terbitan.
3. Laporkan secara ringkas: hasil utama, daftar berkas yang dibuat/diubah, perubahan kontrak API (jika ada), perintah uji yang dijalankan beserta status aktual (`PASS`, `NOT_RUN`, atau `BLOCKED` beserta alasannya), serta langkah lanjutan yang dibutuhkan Orchestrator.
