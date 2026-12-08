# 07 — AI Provider Architecture

## 1. Registered Providers (`backend/src/modules/voice/providers/adapters.ts:337-351`)
- **STT (`sttProviders`):** `DeepgramSttProvider` (`deepgram-nova-2`, WS), `AssemblyAISttProvider` (`assemblyai`, WS `v3/ws`), `SarvamSaarikaSttProvider` (`sarvam-saarika`, REST `saarika:v2.5`), `GroqWhisperSttProvider` (`groq-whisper-v3-turbo`, REST).
- **LLM (`llmProviders`):** `SarvamLlmProvider` (`sarvam-105b`, SSE), `GroqLlmProvider` (`groq-llama-70b`, SSE), `GeminiLlmProvider` (`gemini-flash`, non-streaming REST).
- **TTS (`ttsProviders`):** `SarvamBulbulTtsProvider` (`sarvam-bulbul-v3`, REST WAV->mu-law), `CartesiaTtsProvider` (`cartesia-sonic`, REST `pcm_mulaw`). Plus `CartesiaWsTtsSession` (`cartesia.service.ts:132`) opened per call.
- **Embeddings (`embedding.factory.ts:24-54`):** `GeminiEmbeddingAdapter` (`gemini-embedding-001`, 768-d, concurrency 3, 4 retries), `OpenAIEmbeddingAdapter` (`text-embedding-3-large`), `CohereEmbeddingAdapter` (`embed-multilingual-v3.0`), `MockEmbeddingAdapter`.

## 2. Routing, Hedging & Circuit Breakers (`provider-router.ts`)
- **CircuitBreaker (`circuit-breaker.ts:18-85`):** Global singleton per `(stage, provider)` — `failureThreshold: 3` in `30s`, `cooldownMs: 15s`.
- **LLM Hedging (`streamLlmWithHedging`, `:239-387`):** Starts primary (`Sarvam`), launches secondary (`Groq`) at `750 ms` if no first token; first token wins and aborts loser.
- **Timeouts:** `sttTimeoutMs: 1500`, `llmFirstTokenTimeoutMs: 1200`, `ttsFirstByteTimeoutMs: 2500`.
- **Cost Tracking:** `voice-telemetry.ts:363` (`recordTurnCost`) using `VOICE_PRICING_JSON` / `DEFAULT_PRICING_TABLE`.

## 3. Critical Provider Mismatch (`ARCH-01`)
`tenant-isolation.ts:49-53` defaults `allowedProviders.llm` to `['sarvam', 'groq', 'gemini']` and `tts` to `['sarvam-bulbul', 'cartesia']`. Because `provider-router.ts:248,480` checks exact `allowedProviders.includes(p.name)`, default tenants fail exact match against `'sarvam-105b'`, `'groq-llama-70b'`, `'sarvam-bulbul-v3'`, `'cartesia-sonic'`.
