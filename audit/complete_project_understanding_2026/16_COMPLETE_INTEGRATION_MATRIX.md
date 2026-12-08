# 16 — Complete Integration Matrix

| Source Module | Destination Module | Integration Method | API / Event / Queue | Actual Status | Evidence | Missing Work |
|---|---|---|---|---|---|---|
| **Frontend** | **Backend** | HTTP REST + WS + SSE | `/api/v1/*`, `/ws/v1/*`, `chat-stream` | **Implemented (partial)** | `api-client.ts`, `inboxService.ts`, `voiceAgentService.ts` | ~20 frontend pages mocked/stubbed |
| **CRM** | **Voice AI** | Service + DB | `VoiceAgentService.assembleContext`, `makeTwilioCall` | **Implemented** | `agent.service.ts:504`, `agent.controller.ts:2436` | Lock down public `/playground/*` |
| **CRM** | **WhatsApp** | Service + DB | `startConversation`, `validateAudience` | **Implemented** | `whatsapp.service.ts:182`, `whatsapp-campaign.service.ts:372` | Campaign dispatch gated (503) |
| **Voice AI** | **RAG** | In-process | `prepareVoiceTurnContext`, `respond()` | **Implemented** | `twilio-stream.gateway.ts:1307`, `orchestrator.service.ts:126` | Fix `Qdrant` + `MemoryVectorCache` |
| **WhatsApp** | **RAG** | BullMQ + In-process | `WhatsAppAiQueue` -> `orchestrator.respond()` | **Implemented** | `whatsapp-ai.queue.ts:163` | — |
| **Voice AI** | **CRM** | BullMQ + Prisma | `DynamicToolsRegistry`, `voice-workers.ts` | **Implemented** | `voice-workers.ts:82`, `agent.controller.ts:3161` | Persist `no-answer`/`busy` status |
| **WhatsApp** | **CRM** | Webhook + Prisma | `processSingleInboundMessage` -> `leadService` | **Implemented** | `whatsapp-webhook.service.ts:238` | — |
| **Backend** | **PostgreSQL** | Prisma ORM + Raw SQL | `PgVectorStore`, `LexicalSearchService` | **Implemented** | `database.ts`, `pgvector.store.ts` | Add `tenantGuard` RAM cache |
| **Backend** | **Redis** | `ioredis` + Upstash REST | BullMQ, `LayeredCacheStore`, `kb:ver` | **Implemented** | `redis.ts`, `cache-store.ts`, `voice-queues.ts` | Replace 5s REST heartbeats |
| **Backend** | **Qdrant** | `@qdrant/js-client-rest` | `QdrantVectorStore`, `ChatMemoryService` | **Config-dependent** | `qdrant.store.ts`, `chat-memory.service.ts` | Fix `MemoryVectorCache` empty `[]` |
| **Workers** | **Database** | Prisma + `FOR UPDATE` | `KnowledgeIndexWorker`, `CrawlerWorker` | **Implemented** | `knowledge-index.worker.ts`, `crawler.worker.ts` | — |
| **Backend** | **AI Providers** | HTTPS + WS + SSE | `ProviderRouter`, `GeminiEmbeddingAdapter` | **Partially broken** | `adapters.ts`, `provider-router.ts` | Fix `ARCH-01` `allowedProviders` |
