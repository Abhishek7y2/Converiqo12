# 17 — Architectural Gaps & Risks Register

| Finding ID | Description | Severity | Affected Module | Exact Source Location | Root Cause | Recommended Solution |
|---|---|---|---|---|---|---|
| **ARCH-01** | Default `allowedProviders` mismatch disables streaming LLM/TTS | **HIGH** | Voice / ProviderRouter | `tenant-isolation.ts:49-53`, `adapters.ts:143-327` | Exact string mismatch (`sarvam` vs `sarvam-105b`) | Align `tenant-isolation.ts` defaults with `adapters.ts` names |
| **SEC-01** | Public unauthenticated Playground/LiveKit/Twilio status routes | **CRITICAL** | Voice Routes | `agent.routes.ts:44-62, 108` | Missing `authenticate` + `tenantGuard` | Add auth/tenant middleware or signed widget tokens |
| **SEC-02** | Cross-tenant `findFirst()` / hardcoded UUID fallbacks | **CRITICAL** | Voice Controller | `agent.controller.ts:839, 1001, 1019, 1385, 1937` | Legacy fallback when `req.tenant` absent | Strictly require `req.tenant!.id` |
| **SEC-03** | Streaming voice bypasses input refusal & output guardrails | **HIGH** | Orchestrator / Stream | `orchestrator.service.ts:138-142`, `twilio-stream.gateway.ts:1396` | `prepareVoiceTurnContext` ignores `allowed === false` | Short-circuit on block; filter streaming clauses |
| **RAG-01** | `MemoryVectorCache` caches `[]` for Qdrant tenants | **HIGH** | Knowledge Cache | `memory-vector-cache.ts:231` | Postgres rows lack `embedding` when `VECTOR_STORE=qdrant` | Skip `setTenantRecords` if `records.length === 0` |
| **VOICE-01** | `sttStream.send` runs during `isAiSpeaking` & `inEchoCooldown` | **MEDIUM** | TwilioStreamGateway | `twilio-stream.gateway.ts:895` | No echo gate on streaming STT frames | Gate or discard echo-window transcripts after testing |
| **VOICE-02** | `speculativeRag.abortController` disconnected & missing persona | **MEDIUM** | TwilioStreamGateway | `twilio-stream.gateway.ts:1036-1046` | `AbortSignal` not passed to `prepareVoiceTurnContext` | Thread `AbortSignal` & `buildVoicePersonaInstructions` |
