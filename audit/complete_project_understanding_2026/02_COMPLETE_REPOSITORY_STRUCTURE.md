# 02 — Complete Repository Structure

*(Excludes `node_modules`, `.next`, `dist`, `.git`, and secret `env/` contents.)*

```text
New Converico/
├── .github/workflows/
│   ├── ci.yml                     # Backend (6 suites) + Frontend tsc
│   └── voice-ci.yml               # Voice fast tests (11 suites) + build
├── Abhishek_Yadav_frontend_UAT11/
│   └── trainees-converiqoai-admin-Abhishek_Unified_SingleApp/
│       ├── Jenkinsfile            # PM2 staging deploy (port 2370)
│       ├── next.config.js         # Rewrites (/api/v1/* -> backend), redirects, headers
│       ├── package.json           # Next 15.5.7, React 19.2.1, MUI 7, Tailwind 4
│       └── src/
│           ├── app/               # App Router: (crm)/, voice/, whatsapp/, hub/, login/
│           ├── components/        # UI components + WhatsApp re-export barrels
│           ├── context/           # SidebarContext, TourContext, dormant Auth/Tenant/Branding
│           ├── features/          # WhatsApp feature views
│           ├── providers/         # ClientLayout -> AppProviders (ThemeProvider) -> DemoAuthGuard
│           └── services/          # Axios apiClient + domain services + WS clients
├── audit/
│   ├── architecture_audit_2026/   # Prior 12-component audit
│   └── complete_project_understanding_2026/ # This master audit (20 docs + 5 .mmd)
├── backend/
│   ├── Dockerfile                 # Multi-stage node:20-alpine
│   ├── docker-compose.staging.yml # api, worker, pgvector:pg16, redis:7, prometheus
│   ├── prisma/
│   │   ├── schema.prisma          # 66 models, 28 enums
│   │   └── migrations/            # 20 migration folders (0001..0021, 0009 skipped)
│   ├── src/
│   │   ├── app.ts                 # Fastify v4 app builder, plugins, health, /metrics, routes
│   │   ├── server.ts              # HTTP + 3 WS gateways + in-process workers + graceful drain
│   │   ├── worker.ts              # Standalone worker entrypoint (no HTTP)
│   │   ├── config/                # env.ts, database.ts, redis.ts, mongodb.ts, bootstrap.ts
│   │   ├── middleware/            # authMiddleware.ts, tenantGuard.ts, rbacGuard.ts, errorHandler.ts
│   │   └── modules/
│   │       ├── ai-orchestrator/   # KnowledgeOrchestrator, EvidenceRegistry, DynamicTools, ChatMemory
│   │       ├── auth/              # Login, refresh, logout, /me
│   │       ├── automation/        # DAG validator, outbox, BullMQ workflow execution
│   │       ├── crm/               # leads, contacts, organizations, pipelines, deals, operations, journey
│   │       ├── finance/           # products, inventory, quotations, invoices, orders, payments, wallet
│   │       ├── guardrails/        # GuardrailService (input/output safety)
│   │       ├── inbox/             # Unified Inbox + /ws/v1/inbox (ticket auth)
│   │       ├── journey/           # CustomerJourneyService cross-channel timeline
│   │       ├── knowledge/         # Upload, extractors, chunking, embeddings, pgvector/qdrant, RAM cache, crawler
│   │       ├── observability/     # MetricsService (/metrics), VoiceTelemetryService (OTLP + histograms)
│   │       ├── system/            # System & Admin config routes
│   │       ├── vault/             # AES-encrypted ProviderCredential vault
│   │       ├── voice/             # Twilio/Exotel, TwilioStreamGateway, ProviderRouter, TenantIsolation
│   │       └── whatsapp/          # Meta webhooks, Inbox, Templates, Campaigns, Flows, WhatsAppAiQueue
│   └── tests/                     # 54 test/fixture files (Vitest + mockDb.ts + e2e + load)
└── src/                           # Top-level smaller Next.js mirror (legacy/subset)
```

### Duplicate / Legacy Observations
- **Top-level `src/`** mirrors a subset of `Abhishek_Yadav_frontend_UAT11/.../src/`.
- **Frontend Duplicate Contexts:** `src/context/ThemeContext.tsx` vs `src/providers/ThemeProvider.tsx`; `src/context/crm/SidebarContext.tsx` vs `src/context/SidebarContext.tsx`; `InactivityContext.tsx` (1 byte).
- **Frontend Duplicate Routes:** `voice/campaigns/new` (mocked) vs `voice/crm-campaigns/new` (API-backed); `(crm)/leads/[id]` (mocked) vs `(crm)/crm-leads/[id]` (API-backed).
