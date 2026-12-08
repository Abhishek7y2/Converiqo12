# Channel RAG Integration Matrix (Post-Stage-3A Audit)

| Channel | Current Entry Point | Current LLM / Retrieval Behavior | Calls `searchKnowledge`? | Target Stage 5 Integration |
| :--- | :--- | :--- | :--- | :--- |
| **Knowledge Hub Sandbox** | `POST /api/v1/knowledge/search` (`knowledge.routes.ts`) | Direct hybrid RAG search (no LLM) | **YES** | Keep as direct retrieval/debug API |
| **AI Playground** | `POST /api/v1/voice/playground/chat` (`agent.controller.ts:334`) | **BYPASSES RAG.** Uses `body.systemPrompt` or `human-like-instructions.ts` -> `sarvamVoiceService` (`sarvam-105b-conversations`) | **NO** | Route through `KnowledgeOrchestrator.respond()` (feature-flagged `USE_UNIFIED_ORCHESTRATOR`), return `citations[]` |
| **AI Voice (Twilio PSTN)** | `POST/GET /api/v1/voice/telephony/twilio/webhook` (`agent.controller.ts:2004`) | **BYPASSES RAG.** Stateless (`[]` history), `human-like-instructions.ts` -> `geminiVoiceService` / `sarvamVoiceService` | **NO** | Lookup bound `VoiceAgent` + `knowledgeDocsJson`, call `KnowledgeOrchestrator.respond()`, strip `[ID:n]` before `<Say>` TTS |
| **Voice `assembleContext`** | `POST /api/v1/voice/agents/:id/context` (`agent.service.ts:470`) | Calls `knowledgeService.searchKnowledge` + `promptBinder`, returns `isRunnable: false` | **YES (unused)** | Refactor to invoke `KnowledgeOrchestrator.prepareContext()` |
| **WhatsApp** | `whatsapp-webhook.service.ts` + `whatsapp.service.ts` | Correlates CRM Contact/Lead, stores messages, manual agent reply only | **NO** | Phase 2 of Stage 5: optional opt-in auto-reply hook calling `KnowledgeOrchestrator.respond()` |
| **Web Chat UI** | `Abhishek_Yadav.../src/app/voice/chats/*.tsx` | UI-only / static (no backend LLM/RAG endpoint wired) | **NO** | Wire to shared `POST /api/v1/ai/chat` backed by `KnowledgeOrchestrator` |
| **CRM** | `backend/src/modules/crm/leads/lead.scoring.ts` | Deterministic rule-based scoring (`1.0.0-deterministic`); no LLM | **NO** | No forced RAG; optional CRM Copilot endpoint later via `KnowledgeOrchestrator` |
