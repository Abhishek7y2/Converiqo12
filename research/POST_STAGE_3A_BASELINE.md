# Post-Stage-3A Independent Baseline Verification

**Date:** 2026-11-26  
**Scope:** Independent read-only reproduction of git state, environment config, Neon DB inventory, migrations/indexes, TypeScript compilation, Vitest suites, and live AI channel status.

---

## 1. Git & Working Tree State
- **Git Status:** `fatal: not a git repository (or any of the parent directories): .git`
- **Implication:** No VCS branch isolation exists in this workspace; all future changes require explicit file-level backups or initializing a local Git repository before major refactors.

## 2. Environment & Provider Configuration (No Secrets Exposed)
- `NODE_ENV=development`
- `EMBEDDING_PROVIDER=gemini`
- `EMBEDDING_DIMENSION=768`
- `RERANKER_PROVIDER=mock` (`COHERE_API_KEY` is `[UNSET]`)
- `ENABLE_OCR_FALLBACK=false`
- `STORAGE_DRIVER=s3` (falls back to `./uploads` because `aws-sdk` is not in `backend/package.json`)

## 3. Live Neon PostgreSQL Inventory & Indexes
- **Documents (`knowledge_documents`):** `INDEXED`: `2`
- **Chunks (`knowledge_chunks`):** `27` chunks — `100%` embedded with `provider: "gemini"`, `model: "gemini-embedding-001"`
- **Applied Migrations (`_prisma_migrations` latest 3):**
  - `0020_knowledge_fts_gin_index` (`2026-11-26T10:00:30.766Z`)
  - `0008_sprint8_knowledge_rag_indexing` (`2026-11-21T10:39:03.093Z`)
  - `0007_sprint7_knowledge_base_ingestion` (`2026-11-21T10:39:02.545Z`)
- **Live Indexes on `knowledge_chunks` (`pg_indexes`):**
  1. `knowledge_chunks_pkey` (`btree (id)`)
  2. `knowledge_chunks_tenantId_documentId_idx` (`btree ("tenantId", "documentId")`)
  3. `knowledge_chunks_tenantId_chunkIndex_idx` (`btree ("tenantId", "chunkIndex")`)
  4. `knowledge_chunks_content_fts_idx` (`gin (to_tsvector('english', content))`)
  5. `knowledge_chunks_embedding_hnsw_idx` (`hnsw (embedding vector_cosine_ops)`)

## 4. Independently Reproduced Build & Test Results
- **`npx tsc --noEmit`:** `TSC_EXIT=0` (0 errors)
- **Vitest Run 1 (`--no-file-parallelism`):** `6 passed (6)`, `102 passed (102)`
  - `tests/crawler.test.ts`: 37 passed
  - `tests/sprint8.test.ts`: 21 passed
  - `tests/sprint7.test.ts`: 29 passed
  - `tests/embedding-adapters.test.ts`: 7 passed
  - `tests/stage2-extractors.test.ts`: 5 passed
  - `tests/stage3a-chunking.test.ts`: 3 passed
- **Vitest Run 2 (`--no-file-parallelism`):** `2 passed (2)`, `22 passed (22)`
  - `tests/rag-retrieval-optimization.test.ts`: 17 passed (`Recall@1/3/5: 100.0%`, `MRR: 1.0000`, `Avg Mock Latency: 505.16 ms`)
  - `tests/observability.test.ts`: 5 passed
- **Grand Total:** **8 test files, 124 / 124 tests passed**.

## 5. Stage 1–3A Implementation Status
- **Stage 1:** Verified present (`lexical.search.ts` zero-hit fix, `knowledge.service.ts` `inputType: 'query'` + `tags` + `metricsService.recordVectorSearch`, `crawler.service.ts` sitemap/atomic claim/lease fixes, `storage.adapter.ts` `path.sep` check, `safe-fetcher.ts` UTF-8 bytes, `0020` GIN + HNSW indexes).
- **Stage 2:** Verified present (`table-normalizer.ts`, `docx.extractor.ts`, `ocr.adapter.ts`, `pdf.extractor.ts`), with `ENABLE_OCR_FALLBACK=false` safe default.
- **Stage 3A:** Verified present (`tokenizer.ts` via `js-tiktoken`, `prose.chunker.ts` ancestor heading stack `H1 > H2 > H3`, `context.assembly.ts` BPE token counting, `knowledge.service.ts` rerank window `Math.max(25, limit)`, `docx.extractor.ts` table deduplication).
- **Live AI Channels:** **Unchanged — all live conversational channels still bypass RAG.**
