# 09 — File-Level Implementation Plan

> Exact existing files to modify, new files to add, and dead config/files to clean up — **for approval before execution**.

---

## 1. Existing Files to Modify

| File Path | Planned Change | Reason / Stage |
| :--- | :--- | :--- |
| `backend/.env` & `backend/.env.example` | Switch `EMBEDDING_PROVIDER=openai` (or `gemini`), fix `EMBEDDING_DIMENSION=768`, set `RERANKER_PROVIDER=cohere`, set `STORAGE_DRIVER=local` (or configure S3 v3), remove `QDRANT_*` | Stage 1.1 — Enable real semantic embeddings & reranking |
| `backend/src/config/env.ts` | Remove unused `QDRANT_*` schema fields; add `ENABLE_OCR_FALLBACK`, `USE_UNIFIED_ORCHESTRATOR` flags | Stage 1.1, 2.1, 5.1 |
| `backend/src/modules/knowledge/knowledge.service.ts` | Pass `{ inputType: 'query' }` to `generateEmbedding`; surface dense `fallbackReason`; persist `tags`; support weighted RRF & `LostInTheMiddleRanker`; wire `MetricsService.recordVectorSearch` | Stage 1.2, 1.3, 4.1, 7.1 |
| `backend/src/modules/knowledge/retrieval/lexical.search.ts` | Remove full-table `findMany` fallback on 0 FTS hits; use `to_tsvector('simple', ...)` + `pg_trgm`; enforce `QueryScope` | Stage 1.2, 4.1, 8.1 |
| `backend/src/modules/knowledge/retrieval/rrf.fusion.ts` | Add configurable `denseWeight` and `lexicalWeight` | Stage 4.1 |
| `backend/src/modules/knowledge/retrieval/context.assembly.ts` | Use `js-tiktoken` token counter; add `parentChunkId` auto-merge logic | Stage 3.1 |
| `backend/src/modules/knowledge/crawler/crawler.service.ts` | Fix `source.isSitemap` BFS bug (`line 211`); use `FOR UPDATE SKIP LOCKED` + lease heartbeat; remove silent empty `catch {}` blocks; handle checksum collisions | Stage 1.3 |
| `backend/src/modules/knowledge/crawler/safe-fetcher.ts` | Check `Buffer.byteLength(bodyText, 'utf8')` instead of `.length` | Stage 1.3 |
| `backend/src/modules/knowledge/storage/storage.adapter.ts` | Fix `path.sep` prefix check in `LocalStorageAdapter`; migrate `S3StorageAdapter` to `@aws-sdk/client-s3` (v3) | Stage 1.3, 8.1 |
| `backend/src/modules/knowledge/extractors/pdf.extractor.ts` & `docx.extractor.ts` | Add per-page OCR fallback on low-text/garbled PDF pages; add DOCX HTML table extraction + 2D grid normalizer | Stage 2.1 |
| `backend/src/modules/knowledge/chunking/prose.chunker.ts` | Add `js-tiktoken` sizing, ancestor heading path (`H1 > H2 > H3`), and hierarchical parent-child emission | Stage 3.1 |
| `backend/src/modules/knowledge/embeddings/embedding.factory.ts` | Implement `voyage` case or remove from type union | Stage 1.1 |
| `backend/src/modules/knowledge/vector-store/pgvector.store.ts` | Integrate `QueryScope` ACL SQL filters & `parentChunkId` / `chunkLevel` persistence | Stage 3.1, 8.1 |
| `backend/src/modules/voice/agent.controller.ts` & `agent.service.ts` | Route `playgroundChat`, `handleTwilioVoiceWebhook`, and `assembleContext` through `KnowledgeOrchestrator` | Stage 5.1 |
| `backend/src/modules/observability/metrics.service.ts` | Wire `recordVectorSearch` and add RAG stage/token/cost metrics | Stage 7.1 |

---

## 2. New Files to Create

| File Path | Purpose | Stage |
| :--- | :--- | :--- |
| `backend/prisma/migrations/0020_knowledge_fts_gin_index/migration.sql` | Add `pg_trgm` & GIN index on `to_tsvector('simple', content)` | Stage 1.2 |
| `backend/prisma/migrations/0021_hierarchical_chunks_and_versioning/migration.sql` | Add `parentChunkId`, `chunkLevel`, `embeddingVersion`, `accessScope`, `allowedRoles`, `tags` | Stage 3.1 / 8.1 |
| `backend/src/modules/knowledge/extractors/table-normalizer.ts` | 2D table grid normalization (`colspan`/`rowspan`) | Stage 2.1 |
| `backend/src/modules/knowledge/extractors/ocr.adapter.ts` | Vision-based per-page OCR adapter | Stage 2.1 |
| `backend/src/modules/knowledge/chunking/tokenizer.ts` | `js-tiktoken` wrapper | Stage 3.1 |
| `backend/src/modules/knowledge/retrieval/query-rewriter.ts` | Coreference + Hindi/Hinglish query normalization | Stage 4.1 |
| `backend/src/modules/knowledge/retrieval/lost-in-the-middle.ranker.ts` | Context edge-placement reorderer | Stage 4.1 |
| `backend/src/modules/knowledge/security/query-scope.ts` | Fail-closed SQL tenant + ACL scope builder | Stage 8.1 |
| `backend/src/modules/knowledge/security/pii-redactor.ts` | Configurable PII masking before external LLM/embedding calls | Stage 8.1 |
| `backend/src/modules/ai-orchestrator/orchestrator.service.ts` | Shared `KnowledgeOrchestrator` for all channels | Stage 5.1 |
| `backend/src/modules/ai-orchestrator/query-classifier.ts` | `STATIC_KB` / `DYNAMIC_TXN` / `HYBRID` / `CHITCHAT` router | Stage 5.1 |
| `backend/src/modules/ai-orchestrator/dynamic-tools.registry.ts` | Scoped CRM/Order/Booking tool executor | Stage 5.1 |
| `backend/src/modules/ai-orchestrator/evidence-registry.ts` | `[ID:n]` handle assignment & `sha256` dedup | Stage 6.1 |
| `backend/src/modules/ai-orchestrator/citation-validator.ts` | Post-generation `[ID:n]` verification & TTS stripping | Stage 6.1 |
| `backend/tests/eval/rag-eval.runner.ts` & `golden-dataset.json` | Automated 11-category RAG evaluation suite | Stage 7.1 |

---

## 3. Files / Config to Deprecate or Remove

| Item | Action | Reason |
| :--- | :--- | :--- |
| `backend/src/env.ts` | Remove after migrating any remaining imports to `backend/src/config/env.ts` | Duplicate env parser with stale schema subset |
| `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION_NAME` in `.env` | Remove | Dead config; `pgvector` is the approved vector store |
