---
name: verifat-continuous-learning
description: Prosedur pencatatan koreksi operator sebagai instinct terisolasi per company_id pada state/learning/<company_id>_instincts.json (adaptasi ECC continuous-learning-v2) dengan skor keyakinan dan kewajiban melewati Gerbang Promosi Perubahan.
---

# `verifat-continuous-learning`

**Status:** `approved`  
**Pemilik Peran:** `agent-finance` (mode tata kelola dan pembelajaran terisolasi)  
**Kontrak Skema Wajib:** `contracts/learning-instincts.schema.json`

## 1. Prinsip Isolasi Mutlak per `company_id`

- Setiap perusahaan memiliki berkas pembelajaran lokal terpisah pada `state/learning/<company_id>_instincts.json`.
- Seluruh entri *instinct* wajib memuat `company_id` yang sama persis dengan nama berkasnya.
- Dilarang keras membaca, menyalin, atau mencampur preferensi, pemetaan COA, atau koreksi operasional dari satu `company_id` ke `company_id` lain.

## 2. Alur Pencatatan *Instinct* Terstruktur

Ketika operator atau direksi memberikan koreksi berulang (misalnya klasifikasi akun khusus, preferensi terminologi industri, atau catatan operasional berulang):

1. **Validasi Cakupan:** Pastikan koreksi bersifat aturan operasional atau gaya penyajian, bukan manipulasi angka aktual atau pelanggaran standar akuntansi.
2. **Catat sebagai `candidate`:** Simpan entri baru pada `state/learning/<company_id>_instincts.json` sesuai `contracts/learning-instincts.schema.json` dengan `promotion_gate_status: "candidate"`, `confidence_score` awal (`0.30` hingga `0.60`), `evidence_count: 1`, dan `source_period_id`.
3. **Pembaruan Keyakinan:** Jika koreksi yang sama terkonfirmasi kembali pada sesi berikutnya, naikkan `evidence_count` dan `confidence_score` (maksimal `0.95`). Entri yang disanggah operator diturunkan skornya atau ditandai `rejected`.

## 3. Kewajiban Gerbang Promosi Perubahan (*Promotion Gate*)

- Entri berstatus `candidate` hanya boleh menjadi catatan saran untuk operator; **dilarang** mengubah perilaku kontrak resmi (`group_coa_map.json`, `unit_driver_profile.json`, `SKILL.md`) secara otomatis.
- Kenaikan status ke `approved_rule` hanya sah setelah:
  1. Cantumkan sedikitnya dua rujukan bukti berbeda di `evidence_refs`. `evidence_count` harus sama dengan jumlah rujukan dan `confidence_score` minimal `0.80`.
  2. Direksi atau operator menyetujui langsung (`approved_by` dan `approved_at_utc` terisi).
  3. Lolos `python tools/validate_phase1_contracts.py` dan `pytest tests -v`.

Untuk memakai aturan pada sesi, jalankan `python -m engine.learning_rules --company-id <company_id_aktif>`. Gunakan hanya entri yang dikembalikan. Jika pemeriksaan gagal, tahan penerapan aturan dan periksa dokumen persetujuannya.

## 4. Batasan Mutlak

- Dilarang menyimpan data PII (nama pribadi karyawan, nomor rekening pribadi, NIK, NPWP pribadi) di dalam berkas `*_instincts.json`.
- Dilarang mengunggah berkas `state/learning/*.json` ke Google Drive.
