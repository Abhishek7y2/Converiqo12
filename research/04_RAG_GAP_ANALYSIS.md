# 04 — Converiqo RAG Gap Analysis (Evidence-Based)

Every gap below is backed by verified file paths and observed behavior in `backend/`.

---

## Critical Severity (P0 — Immediate Production & Correctness Risk)

### GAP-01: Live AI Channels Completely Bypass RAG
- **Evidence:** `VoiceAgentController.playgroundChat` (`backend/src/modules/voice/agent.controller.ts:334`) and `handleTwilioVoiceWebhook` (`agent.controller.ts:2004`) call `sarvamVoiceService.generateChatReply` / `geminiVoiceService.generateChatReply` using hardcoded `human-like-instructions.ts` prompts. Meanwhile, `VoiceAgentService.assembleContext` (`agent.service.ts:470`) is never called at runtime and returns `isRunnable: false`. WhatsApp, Inbox, CRM, and Web Chat have no RAG integration at all.
- **Impact:** Customers talking to Converiqo Voice AI or Playground receive ungrounded, hallucinated answers instead of tenant-specific KB facts.

### GAP-02: Mock Embeddings & Reranker Active in Local Config + `.env` Typo
- **Evidence:** `backend/src/config/env.ts` defaults `EMBEDDING_PROVIDER=mock` and `RERANKER_PROVIDER=mock`. Reported `.env` also has `EMBEDDING_DIMENSIONS=384` (plural) instead of `EMBEDDING_DIMENSION=768` (singular).
- **Impact:** `MockEmbeddingAdapter` produces SHA-256 hash projections with zero semantic meaning; any typo in `EMBEDDING_DIMENSION` silently falls back to default 768 or fails dimension checks.

### GAP-03: `LexicalSearchService` Missing GIN Index & Catastrophic Zero-Hit Full-Table Fallback
- **Evidence:** `backend/prisma/migrations/0008_sprint8_knowledge_rag_indexing/migration.sql` creates HNSW index for `embedding` but **no GIN index** for `to_tsvector('english', "content")`. Furthermore, `backend/src/modules/knowledge/retrieval/lexical.search.ts:73,94` only returns early when `rows.length > 0`. When FTS legitimately finds 0 matches, it falls through to `inMemoryFallback()`, running `prisma.knowledgeChunk.findMany` across **every chunk of the tenant**.
- **Impact:** Severe latency spike and memory exhaustion per zero-hit query as tenant KB grows.

### GAP-04: `searchKnowledge` Omits `inputType: 'query'` for Embeddings
- **Evidence:** `backend/src/modules/knowledge/knowledge.service.ts:625` calls `this.embeddingAdapter.generateEmbedding(trimmedQuery)` without `{ inputType: 'query' }`. `CohereEmbeddingAdapter` (`embeddings/cohere.embedding.adapter.ts`) defaults to `search_document` when `inputType !== 'query'`.
- **Impact:** Asymmetric query/document embedding mismatch degrades Cohere retrieval quality.

### GAP-05: Crawler Sitemap BFS Bug & Non-Atomic Job Claiming
- **Evidence:** `backend/src/modules/knowledge/crawler/crawler.service.ts:211` checks `if (source.isSitemap || fetchRes.contentType.includes('xml'))` for every URL in the queue. For sitemap sources, every discovered HTML page is treated as an XML sitemap and **never cleaned or indexed**. Additionally, `processNextCrawlJob` (`126-161`) uses `findFirst` + `update` instead of `FOR UPDATE SKIP LOCKED`, lacks lease renewal, and swallows Prisma errors in empty `catch {}` blocks.
- **Impact:** Sitemap ingestion silently indexes 0 pages; concurrent workers can double-crawl jobs.

### GAP-06: Silent Dense Retrieval Failure & Dead RAG Observability
- **Evidence:** `knowledge.service.ts:656-658` catches dense retrieval errors and returns `[]` without populating `fallbackReason`. `MetricsService.recordVectorSearch()` (`observability/metrics.service.ts`) is never called anywhere.
- **Impact:** Production outages in OpenAI/Gemini embeddings or `pgvector` go completely undetected in `/metrics` and search responses.

---

## High Severity (P1 — Enterprise Quality, Multilingual & Security)

### GAP-07: No OCR or Table/Layout Parsing for PDF & DOCX
- **Evidence:** `pdf.extractor.ts` (`pdf-parse`) and `docx.extractor.ts` (`mammoth.extractRawText`) extract raw text only. Scanned PDFs yield empty text; multi-column PDFs and pricing/spec tables lose row-column structure.
- **Impact:** Common enterprise documents (brochures, invoices, scanned policies, rate cards) fail to answer structured queries accurately.

### GAP-08: English-Only FTS & No Multilingual / Hinglish Query Support
- **Evidence:** `lexical.search.ts` hardcodes `to_tsvector('english', ...)` and `plainto_tsquery('english', ...)`. Converiqo targets Indian/multilingual voice & WhatsApp users (Hindi, Hinglish, English).
- **Impact:** Hindi/Hinglish queries fail lexical stemming and miss English KB documents.

### GAP-09: No Citations, No Grounding Contract, and No Static vs. Dynamic Data Routing
- **Evidence:** `searchKnowledge` returns chunk objects, but no module implements an `EvidenceRegistry` (`[ID:n]`), grounding validation, or separation between static KB facts and dynamic CRM/Order tool calls (`VoiceAgentService.executeTool` throws `503 TOOL_EXECUTION_BLOCKED`).
- **Impact:** LLMs cannot cite sources or safely answer live transactional questions ("Where is my order?") without risking hallucination.

### GAP-10: Missing Document/Role-Level ACLs, Dropped `tags`, and S3 Fallback
- **Evidence:** `knowledge.service.ts:90` drops `tags`; `storage.adapter.ts` falls back to local `./uploads` because `aws-sdk` is missing; `knowledge_documents` / `knowledge_chunks` have `tenantId` isolation but no document-level `accessScope` / `allowedRoles` / `agentIds` filtering.
- **Impact:** Internal HR/Finance docs in a tenant's KB could be retrieved by a public Web Chat / Voice bot unless manually pinned via `knowledgeDocsJson`.

---

## Medium Severity (P2 — Retrieval Precision & Lifecycle)

### GAP-11: Heuristic Tokenization (`length / 4`) & Flat Chunking
- **Evidence:** `prose.chunker.ts` approximates tokens as `chars / 4` and expands only `±1` sibling chunk. No `js-tiktoken` count, no hierarchical parent-child auto-merging, and `reranker` caps at 25 even when `limit` is 50 (`knowledge.schema.ts`).
- **Impact:** Non-ASCII/Hindi text overflows token budgets; long sections lose parent context.

### GAP-12: Storage Path Prefix & SafeFetcher Byte-Length Edge Cases
- **Evidence:** `storage.adapter.ts:45,56,70` checks `fullPath.startsWith(path.resolve(this.baseDir))` without `path.sep`; `safe-fetcher.ts:108` checks `bodyText.length` (UTF-16 units) instead of `Buffer.byteLength`.
- **Impact:** Minor security/resource-limit edge cases.
