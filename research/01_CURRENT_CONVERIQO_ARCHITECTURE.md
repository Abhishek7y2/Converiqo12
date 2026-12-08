# 01 — Current Converiqo Enterprise Architecture & Data-Flow Audit

> **Audit Scope:** Read-only investigation of `backend/` and `src/` (plus `Abhishek_Yadav_frontend_UAT11/`).  
> **Rule Compliance:** Zero secrets, API keys, or customer data are exposed. Every finding distinguishes **Verified Facts** (directly observed in source files), **Assumptions**, and **Recommendations**.

---

## 1. High-Level System Topology (Verified)

Converiqo Enterprise is a **Multi-Tenant Modular Monolith** built on Node.js + TypeScript + Fastify (`backend/src/app.ts`, `backend/src/server.ts`), backed by Neon Serverless PostgreSQL + `pgvector` via Prisma ORM (`backend/prisma/schema.prisma`), with Redis/BullMQ configured for workflow automation (`backend/src/config/env.ts`) and Next.js 15 App Router on the frontend (`package.json`, `src/`).

### Runtime Processes (`backend/src/server.ts`)
1. **Fastify HTTP API Server** (`buildApp()` in `backend/src/app.ts`):
   - Registers `@fastify/cors`, `@fastify/cookie`, `@fastify/multipart` (`fileSize: env.MAX_UPLOAD_SIZE_BYTES`, default 20 MB), custom `rawBody` JSON parser, `x-www-form-urlencoded` parser (for Twilio), and `errorHandler`.
   - Exposes `/health`, `/api/v1/health`, `/ready`, `/api/v1/ready`, `/metrics`, `/api/v1/metrics`.
   - Mounts domain routes: Auth, CRM, Finance, Knowledge (`/api/v1/knowledge`, `/api/v1/knowledge/documents`, plus unversioned aliases), WhatsApp, Voice/Vault, Automations, Inbox, and Tenant Test.
2. **WebSocket Gateways** attached to `app.server`:
   - `whatsAppGateway` (`backend/src/modules/whatsapp/whatsapp.gateway.ts`)
   - `inboxGateway` (`backend/src/modules/inbox/inbox.gateway.ts`)
3. **In-Process Background Workers** started in `server.ts`:
   - `KnowledgeIndexWorker` (`backend/src/modules/knowledge/knowledge-index.worker.ts`) — 1000 ms idle poll loop.
   - `CrawlerWorker` (`backend/src/modules/knowledge/crawler/crawler.worker.ts`) — 1500 ms idle poll loop.
   - `workflowExecutionWorker` (`backend/src/modules/automation/execution/`) — processes automation DAGs & `WorkflowOutbox` events.

---

## 2. End-to-End Knowledge & RAG Data Flow (Verified)

```mermaid
flowchart LR
    U[Upload / Crawl] --> S[StorageAdapter]
    S --> E[Format Extractor]
    E --> DB1[(KnowledgeDocument: EXTRACTED)]
    DB1 --> Q[KnowledgeIndexJob: PENDING]
    Q --> W[KnowledgeIndexWorker: FOR UPDATE SKIP LOCKED]
    W --> C[Chunker: ProseChunker / CsvChunker]
    C --> EM[EmbeddingAdapter: 768-dim]
    EM --> PG[(PgVectorStore: knowledge_chunks vector 768)]
    PG --> RET[searchKnowledge: Dense + Lexical -> RRF -> Reranker -> ContextAssembly]
```

### Stage-by-Stage Verification

1. **Ingestion (`backend/src/modules/knowledge/knowledge.controller.ts`, `knowledge.service.ts`)**
   - Supports multipart file upload and JSON fallback (`fileName` + `content` / `contentBase64`).
   - `sniffAndValidateFormat(buffer, originalFileName)` (`extractors/index.ts`) validates magic bytes (`%PDF-`, `PK\x03\x04` for DOCX, null-byte rejection for CSV/TXT/MD).
   - Computes SHA-256 checksum and enforces tenant-scoped deduplication via `KnowledgeDocument` unique key `@@unique([tenantId, checksumSha256])`.
   - **Observed Bug:** `KnowledgeController.uploadDocument` parses `tags` and passes `tags` to `knowledgeService.uploadDocument`, which accepts `tags?: string[]` in its signature but never persists it.

2. **Storage (`backend/src/modules/knowledge/storage/storage.adapter.ts`)**
   - `LocalStorageAdapter` writes to `env.UPLOAD_STORAGE_PATH` or `./uploads` under `tenants/${tenantId}/knowledge/${documentId}/${cleanName}`.
   - `S3StorageAdapter` dynamically calls `require('aws-sdk')` (v2) and **silently falls back** to `LocalStorageAdapter` because `aws-sdk` is not installed in `backend/package.json`.
   - **Observed Gap:** `fullPath.startsWith(path.resolve(this.baseDir))` lacks a trailing `path.sep` check on `get()`/`delete()`.

3. **Extraction (`backend/src/modules/knowledge/extractors/`)**
   - `PdfExtractor` (`pdf-parse/lib/pdf-parse.js`): extracts text and splits pages on `\f`. **No OCR** for scanned PDFs; **no layout/table bounding-box parsing**.
   - `DocxExtractor` (`mammoth.extractRawText`): extracts plain paragraphs (`MAX_UNCOMPRESSED_TEXT_CHARS = 50 MB`), estimates pages at 500 words/page. Drops tables/formatting structure.
   - `CsvExtractor` (`csv.extractor.ts`): custom RFC-4180 parser, stores structured `sections[0].tables = [{ headers, rows }]`.
   - `TextExtractor` (`text.extractor.ts`): Markdown mode splits on `^(#{1,6})\s+(.*)$`; plain text splits on `\n\s*\n`.

4. **Chunking (`backend/src/modules/knowledge/chunking/`)**
   - `ProseChunker` (`prose.chunker.ts`): `maxTokensPerChunk = 500` (approximated as `maxChars = 2000`, `length / 4` heuristic — no BPE/tiktoken), `chunkOverlap = 50` (`200` chars), `minChunkSize = 40`. Prepends `[Heading: <heading>]\n` to each chunk.
   - `CsvChunker` (`csv.chunker.ts`): row-atomic batching; prepends RFC-4180 `headerLine` to every chunk; never splits a row across chunks.

5. **Indexing Worker (`knowledge.service.ts` + `knowledge-index.worker.ts`)**
   - Claims jobs atomically using PostgreSQL `FOR UPDATE SKIP LOCKED` with `JOB_LEASE_MS = 300_000` (5 min), `MAX_INDEX_ATTEMPTS = 5`, and a lease heartbeat every 100 s (`JOB_LEASE_MS / 3`).
   - Calls `embeddingAdapter.generateBatchEmbeddings(...)`, validates count & `768` dimensions + `Number.isFinite`, checks `!leaseLost`, then calls `PgVectorStore.persistDocumentIndex()`.

6. **Embeddings (`backend/src/modules/knowledge/embeddings/`)**
   - `createEmbeddingAdapter()` supports `openai` (`text-embedding-3-large`, Matryoshka `dimensions`), `gemini` (`text-embedding-004`, `outputDimensionality`), `cohere` (`embed-multilingual-v3.0`), and `mock` (`MockEmbeddingAdapter` — SHA-256 deterministic hash projection).
   - **Observed Gap:** `'voyage'` is in `EmbeddingFactoryOptions['provider']` and `env.ts`, but `embedding.factory.ts` has no `case 'voyage'` and falls through to `MockEmbeddingAdapter`.
   - **Observed Bug:** `searchKnowledge` calls `embeddingAdapter.generateEmbedding(trimmedQuery)` without `{ inputType: 'query' }`, causing `CohereEmbeddingAdapter` to embed search queries as `'search_document'` instead of `'search_query'`.

7. **Vector Store (`backend/src/modules/knowledge/vector-store/pgvector.store.ts`)**
   - `knowledge_chunks` table (`vector(768)`) with HNSW index `knowledge_chunks_embedding_hnsw_idx` (`vector_cosine_ops`) from migration `0008`.
   - Post-write verification checks chunk count and runs a live `<=>` cosine distance query inside the transaction before marking `INDEXED`.
   - Search filters by `c."tenantId" = $2 AND d."tenantId" = $2 AND d."status" = 'INDEXED' AND c."metadata"->>'embeddingProvider' = $4 AND c."metadata"->>'embeddingModel' = $5`.

8. **Hybrid Retrieval, RRF, Reranking & Context Assembly (`knowledge.service.ts`, `retrieval/`, `rerankers/`)**
   - Runs Dense (`PgVectorStore.search`) and Lexical (`LexicalSearchService.search`) in parallel via `Promise.all`.
   - **Observed Bug (Dense):** `catch { return []; }` silently swallows dense retrieval errors without surfacing `fallbackReason`.
   - **Observed Bug (Lexical):** `lexical.search.ts` runs `to_tsvector('english', c."content") @@ plainto_tsquery('english', $1)` + `ILIKE` boost. There is **no GIN index** on `to_tsvector('english', content)` in any migration. Worse, `if (Array.isArray(rows) && rows.length > 0)` means when a valid query returns **0 FTS matches**, it falls through to `inMemoryFallback()`, which executes `prisma.knowledgeChunk.findMany` across **all chunks of the tenant**.
   - **RRF (`rrf.fusion.ts`):** `k = 60`, `limit = Math.max(limit, 25)`.
   - **Reranking (`rerankers/`):** `CohereRerankerAdapter` (`rerank-english-v3.0`, `timeoutMs = 5000`, `maxCandidates = 25`) or `MockRerankerAdapter`. Note: if `limit > 25` (allowed up to 50), candidates 26..50 are not reranked.
   - **Context Assembly (`context.assembly.ts`):** Expands `chunkIndex - 1` and `chunkIndex + 1` within the same heading/document, deduplicates by `${documentId}::${heading}`, enforces `maxContextTokens` (default 2000, `chars / 4`).

9. **Web Crawler (`backend/src/modules/knowledge/crawler/`)**
   - `UrlSecurityValidator` (`url-validator.ts`): strong SSRF protection (blocks loopback, RFC1918, metadata IPs, IPv6 mapped, resolves DNS).
   - `SafeFetcher` (`safe-fetcher.ts`): manual redirects with re-validation, 5 MB cap (bug: checks `bodyText.length` UTF-16 chars instead of `Buffer.byteLength`).
   - **Observed Bugs in `crawler.service.ts`:**
     - `processNextCrawlJob` uses `findFirst` + `update` instead of `FOR UPDATE SKIP LOCKED`, and never enforces `attemptCount > maxAttempts` or lease heartbeats.
     - Line 211 checks `if (source.isSitemap || fetchRes.contentType.includes('xml'))` on every BFS URL — meaning HTML pages discovered from a sitemap are treated as XML sitemaps and never cleaned or indexed.
     - Multiple `try { ... } catch {}` blocks silently swallow Prisma errors.

---

## 3. AI Channel Audit: Who Uses RAG vs. Who Bypasses It? (Verified)

| Channel / Module | Primary Files | Uses `knowledgeService.searchKnowledge`? | Uses LLM? | Dynamic Data Injection | Actual Runtime Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Knowledge Hub Sandbox UI** | `knowledge.routes.ts`, `src/app/voice/knowledge-hub/file-management/page.tsx` | **YES** (`POST /api/v1/knowledge/search` & `/documents/search`) | No (retrieval only) | None | Active (only live consumer of RAG) |
| **Voice Agent `assembleContext`** | `backend/src/modules/voice/agent.service.ts:470` | **YES** (scoped to `agent.knowledgeDocsJson`) | No (`isRunnable: false`) | `Contact` or `Lead` by `callerPhone` | **Dead code** — never called by frontend or voice runtime |
| **Voice AI Playground** | `agent.controller.ts:334` (`playgroundChat`), `Abhishek_Yadav.../playground/page.tsx` | **NO — BYPASSES RAG** | **YES** (`sarvamVoiceService` `sarvam-105b-conversations`) | None (logs lead after turn via `/playground/lead`) | Active; uses hardcoded `human-like-instructions.ts` or client `systemPrompt` |
| **Twilio PSTN Voice Webhook** | `agent.controller.ts:2004` (`handleTwilioVoiceWebhook`) | **NO — BYPASSES RAG** | **YES** (`gemini-3.8-flash` / `sarvam-105b-conversations`) | None | Active; stateless (`[]` history), hardcoded system prompt |
| **LiveKit WebRTC** | `backend/src/modules/voice/livekit.service.ts` | **NO** | No server-side media/LLM worker | None | Token generation only |
| **WhatsApp** | `backend/src/modules/whatsapp/*.ts` | **NO** | **NO** (no auto-reply bot) | Correlates `Contact`/`Lead` on inbound webhook | Manual agent messaging + Templates/Flows/Campaigns |
| **Unified Inbox** | `backend/src/modules/inbox/*.ts` | **NO** | **NO** | Reads `InboxConversation` / `InboxActivity` | Pure CRUD + WebSocket broadcast |
| **CRM** | `backend/src/modules/crm/leads/lead.scoring.ts` | **NO** | **NO** (`1.0.0-deterministic`) | All CRM tables | Deterministic rule-based scoring |
| **Automation** | `backend/src/modules/automation/execution/action-dispatcher.ts` | **NO** | **NO** | Workflow payload | Only `CREATE_TASK` implemented; external actions fail closed |
| **Web Chat UI** | `Abhishek_Yadav.../src/app/voice/chats/*.tsx` | **NO** | **NO** | None | Static/UI-only |

### Critical Architectural Finding
**Every live conversational AI channel in Converiqo (`playgroundChat` and `handleTwilioVoiceWebhook`) completely bypasses the Knowledge Base & RAG pipeline.** Furthermore, `VoiceAgentService.executeTool` (`agent.service.ts:429`) and `getVaultStatus` (`454`) fail closed with `503 TOOL_EXECUTION_BLOCKED` / `VAULT_BLOCKED`, so no channel can execute authorized live business tools (orders, appointments, CRM lookups) during a conversation.

---

## 4. Auth, Multi-Tenancy & Observability (Verified)

- **Auth & Tenant Isolation (`src/middleware/`):**
  - `authMiddleware.ts` verifies JWT (`JWT_ACCESS_SECRET`, `type === 'access'`) and sets `req.user`.
  - `tenantGuard.ts` resolves `req.headers['x-tenant-id'] || req.user.tenantId`, queries `prisma.tenantMembership.findUnique` (`ACTIVE` membership + `ACTIVE` tenant), and sets `req.tenant`.
  - `rbacGuard.ts` enforces `requirePermission(...)` and `requireRole(...)`.
- **Observability (`src/modules/observability/metrics.service.ts`):**
  - `GET /metrics` & `GET /api/v1/metrics` expose HTTP request counts/latencies.
  - **Dead Metrics:** `recordVectorSearch(durationMs)` (`converiqo_vector_search_duration_ms`), `setActiveWebRTCSessions`, and `setRedisQueueDepth` exist in `MetricsService` **but are never called anywhere** in `knowledge.service.ts`, `voice/`, or workers.
- **Test Suite (`backend/tests/`):**
  - Vitest + `app.inject` + `tests/mockDb.ts` (zero-dependency mocked Prisma). Strong unit/contract coverage for auth (`sprint1`), ingestion (`sprint7`), indexing (`sprint8`), RRF/lexical/rerank (`rag-retrieval-optimization`), embedding adapters, and crawler SSRF (`crawler.test.ts`), **but zero integration tests against live PostgreSQL/pgvector** and **zero end-to-end RAG evaluation against real LLM answers**.
