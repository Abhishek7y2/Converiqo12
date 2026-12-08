# 11 — Missing Features, Architectural Gaps & Production Risks

1. **Default `allowedProviders` Mismatch (`ARCH-01` — HIGH):** `tenant-isolation.ts:49-53` names (`'sarvam'`, `'groq'`, `'sarvam-bulbul'`, `'cartesia'`) do not match `adapters.ts` names (`'sarvam-105b'`, `'groq-llama-70b'`, `'sarvam-bulbul-v3'`, `'cartesia-sonic'`), silently disabling streaming LLM/TTS for default tenants.
2. **Streaming Voice Guardrail Bypass (`SEC-03` — HIGH):** `prepareVoiceTurnContext()` ignores `inputGuard.allowed === false`; streaming TTS bypasses `sanitizeAndVerifyOutput`, `forbiddenWords`, and `stripCitationsForTts` (may speak `[ID:0]` literally).
3. **Public Unauthenticated Voice/Playground Routes (`SEC-01` — CRITICAL):** `/playground/chat`, `/livekit/token`, `/telephony/twilio/status` lack auth/tenant guards.
4. **Cross-Tenant Fallbacks in `agent.controller.ts` (`SEC-02` — CRITICAL):** `findFirst()` / hardcoded UUID fallbacks on leads, campaigns, and dashboard CSV export.
5. **STT Echo Leakage (`twilio-stream.gateway.ts:895` — MEDIUM):** `sttStream.send(audioBuf)` runs even during `isAiSpeaking` and `inEchoCooldown`.
6. **Upstash REST Heartbeat Bottleneck (`session-registry.ts:143` — MEDIUM):** 5s HTTP `fetch` per active call instead of `ioredis` pipelining.
7. **Qdrant + `MemoryVectorCache` Conflict (`RAG-01` — HIGH):** Caching `[]` for Qdrant tenants breaks CAG and sibling lookup.
8. **Missing Live PSTN E2E & Load Evidence:** No live PSTN turn-latency or 50–500 concurrent call load-test results exist.
