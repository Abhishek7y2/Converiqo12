# 02 — Actual Architecture & Component Relationships

## 1. High-Level Architecture Verification
The platform is a **modular monolith** (Fastify + TypeScript backend, Next.js 15 unified frontend) with optional standalone worker execution (`backend/src/worker.ts`).

### Verified Implemented Planes
1. **HTTP API & Auth Plane (`backend/src/app.ts`):**
   - Fastify v4 with `trustProxy: true`, `bodyLimit: env.MAX_UPLOAD_SIZE_BYTES` (20 MB), CORS allowlist, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit` (120 req/min global, 10 req/min on `/api/v1/login` & `/api/v1/auth/login`).
   - JWT (`authMiddleware.ts`) + DB-backed `tenantGuard.ts` + `rbacGuard.ts` (`requirePermission`).
2. **Real-Time WebSocket Plane (`backend/src/server.ts:25-27`):**
   - `/ws/v1/twilio-stream` (`TwilioStreamGateway`, `maxPayload: 64 KB`)
   - `/ws/v1/inbox` (`InboxGateway`, single-use ticket auth)
   - `/ws/v1/whatsapp` (`WhatsAppGateway`)
3. **Voice AI & Telephony Plane (`backend/src/modules/voice/`):**
   - `VoiceAgentController` (`agent.controller.ts`) + `telephony-provider.ts` (mutually exclusive Twilio primary / Exotel failover)
   - `ProviderRouter` (`providers/provider-router.ts`) with `CircuitBreaker` + LLM hedging
   - `TenantIsolationService` (`tenant-isolation.ts`) for concurrency, RPM, monthly minutes, and LLM/TTS bulkheads
4. **RAG & AI Orchestration Plane (`backend/src/modules/knowledge/` & `ai-orchestrator/`):**
   - `KnowledgeService` -> `PgVectorStore` / `QdrantVectorStore` + `MemoryVectorCache` (512 MB / 50k chunks per tenant) + `LexicalSearchService` + `reciprocalRankFusion` + `ContextAssemblyService`
   - `KnowledgeOrchestrator` (`orchestrator.service.ts`) -> `GuardrailService` + `EvidenceRegistry` + `DynamicToolsRegistry` + `ChatMemoryService`
5. **Async Worker Plane:**
   - `KnowledgeIndexWorker` (1s poll, `FOR UPDATE SKIP LOCKED`), `CrawlerWorker`, `VoiceWorkers` (BullMQ `recording-ingest`, `post-call-analysis`, `crm-sync`), `WorkflowExecutionWorker`, `WhatsAppAiQueue`.

---

## 2. Critical Disconnections & Mismatches Found

| Finding ID | Component | Status | Evidence |
|---|---|---|---|
| **ARCH-01** | `ProviderRouter` vs `TenantIsolation` | **Implemented but disconnected** | `tenant-isolation.ts:49-53` defaults `allowedProviders.llm` to `['sarvam', 'groq', 'gemini']` and `tts` to `['sarvam-bulbul', 'cartesia']`, whereas `adapters.ts` names them `'sarvam-105b'`, `'groq-llama-70b'`, `'gemini-flash'`, `'sarvam-bulbul-v3'`, `'cartesia-sonic'`. Exact `.includes()` in `provider-router.ts:248,480` rejects all providers for default tenants, forcing non-streaming fallback. |
| **ARCH-02** | `MemoryVectorCache` + `QdrantVectorStore` | **Implemented with conflict** | `QdrantVectorStore.persistDocumentIndex` (`qdrant.store.ts:188-203`) writes text-only rows to Postgres without embeddings. Calling `getSmallKbForCag` caches an empty `[]` entry in `MemoryVectorCache` (`memory-vector-cache.ts:231`), causing `getSiblingChunksFromMemory` to return `[]` instead of `null` and skip Prisma sibling lookup. |
| **ARCH-03** | Streaming Voice Guardrails | **Partially implemented** | `KnowledgeOrchestrator.respond()` enforces both `evaluateUserInput` and `sanitizeAndVerifyOutput`, whereas streaming `prepareVoiceTurnContext()` ignores `inputGuard.allowed === false` (`orchestrator.service.ts:138-142`) and `twilio-stream.gateway.ts:1396-1417` bypasses `sanitizeAndVerifyOutput` & `forbiddenWords`. |
| **ARCH-04** | Exotel Failover + Streaming | **Partially implemented** | `telephony-provider.ts:175` points Exotel to the `<Gather>` `webhookUrl` (not `<Connect><Stream>`), and `verifyTwilioSignature` rejects non-Twilio callbacks when `TWILIO_VALIDATE_SIGNATURE=true`. |
