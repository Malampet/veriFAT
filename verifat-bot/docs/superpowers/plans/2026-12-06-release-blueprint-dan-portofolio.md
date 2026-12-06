# Rencana Penyelesaian Branch, Pembaruan Blueprint, dan Rilis `main`/`beta` (`SOT_veriFAT_2`)

**Status:** Terkunci untuk eksekusi (`approved` untuk rilis inti & blueprint; `pilot` untuk modul `verifat-bot/`)  
**Keputusan Terkunci (`/grill-me`):**
1. **Cakupan komit & push:** Hanya `verifat-bot/`, `.gitignore` (mengabaikan `.codex/`, `.hyperresearch/`, `research/`), `verifat_architecture_blueprint.html`, dan `verifat_blueprint_publik.html`. Folder `web/`, `docs/`, `.agents/`, serta modifikasi kerja terpisah di luar cakupan ditahan untuk komit terpisah.
2. **Blueprint:** Memperbarui `verifat_architecture_blueprint.html` (internal) dan `verifat_blueprint_publik.html` (versi publik untuk bahan portofolio LinkedIn).
3. **Pola kerja branch & WhatsApp:** Satu folder lokal tetap pada branch `beta` untuk pilot pribadi; `main` disinkronkan di GitHub sebagai rilis stabil.

## Langkah Verifikasi dan Integrasi
1. Perbarui `.gitignore` dan pastikan `verifat-bot/.pilot/` terabaikan 100% (`git check-ignore`).
2. Perbarui `verifat_architecture_blueprint.html` dan `verifat_blueprint_publik.html` bebas tanda pisah *em/en dash*, bebas PII, dan bebas riwayat perubahan.
3. Jalankan `pytest tests -q` di `verifat-bot/` dan `python tools/validate_phase1_contracts.py` di root hingga 100% lulus.
4. Komit cakupan terkunci di branch `beta`, lakukan *fast-forward* bersih ke `main`, lalu `git push origin beta` dan `git push origin main` dengan `HEAD` tetap di `beta`.
