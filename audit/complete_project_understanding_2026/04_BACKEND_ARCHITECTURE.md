# 04 — Backend Architecture (Fastify v4 Modular Monolith)

## 1. Bootstrap & Middleware (`backend/src/app.ts`, `server.ts`)
- **`buildApp()` (`app.ts:47`):** Configures `trustProxy: true`, `bodyLimit: 20MB`, `@fastify/cors`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit` (`120/min`), `errorHandler`, `rawBody` preservation, `/health` & `/ready` probes, and `/metrics`.
- **Auth Chain:** `authenticate` (`authMiddleware.ts:23-51`) -> `tenantGuard` (`tenantGuard.ts:29-95`, DB lookup on every HTTP request) -> `requirePermission` (`rbacGuard.ts:8-58`).

## 2. API Inventory by Module

| Prefix (`app.ts`) | Module | Auth / Tenant | Key Operations |
|---|---|---|---|
| `/api/v1/auth`, `/api/v1/login` | Auth | Public (`login`/`refresh`, 10/min), `authenticate` (`me`/`logout`) | JWT login, refresh, profile |
| `/api/v1/admin`, `/api/v1` | System/Admin | `authenticate` + `tenantGuard` + RBAC | Users, roles, teams, config |
| `/api/v1/leads`, `contacts`, `organizations`, `pipelines`, `deals`, `tasks`, `followups`, `appointments`, `field-visits`, `journey` | CRM | `authenticate` + `tenantGuard` + RBAC | Full CRM CRUD, Kanban, timeline |
| `/api/v1/products`, `inventory`, `quotations`, `invoices`, `orders`, `payments`, `billing` | Finance | `authenticate` + `tenantGuard` + RBAC (`POST /payments/webhook` public) | Catalog, GST invoices, wallet |
| `/api/v1/knowledge` | Knowledge | `authenticate` + `tenantGuard` + `knowledge:*` | Upload, index, search, chunks, crawl |
| `/api/v1/whatsapp` | WhatsApp | Public `GET/POST /webhook` (HMAC), else `authenticate` + `tenantGuard` + `whatsapp:*` | Inbox, send, templates, campaigns, flows |
| `/api/v1/voice` | Voice AI | Mixed! **Public:** `/livekit/*`, `/playground/token|status|chat|chat-stream|stt`, `/telephony/twilio/status`, Twilio webhooks | Agents, tools, campaigns, Twilio calls, recordings |
| `/api/v1/vault` | Vault | `authenticate` + `tenantGuard` + `voice:*` | Encrypted `ProviderCredential` |
| `/api/v1/automations`, `/api/v1/inbox` | Automation & Inbox | `authenticate` + `tenantGuard` + RBAC | DAG workflows, Unified Inbox |

## 3. Unprotected & Problematic APIs
- **Unauthenticated (`agent.routes.ts:44-62, 108`):** `/livekit/config`, `/livekit/token`, `/playground/token`, `/playground/status`, `/playground/chat`, `/playground/chat-stream`, `/playground/stt`, `/telephony/twilio/status`.
- **Missing RBAC (`agent.routes.ts:63,65,66`):** `/playground/lead`, `/playground/recording`, `/recordings/stream` have `authenticate` + `tenantGuard` but no `requirePermission`.
- **Cross-Tenant Fallbacks (`agent.controller.ts`):** `createPlaygroundLead`, `getPlaygroundLeads`, `exportDashboardCSV` fall back to `prisma.tenant.findFirst()` / hardcoded UUID.
