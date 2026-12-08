# 01 — Project Overview & Technology Stack

**Audit Date:** 2026-12-01  
**Workspace Root:** `c:\Users\Admin\Pictures\Camera Roll\New Converico`  
**Audit Mode:** Read-Only Evidence-Based Technical Audit (Zero Code Modifications)

---

## 1. Repository Structure (Top 3 Levels, Excluding `node_modules`, `.next`, `dist`, `.git`, `env`)

```text
./
  .gitignore
  .neon
  CHANGELOG.md
  DECISION_RECORD.md
  ENV_CREDENTIALS_TEMPLATE.txt
  IMPLEMENTATION_SPRINTS_PLAN.md
  PRD.md
  eslint.config.mjs
  neon.ts
  package.json
  package-lock.json
  proxy-port-300.js
  sarvam_test.py
  .agents/
    skills/ (neon, neon-ai-gateway, neon-auth, neon-functions, neon-object-storage, neon-postgres, neon-realtime)
  .github/
    workflows/ (ci.yml, voice-ci.yml)
  Abhishek_Yadav_frontend_UAT11/
    trainees-converiqoai-admin-Abhishek_Unified_SingleApp/
      Jenkinsfile, next.config.js, package.json, start-converiqo.bat, tsconfig.json
      public/, src/, tests/
  audit/
    CONVERICO_MASTER_IMPLEMENTATION_BACKLOG.md
    architecture_audit_2026/ (this audit)
  backend/
    Dockerfile, docker-compose.staging.yml, prometheus.staging.yml, vitest.config.ts
    prisma/ (schema.prisma, seed.ts, 20 migrations/)
    scripts/ (check_ai_config.js, inspect_pipeline.js, stt-benchmark.ts, voice-load-test.ts)
    src/ (app.ts, env.ts, server.ts, worker.ts, config/, middleware/, modules/, scripts/, utils/, workers/)
    tests/ (54 files: unit, integration, WS, RAG, voice, security, e2e, load, mockDb.ts)
    uploads/tenants/
  docs/audit/ (17 prior audit docs)
  research/ (27 research/stage docs)
  src/ (top-level Next.js subset mirror)
```

---

## 2. Technology Stack (Exact Declared Versions)

### Backend (`backend/package.json` — `converiqo-backend@1.0.0`)
| Category | Package | Declared Version |
|---|---|---|
| **Runtime / Language** | `typescript`, `tsx`, `@types/node` | `^5.4.3`, `^4.7.1`, `^20.11.30` (Node 20) |
| **HTTP Framework** | `fastify` | `^4.26.2` |
| **Fastify Plugins** | `@fastify/cors`, `@fastify/cookie`, `@fastify/jwt`, `@fastify/multipart`, `@fastify/rate-limit` | `^9.0.1`, `^9.4.0`, `^8.0.0`, `^8.3.1`, `^9.1.0` |
| **ORM & SQL DB** | `prisma`, `@prisma/client` | `^5.12.1` |
| **NoSQL & Vector DB** | `mongodb`, `@qdrant/js-client-rest` | `^7.9.1`, `^1.20.0` |
| **Redis & Queues** | `ioredis`, `bullmq` | `^5.11.1`, `^5.81.6` |
| **WebSockets & RTC** | `ws`, `livekit-server-sdk` | `^8.23.0`, `^2.20.1` |
| **Object Storage** | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` | `^3.1178.0` |
| **Parsing & Tokens** | `pdf-parse`, `mammoth`, `js-tiktoken`, `pdfkit` | `^1.1.1`, `^1.8.0`, `^1.0.21`, `^0.21.0` |
| **Auth / Validation / Logs** | `bcryptjs`, `jsonwebtoken`, `zod`, `pino`, `dotenv` | `^2.4.3`, `^9.0.3`, `^3.22.4`, `^8.19.0`, `^16.4.5` |
| **Testing** | `vitest`, `supertest` | `^1.4.0`, `^6.3.4` |

### Frontend (`Abhishek_Yadav_frontend_UAT11/.../package.json` — `converiqo-enterprise-suite@1.0.0`)
| Category | Package | Declared Version |
|---|---|---|
| **Framework** | `next`, `react`, `react-dom` | `15.5.7`, `19.2.1`, `19.2.1` |
| **UI & Styling** | `tailwindcss`, `@mui/material`, `@mui/x-data-grid`, `@mui/x-charts`, `framer-motion` | `^4.0.3`, `^7.3.4`, `^8.14.0`, `^8.14.0`, `^12.23.3` |
| **HTTP & Forms** | `axios`, `zod`, `react-hook-form`, `yup` | `^1.10.0`, `^4.0.5`, `^7.60.0`, `^1.7.1` |
| **AI / Cloud SDKs** | `@google/genai`, `@google-cloud/text-to-speech`, `aws-sdk` | `^1.34.0`, `^5.7.0`, `^1.18.0` |

---

## 3. Application Entry Points
- **Backend HTTP + WS Server:** `backend/src/server.ts` (`startServer()`, L15) -> builds Fastify via `buildApp()` (`backend/src/app.ts:47`), attaches 3 WebSocket gateways (`whatsAppGateway`, `inboxGateway`, `twilioStreamGateway`), starts background workers (`KnowledgeIndexWorker`, `CrawlerWorker`, `voiceSessionRegistry.startJanitor()`, `scheduleRetentionCleanup()`, `startVoiceWorkers()`, `workflowExecutionWorker`).
- **Backend Standalone Worker:** `backend/src/worker.ts` (`startWorkers()`, L13) -> runs `KnowledgeIndexWorker`, `CrawlerWorker`, `workflowExecutionWorker`, and `whatsAppAiQueue` without HTTP.
- **Frontend Unified App:** `Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/app/layout.tsx` (`RootLayout`), `page.tsx` -> `/hub`, `(crm)/layout.tsx`, `voice/layout.tsx`, `whatsapp/layout.tsx`.

---

## 4. Service-to-Service & External Integrations
- **PostgreSQL (Neon):** Primary relational store (66 Prisma models, 28 enums) + `pgvector` HNSW index + `GIN` FTS index.
- **Redis (Upstash TLS + REST):** `ioredis` for BullMQ queues, `LayeredCacheStore` pub/sub, `VoiceSessionRegistry`, `streamToken` JTI replay protection, `tenantIsolation` quotas; Upstash REST `fetch` for `getTenantKbVersion` / `setRedisJson`.
- **Qdrant Cloud:** Optional vector store (`VECTOR_STORE=qdrant`) and `chat_memory` collection.
- **MongoDB Atlas:** Optional document/GridFS storage (`STORAGE_DRIVER=mongodb`).
- **AWS S3:** Object storage (`S3StorageAdapter`).
- **Voice & AI Providers:** Twilio (PSTN + Media Streams), Exotel (failover), LiveKit (WebRTC), Deepgram, AssemblyAI, Sarvam AI, Groq, Gemini, OpenAI, Cartesia, Razorpay, Meta WhatsApp Cloud API.
