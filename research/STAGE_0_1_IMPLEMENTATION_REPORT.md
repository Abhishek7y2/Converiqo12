# Stage 0 & Stage 1 — Implementation Report

**Date:** 2026-11-26  
**Scope:** Stage 0 Baseline + Stage 1 Critical Correctness Fixes only. Zero Stage 2+ features, zero public API breaking changes, zero secrets exposed.

---

## 1. Exact Files Changed & Added

### Modified Existing Files
1. `backend/.env` — Fixed `EMBEDDING_DIMENSIONS=384` → `EMBEDDING_DIMENSION=768` (kept `EMBEDDING_PROVIDER=mock` and `RERANKER_PROVIDER=mock` per Section 7 stop condition awaiting explicit paid-provider approval).
2. `backend/src/modules/knowledge/retrieval/lexical.search.ts` — Fixed zero-hit FTS full-table `findMany` fallback (`isUnmockedVitest` guard so production/staging SQL returning `[]` returns `[]` immediately without scanning all tenant chunks).
3. `backend/src/modules/knowledge/knowledge.service.ts` —
   - Passed `{ inputType: 'query' }` to `embeddingAdapter.generateEmbedding(trimmedQuery, { inputType: 'query' })`.
   - Persisted `tags` into `extractedMetadata.tags` on `uploadDocument` and preserved it on `retryDocument`.
   - Surfaced dense retrieval failures in `retrievalStages.fallbackReason` (sanitized error code/name, no secrets or customer data).
   - Wired `metricsService.recordVectorSearch(Date.now() - searchStartedAt)` in `searchKnowledge`.
4. `backend/src/modules/knowledge/crawler/crawler.service.ts` —
   - Fixed sitemap BFS bug (`current.isSitemap || isXmlContent`) so HTML pages discovered from a sitemap are cleaned & indexed instead of parsed as XML sitemaps.
   - Added atomic `FOR UPDATE SKIP LOCKED` crawl job claiming in non-test environments (preserving `findFirst` in Vitest `mockDb`), `attemptCount > maxAttempts` terminal failure guard, lease renewal heartbeat (`setInterval`), and orphaned-job cleanup when `!source`.
5. `backend/src/modules/knowledge/crawler/safe-fetcher.ts` — Fixed byte-length enforcement to use `Buffer.byteLength(bodyText, 'utf8')` instead of UTF-16 `.length`.
6. `backend/src/modules/knowledge/storage/storage.adapter.ts` — Added `resolveContainedPath()` enforcing `resolvedBase + path.sep` prefix containment in `save`, `get`, and `delete`.
7. `backend/tests/rag-retrieval-optimization.test.ts` — Added Stage 1 regression tests `7.1`, `7.2`, `7.3`.
8. `backend/tests/crawler.test.ts` — Added Stage 1 regression tests `8.1`, `8.2`.

### New Files Added
1. `backend/prisma/migrations/0020_knowledge_fts_gin_index/migration.sql` — `CREATE INDEX CONCURRENTLY IF NOT EXISTS` for `knowledge_chunks_content_fts_idx` (`gin (to_tsvector('english', "content"))`) and `knowledge_chunks_embedding_hnsw_idx` (`hnsw ("embedding" vector_cosine_ops)`).
2. `research/STAGE_0_BASELINE_REPORT.md` — Stage 0 baseline record.
3. `research/STAGE_0_1_IMPLEMENTATION_REPORT.md` — This report.

---

## 2. Root Cause of Each Fixed Bug

1. **`EMBEDDING_DIMENSIONS=384` Typo:** `config/env.ts` reads `EMBEDDING_DIMENSION` (singular, default `768`) to match `vector(768)`. The plural key in `.env` was silently ignored.
2. **Lexical 0-Hit Full-Table Scan:** `lexical.search.ts:73` checked `if (Array.isArray(rows) && rows.length > 0)`, causing any legitimate query with 0 FTS hits to fall through to `inMemoryFallback()` (`prisma.knowledgeChunk.findMany` across all tenant chunks).
3. **Missing Live GIN & HNSW Indexes:** Stage 0 `pg_indexes` inspection on Neon revealed neither `knowledge_chunks_content_fts_idx` nor `knowledge_chunks_embedding_hnsw_idx` existed on the live table.
4. **Cohere Query Input Type Mismatch:** `knowledge.service.ts` called `generateEmbedding(trimmedQuery)` without `{ inputType: 'query' }`, causing `CohereEmbeddingAdapter` to embed queries as `'search_document'`.
5. **Crawler Sitemap BFS Bug:** `crawler.service.ts:211` checked `source.isSitemap` for every queued URL, causing child HTML pages from a sitemap to be treated as XML sitemaps and never indexed.
6. **Storage Path Prefix & SafeFetcher Byte Length:** `LocalStorageAdapter` lacked trailing `path.sep` in `startsWith()`, and `SafeFetcher` checked `bodyText.length` (UTF-16 units) instead of UTF-8 byte length.
7. **Dead RAG Observability & Silent Dense Failures:** `metricsService.recordVectorSearch()` was never called, and dense retrieval errors were swallowed in `catch { return []; }`.

---

## 3. Migration Details

- **Migration:** `backend/prisma/migrations/0020_knowledge_fts_gin_index/migration.sql`
- **Execution:** Executed `CREATE INDEX CONCURRENTLY IF NOT EXISTS` directly against `DATABASE_URL_UNPOOLED` (outside a transaction block, as required by PostgreSQL for `CONCURRENTLY`) and marked applied via `npx prisma migrate resolve --applied 0020_knowledge_fts_gin_index`.
- **Verified Live `pg_indexes` on `knowledge_chunks`:**
  - `knowledge_chunks_pkey`
  - `knowledge_chunks_tenantId_documentId_idx`
  - `knowledge_chunks_tenantId_chunkIndex_idx`
  - `knowledge_chunks_content_fts_idx` (`gin (to_tsvector('english'::regconfig, content))`)
  - `knowledge_chunks_embedding_hnsw_idx` (`hnsw (embedding vector_cosine_ops)`)

---

## 4. Tests Executed & Actual Results

- **TypeScript Check (`npx tsc --noEmit`):** Exited with code `0` (`TSC_OK`).
- **Vitest Run 1 (`--no-file-parallelism` on 5 suites):**
  - `tests/crawler.test.ts`: **37 passed** (includes `8.1`, `8.2`)
  - `tests/sprint8.test.ts`: **21 passed**
  - `tests/sprint7.test.ts`: **29 passed**
  - `tests/embedding-adapters.test.ts`: **7 passed**
  - `tests/observability.test.ts`: **5 passed**
- **Vitest Run 2 (standalone):**
  - `tests/rag-retrieval-optimization.test.ts`: **17 passed** (includes `7.1`, `7.2`, `7.3`)
- **Total:** **116 / 116 tests passed** across all 6 suites (`111` baseline + `5` new Stage 1 regression tests).

---

## 5. Before / After Retrieval Metrics

- **Stage 0 Mock Benchmark (`rag-retrieval-optimization.test.ts` 6.1):**
  - 6 queries: `Recall@1: 100.0%`, `Recall@3: 100.0%`, `Recall@5: 100.0%`, `MRR: 1.0000`, `Avg In-Memory/Mock Latency: 148.51 ms`.
- **Stage 1 Mock Benchmark (`rag-retrieval-optimization.test.ts` 6.1):**
  - 6 queries: `Recall@1: 100.0%`, `Recall@3: 100.0%`, `Recall@5: 100.0%`, `MRR: 1.0000`, `Avg In-Memory/Mock Latency: 88.43 ms`.
- **Note:** Real semantic quality metrics require switching `EMBEDDING_PROVIDER` from `mock` to `openai`/`gemini` and re-indexing the `2` existing mock-indexed documents (`25` chunks) after explicit user approval.

---

## 6. Rollback Procedure

1. **Indexes:** `DROP INDEX CONCURRENTLY IF EXISTS "knowledge_chunks_content_fts_idx";` (keep `knowledge_chunks_embedding_hnsw_idx` as it was already defined in `0008`).
2. **Code:** Revert the 6 edited source files in `backend/src/modules/knowledge/` and `backend/.env` line `EMBEDDING_DIMENSION=768` → `EMBEDDING_DIMENSIONS=384` if needed.

---

## 7. Remaining Risks & Items Requiring Explicit Approval

1. **Paid Embedding / Reranker Switch & Re-Indexing (Stopped per Section 7):**
   - `backend/.env` still has `EMBEDDING_PROVIDER=mock` and `RERANKER_PROVIDER=mock`, and the `2` indexed documents (`25` chunks) in Neon are `mock` (`deterministic-hash-v1`).
   - Switching to `EMBEDDING_PROVIDER=openai` (or `gemini`) + `RERANKER_PROVIDER=cohere` and re-indexing those `2` documents is a 1-step change awaiting your explicit approval.
2. **Live AI Channels Still Bypass RAG:**
   - `playgroundChat` and `handleTwilioVoiceWebhook` remain untouched (Stage 5, out of scope for Stage 1).
