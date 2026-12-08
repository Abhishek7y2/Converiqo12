# CONVERIQO ENTERPRISE — REMEDIATION ROADMAP
**Document Type:** Phased Engineering Implementation & Technical Remediation Plan  
**Auditor:** Principal Enterprise Architect & Senior Systems Auditor  
**Audit Date:** November 25, 2026  
**Status:** Approved for Implementation (Phases P0 to P3)  

---

## 1. Executive Summary & Remediation Strategy

The independent technical audit of Converiqo Enterprise revealed a robust, high-performance backend infrastructure powered by Fastify, Prisma ORM, Neon PostgreSQL, Sarvam AI, and pgvector. However, significant disconnects exist between the frontend presentation tier and the backend service tier:

1. **Frontend Mock Data Encapsulation:** Critical user-facing pages (CRM Leads, WhatsApp Inbox, Telephony Command Center, Voice Agent Logs) rely on static fixtures (`INITIAL_LEADS`, `mockWhatsAppData.ts`, hardcoded 94.2% metrics, and localStorage) rather than the official backend REST endpoints.
2. **Action Dispatcher Stubs:** The core workflow engine (`backend/src/modules/automation/execution/action-dispatcher.ts`) defaults external triggers (WhatsApp messages, SMS alerts, external webhooks) to `{ success: false, failureCode: 'ACTION_NOT_CONFIGURED' }`.
3. **Overloaded Relational Schema:** Voice call interactions are stored inside `LeadActivity` JSON payloads rather than a normalized, indexable `VoiceCallRecord` model, complicating historical aggregations and diarized audio transcript retrieval.
4. **Security Fail-Closed Stubs:** Custom Agent Tools (`executeTool`) and Vault secrets are hard-coded to return HTTP 503 until a production KMS and secure sandbox environment are deployed.

This roadmap details the exact, step-by-step engineering instructions required to transform Converiqo Enterprise into a 100% production-ready, fully connected platform.

---

## 2. Remediation Overview & Phased Timeline

```mermaid
gantt
    title Converiqo Enterprise Remediation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 0 (Immediate P0)
    Re-wire CRM Leads to GET /api/v1/leads           :p0_1, 2026-11-26, 1d
    Eliminate WhatsApp Mock Data (14 views)          :p0_2, 2026-11-26, 2d
    Eliminate Hardcoded Dashboard & Directory Stats  :p0_3, 2026-11-27, 1d
    Fix Voice Studio 401 JWT Expiry & Auto-Refresh   :p0_4, 2026-11-26, 1d
    section Phase 1 (High Priority P1)
    Implement Automation Action Dispatcher           :p1_1, 2026-11-28, 2d
    Create Normalized VoiceCallRecord Model          :p1_2, 2026-11-29, 2d
    Connect Voice Studio Tabs 10, 11, 12             :p1_3, 2026-11-30, 2d
    Implement Outbound Webhook HMAC Dispatcher       :p1_4, 2026-12-01, 1d
    section Phase 2 (Medium Priority P2)
    Containerized Sandbox for Custom Tool Execution  :p2_1, 2026-12-02, 4d
    Pre-LLM PII Masking & Guardrails Middleware      :p2_2, 2026-12-04, 3d
    Extend Knowledge Base (RAG) to WhatsApp/Chatbot  :p2_3, 2026-12-06, 3d
    section Phase 3 (Enterprise Scale P3)
    Distributed Event Bus (Redis Streams Migration)  :p3_1, 2026-12-09, 5d
    LiveKit Full-Duplex WebRTC Media Streaming       :p3_2, 2026-12-14, 6d
    Neon Database RLS & Multi-Region Setup           :p3_3, 2026-12-18, 4d
```

---

## 3. Phase 0: Immediate / Critical Remediation (P0 — 24 to 48 Hours)

### P0-1: Re-Wire CRM Leads Dashboard to Official Fastify Backend
* **Problem:** `src/app/(crm)/crm-leads/page.tsx` reads `INITIAL_LEADS` from `leadsData.ts`, checks `localStorage.getItem("CONVERIQO_CRM_LEADS")`, and calls `GET /api/v1/voice/playground/leads`. Real backend leads created via incoming calls, WhatsApp chats, or public forms remain invisible in the CRM UI.
* **Target Files:**
  - [page.tsx](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/app/(crm)/crm-leads/page.tsx)
  - [leadService.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/services/leadService.ts)
  - [LeadServiceUpdated.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/services/LeadServiceUpdated.ts)
* **Implementation Steps:**
  1. Deprecate and delete `LeadServiceUpdated.ts` which routes to non-existent `/api/v1/leads-integration/`.
  2. In `src/app/(crm)/crm-leads/page.tsx`, replace `INITIAL_LEADS` import with React Query `useQuery` targeting `leadService.getLeads()`:
     ```typescript
     // src/services/leadService.ts
     import apiClient from '@/services/api/client';
     import { Lead, LeadListResponse } from '@/types/crm';

     export const leadService = {
       getLeads: async (params?: { page?: number; limit?: number; status?: string; search?: string }): Promise<LeadListResponse> => {
         const { data } = await apiClient.get<LeadListResponse>('/api/v1/leads', { params });
         return data;
       },
       getLeadById: async (id: string): Promise<Lead> => {
         const { data } = await apiClient.get<Lead>(`/api/v1/leads/${id}`);
         return data;
       },
       updateLeadStatus: async (id: string, status: string): Promise<Lead> => {
         const { data } = await apiClient.patch<Lead>(`/api/v1/leads/${id}`, { status });
         return data;
       }
     };
     ```
  3. Remove all `localStorage.setItem("CONVERIQO_CRM_LEADS")` fallbacks.
  4. Connect the Lead 360 Detail Modal to fetch real activity timeline entries from `GET /api/v1/leads/:id/timeline`.
* **Verification Criteria:**
  - Creating a lead via POST to `/api/v1/leads` instantly appears on `/crm-leads` upon refresh.
  - No references to `leadsData.ts` or `INITIAL_LEADS` in client bundle.

---

### P0-2: Eliminate Mock Data in Babbler WhatsApp Views
* **Problem:** 14 WhatsApp views in `src/features/` import directly from `src/data/mockWhatsAppData.ts` (789 lines of static objects). Real chats received via Meta webhook (`POST /api/v1/whatsapp/webhook`) are persisted in Neon PostgreSQL but never displayed to the user.
* **Target Files:**
  - `src/features/whatsapp/pages/ChatInbox.tsx`
  - `src/features/whatsapp/pages/ContactList.tsx`
  - `src/features/whatsapp/pages/TemplateManager.tsx`
  - `src/features/whatsapp/pages/AnalyticsDashboard.tsx`
  - `src/data/mockWhatsAppData.ts`
* **Implementation Steps:**
  1. Build unified `src/services/whatsappService.ts` wrapping:
     - `GET /api/v1/whatsapp/chats` (List active conversations)
     - `GET /api/v1/whatsapp/messages/:chatId` (Paginated message history)
     - `POST /api/v1/whatsapp/send` (Outbound text & interactive message dispatch)
     - `GET /api/v1/whatsapp/templates` (Official Meta message templates)
     - `GET /api/v1/whatsapp/analytics` (Real delivery and read rates)
  2. Replace static arrays in `ChatInbox.tsx` with dynamic WebSocket connection to `Fastify` via `socket.io-client` on namespace `/whatsapp`:
     ```typescript
     useEffect(() => {
       const socket = io(`${process.env.NEXT_PUBLIC_API_URL}/whatsapp`, {
         auth: { token: localStorage.getItem('access_token') }
       });
       socket.on('message:received', (newMsg: WhatsAppMessage) => {
         setMessages((prev) => [...prev, newMsg]);
       });
       return () => { socket.disconnect(); };
     }, [activeChatId]);
     ```
  3. Archive `src/data/mockWhatsAppData.ts` to `src/data/_deprecated/mockWhatsAppData.ts`.
* **Verification Criteria:**
  - Sending a test inbound webhook via curl triggers an immediate UI notification and displays the real message text in the conversation bubble.

---

### P0-3: Eliminate Hardcoded Metrics on Voice Agents Directory & Dashboard
* **Problem:** 
  - As observed in user screenshot, `/voice/agents` renders `Average Success Rate: 94.2%` as a hardcoded static string while real counters read `0`.
  - Telephony Operations Command Center renders static SVG paths for Call Volume trends and hardcoded 94.2% on the Call Outcome donut chart.
* **Target Files:**
  - [src/app/voice/agents/page.tsx](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/app/voice/agents/page.tsx)
  - [src/app/voice/dashboard/page.tsx](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/app/voice/dashboard/page.tsx)
  - [backend/src/modules/voice/telephony.controller.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/telephony.controller.ts)
* **Implementation Steps:**
  1. Create `/api/v1/voice/analytics/summary` endpoint in Fastify backend computing real-time metrics:
     ```typescript
     // backend/src/modules/voice/telephony.controller.ts
     export async function getTelephonySummary(req: FastifyRequest, reply: FastifyReply) {
       const tenantId = req.user.tenantId;
       const [totalAgents, activeBots, callStats] = await Promise.all([
         prisma.voiceAgent.count({ where: { tenantId } }),
         prisma.voiceAgent.count({ where: { tenantId, status: 'active' } }),
         prisma.leadActivity.aggregate({
           where: { tenantId, activityType: 'VOICE_CALL_CONVERSATION' },
           _count: { id: true },
           // compute success from sentiment / disposition metadata
         })
       ]);
       return reply.send({
         totalAgents,
         activeBots,
         totalCalls: callStats._count.id,
         averageSuccessRate: calculateSuccessRate(callStats)
       });
     }
     ```
  2. Replace hardcoded `94.2%` in `src/app/voice/agents/page.tsx` with dynamic `data?.averageSuccessRate ?? '0.0%'`.
  3. If no calls have been recorded yet, display `"N/A"` or `"0.0%"` rather than a misleading demo statistic.
* **Verification Criteria:**
  - When database has 0 calls, directory and dashboard accurately render `0` calls and `N/A` resolution, passing production authenticity verification.

---

### P0-4: Permanent Fix for 401 Unauthorized Session Drops in Voice Studio
* **Problem:** In user screenshot, `/voice/agents` displays `Request failed with status code 401 [Retry]` because the JWT token expired after 15 minutes and axios sent unauthenticated requests without proactive refresh.
* **Target Files:**
  - [src/services/api/interceptors.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/services/api/interceptors.ts)
  - [src/app/voice/agents/page.tsx](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/src/app/voice/agents/page.tsx)
* **Implementation Steps:**
  1. Enhance Axios request interceptor to check JWT expiration (`exp` claim) prior to making the network call:
     ```typescript
     client.interceptors.request.use(async (config) => {
       const token = localStorage.getItem('access_token');
       if (token && isTokenExpired(token)) {
         const refreshed = await refreshToken();
         if (refreshed) {
           config.headers.Authorization = `Bearer ${refreshed.accessToken}`;
           return config;
         }
       }
       if (token) config.headers.Authorization = `Bearer ${token}`;
       return config;
     });
     ```
  2. In Axios response interceptor, queue failed requests and replay them automatically upon successful refresh.
  3. On the frontend `Retry` button, if refresh fails, automatically redirect user to `/login?session_expired=true` instead of staying stuck on an error banner.
* **Verification Criteria:**
  - Expired token automatically refreshes silently in background without triggering 401 banner.

---

## 4. Phase 1: High Priority Cross-Module Wiring (P1 — Days 3 to 7)

### P1-1: Implement Automation Action Dispatcher for WhatsApp, Email & SMS
* **Problem:** When an automation rule fires (e.g., "Lead Stage Changed to Contacted" or "Call Completed with Positive Sentiment"), `action-dispatcher.ts` fails closed:
  ```typescript
  // backend/src/modules/automation/execution/action-dispatcher.ts
  default:
    return { success: false, failureCode: 'ACTION_NOT_CONFIGURED', error: `Action type ${action.type} is not configured` };
  ```
* **Target Files:**
  - [action-dispatcher.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/automation/execution/action-dispatcher.ts#L60-L100)
  - `backend/src/modules/whatsapp/whatsapp.service.ts`
  - `backend/src/modules/communication/email.service.ts`
* **Implementation Steps:**
  1. Import `WhatsAppService` and `TwilioSmsService` into `ActionDispatcher`:
     ```typescript
     case 'SEND_WHATSAPP': {
       const { recipientPhone, templateName, variables } = action.payload;
       const result = await this.whatsappService.sendTemplateMessage({
         tenantId: context.tenantId,
         to: recipientPhone,
         templateName,
         components: variables
       });
       return { success: result.success, executionId: result.messageId };
     }
     case 'SEND_SMS': {
       const { recipientPhone, body } = action.payload;
       const result = await this.twilioService.sendSms({
         to: recipientPhone,
         body,
         tenantId: context.tenantId
       });
       return { success: true, executionId: result.sid };
     }
     ```
  2. Persist execution results in `AutomationExecutionLog` table.
* **Verification Criteria:**
  - Triggering a test workflow sends an actual WhatsApp template message to the lead's mobile number.

---

### P1-2: Introduce Dedicated `VoiceCallRecord` Database Model in Prisma Schema
* **Problem:** Voice calls are stored as JSON blobs inside `LeadActivity`. This prevents relational indexing of call durations, recordings, transcripts, telephony trunks, and sentiment scores.
* **Target File:**
  - [schema.prisma](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/prisma/schema.prisma)
* **Implementation Steps:**
  1. Add normalized `VoiceCallRecord` model to `schema.prisma`:
     ```prisma
     model VoiceCallRecord {
       id              String          @id @default(uuid())
       tenantId        String
       tenant          Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
       agentId         String
       agent           VoiceAgent      @relation(fields: [agentId], references: [id], onDelete: Cascade)
       leadId          String?
       lead            Lead?           @relation(fields: [leadId], references: [id], onDelete: SetNull)
       contactId       String?
       contact         Contact?        @relation(fields: [contactId], references: [id], onDelete: SetNull)
       callerNumber    String
       recipientNumber String
       telephonyTrunk  String          @default("Twilio SIP (US-East)")
       audioCodec      String          @default("Opus 48kHz")
       durationSeconds Int             @default(0)
       disposition     CallDisposition @default(COMPLETED)
       sentimentScore  Float?
       sentimentLabel  String?         // "Positive (92%)"
       recordingUrl    String?
       diarizedJson    Json?           // Array of { speaker, start, end, text }
       summary         String?
       extractedFields Json?           // { budget, timeline, authority }
       createdAt       DateTime        @default(now())
       updatedAt       DateTime        @updatedAt

       @@index([tenantId, createdAt])
       @@index([agentId, createdAt])
       @@index([leadId])
     }
     ```
  2. Run `npx prisma migrate dev --name add_voice_call_record`.
* **Verification Criteria:**
  - PostgreSQL schema contains `VoiceCallRecord` table with strict foreign key cascading.

---

### P1-3: Connect Voice Agent Studio Tabs 10, 11 & 12 to Real Database
* **Problem:** As shown in user screenshots:
  - Tab 10 (Call Logs) displays static table with Jonathan Pierce, Elena Rostova, Marcus Sterling.
  - Tab 11 (Webhooks) displays unpersisted checkboxes and placeholder HMAC secret note.
  - Tab 12 (Post-Call Actions) displays static checkboxes without backend event listeners.
* **Target Files:**
  - `src/app/voice/agents/[id]/components/CallLogsTab.tsx`
  - `src/app/voice/agents/[id]/components/WebhooksTab.tsx`
  - `src/app/voice/agents/[id]/components/PostCallActionsTab.tsx`
  - [agent.controller.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/agent.controller.ts)
* **Implementation Steps:**
  1. **Tab 10 (Call Logs):** Query `GET /api/v1/voice/agents/:id/calls`. When clicked, open the `Voice Call Modal` populated from the real `VoiceCallRecord` record (Diarized transcript, summary, extracted fields, and signed audio URL).
  2. **Tab 11 (Webhooks):** Persist `webhookUrl`, `secretToken`, and `subscribedEvents` array in `VoiceAgent` model. Generate real cryptographically secure HMAC secret on creation.
  3. **Tab 12 (Post-Call Actions):** Persist post-call action flags (`smsConfirmation`, `crmSync`, `whatsappPdfReceipt`) in `VoiceAgent.postCallConfig` JSON column.
* **Verification Criteria:**
  - Modifying webhook URL and toggling post-call checkboxes persists changes to Neon PostgreSQL and reloads correctly after page refresh.

---

### P1-4: Implement Outbound Webhook HMAC Dispatcher
* **Problem:** When a voice call ends, no outbound webhook payload is actually signed or dispatched to the customer's external URL.
* **Target File:**
  - `backend/src/modules/voice/voice-webhook.service.ts`
* **Implementation Steps:**
  1. Build HMAC SHA-256 webhook dispatcher:
     ```typescript
     import crypto from 'crypto';
     import axios from 'axios';

     export async function dispatchVoiceWebhook(agent: VoiceAgent, event: string, payload: any) {
       if (!agent.webhookUrl) return;
       const timestamp = Date.now().toString();
       const body = JSON.stringify({ event, timestamp, data: payload });
       const signature = crypto.createHmac('sha256', agent.webhookSecret || 'secret')
                               .update(`${timestamp}.${body}`)
                               .digest('hex');

       await axios.post(agent.webhookUrl, body, {
         headers: {
           'Content-Type': 'application/json',
           'X-Converiqo-Signature': signature,
           'X-Converiqo-Timestamp': timestamp
         },
         timeout: 5000
       }).catch(err => console.error(`Webhook delivery failed: ${err.message}`));
     }
     ```
* **Verification Criteria:**
  - A call completion event successfully POSTs signed payload to an external test endpoint (e.g. webhook.site).

---

## 5. Phase 2: Medium Priority Architectural Hardening (P2 — Weeks 2 to 3)

### P2-1: Containerized Sandbox for Custom Tool Execution
* **Problem:** In `agent.controller.ts:executeTool`, execution fails closed with HTTP 503 (`TOOL_EXECUTION_DISABLED_PENDING_KMS`) to prevent arbitrary code execution vulnerabilities.
* **Target File:**
  - [agent.controller.ts](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/agent.controller.ts#L614-L635)
  - `backend/src/modules/tools/sandbox.service.ts`
* **Implementation Steps:**
  1. Implement an isolated worker using `isolated-vm` (V8 isolates) or Docker sandbox:
     - Memory limit: 64MB
     - Execution timeout: 2500ms
     - Restricted environment: No file system access, no process access.
     - Outbound HTTP allowed only via explicit allowlist with tenant credential injection.
  2. Integrate tenant vault for API secrets so keys are decrypted into runtime memory and never exposed to the LLM context or logs.
* **Verification Criteria:**
  - Custom agent tool executes standard JavaScript transformations safely and returns structured JSON output.

---

### P2-2: Pre-LLM PII Masking & Data Redaction Guardrails Middleware
* **Problem:** Incoming caller speech, customer transcripts, and chat prompts are sent directly to external LLMs (OpenAI, Sarvam) without pre-flight sanitization, risking customer privacy leaks.
* **Target File:**
  - `backend/src/modules/guardrails/pii-masker.ts`
  - `backend/src/modules/voice/agent.service.ts`
* **Implementation Steps:**
  1. Create high-speed regex & NER redaction pipeline:
     - Phone numbers: Replace with `[REDACTED_PHONE_XXXX]`
     - Credit Card numbers (Luhn validated): Replace with `[REDACTED_PAYMENT_CARD]`
     - Aadhaar / SSN / Tax IDs: Replace with `[REDACTED_NATIONAL_ID]`
     - Email addresses: Replace with `[REDACTED_EMAIL]`
  2. Maintain a per-turn ephemeral lookup table to unmask entities in the response before synthesizing neural TTS audio.
* **Verification Criteria:**
  - A user prompt containing a dummy credit card number is sanitized in the LLM outbound payload log.

---

### P2-3: Extend Knowledge Base (RAG) to Babbler WhatsApp & Web Chatbot
* **Problem:** The enterprise RAG engine (pgvector, BM25, Cohere reranking) is currently only hooked into Voice AI (`agent.service.ts:assembleContext`). WhatsApp auto-replies and web chatbot cannot answer domain-specific questions from uploaded PDFs and docs.
* **Target Files:**
  - `backend/src/modules/whatsapp/whatsapp.service.ts`
  - `backend/src/services/faqAiBotService.ts`
* **Implementation Steps:**
  1. Refactor `RAGPipeline` into a shared module: `backend/src/modules/knowledge/rag-retriever.service.ts`.
  2. In `WhatsAppService.handleIncomingMessage`:
     - If agent auto-reply is enabled, query `RAGRetriever.queryKnowledgeBase(tenantId, incomingText)`.
     - Inject retrieved document chunks into the LLM system prompt.
     - Send the generated factual answer back to the WhatsApp recipient within the 24-hour service window.
* **Verification Criteria:**
  - Asking a question on WhatsApp about a company policy document uploaded to Knowledge Hub yields a precise, cited answer.

---

## 6. Phase 3: Enterprise Scale, Real-Time & Compliance (P3 — Weeks 4+)

### P3-1: Distributed Event Bus Migration (EventEmitter to Redis Streams)
* **Problem:** Fastify backend relies on Node.js in-memory `EventEmitter`. When deployed across multiple containers or serverless instances, events published on instance A will never reach subscribers on instance B.
* **Target File:**
  - `backend/src/core/event-bus.ts`
* **Implementation Steps:**
  1. Deploy Upstash Redis or AWS ElastiCache cluster.
  2. Implement Redis Streams producer/consumer groups for events:
     - `lead.created`, `lead.stage_changed`
     - `call.completed`, `call.failed`
     - `whatsapp.received`, `whatsapp.delivered`
* **Verification Criteria:**
  - Firing an event on Node instance 1 triggers automation worker on Node instance 2.

---

### P3-2: LiveKit Sub-300ms Full-Duplex WebRTC Media Streaming
* **Problem:** Telephony audio relies on REST chunk synthesis, causing 800ms–1500ms turn latency in live conversations.
* **Target Files:**
  - `backend/src/modules/voice/livekit.service.ts`
  - `src/features/voice/components/WebRTCAudioStreamer.tsx`
* **Implementation Steps:**
  1. Integrate LiveKit SIP Trunking bridge directly to Twilio Elastic Trunk.
  2. Implement bidirectional WebRTC audio tracks:
     - Continuous Deepgram/Sarvam STT streaming on inbound track.
     - Fast VAD (Voice Activity Detection) with barge-in interruption support.
     - Streaming TTS audio playback on outbound track.
* **Verification Criteria:**
  - End-to-end user voice to agent audio turn latency drops below 350ms.

---

### P3-3: Neon PostgreSQL Row-Level Security (RLS) & Multi-Region Setup
* **Problem:** Tenant isolation is currently enforced via application-level Prisma `where: { tenantId }` filters. If a developer omits the filter, cross-tenant data leakage is theoretically possible.
* **Implementation Steps:**
  1. Enable PostgreSQL RLS on all 65 Prisma tables:
     ```sql
     ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;
     CREATE POLICY tenant_isolation_policy ON "Lead"
       USING ("tenantId" = current_setting('app.current_tenant_id', true));
     ```
  2. Set connection context in Fastify Prisma middleware:
     ```typescript
     prisma.$use(async (params, next) => {
       const tenantId = AsyncLocalStorage.getStore()?.tenantId;
       if (tenantId) {
         await prisma.$executeRawUnsafe(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
       }
       return next(params);
     });
     ```
* **Verification Criteria:**
  - A raw SQL query without a WHERE clause returns zero rows unless the tenant context is explicitly set.

---

## 7. Resource Allocation & Implementation Matrix

| Remediation Item | Severity | Estimated Effort | Core Engineer Required | Target Completion | Risk Level |
| :--- | :---: | :---: | :--- | :--- | :---: |
| **P0-1: Re-wire CRM Leads to Fastify** | **CRITICAL** | 8 Hours | Senior Frontend Engineer | Day 1 | Low |
| **P0-2: Eliminate WhatsApp Mock Data** | **CRITICAL** | 12 Hours | Full-Stack Engineer | Day 2 | Low |
| **P0-3: Eliminate Hardcoded 94.2% Stats** | **CRITICAL** | 6 Hours | Full-Stack Engineer | Day 2 | Low |
| **P0-4: Permanent JWT 401 Silent Refresh** | **HIGH** | 4 Hours | Frontend Security Lead | Day 1 | Low |
| **P1-1: Automation Action Dispatcher** | **HIGH** | 16 Hours | Backend Integration Specialist | Day 4 | Medium |
| **P1-2: VoiceCallRecord Prisma Model** | **HIGH** | 10 Hours | Database Architect | Day 5 | Medium |
| **P1-3: Connect Voice Studio Tabs 10-12** | **HIGH** | 14 Hours | Frontend + Backend Engineer | Day 6 | Low |
| **P1-4: Outbound HMAC Webhook Dispatch** | **MEDIUM** | 8 Hours | Backend Security Engineer | Day 7 | Low |
| **P2-1: Containerized Tool Sandbox** | **MEDIUM** | 24 Hours | Systems & Security Architect | Week 2 | High |
| **P2-2: Pre-LLM PII Masking Guardrails** | **MEDIUM** | 18 Hours | AI/ML Engineer | Week 2 | Medium |
| **P2-3: Extend RAG to WhatsApp & Web** | **MEDIUM** | 16 Hours | AI / RAG Engineer | Week 3 | Low |
| **P3-1: Distributed Redis Event Bus** | **LOW** | 24 Hours | DevOps / Backend Lead | Week 4 | Medium |
| **P3-2: LiveKit Full-Duplex WebRTC** | **LOW** | 36 Hours | Voice AI Infrastructure Lead | Week 5 | High |
| **P3-3: Neon PostgreSQL RLS Policies** | **LOW** | 20 Hours | Principal Database Architect | Week 6 | High |

---

## 8. Verification & Rollback Procedures

1. **Pre-Deployment Automated Test Execution:**
   - Run the 94 existing unit and integration test suites:
     ```bash
     npm run test:all
     ```
   - Must achieve 100% pass rate before committing changes to production branches.
2. **Database Migration Safety:**
   - All Prisma migrations must be backward-compatible (adding nullable fields or new tables first, migrating existing `LeadActivity` call records into `VoiceCallRecord`, then enforcing constraints).
3. **Rollback Strategy:**
   - In case of client API mismatch during Phase 0 rollout, feature flags (`NEXT_PUBLIC_ENABLE_REAL_CRM_API=true/false`) will allow instantaneous fallback to stable cached states without downtime.
