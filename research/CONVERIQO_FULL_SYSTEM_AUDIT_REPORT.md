# Converiqo Enterprise — Complete Backend, Frontend, Twilio Voice AI & RAG Architecture Audit

**Audit Date:** 2026-11-26  
**Scope:** Strictly read-only, evidence-based audit of `backend/`, `src/`, `Abhishek_Yadav_frontend_UAT11/`, `backend/.env` (non-secret keys only), and live Neon PostgreSQL.  
**Status Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `INACTIVE` | `NOT IMPLEMENTED` | `UNVERIFIED`

---

## A. Executive Summary (`VERIFIED`)

Converiqo Enterprise is a **Multi-Tenant Modular Monolith** built with **Fastify 4.26 + TypeScript + Prisma 5.12 + Neon PostgreSQL (`pgvector` `vector(768)`)** on the backend, and **Next.js 15.5.7 + React 19.2.1 + Tailwind CSS v4 + MUI 7** on the frontend (`Abhishek_Yadav_frontend_UAT11/` + root `src/`).

1. **What Is Genuinely Operational:**
   - **Knowledge Base Ingestion & Hybrid RAG (`backend/src/modules/knowledge/`):** File upload (PDF/DOCX/CSV/TXT/MD), web crawler, `ProseChunker` (`js-tiktoken` + `H1 > H2 > H3` ancestor headings), `CsvChunker`, `GeminiEmbeddingAdapter` (`gemini-embedding-001`, 768 dims), `PgVectorStore` (`HNSW`), `LexicalSearchService` (`GIN` FTS + `ILIKE`), RRF fusion, and `ContextAssemblyService` are **all live and verified** (`2` `INDEXED` docs, `27` `gemini-embedding-001` chunks in Neon).
   - **Shared `KnowledgeOrchestrator` (`backend/src/modules/ai-orchestrator/`):** Implemented and enabled via `USE_UNIFIED_ORCHESTRATOR=true` in `backend/.env`, with `query-classifier`, `EvidenceRegistry` (`[ID:n]`), `CitationValidator`, and `DynamicToolsRegistry`.
   - **Backend Unified Inbox (`backend/src/modules/inbox/`):** Full REST + WebSocket (`/ws/v1/inbox`) implementation backed by `InboxConversation` (`13` `OPEN` `CALL` records in Neon) and `InboxActivity`.
2. **Critical End-to-End Integration Gaps Uncovered:**
   - **Playground Auth Bypass (`UAT11/.../playground/page.tsx:1175`):** Calls `fetch("http://localhost:8000/api/v1/voice/playground/chat")` directly without `Authorization`, so `agent.controller.ts` resolves `verifiedTenantId = null` and skips tenant RAG.
   - **Twilio `agentId` & Stateless History Gap (`agent.controller.ts:1807, 2079`):** `makeTwilioCall` passes `?agentName=...&model=...` (not `agentId`), so `handleTwilioVoiceWebhook` resolves `resolvedTenantId = null` unless `agentId` is manually provided. Also, Twilio passes `history: []` (stateless across turns).
   - **Unified Inbox Frontend Mock Disconnect (`UAT11/.../(crm)/inbox/page.tsx:296`):** The Inbox UI **never calls `GET /api/v1/inbox/conversations` or `/ws/v1/inbox`** — it renders hardcoded mock arrays + `GET /api/v1/voice/playground/lead`. Thus, Twilio turns saved by `persistTwilioTurnToInbox()` do **not** appear in the Inbox UI yet.
   - **Voice Chats UI (`UAT11/.../voice/chats/`):** 100% static/client-side mock (`window.speechSynthesis`).

---

## B. Current Technology Stack (`VERIFIED`)

| Layer | Technology / Package | Exact Version / Config | Source Evidence |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | Node.js + TypeScript + Fastify | `fastify ^4.26.2`, `tsx`, `zod ^3.22.4` | `backend/package.json` |
| **ORM & Database** | Prisma + Neon PostgreSQL + `pgvector` | `@prisma/client ^5.12.1`, `vector(768)` | `backend/package.json`, `schema.prisma` |
| **Queues / Cache** | BullMQ + ioredis + DB Workers | `bullmq ^5.81.6`, `ioredis ^5.11.1` | `backend/package.json`, `server.ts` |
| **Document Parsing** | `pdf-parse`, `mammoth`, `js-tiktoken`, custom RFC-4180 CSV | `pdf-parse ^1.1.1`, `mammoth ^1.8.0`, `js-tiktoken` | `backend/package.json`, `extractors/` |
| **Embeddings** | Google Gemini (`gemini-embedding-001`) | `EMBEDDING_PROVIDER=gemini`, `EMBEDDING_DIMENSION=768` | `backend/.env`, `gemini.embedding.adapter.ts` |
| **Reranker** | Mock (`MockRerankerAdapter`) | `RERANKER_PROVIDER=mock` (`COHERE_API_KEY` unset) | `backend/.env`, `rerankers/index.ts` |
| **Conversational LLMs** | Sarvam AI (`sarvam-105b-conversations`), Google Gemini (`gemini-3.8-flash`) | `SARVAM_API_KEY=[SET]`, `GEMINI_API_KEY=[SET]` | `sarvam.service.ts`, `gemini.service.ts` |
| **Telephony / WebRTC** | Twilio REST + TwiML, LiveKit SDK | `livekit-server-sdk ^2.20.1`, `ws ^8.23.0` | `agent.controller.ts`, `livekit.service.ts` |
| **Frontend** | Next.js + React + Tailwind v4 + MUI 7 | `next 15.5.7`, `@mui/material ^7.3.4`, `@tailwindcss/postcss ^4.0.10` | `Abhishek_Yadav_frontend_UAT11/.../package.json` |
| **LangChain / LlamaIndex** | **NOT INSTALLED** | Absent from all `package.json` files | Verified via `Select-String` |

---

## C. Twilio Conversation Lifecycle (`VERIFIED`)

| Step | Actual File | Function | Input | Output | Database / API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Outbound Call | `voice/agent.controller.ts:1807` | `makeTwilioCall` | `toNumber`, `agentName`, `model` | Twilio Call SID | `POST api.twilio.com/.../Calls.json` |
| 2. Inbound Webhook | `voice/agent.routes.ts:84`, `agent.controller.ts:2079` | `handleTwilioVoiceWebhook` | `SpeechResult`, `CallSid`, `From`, `agentId?` | TwiML `<Response>` | Unauthenticated webhook (`POST/GET`) |
| 3. Agent Lookup | `voice/agent.controller.ts:2104` | `handleTwilioVoiceWebhook` | `query.agentId \|\| body.agentId` | `resolvedTenantId`, `allowedDocumentIds` | `prisma.voiceAgent.findUnique` |
| 4. Orchestration | `ai-orchestrator/orchestrator.service.ts:44` | `KnowledgeOrchestrator.respond` | `toTwilioVoiceRequest(...)` (`history: []`) | `spokenReply`, `citations` | Calls `knowledgeService` / `DynamicToolsRegistry` |
| 5. LLM Generation | `voice/sarvam.service.ts:43` or `gemini.service.ts:42` | `generateChatReply` | `speechResult`, `systemPrompt`, `[]` | `reply`, `llmMs` | `api.sarvam.ai/v1/chat/completions` or Gemini |
| 6. TTS & TwiML | `voice/agent.controller.ts:2216` | `cleanAndEscapeXml` + `<Say>` | `spokenReply` (`[ID:n]` stripped) | TwiML XML (`Polly.Aditi`, `hi-IN`) | Returned to Twilio |
| 7. Transcript Sync | `voice/agent.controller.ts:2228` | `persistTwilioTurnToInbox` | `callSid`, `callerPhone`, `speechResult`, `aiReplyText` | `InboxConversation` + 2 `InboxActivity` rows | `prisma.inboxConversation.upsert` + `inboxActivity.createMany` |

### Answers to Key Twilio Questions (`VERIFIED`)
1. **Does Twilio convert speech to text?** **YES.** Twilio `<Gather input="speech" language="hi-IN">` performs STT and sends `SpeechResult`.
2. **Is Sarvam STT used?** **NO.** (`sarvam.service.ts` only has `generateChatReply` and `synthesizeSpeech`).
3. **Transport mechanism:** Twilio TwiML `<Gather>` + `<Say voice="Polly.Aditi">`, **not** Media Streams, WebSockets, or LiveKit.
4. **Previous turns preserved?** **NO.** `toTwilioVoiceRequest` passes `history: []` (`channel-adapters.ts:41`). Each Twilio turn is stateless in the LLM prompt.
5. **What if speech/LLM fails?** Silent `SpeechResult` re-prompts in Hinglish; LLM failure falls back to `buildSafeFallbackReply()` (first tool summary, first RAG snippet, or abstention).
6. **Customer interruption:** Handled natively by Twilio `<Gather>` barge-in, not custom server logic.
7. **Legacy fallback:** `USE_UNIFIED_ORCHESTRATOR=false` reverts to direct `sarvamVoiceService` / `geminiVoiceService` with `human-like-instructions.ts`.

---

## D. Unified Knowledge Orchestrator & RAG Architecture (`VERIFIED`)

- **`USE_UNIFIED_ORCHESTRATOR=true`** in `backend/.env` (`VERIFIED`).
- **Query Classification (`query-classifier.ts`):** Deterministic regex classifier routes queries to `CHITCHAT`, `STATIC_KB`, `DYNAMIC_TXN`, or `HYBRID`.
- **Static vs. Dynamic Separation (`orchestrator.service.ts`):**
  - `STATIC_KB` / `HYBRID` → `knowledgeService.searchKnowledge(tenantId, { limit: 6, denseTopK: 15, lexicalTopK: 15, enableReranking: true, documentIds })` (`3.5s` timeout).
  - `DYNAMIC_TXN` / `HYBRID` → `DynamicToolsRegistry.execute({ tenantId, query, callerPhone })` (`2.5s` timeout) querying `prisma.order`, `prisma.appointment`, `prisma.lead` scoped by `tenantId`.
- **Grounding & Citations (`evidence-registry.ts`, `citation-validator.ts`):**
  - Assigns `[ID:0]`, `[ID:1]` handles, deduplicates by `sha256`, wraps chunks in `<evidence trusted="false">...</evidence>`, and instructs the LLM to treat `<evidence_set>` as untrusted data and abstain if evidence is absent.
  - `extractValidCitations` drops fabricated `[ID:99]` markers; `stripCitationsForTts` removes `[ID:n]` before speech playback.
  - **Important Caveat:** If `tenantId` is `null` (as currently happens in unauthenticated Playground or Twilio calls without `agentId`), `canRunStaticRag` and `canRunDynamicTools` are both `false` — the LLM runs with `<evidence_set empty="true" />` and general instructions.

---

## E. Knowledge Base Ingestion & Chunking (`VERIFIED`)

- **Ingestion (`knowledge.service.ts:81`):** Upload → magic-byte validation (`extractors/index.ts`) → SHA-256 tenant dedup → `StorageAdapter` (configured `s3`, falls back to `./uploads` because `aws-sdk` is absent) → format extractor (`PdfExtractor` with optional `GeminiVisionOcrAdapter` disabled by default, `DocxExtractor` with `table-normalizer.ts`, `CsvExtractor`, `TextExtractor`) → `EXTRACTED` → `KnowledgeIndexJob` (`FOR UPDATE SKIP LOCKED`) → `KnowledgeIndexWorker`.
- **Chunking (`chunking/`):**
  - **`ProseChunker` (`prose.chunker.ts`):** Flat chunks (no parent-child DB rows; Stage 3B is ON HOLD). Target `maxTokensPerChunk = 500` (`maxChars = 2000`), `chunkOverlap = 50` (`200` chars), `minChunkSize = 40`. Uses `js-tiktoken` (`cl100k_base` in `tokenizer.ts`) for `tokenCount` and maintains Markdown ancestor heading stack (`H1 > H2 > H3`).
  - **`CsvChunker` (`csv.chunker.ts`):** Row-atomic batching repeating CSV `headerLine` in every chunk.
  - **Chunk IDs:** Deterministic `chunk-${sha256(`${documentId}:${chunkIndex}`)}` (`pgvector.store.ts`).

### Realistic Chunking Example (Derived from `prose.chunker.ts`)
Input Markdown: `# Company Policy\n## Billing\n### Refund Policy\nRefunds take 7 days.`  
Output Chunk 0: `heading: "Company Policy > Billing > Refund Policy"`, `content: "[Heading: Company Policy > Billing > Refund Policy]\nRefunds take 7 days."`, `tokenCount: countTokens(content)`.

---

## F. Embedding & Database Indexing (`VERIFIED`)

- **Active Provider:** `EMBEDDING_PROVIDER=gemini`, model `gemini-embedding-001`, dimension `768` (`gemini.embedding.adapter.ts` + `embedding.factory.ts` with `:embedContent` fallback on `:batchEmbedContents` HTTP 404).
- **Live Neon DB State (`VERIFIED`):**
  - `knowledge_documents`: `2` `INDEXED`
  - `knowledge_chunks`: `27` chunks (`100%` `gemini` / `gemini-embedding-001`, `vector(768)`)
  - `knowledge_index_jobs`: `2` `COMPLETED`
  - `pg_indexes` on `knowledge_chunks`: `knowledge_chunks_pkey`, `knowledge_chunks_tenantId_documentId_idx`, `knowledge_chunks_tenantId_chunkIndex_idx`, `knowledge_chunks_content_fts_idx` (`GIN (to_tsvector('english', content))`), `knowledge_chunks_embedding_hnsw_idx` (`HNSW vector_cosine_ops`).

---

## G. Retrieval Pipeline (`VERIFIED`)

When `knowledgeService.searchKnowledge` runs for `"Can I get a refund for my order?"`:
1. `generateEmbedding(query, { inputType: 'query' })` → `768`-dim Gemini vector.
2. Parallel: `PgVectorStore.search` (`1 - (embedding <=> $1::vector)`, `status = 'INDEXED'`, `tenantId`, `embeddingProvider`, `embeddingModel`) + `LexicalSearchService.search` (`to_tsvector('english', content) @@ plainto_tsquery` + `ILIKE` boost, no 0-hit full-table fallback).
3. `reciprocalRankFusion` (`k = 60`, `limit = Math.max(limit, 25)`).
4. Reranker (`MockRerankerAdapter` currently active since `RERANKER_PROVIDER=mock`).
5. `ContextAssemblyService` (optional sibling `chunkIndex ± 1` expansion, disabled in `Orchestrator` `assembleParentContext: false` to keep latency low).

---

## H & J. Source-of-Truth & LLM Matrix (`VERIFIED`)

| Question Type | Expected Source | Actual Implementation | Verified? | Risk |
| :--- | :--- | :--- | :--- | :--- |
| Company policy / Product details | Knowledge Base (`pgvector` + FTS) | `KnowledgeOrchestrator` → `searchKnowledge` **when `tenantId` is verified**; empty `<evidence_set>` if `tenantId` is `null` | **YES** | **HIGH** when `playgroundChat` has no JWT or Twilio has no `agentId` |
| Order / Appointment / CRM status | Live Business APIs / DB | `DynamicToolsRegistry` (`prisma.order`, `appointment`, `lead`) **when `tenantId` + `callerPhone`/`orderNumber` present** | **YES** | **MEDIUM** if `callerPhone` missing or `tenantId` `null` |
| General conversation | LLM (`Sarvam` / `Gemini`) | `sarvamVoiceService` (`sarvam-105b-conversations`) or `geminiVoiceService` (`gemini-3.8-flash`) | **YES** | Low |

---

## I. LangChain Status (`VERIFIED`)

**"LangChain is not currently part of the active RAG execution pipeline."**  
Zero `langchain`, `@langchain/*`, `llamaindex`, or `haystack` packages exist in `package.json` or `backend/package.json`. All document loading, chunking, embedding, hybrid search, RRF, reranking, context assembly, and orchestration are 100% custom TypeScript in `backend/src/modules/knowledge/` and `backend/src/modules/ai-orchestrator/`.

---

## K & M. Frontend, Unified Inbox & Security (`VERIFIED`)

| Feature | Frontend File | Backend API | DB Source | Actual Status |
| :--- | :--- | :--- | :--- | :--- |
| **Knowledge Hub** | `src/app/voice/knowledge-hub/file-management/page.tsx` | `/api/v1/knowledge/documents*` | `knowledge_documents`, `knowledge_chunks` | **VERIFIED** (Active) |
| **Voice Playground** | `UAT11/.../src/app/voice/playground/page.tsx` | `POST /api/v1/voice/playground/chat` | None (no `Authorization` header sent; `citations[]` not rendered) | **PARTIALLY VERIFIED** |
| **Twilio Transcripts** | `UAT11/.../src/app/(crm)/inbox/page.tsx` | `persistTwilioTurnToInbox` → `InboxConversation`/`InboxActivity` | Frontend calls `/playground/lead` + hardcoded mocks, **NOT** `/api/v1/inbox/*` | **DISCONNECTED** |
| **Voice Chats** | `UAT11/.../src/app/voice/chats/page.tsx` | None | Hardcoded mocks + browser `SpeechRecognition` | **NOT IMPLEMENTED** |

### Security Findings (`VERIFIED`)
- **Strong:** `authenticate` + `tenantGuard` + `rbacGuard` on `/api/v1/knowledge/*`, `/api/v1/inbox/*`, `/api/v1/voice/agents*`; SSRF protection in `url-validator.ts`; `path.sep` storage containment; `<evidence trusted="false">` prompt isolation.
- **Gaps:**
  1. `handleTwilioVoiceWebhook` & `handleTwilioStatusCallback` lack `X-Twilio-Signature` validation and rate limiting.
  2. `persistTwilioTurnToInbox` falls back to `prisma.tenant.findFirst()` when `tenantIdHint` is `null` (cross-tenant risk if multiple tenants exist without `agentId`).
  3. `/playground/chat` and `/playground/lead` lack `authenticate` middleware.
  4. `persistTwilioTurnToInbox` does not emit `inboxGateway.broadcastToTenant()` and uses `senderType: 'AI_AGENT'` instead of `'BOT'`/`'AGENT'`.

---

## L. Complete Data-Flow Diagrams (Actual Code)

### 1. Document Ingestion, Chunking, Embedding & Indexing Flow
```mermaid
flowchart LR
    A[Multipart Upload / Crawl URL] --> B[sniffAndValidateFormat]
    B --> C[StorageAdapter: local ./uploads]
    C --> D[PdfExtractor / DocxExtractor / CsvExtractor / TextExtractor]
    D --> E[(knowledge_documents: EXTRACTED)]
    E --> F[KnowledgeIndexWorker: FOR UPDATE SKIP LOCKED]
    F --> G[ProseChunker js-tiktoken + H1>H2>H3 / CsvChunker]
    G --> H[GeminiEmbeddingAdapter: gemini-embedding-001 768d]
    H --> I[(knowledge_chunks: vector 768 + HNSW + GIN FTS)]
```

### 2. Hybrid Retrieval & Orchestrator Answer Generation
```mermaid
flowchart TB
    Q[User Query] --> QC[classifyQuery: CHITCHAT / STATIC_KB / DYNAMIC_TXN / HYBRID]
    QC -->|STATIC_KB / HYBRID| EMB[Gemini query embedding 768d]
    EMB --> D[PgVectorStore HNSW <=> ]
    QC -->|STATIC_KB / HYBRID| L[LexicalSearchService GIN FTS + ILIKE]
    D & L --> RRF[reciprocalRankFusion k=60]
    RRF --> RR[MockRerankerAdapter]
    RR --> EV[EvidenceRegistry: ID:n + evidence tags]
    QC -->|DYNAMIC_TXN / HYBRID| DT[DynamicToolsRegistry: Order / Appt / Lead]
    EV & DT --> LLM[Sarvam 105B / Gemini 3.8 Flash]
    LLM --> CV[extractValidCitations + stripCitationsForTts]
```

### 3. Twilio Call & Transcript-to-Inbox Flow
```mermaid
sequenceDiagram
    participant C as Customer Phone
    participant T as Twilio (<Gather> + Polly.Aditi)
    participant B as Fastify (handleTwilioVoiceWebhook)
    participant O as KnowledgeOrchestrator
    participant DB as Neon Postgres (InboxConversation/Activity)
    participant UI as UAT11 Inbox UI

    C->>T: Speaks question (hi-IN)
    T->>B: POST /telephony/twilio/webhook (SpeechResult, CallSid, From)
    B->>O: respond(tenantId from agentId or null, history=[])
    O-->>B: spokenReply + ragMetadata
    B-->>DB: persistTwilioTurnToInbox (async upsert + 2 InboxActivity)
    B-->>T: TwiML <Say voice="Polly.Aditi">spokenReply</Say>
    T-->>C: Plays audio
    Note over DB,UI: GAP: UAT11 Inbox UI currently reads /playground/lead & mocks, NOT /api/v1/inbox/conversations
```

---

## N, O & P. Implementation Gaps, Risks & Prioritized Roadmap

1. **P0 — Fix Playground Auth Header & Citations UI (`UAT11/.../playground/page.tsx`):** Switch `/playground/chat` `fetch()` to `apiClient` so `Authorization` + `x-tenant-id` are sent (enabling real tenant RAG), and render `data.citations`.
2. **P0 — Pass `agentId` in `makeTwilioCall` & Add Twilio Conversation History:** Include `agentId` in `makeTwilioCall` webhook URL so `handleTwilioVoiceWebhook` resolves `tenantId` + `knowledgeDocsJson`, and load recent `InboxActivity` turns for `callSid` so Twilio calls are multi-turn.
3. **P0 — Connect Unified Inbox UI to `GET /api/v1/inbox/conversations` & `/ws/v1/inbox`:** Replace hardcoded mocks in `UAT11/.../(crm)/inbox/page.tsx` with real Inbox API + WebSocket updates, and call `inboxGateway.broadcastToTenant` in `persistTwilioTurnToInbox`.
4. **P1 — Twilio Webhook Security:** Add `X-Twilio-Signature` HMAC validation (`TWILIO_AUTH_TOKEN`) and remove `prisma.tenant.findFirst()` fallback in `persistTwilioTurnToInbox`.
5. **P1 — Reranker:** Configure `COHERE_API_KEY` and `RERANKER_PROVIDER=cohere` (currently `mock`).
