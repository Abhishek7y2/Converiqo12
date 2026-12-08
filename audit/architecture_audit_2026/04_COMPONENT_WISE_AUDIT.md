# 04 — Component-Wise Audit (12-Component Voice AI Architecture)

## Component 1: Outbound Call Trigger
- **Status:** Implemented and verified (with Exotel failover partial)
- **File:** `backend/src/modules/voice/agent.controller.ts:2436-2696`, `telephony-provider.ts:109-207`
- **Findings:** `makeTwilioCall()` validates auth/tenant/RBAC, normalizes E.164, prewarms greeting, issues HMAC `streamToken` (`callSid: ''`), dispatches Twilio `Calls.json`, and fails over to Exotel on account exhaustion. Exotel failover points to `<Gather>` webhook rather than `<Connect><Stream>`.

## Component 2: PSTN Ringing & Call Lifecycle
- **Status:** Partially implemented
- **File:** `backend/src/modules/voice/agent.controller.ts:2814-2942, 3410-3453`
- **Findings:** `handleTwilioStatusCallback` updates in-memory `activeTwilioCalls` Map (unbounded) but does not persist `no-answer`/`busy`/`failed` to Postgres or release quotas. `handleTwilioRecordingCallback` enqueues durable BullMQ `recording-ingest` -> `post-call-analysis` -> `crm-sync`.

## Component 3: Twilio WebSocket Connection
- **Status:** Implemented and verified
- **File:** `backend/src/modules/voice/twilio-stream.gateway.ts:610-938`
- **Findings:** Persistent WebSocket (`/ws/v1/twilio-stream`, `maxPayload: 64 KB`), validates `tenantId` (fail-closed), single-use `streamToken` + `tenantId` match, acquires `tenantIsolation` slot, registers 5s Redis heartbeat (`VoiceSessionRegistry`), and cleans up all timers/sockets on `stop`/`close`.

## Component 4: Initial Greeting Playback
- **Status:** Implemented and verified
- **File:** `backend/src/modules/voice/twilio-stream.gateway.ts:545-608`
- **Findings:** `prewarmGreeting` now includes `recordingDisclosureText` to match `playInitialGreeting` cache key (`LayeredCacheStore` L1+Redis). Runs independently of STT open, though inbound `media` frames during greeting are still forwarded to `sttStream`.

## Component 5: Caller Audio Input
- **Status:** Implemented and verified
- **File:** `backend/src/modules/voice/twilio-stream.gateway.ts:235-270, 808-920`
- **Findings:** Native 8 kHz 8-bit mu-law 20ms (160B) frames forwarded directly to Deepgram/AssemblyAI with zero resampling. Buffered fallback wraps in 58B RIFF/WAV (`format=7`).

## Component 6: Echo Cooldown & Barge-In
- **Status:** Implemented with race conditions
- **File:** `backend/src/modules/voice/twilio-stream.gateway.ts:98-109, 535, 824-854, 1709-1760`
- **Findings:** `PLAYBACK_ECHO_COOLDOWN_MS=300` and `BARGE_IN_CONSECUTIVE_FRAMES` (`10` code default, `5` in `.env`) + backchannel filter (`isBackchannelOnly`) + Twilio `clear` + `AbortController` work, **but** `sttStream.send(audioBuf)` (`:895`) is not gated by `isAiSpeaking` or `inEchoCooldown`, allowing echo to reach STT. `handleCallerSilenceTimeout` (`:1798-1800`) resets `isAiSpeaking = false` synchronously before audio finishes playing.

## Component 7: Streaming Speech-to-Text
- **Status:** Implemented (Deepgram/AssemblyAI WS + Sarvam/Groq batch fallback)
- **File:** `backend/src/modules/voice/providers/adapters.ts:19-140`, `assemblyai-stt.provider.ts:11-80`, `twilio-stream.gateway.ts:940-1005`
- **Findings:** `DeepgramSttProvider` (`nova-2`) and `AssemblyAISttProvider` (`v3/ws`) open persistent WebSockets. Failover to buffered `SarvamSaarika`/`GroqWhisper` triggers on error, unexpected close, or `1500 ms` no-interim timeout. Once failed over, the call stays buffered for the remainder of the call.

## Component 8: Input Guardrail
- **Status:** Implemented, **bypassed on streaming voice path**
- **File:** `backend/src/modules/guardrails/guardrail.service.ts:82-166`, `orchestrator.service.ts:138-142`
- **Findings:** Synchronous regex/length/gibberish/abuse checks (< 1 ms). Enforced in `orchestrator.respond()`, but `prepareVoiceTurnContext()` ignores `inputGuard.allowed === false`.

## Component 9: RAG & Knowledge Retrieval
- **Status:** Implemented and verified on `pgvector`; bug on `qdrant`
- **File:** `backend/src/modules/knowledge/knowledge.service.ts`, `memory-vector-cache.ts`, `orchestrator.service.ts`
- **Findings:** Live Voice AI calls use RAG (`prepareVoiceTurnContext` & `respond()`). `MemoryVectorCache` (512 MB / 50k chunks) + Small-KB CAG (`<= 4,000` tokens) + `ragCache` (`kbVer`-scoped) are active. `SpeculativeRag` triggers on `>=2` interim words, but `AbortController` is disconnected and `effectiveSystemPrompt` persona rules are omitted on speculative hit.

## Component 10: LLM Inference
- **Status:** Implemented, **broken default allowlist routing**
- **File:** `backend/src/modules/voice/providers/provider-router.ts:239-387`, `adapters.ts:142-303`
- **Findings:** `streamLlmWithHedging` (Sarvam 105B -> Groq Llama-3.3-70B hedge at 750ms) is implemented, **but** `tenant-isolation.ts:51` default `allowedProviders.llm` (`['sarvam', 'groq', 'gemini']`) mismatches adapter `.name`s (`'sarvam-105b'`, `'groq-llama-70b'`, `'gemini-flash'`), forcing fallback to non-streaming `orchestrator.respond()`.

## Component 11: Output Guardrail
- **Status:** Implemented on non-streaming `respond()`, **missing on streaming path**
- **File:** `backend/src/modules/guardrails/guardrail.service.ts:172-235`, `twilio-stream.gateway.ts:1396-1417`
- **Findings:** `sanitizeAndVerifyOutput` redacts secrets, XML tags, invalid `[ID:n]`, and `forbiddenWords` in `respond()`, but streaming `onSentence -> enqueueClauseTts` sends raw LLM clauses directly to TTS with zero filtering or `[ID:n]` stripping.

## Component 12: Streaming Text-to-Speech
- **Status:** Partially streaming
- **File:** `backend/src/modules/voice/cartesia.service.ts:132-269`, `sarvam.service.ts:192-246`, `twilio-stream.gateway.ts:401-451, 1341-1382`
- **Findings:** Clause-level parallel synthesis + sequential `streamDrainChain` works. However, `CartesiaWsTtsSession.synthesizeClause` buffers until `msg.done === true` (clause-level, not sub-clause chunk streaming), and `Sarvam` is HTTP batch per clause. Default `tenant-isolation.ts:52` `allowedProviders.tts` (`['sarvam-bulbul', 'cartesia']`) mismatches adapter `.name`s (`'sarvam-bulbul-v3'`, `'cartesia-sonic'`).
