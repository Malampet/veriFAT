"""Paragraf yang dikirim sebagai satu pesan WhatsApp."""


def sections(*blocks: str) -> str:
    return "\n\n".join(block for block in blocks if block)
