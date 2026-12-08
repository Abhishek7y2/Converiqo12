# 03 — Frontend Architecture (Next.js 15 Unified App)

**Root:** `Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/`

## 1. App Router & Layouts
- **No `middleware.ts`** and **no Next.js `route.ts` API handlers**; `next.config.js` rewrites `/api/v1/*` and `/api/knowledge/*` to `NEXT_PUBLIC_API_URL`.
- **`src/app/layout.tsx` -> `ClientLayout` (`src/providers/ClientLayout.tsx`) -> `AppProviders` (`ThemeProvider`) -> `DemoAuthGuard`**.
- **Modules:**
  - `hub/` & `login/`: `ConveriqoProductHub` (`/crm-leads`, `/voice/dashboard`, `/whatsapp/dashboard`) & `EnterpriseLoginPage`.
  - `(crm)/` (~95 pages): `SidebarProvider`, `TourProvider`, `Header`, `Sidebar`.
  - `voice/` (~28 pages): `VoiceSidebarContext`, `VoiceHeader`, `VoiceSidebar`.
  - `whatsapp/` (25 pages): `WhatsAppLayout` + thin wrappers around `src/features/*`.

## 2. Auth, State & WebSockets
- **Active Guard (`DemoAuthGuard`):** Protects all routes except `/login`, `/signin`, `/error`, `/not-found`, `/404`. Calls `POST /api/v1/auth/login` and stores `access_token`, `refresh_token`, `tenant_id` in **`localStorage`** and non-`httpOnly` `document.cookie` (`demoAuth.ts`). Falls back to hardcoded demo accounts in non-prod.
- **Dormant RBAC:** `AuthProvider`, `TenantProvider`, `BrandingProvider`, `NotificationProvider`, `RouteGuard`, and `RouteProtectionService` exist in `src/context/` & `src/services/` **but are NOT mounted in `ClientLayout`**.
- **WebSockets:**
  - CRM Inbox: `POST /api/v1/inbox/ticket` -> `wss://.../ws/v1/inbox?ticket=...` (`inboxService.ts:125-139`).
  - WhatsApp Inbox: `wss://.../ws/v1/whatsapp/inbox?token=...` (`whatsappService.ts:181-196`).
  - Voice Playground: **No WS audio SDK**; uses `MediaRecorder` + `POST /api/v1/voice/playground/stt` and SSE `POST /api/v1/voice/playground/chat-stream` (`voiceAgentService.ts`).

## 3. Integration Status (Real vs Mocked)
- **Integrated:** `crm-leads`, `crm-leads/[id]`, `inbox`, `contacts`, `organizations`, `pipeline-management`, `invoice`, `quotation`, `payments`, `inventory`, `orders`, `products`, `voice/dashboard`, `voice/agents*`, `voice/playground`, `voice/crm-campaigns*`, `voice/knowledge-hub/file-management`, `whatsapp/inbox`, `whatsapp/campaigns`, `whatsapp/templates`, `whatsapp/flows` (list).
- **Mocked / Stubbed:** `(crm)/leads/[id]` (hardcoded `"Rishav Raj"`), `partner-config`, `integrations`, `templates`, `invoice-create`, `m-views`, `reports`, `settings`, `Header.tsx` Notification Bell, `voice/campaigns/new`, `voice/settings`, `WhatsAppTemplateBuilder` (`alert()`), `WhatsAppFlowCreateView` (`alert()`), `WhatsAppChatbotBuilderView`, `WhatsAppBusinessProfileView`.
