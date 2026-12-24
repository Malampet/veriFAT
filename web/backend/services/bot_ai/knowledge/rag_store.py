"""Hybrid RAG PostgreSQL 16 (FTS simple + pg_trgm + pgvector HNSW + RRF) dengan Pre-Retrieval RBAC."""

from __future__ import annotations

import hashlib
import math
import re
import uuid
from collections.abc import Sequence
from typing import Any

from engine.pii_guard import find_pii_violations
from web.backend.services.admin_audit import record_admin_audit
from web.backend.services.bot_ai.security_guard import (
    inspect_user_input,
    sanitize_llm_output,
)

DEFAULT_EMBEDDING_DIM = 768
VALID_DOC_TYPES: tuple[str, ...] = ("sop", "policy", "kpi_target", "meeting_note", "contract")
_RRF_K = 60
_TOKEN_RE = re.compile(r"[a-z0-9]+")


def chunk_document_text(
    text: str,
    *,
    chunk_size: int = 700,
    overlap: int = 100,
) -> list[str]:
    """Memecah teks dokumen per paragraf atau kalimat dengan overlap terkontrol."""
    cleaned = str(text or "").strip()
    if not cleaned:
        return []
    size = max(120, int(chunk_size))
    step_overlap = max(0, min(int(overlap), size // 2))

    segments: list[str] = []
    for para in re.split(r"\n\s*\n+", cleaned):
        para_clean = re.sub(r"\s+", " ", para).strip()
        if not para_clean:
            continue
        if len(para_clean) <= size:
            segments.append(para_clean)
        else:
            sentences = re.split(r"(?<=[.!?])\s+", para_clean)
            for sent in sentences:
                sent_clean = sent.strip()
                if not sent_clean:
                    continue
                if len(sent_clean) <= size:
                    segments.append(sent_clean)
                else:
                    for start in range(0, len(sent_clean), size - step_overlap):
                        part = sent_clean[start : start + size].strip()
                        if part:
                            segments.append(part)

    chunks: list[str] = []
    current = ""
    for seg in segments:
        candidate = f"{current} {seg}".strip() if current else seg
        if len(candidate) <= size:
            current = candidate
            continue
        if current:
            chunks.append(current)
            tail = current[-step_overlap:].strip() if step_overlap > 0 else ""
            current = f"{tail} {seg}".strip() if tail else seg
            if len(current) > size:
                chunks.append(current[:size].strip())
                current = current[size - step_overlap :].strip()
        else:
            chunks.append(seg[:size].strip())
            current = seg[size - step_overlap :].strip()
    if current:
        chunks.append(current)
    return chunks


def embed_text_deterministic(text: str, dim: int = DEFAULT_EMBEDDING_DIM) -> list[float]:
    """Menghasilkan vektor embedding lokal deterministik L2-normalized berbasis hash token dan trigram."""
    size = max(16, int(dim))
    vec = [0.0] * size
    normalized = re.sub(r"\s+", " ", str(text or "").lower()).strip()
    if not normalized:
        return vec

    tokens = _TOKEN_RE.findall(normalized)
    features: list[tuple[str, float]] = []
    for tok in tokens:
        features.append((f"tok:{tok}", 1.5))
        if len(tok) >= 3:
            for idx in range(len(tok) - 2):
                features.append((f"tri:{tok[idx : idx + 3]}", 0.5))
    for idx in range(len(tokens) - 1):
        features.append((f"bi:{tokens[idx]}_{tokens[idx + 1]}", 1.0))

    for feat, weight in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        slot = int.from_bytes(digest[:4], "big") % size
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[slot] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0.0:
        vec = [v / norm for v in vec]
    return vec


def _vector_literal(vec: Sequence[float]) -> str:
    return "[" + ",".join(f"{float(v):.6f}" for v in vec) + "]"


def _has_pgvector_column(conn: Any) -> bool:
    row = conn.execute(
        """
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'company_knowledge_chunks'
          AND column_name = 'embedding'
        LIMIT 1
        """
    ).fetchone()
    return row is not None


def _has_pg_trgm(conn: Any) -> bool:
    row = conn.execute(
        "SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm' LIMIT 1"
    ).fetchone()
    return row is not None


def _validate_clean_knowledge_text(raw: str, *, field_label: str, max_len: int) -> str:
    cleaned = str(raw or "").strip()
    if not cleaned:
        raise ValueError(f"{field_label} tidak boleh kosong.")
    if len(cleaned) > max_len:
        raise ValueError(f"{field_label} melebihi batas {max_len} karakter.")
    if find_pii_violations(cleaned):
        raise ValueError(f"{field_label} mengandung data pribadi sensitif dan ditolak demi keamanan.")
    verdict = inspect_user_input(cleaned, check_pii=True)
    if not verdict.allowed:
        raise ValueError(verdict.reason or f"{field_label} ditolak oleh pagar keamanan sistem.")
    return sanitize_llm_output(verdict.normalized_text, channel="web")


def _iso(value: Any) -> str:
    return value.isoformat() if hasattr(value, "isoformat") else str(value or "")


def _format_doc_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "doc_id": str(row["doc_id"]),
        "company_id": str(row["company_id"]),
        "entity_id": str(row["entity_id"]) if row.get("entity_id") else None,
        "title": str(row["title"]),
        "doc_type": str(row["doc_type"]),
        "source_ref": str(row.get("source_ref") or ""),
        "chunk_count": int(row.get("chunk_count") or 0),
        "is_active": bool(row["is_active"]),
        "created_by": str(row.get("created_by") or "system"),
        "updated_by": str(row.get("updated_by") or "system"),
        "created_at": _iso(row.get("created_at")),
        "updated_at": _iso(row.get("updated_at")),
    }


def ingest_knowledge_document(
    conn: Any,
    company_id: str,
    *,
    title: str,
    doc_type: str,
    content: str,
    entity_id: str | None = None,
    source_ref: str = "",
    actor: str = "system",
    actor_user_id: str | None = None,
    chunk_size: int = 700,
    overlap: int = 100,
) -> dict[str, Any]:
    """Memvalidasi PII/injeksi fail-closed, memecah chunk, menghitung vektor, dan menyimpan dokumen RAG."""
    dtype = str(doc_type or "").strip()
    if dtype not in VALID_DOC_TYPES:
        raise ValueError("Jenis dokumen pengetahuan tidak sah.")
    clean_title = _validate_clean_knowledge_text(title, field_label="Judul dokumen", max_len=200)
    clean_content = _validate_clean_knowledge_text(content, field_label="Isi dokumen", max_len=50000)
    clean_source_ref = str(source_ref or "").strip()[:240]
    if clean_source_ref and find_pii_violations(clean_source_ref):
        raise ValueError("Referensi sumber dokumen mengandung data pribadi sensitif dan ditolak.")
    clean_entity = str(entity_id).strip() if entity_id else None
    if clean_entity == "":
        clean_entity = None

    chunks = chunk_document_text(clean_content, chunk_size=chunk_size, overlap=overlap)
    if not chunks:
        raise ValueError("Isi dokumen tidak menghasilkan potongan teks yang valid.")
    for idx, chunk_text in enumerate(chunks, start=1):
        _validate_clean_knowledge_text(
            chunk_text,
            field_label=f"Potongan dokumen ke-{idx}",
            max_len=max(2000, chunk_size + 200),
        )

    doc_id = f"kdoc_{uuid.uuid4().hex[:16]}"
    doc_row = conn.execute(
        """
        INSERT INTO company_knowledge_docs (
            doc_id, company_id, entity_id, title, doc_type, source_ref,
            is_active, created_by, updated_by, created_at, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, TRUE, %s, %s, NOW(), NOW())
        RETURNING doc_id, company_id, entity_id, title, doc_type, source_ref,
                  is_active, created_by, updated_by, created_at, updated_at
        """,
        (doc_id, company_id, clean_entity, clean_title, dtype, clean_source_ref, actor, actor),
    ).fetchone()

    use_pgvector = _has_pgvector_column(conn)
    for idx, chunk_text in enumerate(chunks):
        chunk_id = f"kchk_{uuid.uuid4().hex[:16]}"
        chunk_sha = hashlib.sha256(chunk_text.encode("utf-8")).hexdigest()
        vec = embed_text_deterministic(f"{clean_title}\n{chunk_text}", dim=DEFAULT_EMBEDDING_DIM)
        if use_pgvector:
            conn.execute(
                """
                INSERT INTO company_knowledge_chunks (
                    chunk_id, doc_id, company_id, entity_id, chunk_index,
                    content, content_sha256, embedding_vec, embedding
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s::double precision[], %s::vector)
                """,
                (
                    chunk_id,
                    doc_id,
                    company_id,
                    clean_entity,
                    idx,
                    chunk_text,
                    chunk_sha,
                    vec,
                    _vector_literal(vec),
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO company_knowledge_chunks (
                    chunk_id, doc_id, company_id, entity_id, chunk_index,
                    content, content_sha256, embedding_vec
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s::double precision[])
                """,
                (
                    chunk_id,
                    doc_id,
                    company_id,
                    clean_entity,
                    idx,
                    chunk_text,
                    chunk_sha,
                    vec,
                ),
            )

    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="company_knowledge",
        resource_id=doc_id,
        action="create",
        summary=f"Menambahkan dokumen pengetahuan kategori {dtype} ({len(chunks)} potongan).",
        metadata={
            "doc_type": dtype,
            "entity_id": clean_entity,
            "chunk_count": len(chunks),
            "pgvector_used": use_pgvector,
        },
    )

    doc_payload = dict(doc_row)
    doc_payload["chunk_count"] = len(chunks)
    return {"doc": _format_doc_row(doc_payload), "chunk_count": len(chunks)}


def list_knowledge_docs(
    conn: Any,
    company_id: str,
    *,
    doc_type: str | None = None,
    entity_id: str | None = None,
    include_inactive: bool = False,
) -> list[dict[str, Any]]:
    """Menampilkan daftar dokumen pengetahuan perusahaan beserta jumlah potongan teks."""
    clauses = ["d.company_id = %s"]
    params: list[Any] = [company_id]
    if not include_inactive:
        clauses.append("d.is_active = TRUE")
    if doc_type is not None:
        dtype = str(doc_type).strip()
        if dtype not in VALID_DOC_TYPES:
            raise ValueError("Filter jenis dokumen pengetahuan tidak sah.")
        clauses.append("d.doc_type = %s")
        params.append(dtype)
    if entity_id is not None:
        clean_eid = str(entity_id).strip()
        if clean_eid:
            clauses.append("d.entity_id = %s")
            params.append(clean_eid)

    rows = conn.execute(
        f"""
        SELECT d.doc_id, d.company_id, d.entity_id, d.title, d.doc_type,
               d.source_ref, d.is_active, d.created_by, d.updated_by,
               d.created_at, d.updated_at,
               COUNT(c.chunk_id)::int AS chunk_count
        FROM company_knowledge_docs d
        LEFT JOIN company_knowledge_chunks c ON c.doc_id = d.doc_id
        WHERE {' AND '.join(clauses)}
        GROUP BY d.doc_id
        ORDER BY d.updated_at DESC, d.doc_id DESC
        """,
        tuple(params),
    ).fetchall()
    return [_format_doc_row(dict(r)) for r in rows]


def delete_knowledge_doc(
    conn: Any,
    company_id: str,
    doc_id: str,
    *,
    actor: str = "system",
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    """Menghapus dokumen pengetahuan dan seluruh potongannya secara kaskade beserta jejak audit."""
    row = conn.execute(
        """
        DELETE FROM company_knowledge_docs
        WHERE company_id = %s AND doc_id = %s
        RETURNING doc_id, doc_type
        """,
        (company_id, doc_id),
    ).fetchone()
    if not row:
        raise KeyError("Dokumen pengetahuan tidak ditemukan.")
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="company_knowledge",
        resource_id=doc_id,
        action="delete",
        summary=f"Menghapus dokumen pengetahuan kategori {row['doc_type']}.",
        metadata={"doc_type": str(row["doc_type"])},
    )
    return {"deleted": True, "doc_id": str(doc_id)}


def _cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(float(x) * float(y) for x, y in zip(a, b, strict=True))
    na = math.sqrt(sum(float(x) * float(x) for x in a))
    nb = math.sqrt(sum(float(y) * float(y) for y in b))
    if na <= 0.0 or nb <= 0.0:
        return 0.0
    return dot / (na * nb)


def search_company_knowledge_hybrid(
    conn: Any,
    *,
    company_id: str,
    allowed_entity_ids: Sequence[str],
    query: str,
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """Mencari potongan dokumen Hybrid RAG (FTS + pg_trgm + pgvector RRF) dengan Pre-Retrieval RBAC di SQL."""
    clean_query = str(query or "").strip()
    if not clean_query:
        return []
    limit = max(1, min(int(top_k), 12))
    pool_limit = max(limit * 4, 16)
    safe_entities = sorted({str(e).strip() for e in allowed_entity_ids if str(e).strip()})
    query_vec = embed_text_deterministic(clean_query, dim=DEFAULT_EMBEDDING_DIM)

    # Filter Pre-Retrieval RBAC dijalankan di SQL sebelum perhitungan peringkat leksikal maupun vektor.
    use_trgm = _has_pg_trgm(conn)
    if use_trgm:
        lex_rows = conn.execute(
            """
            SELECT c.chunk_id, c.doc_id, c.entity_id, c.chunk_index, c.content, c.content_sha256,
                   d.title, d.doc_type, d.source_ref,
                   (ts_rank_cd(c.search_tsv, plainto_tsquery('simple', %s))
                    + COALESCE(similarity(c.content, %s), 0.0)) AS lex_score
            FROM company_knowledge_chunks c
            JOIN company_knowledge_docs d ON d.doc_id = c.doc_id
            WHERE c.company_id = %s
              AND d.is_active = TRUE
              AND (c.entity_id IS NULL OR c.entity_id = ANY(%s))
            ORDER BY lex_score DESC, c.chunk_index ASC
            LIMIT %s
            """,
            (clean_query, clean_query, company_id, safe_entities, pool_limit),
        ).fetchall()
    else:
        lex_rows = conn.execute(
            """
            SELECT c.chunk_id, c.doc_id, c.entity_id, c.chunk_index, c.content, c.content_sha256,
                   d.title, d.doc_type, d.source_ref,
                   ts_rank_cd(c.search_tsv, plainto_tsquery('simple', %s)) AS lex_score
            FROM company_knowledge_chunks c
            JOIN company_knowledge_docs d ON d.doc_id = c.doc_id
            WHERE c.company_id = %s
              AND d.is_active = TRUE
              AND (c.entity_id IS NULL OR c.entity_id = ANY(%s))
            ORDER BY lex_score DESC, c.chunk_index ASC
            LIMIT %s
            """,
            (clean_query, company_id, safe_entities, pool_limit),
        ).fetchall()

    use_pgvector = _has_pgvector_column(conn)
    vec_rows: list[dict[str, Any]] = []
    if use_pgvector:
        raw_vec_rows = conn.execute(
            """
            SELECT c.chunk_id, c.doc_id, c.entity_id, c.chunk_index, c.content, c.content_sha256,
                   d.title, d.doc_type, d.source_ref,
                   (1.0 - (c.embedding <=> %s::vector)) AS vec_score
            FROM company_knowledge_chunks c
            JOIN company_knowledge_docs d ON d.doc_id = c.doc_id
            WHERE c.company_id = %s
              AND d.is_active = TRUE
              AND (c.entity_id IS NULL OR c.entity_id = ANY(%s))
              AND c.embedding IS NOT NULL
            ORDER BY c.embedding <=> %s::vector ASC
            LIMIT %s
            """,
            (_vector_literal(query_vec), company_id, safe_entities, _vector_literal(query_vec), pool_limit),
        ).fetchall()
        vec_rows = [dict(r) for r in raw_vec_rows]
    else:
        raw_fallback = conn.execute(
            """
            SELECT c.chunk_id, c.doc_id, c.entity_id, c.chunk_index, c.content, c.content_sha256,
                   c.embedding_vec, d.title, d.doc_type, d.source_ref
            FROM company_knowledge_chunks c
            JOIN company_knowledge_docs d ON d.doc_id = c.doc_id
            WHERE c.company_id = %s
              AND d.is_active = TRUE
              AND (c.entity_id IS NULL OR c.entity_id = ANY(%s))
            LIMIT 200
            """,
            (company_id, safe_entities),
        ).fetchall()
        scored = []
        for r in raw_fallback:
            item = dict(r)
            item["vec_score"] = _cosine_similarity(query_vec, item.get("embedding_vec") or [])
            scored.append(item)
        scored.sort(key=lambda x: x["vec_score"], reverse=True)
        vec_rows = scored[:pool_limit]

    candidates: dict[str, dict[str, Any]] = {}
    lex_ranks: dict[str, int] = {}
    vec_ranks: dict[str, int] = {}

    for rank, raw in enumerate(lex_rows, start=1):
        item = dict(raw)
        cid = str(item["chunk_id"])
        lex_ranks[cid] = rank
        candidates[cid] = item

    for rank, item in enumerate(vec_rows, start=1):
        cid = str(item["chunk_id"])
        vec_ranks[cid] = rank
        if cid not in candidates:
            candidates[cid] = item
        else:
            candidates[cid]["vec_score"] = item.get("vec_score", 0.0)

    fused: list[dict[str, Any]] = []
    for cid, item in candidates.items():
        r_lex = lex_ranks.get(cid)
        r_vec = vec_ranks.get(cid)
        rrf_score = (1.0 / (_RRF_K + r_lex) if r_lex is not None else 0.0) + (
            1.0 / (_RRF_K + r_vec) if r_vec is not None else 0.0
        )
        fused.append(
            {
                "chunk_id": cid,
                "doc_id": str(item["doc_id"]),
                "entity_id": str(item["entity_id"]) if item.get("entity_id") else None,
                "title": str(item["title"]),
                "doc_type": str(item["doc_type"]),
                "source_ref": str(item.get("source_ref") or ""),
                "chunk_index": int(item["chunk_index"]),
                "content": str(item["content"]),
                "content_sha256": str(item["content_sha256"]),
                "rrf_score": round(rrf_score, 6),
                "lex_rank": r_lex,
                "vec_rank": r_vec,
                "retrieval_backend": "pgvector" if use_pgvector else "array_cosine",
            }
        )
    fused.sort(key=lambda x: (-x["rrf_score"], x["chunk_index"], x["doc_id"]))
    return fused[:limit]
