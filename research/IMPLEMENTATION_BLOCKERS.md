# Converiqo Enterprise — Implementation Blockers & Infrastructure Dependencies

**Last Updated:** 2026-11-26 (Post-Phase 3)

| Item | Status | Blocker / Dependency | Impact & Fallback |
| :--- | :--- | :--- | :--- |
| **Task 3.7 — Cohere Reranker** | `BLOCKED` | `COHERE_API_KEY` not set in `backend/.env` (`RERANKER_PROVIDER=mock`) | Hybrid BM25 + pgvector (`gemini-embedding-001`) + RRF remains active without Cohere dependency |
| **Live Meta WhatsApp Delivery** | `INFRA_CONFIG_REQUIRED` | Tenant must save a live `WHATSAPP_META` (`accessToken`, `phoneNumberId`) credential in `/api/v1/vault/credentials` | Outbound messages safely remain `PENDING` without faking `SENT` |
| **Live Razorpay Webhooks** | `INFRA_CONFIG_REQUIRED` | `RAZORPAY_WEBHOOK_SECRET` must be set in production `.env` | Fails closed (`400 BadRequestError`) when missing |
| **BullMQ Background Queues** | `INFRA_CONFIG_REQUIRED` | Live Redis server required (`REDIS_URL` / `REDIS_HOST:6379`) | Webhook persistence & DB operations continue safely when Redis is offline |
