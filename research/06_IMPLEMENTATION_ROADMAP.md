# 06 — Phased Implementation Roadmap (Stages 1–8)

> **Status:** Proposed Plan — **Awaiting User Approval** before any code, migration, or dependency changes.

---

## Stage 1: Critical Correctness & Infrastructure Fixes (Week 1)

### Task 1.1: Fix `.env` Embedding/Reranker Config & Clean Dead Qdrant/S3 Config
- **Business Value:** Upgrades RAG from random hash-mock vectors to real semantic search immediately.
- **Technical Objective:** Set `EMBEDDING_PROVIDER=openai` (or `gemini`), fix `EMBEDDING_DIMENSION=768` (singular), enable `RERANKER_PROVIDER=cohere`, set `STORAGE_DRIVER=local` (or install `@aws-sdk/client-s3`), and remove unused `QDRANT_*` vars.
- **Existing Files Affected:** `backend/.env` (and `backend/.env.example`), `backend/src/config/env.ts`, `backend/src/env.ts` (deprecate duplicate), `backend/src/modules/knowledge/storage/storage.adapter.ts`.
- **New Files Required:** None.
- **Dependencies:** Existing `OPENAI_API_KEY` / `GEMINI_API_KEY` / `COHERE_API_KEY` (already provisioned).
- **Database Migration Requirements:** None (requires re-indexing existing mock-indexed `knowledge_documents`).
- **API Changes:** None.
- **Testing Requirements:** Verify `embedding.factory.ts` resolves `OpenAIEmbeddingAdapter(768)` and `CohereRerankerAdapter`; run `backend/tests/sprint8.test.ts` & `rag-retrieval-optimization.test.ts`.
- **Rollback Plan:** Revert `EMBEDDING_PROVIDER=mock` and `RERANKER_PROVIDER=mock` in `.env`.
- **Acceptance Criteria:** Real semantic queries return relevant chunks with cosine similarity `> 0.35`; `MockEmbeddingAdapter` is unused in dev/prod.
- **Estimated Complexity:** Low (0.5 day).

### Task 1.2: Add PostgreSQL GIN FTS & Trigram Indexes + Fix `LexicalSearchService` 0-Hit Bug
- **Business Value:** Prevents full-table `findMany` OOM/latency spikes on zero-hit lexical queries and makes FTS scalable beyond 100k chunks.
- **Technical Objective:** Add `GIN (to_tsvector('simple', "content"))` and `pg_trgm` GIN index on `knowledge_chunks`; remove `inMemoryFallback` trigger on legitimate 0-row SQL FTS results; pass `{ inputType: 'query' }` in `searchKnowledge`; surface dense errors in `retrievalStages.fallbackReason`.
- **Existing Files Affected:** `backend/src/modules/knowledge/retrieval/lexical.search.ts`, `backend/src/modules/knowledge/knowledge.service.ts`.
- **New Files Required:** `backend/prisma/migrations/0020_knowledge_fts_gin_index/migration.sql`.
- **Dependencies:** PostgreSQL `pg_trgm` extension (standard on Neon Postgres).
- **Database Migration Requirements:** `CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE INDEX CONCURRENTLY ...` on `knowledge_chunks`.
- **API Changes:** None (`retrievalStages` already supports `fallbackReason`).
- **Testing Requirements:** Vitest unit test verifying 0-hit FTS does NOT call `prisma.knowledgeChunk.findMany`; Neon `EXPLAIN ANALYZE` confirming GIN Index Scan.
- **Rollback Plan:** `DROP INDEX` migration + revert `lexical.search.ts`.
- **Acceptance Criteria:** Zero-hit FTS queries complete in `< 15 ms` without calling `findMany`.
- **Estimated Complexity:** Low (1 day).

### Task 1.3: Fix Crawler Sitemap BFS Bug, Atomic Job Claiming, & `tags` Persistence
- **Business Value:** Fixes silent indexing failure on XML sitemaps, prevents duplicate crawls across workers, and persists document `tags`.
- **Technical Objective:** Fix `crawler.service.ts:211` (`isSitemap` check only on root sitemap URL or `.xml` content-type, not discovered HTML pages); switch `processNextCrawlJob` to `FOR UPDATE SKIP LOCKED` + lease renewal; persist `tags` in `uploadDocument`; fix `SafeFetcher` `Buffer.byteLength` and `LocalStorageAdapter` `path.sep` check.
- **Existing Files Affected:** `backend/src/modules/knowledge/crawler/crawler.service.ts`, `safe-fetcher.ts`, `storage/storage.adapter.ts`, `knowledge.service.ts`.
- **New Files Required:** Optional migration if `tags String[]` column is added to `knowledge_documents` (or store in `extractedMetadata.tags`).
- **Dependencies:** None.
- **Database Migration Requirements:** Optional `ALTER TABLE knowledge_documents ADD COLUMN tags TEXT[] DEFAULT '{}'`.
- **API Changes:** `tags` returned in `listDocuments` and `getDocumentById`.
- **Testing Requirements:** Update `crawler.test.ts` with sitemap-with-HTML-pages test and concurrent worker claim test; update `sprint7.test.ts` for `tags`.
- **Rollback Plan:** Revert service file changes.
- **Acceptance Criteria:** Crawling a `sitemap.xml` indexes all child HTML pages as `INDEXED` documents; `tags` round-trip through upload and list APIs.
- **Estimated Complexity:** Medium (2 days).

---

## Stage 2: Document Parsing & Ingestion Improvements (Week 2)

### Task 2.1: Structured Table Extraction (DOCX & PDF) + Per-Page OCR Fallback
- **Business Value:** Unlocks accurate RAG on pricing sheets, rate cards, scanned PDFs, and enterprise manuals.
- **Technical Objective:** Use `mammoth.convertToHtml` + 2D grid table normalizer (RAGFlow `BuildTableData` pattern) for DOCX tables; detect low-text/garbled PDF pages (`chars/page < 50`) in `PdfExtractor` and route only dirty pages to an OCR adapter (Gemini Vision / Sarvam Vision).
- **Existing Files Affected:** `backend/src/modules/knowledge/extractors/pdf.extractor.ts`, `docx.extractor.ts`, `types.ts`.
- **New Files Required:** `backend/src/modules/knowledge/extractors/table-normalizer.ts`, `backend/src/modules/knowledge/extractors/ocr.adapter.ts`.
- **Dependencies:** Existing Gemini/Sarvam API keys (no heavy native binary required if using vision API, or optional `tesseract.js`).
- **Database Migration Requirements:** None.
- **API Changes:** None (`extractedMetadata.sections[].tables` already exists).
- **Testing Requirements:** Fixture tests with scanned PDF, multi-column PDF, and DOCX with merged-cell tables.
- **Rollback Plan:** Feature flag `ENABLE_OCR_FALLBACK=false` in `env.ts`.
- **Acceptance Criteria:** Scanned PDFs yield `> 90%` readable text; DOCX tables preserve header-to-cell mapping in chunks.
- **Estimated Complexity:** Medium–High (4 days).

---

## Stage 3: Chunking & Embedding Improvements (Week 3)

### Task 3.1: Accurate Token Counting (`js-tiktoken`), Ancestor Heading Paths & Hierarchical Parent-Child Chunks
- **Business Value:** Fixes Hindi/Hinglish token budget overflows and improves multi-sentence context recall.
- **Technical Objective:** Replace `chars / 4` with `js-tiktoken`; build stack-tracked `H1 > H2 > H3` ancestor heading paths in `ProseChunker`; add `parentChunkId` & `chunkLevel` to `knowledge_chunks` (leaf chunks indexed, auto-merged to parent when `> 50%` sibling leaves match); align reranker candidate cap with `limit`.
- **Existing Files Affected:** `backend/src/modules/knowledge/chunking/prose.chunker.ts`, `retrieval/context.assembly.ts`, `knowledge.service.ts`.
- **New Files Required:** `backend/src/modules/knowledge/chunking/tokenizer.ts`, `backend/prisma/migrations/0021_hierarchical_chunks_and_versioning/migration.sql`.
- **Dependencies:** `js-tiktoken` (MIT, pure JS/TS).
- **Database Migration Requirements:** Add `parentChunkId`, `chunkLevel`, `embeddingVersion`, `accessScope`, `allowedRoles`, `tags` to `knowledge_chunks` / `knowledge_documents`.
- **API Changes:** Optional `useParentAutoMerge` flag in `SearchKnowledgeSchema`.
- **Testing Requirements:** Multilingual token budget tests + `AutoMerging` unit tests in `rag-retrieval-optimization.test.ts`.
- **Rollback Plan:** Set `chunkLevel = 0` default; disable `autoMerge` flag.
- **Acceptance Criteria:** Token budgets are exact across English/Hindi; hierarchical chunks improve Recall@5 on multi-paragraph queries.
- **Estimated Complexity:** Medium (3–4 days).

---

## Stage 4: Advanced Retrieval & Reranking (Week 4)

### Task 4.1: Weighted RRF, Multilingual/Hinglish Query Normalization & `LostInTheMiddleRanker`
- **Business Value:** Dramatically improves retrieval on Hindi/Hinglish queries and reduces LLM "lost in the middle" misses.
- **Technical Objective:** Add `denseWeight` / `lexicalWeight` to `rrf.fusion.ts`; implement `QueryRewriter` (coreference resolution + Hinglish-to-English dual query expansion); add `LostInTheMiddleRanker` before `ContextAssemblyService`; add metadata pre-filters (`tags`, `language`, `updatedAfter`).
- **Existing Files Affected:** `backend/src/modules/knowledge/retrieval/rrf.fusion.ts`, `context.assembly.ts`, `vector-store/pgvector.store.ts`, `retrieval/lexical.search.ts`, `knowledge.schema.ts`.
- **New Files Required:** `backend/src/modules/knowledge/retrieval/query-rewriter.ts`, `backend/src/modules/knowledge/retrieval/lost-in-the-middle.ranker.ts`.
- **Dependencies:** None (uses existing Groq/Gemini LLM adapter).
- **Database Migration Requirements:** Add `language` & `tags` indexes on `knowledge_documents`.
- **API Changes:** Optional `tags`, `language`, `enableQueryRewrite` in `SearchKnowledgeSchema`.
- **Testing Requirements:** Hindi/Hinglish retrieval benchmark + `LostInTheMiddleRanker` unit tests.
- **Rollback Plan:** `enableQueryRewrite=false` default fallback.
- **Acceptance Criteria:** +15% Recall@5 on Hinglish test set; zero regression on English exact-match SKU queries.
- **Estimated Complexity:** Medium (3–4 days).

---

## Stage 5: Unified `KnowledgeOrchestrator` Integration (Weeks 5–6)

### Task 5.1: Build `KnowledgeOrchestrator` & Wire Voice Playground, Twilio, Web Chat, and WhatsApp AI
- **Business Value:** Eliminates RAG bypass across all live AI channels; enforces Static vs. Dynamic data separation.
- **Technical Objective:** Create `ai-orchestrator/` module implementing Query Classification (`STATIC_KB | DYNAMIC_TXN | HYBRID | CHITCHAT`), Static RAG leg, Authorized Dynamic CRM/Order Tool leg, and Grounded Generation. Refactor `playgroundChat`, `handleTwilioVoiceWebhook`, and `VoiceAgentService.assembleContext` to call `KnowledgeOrchestrator.respond()`.
- **Existing Files Affected:** `backend/src/modules/voice/agent.controller.ts`, `agent.service.ts`, `human-like-instructions.ts`, `backend/src/modules/whatsapp/whatsapp-webhook.service.ts` (opt-in auto-reply hook).
- **New Files Required:** `backend/src/modules/ai-orchestrator/orchestrator.service.ts`, `query-classifier.ts`, `dynamic-tools.registry.ts`, `orchestrator.types.ts`.
- **Dependencies:** Stages 1–4.
- **Database Migration Requirements:** Optional `ai_turn_traces` table for auditability.
- **API Changes:** `playgroundChat` returns optional `citations[]` and `ragRunId` alongside `reply`.
- **Testing Requirements:** Channel integration tests verifying Voice & Playground never bypass RAG when `knowledgeDocsJson` / tenant KB exists, and dynamic order queries route to tools instead of hallucinating.
- **Rollback Plan:** Feature flag `USE_UNIFIED_ORCHESTRATOR=false` per tenant/channel.
- **Acceptance Criteria:** 100% of active AI channels use `KnowledgeOrchestrator`; zero ungrounded answers on KB-covered topics.
- **Estimated Complexity:** High (5–7 days).

---

## Stage 6: Grounded Responses & Citations (Week 7)

### Task 6.1: `EvidenceRegistry`, `[ID:n]` Citations & Anti-Prompt-Injection Prompt Contract
- **Business Value:** Makes AI answers auditable with clickable document/page citations and blocks indirect prompt injection from uploaded files/crawled websites.
- **Technical Objective:** Port RAGFlow's `EvidenceRegistry` (`[ID:n]` + `sha256` snippet dedup), wrap chunks in `<evidence>` XML tags with strict grounding/abstention prompt rules, and validate `[ID:n]` markers post-generation.
- **Existing Files Affected:** `backend/src/modules/ai-orchestrator/`, `backend/src/modules/voice/prompt-binder.ts`, `src/app/voice/playground/page.tsx` (render citations).
- **New Files Required:** `backend/src/modules/ai-orchestrator/evidence-registry.ts`, `citation-validator.ts`.
- **Dependencies:** Stage 5.
- **Database Migration Requirements:** None.
- **API Changes:** Add `citations: Array<{ id, documentId, fileName, pageNumber, heading, snippet }>` to orchestrator response.
- **Testing Requirements:** Prompt-injection test suite + citation accuracy tests (`[ID:n]` resolves 100% to served chunks).
- **Rollback Plan:** Strip `[ID:n]` markers in channel adapter if voice TTS reads them literally (voice TTS adapter should strip `[ID:n]` before speaking while keeping them in transcript).
- **Acceptance Criteria:** Zero fabricated `[ID:n]` citations; TTS audio strips citation brackets cleanly.
- **Estimated Complexity:** Medium (3 days).

---

## Stage 7: Evaluation, Monitoring & Observability (Week 8)

### Task 7.1: Wire `MetricsService` & Build Automated RAG Evaluation Suite
- **Business Value:** Gives real-time visibility into RAG latency, cost, and zero-hit rates, plus CI regression gates for retrieval & faithfulness.
- **Technical Objective:** Call `metricsService.recordVectorSearch(ms)` + add `recordRagRun(...)` (denseMs, lexicalMs, rerankMs, llmMs, tokens, cost, zeroHit) in `KnowledgeOrchestrator`; build `backend/tests/eval/rag-eval.runner.ts` computing Recall@K, MRR, NDCG, Faithfulness, Context Relevance, and Citation Accuracy.
- **Existing Files Affected:** `backend/src/modules/observability/metrics.service.ts`, `backend/src/modules/knowledge/knowledge.service.ts`.
- **New Files Required:** `backend/tests/eval/rag-eval.runner.ts`, `backend/tests/eval/golden-dataset.json`.
- **Dependencies:** Stages 1–6.
- **Database Migration Requirements:** None.
- **API Changes:** `/metrics` exposes new Prometheus gauges/histograms.
- **Testing Requirements:** Run baseline eval before Stage 2 and post-Stage 6 comparison report.
- **Rollback Plan:** Non-blocking telemetry; safe to disable via env flag.
- **Acceptance Criteria:** `/metrics` reports live non-zero RAG latencies; automated eval runs in CI/manual script.
- **Estimated Complexity:** Medium (3 days).

---

## Stage 8: Security & Production Hardening (Week 9)

### Task 8.1: Document/Role ACLs (`QueryScope`), PII Redaction, & Embedding Version Lifecycle
- **Business Value:** Enterprise-grade multi-tenant & role-based document security, GDPR-safe deletion, and zero-downtime embedding upgrades.
- **Technical Objective:** Implement fail-closed `QueryScope` SQL builder (`tenantId` + `accessScope` + `allowedRoles`); add PII masking option for logs/LLM context; add background re-index job when `embeddingModel` changes; enforce `S3` storage in production (`@aws-sdk/client-s3`).
- **Existing Files Affected:** `backend/src/modules/knowledge/vector-store/pgvector.store.ts`, `retrieval/lexical.search.ts`, `storage/storage.adapter.ts`, `knowledge.service.ts`.
- **New Files Required:** `backend/src/modules/knowledge/security/query-scope.ts`, `backend/src/modules/knowledge/security/pii-redactor.ts`.
- **Dependencies:** `@aws-sdk/client-s3` (if S3 enabled).
- **Database Migration Requirements:** Covered in Stage 3 (`0021`) or dedicated `0022_acl_indexes`.
- **API Changes:** Optional `accessScope` and `allowedRoles` on `uploadDocument` / `updateDocument`.
- **Testing Requirements:** Cross-tenant & cross-role adversarial retrieval tests (high-relevance document from Tenant B or `INTERNAL_STAFF` role must NEVER leak to Tenant A or `PUBLIC_BOT`).
- **Rollback Plan:** Default `accessScope = 'TENANT_ALL'` for existing docs.
- **Acceptance Criteria:** 100% pass on cross-tenant & RBAC adversarial test suite.
- **Estimated Complexity:** Medium–High (4 days).
