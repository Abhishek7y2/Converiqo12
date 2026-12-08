# 10 — Executive Recommendation

---

## 1. Strategic Verdict

Converiqo Enterprise already has a **well-structured, native TypeScript RAG foundation** (`backend/src/modules/knowledge/`) with durable `FOR UPDATE SKIP LOCKED` indexing, `pgvector` HNSW search, RRF fusion, Cohere reranking, and SSRF-hardened web crawling.

**Do NOT rewrite this in Python, LangChain, or Qdrant.**  
The core problem today is **not** that the RAG foundation is weak — it is that:
1. **All live AI channels (`playgroundChat`, Twilio Voice, WhatsApp, Inbox) completely bypass the RAG pipeline.**
2. **Mock embeddings (`EMBEDDING_PROVIDER=mock`) and a few P0 bugs** (missing GIN FTS index, 0-hit full-table fallback, sitemap BFS bug, missing `inputType: 'query'`) prevent the existing pipeline from delivering real value.

---

## 2. What to Implement First (Highest ROI)

1. **Immediate (Stage 1 — 3–4 days):**
   - Switch `.env` from `mock` to `openai`/`gemini` embeddings (`EMBEDDING_DIMENSION=768`) + `cohere` reranker.
   - Add the PostgreSQL **GIN FTS + `pg_trgm` index** and remove the `inMemoryFallback` full-table `findMany` on 0-hit queries.
   - Fix the `crawler.service.ts` sitemap BFS bug and `searchKnowledge` `inputType: 'query'`.
2. **Next (Stage 5 + Stage 6 — 1.5–2 weeks):**
   - Build the shared **`KnowledgeOrchestrator`** with strict **Static KB vs. Dynamic Transactional** routing, `EvidenceRegistry` (`[ID:n]` citations), and anti-prompt-injection `<evidence>` framing.
   - Wire `playgroundChat` and `handleTwilioVoiceWebhook` into `KnowledgeOrchestrator` so live users actually get grounded KB answers.
3. **Then (Stages 2, 3, 4, 7, 8 — Incremental):**
   - Add per-page PDF OCR fallback, DOCX table normalization, `js-tiktoken` + hierarchical parent-child chunks, Hinglish/Hindi query normalization, automated golden-dataset evaluation, and fail-closed `QueryScope` document ACLs.

---

## 3. What NOT to Implement (Avoid Over-Engineering)

| Rejected Idea | Why Not |
| :--- | :--- |
| **Installing LangChain.js / LlamaIndex / Haystack / RAGFlow** | Adds heavy framework lock-in, opaque abstractions, and Python/Go operational overhead when Converiqo already has clean TypeScript adapters. |
| **Migrating to Qdrant / Pinecone** | Neon `pgvector` HNSW + PostgreSQL `GIN` FTS already gives transactional consistency, single-DB `tenantId` + ACL joins, and zero extra infra cost. |
| **Full Multi-Agent Graph Frameworks (`LangGraph` / CrewAI) for Simple Voice Turns** | Voice latency budget (`< 1.2s`) cannot afford multi-hop LLM planning loops on every turn. Use fast single-pass classification (`STATIC_KB` / `DYNAMIC_TXN` / `HYBRID`) + bounded 1–2 tool calls. |
| **Semantic Chunking on Every File by Default** | Embedding every sentence window during ingestion is slow and costly; reserve it only for long unstructured prose without headings. |

---

## 4. Next Step

All 10 research deliverables are complete in `research/` with zero modifications to production code, database schemas, or `.env`.

**Please review this plan and confirm if you approve starting Stage 1 (Critical Correctness & Infrastructure Fixes).**
