# 05 — Complete Latency Audit

## 1. Measured vs Unmeasured Latency Breakdown

| Stage | Measured / Observed Latency | Classification | Evidence / Source |
|---|---|---|---|
| **A. Call Initiation (`POST Calls.json`)** | `~300–450 ms` (Twilio REST `Accounts.json`: `404 ms`) | Network + Provider | Live Twilio API check (`2026-11-30`) |
| **B. PSTN Ringing** | `~5–20 sec` (Carrier dependent) | External Carrier | Excluded from app processing latency |
| **C. WebSocket Handshake** | `1,264 ms` (Local -> UAT `wss://py-adminabhishek.converiqo.tech`) | Network + TLS | Live WSS benchmark (`2026-12-01`) |
| **D. Greeting Playback** | `< 50 ms` (on `greetingAudioCache` hit) | Internal Memory | `twilio-stream.gateway.ts:545-595` |
| **E. Caller Speech Detection** | `300 ms` echo cooldown + `100–200 ms` (5–10 frames @ 20ms) | Buffering / Gate | `env.ts:138-140`, `twilio-stream.gateway.ts:535` |
| **F. STT Partial Latency** | **NOT MEASURED** (Deepgram `endpointing=250`, AssemblyAI `v3/ws`) | Provider + Network | `adapters.ts:27-31`, `assemblyai-stt.provider.ts:24` |
| **G. STT Final Latency** | **NOT MEASURED** (Sarvam/Groq batch fallback `700 ms` silence + HTTP) | Buffering + Provider | `twilio-stream.gateway.ts:971` |
| **H. Input Guardrail** | `< 1 ms` (pure sync regex) | Internal CPU | `guardrail.service.ts:82-166` |
| **I. RAG Retrieval (Cold Neon)** | `853 ms` total (`553 ms` Gemini embed + `577 ms` pgvector + `184 ms` lexical parallel) | Network + Provider | Live Neon + Gemini benchmark (`2026-11-30`) |
| **I2. RAG Retrieval (RAM Cache)** | `1.08 ms` vector + `16.7 ms` steady-state context (`0.33 ms` CAG; `0.06 ms` warm) | Internal CPU/RAM | Live `MemoryVectorCache` benchmark (`2026-11-30`) |
| **J. LLM First-Token (TTFT)** | **NOT MEASURED** (Groq `/models`: `312 ms`; hedge delay `750 ms`) | Provider + Network | `provider-router.ts:239`, `adapters.ts:350` |
| **K. LLM Full Generation** | **NOT MEASURED** | Provider + Network | Streaming SSE (`Sarvam` / `Groq`) |
| **L. Output Guardrail** | `< 1 ms` in `respond()`; `0 ms` (bypassed) in streaming | Internal CPU | `guardrail.service.ts:172` |
| **M. TTS First-Audio (TTFA)** | **NOT MEASURED** (Diagram claims `70–90 ms` Cartesia; Cartesia `/voices`: `450 ms`) | Provider + Network | `cartesia.service.ts:203` (buffers until `msg.done`) |
| **N. Twilio Audio Delivery** | `< 5 ms` (sync WS frame writes) | Internal | `twilio-stream.gateway.ts:468-484` |
| **O. First Audible Response** | **NOT MEASURED** end-to-end on live PSTN call | Composite | `voice_first_audio_out_ms` histogram exists |
| **P. Barge-In Interruption** | `100–200 ms` (5–10 frames) + `< 5 ms` `clear` + `AbortController` | Internal | `twilio-stream.gateway.ts:824-854` |

---

## 2. Verification of Architecture Diagram Claims
- **`0.06 ms` Cache Hit:** **VERIFIED** (`fullSearchWarmCache_ms: 0.06` in-process `searchResultCache`).
- **`0.33 ms` Preloaded RAM (CAG):** **VERIFIED** (`cagPreloadLookup_ms: 0.33` for `66` chunks).
- **`1.08 ms` Vector Operation:** **VERIFIED** (`inMemoryVectorSearch_ms: 1.08` over `127` chunks).
- **`16.7 ms` Context Processing:** **VERIFIED** in steady state (`678.99 ms` on first-ever `tiktoken` cold init).
- **`553 ms` Gemini Embedding:** **VERIFIED** (`queryEmbedding_ms: 553`).
- **`70–90 ms` Cartesia TTFA:** **UNVERIFIED / NOT MEASURED** (`CartesiaWsTtsSession` buffers until `msg.done === true`).

---

## 3. Top Latency Bottlenecks Identified
1. **HTTP `tenantGuard` on REST APIs (`~560 ms`):** Every HTTP call (`/knowledge/search`, `/playground/chat`) queries Neon Postgres (`565 ms` even on `0.06 ms` RAG cache hit).
2. **Default `allowedProviders` Mismatch (`tenant-isolation.ts:49-53`):** Drops streaming LLM/TTS into non-streaming `orchestrator.respond()` + `splitIntoMicroChunks`.
3. **Unseen Query Gemini Embedding (`553 ms`):** Runs on every cold query outside Small-KB CAG (`<= 4,000` tokens).
4. **Cross-Region Network Hops:** Local/UAT -> Neon (`ap-southeast-1`) -> Twilio Edge -> Cartesia/Groq.
5. **Upstash REST Heartbeats:** `VoiceSessionRegistry` fires HTTP `fetch` every 5s per active call instead of using `ioredis`.
