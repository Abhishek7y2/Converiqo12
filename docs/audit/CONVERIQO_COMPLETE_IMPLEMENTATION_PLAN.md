# CONVERIQO ENTERPRISE — COMPLETE IMPLEMENTATION PLAN
**Document Code:** CE-IMPLEMENTATION-PLAN-2026  
**Date:** November 25, 2026  
**Goal:** Eliminate 100% of mock data, hardcoded metrics, `localStorage` business fallbacks, 404 endpoints, and stubbed dispatchers so every frontend view and backend API works end-to-end against Neon PostgreSQL and configured providers.

---

## 1. Execution Strategy & Sequencing

To make the entire platform 100% functional without breaking active modules, execute in **5 sequential Workstreams**:

1. **Workstream 1 (P0):** Maglo CRM — Re-wire `crm-leads`, remove `INITIAL_LEADS` / `localStorage`, and eliminate `/api/v1/leads-integration` (404) callers.
2. **Workstream 2 (P0):** Babbler WhatsApp — Create `whatsappService.ts` mapped to `whatsapp.routes.ts`, refactor all 14 views off `mockWhatsAppData.ts`, and wire Socket.IO real-time updates.
3. **Workstream 3 (P0):** Voice AI Dashboard & Directory — Remove hardcoded `94.2%` / `14820` / `95%` fallbacks and enforce real empty/error states.
4. **Workstream 4 (P1):** Voice Call Schema & Agent Studio Tabs 10–12 — Add `VoiceCallRecord` Prisma model, wire Call Logs & Transcript Modal, and implement Tab 11 Webhooks + Tab 12 Post-Call triggers.
5. **Workstream 5 (P1–P2):** Automation `ActionDispatcher`, RAG for WhatsApp/Chatbot, Billing API wiring (`wallet.routes.ts`), and Security/Sandbox hardening.

---

## 2. Workstream 1 (P0): Maglo CRM — Backend Wiring & Mock/404 Removal

### 2.1 Remove `INITIAL_LEADS` & `localStorage` from CRM Leads Page
* **Target File:** `Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/app/(crm)/crm-leads/page.tsx`
* **Current Gap (Lines 41, 54, 137–142, 606):** Initializes state with `INITIAL_LEADS`, merges `localStorage.getItem("CONVERIQO_CRM_LEADS")`, queries `/api/v1/voice/playground/leads`, and silently resets to `[...INITIAL_LEADS]` in `catch`.
* **Implementation Steps:**
  1. Remove `INITIAL_LEADS` import and `localStorage` `CONVERIQO_CRM_LEADS` read/write logic.
  2. Replace initial state with `useState<MagloLead[]>([])` plus `isLoading` and `error` states.
  3. Wire list, create, detail, status update, and timeline actions to official backend routes in `backend/src/modules/crm/leads/lead.routes.ts`:
     - List: `GET /api/v1/leads`
     - Create: `POST /api/v1/leads`
     - Detail: `GET /api/v1/leads/:leadId`
     - Activities/Timeline: `GET /api/v1/leads/:leadId/activities`
     - Status Update: `PATCH /api/v1/leads/:leadId/status`
     - Convert to Deal: `POST /api/v1/leads/:leadId/convert-to-deal`
  4. On API failure, display an error banner with a `[Retry]` button instead of falling back to static data.

### 2.2 Eliminate All `/api/v1/leads-integration` (404) Callers
* **Backend Reality:** `/api/v1/leads-integration` does **not** exist in `backend/src/app.ts`.
* **Affected Frontend Files (8 files):**
  1. `src/services/LeadServiceUpdated.ts` -> Deprecate/remove or refactor all methods to call `/api/v1/leads`, `/api/v1/leads/:leadId`, and `/api/v1/leads/:leadId/activities`.
  2. `src/app/(crm)/crm-leads/components/AccelerationKpiStrip.tsx` -> Point KPI fetches to `GET /api/v1/analytics` and `GET /api/v1/leads`.
  3. `src/app/(crm)/crm-leads/crm-threads/page.tsx` & `src/app/(crm)/crm-leads/crm-threads/[id]/page.tsx` -> Point thread/activity fetches to `GET /api/v1/leads/:leadId/activities` and `GET /api/v1/inbox`.
  4. `src/components/crm/leads/AiScopePanel.tsx` & `src/components/leads/AiScopePanel.tsx` -> Point lead context fetches to `GET /api/v1/leads/:leadId`.
  5. `src/hooks/useDashboardData.ts` -> Point dashboard metrics to `GET /api/v1/analytics`.
  6. `src/hooks/useLeadPipeline.ts` -> Point pipeline data to `GET /api/v1/pipelines` and `GET /api/v1/deals`.

### 2.3 Wire Lead 360 Modal & Appointments
* `src/app/(crm)/crm-leads/components/MagloLeadDetailModal.tsx`: Fetch live timeline via `GET /api/v1/leads/:leadId/activities` when opened.
* `src/app/(crm)/(admin)/(ui-elements)/appointment/page.tsx`: Connect to `GET /api/v1/appointments` and `POST /api/v1/appointments` (`appointment.routes.ts`).

---

## 3. Workstream 2 (P0): Babbler WhatsApp — Remove `mockWhatsAppData.ts` (14 Views)

### 3.1 Create Unified Frontend `whatsappService.ts`
* **Target File:** `Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/services/whatsappService.ts`
* **Map directly to verified Fastify routes in `backend/src/modules/whatsapp/whatsapp.routes.ts`:**
  - **Dashboard:** `GET /api/v1/whatsapp/dashboard`
  - **Inbox / Conversations:** `GET /api/v1/whatsapp/conversations`, `GET /api/v1/whatsapp/conversations/:id`, `PATCH /api/v1/whatsapp/conversations/:id`, `POST /api/v1/whatsapp/conversations/:id/messages`, `POST /api/v1/whatsapp/conversations/:id/quick-action`
  - **Templates:** `GET/POST/PATCH/DELETE /api/v1/whatsapp/templates`, `POST /api/v1/whatsapp/templates/:id/submit`, `POST /api/v1/whatsapp/templates/sync`
  - **Campaigns & Audience:** `GET/POST /api/v1/whatsapp/campaigns`, `GET /api/v1/whatsapp/campaigns/:id`, `POST /api/v1/whatsapp/campaigns/:id/validate-audience`, `POST /api/v1/whatsapp/campaigns/:id/validate-audience-csv`, `GET /api/v1/whatsapp/campaigns/:id/rejected-recipients/export`, `POST /api/v1/whatsapp/campaigns/:id/dispatch`
  - **Suppressions / Opt-outs:** `GET/POST /api/v1/whatsapp/suppressions`, `DELETE /api/v1/whatsapp/suppressions/:phone`
  - **Flows:** `GET/POST /api/v1/whatsapp/flows`, `GET /api/v1/whatsapp/flows/:id`, `POST /api/v1/whatsapp/flows/:id/publish`, `POST /api/v1/whatsapp/flows/sync`

### 3.2 Refactor All 14 `mockWhatsAppData` Consumers & Wire Socket.IO
Replace `mockWhatsAppData.ts` imports with `whatsappService.ts` + loading/empty/error states in all 14 files:
1. `src/features/dashboard/WhatsAppDashboardView.tsx` -> `GET /api/v1/whatsapp/dashboard`
2. `src/features/inbox/WhatsAppInboxView.tsx` -> `GET /api/v1/whatsapp/conversations` + WebSocket listener (`whatsapp.gateway.ts`)
3. `src/features/contacts/WhatsAppContactsView.tsx` & `WhatsAppContactDetailsView.tsx` -> `GET /api/v1/contacts` + `GET /api/v1/whatsapp/conversations`
4. `src/features/templates/WhatsAppTemplatesView.tsx` -> `GET /api/v1/whatsapp/templates`
5. `src/features/campaigns/WhatsAppCampaignView.tsx`, `WhatsAppCampaignCreateView.tsx`, `WhatsAppCampaignDetailsView.tsx` -> `/api/v1/whatsapp/campaigns`
6. `src/features/audience/WhatsAppAudienceView.tsx` & `WhatsAppAudienceCreateView.tsx` -> `/api/v1/whatsapp/campaigns/:id/validate-audience` & `/api/v1/contacts`
7. `src/features/flows/WhatsAppFlowsView.tsx` -> `/api/v1/whatsapp/flows`
8. `src/features/automation/WhatsAppAutomationView.tsx` -> `GET /api/v1/automations`
9. `src/features/billing/WhatsAppBillsPaymentsView.tsx` -> `GET /api/v1/billing` (`wallet.routes.ts`)
10. `src/features/management/WhatsAppUserManagementView.tsx` -> `GET /api/v1/users/me` / tenant team endpoints
* **Cleanup:** Delete `src/data/mockWhatsAppData.ts` once all 14 imports are removed.

---

## 4. Workstream 3 (P0): Voice AI Dashboard & Directory Fallback Removal

* **File 1:** `src/app/voice/dashboard/page.tsx` (Lines 414–444)
  - Remove hardcoded fallback object (`totalCallsProcessed: 14820`, `periodComparison: "+12.4%"`, `callSuccessRate: 94.2`, `avgDurationFormatted: "2m 45s"`, `turnLatencyMs: 380`, `aiSuccessRateStr = "94.2%"`, and static outcome percentages `12%` / `6%`).
  - When `dashboardData` is loading, render skeleton loaders. When empty (`totalCallsProcessed === 0`), render `0`, `0%` / `N/A`, and an empty chart state. When API fails, render an error banner with `[Retry]`.
* **File 2:** `src/app/voice/agents/page.tsx` (Lines 64, 122–125, 611, 699)
  - Remove `if (agents.length === 0) return 94.2;` -> return `0` or `"N/A"`.
  - Remove `a.successRate ?? 95.0` and `{agent.successRate || 95}%` -> default to `0` (`a.callsHandled > 0 ? a.successRate : 0`).

---

## 5. Workstream 4 (P1): Voice Call Persistence & Agent Studio Tabs 10–12

1. **Prisma Schema Migration (`backend/prisma/schema.prisma`):**
   - Add normalized `VoiceCallRecord` model (`id`, `tenantId`, `agentId`, `leadId`, `contactId`, `callerNumber`, `recipientNumber`, `telephonyTrunk`, `audioCodec`, `durationSeconds`, `disposition`, `sentimentScore`, `recordingUrl`, `diarizedJson`, `summary`, `extractedFields`, `createdAt`).
   - Run `npx prisma migrate dev --name add_voice_call_record` and backfill existing `LeadActivity` (`VOICE_CALL_CONVERSATION`) rows.
2. **Backend Endpoints (`backend/src/modules/voice/agent.routes.ts`):**
   - Add `GET /api/v1/voice/agents/:id/calls` (paginated call logs from `VoiceCallRecord`).
   - Add `GET /api/v1/voice/calls/:callId` (single call with diarized transcript, summary, extracted CRM fields, and signed audio URL).
3. **Frontend & Event Wiring:**
   - **Tab 10 (`CallLogsTab.tsx`) & `CallTranscriptModal.tsx`:** Remove hardcoded `Jonathan Pierce`, `Elena Rostova`, `Marcus Sterling`, `Sophia Chen`, and `Robert Anderson` fixtures; fetch from `/api/v1/voice/agents/:id/calls` and `/api/v1/voice/calls/:callId`.
   - **Tab 11 (`WebhooksTab.tsx`):** Persist `webhookUrl` + `subscribedEvents` via `PATCH /api/v1/voice/agents/:id`; implement `voice-webhook.service.ts` to sign (`X-Converiqo-Signature` HMAC-SHA256) and POST lifecycle events (`call.started`, `call.ended`, `tool.executed`, `transcript.generated`).
   - **Tab 12 (`PostCallActionsTab.tsx`):** Persist `postCallConfig` flags and trigger post-call workflow execution on `call.ended` (CRM Lead/Activity sync + WhatsApp/SMS confirmation).

---

## 6. Workstream 5 (P1–P2): Automation, RAG, Billing & Security Hardening

1. **Automation Action Dispatcher (`backend/src/modules/automation/execution/action-dispatcher.ts`):**
   - Replace `ACTION_NOT_CONFIGURED` returns for `WHATSAPP`, `EMAIL`, `SMS`, and `WEBHOOK` by invoking `whatsAppService`, `twilioService`, `emailService`, and signed outbound HTTP POSTs with retry/idempotency keys.
   - Persist `CREATE_TASK` directly into `prisma.task` inside the execution worker and record `AutomationExecutionLog`.
2. **Billing Mock Removal:**
   - Replace `src/services/creditBillingMockService.ts` and `src/services/crm/creditBillingMockService.ts` with live calls to `GET/POST /api/v1/billing` (`backend/src/modules/finance/wallet.routes.ts`).
3. **RAG Extension to WhatsApp & Web Chatbot:**
   - Extract `agent.service.ts:assembleContext` vector/BM25 retrieval into a shared `ragRetrieverService` and invoke it in `whatsapp.service.ts` (auto-reply flow) and `faqAiBotService.ts`.
4. **Security & Isolation Hardening:**
   - Configure KMS envelope encryption (AWS KMS / Vault) to unblock `GET/POST /api/v1/vault/credentials`.
   - Deploy `isolated-vm` / container sandbox with strict timeout & network allowlist to unblock `POST /api/v1/voice/tools/:id/execute`.
   - Add pre-LLM PII redaction middleware (`pii-masker.ts`) and PostgreSQL Row-Level Security (RLS) policies on tenant-scoped tables.

---

## 7. Verification & Acceptance Gate (Definition of 100% Working)

Before declaring completion, every workstream must pass:
1. **Zero-Mock Static Gate:** Repository search returns `0` imports of `mockWhatsAppData.ts`, `INITIAL_LEADS`, `CONVERIQO_CRM_LEADS`, `creditBillingMockService`, and `/api/v1/leads-integration`.
2. **API Contract & Integration Suite:** Run `backend` Vitest suite + isolated DB integration tests for CRM, WhatsApp, Voice AI, Knowledge, and Automation (`0` failed tests, `0` 404/500 errors).
3. **Live UI & Network Verification:** Open `/crm-leads`, `/whatsapp`, `/voice/dashboard`, `/voice/agents`, and `/voice/agents/:id` in browser and verify every action issues `2xx` API calls against Fastify, persists to Neon PostgreSQL, and renders accurate empty/error/retry states when backend is stopped.
