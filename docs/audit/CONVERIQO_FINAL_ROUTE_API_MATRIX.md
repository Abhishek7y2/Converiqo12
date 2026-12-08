# CONVERIQO ENTERPRISE — FINAL ROUTE & API MATRIX
**Document Code:** CE-ROUTE-API-MATRIX-2026  
**Auditor:** Principal Enterprise Software Architect & Systems Auditor  
**Audit Date:** November 25, 2026  
**Evidence Standard:** SOURCE-VERIFIED, MOCK-BASED VERIFIED, ISOLATED-INTEGRATION VERIFIED, LIVE-PROVIDER VERIFIED  

---

## 1. Inventory Summary & Route Architecture

* **Frontend Application Root:** `c:\Users\Admin\Pictures\Camera Roll\New Converico\Abhishek_Yadav_frontend_UAT11\trainees-converiqoai-admin-Abhishek_Unified_SingleApp`
* **Total Next.js Pages Enumerated:** 161 `page.tsx` routes
* **Backend Application Root:** `c:\Users\Admin\Pictures\Camera Roll\New Converico\backend`
* **Backend Framework:** Fastify v4.26 on Node.js v24.18 (Port 8000)
* **Database ORM:** Prisma v5.12 on Neon Serverless PostgreSQL (65 models)

---

## 2. Frontend to Backend Route Mapping Matrix

| Frontend Route / Component | Exact Source File | API Client / Method | Target Backend Route | Backend Controller & Service | Database Model | Auth / RBAC Scope | Evidence Level | Integration Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **/crm-leads** (Leads Table) | `src/app/(crm)/crm-leads/page.tsx` | Inline `fetch` / LocalState | `GET /api/v1/voice/playground/leads` | `agent.controller.ts:getPlaygroundLeads` | `Lead` | Bearer Token / `leads:read` | **SOURCE-VERIFIED** | **PARTIAL / DISCONNECTED** (Uses `INITIAL_LEADS` & `localStorage`) |
| **Lead 360 Detail Modal** | `src/app/(crm)/crm-leads/components/MagloLeadDetailModal.tsx` | In-memory prop drill | None (Modal state only) | None | `LeadActivity` | Inherited from parent | **SOURCE-VERIFIED** | **DISCONNECTED** (Does not fetch live timeline) |
| **/contacts** (Contacts Directory) | `src/app/(crm)/contacts/page.tsx` | `contactService.ts` (`GET`) | `GET /api/v1/contacts` | `contact.controller.ts:listContacts` | `Contact` | Bearer Token / `contacts:read` | **SOURCE-VERIFIED** | **VERIFIED** |
| **/organizations** (Companies) | `src/app/(crm)/organizations/page.tsx` | `organization.service.ts` (`GET`)| `GET /api/v1/organizations` | `organization.controller.ts:listOrganizations` | `Organization` | Bearer Token / `organizations:read` | **SOURCE-VERIFIED** | **VERIFIED** |
| **/pipeline-management** (Deals) | `src/app/(crm)/pipeline-management/page.tsx` | `pipelineService.ts` (`GET`) | `GET /api/v1/pipelines`, `GET /api/v1/deals` | `pipeline.controller.ts:listPipelines` | `Pipeline`, `Deal`, `PipelineStage` | Bearer Token / `pipelines:read` | **SOURCE-VERIFIED** | **VERIFIED** |
| **/followup** (Tasks & Followups)| `src/app/(crm)/followup/page.tsx` | `operations.service.ts` (`GET`) | `GET /api/v1/followups` | `followup.controller.ts:listFollowups` | `FollowUp`, `Task` | Bearer Token / `followups:read` | **SOURCE-VERIFIED** | **VERIFIED** |
| **/appointment** (Appointments) | `src/app/(crm)/(admin)/(ui-elements)/appointment/page.tsx` | Local State | None (In-memory mock array) | `appointment.controller.ts:listAppointments` | `Appointment` | None | **SOURCE-VERIFIED** | **DISCONNECTED** |
| **/entity-journey** (Audit Log) | `src/app/(crm)/entity-journey/page.tsx` | Inline `fetch` (`GET`) | `GET /api/v1/journey/entity/:type/:id` | `journey.controller.ts:getEntityJourney` | `EntityJourneyEvent` | Bearer Token / `journey:read` | **SOURCE-VERIFIED** | **VERIFIED** |
| **/whatsapp** (WhatsApp Inbox) | `src/features/whatsapp/pages/ChatInbox.tsx` | Static Import (`mockWhatsAppData.ts`) | Intended: `GET /api/v1/whatsapp/chats` | `whatsapp.controller.ts:listChats` | `WhatsAppConversation`, `WhatsAppMessage` | None (Bypassed by mock) | **SOURCE-VERIFIED** | **DISCONNECTED / MOCK** (Uses 789-line mock file) |
| **/whatsapp/contacts** | `src/features/whatsapp/pages/ContactList.tsx` | Static Import (`mockWhatsAppData.ts`) | Intended: `GET /api/v1/whatsapp/contacts` | `whatsapp.controller.ts:listContacts` | `Contact`, `Lead` | None (Bypassed by mock) | **SOURCE-VERIFIED** | **DISCONNECTED / MOCK** |
| **/whatsapp/templates** | `src/features/whatsapp/pages/TemplateManager.tsx` | Static Import (`mockWhatsAppData.ts`) | Intended: `GET /api/v1/whatsapp/templates` | `whatsapp.controller.ts:listTemplates` | Meta Template Registry | None (Bypassed by mock) | **SOURCE-VERIFIED** | **DISCONNECTED / MOCK** |
| **/whatsapp/analytics** | `src/features/whatsapp/pages/AnalyticsDashboard.tsx` | Static Import (`mockWhatsAppData.ts`) | Intended: `GET /api/v1/whatsapp/analytics` | `whatsapp.controller.ts:getAnalytics` | SQL Aggregation | None (Bypassed by mock) | **SOURCE-VERIFIED** | **DISCONNECTED / MOCK** |
| **/voice/dashboard** (Command Center)| `src/app/voice/dashboard/page.tsx` | React Query / Axios (`GET`) | `GET /api/v1/voice/analytics` | `telephony.controller.ts:getAnalytics` | `LeadActivity` SQL aggregation | Bearer Token / `voice:read` | **SOURCE-VERIFIED** | **PARTIAL** (Real API called; falls back to static SVG/94.2% if calls=0) |
| **/voice/agents** (Agent Directory) | `src/app/voice/agents/page.tsx` | React Query / Axios (`GET`) | `GET /api/v1/voice/agents` | `agent.controller.ts:listAgents` | `VoiceAgent` | Bearer Token / `voice:read` | **SOURCE-VERIFIED** | **VERIFIED** (401 auto-refresh added; hardcoded 94.2% flagged) |
| **/voice/agents/:id** (Tabs 1–9) | `src/app/voice/agents/[id]/page.tsx` | Axios (`GET`, `PATCH`) | `GET /api/v1/voice/agents/:id`, `PATCH /api/v1/voice/agents/:id` | `agent.controller.ts:getAgentById`, `updateAgent` | `VoiceAgent` | Bearer Token / `voice:write` | **MOCK-BASED VERIFIED** (Passed 24/24 unit tests) | **VERIFIED** |
| **/voice/agents/:id** (Tab 10 Call Logs)| `CallLogsTab.tsx` | Static In-Component Array | Intended: `GET /api/v1/voice/agents/:id/calls` | Not registered | `LeadActivity` | None | **SOURCE-VERIFIED** | **DISCONNECTED** (Mock rows in UI) |
| **/voice/agents/:id** (Tab 11 Webhooks)| `WebhooksTab.tsx` | Local State / Unpersisted | Intended: `PATCH /api/v1/voice/agents/:id` | `agent.controller.ts:updateAgent` | `VoiceAgent.webhookUrl` | None | **SOURCE-VERIFIED** | **PARTIAL** (Saves URL, lacks HMAC dispatch) |
| **/voice/agents/:id** (Tab 12 Post-Call)| `PostCallActionsTab.tsx` | Local State / Unpersisted | Intended: `PATCH /api/v1/voice/agents/:id` | `agent.controller.ts:updateAgent` | `VoiceAgent.postCallConfig` | None | **SOURCE-VERIFIED** | **DISCONNECTED** (Checkboxes saved, dispatch fails closed) |
| **/voice/playground** (Chat Simulator)| `src/app/voice/playground/page.tsx` | SSE / WebSocket / Fetch (`POST`) | `POST /api/v1/voice/playground/chat` | `agent.controller.ts:playgroundChat` | `ChatSession`, `ChatMessage` | Bearer Token / `voice:read` | **SOURCE-VERIFIED** | **VERIFIED** (Real LLM + Sarvam TTS) |
| **Call Transcript Modal** | `CallTranscriptModal.tsx` | Local State Fixture | Intended: `GET /api/v1/voice/calls/:id` | Stored in `LeadActivity.metadata` | `LeadActivity` | None | **SOURCE-VERIFIED** | **PARTIAL** (UI complete; mock dialogue fixture) |
| **/knowledge** (Document Hub) | `src/app/voice/knowledge-hub/file-management/page.tsx` | Multipart Form / Axios (`POST`, `GET`) | `POST /api/v1/knowledge/documents/upload`, `GET /api/v1/knowledge/documents` | `knowledge.controller.ts:uploadDocument` | `Document`, `DocumentChunk` | Bearer Token / `knowledge:write` | **SOURCE-VERIFIED** | **VERIFIED** (pgvector HNSW ingestion) |
| **/automations** (Workflow Builder) | `src/app/(crm)/automations/page.tsx` | React Flow / Axios (`GET`, `POST`) | `GET /api/v1/automations`, `POST /api/v1/automations` | `automation.controller.ts:createWorkflow` | `Workflow`, `WorkflowNode`, `WorkflowEdge` | Bearer Token / `automations:write` | **MOCK-BASED VERIFIED** (Passed 35/35 DAG tests) | **PARTIAL** (Action dispatcher stubs WhatsApp/SMS) |
| **/inbox** (Unified Inbox) | `src/features/inbox/UnifiedInbox.tsx` | Socket.IO / Axios (`GET`) | `GET /api/v1/inbox/conversations` | `inbox.controller.ts:listConversations` | `UnifiedConversation`, `UnifiedMessage` | Bearer Token / `inbox:read` | **SOURCE-VERIFIED** | **PARTIAL** (Siloed channel views in frontend) |

---

## 3. Backend Route Inventory & Middleware Verification

### A. Health & Telemetry Routes
| Route | Method | Handler | Auth Guard | Dependencies | Evidence Level | Status |
| :--- | :---: | :--- | :---: | :--- | :---: | :---: |
| `/health`, `/api/v1/health` | GET | `buildApp:healthHandler` | Public | Process Uptime | **SOURCE-VERIFIED** | **HEALTHY** |
| `/ready`, `/api/v1/ready` | GET | `buildApp:readyHandler` | Public | Neon PostgreSQL (`SELECT 1`) | **SOURCE-VERIFIED** | **HEALTHY** |
| `/metrics`, `/api/v1/metrics`| GET | `metricsHandler` | Public | `metricsService` Prometheus text | **SOURCE-VERIFIED** | **HEALTHY** |

### B. Authentication & Identity Routes
| Route | Method | Controller & Handler | Auth / RBAC Guard | Validation Schema | Database Models | Evidence Level |
| :--- | :---: | :--- | :---: | :--- | :---: | :---: |
| `/api/v1/auth/login` | POST | `authController.login` | Public | `loginSchema` | `User`, `TenantMembership`, `RefreshTokenSession` | **SOURCE-VERIFIED** |
| `/api/v1/auth/refresh` | POST | `authController.refresh` | Public | `refreshSchema` | `RefreshTokenSession` | **SOURCE-VERIFIED** |
| `/api/v1/auth/logout` | POST | `authController.logout` | `authenticate` | None | `RefreshTokenSession` (Revoked) | **SOURCE-VERIFIED** |
| `/api/v1/users/me` | GET | `authController.getMe` | `authenticate` | None | `User`, `Tenant`, `Role`, `Permission` | **SOURCE-VERIFIED** |

### C. Maglo CRM Routes
| Route Prefix | Registered Sub-Routes | Controller | Auth / RBAC Guard | Models Mutated / Queried | Status |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `/api/v1/leads` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `GET /:id/timeline` | `lead.controller.ts` | `authenticate`, `requirePermission('leads:read'/'leads:write')` | `Lead`, `LeadActivity`, `EntityJourneyEvent` | **VERIFIED** |
| `/api/v1/contacts` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` | `contact.controller.ts` | `authenticate`, `requirePermission('contacts:read')` | `Contact`, `ContactActivity` | **VERIFIED** |
| `/api/v1/organizations`| `GET /`, `POST /`, `GET /:id`, `PATCH /:id` | `organization.controller.ts` | `authenticate`, `requirePermission('organizations:read')`| `Organization`, `OrganizationActivity` | **VERIFIED** |
| `/api/v1/pipelines` | `GET /`, `POST /`, `GET /:id`, `POST /stages` | `pipeline.controller.ts` | `authenticate`, `requirePermission('pipelines:read')` | `Pipeline`, `PipelineStage` | **VERIFIED** |
| `/api/v1/deals` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/stage` | `deal.controller.ts` | `authenticate`, `requirePermission('deals:read')` | `Deal`, `DealStageHistory` | **VERIFIED** |
| `/api/v1/journey` | `GET /entity/:type/:id`, `POST /events` | `journey.controller.ts` | `authenticate`, `requirePermission('journey:read')` | `EntityJourneyEvent` | **VERIFIED** |
| `/api/v1/tasks` | `GET /`, `POST /`, `PATCH /:id` | `task.controller.ts` | `authenticate`, `requirePermission('tasks:read')` | `Task` | **VERIFIED** |
| `/api/v1/followups` | `GET /`, `POST /`, `PATCH /:id` | `followup.controller.ts` | `authenticate`, `requirePermission('followups:read')` | `FollowUp` | **VERIFIED** |
| `/api/v1/appointments`| `GET /`, `POST /`, `PATCH /:id` | `appointment.controller.ts` | `authenticate`, `requirePermission('appointments:read')` | `Appointment` | **VERIFIED** |

### D. Babbler WhatsApp Routes
| Route Prefix | Sub-Routes | Controller | Auth Guard | Dependencies | Evidence Level |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `/api/v1/whatsapp` | `GET /webhook` | `whatsapp.controller.ts:verifyWebhook` | Public (Meta Token check) | Meta App Secret | **MOCK-BASED VERIFIED** (19 tests) |
| `/api/v1/whatsapp` | `POST /webhook` | `whatsapp.controller.ts:handleWebhook` | Public (HMAC-SHA256) | Raw body signature validation | **MOCK-BASED VERIFIED** (19 tests) |
| `/api/v1/whatsapp` | `GET /chats` | `whatsapp.controller.ts:listChats` | `authenticate` | `WhatsAppConversation` | **SOURCE-VERIFIED** |
| `/api/v1/whatsapp` | `GET /messages/:chatId` | `whatsapp.controller.ts:getMessages`| `authenticate` | `WhatsAppMessage` | **SOURCE-VERIFIED** |
| `/api/v1/whatsapp` | `POST /send` | `whatsapp.controller.ts:sendMessage` | `authenticate` | Meta Cloud API v19+ / 24h window | **MOCK-BASED VERIFIED** (19 tests) |
| `/api/v1/whatsapp` | `GET /templates` | `whatsapp.controller.ts:listTemplates` | `authenticate` | Meta Cloud Template API | **SOURCE-VERIFIED** |
| `/api/v1/whatsapp` | `GET /analytics` | `whatsapp.controller.ts:getAnalytics` | `authenticate` | Prisma aggregation | **SOURCE-VERIFIED** |

### E. Agentglo AI Voice & Vault Routes
| Route Prefix | Sub-Routes | Controller | Auth Guard | Dependencies | Evidence Level |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `/api/v1/voice/agents` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` | `agent.controller.ts` | `authenticate` / `voice:read/write` | `VoiceAgent` (Neon PostgreSQL) | **MOCK-BASED VERIFIED** (24 tests) |
| `/api/v1/voice/tools` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id` | `agent.controller.ts:tools` | `authenticate` / `voice:write` | `CustomTool` model | **MOCK-BASED VERIFIED** (24 tests) |
| `/api/v1/voice/tools/:id/execute` | `POST /` | `agent.controller.ts:executeTool` | `authenticate` / `voice:write` | Fails closed (HTTP 503) | **MOCK-BASED VERIFIED** (24 tests) |
| `/api/v1/voice/playground/chat` | `POST /` | `agent.controller.ts:playgroundChat`| `authenticate` / `voice:read` | OpenAI / Sarvam Neural TTS | **SOURCE-VERIFIED** |
| `/api/v1/voice/analytics` | `GET /` | `telephony.controller.ts:getAnalytics`| `authenticate` / `voice:read` | `LeadActivity` SQL aggregation | **SOURCE-VERIFIED** |
| `/api/v1/voice/preview-tts` | `POST /` | `agent.controller.ts:previewTts` | `authenticate` / `voice:read` | Sarvam AI Neural Voice API | **SOURCE-VERIFIED** |
| `/api/v1/vault` | `GET /status`, `POST /credentials` | `agent.controller.ts:vault` | `authenticate` / `admin:access` | Fails closed (HTTP 503 pending KMS)| **MOCK-BASED VERIFIED** (24 tests) |

### F. Automation & Journey Routes
| Route Prefix | Sub-Routes | Controller | Auth Guard | Dependencies | Evidence Level |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `/api/v1/automations` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/activate` | `automation.controller.ts` | `authenticate` / `automations:write` | `Workflow`, `WorkflowNode`, `WorkflowEdge` | **MOCK-BASED VERIFIED** (35 tests) |
| `/api/v1/automations/execution` | `POST /trigger` | `automation.controller.ts:trigger` | `authenticate` / `automations:write` | `action-dispatcher.ts` | **SOURCE-VERIFIED** (External actions stubbed) |

---

## 4. Disconnected Client Services & Missing Endpoints

1. **`src/services/LeadServiceUpdated.ts`:**
   - **Target Endpoint:** `/api/v1/leads-integration/`
   - **Backend Reality:** No such route exists in `backend/src/app.ts`. Fastify returns `404 Not Found`.
   - **Remediation:** Remove `LeadServiceUpdated.ts` and route all frontend CRM views to `leadService.ts` (`/api/v1/leads`).
2. **`src/features/whatsapp/services/`:**
   - **Reality:** No active HTTP calls are executed; all views import data synchronously from `src/data/mockWhatsAppData.ts`.
   - **Remediation:** Wire all 14 WhatsApp views to `src/services/whatsappService.ts` calling `/api/v1/whatsapp/*`.
3. **`src/app/voice/agents/[id]/components/CallLogsTab.tsx`:**
   - **Target Endpoint:** None (renders hardcoded JSX array).
   - **Backend Reality:** Historical calls stored in `LeadActivity`. Fastify does not expose a dedicated `/api/v1/voice/agents/:id/calls` route.
   - **Remediation:** Create dedicated `VoiceCallRecord` model and route.
