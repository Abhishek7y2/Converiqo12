# 06 — RAG & Knowledge Engine Audit

## 1. Ingestion & Indexing Pipeline
- **Upload & Validation:** `KnowledgeController.uploadDocument` (`knowledge.controller.ts:16-86`) -> `KnowledgeService.uploadDocument` (`knowledge.service.ts:128-236`). Enforces 20 MB limit, magic-byte sniffing (`sniffAndValidateFormat`, `extractors/index.ts:21-77`), SHA-256 tenant dedupe.
- **Extractors & OCR:** `PdfExtractor` (`pdf-parse` + optional `GeminiVisionOcrAdapter`, `ENABLE_OCR_FALLBACK=false` by default), `DocxExtractor` (`mammoth` + `table-normalizer.ts`, 50 MB decompression guard), `CsvExtractor` (RFC-4180), `TextExtractor`.
- **Chunking:** `ProseChunker` (`160` tokens / `640` chars, `25` overlap, `[Heading: ...]` prefix) and `CsvChunker` (`500` tokens, header-preserved).
- **Embeddings:** `GeminiEmbeddingAdapter` (`gemini-embedding-001`, `768-d`, `:embedContent` with concurrency `3` and 4 retries on `429`/`5xx`).
- **Async Worker:** `KnowledgeIndexWorker` polls every `1000 ms` using `FOR UPDATE SKIP LOCKED`, 5-min lease renewed every `100 s`, max 5 attempts.

## 2. Retrieval, Caching & Context Assembly
- **Hybrid Retrieval:** `Promise.all` runs Dense (`MemoryVectorCache` -> `PgVectorStore` HNSW `vector_cosine_ops` or `QdrantVectorStore`) + Lexical (`LexicalSearchService` Postgres `to_tsvector` GIN + `ILIKE` boost).
- **Fusion & Reranking:** `reciprocalRankFusion` (`k=60`). `RERANKER_PROVIDER` defaults to `'mock'` (`MockRerankerAdapter`); `CohereRerankerAdapter` is optional.
- **512 MB RAM Cache (`memory-vector-cache.ts`):** `50,000` chunks/tenant, `512 MB` global cap, `20` tenants LRU, `Float32Array` normalized dot-product (`1.08 ms` live). Invalidated by `invalidateTenantSearchCache(tenantId)` on upload/re-index/delete.
- **Small-KB CAG (`getSmallKbForCag`):** Preloads bound docs `<= 4,000` tokens directly into `<evidence_set>` (`0.33 ms` live), skipping embedding & vector search.

## 3. Critical RAG Findings
- **Finding RAG-01 (HIGH — Qdrant + MemoryVectorCache Conflict):** `QdrantVectorStore` stores text-only rows in Postgres without embeddings. `MemoryVectorCache.loadTenantFromPostgres` caches `[]` for Qdrant tenants, breaking `getSmallKbForCag` and causing `getSiblingChunksFromMemory` to return `[]` instead of `null` (skipping Prisma sibling lookup).
- **Finding RAG-02 (MEDIUM — Speculative Pre-Fetch Gaps):** `AbortController` in `twilio-stream.gateway.ts:1036` is never passed to `prepareVoiceTurnContext`, and speculative hits lack `buildVoicePersonaInstructions` (`hurry` / style rules).
- **Finding RAG-03 (MEDIUM — Streaming `[ID:n]` Leakage):** `prepareVoiceTurnContext` instructs the LLM to output `[ID:n]` when evidence exists, and the streaming TTS path does not call `stripCitationsForTts` before speaking.
- **Finding RAG-04 (LOW — `generateEmbedding` Options):** `GeminiEmbeddingAdapter.generateEmbedding` ignores `{ inputType: 'query' }`.
