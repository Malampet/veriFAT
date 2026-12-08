# Panduan Menambah dan Mengatur Peringatan Proaktif (`verifat-bot`)

**Status:** `approved`

## 1. Gambaran Arsitektur

Seluruh jenis peringatan keuangan proaktif pada `verifat-bot` dikelola dari dua sumber terpusat:

1. **Registri Python (`wa_preview/alerts.py`)**: mendaftarkan logika evaluator, jadwal baku WIB, kata kunci uji chat, dan parameter bawaan melalui dekorator `@register_alert`.
2. **Konfigurasi JSON (`config/alert_rules.json`)**: mengatur status aktif atau nonaktif, jadwal kirim WIB, nilai ambang batas (`params`), penimpaan per unit bisnis (`entity_overrides`), serta tampilan footer kutipan (`include_reply_hint`).

Penjadwal di `wa_preview/gateway.py`, perintah uji `tes peringatan` di `wa_preview/backend.py`, endpoint admin `/admin/alerts/rules`, dan skrip `tools/Trigger-PilotAlert.ps1` membaca daftar jenis peringatan secara otomatis dari registri tersebut.

---

## 2. Prosedur Tiga Langkah Menambah Jenis Peringatan Baru

### Langkah 1: Daftarkan Evaluator di `wa_preview/alerts.py`

Tambahkan satu fungsi evaluator yang mengikuti kontrak `AlertEvaluator` dan beri dekorator `@register_alert`:

```python
@register_alert(
    alert_type="gross_margin_drop",
    default_schedule_wib="17:30",
    chat_aliases=("margin", "laba_kotor"),
    default_params={"min_margin_pct": 30},
    default_enabled=False,
    description="Peringatan penurunan margin kotor di bawah target.",
)
def evaluate_gross_margin_drop_alert(
    turn: Turn,
    entity_id: str,
    catalog: dict[Any, Any],
    *,
    today: date,
    params: Mapping[str, Any] | None = None,
    include_reply_hint: bool = False,
) -> AlertCandidate | None:
    ...
```

Ketentuan wajib bagi setiap evaluator:
- Kembalikan `None` apabila data aktual belum tersedia (dilarang mengarang angka).
- Gunakan `Decimal` untuk seluruh perhitungan uang dan persentase.
- Bangun teks melalui `_render_alert_sections(..., include_reply_hint=include_reply_hint)` lalu panggil `_assert_clean_wa_layout(text, "nama konteks")`.

### Langkah 2: Tambahkan Pengaturan di `config/alert_rules.json`

Tambahkan kunci baru di dalam objek `rules` pada `verifat-bot/config/alert_rules.json` (atau berkas lain yang ditunjuk variabel lingkungan `VERIFAT_BOT_ALERT_RULES_PATH`):

```json
"gross_margin_drop": {
  "enabled": true,
  "schedule_wib": "17:30",
  "params": {
    "min_margin_pct": 30
  },
  "entity_overrides": {
    "bu_03_services": {
      "enabled": false
    }
  }
}
```

Validasi berjalan secara ketat (*fail-closed*) saat aplikasi mulai berjalan melalui skema `contracts/alert-rules.schema.json`. Nama jenis yang tidak terdaftar, format jam selain `HH:MM`, atau parameter ambang bernilai negatif akan ditolak dengan `AlertConfigError`.

### Langkah 3: Tambahkan Pengujian Otomatis

Tambahkan pengujian di `tests/test_alert_registry_and_config.py` untuk memastikan:
- Evaluator mengembalikan `None` saat data belum lengkap atau belum melewati ambang.
- Evaluator menghasilkan pesan vertikal murni yang lulus `_assert_clean_wa_layout` saat ambang terlewati.
- Penimpaan `entity_overrides` dan bendera `include_reply_hint` bekerja sesuai konfigurasi.

---

## 3. Pengaturan Operasional Tanpa Mengubah Kode

- **Mengubah ambang batas atau jadwal kirim:** sunting `params` atau `schedule_wib` pada `config/alert_rules.json`, lalu mulai ulang layanan bot.
- **Menonaktifkan satu unit tertentu:** tambahkan `"entity_overrides": { "<entity_id>": { "enabled": false } }` pada aturan terkait.
- **Mengaktifkan kembali footer kutipan:** ubah `"include_reply_hint": true` pada `config/alert_rules.json`.
- **Memeriksa daftar aturan aktif dari terminal:**
  ```powershell
  .\tools\Trigger-PilotAlert.ps1 -List
  ```
- **Memicu satu jenis peringatan atau seluruh aturan aktif:**
  ```powershell
  .\tools\Trigger-PilotAlert.ps1 -AlertType ap_due_urgent -Force
  .\tools\Trigger-PilotAlert.ps1 -AlertType all
  ```
