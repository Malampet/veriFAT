---
name: verifat-consistency-eval
description: Protokol uji konsistensi agent-orchestra untuk memastikan variasi kalimat pertanyaan yang sama menghasilkan intent kanonik dan angka Decimal identik antar-pengguna serta antar-kanal.
---

# `verifat-consistency-eval`

**Status:** `approved`  
**Pemilik Peran:** `agent-orchestra`  
**Uji Rujukan:** `tests/bot_ai/test_consistency_and_security.py`, `tests/bot_ai/test_control_plane_governance.py`

## 1. Peran Utama

Memverifikasi bahwa perubahan aturan router, prompt LLM, atau format jawaban tidak menurunkan konsistensi maksud dan keakuratan angka `Decimal` di antara variasi kalimat alami pengguna serta antara kanal Web dan WhatsApp.

## 2. Daftar Cek Evaluasi

1. **Konsistensi Intent:** Minimal 5 variasi kalimat untuk topik yang sama wajib dipetakan ke `canonical_intent` yang sama.
2. **Paritas Angka `Decimal`:** Nilai `metrics` yang dikembalikan ke Web, WhatsApp, PDF, dan Excel wajib sama persis dengan selisih `Rp 0`.
3. **Ketahanan Keamanan:** Seluruh uji injeksi prompt 4 tingkat, PII *fail-closed*, kebocoran *canary token*, dan halusinasi angka wajib lulus penuh.
4. **Konsistensi Kanal WhatsApp:** Pesan masuk lewat `POST /api/v1/bot/whatsapp/incoming` dan `POST /api/v1/bot/whatsapp/gowa-webhook` wajib menghasilkan struktur maksud dan pagar RBAC yang identik.

## 3. Perintah Verifikasi

```powershell
$py = "$env:USERPROFILE\.verifat-web\Scripts\python.exe"
& $py -m pytest tests/bot_ai/ -v
```
