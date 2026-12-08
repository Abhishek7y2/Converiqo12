# Stage 5 — Unified `KnowledgeOrchestrator` Implementation Summary

**Status:** Implemented & Verified (`USE_UNIFIED_ORCHESTRATOR` feature-flagged, default `false`)  
**Stage 3B Status:** Remained **ON HOLD** (zero schema/migration changes).

---

## 1. Changed & Added Files

### New Files (`backend/src/modules/ai-orchestrator/`)
1. `orchestrator.types.ts` — Core request/response, citation, and dynamic tool contracts.
2. `query-classifier.ts` — Fast deterministic classifier (`CHITCHAT | STATIC_KB | DYNAMIC_TXN | HYBRID`) supporting English, Hindi, and Hinglish.
3. `evidence-registry.ts` — Run-scoped `[ID:n]` handle registry, `sha256` snippet deduplication, and `<evidence trusted="false">` prompt-injection isolation.
4. `citation-validator.ts` — Validates cited `[ID:n]` markers against served evidence and provides `stripCitationsForTts()` for natural voice playback.
5. `dynamic-tools.registry.ts` — Tenant-scoped, fail-closed read-only lookups for Orders, Appointments, and CRM Leads.
6. `orchestrator.service.ts` — `KnowledgeOrchestrator` coordinating tenant checks, bounded timeouts (`3.5s` retrieval, `2.5s` tools, `10s` LLM), grounded generation, fallback replies, and `MetricsService` telemetry.
7. `channel-adapters.ts` — Reusable adapters: `toPlaygroundRequest`, `toTwilioVoiceRequest`, `toWhatsAppRequest`, `toWebChatRequest`, `toCrmCopilotRequest`.
8. `index.ts` — Module exports.

### Modified Existing Files
1. `backend/src/config/env.ts` — Added `USE_UNIFIED_ORCHESTRATOR` (`false` default).
2. `backend/src/modules/voice/agent.controller.ts` —
   - `playgroundChat`: When `USE_UNIFIED_ORCHESTRATOR=true`, resolves optional verified JWT + `TenantMembership` (never trusts `body.tenantId`), routes through `knowledgeOrchestrator.respond(toPlaygroundRequest(...))`, and returns `citations`, `ragRunId`, `classification`, `grounded`, and `retrievalMs`.
   - `handleTwilioVoiceWebhook`: When `USE_UNIFIED_ORCHESTRATOR=true`, resolves active `VoiceAgent` (`status === 'active'`) + `knowledgeDocsJson`, routes through `knowledgeOrchestrator.respond(toTwilioVoiceRequest(...))`, and speaks `spokenReply` (with `[ID:n]` markers stripped).
3. `backend/tests/stage5-orchestrator.test.ts` — Unit & security tests for Stage 5.

---

## 2. Key Architecture Decisions
1. **Static vs. Dynamic Separation:** Static KB facts come only from `knowledgeService.searchKnowledge`; live transactional state (orders, appointments, leads) comes only from `DynamicToolsRegistry` (`tenantId` + `callerPhone`/`orderNumber` required).
2. **Fail-Closed Auth in Unauthenticated Routes:** Because `/playground/chat` does not enforce `authenticate` middleware globally, `playgroundChat` only enables tenant RAG when a valid `Bearer` JWT + `ACTIVE` `TenantMembership` is verified; unauthenticated requests run with `tenantId: null` (zero cross-tenant leakage).
3. **Bounded Timeouts for Voice Latency:** Retrieval (`3.5s`), dynamic tools (`2.5s`), and LLM (`10s`) are bounded with `withTimeout()` and degrade to grounded fallback replies instead of hanging calls.
4. **Zero-Risk Rollback:** `USE_UNIFIED_ORCHESTRATOR=false` (default) preserves 100% of existing behavior.

---

## 3. Remaining Implementation Gaps (Future Stages)
1. **WhatsApp, Web Chat & CRM Runtime Wiring:** Reusable adapters (`toWhatsAppRequest`, `toWebChatRequest`, `toCrmCopilotRequest`) are implemented; wiring them into `whatsapp-webhook.service.ts` and Web Chat routes can be enabled incrementally.
2. **Frontend Playground Citations UI:** `playgroundChat` now returns `citations[]` when `USE_UNIFIED_ORCHESTRATOR=true`; frontend Playground UI can render clickable document/page badges.
3. **Stage 7 Evaluation & Stage 8 ACLs:** Automated golden-dataset evaluation (`Recall@K`, `MRR`, `Faithfulness`) and per-document `accessScope` ACLs remain for Stages 7–8.
