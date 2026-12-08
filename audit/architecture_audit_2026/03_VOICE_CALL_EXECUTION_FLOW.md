# 03 — End-to-End Voice Call Execution Flow

## 1. Outbound Call Lifecycle (22-Step Code-Verified Trace)

| Step | Stage | Source File & Symbol | Trigger / Sync vs Async | Error Handling & Notes |
|---|---|---|---|---|
| 1 | `makeTwilioCall()` | `agent.controller.ts:2436` | HTTP `POST /api/v1/voice/telephony/twilio/call` (Async) | Validates auth, tenant, E.164, pre-dial slot (`finally` releases `preSlotId`). |
| 2 | Provider Selection | `telephony-provider.ts:109` (`resolveTelephonyProviderState`) | Sync + 30s cached `Balance.json` check | Mutually exclusive: `twilio` or `exotel` (never both). |
| 3 | Greeting Prewarm | `twilio-stream.gateway.ts:545` (`prewarmGreeting`) | Fire-and-forget Async | Synthesizes greeting + recording disclosure into `greetingAudioCache`. |
| 4 | Twilio REST API | `agent.controller.ts:2594` | Async `fetch` to `Calls.json` | On exhaustion error, latches `markTwilioExhausted` and fails over to `dispatchExotelCall`. |
| 5 | PSTN Ringing | Carrier network | External | Tracked via `handleTwilioStatusCallback` (`agent.controller.ts:2814`) into `activeTwilioCalls` Map. |
| 6 | Caller Answers | Twilio `<Connect><Stream>` | External | Twilio opens `wss://.../ws/v1/twilio-stream`. |
| 7 | WS Handshake & `start` | `twilio-stream.gateway.ts:610,709` | Async WS upgrade + `start` frame | Verifies `tenantId`, single-use HMAC `streamToken`, acquires `tenantIsolation` slot, opens STT & Cartesia WS. |
| 8 | Greeting Playback | `twilio-stream.gateway.ts:567` (`playInitialGreeting`) | Async (independent of STT) | Streams 160B 8kHz mu-law frames + `mark` event. |
| 9 | Caller Audio Input | `twilio-stream.gateway.ts:808` (`media` event) | Sync per 20ms frame | Computes `estimateMulawEnergy`, updates 2s `recentSttAudioRing`. |
| 10 | Echo & VAD / Barge-In | `twilio-stream.gateway.ts:535,824` | Sync | `300 ms` `PLAYBACK_ECHO_COOLDOWN_MS`; `shouldTriggerBargeIn` (`10` frames default / `5` in `.env` + `SpeechStarted` or `>=2` words). |
| 11 | Streaming STT | `provider-router.ts:205` (`openSttStream`) | Async WS (`Deepgram` / `AssemblyAI`) | Fails over to buffered `Sarvam`/`Groq` on error, close, or `1500 ms` no-interim timeout. |
| 12 | Speculative Pre-Fetch | `twilio-stream.gateway.ts:1022` | Async (150ms debounce on `>=2` interim words) | Calls `prepareVoiceTurnContext`; `AbortController` is not wired into `prepareVoiceTurnContext`. |
| 13 | Input Guardrail | `guardrail.service.ts:82` (`evaluateUserInput`) | Sync | **Bypassed** in `prepareVoiceTurnContext` (`allowed` not checked); **enforced** in `respond()`. |
| 14 | Query Classification | `query-classifier.ts:18` (`classifyQuery`) | Sync | Routes to `CHITCHAT`, `STATIC_KB`, `DYNAMIC_TXN`, or `HYBRID`. |
| 15 | RAG Retrieval | `orchestrator.service.ts:162` | Async (`Promise.all` with Tools + Memory) | Checks `ragCache` -> `getSmallKbForCag` -> `searchKnowledge` (`memoryVectorCache` / `pgvector` + `lexical`). |
| 16 | LLM Inference | `provider-router.ts:239` (`streamLlmWithHedging`) | Async SSE (`Sarvam` -> `Groq` hedge at 750ms) | Falls back to non-streaming `orchestrator.respond()` on allowlist mismatch or error. |
| 17 | Output Guardrail | `guardrail.service.ts:172` (`sanitizeAndVerifyOutput`) | Sync | **Enforced** in `respond()`; **bypassed** on streaming `onSentence` path. |
| 18 | Text Chunking | `adapters.ts:255`, `sarvam.service.ts:404` | Sync | Streaming emits at `[.!?।]` (len>=8) or `[,;—]` (len>=28); fallback uses `splitIntoMicroChunks`. |
| 19 | Streaming TTS | `twilio-stream.gateway.ts:401` (`synthesizeMulaw8k`) | Async (`CartesiaWsTtsSession` or `ProviderRouter`) | `CartesiaWsTtsSession` buffers until `msg.done`; `Sarvam` is HTTP batch per clause. |
| 20 | Audio Delivery to Twilio | `twilio-stream.gateway.ts:453` (`sendMulawFrames`) | Sync WS writes | Sends all 160B frames synchronously + `mark` event. |
| 21 | Barge-In & Cancellation | `twilio-stream.gateway.ts:1709` (`resetTurnStateOnInterrupt`) | Sync | Sends Twilio `clear`, cancels Cartesia context, aborts `turnAbortController`. |
| 22 | Next Turn / Cleanup | `twilio-stream.gateway.ts:1825` (`cleanupSession`) | Async | Releases `tenantIsolation` slot, records usage, closes STT/TTS sockets, enqueues recording ingest. |
