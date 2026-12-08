# 12 — Recommendations & Roadmap

*(All items below are **recommendations**, not implemented functionality.)*

| Priority | Recommendation | Complexity | Target Files |
|---|---|---|---|
| **P0** | Align `tenant-isolation.ts:49-53` `allowedProviders` with `adapters.ts` names (`sarvam-105b`, `groq-llama-70b`, `sarvam-bulbul-v3`, `cartesia-sonic`) so streaming LLM/TTS actually activates. | Low | `tenant-isolation.ts` |
| **P0** | Lock down public `/playground/*`, `/livekit/*`, `/telephony/twilio/status` routes and remove `findFirst()` / hardcoded tenant fallbacks in `agent.controller.ts`. | Medium | `agent.routes.ts`, `agent.controller.ts` |
| **P0** | Enforce `inputGuard.allowed === false` in `prepareVoiceTurnContext()` and strip `[ID:n]` / secrets / `forbiddenWords` on streaming clauses before TTS. | Low | `orchestrator.service.ts`, `twilio-stream.gateway.ts` |
| **P1** | Fix `MemoryVectorCache` + `QdrantVectorStore` conflict (do not cache empty `[]` when `embeddingText` is absent). | Low | `memory-vector-cache.ts` |
| **P1** | Gate `sttStream.send` or discard transcripts during `inEchoCooldown` / `isAiSpeaking` echo window (with live echo testing). | Medium | `twilio-stream.gateway.ts` |
| **P1** | Wire `speculativeRag.abortController.signal` into `prepareVoiceTurnContext()` and pass `buildVoicePersonaInstructions`. | Low | `twilio-stream.gateway.ts`, `orchestrator.service.ts` |
| **P1** | Add 60s in-memory cache to `tenantGuard` to drop HTTP API latency from `~565 ms` to `< 5 ms`. | Low | `tenantGuard.ts` |
| **P2** | Replace Upstash REST 5s session heartbeats with `ioredis` `SET EX` and add TTL eviction to `activeTwilioCalls`. | Medium | `session-registry.ts`, `agent.controller.ts` |
| **P2** | Colocate backend + Neon + Qdrant in `ap-southeast-1` (Singapore) and run 50–500 call load tests. | Infra | Deployment |
