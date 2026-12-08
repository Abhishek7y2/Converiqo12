# 13 — Performance & Latency

## 1. Measured vs Unmeasured Metrics
| Operation | Measured Value | Status | Source |
|---|---|---|---|
| **Neon Postgres `SELECT 1`** | `1,013 ms` | Measured (Local -> Neon) | Live check (`2026-11-30`) |
| **Upstash Redis REST / TLS `PING`** | `188 ms` / `403 ms` | Measured (Local -> Upstash) | Live check (`2026-11-30`) |
| **UAT WSS Handshake** | `1,264 ms` | Measured (Local -> UAT) | Live check (`2026-12-01`) |
| **RAG Warm Cache Hit** | `0.06 ms` | Measured (In-Process) | Live benchmark (`2026-11-30`) |
| **Small-KB CAG Lookup (`66` chunks)** | `0.33 ms` | Measured (In-Process) | Live benchmark (`2026-11-30`) |
| **In-Memory Vector Search (`127` chunks)** | `1.08 ms` | Measured (In-Process) | Live benchmark (`2026-11-30`) |
| **Context Assembly (steady state)** | `16.7 ms` (`678.99 ms` cold `tiktoken`) | Measured (In-Process) | Live benchmark (`2026-11-30`) |
| **Gemini `embedContent` (Cold)** | `553 ms` | Measured (Local -> Google) | Live benchmark (`2026-11-30`) |
| **HTTP `/knowledge/search` (Warm)** | `565 ms` (`~560 ms` `tenantGuard` DB) | Measured (Local HTTP) | Live benchmark (`2026-11-30`) |
| **Live PSTN First Audible Response** | **NOT MEASURED** | Theoretical / Instrumented | `voice_first_audio_out_ms` |
| **Cartesia TTFA (`70–90 ms` claimed)** | **NOT MEASURED** | Unverified (`msg.done` buffered) | `cartesia.service.ts:203` |

## 2. Concurrency & Scale
- Default `tenant-isolation.ts` caps: `10` concurrent calls, `30` calls/min, `8` LLM & `8` TTS bulkheads.
- At **100–500 concurrent calls**, single-process Node.js event loop (25,000 JSON frames/sec @ 500 calls), Prisma connection pool, global `ProviderRouter` circuit breakers, and 5s Upstash REST heartbeats become primary bottlenecks.
