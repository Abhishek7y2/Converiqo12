# 18 — Recommendations & Implementation Roadmap

*(Recommendations only — not implemented.)*

1. **Immediate (P0 — Pre-Production Blockers):**
   - Fix `ARCH-01`: Align `tenant-isolation.ts:49-53` `allowedProviders` with `adapters.ts` (`sarvam-105b`, `groq-llama-70b`, `sarvam-bulbul-v3`, `cartesia-sonic`).
   - Fix `SEC-01` & `SEC-02`: Add `[authenticate, tenantGuard, requirePermission]` to `/playground/*`, `/livekit/*`, `/telephony/twilio/status`, and remove `findFirst()` / hardcoded tenant fallbacks in `agent.controller.ts`.
   - Fix `SEC-03`: Enforce `inputGuard.allowed === false` in `prepareVoiceTurnContext()` and strip `[ID:n]` / secrets / `forbiddenWords` on streaming clauses.
2. **Short-Term (P1 — Reliability & Latency):**
   - Fix `RAG-01` (`memory-vector-cache.ts` + Qdrant) and `VOICE-02` (`speculativeRag` `AbortSignal` + persona).
   - Add 60s in-memory cache to `tenantGuard` (`~565 ms` -> `< 5 ms` HTTP APIs).
   - Enable `TWILIO_VALIDATE_SIGNATURE=true` in UAT/staging.
3. **Medium-Term (P2 — Scale & Cleanup):**
   - Replace 5s Upstash REST heartbeats with `ioredis` `SET EX` and bound `activeTwilioCalls`.
   - Colocate backend + Neon + Qdrant in `ap-southeast-1` (Singapore).
   - Wire or remove the ~20 mocked frontend pages (`WhatsAppTemplateBuilder`, `voice/campaigns/new`, `(crm)/leads/[id]`).
