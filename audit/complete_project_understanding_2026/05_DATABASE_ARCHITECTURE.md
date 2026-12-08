# 05 — Database Architecture (PostgreSQL, MongoDB, Qdrant, Redis)

## 1. PostgreSQL & Prisma (`backend/prisma/schema.prisma`)
- **Scale:** **66 models**, **28 enums**, **20 migrations** (`0001`–`0021`, `0009` skipped).
- **Core Domain Groups:**
  - *Tenancy & Auth:* `Tenant`, `User`, `TenantMembership`, `Role`, `Permission`, `RolePermission`, `MembershipRole`, `RefreshTokenSession`, `AuditLog`.
  - *CRM & Operations:* `Lead`, `LeadSource`, `LeadActivity`, `Organization`, `Contact`, `Pipeline`, `PipelineStage`, `Deal`, `DealStageHistory`, `EntityJourneyEvent`, `Task`, `FollowUp`, `Appointment`, `FieldVisit`, `ReminderJob`.
  - *Finance:* `Product`, `Warehouse`, `WarehouseStock`, `StockMovement`, `Order`, `Quotation`, `Invoice`, `Payment`, `TenantWallet`, `WalletTransaction`.
  - *Knowledge & Crawler:* `KnowledgeDocument`, `KnowledgeChunk` (`embedding Unsupported("vector(768)")?`), `KnowledgeIndexJob`, `KnowledgeWebSource`, `KnowledgeCrawlJob`, `KnowledgeCrawledPage`.
  - *Voice, WhatsApp, Inbox, Automation:* `VoiceAgent`, `CustomTool`, `WhatsAppAccount`, `WhatsAppPhoneNumber`, `WhatsAppConversation`, `WhatsAppMessage`, `WhatsAppTemplate`, `WhatsAppCampaign`, `WhatsAppFlow`, `InboxConversation`, `InboxActivity`, `AutomationWorkflow`, `WorkflowExecution`, `WorkflowOutbox`, `ProviderCredential`.

## 2. Indexes & Multi-Store Usage
- **`knowledge_chunks` Indexes:** `pkey (id)`, `(tenantId, documentId)`, `(tenantId, chunkIndex)`, `GIN (to_tsvector('english', content))`, `HNSW (embedding vector_cosine_ops)`.
- **MongoDB (`config/mongodb.ts`):** Optional GridFS (`knowledge_pdfs`) when `STORAGE_DRIVER=mongodb` + `chat_transcripts`.
- **Qdrant (`qdrant.store.ts`, `chat-memory.service.ts`):** Optional vector store (`voice_knowledge_base`) & `chat_memory` (768-d Cosine) when `VECTOR_STORE=qdrant`.
- **Redis (`config/redis.ts`, `ioredis`):** Upstash REST for `kb:ver:{tenantId}` & session heartbeats; `ioredis` for BullMQ, `LayeredCacheStore`, `streamToken` JTI, and `tenantIsolation` quotas.

## 3. Database Risks & Inconsistencies
- **Cross-Tenant Query Gaps:** Several `agent.controller.ts` methods (`getSessionDetails`, `playAgentSample`, `getCampaign`, `createCampaign`) query without `tenantId` in `where`.
- **Transaction Timeout:** Fixed in `pgvector.store.ts:176` (`{ timeout: 120_000, maxWait: 15_000 }`).
- **Connection Pool:** Default `PrismaClient` pool can face `P2024` exhaustion at 100–500 concurrent calls.
