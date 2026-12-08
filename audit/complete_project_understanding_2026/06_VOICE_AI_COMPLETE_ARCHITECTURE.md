# 06 — Voice AI Complete Architecture

## 1. Complete Outbound Call Lifecycle (Plain-Language + Code Evidence)
1. **Call Trigger (`agent.controller.ts:2436` `makeTwilioCall`):** Checks `resolveTelephonyProviderState(true)` (`telephony-provider.ts:109`). Strictly mutually exclusive: uses **Twilio** while configured & balance > 0, else **Exotel** (`dispatchExotelCall`). Prewarms greeting audio (`prewarmGreeting`, `twilio-stream.gateway.ts:545`) while Twilio dials.
2. **PSTN Ringing & Answer:** Carrier rings phone (5–20s). On pickup, Twilio opens `wss://.../ws/v1/twilio-stream` (`<Connect><Stream>`).
3. **WS Auth & Session Init (`twilio-stream.gateway.ts:610, 709`):** Verifies `tenantId` (fail-closed), single-use HMAC `streamToken` + `tenantId` match, acquires `tenantIsolation` slot, opens STT (`Deepgram` / `AssemblyAI`) and Cartesia WS, registers 5s Redis heartbeat (`VoiceSessionRegistry`).
4. **Initial Greeting (`playInitialGreeting`, `:567`):** Streams prewarmed 8kHz mu-law 160B frames + `mark` event independently of STT.
5. **Caller Audio, Echo & Barge-In (`:808-920`):** 20ms 8kHz mu-law frames -> `estimateMulawEnergy`. `300 ms` `PLAYBACK_ECHO_COOLDOWN_MS` (`:535`) + `shouldTriggerBargeIn` (`10` default / `5` `.env` frames + `SpeechStarted` or `>=2` words, `:98-109`). On barge-in, sends Twilio `clear`, cancels Cartesia context, and aborts `turnAbortController`. *(Note: `sttStream.send` at `:895` is not gated during `inEchoCooldown`.)*
6. **STT -> RAG -> LLM -> TTS:**
   - Streaming STT (`Deepgram` / `AssemblyAI`) or buffered fallback (`700 ms` silence -> `Sarvam`/`Groq`).
   - `prepareVoiceTurnContext()` runs `MemoryVectorCache` / `Small-KB CAG` / `searchKnowledge` + `DynamicToolsRegistry`.
   - `streamLlmWithHedging()` (`provider-router.ts:239`) streams clauses -> `synthesizeMulaw8k()` -> `sendMulawFrames()` (`streamDrainChain`).
   - **Critical Gap (`ARCH-01`):** `tenant-isolation.ts:49-53` default `allowedProviders` mismatch drops streaming LLM/TTS into non-streaming `orchestrator.respond()`.
7. **Cleanup & Post-Call (`:1825`, `voice-workers.ts`):** Releases slot, records usage, closes sockets, and `handleTwilioRecordingCallback` enqueues BullMQ `recording-ingest` -> `post-call-analysis` -> `crm-sync`.
