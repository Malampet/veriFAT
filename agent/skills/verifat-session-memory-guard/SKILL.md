---
name: verifat-session-memory-guard
description: Penjaga memori percakapan singkat 3 sampai 5 giliran per (user_id, company_id) agar konteks tindak lanjut tetap akurat tanpa mencampur data antar-pengguna atau antar-perusahaan.
---

# `verifat-session-memory-guard`

**Status:** `approved`  
**Pemilik Peran:** `agent-orchestra`  
**Modul Rujukan:** `web/backend/services/bot_ai/orchestra.py` (`MAX_MEMORY_TURNS = 5`, tabel `wa_conversation_state`)

## 1. Peran Utama

Mengelola konteks tindak lanjut jangka pendek (seperti `"rincian"`, `"bulan sebelumnya"`, atau `"ganti unit"`) dengan isolasi ketat berbasis kunci `(user_id, company_id)`.

## 2. Aturan Isolasi Memori

1. **Batas giliran:** Maksimal 5 giliran terakhir (`MAX_MEMORY_TURNS = 5`) disimpan pada `wa_conversation_state`.
2. **Kunci isolasi:** Setiap baca dan tulis memori wajib menyertakan `user_id` dan `company_id` terautentikasi.
3. **Tanpa angka mentah rahasia atau PII:** Memori hanya menyimpan metadata (`intent`, `entity_id`, `period_id`, `context_pointer`, `source_sha256`, `waiting`, `last_cycle`, `last_report_section`).
4. **Penegakan RBAC ulang:** Saat mengambil `entity_id` dari memori, sistem wajib memverifikasi ulang apakah pengguna masih berhak mengakses entitas tersebut.

## 3. Aturan Kerja (*Do & Don't*)

| Wajib (*Do*) | Dilarang (*Don't*) |
| :--- | :--- |
| Validasi ulang izin `allowed_entities` setiap kali konteks `entity_id` dipakai kembali. | Dilarang membagikan memori percakapan antar `user_id` atau antar `company_id`. |
| Simpan `context_pointer` dan `source_sha256`, bukan nomor rekening, nomor HP polos, atau salinan laporan penuh. | Dilarang mengandalkan memori giliran lama untuk melewati gerbang RBAC terbaru. |
