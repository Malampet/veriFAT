# Spesifikasi Handoff: Pengaturan Tupoksi dan Preferensi Pesan Otonom WhatsApp di veriFAT Web

**Status:** `approved`  
**Repositori:** `d:\Project\SOT_veriFAT_2`  
**Dokumen Rujukan:** [AGENTS.md](../AGENTS.md), [docs/sot/DESIGN_SYSTEM.md](sot/DESIGN_SYSTEM.md), [docs/sot/ARCHITECTURE.md](sot/ARCHITECTURE.md), [web/contracts/openapi.yaml](../web/contracts/openapi.yaml)

---

## 1. Ringkasan Tujuan dan Batas Kepemilikan

Pengaturan penerima pesan otonom WhatsApp (Kas Harian, Tagihan Mendesak Pola A, Kas Mingguan, dan Ringkasan Bulanan) perlu dikelola langsung dari halaman Admin veriFAT Web agar administrator dapat menentukan profil tupoksi (`Direksi / CFO / Pemilik`, `Manajer Unit`, `Kepala Cabang`, atau `Otomatis`) serta menyalakan atau mematikan jenis pesan per operator tanpa menyunting basis data secara manual.

Pembagian kepemilikan berkas mengikuti [AGENTS.md](../AGENTS.md):

| Peran | Kepemilikan Berkas | Ruang Lingkup Kerja |
| :--- | :--- | :--- |
| **`agent-backend`** | `web/backend/db/migrations/011_wa_autonomous_recipient_profiles.sql`, `web/backend/api/schemas.py`, `web/backend/api/routes_admin.py`, `web/backend/services/admin.py`, `web/backend/services/bot_ai/orchestra.py`, `web/backend/services/bot_ai/autonomous_formatter.py`, `web/backend/services/automation_scheduler.py`, `web/contracts/openapi.yaml` | Skema tabel, validasi RBAC, logika pemilihan format otonom berdasarkan profil tupoksi, endpoint API, dan uji `pytest`. |
| **`agent-frontend`** | `web/frontend/src/api/types.ts`, `web/frontend/src/api/client.ts`, `web/frontend/src/state.ts`, `web/frontend/src/main.ts`, `web/frontend/src/views/admin.ts`, `web/frontend/src/styles/layout.css`, uji unit dan Playwright | Antarmuka halaman Admin (Tab `Operator & Hak Akses` dan Tab `Pengingat & WA`), prasetel cakupan RBAC, formulir preferensi WA, serta uji tipe, build, dan 3 layar. |

**Urutan Koordinasi:** Kontrak skema dan endpoint pada `web/contracts/openapi.yaml` serta migrasi backend diterapkan atau disepakati lebih dahulu, kemudian antarmuka `web/frontend/src/` mengonsumsi endpoint tersebut 1:1 sesuai kontrak.

---

## 2. Relasi Data dan Usulan Skema PostgreSQL 16

### A. Migrasi Baru: `web/backend/db/migrations/011_wa_autonomous_recipient_profiles.sql`

Tambahkan kolom non-destruktif pada tabel `user_wa_bindings` agar data tautan WhatsApp yang sudah aktif tidak terhapus atau tertimpa:

```sql
ALTER TABLE user_wa_bindings
    ADD COLUMN IF NOT EXISTS recipient_role_profile TEXT NOT NULL DEFAULT 'auto'
        CHECK (recipient_role_profile IN ('auto', 'executive', 'unit_manager', 'branch_head')),
    ADD COLUMN IF NOT EXISTS digest_daily_cash BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_urgent_bills BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_weekly_cash BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS digest_monthly_report BOOLEAN NOT NULL DEFAULT TRUE;
```

### B. Matriks Perilaku 4 Profil Tupoksi (`recipient_role_profile`)

Aturan keras keamanan: **`user_scopes` tetap menjadi batas mutlak hak akses data.** Profil tupoksi hanya mengatur cara pengemasan pesan dan kelayakan jenis pesan otonom untuk entitas yang memang diizinkan pada `user_scopes` operator tersebut. Profil tidak boleh membuka akses entitas di luar `user_scopes`.

| Nilai `recipient_role_profile` | Label Antarmuka Web | Perilaku Penentuan Format (`Kas Harian` & `Kas Mingguan`) | Perilaku `Tagihan Mendesak (Pola A)` | Perilaku `Laporan Bulanan` |
| :--- | :--- | :--- | :--- | :--- |
| **`auto`** | Otomatis (Ikuti Hak Akses) | Jika jumlah entitas operasional di `user_scopes` sama dengan `1`, memakai **Kartu Penuh 5 Baris** (`mode = single`). Jika lebih dari `1`, memakai **Gaya 1 Ringkas Hierarkis** (`mode = multi`). | Mengirim 1 pesan gabungan AP & AR mendesak untuk cakupan penerima (nol spam jika bersih). | Mengikuti izin grup/unit pada `user_scopes` dan status `VERIFAT_BOARD_DELIVERY_ENABLED`. |
| **`executive`** | Direksi / CFO / Pemilik | Memakai **Gaya 1 Ringkas Hierarkis** untuk seluruh unit dan cabang di dalam `user_scopes`. | Mengirim 1 pesan gabungan AP & AR mendesak seluruh unit/cabang pada `user_scopes` (nol spam jika bersih). | Layak menerima ringkasan bulanan konsolidasi/unit bila diizinkan oleh `user_scopes` dan `VERIFAT_BOARD_DELIVERY_ENABLED`. |
| **`unit_manager`** | Manajer Unit | Jika `user_scopes` hanya mencakup 1 unit tanpa cabang anak, memakai **Kartu Penuh 5 Baris**. Jika mencakup unit beserta cabang anaknya, memakai **Gaya 1 Ringkas Hierarkis** khusus induk unit dan cabangnya. | Mengirim 1 pesan AP & AR mendesak khusus unit dan cabang di bawah `user_scopes` (nol spam jika bersih). | Opsional sesuai centang `digest_monthly_report` dan izin unit pada `user_scopes`. |
| **`branch_head`** | Kepala Cabang | Memakai **Kartu Penuh 5 Baris** (`mode = single`) untuk cabang utamanya; jika suatu akun diberi lebih dari 1 cabang, otomatis jatuh aman ke **Gaya 1 Ringkas Hierarkis** tanpa bocor ke induk unit. | Mengirim 1 pesan khusus tagihan cabang yang bersangkutan (nol spam jika cabang memiliki 0 faktur AP/AR terbuka). | Bawaan disarankan nonaktif untuk kepala cabang kecuali diaktifkan secara eksplisit pada `digest_monthly_report`. |

### C. Relasi Penuh Antar-Entitas RBAC dan Pengiriman Otonom

1. `app_users` menyimpan identitas operator (`id`, `username`, `full_name`, `is_active`, `is_demo`).
2. `user_scopes` menyimpan batas hak akses per unit, cabang, atau grup (`company_id`, `entity_id`, `is_group_scope`, `permissions`).
3. `user_wa_bindings` menyimpan nomor WhatsApp terenkripsi Fernet serta preferensi tupoksi otonom (`recipient_role_profile`, `digest_daily_cash`, `digest_urgent_bills`, `digest_weekly_cash`, `digest_monthly_report`).
4. `autonomous_formatter.py` (`load_bound_recipients_with_operational_tree`) menyaring penerima aktif hanya untuk job yang cocok dengan sakelar `digest_*` masing-masing penerima serta mengirim pesan idempoten per penerima melalui `alert_dispatch_logs`.

---

## 3. Kontrak API dan OpenAPI 3.1 (`web/contracts/openapi.yaml`)

Semua endpoint berada di bawah prefix `/api/v1/admin` dan wajib dilindungi oleh dependensi `require_admin`.

### A. Perluasan `GET /api/v1/admin/users`

Setiap item dalam array `users` ditambahkan properti `wa_preferences`, `effective_mode`, dan `effective_entity_count` (tetap mempertahankan `wa_bound` dan `wa_masked_number` untuk kompatibilitas mundur).

Contoh respons JSON:

```json
{
  "company_id": "induk_group_01",
  "users": [
    {
      "user_id": "usr_admin_01",
      "username": "admin_keuangan",
      "full_name": "Direktur Keuangan Uji",
      "company_id": "induk_group_01",
      "is_active": true,
      "is_demo": false,
      "wa_bound": true,
      "wa_masked_number": "+628***858",
      "wa_preferences": {
        "recipient_role_profile": "executive",
        "digest_daily_cash": true,
        "digest_urgent_bills": true,
        "digest_weekly_cash": true,
        "digest_monthly_report": true,
        "effective_mode": "multi",
        "effective_entity_count": 6
      },
      "scopes": [
        {
          "entity_id": "induk_group_01",
          "is_group_scope": true,
          "permissions": ["read", "edit", "approve", "run", "publish"]
        }
      ],
      "created_at": "2026-11-01T08:00:00+07:00"
    }
  ]
}
```

Catatan untuk akun yang belum tertaut WA (`wa_bound = false`): nilai `wa_preferences` tetap dikembalikan dengan nilai bawaan (`recipient_role_profile: "auto"`, semua `digest_*: true`, dan `effective_mode` dihitung dari `user_scopes`) atau `null` bila belum tertaut (disepakati seragam di backend dan `types.ts`, rekomendasi: selalu kembalikan objek bawaan agar form UI lebih sederhana).

### B. Perluasan `PUT /api/v1/admin/users/{user_id}/whatsapp-binding`

Menerima nomor WA beserta preferensi awal opsional agar penautan baru sekaligus langsung dapat menetapkan profil tupoksi.

Contoh payload permintaan JSON:

```json
{
  "whatsapp_e164": "+6281234567890",
  "recipient_role_profile": "branch_head",
  "digest_daily_cash": true,
  "digest_urgent_bills": true,
  "digest_weekly_cash": true,
  "digest_monthly_report": false
}
```

Semua field selain `whatsapp_e164` bersifat opsional (default: `recipient_role_profile = "auto"`, semua `digest_* = true`).

Contoh respons JSON (`200 OK`):

```json
{
  "user_id": "usr_branch_01",
  "bound": true,
  "masked_number": "+628***890",
  "wa_preferences": {
    "recipient_role_profile": "branch_head",
    "digest_daily_cash": true,
    "digest_urgent_bills": true,
    "digest_weekly_cash": true,
    "digest_monthly_report": false,
    "effective_mode": "single",
    "effective_entity_count": 1
  }
}
```

### C. Endpoint Baru `PATCH /api/v1/admin/users/{user_id}/whatsapp-preferences`

Digunakan untuk memperbarui profil tupoksi dan sakelar 4 jenis pesan otonom pada operator yang nomor WA-nya sudah tertaut, **tanpa perlu memasukkan ulang nomor WhatsApp**.

Aturan validasi:
1. Mengembalikan `HTTP 404` jika `user_id` tidak ada pada `company_id` operator admin.
2. Mengembalikan `HTTP 422` jika operator belum menautkan nomor WA (`user_wa_bindings` belum ada) atau jika seluruh field opsional kosong.
3. Mengembalikan `HTTP 400` atau `HTTP 422` jika akun sasaran adalah akun demo (`is_demo = true`).

Contoh payload permintaan JSON:

```json
{
  "recipient_role_profile": "unit_manager",
  "digest_daily_cash": true,
  "digest_urgent_bills": true,
  "digest_weekly_cash": true,
  "digest_monthly_report": false
}
```

Contoh respons JSON (`200 OK`):

```json
{
  "user_id": "usr_fnb_01",
  "bound": true,
  "masked_number": "+628***321",
  "wa_preferences": {
    "recipient_role_profile": "unit_manager",
    "digest_daily_cash": true,
    "digest_urgent_bills": true,
    "digest_weekly_cash": true,
    "digest_monthly_report": false,
    "effective_mode": "single",
    "effective_entity_count": 1
  }
}
```

### D. Pemanfaatan `PATCH /api/v1/admin/users/{user_id}` untuk Cakupan Multi-Entitas

Endpoint `PATCH /api/v1/admin/users/{user_id}` sudah tersedia di `routes_admin.py` dan menerima `scopes: AdminScopeGrantInput[]` dengan `min_length=1, max_length=20`. Frontend dapat langsung memanggil endpoint ini dari Tab **Operator & Hak Akses** untuk menetapkan atau mengubah cakupan multi-unit maupun cabang operator.

Contoh payload permintaan JSON:

```json
{
  "scopes": [
    {
      "entity_id": "bu_04_coffee",
      "is_group_scope": false,
      "permissions": ["read", "edit", "run"]
    },
    {
      "entity_id": "bu_04_coffee_pusat",
      "is_group_scope": false,
      "permissions": ["read", "edit"]
    },
    {
      "entity_id": "bu_04_coffee_selatan",
      "is_group_scope": false,
      "permissions": ["read", "edit"]
    }
  ]
}
```

---

## 4. Spesifikasi Antarmuka Frontend (`web/frontend/src/`)

Seluruh tampilan wajib mengikuti sistem desain Mercury pada [docs/sot/DESIGN_SYSTEM.md](sot/DESIGN_SYSTEM.md): tipografi `Sora` + `Public Sans`, tanpa emoji dekoratif, tanpa em/en dash, angka/status menggunakan lencana standar Mercury (`badge is-ok`, `badge is-warn`, `badge is-danger`, `badge`), dan tetap rapi pada 3 ukuran layar (`1440x900`, `768x1024`, `390x844`).

### A. Berkas yang Perlu Diperbarui di Frontend

1. **`web/frontend/src/api/types.ts`:**
   - Tambahkan tipe `WaRecipientRoleProfile = "auto" | "executive" | "unit_manager" | "branch_head"`.
   - Tambahkan interface `AdminWaPreferences`:
     - `recipient_role_profile: WaRecipientRoleProfile`
     - `digest_daily_cash: boolean`
     - `digest_urgent_bills: boolean`
     - `digest_weekly_cash: boolean`
     - `digest_monthly_report: boolean`
     - `effective_mode?: "single" | "multi" | "none"`
     - `effective_entity_count?: number`
   - Perluas `AdminUserItem` dengan `wa_preferences?: AdminWaPreferences | null`.
   - Perluas `WhatsappBindingRequest` (atau buat `AdminWhatsappBindingRequest`) agar mendukung field opsional `recipient_role_profile` dan 4 `digest_*`.
   - Tambahkan `AdminWhatsappPreferencesRequest` dan perbarui `AdminUserWaBindingResponse` agar memuat `wa_preferences?: AdminWaPreferences`.

2. **`web/frontend/src/api/client.ts`:**
   - Perbarui `bindAdminUserWhatsapp` untuk mengirim field preferensi opsional bila diisi.
   - Tambahkan `updateAdminUserWhatsappPreferences(userId: string, payload: AdminWhatsappPreferencesRequest): Promise<AdminUserWaBindingResponse>` memanggil `PATCH /admin/users/${encodeURIComponent(userId)}/whatsapp-preferences`.

3. **`web/frontend/src/state.ts` & `web/frontend/src/main.ts`:**
   - Tambahkan `adminUserSavingId: string | null` atau manfaatkan pola state pemuatan serupa `adminWaSavingUserId` agar tombol simpan tidak bisa diklik ganda.
   - Tambahkan handler `onUpdateUserScopes(userId: string, scopes: AdminScopeGrantInput[])` dan `onUpdateAdminUserWaPrefs(userId: string, prefs: AdminWhatsappPreferencesRequest)` pada `AdminHandlers`, lalu perbarui `state.adminUsers` dan tampilkan umpan balik keberhasilan/galat di banner status.

4. **`web/frontend/src/views/admin.ts`:**

   **1) Pembaruan di Tab `Operator & Hak Akses` (`usersSection`):**
   - Pada form **Tambah Operator Baru** (`#form-admin-create-user`):
     - Tambahkan pemilih cepat **Prasetel Tupoksi**:
       - `Direksi / CFO / Pemilik`: otomatis memilih `Konsolidasi Grup` beserta seluruh unit dan cabang aktif dengan izin penuh atau baca sesuai pilihan, dan menandai `is_group_scope = true` untuk `company_id`.
       - `Manajer Unit`: memilih 1 atau lebih unit (dan opsional mencentang otomatis seluruh cabang anaknya).
       - `Kepala Cabang`: memilih 1 cabang saja dengan izin baca/edit operasional.
     - Ganti `<select id="adm-entity">` tunggal menjadi daftar pilihan multi-entitas yang rapi (misal grup kotak centang terstruktur hierarkis Unit -> Cabang + opsi Konsolidasi Grup) sehingga 1 operator dapat memiliki lebih dari 1 cakupan sejak dibuat.
   - Pada tabel **Daftar Operator dan Hak Akses (RBAC)**:
     - Untuk operator non-demo, tambahkan tombol `Atur Cakupan` yang membuka panel/baris edit sebaris guna memilih prasetel tupoksi dan multi-entitas lalu menyimpan via `PATCH /api/v1/admin/users/{user_id}`.

   **2) Pembaruan di Tab `Pengingat & WA` -> `Bagian 2: Manajemen Tautan Nomor WhatsApp Operator`:**
   - Perluas tabel penerima WA menjadi kolom berikut:
     1. `Operator`: nama lengkap dan username.
     2. `Cakupan Entitas & Mode Efektif`: ringkasan jumlah unit/cabang dari `user_scopes` beserta lencana mode pengiriman otomatis saat ini (`Kartu Penuh 5 Baris` jika `effective_mode === "single"`, `Ringkas Hierarkis` jika `effective_mode === "multi"`, `Tidak Ada Entitas` jika `0`).
     3. `Nomor & Status WA`: status `Tertaut: +628...` / `Belum Tertaut`, input nomor `E.164` baru, serta tombol `Tautkan WA` / `Cabut`.
     4. `Profil Tupoksi & Jenis Pesan Otonom`:
        - Dropdown `<select>` `Profil Tupoksi WA` dengan opsi:
          - `auto` (`Otomatis sesuai Hak Akses`)
          - `executive` (`Direksi / CFO / Pemilik`)
          - `unit_manager` (`Manajer Unit`)
          - `branch_head` (`Kepala Cabang`)
        - Ketika pengguna mengubah dropdown prasetel tupoksi di UI (sebelum disimpan), kotak centang jenis pesan dapat langsung mengisi prasetel disarankan (contoh: `branch_head` mengaktifkan Kas Harian, Tagihan Mendesak, Kas Mingguan, dan menonaktifkan Laporan Bulanan) dengan tetap dapat disesuaikan manual.
        - Empat kotak centang ringkas dan rapi dalam grid 2x2:
          - `Kas Harian` (`digest_daily_cash`)
          - `Tagihan Mendesak` (`digest_urgent_bills`)
          - `Kas Mingguan` (`digest_weekly_cash`)
          - `Laporan Bulanan` (`digest_monthly_report`)
        - Tombol `Simpan Preferensi` (`disabled` jika nomor WA belum tertaut atau sedang menyimpan).

### B. Kriteria Tampilan 3 Layar dan Aksesibilitas

1. **Desktop (`1440x900`):** Tabel Bagian 2 muat bersih di dalam `.table-wrap` tanpa memotong kontrol pilih profil maupun tombol aksi.
2. **Tablet (`768x1024`) dan Ponsel (`390x844`):** Gunakan kontainer `.table-wrap` dengan gulir horizontal aman atau susun ulang baris formulir preferensi dengan `min-width` terukur agar tidak terjadi luapan horizontal halaman (`scrollWidth <= clientWidth`).
3. **Aksesibilitas:** Setiap `<select>`, `<input type="tel">`, dan `<input type="checkbox">` wajib memiliki `aria-label` atau `<label>` eksplisit yang memuat nama operator agar mudah diaudit oleh Playwright.

---

## 5. Daftar Verifikasi Wajib Setelah Implementasi

1. **Backend & Kontrak:**
   - Jalankan migrasi pada `verifat_web_test` dan pastikan tabel operasional `verifat_web` (`llm_provider_configs`, `user_wa_bindings`) tidak terhapus atau tertimpa.
   - `C:\Users\rifqi\.verifat-web\Scripts\python.exe -m ruff check web/backend tests/bot_ai`
   - `VERIFAT_PG_TEST_DSN=<dsn_verifat_web_test> C:\Users\rifqi\.verifat-web\Scripts\python.exe -m pytest web/backend/tests tests/bot_ai -v`
   - `C:\Users\rifqi\.verifat-web\Scripts\python.exe tools/validate_phase1_contracts.py`
2. **Frontend & Visual:**
   - `npm --prefix web/frontend run typecheck`
   - `npm --prefix web/frontend run build`
   - `npm --prefix web/frontend test`
   - `npm --prefix web/frontend run test:e2e` pada 3 viewport (`1440x900`, `768x1024`, `390x844`).

---

## 6. Prompt Siap Salin untuk Percakapan `HTML`

Salin teks di bawah ini dan tempelkan langsung ke percakapan `HTML`:

```text
Halo tim frontend (`agent-frontend`), tolong kerjakan antarmuka Pengaturan Tupoksi dan Preferensi Pesan Otonom WhatsApp pada veriFAT Web sesuai dokumen handoff yang sudah disepakati:

1. Baca lebih dulu dokumen rujukan berikut:
   - `docs/handoff_wa_autonomous_role_settings.md`
   - `docs/sot/DESIGN_SYSTEM.md`
   - `web/contracts/openapi.yaml`
   - `web/frontend/src/views/admin.ts`, `web/frontend/src/api/types.ts`, `web/frontend/src/api/client.ts`, `web/frontend/src/state.ts`, `web/frontend/src/main.ts`

2. Ruang lingkup pekerjaan Anda pada `web/frontend/src/`:
   - Perbarui `types.ts` dan `client.ts` untuk `WaRecipientRoleProfile` (`auto`, `executive`, `unit_manager`, `branch_head`), `AdminWaPreferences`, perluasan `AdminUserItem`, perluasan `bindAdminUserWhatsapp`, dan endpoint baru `PATCH /api/v1/admin/users/{user_id}/whatsapp-preferences`.
   - Di Tab **Operator & Hak Akses** (`admin.ts`): tambahkan prasetel tupoksi cepat (`Direksi / CFO / Pemilik`, `Manajer Unit`, `Kepala Cabang`) serta pemilihan cakupan multi-entitas (unit dan cabang) pada form tambah operator dan aksi ubah cakupan operator (memanggil `PATCH /api/v1/admin/users/{user_id}`).
   - Di Tab **Pengingat & WA** -> **Bagian 2: Manajemen Tautan Nomor WhatsApp Operator** (`admin.ts`): tambahkan kolom `Cakupan & Mode Efektif` (`Kartu Penuh 5 Baris` vs `Ringkas Hierarkis`), dropdown `Profil Tupoksi WA`, 4 kotak centang jenis pesan otonom (`Kas Harian`, `Tagihan Mendesak`, `Kas Mingguan`, `Laporan Bulanan`), serta tombol `Simpan Preferensi`.
   - Jaga aturan desain Mercury (bahasa Indonesia formal EYD, tanpa em/en dash, tanpa emoji) dan pastikan tata letak bersih pada 3 viewport (`1440x900`, `768x1024`, `390x844`).
   - Jika backend endpoint `PATCH /api/v1/admin/users/{user_id}/whatsapp-preferences` belum tersedia saat uji E2E, selaraskan kontrak tipe dan uji mock/unit di frontend lebih dahulu atau koordinasikan implementasi backendnya sesuai `docs/handoff_wa_autonomous_role_settings.md`.

3. Verifikasi dengan `npm --prefix web/frontend run typecheck`, `npm --prefix web/frontend run build`, `npm --prefix web/frontend test`, dan uji Playwright 3 layar.
```
