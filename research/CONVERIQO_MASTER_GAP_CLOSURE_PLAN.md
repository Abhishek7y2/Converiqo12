# Converiqo Enterprise — Master Gap-Closure Implementation Plan

**Created:** 2026-11-26  
**Source Audit:** `research/CONVERIQO_ENTERPRISE_CTO_GAP_ANALYSIS.md`  
**Rule:** Preserves Fastify + TypeScript + Prisma + Neon PostgreSQL (`pgvector`) + Next.js 15 stack. Zero framework rewrites.

---

## Phase 0 — P0 Critical Security & Auth Lockdown (Days 1–2)

### Task 0.1: Lock Down `system.routes.ts` Cross-Tenant Leak
- **Gap Covered:** Unauthenticated `/api/v1/users`, `/employees`, `/roles`, `/leads/wk-lead-scores` querying Prisma without `tenantId`.
- **Files:** `backend/src/modules/system/system.routes.ts`
- **Implementation:**
  - Add `{ preHandler: [authenticate, tenantGuard, requirePermission('admin:access')] }` (or `leads:read` for `/leads/wk-lead-scores`).
  - Scope every Prisma query by `req.tenant!.id` (via `tenantMembership` for users/employees, `tenantId` for leads/roles). Remove hardcoded fallback arrays in production (`NODE_ENV === 'production'`).
- **Acceptance Criteria:** Unauthenticated requests return `401`; cross-tenant requests return `403` or zero foreign tenant records.

### Task 0.2: Remove / Guard Unauthenticated Mock Routes in `appointment.routes.ts`
- **Gap Covered:** Public `/admin/services`, `/admin/appointments`, `/availability/slots` exposing sample customer data.
- **Files:** `backend/src/modules/crm/operations/appointment.routes.ts`, `appointment.controller.ts`
- **Implementation:** Add `[authenticate, tenantGuard, requirePermission('appointments:read')]` and replace hardcoded sample customer arrays with real `prisma.appointment` queries scoped by `tenantId`.

### Task 0.3: Twilio Webhook Signature Validation & Remove `tenant.findFirst()` Fallback
- **Gap Covered:** Unauthenticated Twilio webhooks + cross-tenant fallback in `persistTwilioTurnToInbox`.
- **Files:** `backend/src/modules/voice/agent.controller.ts`, `backend/src/modules/voice/agent.routes.ts`
- **Implementation:**
  - Validate `X-Twilio-Signature` header using HMAC-SHA1 (`crypto.createHmac('sha1', env.TWILIO_AUTH_TOKEN)`) over `webhookUrl + sortedParams` with `crypto.timingSafeEqual` when `NODE_ENV === 'production'` (or `TWILIO_AUTH_TOKEN` is set and `TWILIO_VALIDATE_SIGNATURE=true`).
  - Remove `prisma.tenant.findFirst()` in `persistTwilioTurnToInbox` — fail closed (skip persistence & log warning) when `tenantIdHint` is `null`.

### Task 0.4: Add Global & Route-Level Rate Limiting (`@fastify/rate-limit`)
- **Gap Covered:** Zero rate limiting on auth, webhooks, and LLM endpoints.
- **Files:** `backend/package.json`, `backend/src/app.ts`
- **Implementation:** Install `@fastify/rate-limit`; configure global limit (e.g., `120 req/min` per IP/tenant) and strict limits on `/api/v1/auth/login` (`10 req/min`) and `/api/v1/voice/playground/chat` (`30 req/min`).

### Task 0.5: Remove Hardcoded `DEMO_ACCOUNTS` Bypass in Production Login
- **Gap Covered:** `EnterpriseLoginPage.tsx` (`demoAuth.ts`) falling back to `demo-token-${role}`.
- **Files:** `Abhishek_Yadav_frontend_UAT11/.../src/components/auth/EnterpriseLoginPage.tsx`, `src/lib/demoAuth.ts`
- **Implementation:** Gate demo-token fallback strictly behind `process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH === 'true'` and authenticate via `POST /api/v1/auth/login` first.

---

## Phase 1 — P0 Voice AI, Playground & Unified Inbox E2E Wiring (Days 3–5)

### Task 1.1: Fix Playground Auth Header & Citations UI
- **Gap Covered:** `VoicePlaygroundPage` raw `fetch` omits `Authorization` -> `tenantId=null` -> skips RAG; `citations[]` not rendered.
- **Files:** `Abhishek_Yadav_frontend_UAT11/.../src/app/voice/playground/page.tsx`, `src/services/voiceAgentService.ts`
- **Implementation:**
  - Route `/playground/chat`, `/playground/token`, `/playground/status`, and `/playground/lead` through `apiClient` (`voiceAgentService`) so `Authorization: Bearer` + `x-tenant-id` are always sent.
  - Render `data.citations[]` (`fileName`, `pageNumber`, `heading`) as expandable source pills under AI replies.
- **Acceptance Criteria:** Logged-in Playground questions retrieve real `gemini-embedding-001` chunks from Neon and display `[ID:n]` citations.

### Task 1.2: Twilio `agentId` Propagation & Multi-Turn Conversation History
- **Gap Covered:** `makeTwilioCall` omits `agentId`; `handleTwilioVoiceWebhook` passes `history: []`.
- **Files:** `backend/src/modules/voice/agent.controller.ts`, `backend/src/modules/ai-orchestrator/channel-adapters.ts`
- **Implementation:**
  - Accept optional `agentId` in `makeTwilioCall` (`POST /telephony/twilio/call`) and append `&agentId=${encodeURIComponent(agentId)}` to `webhookUrl`.
  - In `handleTwilioVoiceWebhook`, fetch the last `6` `InboxActivity` messages for `callSid` (`channel: 'CALL'`) and pass them as `history` to `toTwilioVoiceRequest(...)` so multi-turn phone calls have conversation memory.
  - Fix `senderType: 'BOT'` (instead of `'AI_AGENT'`) in `persistTwilioTurnToInbox` and emit `inboxGateway.broadcastToTenant(tenantId, 'inbox:activity_created', ...)`!

### Task 1.3: Connect `UAT11` Unified Inbox UI to Real `/api/v1/inbox/*` & `/ws/v1/inbox`
- **Gap Covered:** `OmnichannelInboxPage` shows hardcoded mocks + `/playground/lead` instead of real `InboxConversation` / `InboxActivity` (including Twilio `CALL` transcripts).
- **Files:** `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/inbox/page.tsx`, new `src/services/inboxService.ts`
- **Implementation:**
  - Create `inboxService.ts` using `apiClient` (`GET /api/v1/inbox/conversations`, `GET /api/v1/inbox/conversations/:id/activities`, `PATCH .../assign`, `PATCH .../status`, `POST /api/v1/inbox/ingest`).
  - Replace `INITIAL_CONVERSATIONS` and `/playground/lead` fetch with `inboxService` + WebSocket subscription to `/ws/v1/inbox` (using single-use ticket).
  - Render `CALL` conversations with `INBOUND` (Customer speech) and `OUTBOUND` (Sarvam/RAG reply + citation badges from `metadata.citations`).

---

## Phase 2 — P1 Frontend-Backend Consolidation (`UAT11` ↔ Backend) (Days 6–10)

### Task 2.1: Fix Root `apiClient` `x-tenant-id` & Consolidate Duplicate Finance Pages
- **Gap Covered:** Split-brain between `Root/src/` (API-wired, missing `x-tenant-id`) and `UAT11/src/` (mock Finance/Inventory/Orders/Products/Invoices/Payments/Quotations).
- **Files:** `src/services/api/interceptors.ts`, `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/{inventory,invoice,orders,payments,products,quotation}/page.tsx`
- **Implementation:**
  - Add `x-tenant-id` header injection to root `src/services/api/interceptors.ts`.
  - Port the API-wired `financeService` implementations from `Root/src/` into `UAT11/src/` so all Commerce/Finance screens use real Prisma data.

### Task 2.2: Wire `UAT11` CRM Contacts, Organizations & Operations to Existing Backend APIs
- **Gap Covered:** `UAT11` `(crm)/contacts`, `organizations`, `followup`, `task`, `field-visits`, `entity-journey` use `INITIAL_*` mock arrays despite complete backend APIs existing.
- **Files:** `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/{contacts,organizations,followup,task,field-visits,entity-journey}/page.tsx`, `src/services/crmService.ts`
- **Implementation:** Connect CRUD tables/forms to `/api/v1/contacts`, `/api/v1/organizations`, `/api/v1/followups`, `/api/v1/tasks`, `/api/v1/field-visits`, `/api/v1/journey/*`.

### Task 2.3: Complete Missing Lead/Pipeline CRUD & Wire Voice Chats
- **Gap Covered:** Missing `PATCH/DELETE /:leadId` and `PATCH/DELETE /:pipelineId`; static `voice/chats/page.tsx`.
- **Files:** `backend/src/modules/crm/leads/lead.{routes,controller,service}.ts`, `pipelines/pipeline.{routes,controller,service}.ts`, `UAT11/.../src/app/voice/chats/page.tsx` & `session/[id]/page.tsx`
- **Implementation:** Add soft-delete & update endpoints for Leads/Pipelines; wire `voice/chats` to a shared `POST /api/v1/ai/chat` endpoint backed by `KnowledgeOrchestrator` (`toWebChatRequest`).

---

## Phase 3 — P1–P2 Finance, Reranker, WhatsApp Vault & Automation (Weeks 3–4)

### Task 3.1: Fix Razorpay Webhook, Invoice PDF, Wallet Overview & Cohere Reranker
- **Files:** `backend/src/modules/finance/payment.controller.ts`, `finance.service.ts`, `wallet.routes.ts`, `backend/.env`
- **Implementation:**
  - Verify Razorpay HMAC against `(req as any).rawBody` using `crypto.timingSafeEqual`.
  - Replace HTML-only `generateInvoicePdf` with real PDF generation (`pdfkit` or `puppeteer-core`), compute real wallet burn metrics, and restrict `/billing/topup` to verified payment callbacks / `SuperAdmin`.
  - Once `COHERE_API_KEY` is provided, set `RERANKER_PROVIDER=cohere`.

### Task 3.2: Shared KMS Credential Vault + Outbound WhatsApp + Automation Persistence
- **Files:** New `backend/src/modules/vault/`, `whatsapp/*.service.ts`, `automation/execution/action-dispatcher.ts`
- **Implementation:**
  - Implement envelope-encrypted Credential Vault (AES-256-GCM with KMS/env master key) unblocking WhatsApp Meta Graph API (`graph.facebook.com`) and Voice Custom Tools.
  - Wire `toWhatsAppRequest` into `whatsapp-webhook.service.ts` for opt-in RAG auto-replies.
  - Persist `CREATE_TASK` to `prisma.task.create` and connect `WHATSAPP` / `EMAIL` / `WEBHOOK` dispatchers in `action-dispatcher.ts`.

---

## Phase 4 — P2–P3 Ops, CI/CD, Storage, Stage 7 Eval & Stage 3B (Week 5+)

1. **Docker & Storage Hardening:** Create dedicated `backend/src/worker.ts` entrypoint (no HTTP server in worker container), fix `docker-compose.staging.yml` env vars, install `@aws-sdk/client-s3` (v3) or set `STORAGE_DRIVER=local`, and add `.github/workflows/ci.yml` (`tsc --noEmit` + `vitest run`).
2. **Stage 7 Evaluation Harness:** Build `backend/tests/eval/rag-eval.runner.ts` + `golden-dataset.json` (English, Hindi, Hinglish, SKU, missing-KB abstention, cross-tenant isolation) measuring `Recall@K`, `MRR`, `NDCG`, `Faithfulness`, and `Citation Accuracy`.
3. **Stage 3B (When Metrics Justify):** Hierarchical parent-child chunks (`0021` migration) + `AutoMergingRetriever`.
