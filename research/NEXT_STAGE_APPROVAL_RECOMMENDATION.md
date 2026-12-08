# Next-Stage Approval Recommendation

---

## 1. Separate Decisions

| Stage | Decision | Rationale |
| :--- | :--- | :--- |
| **Stage 3B** (Parent-Child Chunks & DB Migration) | **HOLD** | Zero live channels use RAG today. Existing `±1` sibling expansion + Stage 3A ancestor headings + `js-tiktoken` already cover context needs. Defer Stage 3B until Stage 5 is live and real query metrics justify the migration. |
| **Stage 5** (Shared `KnowledgeOrchestrator` + Live Channel Wiring) | **GO (Recommended Next)** | Highest business & product impact: connects real `gemini-embedding-001` RAG + authorized dynamic CRM/Order tools to AI Playground and Twilio Voice with feature-flag rollback (`USE_UNIFIED_ORCHESTRATOR`). |

---

## 2. Stage 5 Implementation Scope (Upon Approval)
- **New Files (`backend/src/modules/ai-orchestrator/`):** `orchestrator.service.ts`, `query-classifier.ts`, `dynamic-tools.registry.ts`, `evidence-registry.ts`, `citation-validator.ts`, `orchestrator.types.ts`.
- **Modified Files:** `backend/src/config/env.ts` (`USE_UNIFIED_ORCHESTRATOR` flag, default `false` until verified), `backend/src/modules/voice/agent.controller.ts` (`playgroundChat`, `handleTwilioVoiceWebhook`), `backend/src/modules/voice/agent.service.ts` (`assembleContext`).
- **Database Migration:** None required for Stage 5 MVP (existing `voice_agents`, `knowledge_documents`, `knowledge_chunks`, `leads`, `orders` tables suffice).
- **Tests Required:** Unit + integration tests for `KnowledgeOrchestrator` (Static KB routing, Dynamic tool routing, Hybrid routing, missing-KB abstention, `[ID:n]` citation validation, prompt-injection resistance, and cross-tenant isolation).
- **Rollback Strategy:** Flip `USE_UNIFIED_ORCHESTRATOR=false` in `.env` to immediately restore prior `playgroundChat` / Twilio behavior.

---

**STOPPING HERE:** Awaiting your explicit approval to begin **Stage 5 (`KnowledgeOrchestrator`)** (or **Stage 3B** if you prefer).
