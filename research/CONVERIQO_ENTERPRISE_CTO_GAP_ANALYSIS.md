# Converiqo Enterprise Platform — Complete CTO & Principal Architect Gap Analysis

**Audit Date:** 2026-11-26  
**Scope:** Strictly read-only, repository-wide audit of `backend/`, `Abhishek_Yadav_frontend_UAT11/`, root `src/`, `backend/.env` (non-secret keys only), and live Neon PostgreSQL.  
**Status Legend:** `VERIFIED` | `PARTIALLY VERIFIED` | `INACTIVE` | `NOT IMPLEMENTED` | `UNVERIFIED`

---

## A. Executive Summary (`VERIFIED`)

- **Overall System Status:** **Not Production-Ready for Enterprise Tenants** (Alpha / Staging-Grade Backend with Partial & Split-Brain Frontend).
- **Major Architectural Strengths:**
  1. Strong core multi-tenant auth middleware (`authenticate` + `tenantGuard` + `requirePermission` in `backend/src/middleware/`).
  2. Clean, custom TypeScript Hybrid RAG pipeline (`backend/src/modules/knowledge/` + `ai-orchestrator/`) backed by Neon PostgreSQL `pgvector` (`HNSW`), `GIN` FTS, `js-tiktoken`, and live `gemini-embedding-001` (`768` dims).
  3. Solid transactional Prisma schemas for CRM, Finance, WhatsApp, Inbox, and Automation Outbox + BullMQ.
- **Critical Business & Integration Gaps:**
  1. **Split-Brain Frontend (`161` pages in `UAT11` vs `7` in root `src/`):** Over half of the `UAT11` UI (CRM Operations, Contacts, Organizations, Call Logs, Activities, Finance/Inventory/Orders, Central Admin, Reports, Voice Chats) renders **hardcoded mock data** even where real backend APIs exist.
  2. **Unified Inbox & Voice AI Disconnect:** `UAT11` Inbox UI never calls `/api/v1/inbox/conversations` or `/ws/v1/inbox`; Playground bypasses `apiClient` (sending no JWT, disabling tenant RAG); `makeTwilioCall` omits `agentId` and `handleTwilioVoiceWebhook` is stateless (`history: []`).
  3. **Outbound Channel Blockers:** WhatsApp outbound templates/flows/campaigns and Voice Custom Tools fail closed (`503 SHARED_CREDENTIAL_VAULT` / `503 TOOL_EXECUTION_BLOCKED` / `503 BULLMQ_REDIS_QUEUE`); Automation actions fail closed (`ACTION_NOT_CONFIGURED`) except `CREATE_TASK` (which doesn't persist to DB).
- **Production Readiness Assessment:** **NO-GO for external customers** until P0 security leaks (`system.routes.ts`, Twilio/Appointment unauthenticated routes), P0 frontend-backend disconnects, and P0 ops issues (rate limiting, Docker worker entrypoint) are resolved.

---

## B. Complete Module Inventory (`VERIFIED`)

| Module | Location | Backend Status | Frontend (`UAT11` / Root) Status | Overall State |
| :--- | :--- | :--- | :--- | :--- |
| **Auth & Tenancy** | `backend/src/modules/auth/`, `middleware/` | **VERIFIED** (JWT + refresh rotation + RBAC + `tenantGuard`) | **PARTIAL** (`UAT11` `EnterpriseLoginPage` checks hardcoded `DEMO_ACCOUNTS` first) | Operational (harden login) |
| **CRM Leads & Pipelines** | `backend/src/modules/crm/leads/`, `pipelines/` | **VERIFIED** (missing `PATCH/DELETE /:leadId`, `PATCH/DELETE /:pipelineId`) | **CONNECTED** (`crm-leads/page.tsx`, `pipeline-management/page.tsx`) | Operational (minor CRUD gaps) |
| **CRM Contacts, Orgs & Ops** | `backend/src/modules/crm/contacts/`, `organizations/`, `operations/` | **VERIFIED** (except 3 unauth mock routes in `appointment.routes.ts`) | **MOCK / STATIC** in `UAT11` (`contacts`, `organizations`, `followup`, `task`, `field-visits`, `call-logs`, `activity`) | Backend ready, UI mock |
| **CRM & Customer Journey** | `backend/src/modules/crm/journey/`, `modules/journey/` | **VERIFIED** (state machine + timeline aggregator) | **MOCK / STATIC** (`entity-journey/page.tsx`) | Backend ready, UI mock |
| **Finance & Inventory** | `backend/src/modules/finance/` | **PARTIAL** (Products/Orders/Quotes/Inventory real; PDF returns HTML; Wallet overview hardcoded; Razorpay webhook bug) | **SPLIT-BRAIN** (`Root` `src/` is API-wired without `x-tenant-id`; `UAT11` is 100% **MOCK / STATIC**) | Partial |
| **Knowledge Base & RAG** | `backend/src/modules/knowledge/` | **VERIFIED** (`2` docs, `27` `gemini-embedding-001` chunks, HNSW + GIN) | **CONNECTED** (`UAT11` `knowledge-hub/file-management/page.tsx`) | Operational (`RERANKER_PROVIDER=mock`) |
| **KnowledgeOrchestrator** | `backend/src/modules/ai-orchestrator/` | **VERIFIED** (`USE_UNIFIED_ORCHESTRATOR=true`) | **PARTIAL** (`Playground` omits JWT; citations not rendered) | Active in backend, UI partial |
| **Voice & Twilio AI** | `backend/src/modules/voice/` | **PARTIAL** (Twilio works, omits `agentId`, stateless `[]`, no `X-Twilio-Signature`; Tools/Vault `503` blocked) | **PARTIAL** (Studio connected; Playground unauth raw `fetch`; Voice Chats **MOCK**) | Partial |
| **WhatsApp** | `backend/src/modules/whatsapp/` | **PARTIAL** (Inbound webhook + inbox + WS real; Outbound Templates/Flows/Campaigns fail closed `503`; zero AI/RAG) | **CONNECTED** (Dashboard, Inbox, Campaigns, Templates, Flows) / **MOCK** (Automation, Profile, Config) | Inbound real, Outbound gated |
| **Unified Inbox** | `backend/src/modules/inbox/` | **VERIFIED** (REST + `/ws/v1/inbox`, `14` conversations in Neon) | **DISCONNECTED** (`UAT11` `(crm)/inbox/page.tsx` uses mocks + `/playground/lead`) | Backend ready, UI disconnected |
| **Automation** | `backend/src/modules/automation/` | **INACTIVE / STUBBED** (DAG validator real; `CREATE_TASK` doesn't persist; all other actions fail closed) | **MOCK / STATIC** | Not operational |
| **System / Central Admin** | `backend/src/modules/system/` | **INSECURE** (8 unauthenticated, non-tenant-scoped routes) | **MOCK / STATIC** (`users`, `roles`, `teams`, `settings`, `reports`, `insights`) | Critical security risk |
| **Observability** | `backend/src/modules/observability/` | **VERIFIED** (`/metrics`, `recordVectorSearch` wired in Stage 1/5) | No UI | Operational |

---

## C. Feature-Level Gap Matrix (`VERIFIED`)

| Module | Feature | Current Implementation | Gap | Severity | Evidence | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **System** | Users / Roles / Scores | Queries Prisma without auth or `tenantId` | Unauthenticated cross-tenant PII & lead-score leak | **CRITICAL** | `backend/src/modules/system/system.routes.ts` | Add `authenticate`, `tenantGuard`, `requirePermission` & `tenantId` filter (or remove) |
| **Voice / Twilio** | Webhook Security | Accepts `POST/GET` without signature check | Anyone can spoof Twilio calls/transcripts | **CRITICAL** | `agent.routes.ts:77-86`, `agent.controller.ts:2079` | Enforce `X-Twilio-Signature` HMAC validation |
| **Voice / Playground** | RAG Grounding | `KnowledgeOrchestrator` active when `tenantId` verified | `UAT11` raw `fetch` sends no JWT -> `tenantId=null` -> skips RAG | **CRITICAL** | `UAT11/.../playground/page.tsx:1175` | Switch to `apiClient` + render `citations[]` |
| **Voice / Twilio** | Agent & Context | `makeTwilioCall` passes `agentName`, not `agentId` | `resolvedTenantId=null` (skips RAG); `history: []` (stateless) | **HIGH** | `agent.controller.ts:1807, 2079` | Pass `agentId` in webhook URL + load recent `InboxActivity` turns |
| **Unified Inbox** | Dashboard Display | Backend `InboxService` + `persistTwilioTurnToInbox` | `UAT11` Inbox UI uses mocks + `/playground/lead`; no WS broadcast | **HIGH** | `UAT11/.../(crm)/inbox/page.tsx:296`, `agent.controller.ts:2228` | Wire UI to `/api/v1/inbox/*` & `/ws/v1/inbox`; emit `inboxGateway` |
| **CRM Ops** | Admin Appointments | 3 hardcoded mock routes with sample emails | Unauthenticated data exposure | **HIGH** | `crm/operations/appointment.routes.ts` | Add `authenticate` + `tenantGuard` or remove mocks |
| **Finance** | Razorpay Webhook | Verifies HMAC on `JSON.stringify(req.body)` with `!==` | Fails on JSON key-order mismatch; timing attack | **MEDIUM** | `finance/payment.controller.ts:26` | Verify `(req as any).rawBody` with `crypto.timingSafeEqual` |
| **Finance** | Invoice PDF & Wallet | `generateInvoicePdf` returns HTML; Wallet returns hardcoded INR | No real PDF binary; fake wallet burn/topup metrics | **MEDIUM** | `finance.service.ts:1002, 1555` | Generate real PDF; compute real wallet metrics; gate `/topup` |
| **WhatsApp** | Outbound & AI | Outbound Meta APIs fail closed `503`; no AI bot | Cannot send live templates/campaigns or AI auto-replies | **HIGH** | `whatsapp-template.service.ts`, `whatsapp-campaign.service.ts` | Implement KMS Credential Vault + BullMQ dispatch + `toWhatsAppRequest` |
| **Automation** | Workflow Actions | `CREATE_TASK` in-memory only; others `ACTION_NOT_CONFIGURED` | Workflows do not create DB tasks or send messages | **MEDIUM** | `automation/execution/action-dispatcher.ts` | Persist `prisma.task.create` + wire channel dispatchers |
| **Ops / Security** | Rate Limiting & CI | Zero `@fastify/rate-limit`; no `.github/workflows` | Brute-force & webhook flood risk; no CI gate | **HIGH** | `backend/src/app.ts`, repo root | Add `@fastify/rate-limit`, CI workflow, fix `docker-compose.staging.yml` worker |

---

## D. Frontend vs Backend Connectivity Matrix (`VERIFIED`)

| Frontend Screen | Backend API | Database Source | Real / Mock | Connection Status | Missing Work |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UAT11`: `(crm)/crm-leads/page.tsx` | `/api/v1/leads*` | `leads` (`86` rows) | **Real** | **Connected** | Add `PATCH/DELETE /:leadId` in backend |
| `UAT11`: `(crm)/pipeline-management/page.tsx` | `/api/v1/pipelines*`, `/api/v1/deals*` | `pipelines`, `deals` (`5` rows) | **Real** | **Connected** | Pipeline edit/delete |
| `UAT11`: `(crm)/contacts`, `organizations`, `followup`, `task`, `call-logs`, `activity`, `entity-journey` | None (Backend APIs exist!) | `contacts` (`0`), `organizations` (`0`) | **Mock** | **Disconnected** | Replace `INITIAL_*` arrays with `apiClient` calls |
| `UAT11`: `(crm)/invoice`, `orders`, `products`, `inventory`, `payments`, `quotation` | None in `UAT11` (Wired in `Root/src/`!) | `orders` (`0`), `invoices` (`0`) | **Mock** (`UAT11`) / **Real** (`Root`) | **Split-Brain** | Port `Root` `financeService` pages to `UAT11` + add `x-tenant-id` |
| `UAT11`: `voice/knowledge-hub/file-management/page.tsx` | `/api/v1/knowledge/documents*` | `knowledge_documents` (`2`), `knowledge_chunks` (`27`) | **Real** | **Connected** | Enable Cohere reranker when key provided |
| `UAT11`: `voice/playground/page.tsx` | `/api/v1/voice/playground/chat`, `/lead` | `leads`, `inbox_conversations` | **Real** (unauth `fetch`) | **Partial** | Use `apiClient` (send JWT + `x-tenant-id`), render `citations[]` |
| `UAT11`: `(crm)/inbox/page.tsx` | `/api/v1/voice/playground/lead` | `inbox_conversations` (`14`) unused | **Mock + 1 raw fetch** | **Disconnected** | Wire `GET /api/v1/inbox/conversations` + `/ws/v1/inbox` |
| `UAT11`: `voice/chats/page.tsx` & `session/[id]` | None | None | **Mock** | **Not Implemented** | Wire to `KnowledgeOrchestrator` web chat endpoint |
| `UAT11`: `whatsapp/inbox`, `campaign`, `templates`, `flows` | `/api/v1/whatsapp/*` | `whatsapp_*` (`0` rows) | **Real** | **Connected** | Backend Meta Vault & BullMQ dispatch |
| `UAT11`: `(crm)/user-management`, `role-management`, `settings`, `reports`, `insights` | None | `users`, `roles`, `audit_logs` (`0`) | **Mock** | **Not Implemented** | Build/wire Central Admin & Analytics APIs |

---

## E. AI / RAG / Voice / WhatsApp Architecture Assessment (`VERIFIED`)

- **Operational:** `KnowledgeService` ingestion, `ProseChunker` (`js-tiktoken` + `H1 > H2 > H3`), `CsvChunker`, `GeminiEmbeddingAdapter` (`gemini-embedding-001`, 768 dims), `PgVectorStore` (`HNSW`), `LexicalSearchService` (`GIN` FTS + `ILIKE`), RRF fusion, and `KnowledgeOrchestrator` (`USE_UNIFIED_ORCHESTRATOR=true`).
- **Partially Connected:** `Voice Playground` and `Twilio Voice` invoke `KnowledgeOrchestrator`, but miss `tenantId` unless JWT (Playground) or `agentId` (Twilio) is passed; `RERANKER_PROVIDER=mock` (`COHERE_API_KEY` unset); `ENABLE_OCR_FALLBACK=false`.
- **Disconnected / Inactive:** `WhatsApp` has zero AI/RAG (`toWhatsAppRequest` adapter exists in `ai-orchestrator/channel-adapters.ts`, unused); `Voice Chats` UI is static; `LiveKit` only issues tokens (no server-side media/LLM worker); `Stage 3B` parent-child chunks remain on hold.

---

## F. Security Findings (`VERIFIED`)

| Finding | Severity | File / Function | Risk Scenario | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- |
| Unauthenticated cross-tenant `/users`, `/employees`, `/roles`, `/leads/wk-lead-scores` | **CRITICAL** | `backend/src/modules/system/system.routes.ts` | Unauthenticated caller dumps all tenants' user emails, roles & lead scores | Add `authenticate`, `tenantGuard`, `requirePermission` + `tenantId` filter |
| Unauthenticated Twilio webhooks + `tenant.findFirst()` fallback | **CRITICAL** | `voice/agent.routes.ts:77-86`, `agent.controller.ts:2243` | Spoofed webhooks inject fake calls/transcripts into first tenant | Verify `X-Twilio-Signature` HMAC + fail closed when `tenantIdHint` is null |
| Missing rate limiting on all routes | **HIGH** | `backend/src/app.ts` | Brute-force login & webhook/LLM cost-exhaustion DoS | Install & configure `@fastify/rate-limit` |
| Unauthenticated mock admin routes | **HIGH** | `crm/operations/appointment.routes.ts` | Public exposure of `/admin/services`, `/admin/appointments` | Add `authenticate` + `tenantGuard` or remove |
| Unauthenticated `/playground/chat` & `/playground/lead` | **HIGH** | `voice/agent.routes.ts:47-48` | Public LLM/TTS abuse & fake lead injection | Require `authenticate` + `tenantGuard` (or signed demo token) |
| Razorpay webhook uses `JSON.stringify(req.body)` & `!==` | **MEDIUM** | `finance/payment.controller.ts:26` | Valid webhooks rejected or timing side-channel | Use `(req as any).rawBody` + `crypto.timingSafeEqual` |
| Unverified wallet `/topup` | **MEDIUM** | `finance/wallet.routes.ts` | `billing:write` user can self-credit unlimited INR | Gate behind verified payment webhook / SuperAdmin role |
| `persistTwilioTurnToInbox` uses `senderType: 'AI_AGENT'` | **LOW** | `voice/agent.controller.ts:2297` | Schema mismatch with `IngestActivitySchema` (`BOT`/`AGENT`) | Use `'BOT'` or `'AGENT'` |

---

## G & H. Database, Integration Gaps & Critical Production Blockers (`VERIFIED`)

1. **Docker Staging Worker Duplication (`backend/docker-compose.staging.yml`):** `worker` runs `node dist/server.js`, starting a duplicate HTTP server and duplicate polling workers alongside `api`, and omits `JWT_*` / `WHATSAPP_*` env vars.
2. **Storage Driver Silent Fallback (`backend/.env` vs `storage.adapter.ts`):** `STORAGE_DRIVER=s3` silently falls back to local `./uploads` because `aws-sdk` is not in `backend/package.json`.
3. **Production Blockers Checklist:** Fix `system.routes.ts` leak, enforce Twilio signature & Playground auth, connect `UAT11` Inbox UI to `/api/v1/inbox/*`, add `@fastify/rate-limit`, separate `worker` entrypoint in Docker, and decide on Credential Vault (KMS) for WhatsApp/Voice Tools.

---

## I & J. Prioritized Roadmap & Dependency Map (`VERIFIED`)

- **Dependency Order:** `Security & Auth Hardening (P0)` → `Playground/Twilio/Inbox E2E Wiring (P0)` → `UAT11 Mock-to-API Consolidation (P1)` → `Credential Vault & Outbound WhatsApp/Automation (P1–P2)` → `Stage 7 Eval & Stage 3B Scaling (P2–P3)`.
- **P0 (Immediate):** (1) Lock down `system.routes.ts` & `appointment.routes.ts`; (2) Add `X-Twilio-Signature` + `@fastify/rate-limit`; (3) Switch `UAT11` Playground to `apiClient` + render `citations[]`; (4) Pass `agentId` in `makeTwilioCall` + load Twilio turn history; (5) Connect `UAT11` Inbox UI to `/api/v1/inbox/*` & `/ws/v1/inbox` + emit `inboxGateway` in `persistTwilioTurnToInbox`.
- **P1 (Core Integration):** (6) Consolidate `Root` `financeService` pages into `UAT11` + fix `x-tenant-id` in root `interceptors.ts`; (7) Fix Razorpay `rawBody` + `timingSafeEqual` and `generateInvoicePdf`; (8) Wire `UAT11` CRM Contacts/Organizations/Ops to existing backend APIs; (9) Add `COHERE_API_KEY` + `RERANKER_PROVIDER=cohere`.
- **P2–P3 (Enterprise Scale):** (10) KMS Credential Vault for WhatsApp & Voice Tools; (11) Persist `CREATE_TASK` & wire Automation actions; (12) Dedicated `worker.ts` entrypoint + GitHub Actions CI/CD; (13) Stage 7 Eval Harness & Stage 3B Hierarchical Chunks.

---

## K. Final CTO Assessment (`VERIFIED`)

1. **Percentage of Discovered Functionality Genuinely Implemented:**
   - **Not reliably measurable as a single unweighted percentage** across the whole platform because `UAT11` contains `161` routes (many are UI-only templates/aliases/redirects) while the backend has `11` domain modules. By module count: **9 of 11 backend modules** (`Auth`, `CRM`, `Finance`, `Knowledge`, `AI-Orchestrator`, `Voice`, `WhatsApp`, `Inbox`, `Journey`, `Observability` — `Automation` is stubbed) have real Prisma-backed implementations, while in `UAT11` frontend **~35–45 of 161 pages** are wired to real APIs (the rest are static/mock/redirects).
2. **Percentage Genuinely Integrated End-to-End:**
   - **Partial (~30–40% of user-facing flows)**: Auth, CRM Leads, Pipeline, Knowledge Hub, and WhatsApp Management UI are integrated end-to-end; CRM Ops/Contacts/Orgs, Finance (`UAT11`), Unified Inbox, Voice Chats, Central Admin, and Reports are **not** integrated end-to-end.
3. **Frontend-Only Mockups:** `UAT11` CRM Contacts, Organizations, Tasks, Follow-ups, Field Visits, Call Logs, Activities, Entity Journey, Finance/Inventory/Orders, Voice Chats, Central Admin (Users/Roles/Teams/Settings), Reports, and Insights.
4. **Backend Features Without Frontend Connection:** `InboxService` (`/api/v1/inbox/*` + `/ws/v1/inbox`), `CRM Contacts/Orgs/Tasks/Followups/FieldVisits`, `JourneyService`, and `Finance` (in `UAT11`, though wired in `Root/src/`).
5. **Configured But Inactive:** `Automation` (`action-dispatcher.ts` fail-closed), `WhatsApp` outbound Meta sync/campaigns (`503` gated), `Voice Custom Tools` & `Vault` (`503` gated), `LiveKit` media worker, `ENABLE_OCR_FALLBACK` (`false`), `S3` storage (`aws-sdk` missing).
6. **Five Most Dangerous Production Risks:** (1) Unauthenticated cross-tenant data leak in `system.routes.ts`; (2) Unauthenticated Twilio webhooks + `tenant.findFirst()` fallback; (3) Zero rate limiting across API/LLM/auth; (4) Duplicate `worker` running `dist/server.js` in `docker-compose.staging.yml`; (5) Unverified `/playground/chat` & `/billing/topup` abuse.
7. **Ten Most Important Implementation Gaps:** (1) `system.routes.ts` auth; (2) Twilio `X-Twilio-Signature`; (3) Playground `apiClient` JWT + citations; (4) Twilio `agentId` + multi-turn history; (5) `UAT11` Inbox UI ↔ `/api/v1/inbox/*`; (6) `UAT11` vs `Root` Finance split-brain; (7) `@fastify/rate-limit`; (8) KMS Credential Vault for WhatsApp/Voice Tools; (9) `UAT11` CRM Ops/Contacts/Orgs wiring; (10) Dedicated Docker `worker` entrypoint + CI/CD.
8. **Must Complete Before Real Customers:** All **P0** items above + removing `DEMO_ACCOUNTS` bypass from `EnterpriseLoginPage.tsx` + setting `STORAGE_DRIVER=local` or installing `@aws-sdk/client-s3`.
9. **What Should NOT Be Rewritten:** `backend/src/modules/knowledge/`, `backend/src/modules/ai-orchestrator/`, `backend/src/middleware/` (`authMiddleware`, `tenantGuard`, `rbacGuard`), `backend/src/modules/inbox/`, and `backend/src/modules/crm/` core services.
10. **Recommended Sequence:** **P0 Security Fixes** → **P0 Playground/Twilio/Inbox E2E Wiring** → **P1 Frontend Consolidation (`UAT11` ↔ Backend)** → **P2 Vault/WhatsApp/Automation** → **P3 Eval & Scaling**.
