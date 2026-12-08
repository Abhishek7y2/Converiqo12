# CONVERIQO ENTERPRISE — FINAL REMEDIATION CHECKLIST
**Document Code:** CE-REMEDIATION-CHECKLIST-2026  
**Auditor:** Principal Enterprise Software Architect & QA Lead  
**Audit Date:** November 25, 2026  
**Target Milestone:** Full Production Acceptance & Mock Data Elimination  

---

## 1. Executive Summary & Acceptance Rules

This checklist provides engineering tasks, target source files, implementation steps, and acceptance criteria to transition Converiqo Enterprise from **NEEDS WORK** to **COMPLETE FOR THE VERIFIED SCOPE**.

### Non-Negotiable Acceptance Rules
1. **Zero Mock Business Data:** No production UI view may import static fixture arrays (`mockWhatsAppData.ts`, `INITIAL_LEADS`, static call logs).
2. **Zero Silent Fallbacks:** No failed API call may silently render mock data in a `catch` block.
3. **Database Single Source of Truth:** All displayed leads, chats, calls, metrics, and workflows must originate from Neon PostgreSQL via Fastify APIs.
4. **Zero Plaintext Secrets:** Secret vault operations must remain fail-closed until an enterprise KMS is integrated.

---

## 2. Phase 0: Immediate Critical Fixes (Within 24–48 Hours)

### [ ] Task P0-1: Re-Wire CRM Leads Dashboard to Official Fastify Backend
* **Target Files:**
  - `src/app/(crm)/crm-leads/page.tsx`
  - `src/services/leadService.ts`
  - Delete `src/services/LeadServiceUpdated.ts` (Calls unmapped 404 route)
* **Action Steps:**
  1. Remove `INITIAL_LEADS` import and replace initial state `useState<MagloLead[]>(INITIAL_LEADS)` with empty array `useState<MagloLead[]>([])`.
  2. Remove `localStorage.getItem("CONVERIQO_CRM_LEADS")` merging logic.
  3. Replace `fetch('/api/v1/voice/playground/leads')` with `leadService.getLeads()`.
  4. In `catch (err)` block on line 605, remove `setLeads([...INITIAL_LEADS])`. Render `error` state banner instead.
* **Acceptance Criteria:**
  - Navigating to `/crm-leads` issues `GET /api/v1/leads`.
  - Creating a new lead via Fastify API or incoming call displays immediately in the table.
  - Zero imports of `leadsData.ts` in production build.

---

### [ ] Task P0-2: Eliminate Mock Data in Babbler WhatsApp Views
* **Target Files:**
  - `src/features/whatsapp/pages/ChatInbox.tsx`
  - `src/features/whatsapp/pages/ContactList.tsx`
  - `src/features/whatsapp/pages/TemplateManager.tsx`
  - `src/features/whatsapp/pages/AnalyticsDashboard.tsx`
  - Archive `src/data/mockWhatsAppData.ts` to `src/data/_deprecated/`
* **Action Steps:**
  1. Implement `src/services/whatsappService.ts` wrapping official endpoints:
     - `GET /api/v1/whatsapp/chats`
     - `GET /api/v1/whatsapp/messages/:chatId`
     - `POST /api/v1/whatsapp/send`
     - `GET /api/v1/whatsapp/templates`
     - `GET /api/v1/whatsapp/analytics`
  2. Connect `ChatInbox.tsx` to `whatsappService.getChats()` and attach Socket.IO listener on `/whatsapp` namespace.
  3. Replace all 14 imports of `mockWhatsAppData.ts` with React Query hooks.
* **Acceptance Criteria:**
  - Sending a test inbound webhook via curl triggers an immediate UI notification and displays the real message in the chat bubble.
  - No references to `mockWhatsAppData.ts` in production bundle.

---

### [ ] Task P0-3: Eliminate Hardcoded Metrics on Dashboard & Voice Directory
* **Target Files:**
  - `src/app/voice/agents/page.tsx`
  - `src/app/voice/dashboard/page.tsx`
  - `backend/src/modules/voice/telephony.controller.ts`
* **Action Steps:**
  1. In `src/app/voice/agents/page.tsx`, replace hardcoded `"94.2%"` text badge with dynamic `data?.averageSuccessRate ?? "0.0%"`.
  2. In `src/app/voice/dashboard/page.tsx`, when `totalCalls === 0`:
     - Render neutral flat dashed line on Call Volume trend instead of synthetic bezier SVG curve.
     - Render neutral grey ring with `"0.0% / No Calls Recorded"` on Call Outcome donut chart instead of 94.2%.
* **Acceptance Criteria:**
  - When database call count is zero, UI displays 0 and "No Calls Recorded".

---

### [ ] Task P0-4: Verify JWT 401 Silent Refresh in Interceptors
* **Target Files:**
  - `src/services/api/interceptors.ts`
  - `src/app/voice/agents/page.tsx`
* **Action Steps:**
  1. Verify proactive token expiration check in Axios request interceptor (`exp - now < 60s`).
  2. Verify 401 retry queue transparently re-executes pending requests upon token refresh.
* **Acceptance Criteria:**
  - When access token expires after 15 minutes, browsing `/voice/agents` refreshes token in background without showing 401 error banner.

---

## 3. Phase 1: High Priority Cross-Module Wiring (Days 3–7)

### [ ] Task P1-1: Implement Automation Action Dispatcher for WhatsApp & SMS
* **Target Files:**
  - `backend/src/modules/automation/execution/action-dispatcher.ts`
  - `backend/src/modules/whatsapp/whatsapp.service.ts`
  - `backend/src/modules/communication/email.service.ts`
* **Action Steps:**
  1. Replace `ACTION_NOT_CONFIGURED` stub for `SEND_WHATSAPP` with call to `whatsAppService.sendTemplateMessage()`.
  2. Replace `ACTION_NOT_CONFIGURED` stub for `SEND_SMS` with call to `twilioService.sendSms()`.
* **Acceptance Criteria:**
  - Triggering a customer journey automation rule sends an actual WhatsApp template message to the recipient's phone.

---

### [ ] Task P1-2: Add Normalized `VoiceCallRecord` Model in Prisma Schema
* **Target Files:**
  - `backend/prisma/schema.prisma`
  - Run `npx prisma migrate dev --name add_voice_call_record`
* **Action Steps:**
  1. Add `VoiceCallRecord` model with `tenantId`, `agentId`, `leadId`, `durationSeconds`, `disposition`, `sentimentScore`, `recordingUrl`, and `diarizedJson`.
  2. Migrate existing call history from `LeadActivity` JSON into `VoiceCallRecord`.
* **Acceptance Criteria:**
  - Table `VoiceCallRecord` exists in Neon PostgreSQL with foreign key cascade to `VoiceAgent`.

---

### [ ] Task P1-3: Connect Voice Agent Studio Tabs 10, 11 & 12
* **Target Files:**
  - `src/app/voice/agents/[id]/components/CallLogsTab.tsx`
  - `src/app/voice/agents/[id]/components/WebhooksTab.tsx`
  - `src/app/voice/agents/[id]/components/PostCallActionsTab.tsx`
  - `src/features/voice/components/CallTranscriptModal.tsx`
* **Action Steps:**
  1. **Tab 10:** Wire `CallLogsTab.tsx` to `GET /api/v1/voice/agents/:id/calls`.
  2. **Transcript Modal:** Populate `CallTranscriptModal.tsx` from real `VoiceCallRecord.diarizedJson`.
  3. **Tab 11:** Implement HMAC SHA-256 outbound webhook dispatcher for `call.started`, `call.ended`.
  4. **Tab 12:** Implement post-call workflow trigger executing SMS confirmation and WhatsApp PDF receipt.
* **Acceptance Criteria:**
  - Clicking "View Transcript" in Tab 10 loads the genuine call transcript and audio recording.

---

## 4. Phase 2: Medium Priority Architectural Hardening (Weeks 2–3)

### [ ] Task P2-1: Containerized Sandbox for Custom Tool Execution
* **Target Files:**
  - `backend/src/modules/tools/sandbox.service.ts`
  - `backend/src/modules/voice/agent.service.ts`
* **Action Steps:**
  1. Deploy isolated V8 engine (`isolated-vm`) with 64MB RAM limit, 2500ms timeout, and strict network allowlisting.
  2. Replace HTTP 503 fail-closed in `executeTool` with sandboxed execution.
* **Acceptance Criteria:**
  - Custom agent tool executes standard JavaScript calculations safely without host access.

---

### [ ] Task P2-2: Pre-LLM PII Masking & Guardrails Middleware
* **Target Files:**
  - `backend/src/modules/guardrails/pii-masker.ts`
  - `backend/src/modules/voice/agent.service.ts`
* **Action Steps:**
  1. Implement regex and NER redaction for phone numbers, credit card numbers, and tax IDs.
  2. Unmask tokens on LLM response before passing to neural TTS synthesizer.
* **Acceptance Criteria:**
  - Caller speech containing a payment card number is redacted before transmission to OpenAI/Sarvam.

---

### [ ] Task P2-3: Extend Knowledge Base (RAG) to WhatsApp & Web Chatbot
* **Target Files:**
  - `backend/src/modules/knowledge/rag-retriever.service.ts`
  - `backend/src/modules/whatsapp/whatsapp.service.ts`
  - `backend/src/services/faqAiBotService.ts`
* **Action Steps:**
  1. Extract pgvector RAG retriever into shared service.
  2. Call retriever in `WhatsAppService` incoming message handler and inject context into prompt.
* **Acceptance Criteria:**
  - WhatsApp question about an uploaded company PDF receives an accurate, cited response.

---

## 5. Phase 3: Enterprise Scale & Compliance (Weeks 4+)

### [ ] Task P3-1: Distributed Event Bus (Redis Streams Migration)
* **Target Files:**
  - `backend/src/core/event-bus.ts`
* **Action Steps:**
  1. Replace Node.js `EventEmitter` with Redis Streams consumer groups.
* **Acceptance Criteria:**
  - Firing an event on backend instance 1 triggers automation execution on backend instance 2.

---

### [ ] Task P3-2: Neon PostgreSQL Row-Level Security (RLS) Enforcement
* **Target Files:**
  - `backend/prisma/schema.prisma`
  - PostgreSQL SQL migration script
* **Action Steps:**
  1. Enable RLS on all 65 tables.
  2. Attach Fastify connection hook executing `SET LOCAL app.current_tenant_id = '<tenant_id>'`.
* **Acceptance Criteria:**
  - Raw SQL query omitting WHERE clause returns zero rows unless session tenant is set.

---

## 6. Implementation Sign-off Matrix

| Phase | Milestone | Owner | Target Delivery | Acceptance Status | Sign-off |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **P0** | CRM & WhatsApp Mock Elimination | Frontend Lead | Day 2 | [ ] Pending Approval | _________ |
| **P1** | Action Dispatcher & VoiceCallRecord | Full-Stack Lead | Day 7 | [ ] Pending Approval | _________ |
| **P2** | Tool Sandbox & PII Guardrails | Security Architect | Week 3 | [ ] Pending Approval | _________ |
| **P3** | Redis Event Bus & Database RLS | DevOps Lead | Week 5 | [ ] Pending Approval | _________ |
