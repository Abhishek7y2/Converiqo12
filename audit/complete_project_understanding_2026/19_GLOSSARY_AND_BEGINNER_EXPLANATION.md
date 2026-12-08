# 19 — Glossary & Beginner-Friendly Explanation

1. **Modular Monolith:** One deployable backend (`backend/`) cleanly organized into separate business modules (`crm`, `voice`, `whatsapp`, `knowledge`, `finance`) sharing one Postgres/Fastify process. *Example:* `app.ts` mounts all modules under `/api/v1/*`.
2. **Provider Router:** A smart switchboard (`provider-router.ts`) that picks the best AI provider (Deepgram/AssemblyAI/Sarvam/Groq/Cartesia) and automatically switches to a backup if one fails.
3. **Circuit Breaker:** A safety switch (`circuit-breaker.ts`) that temporarily stops calling a failing AI provider (after 3 failures in 30s) for 15s so calls don't hang.
4. **WebSocket Gateway:** A persistent two-way audio/data pipe (`twilio-stream.gateway.ts` at `/ws/v1/twilio-stream`) instead of slow one-by-one HTTP requests.
5. **Streaming STT & Endpointing:** Converting caller speech to text *while* they speak, and detecting when they pause (`endpointing=250ms`).
6. **Barge-In & Echo Cooldown:** Letting the caller interrupt the AI mid-sentence (`clear` + `AbortController`), while ignoring the AI's own speaker echo for `300 ms` (`PLAYBACK_ECHO_COOLDOWN_MS`).
7. **TTFT & TTFA:** Time-to-First-Token (how fast the LLM starts typing) and Time-to-First-Audio (how fast the caller hears the first sound).
8. **RAG, Hybrid Search & Reranking:** Finding exact company facts before the LLM answers by combining **Vector Search** (meaning) + **Lexical Search** (exact words) via **RRF**, then sorting the best matches (**Reranking**).
9. **Evidence Registry & CAG:** `EvidenceRegistry` labels each retrieved chunk `[ID:0]`, `[ID:1]` so the AI cites real facts; **CAG** (`getSmallKbForCag`) preloads small KBs (`<= 4,000` tokens) directly from RAM in `0.33 ms`.
10. **BullMQ & Tenant Isolation:** `BullMQ` runs heavy background jobs (call recording, WhatsApp AI) on Redis; **Tenant Isolation** (`tenantGuard` + `tenant-isolation.ts`) ensures Company A never sees Company B's data or steals its call quota.
