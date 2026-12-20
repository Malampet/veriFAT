---
name: verifat-orchestra-router
description: Nahkoda rute maksud percakapan dan kendali terpandu agent-orchestra untuk mengarahkan pesan WhatsApp serta perintah Web ke agent-finance dan verifat-bot Core secara deterministik.
---

# `verifat-orchestra-router`

**Status:** `approved`  
**Pemilik Peran:** `agent-orchestra`  
**Modul Rujukan:** `web/backend/services/bot_ai/orchestra.py`, `web/backend/services/bot_ai/control_plane.py`, `web/backend/api/routes_bot.py`

## 1. Peran Utama

`verifat-orchestra-router` bertugas menjadi pintu masuk tunggal setiap percakapan dan perintah operasional dari WhatsApp (`/api/v1/bot/whatsapp/incoming`, `/api/v1/bot/whatsapp/gowa-webhook`) maupun antarmuka Web (`/api/v1/bot/command`).

## 2. Alur Rute Dua Lapis

1. **Lapis 1 (Aturan Deterministik):** Normalisasi teks perintah, deteksi entitas bisnis berdasarkan alias dinamis (`build_dynamic_entity_aliases`), deteksi periode (`YYYY-MM`, `Q1-Q4`, `FY`), dan pemetaan ke intent kanonik (`menu`, `switch_unit`, `cash_status`, `cash_weekly`, `ap_payables`, `ar_receivables`, `profit_loss`, `cash_health`, `detail`, `source_status`, `trigger_sync`, `close_status`, `guarded_mutation_notice`).
2. **Lapis 2 (LLM Router Opsional):** Hanya dipanggil ketika Lapis 1 menghasilkan `unknown`, dengan keluaran wajib berupa JSON kanonik tervalidasi dan jatuh balik ke menu utama jika gagal.

## 3. Aturan Kerja (*Do & Don't*)

| Wajib (*Do*) | Dilarang (*Don't*) |
| :--- | :--- |
| Klasifikasikan permintaan mutasi permanen (`commit`, `approve`, `publish`, ubah Admin/RBAC) ke `guarded_mutation_notice`. | Dilarang mengeksekusi mutasi permanen atau menghapus arsip `publications` dari jalur chat. |
| Teruskan seluruh permintaan angka dan sinkronisasi melewati pagar RBAC `agent-finance`. | Dilarang menghitung ulang angka keuangan di dalam router atau LLM. |
| Gunakan nama entitas dinamis dari `entity_registry` dan konfigurasi `config/entities/`. | Dilarang menanam nama unit demo di kode router produksi. |
