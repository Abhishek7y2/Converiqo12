# 12 — Redis, Queues & Workers

## 1. Redis Topology
- **Upstash REST (`config/redis.ts`):** `getTenantKbVersion`, `bumpTenantKbVersion`, `getRedisJson`, `setRedisJson` (`800 ms` timeout). Used by RAG cache & `VoiceSessionRegistry` 5s heartbeats.
- **`ioredis` (`REDIS_URL`):** Used by BullMQ, `LayeredCacheStore` (L1 + L2 + `cache:invalidate` pub/sub), `VoiceSessionRegistry` janitor, `voice-security.ts` (`jti` replay), `tenant-isolation.ts` quotas, `inbox-ticket-store.ts`.

## 2. Background Workers & Queues
| Worker / Queue | Mechanism | Responsibility | Retry / Idempotency |
|---|---|---|---|
| `KnowledgeIndexWorker` | Postgres `FOR UPDATE SKIP LOCKED` (1s poll) | Chunking, Gemini embeddings, `PgVectorStore` / `Qdrant` | 5-min lease, 5 attempts, backoff |
| `CrawlerWorker` | Postgres poll | Web crawling, HTML cleaning, auto-enqueue indexing | Per-job status |
| `voiceQueues` (`recording-ingest`, `post-call-analysis`, `crm-sync`, `voice-dlq`) | BullMQ (`concurrency: 4`) or `InMemoryVoiceQueue` | Archive Twilio recordings, LLM call analysis, CRM sync | `jobId = "${callSid}:${recordingSid}"`, DLQ |
| `WhatsAppAiQueue` | BullMQ (`converiqo-whatsapp-ai`) | Grounded RAG auto-reply on inbound WhatsApp text | `wa-ai:${tenantId}:${msgId}`, 3 attempts |
| `WorkflowExecutionWorker` | `WorkflowOutbox` + BullMQ | Automation DAG execution (`WORKFLOW_EXECUTION_ENABLED`) | Outbox + DLQ |

## 3. Risks
- **Upstash REST Heartbeat Load:** 5s `fetch` per active call (`100` calls = `20` REST POSTs/s).
- **In-Memory Queue Fallback:** `InMemoryVoiceQueue.seenJobIds` (`voice-queues.ts:55`) grows unbounded if `REDIS_URL` is absent.
