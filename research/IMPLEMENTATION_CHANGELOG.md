# Converiqo Enterprise — Implementation Changelog

## [Phase 0 — 2026-11-26] P0 Security & Authentication Lockdown

### Modified Files
1. `backend/package.json` — Installed `@fastify/rate-limit@^9.1.0`.
2. `backend/src/config/env.ts` — Added `TWILIO_VALIDATE_SIGNATURE` (defaults `true` in `NODE_ENV=production`).
3. `backend/src/app.ts` — Registered global `@fastify/rate-limit` (`120/min` per tenant/IP, skipped in `NODE_ENV=test`).
4. `backend/src/modules/auth/auth.routes.ts` — Added strict route-level rate limits on `POST /login` (`10/min`) and `POST /refresh` (`20/min`).
5. `backend/src/modules/system/system.routes.ts` — Added `authenticate`, `tenantGuard`, `requirePermission` (`admin:access` / `leads:read` / `leads:write`) and strict `tenantId` scoping across `/roles`, `/users`, `/employees`, `/leads/options`, `/lead-assignment/agent-profiles`, `/leads-integration`, and `/leads/wk-lead-scores`; removed hardcoded fake PII fallbacks.
6. `backend/src/modules/crm/operations/appointment.routes.ts` — Protected `/admin/services`, `/admin/appointments`, `/availability/slots` with `[authenticate, tenantGuard, requirePermission('appointments:read')]` and replaced hardcoded customer arrays with `operationsService.getAppointments(req.tenant!.id, ...)`.
7. `backend/src/modules/voice/agent.routes.ts` — Added route-level rate limits on `POST /playground/chat` (`30/min`) and Twilio webhooks (`300/min`).
8. `backend/src/modules/voice/agent.controller.ts` — Implemented `verifyTwilioSignature(req)` (`X-Twilio-Signature` HMAC-SHA1 + `crypto.timingSafeEqual`) on `handleTwilioVoiceWebhook` and `handleTwilioStatusCallback`; removed `prisma.tenant.findFirst()` fallback in `persistTwilioTurnToInbox` (now fails closed).
9. `Abhishek_Yadav_frontend_UAT11/.../src/services/demoAuth.ts` — Added `isDemoAuthEnabled()` guard, attempted real `POST /api/v1/auth/login` first, and disabled `DEMO_ACCOUNTS` / `ensureDefaultSession()` in production.

### Added Files
1. `backend/tests/phase0-security.test.ts` — Regression tests for `system.routes.ts`, `appointment.routes.ts`, and Twilio `X-Twilio-Signature`.


---

## [Phase 1 — 2026-11-26] P0 Voice AI, Playground & Unified Inbox E2E Integration

### Modified Files
1. `Abhishek_Yadav_frontend_UAT11/.../src/services/voiceAgentService.ts` — Extended `sendSimulatorChat` with `citations`, `ragRunId`, `classification`, `grounded`; added `getPlaygroundStatus`, `getPlaygroundToken`, `createPlaygroundLead` via authenticated `apiClient`.
2. `Abhishek_Yadav_frontend_UAT11/.../src/app/voice/playground/page.tsx` — Replaced all 4 unauthenticated `fetch()` calls with `voiceAgentService` (`apiClient`), added `citations` to `TranscriptEntry`, and rendered source citation pills (`[ID:n] fileName · page · heading`).
3. `backend/src/modules/ai-orchestrator/channel-adapters.ts` — Added `history` parameter to `toTwilioVoiceRequest`.
4. `backend/src/modules/voice/agent.controller.ts` — Propagated `agentId` through `makeTwilioCall` & `handleTwilioVoiceWebhook` `<Gather>` URLs, loaded tenant-scoped `InboxActivity` conversation history into `toTwilioVoiceRequest`, changed `senderType` to `'BOT'`, added deterministic `sha256` `idempotencyKey` + `skipDuplicates: true`, and emitted `inboxGateway.broadcastToTenant` (`inbox:activity_created`, `inbox:conversation_updated`).
5. `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/inbox/page.tsx` — Replaced hardcoded `INITIAL_CONVERSATIONS` & `/playground/lead` fetch with `inboxService` (`GET /api/v1/inbox/conversations`, `GET .../activities`, `POST /api/v1/inbox/ingest`), connected `/ws/v1/inbox` via single-use ticket (`POST /api/v1/inbox/ticket`), and rendered `metadata.citations[]` badges.

### Added Files
1. `Abhishek_Yadav_frontend_UAT11/.../src/services/inboxService.ts` — Authenticated Unified Inbox REST + WebSocket ticket client.


---

## [Phase 2 — 2026-11-26] P1 Frontend-Backend Consolidation

### Modified Files
1. `src/services/api/interceptors.ts` — Added `x-tenant-id` header injection from `localStorage.getItem("tenant_id")`.
2. `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/{inventory,invoice,orders,payments,products,quotation}/page.tsx` — Consolidated API-wired Finance & Inventory pages from root `src/` into `UAT11`.
3. `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/{contacts,organizations,followup,field-visits,entity-journey}/page.tsx` & `task-management/components/TaskManagementContent.tsx` — Wired to live `/api/v1/contacts`, `/api/v1/organizations`, `/api/v1/followups`, `/api/v1/tasks`, `/api/v1/field-visits`, and `/api/v1/journey/timeline` endpoints.
4. `backend/src/modules/crm/leads/lead.{schema,service,controller,routes}.ts` — Added `PATCH /api/v1/leads/:leadId` and `DELETE /api/v1/leads/:leadId` (tenant-scoped soft-archive + `LeadActivity` audit log).
5. `backend/src/modules/crm/pipelines/pipeline.{service,controller,routes}.ts` — Added `PATCH /api/v1/pipelines/:pipelineId` and `DELETE /api/v1/pipelines/:pipelineId` (soft-deactivate non-default pipelines via `isActive: false`).
6. `backend/src/modules/voice/agent.{controller,routes}.ts` — Added `POST /api/v1/voice/chats/message` (`readGuard`) backed by `KnowledgeOrchestrator` (`toWebChatRequest`).
7. `Abhishek_Yadav_frontend_UAT11/.../src/services/voiceAgentService.ts` & `src/app/voice/chats/session/[id]/page.tsx` — Added `sendVoiceChatMessage` and replaced hardcoded `setTimeout` mock replies with real `KnowledgeOrchestrator` responses.

### Added Files
1. `Abhishek_Yadav_frontend_UAT11/.../src/services/financeService.ts` — Consolidated Finance & Inventory API client in `UAT11`.
2. `Abhishek_Yadav_frontend_UAT11/.../src/services/crmOperationsService.ts` — Typed API service for Organizations, Tasks, Follow-ups, Field Visits, and Entity Journey.


---

## [Phase 3 — 2026-11-26] Financial Integrity, Credential Vault, WhatsApp AI & Automation

### Modified Files
1. `backend/package.json` — Installed `pdfkit` and `@types/pdfkit`.
2. `backend/src/config/env.ts` — Added `VAULT_MASTER_KEY`, `VAULT_KEY_VERSION`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
3. `backend/prisma/schema.prisma` — Added `ProviderCredential` model (`provider_credentials`) for envelope-encrypted secrets.
4. `backend/src/app.ts` — Registered `secureVaultRoutes` at `/api/v1/vault` and `/vault`.
5. `backend/src/modules/finance/payment.controller.ts` & `finance.schema.ts` — Enforced `(req as any).rawBody` (no `JSON.stringify` fallback) and `x-razorpay-event-id` header support.
6. `backend/src/modules/finance/finance.service.ts` & `invoice.controller.ts` — Implemented `crypto.timingSafeEqual` + cross-tenant webhook rejection + wallet top-up webhook support; replaced fake HTML `generateInvoicePdf` with `pdfkit` binary PDF (`application/pdf`) + `storageAdapter.save`; replaced hardcoded wallet overview metrics with real DB queries and audit logs.
7. `backend/src/modules/finance/wallet.routes.ts` & `wallet.controller.ts` — Restricted `POST /topup` to `requireRole('SuperAdmin', 'Admin', 'TenantAdmin')`.
8. `backend/src/modules/whatsapp/whatsapp.service.ts`, `whatsapp-webhook.service.ts`, `whatsapp.controller.ts`, `whatsapp.routes.ts` — Connected outbound messaging to `whatsAppMetaClient` (Vault-backed Meta Graph API), dispatched inbound `TEXT` messages via `whatsAppAiQueue` (`KnowledgeOrchestrator`), and added `GET/PATCH /ai-config`.
9. `backend/src/modules/automation/automation.schema.ts`, `execution/action-dispatcher.ts`, `execution/workflow-execution.service.ts` — Added `UPDATE_TASK`, `CREATE_FOLLOWUP`, `SEND_WHATSAPP_MESSAGE`, Zod validation, DB persistence (`prisma.task.create`), SSRF-safe `WEBHOOK`, and idempotency keys.
10. `Abhishek_Yadav_frontend_UAT11/.../src/services/financeService.ts` — Added binary `downloadInvoicePdf(id)` (`responseType: 'blob'`).

### Added Files
1. `backend/prisma/migrations/0021_add_provider_credentials/migration.sql` — Created `provider_credentials` table in Neon PostgreSQL.
2. `backend/src/modules/vault/vault.{schema,service,controller,routes}.ts` — AES-256-GCM envelope-encrypted Credential Vault.
3. `backend/src/modules/whatsapp/whatsapp-meta.client.ts` & `whatsapp-ai.queue.ts` — Meta Graph API client & BullMQ AI reply worker.
4. `backend/tests/phase3-enterprise.test.ts` — 8 tests covering Tasks 3.1–3.6.
5. `Abhishek_Yadav_frontend_UAT11/.../src/services/vaultService.ts` — Masked Vault & WhatsApp AI config API client.
11. `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/invoice/page.tsx` — Added binary PDF download button using `financeService.downloadInvoicePdf`.
12. `Abhishek_Yadav_frontend_UAT11/.../src/app/(crm)/credit-billing/components/CreditBillingContent.tsx` — Wired live `getWalletOverview()` metrics and real commerce tables (`getInvoices`, `getQuotations`, `getPayments`, `getProducts`, `getInventory`).
13. `Abhishek_Yadav_frontend_UAT11/.../src/features/management/WhatsAppConfigurationView.tsx` — Added WhatsApp AI Auto-Reply toggle and Encrypted Provider Credential Vault management UI backed by `vaultService`.


---

## [Phase 4 — 2026-11-26] Dedicated Worker, Docker/CI Hardening & Stage 7 RAG Evaluation

### Modified Files
1. `backend/package.json` — Added `"worker": "tsx src/worker.ts"` and `"start:worker": "node dist/worker.js"`.
2. `backend/docker-compose.staging.yml` — Fixed `NODE_ENV: staging` → `NODE_ENV: production`, added `STORAGE_DRIVER: local`, `VAULT_MASTER_KEY`, and switched `worker` service command from `dist/server.js` to `dist/worker.js`.

### Added Files
1. `backend/src/worker.ts` — Dedicated background worker entrypoint (no HTTP server bound) running `KnowledgeIndexWorker`, `CrawlerWorker`, `workflowExecutionWorker`, and `whatsAppAiQueue` with graceful `SIGINT`/`SIGTERM` shutdown.
2. `.github/workflows/ci.yml` — GitHub Actions CI running backend `tsc --noEmit`, `vitest run`, and `UAT11` `tsc --noEmit`.
3. `backend/tests/eval/golden-dataset.json`, `backend/tests/eval/rag-eval.runner.ts`, `backend/tests/stage7-rag-eval.test.ts` — Stage 7 RAG evaluation harness measuring `Recall@K`, `MRR`, `NDCG@K`, `Faithfulness`, `Citation Accuracy`, `Abstention Accuracy`, and `Cross-Tenant Isolation`.
