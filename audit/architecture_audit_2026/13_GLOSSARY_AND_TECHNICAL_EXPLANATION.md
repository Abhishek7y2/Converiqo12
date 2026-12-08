# 13 — Glossary & Technical Explanation

- **8 kHz μ-law (G.711):** Standard telephony audio format (8,000 samples/sec, 8-bit compressed). Twilio Media Streams send 160-byte packets every 20 ms.
- **Barge-In:** Allowing the caller to interrupt the AI mid-sentence; triggers `clear` on Twilio and `AbortController` on LLM/TTS.
- **Echo Cooldown (`300 ms`):** Short window after AI playback finishes where residual speaker echo is ignored so the AI does not reply to itself.
- **VAD (Voice Activity Detection):** Energy-based or model-based check determining whether an audio frame contains human speech vs silence.
- **Streaming STT vs Buffered STT:** Streaming STT (Deepgram / AssemblyAI) transcribes audio continuously over WebSocket; Buffered STT waits for silence, wraps audio in WAV, and calls a REST API.
- **HNSW (Hierarchical Navigable Small World):** Fast graph-based vector index used by `pgvector` and Qdrant for approximate nearest-neighbor cosine search.
- **RRF (Reciprocal Rank Fusion):** Algorithm (`1 / (60 + rank)`) merging dense vector results and lexical keyword results into one ranked list.
- **CAG (Cache-Augmented Generation):** Preloading small Knowledge Bases (`<= 4,000` tokens) directly into the prompt context without running embedding or vector search.
- **TTFT / TTFA:** Time-to-First-Token (LLM) and Time-to-First-Audio (TTS).
- **Hedging:** Starting a backup LLM (`Groq`) if the primary LLM (`Sarvam`) has not emitted a first token within `750 ms`.
