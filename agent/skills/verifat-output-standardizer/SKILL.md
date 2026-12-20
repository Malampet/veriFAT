---
name: verifat-output-standardizer
description: Penyeragam format keluaran vertikal bahasa Indonesia formal EYD bagi agent-orchestra agar jawaban WhatsApp dan Web bebas pipa, em/en dash, emoji, serta konsisten antar-pengguna.
---

# `verifat-output-standardizer`

**Status:** `approved`  
**Pemilik Peran:** `agent-orchestra`  
**Modul Rujukan:** `web/backend/services/bot_ai/security_guard.py`, `web/backend/services/bot_ai/autonomous_formatter.py`, `web/backend/services/wa_transport.py`

## 1. Peran Utama

Menjaga seluruh keluaran teks `veriFAT` pada kanal WhatsApp dan ringkasan Web agar memiliki struktur vertikal seragam, ringkas, mudah dibaca di layar ponsel, dan mematuhi aturan bahasa Indonesia formal EYD.

## 2. Standar Format Wajib

1. **Tata letak vertikal:** Satu baris satu informasi (`Label: Nilai`), tanpa tabel Markdown dan tanpa karakter pipa (`|`).
2. **Tipografi bersih:** Tanpa tanda pisah panjang (*em-dash* maupun *en-dash*) dan tanpa emoji dekoratif.
3. **Kejujuran angka kosong:** Nilai tanpa data historis tampil `n.a.`, bukan `Rp 0`.
4. **Identitas lengkap:** Nama entitas mengikuti `entity_name` aktif atau `Konsolidasi Grup`.

## 3. Aturan Kerja (*Do & Don't*)

| Wajib (*Do*) | Dilarang (*Don't*) |
| :--- | :--- |
| Lewatkan seluruh balasan keluar melalui `sanitize_llm_output` dan `validate_wa_message`. | Dilarang mengirim karakter pipa `|`, *em/en dash*, atau emoji ke WhatsApp. |
| Gunakan format rupiah bulat bertitik dengan spasi setelah `Rp` pada pesan WhatsApp (`format_idr_wa`). | Dilarang menyertakan riwayat perubahan atau narasi versi sebelumnya dalam pesan resmi. |
