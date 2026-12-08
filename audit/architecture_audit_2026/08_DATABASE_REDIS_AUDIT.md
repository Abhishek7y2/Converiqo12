# 08 — Database, Redis & Caching Audit

## 1. PostgreSQL & Prisma (`backend/prisma/schema.prisma`)
- **Scope:** 66 models, 28 enums, 20 migrations (`0001`–`0021`, `0009` skipped).
- **Indexes on `knowledge_chunks`:**
  - `knowledge_chunks_pkey` (`id`)
  - `knowledge_chunks_tenantId_documentId_idx` (`tenantId`, `documentId`)
  - `knowledge_chunks_tenantId_chunkIndex_idx` (`tenantId`, `chunkIndex`)
  - `knowledge_chunks_content_fts_idx` (`GIN` on `to_tsvector('english', content)`)
  - `knowledge_chunks_embedding_hnsw_idx` (`HNSW` on `embedding vector_cosine_ops`)
- **Pooling:** Default `PrismaClient` pool (`config/database.ts:9-13`); interactive `$transaction` in `pgvector.store.ts:176` uses `{ timeout: 120_000, maxWait: 15_000 }`.

## 2. Redis & Caching Layers
1. **Upstash REST (`config/redis.ts`):** `getTenantKbVersion`, `bumpTenantKbVersion`, `getRedisJson`, `setRedisJson` (`800 ms` AbortController timeout). Used for `rag:res:v{kbVer}:...` and `VoiceSessionRegistry` 5s heartbeats.
2. **`ioredis` (`REDIS_URL`):** Used by BullMQ (`voiceQueues`, `WhatsAppAiQueue`, `BullMQWorkflowQueue`), `LayeredCacheStore` (L1 Map + L2 Redis + `cache:invalidate` pub/sub), `VoiceSessionRegistry`, `voice-security.ts` (`jti` replay), `tenant-isolation.ts` (concurrency/RPM).
3. **In-Memory Caches:**
   - `MemoryVectorCache` (`512 MB` max, `50,000` chunks/tenant, `20` tenants LRU) — verified `1.08 ms` vector search & `0.33 ms` CAG lookup.
   - `KnowledgeService.searchResultCache` (`5 min` TTL) & `queryEmbeddingCache` (`15 min` TTL, max `500`).
   - `KnowledgeOrchestrator.ragCache` (`60 s` TTL, keyed with `kbVer`).

## 3. Consistency & Scale Risks
- **Stale/Split-Brain Risk:** `VoiceSessionRegistry` writes heartbeats via Upstash REST `fetch` while `runJanitorCycle` reads via `ioredis` `SCAN`.
- **Unbounded Maps:** `VoiceAgentController.activeTwilioCalls` (`agent.controller.ts:70`) and `InMemoryVoiceQueue.seenJobIds` (`voice-queues.ts:55`) have no TTL eviction.
- **Qdrant + `MemoryVectorCache` Bug:** Empty `[]` cached for Qdrant tenants skips Prisma sibling lookup in `ContextAssemblyService`.
