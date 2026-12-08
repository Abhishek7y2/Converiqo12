# 09 — Testing Audit

## 1. Test Inventory (`backend/tests/` — 54 Files)
Configured via `backend/vitest.config.ts` (`environment: 'node'`, `fileParallelism: false`, `pool: 'forks'`).

- **Unit Tests (15+ files):** `cartesia.test.ts`, `embedding-adapters.test.ts`, `guardrails.test.ts`, `memory-vector-cache.test.ts`, `provider-router.test.ts`, `stage2-extractors.test.ts`, `stage3a-chunking.test.ts`, `stage5-orchestrator.test.ts`, `stage7-rag-eval.test.ts`, `voice-harness.test.ts`, `voice-humanize.test.ts`, `voice-observability.test.ts`, `voice-queues.test.ts`, `voice-reliability-fixes.test.ts`, `voice-tenant-isolation.test.ts`.
- **HTTP/API Integration (21 files, `mockDb.ts`):** `sprint1`–`sprint8`, `sprint10`–`sprint14`, `observability.test.ts`, `phase3-enterprise.test.ts`, `voice-dashboard-metrics.test.ts`, `voice-metrics-pricing-postcall.test.ts`.
- **WebSocket / Real-time (9 files):** `session-registry.test.ts`, `sprint14-customer-journey.test.ts`, `sprint14-entity-journey.test.ts`, `sprint14-unified-inbox.test.ts`, `sprint15.test.ts`, `voice-latency-optimization.test.ts`, `voice-live-guards.test.ts`, `voice-security.test.ts`, `voice-turn-taking.test.ts`.
- **E2E & Load:** `e2e/master_revenue_flow.spec.ts`, `load/load-benchmark.spec.ts`, `load/voice_webrtc_load.js`, `load/whatsapp_load.js`.

## 2. Executed Test Results (Observed in This Session)
- **After Final Edit (`task-8050`):** `npx tsc --noEmit` (exit `0`) + `3 / 3` voice suites passed (**`31 / 31` tests**): `sprint13-agent-context-binding.test.ts` (17), `voice-turn-taking.test.ts` (7), `tier3-streaming.test.ts` (7).
- **Earlier Full RAG + Voice Run (`task-7937`):** `13 / 13` files passed (**`136 / 136` tests**), including `guardrails.test.ts` (7), `memory-vector-cache.test.ts` (3), `crawler.test.ts` (37), `sprint8.test.ts` (21), `rag-retrieval-optimization.test.ts` (17), `stage2`–`stage7`, `embedding-adapters.test.ts` (7).
- **Remaining 41 test files** (`sprint1`–`7`, `sprint10`–`12`, `sprint14`–`15`, `load/*`, `e2e/*`): **NOT EXECUTED IN THIS SESSION**.

## 3. Missing Test Coverage
1. Live PSTN end-to-end call test measuring `voice_first_audio_out_ms` under real Twilio + Deepgram/AssemblyAI + Cartesia.
2. Load test validating 50–500 concurrent WebSocket calls (CPU/event-loop saturation & Prisma pool).
3. `ProviderRouter` + `TenantIsolation` default `allowedProviders` integration test (which would have caught `ARCH-01`).
