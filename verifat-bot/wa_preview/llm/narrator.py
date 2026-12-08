"""Narator Analis Teraudit Fase 2B dengan fallback otomatis ke templat deterministik."""
from datetime import date
import json
from typing import Sequence

from .auditor import audit_llm_reply
from .client import LLMError
from .router import format_tool_result_deterministic


NARRATOR_SYSTEM_PROMPT = (
    "Anda adalah analis keuangan veriFAT untuk pesan WhatsApp. "
    "Jawab langsung inti pertanyaan pengguna dalam 1 sampai 2 kalimat singkat berbahasa Indonesia sederhana, jelas, dan formal sesuai EYD. "
    "Jangan mengulang seluruh tabel angka karena kartu angka terstruktur akan ditampilkan otomatis di bawah jawaban Anda. "
    "Dilarang memakai tabel pipa '|', emoji, tanda pisah em/en dash, atau data pribadi. "
    "Aturan definisi: kolom cash_in adalah Penjualan (kas masuk) karena transfer internal bank ke kas kecil tidak masuk ke cash_in. "
    "Jika pengguna menanyakan penyebab penurunan atau kenaikan penjualan, nyatakan dengan jujur bahwa buku kas harian uji belum mencatat rincian per produk, jumlah transaksi, atau pelanggan. "
    "ATURAN MUTLAK: Jangan menghitung ulang dan jangan mengarang angka. "
    "Setiap nominal rupiah, persentase, dan jumlah faktur yang Anda sebut wajib disalin persis dari JSON fakta yang diberikan."
)


def narrate_tool_results(
    user_question: str,
    tool_results: Sequence[dict],
    llm_client,
    *,
    today: date,
    fallback_text: str | None = None,
    lead_in_only: bool = False,
    learned_rules: Sequence[str] = (),
    metrics=None,
) -> str:
    """Rangkai ringkasan singkat teraudit dari JSON fakta tool dengan fallback aman."""
    deterministic = "" if lead_in_only else (
        fallback_text or "\n\n".join(format_tool_result_deterministic(res) for res in tool_results)
    )
    if not tool_results or llm_client is None or not llm_client.config.enabled:
        return deterministic

    system_prompt = NARRATOR_SYSTEM_PROMPT
    if learned_rules:
        rules_block = "\n".join(f"- {rule}" for rule in learned_rules[:10])
        system_prompt += f"\nAturan preferensi perusahaan yang sudah disetujui:\n{rules_block}"

    prompt = (
        f"Pertanyaan pengguna: {user_question}\n\n"
        "JSON fakta terverifikasi:\n"
        f"{json.dumps(list(tool_results), ensure_ascii=False)}"
    )
    try:
        resp = llm_client.complete(
            system_prompt=system_prompt,
            user_prompt=prompt,
            tools=(),
            today=today,
        )
    except LLMError:
        return deterministic

    ok, _issues = audit_llm_reply(resp.text, tool_results=tool_results)
    if not ok:
        if metrics is not None:
            metrics.increment("auditor_fallback")
        return deterministic
    return resp.text.strip()
