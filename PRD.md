# Converiqo Enterprise Suite — Master Product Requirement Document (PRD) & Technical Architecture Blueprint

**Document Version:** 3.0.0-ENTERPRISE-PROD  
**Author:** Principal Software Architect, Senior Full-Stack & AI Systems Architect  
**Classification:** Proprietary Enterprise System Blueprint  
**Target Systems:** Converiqo CRM + Converiqo Voice AI + Converiqo WhatsApp Suite + Agentic RAG Engine  
**Existing Frontend Environment:** Next.js 15.5.7 App Router | React 19.2.1 | TypeScript 5 | Tailwind CSS v4  
**Target Backend Architecture:** Node.js (TypeScript) / FastAPI Modular Monolith | PostgreSQL (pgvector) | MongoDB | Redis (BullMQ) | FreeSWITCH / LiveKit | Meta Cloud API v20.0  
**GitLab Branches:** `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp`  
**Date:** November 20, 2026  

---

## Executive Summary & System Vision

**Converiqo Enterprise Suite** is a unified, autonomous revenue acceleration and customer lifecycle platform. It unifies three mission-critical operational pillars into a single synchronized interface:
1. **Converiqo CRM:** Multi-tenant customer relationship management, 360-degree account directory, visual multi-stage sales funnels, GST-compliant invoicing, field GPS tracking, and immutable compliance audit trails.
2. **Converiqo Voice AI:** Low-latency (<500ms), human-par bi-directional autonomous voice calling agents powered by WebRTC, SIP telephony, real-time RAG grounding, and automated CRM lead status synchronization.
3. **Converiqo WhatsApp Suite:** Enterprise Meta WhatsApp Cloud API (v20.0) infrastructure delivering high-throughput broadcast campaigns, interactive in-app WhatsApp Flows, keyword chatbot decision trees, and multi-agent shared team inboxes.

### The Self-Driving Revenue Loop
The primary architectural goal of this blueprint is to convert the existing static/mock frontend into an autonomous, event-driven engine:
* An inbound prospect arrives via Meta Ads, Website, or Phone Call.
* The system executes instant deduplication, enrichment, and automated scoring.
* A WhatsApp interactive flow or AI voice agent initiates outreach within 60 seconds.
* Live conversation transcripts are diarized, RAG-grounded in enterprise documentation, and converted into structured CRM follow-up tasks and deals without manual data entry.
* The sales pipeline, inventory, and finance modules execute quote-to-cash workflows seamlessly.

---

# PHASE 1: COMPLETE EXISTING FRONTEND AUDIT & FUNCTIONALITY INVENTORY

The existing Next.js frontend has been inspected screen-by-screen. Below is the exhaustive audit of every module, UI component, user interaction, input form, table, filter, and state mechanism.

```
Existing Frontend Route Hierarchy:
src/app/
 ├── (crm)/                               # Converiqo CRM Module
 │    ├── leads-dashboard/                # Executive KPI metrics & 90-day trend charts
 │    ├── crm-leads/                      # Primary lead directory, filtering & bulk operations
 │    │    ├── [id]/                      # Lead 360 profile, timeline, score, action modal
 │    │    └── crm-threads/               # Cross-channel threaded conversation history
 │    ├── organizations/                  # B2B Accounts directory & hierarchy
 │    │    └── [id]/                      # Organization 360 details & linked staff
 │    ├── contacts/                       # Contact personas & vCard export
 │    │    └── [id]/                      # Contact engagement timeline
 │    ├── pipeline-management/            # Drag-and-drop Kanban deal board
 │    ├── entity-journey/                 # Stepper milestone state machine
 │    ├── orders/ & orders-management/    # Order fulfillment & courier tracking
 │    ├── products/ & product-management/ # Product catalog, SKUs, tax slabs
 │    ├── inventory/                      # Multi-warehouse stock tracking & adjustments
 │    ├── did-management/                 # Telecom virtual numbers & SIP trunk routing
 │    ├── invoice/ & invoice-create/      # GST tax invoicing engine & PDF generator
 │    ├── quotation/                      # Sales estimates & quote-to-invoice conversion
 │    ├── payments/ & payments-history/   # Multi-gateway reconciliation & offline receipting
 │    ├── credit-billing/                 # Telephony credit balance & subscription tiers
 │    ├── followup/                       # Scheduled callbacks & SLA overdue countdowns
 │    ├── activity/                       # Universal audit trail & audio recording playback
 │    ├── field-visits/                   # Geofenced GPS tracking & client check-ins
 │    ├── inbox/                          # Omnichannel team inbox (Chat/Email/SMS)
 │    ├── call-logs/                      # WebRTC softphone & CDR detail records
 │    ├── helpdesk/ & service-board/      # Support ticket queue & SLA escalations
 │    ├── automation/ & crm-drip/         # Visual DAG workflow & marketing drip
 │    ├── quick-filters/ & m-views/       # Saved audience segment smart views
 │    └── user-management/ & roles/       # RBAC permission matrix & user provisioning
 ├── voice/                               # Converiqo Voice AI Suite
 │    ├── dashboard/                      # Live fleet telemetry & active call cards
 │    ├── agents/                         # Agent studio, model selection, prompt tuning
 │    │    ├── [id]/                      # Persona tuning, acoustic sliders, tool binding
 │    │    └── new/                       # Multi-step industry template onboarding wizard
 │    ├── playground/                     # WebRTC bi-directional audio sandbox & latency profiler
 │    ├── knowledge-hub/                  # RAG document ingestion & vector status
 │    │    └── file-management/          # Multi-file dropzone & web URL crawler
 │    ├── tools/ & tool-credentials/      # OpenAPI function schema builder & secret vault
 │    ├── campaigns/ & crm-campaigns/     # Outbound calling dialer & concurrency throttler
 │    ├── session-history/ & sessions/    # CDR records, sentiment, cost breakdown
 │    ├── unified-session-analysis/       # Speaker diarization, audio player & CRM auto-sync
 │    └── iframe/ & embed/                # Embeddable web voice widget & CORS whitelisting
 └── whatsapp/                            # Converiqo WhatsApp Suite
      ├── dashboard/                      # Telemetry, 6 KPI drilldown dialogs, calendar scheduler
      ├── templates/                      # Meta Cloud API template manager & builder
      │    └── create/                    # Multi-device visual mockup (Apple/Android/Desktop)
      ├── campaign/                       # Broadcast wizard, rate limiting & auto-retry engine
      ├── inbox/                          # Shared team inbox & 24h service window countdown
      ├── flows/                          # Interactive WhatsApp Flows builder & responses table
      ├── automation/                     # Keyword trigger bots & visual decision trees
      ├── audience/ & contacts/           # Audience segmentation & contact audit timeline
      ├── upload-history/                 # Bulk CSV uploader, phone deduplication & scrubbing
      ├── bills-and-payments/             # Wallet recharge, 18% GST calculation & ledger
      └── business-profile/ & user-mgmt/  # Official WABA profile, widget generator & RBAC
```

### Comprehensive Component & Mock Data Inventory

| Screen Path | Primary Components | User Actions | Mock Data / Static State Identified | Expected Backend API & DB Target |
|---|---|---|---|---|
| `/leads-dashboard` | KPI Metric Cards, NativeAreaChart, ApexCharts | Date filter, refresh, export PDF | Hardcoded 38,219 lead counts, static chart arrays | `GET /api/v1/analytics/overview` (PostgreSQL / Redis cache) |
| `/crm-leads` | LeadTable, MultiFacetFilter, BulkActionBar | Search, filter, bulk export, assign, status change | Local state array `mockLeads`, static status tabs | `GET /api/v1/leads`, `PATCH /api/v1/leads/bulk` (PostgreSQL `leads` table) |
| `/crm-leads/[id]` | LeadProfileHeader, ActivityTimeline, ActionModal | Call, WhatsApp, Email, edit score, add note | Mock lead `INITIAL_LEAD`, local state timeline | `GET /api/v1/leads/{id}`, `POST /api/v1/activity` (PostgreSQL + MongoDB) |
| `/organizations` | OrgTable, OrgHierarchyView, AddOrgModal | Create account, verify GSTIN, filter industry | Static organizations array, unpersisted modal | `GET/POST /api/v1/organizations` (PostgreSQL `organizations`) |
| `/contacts` | ContactGrid, vCardDownloadBtn, FilterDrawer | Create contact, download vCard, link to org | Static contact cards, client-side dummy vCard download | `GET/POST /api/v1/contacts`, `GET /contacts/{id}/vcf` |
| `/pipeline-management` | KanbanBoard, DealCard, WinLossModal | Drag card across stages, log win/lost reason | Local drag-and-drop state, static deal sums | `GET /api/v1/pipeline/deals`, `PATCH /deals/{id}/stage` |
| `/orders` | OrderTable, CourierStatusBadge, AWBModal | Track AWB, update dispatch state, print label | Static order items, dummy Shiprocket/Bluedart links | `GET /api/v1/orders`, `PATCH /orders/{id}/dispatch` |
| `/products` | ProductCatalogTable, AddProductModal | Add SKU, set tax slab (0-28%), adjust pricing | In-memory product list, static tax dropdown | `GET/POST /api/v1/products` (PostgreSQL `products`) |
| `/inventory` | WarehouseStockGrid, StockAdjustModal | Add/deduct stock, warehouse transfer, set reorder alert | Hardcoded warehouse quantities, local stock state | `GET /api/v1/inventory`, `POST /inventory/adjust` |
| `/did-management` | VirtualNumberTable, TrunkAssignModal | Allocate DID, route to IVR/Agent/Campaign | Static phone pool, unpersisted allocation modal | `GET/POST /api/v1/did/inventory` |
| `/invoice` | InvoiceTable, TaxCalculator, PDFViewerModal | Create GST invoice, compute CGST/SGST/IGST, email PDF | Mock invoices array, client-side math calculations | `GET/POST /api/v1/invoices`, `POST /invoices/{id}/dispatch` |
| `/quotation` | QuotationTable, ConvertToInvoiceBtn | Generate quote, set validity, convert to invoice | Mock quotes, client-side state copying | `GET/POST /api/v1/quotations`, `POST /quotations/{id}/convert` |
| `/payments` | TransactionLedger, OfflinePaymentModal | Log NEFT/Cheque, reconcile gateway transaction | Mock transaction history, unpersisted capture form | `GET /api/v1/payments`, `POST /payments/reconcile` |
| `/credit-billing` | CreditBalanceCard, TopupModal, UsageLedger | Top up telephony credits, view per-minute rates | Hardcoded credit balance ($450.00), dummy ledger | `GET /api/billing/wallet`, `POST /billing/recharge` |
| `/followup` | FollowupTable, CountdownTimer, QuickCallBtn | Mark done, reschedule, launch call dialer | Client-side countdown interval, static follow-up list | `GET /api/v1/followups`, `PATCH /followups/{id}/status` |
| `/activity` | AuditTimeline, WaveformPlayerModal | Filter activity scope, play call recording audio | Mock audio URL, static audit trail items | `GET /api/v1/activity/audit-trail` (MongoDB `audit_logs`) |
| `/field-visits` | GeofenceMap, AgentCheckinModal, SignaturePad | Check in GPS coords, verify 200m radius, sign | Hardcoded Mapbox/Leaflet markers, simulated GPS check | `GET/POST /api/v1/field/visits` |
| `/voice/dashboard` | ActiveCallsGrid, AreaChart, DiarizedModal | Listen in live, whisper, inspect live transcript | Hardcoded active calls array, static SVG area chart | `WS /ws/v1/telemetry`, `GET /voice/dashboard/stats` |
| `/voice/agents/[id]` | AgentStudioTabs, AcousticSliders, ToolPicker | Select LLM, adjust speaking rate/stability, bind tool | Static `INITIAL_AGENT` state, unpersisted prompt edits | `GET/PUT /api/v1/voice/agents/{id}` (PostgreSQL) |
| `/voice/playground` | DualWaveformCanvas, LatencyBreakdownPills | Mic push-to-talk, live STT, measure ms gap | Client-side audio visualizer, mocked latency pills | `WS /ws/v1/voice/playground/{id}` (WebRTC / LiveKit) |
| `/voice/knowledge-hub` | DropzoneUploader, DocumentTable, CrawlModal | Drag-drop PDF/DOCX, enter website URL, re-index | Local documents array `INITIAL_DOCUMENTS`, mock progress | `POST /api/v1/knowledge/upload`, `POST /knowledge/crawl` |
| `/voice/tools` | ToolSchemaBuilder, VaultKeyGrid, PingBtn | Define OpenAPI function, enter Twilio/OpenAI keys | Mock tools list, masked keys in local storage | `GET/POST /api/v1/voice/tools`, `POST /vault/validate` |
| `/voice/campaigns` | CampaignCardGrid, ConcurrencySlider, PauseBtn | Launch batch dialer, throttle TPS, pause campaign | Mock campaigns array, static progress bar | `GET/POST /api/v1/voice/campaigns` (Redis / BullMQ) |
| `/voice/unified-session`| DiarizedChatStream, AudioPlayer, SyncToCrmBtn | Play synchronized audio, click turn to seek, push to CRM | Static transcript `FEATURED_TRANSCRIPT`, mock audio | `GET /api/v1/voice/sessions/{id}`, `POST /sessions/{id}/crm-sync` |
| `/voice/iframe` | EmbedCodeSnippet, AllowedDomainsList, ColorPicker | Copy JS widget script tag, whitelist domain CORS | Static script generator, unpersisted domain array | `GET/POST /api/v1/voice/embed/config` |
| `/whatsapp/dashboard` | MetricCards, 6 DrilldownModals, MonthCalendar | Click KPI card to drill down, select date, onboard Meta | `mockWhatsAppMetrics`, static calendar scheduled dates | `GET /api/v1/whatsapp/metrics`, `GET /whatsapp/kpi/{metric}` |
| `/whatsapp/templates` | TemplateTable, VisualMockup, MetaSyncBtn | Create template, toggle Apple/Android mockup, sync Meta | `mockWhatsAppTemplates`, client-side mockup toggle | `GET/POST /api/v1/whatsapp/templates`, `POST /templates/sync` |
| `/whatsapp/campaign` | BroadcastWizard, RateThrottle, RetryFailedBtn | Select audience, map variables, retry error 131026 | `mockWhatsAppCampaigns`, simulated broadcast progress | `GET/POST /api/v1/whatsapp/campaigns`, `POST /campaigns/{id}/retry` |
| `/whatsapp/inbox` | ChatList, 24hTimer, SendFlowModal, SendTemplateModal| Live chat, send template, trigger Flow, assign agent | `mockWhatsAppChats`, static 24h timer calculation | `GET /api/v1/whatsapp/chats`, `POST /whatsapp/messages` |
| `/whatsapp/flows` | FlowsTable, FlowBuilderModal, ResponsesTable | Create Flow JSON v3.0, publish to Meta, export CSV | `mockWhatsAppFlows`, static flow response table | `GET/POST /api/v1/whatsapp/flows`, `GET /flows/{id}/responses` |
| `/whatsapp/automation` | BotToggleTable, KeywordRuleEditor, BuilderCanvas | Toggle bot on/off, create keyword trigger, drag nodes | `mockWhatsAppChatbots`, local active state toggle | `GET/POST /api/v1/whatsapp/chatbots` |
| `/whatsapp/bills-payments`| WalletBalance, AddMoneyModal, LedgerTable | Recharge wallet, calculate 18% GST, download receipt | Hardcoded balance, client-side GST calculation | `GET /api/v1/whatsapp/wallet`, `POST /whatsapp/wallet/topup` |


# PHASE 2: FRONTEND-TO-BACKEND FUNCTIONAL MAPPING

This mapping connects every existing user action across CRM, Voice AI, and WhatsApp directly into its architectural backend requirement, API signature, database entity, and implementation priority.

| Frontend Screen | Component | User Action | Backend Requirement | API Required | Database Entity | Priority |
|---|---|---|---|---|---|---|
| **CRM → Leads** | `/crm-leads` Table | Search / Filter by tag | Multi-facet query with indexed pagination & debounce | `GET /api/v1/leads` | `leads` | **P0** |
| **CRM → Leads** | `AddLeadModal` | Submit New Lead | Payload validation, auto-assign round-robin, UTM logging | `POST /api/v1/leads` | `leads`, `activity_logs` | **P0** |
| **CRM → Leads** | Row Action Dropdown | Change Status (e.g. Converted) | Stage transition validator, trigger automation event | `PATCH /api/v1/leads/:id/status` | `leads`, `deals` | **P0** |
| **CRM → Leads** | Bulk Action Toolbar | Export Selected to CSV | Stream filtered cursor to CSV with compliance audit | `POST /api/v1/leads/export` | `leads`, `audit_logs` | **P1** |
| **CRM → Lead 360** | `/crm-leads/[id]` | Update Lead Score | Re-score algorithm, broadcast optimistic UI update | `PATCH /api/v1/leads/:id/score` | `leads` | **P1** |
| **CRM → Lead 360** | `/crm-leads/[id]` | Quick Call Action | Issue WebRTC call session or SIP trunk dispatch | `POST /api/v1/calls/initiate` | `call_sessions` | **P0** |
| **CRM → Dashboard** | `/leads-dashboard` | Timeframe Filter Change | Aggregated materialized view query across 90 days | `GET /api/v1/analytics/overview` | `leads`, `deals` (Redis) | **P0** |
| **CRM → Accounts** | `/organizations` | Create Organization | Validate GSTIN/PAN regex, associate domain | `POST /api/v1/organizations` | `organizations` | **P0** |
| **CRM → Contacts** | `/contacts` | Download vCard | Generate RFC 6350 compliant .vcf byte stream | `GET /api/v1/contacts/:id/vcard` | `contacts` | **P1** |
| **CRM → Pipeline** | `/pipeline-management` | Drag Deal Card to 'Proposal' | Atomic stage transaction, recalculate stage totals | `PATCH /api/v1/pipeline/deals/:id/stage`| `deals` | **P0** |
| **CRM → Orders** | `/orders` | Enter AWB Courier Number | Sync with Shiprocket/Bluedart webhook tracker | `PATCH /api/v1/orders/:id/courier` | `orders`, `shipments` | **P1** |
| **CRM → Products** | `/products` | Create SKU | Tax slab calculation (CGST/SGST/IGST), inventory seed | `POST /api/v1/products` | `products`, `stock` | **P1** |
| **CRM → Inventory** | `/inventory` | Adjust Warehouse Stock | Double-entry inventory ledger credit/debit transaction | `POST /api/v1/inventory/adjustments` | `inventory_transactions`| **P1** |
| **CRM → Finance** | `/invoice-create` | Issue Tax Invoice | Generate sequence ID, PDF rendering, calculate tax | `POST /api/v1/invoices` | `invoices`, `invoice_items`| **P0** |
| **CRM → Finance** | `/quotation` | Convert Quote to Invoice | Deep clone line items, transition quote state to Accepted | `POST /api/v1/quotations/:id/convert` | `quotations`, `invoices` | **P0** |
| **CRM → Follow-up**| `/followup` | Reschedule Callback | Clear existing notification, schedule Redis delayed job | `PATCH /api/v1/followups/:id/reschedule`| `followups` | **P0** |
| **CRM → Field GPS** | `/field-visits` | Verify Client Check-in | Haversine formula distance check (<200m from client) | `POST /api/v1/field/checkin` | `field_visits` | **P1** |
| **CRM → RBAC** | `/user-management` | Toggle User Active | Invalidate active JWT refresh tokens in Redis | `PATCH /api/v1/users/:id/status` | `users`, `auth_tokens` | **P0** |
| **Voice → Dashboard**| `/voice/dashboard` | Supervisor 'Listen In' | Tap into active FreeSWITCH audio conference bridge | `POST /api/v1/voice/calls/:id/eavesdrop`| `live_call_sessions` | **P1** |
| **Voice → Agents** | `/voice/agents/[id]` | Save Acoustic Parameters | Validate range, update agent runtime JSON in DB | `PUT /api/v1/voice/agents/:id` | `voice_agents` | **P0** |
| **Voice → Playground**| `/voice/playground` | Push-to-Talk Mic Stream | Low-latency WebRTC SDP negotiation & Opus streaming | `WS /ws/v1/voice/playground/:id` | `playground_sessions` | **P0** |
| **Voice → Knowledge** | `/voice/knowledge-hub`| Upload PDF / Document | Parse text, chunk, embed via OpenAI, store in pgvector | `POST /api/v1/knowledge/upload` | `knowledge_documents` | **P0** |
| **Voice → Tools** | `/voice/tools` | Register OpenAPI Tool | Validate JSON schema, register executable tool definition | `POST /api/v1/voice/tools` | `custom_tools` | **P1** |
| **Voice → Campaigns**| `/voice/campaigns` | Start Outbound Campaign | Populate BullMQ dialer queue, apply concurrency limits | `POST /api/v1/voice/campaigns/:id/start`| `voice_campaigns` | **P0** |
| **Voice → Analysis** | `/voice/unified-session`| Click 'Sync to CRM' | Extract LLM action items, update lead status & tasks | `POST /api/v1/voice/sessions/:id/crm-sync`| `leads`, `tasks` | **P0** |
| **WhatsApp → Dash** | `/whatsapp/dashboard`| Click 'Delivered' KPI | Query delivered message aggregates & delivery logs | `GET /api/v1/whatsapp/analytics/delivered`| `whatsapp_messages` | **P1** |
| **WhatsApp → Meta** | `MetaOnboardingModal`| Connect WhatsApp Account | Verify Meta OAuth code, register WABA webhook | `POST /api/v1/whatsapp/onboarding/connect`| `waba_accounts` | **P0** |
| **WhatsApp → Template**| `/whatsapp/templates` | Submit to Meta | Send JSON schema to Meta `/v20.0/{waba_id}/message_templates`| `POST /api/v1/whatsapp/templates` | `whatsapp_templates` | **P0** |
| **WhatsApp → Campaign**| `/whatsapp/campaign` | Launch Broadcast | Chunk audience, stream to Meta Cloud API at 80 TPS | `POST /api/v1/whatsapp/campaigns` | `whatsapp_campaigns` | **P0** |
| **WhatsApp → Campaign**| `/whatsapp/campaign` | Retry Failed (131026) | Re-queue failed messages with exponential backoff | `POST /api/v1/whatsapp/campaigns/:id/retry`| `campaign_recipients` | **P1** |
| **WhatsApp → Inbox**| `/whatsapp/inbox` | Send Freeform Text Message | Check 24h window active, dispatch Meta Cloud API message | `POST /api/v1/whatsapp/messages/send` | `whatsapp_messages` | **P0** |
| **WhatsApp → Inbox**| `SendFlowModal` | Trigger Interactive Flow | Dispatch `interactive` type message with registered Flow ID | `POST /api/v1/whatsapp/messages/flow` | `whatsapp_messages` | **P1** |
| **WhatsApp → Flows**| `/whatsapp/flows` | Sync Meta Flows | Query Meta Graph API for published Flow JSON definitions | `POST /api/v1/whatsapp/flows/sync` | `whatsapp_flows` | **P1** |
| **WhatsApp → Billing**| `/whatsapp/bills-payments`| Add ₹10,000 Wallet Credit | Generate Razorpay order, calculate 18% GST, credit wallet | `POST /api/v1/whatsapp/wallet/recharge` | `wallet_transactions` | **P0** |

---

# PHASE 3: CRM BACKEND ARCHITECTURE & BUSINESS LOGIC

The CRM serves as the foundational, authoritative operational database across the Converiqo Enterprise Suite. Voice AI and WhatsApp are conversational interfaces that read from and write to the CRM core.

```
+--------------------------------------------------------------------------------------------------+
|                                    CONVERIQO CRM CORE ENGINE                                     |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|  [ Inbound Ingestion Engine ] ---> [ Enrichment & Scoring ] ---> [ Smart Lead Routing Engine ]   |
|         |                                  |                                     |               |
|         v                                  v                                     v               |
|  (Meta / Google / Calls)           (Firmographics / Intent)            (Round-Robin / Territory) |
|                                                                                                  |
|  +--------------------------------------------------------------------------------------------+  |
|  |                                  THE UNIFIED LEAD LIFECYCLE                                |  |
|  +--------------------------------------------------------------------------------------------+  |
|  |                                                                                            |  |
|  |   [ FRESH ] ----( AI Voice Outreach / WhatsApp )----> [ CONTACTED ]                       |  |
|  |       |                                                    |                               |  |
|  |       +-------( No Response / 3 Attempts )                 +----( Positive Intent )        |  |
|  |       |                                                    |         |                     |  |
|  |       v                                                    |         v                     |  |
|  |   [ UNTOUCHED ]                                            |   [ QUALIFIED (SQL) ]         |  |
|  |       |                                                    |         |                     |  |
|  |       v                                                    |         v                     |  |
|  |   [ RETRY QUEUE ] <---( Automated Follow-up Drip )---------+   [ PIPELINE DEAL CREATED ]   |  |
|  |                                                                      |                     |  |
|  |                                                                      v                     |  |
|  |                                                             [ CLOSED WON / CLOSED LOST ]   |  |
|  +--------------------------------------------------------------------------------------------+  |
|                                                                                                  |
|  [ B2B Account 360 ]          [ Visual Kanban Pipeline ]          [ GST Invoicing & Finance ]     |
|  - Parent / Subsidiary        - Weighted Stage Probability        - CGST / SGST / IGST Engine    |
|  - Contact Personas           - Deal SLA Ageing Tracker           - Razorpay / Bank Reconcile     |
|                                                                                                  |
|  [ Operations & SLA ]         [ Field GPS Force Tracking ]        [ Telephony Audit Engine ]     |
|  - Overdue Countdown Timer    - Haversine Geofencing (<200m)      - WebRTC CDR Logs & Transcripts|
|  - Manager Escalation Alert   - Digital Client Signature Pad      - Waveform S3 Signed URLs      |
+--------------------------------------------------------------------------------------------------+
```

### 3.1 Lead Management Lifecycle & Automation Rules
1. **Deduplication Check:** When a lead is submitted, PostgreSQL evaluates `phone_number` and `email` across the tenant partition. If matched, the existing lead is updated with `re_enquired_count += 1` and the status moves to `Revived`.
2. **Deterministic Lead Scoring:**
   - Source score: Google Ads (+20), Meta (+15), Website Form (+25), Cold Outreach (+5).
   - Firmographics: Company turnover > ₹10 Cr (+30), Decision-maker title (+25).
   - Conversational signal: Voice AI call duration > 90 seconds (+30), WhatsApp Flow completed (+35).
   - Total score: 0-100 (Cold: <40, Warm: 40-70, Hot: >70).
3. **Automated Conversion:** When a deal reaches `Closed Won`, the system automatically provisions an Account in `organizations`, links the primary contact, and triggers a draft `invoice` with line items.

---

# PHASE 4: DATABASE DESIGN & UNIFIED POLYGLOT ER ARCHITECTURE

To handle high-throughput transactional consistency, sub-second vector search, massive chat message logs, and high-concurrency pub/sub queues, Converiqo implements a **Polyglot Database Architecture**:

* **PostgreSQL 16 (with `pgvector` & `pg_trgm`):** System of Record for all core relational entities: Tenants, Users, Leads, Organizations, Contacts, Deals, Invoices, Orders, Voice Agents, Custom Tools, and Vector Embeddings.
* **MongoDB 7.0:** Document Store for high-velocity unstructured data: Diarized call transcripts, raw WhatsApp webhook payloads, interactive flow response JSONs, and immutable compliance audit logs.
* **Redis 7.2 (Cluster + BullMQ):** In-Memory Store for live WebRTC call sessions, user JWT session blacklists, Meta broadcast rate-limiting token buckets, and event automation queues.
* **AWS S3 / Cloudflare R2:** Object Storage for call recording audio files (.mp3/.wav), generated tax invoice PDFs, uploaded knowledge documents, and customer media attachments.

### Unified Master Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    TENANT ||--o{ USER : employs
    TENANT ||--o{ LEAD : owns
    TENANT ||--o{ ORGANIZATION : manages
    TENANT ||--o{ VOICE_AGENT : provisions
    TENANT ||--o{ WABA_ACCOUNT : registers
    TENANT ||--o{ WALLET : balances

    ORGANIZATION ||--o{ CONTACT : employs
    ORGANIZATION ||--o{ DEAL : negotiates
    ORGANIZATION ||--o{ INVOICE : billed

    LEAD ||--o{ FOLLOWUP : requires
    LEAD ||--o{ CALL_LOG : records
    LEAD ||--o| DEAL : converts_to

    DEAL ||--o{ QUOTATION : proposals
    QUOTATION ||--o| INVOICE : manifests
    INVOICE ||--o{ PAYMENT : settles

    PRODUCT ||--o{ ORDER_ITEM : cataloged_in
    ORDER ||--o{ ORDER_ITEM : contains
    ORDER ||--o| SHIPMENT : tracked_by

    VOICE_AGENT ||--o{ LIVE_CALL_SESSION : executes
    VOICE_AGENT }o--o{ KNOWLEDGE_DOC : grounded_by
    VOICE_AGENT }o--o{ CUSTOM_TOOL : invokes
    VOICE_AGENT ||--o{ VOICE_CAMPAIGN : dials

    LIVE_CALL_SESSION ||--o{ DIARIZED_TURN : logs
    LIVE_CALL_SESSION ||--o{ ACTION_ITEM : extracts

    WABA_ACCOUNT ||--o{ WHATSAPP_PHONE : owns
    WHATSAPP_PHONE ||--o{ WHATSAPP_TEMPLATE : registers
    WHATSAPP_PHONE ||--o{ WHATSAPP_FLOW : hosts
    WHATSAPP_PHONE ||--o{ WHATSAPP_CHAT : streams
    WHATSAPP_CHAT ||--o{ CHAT_MESSAGE : stores

    KNOWLEDGE_DOC ||--o{ DOCUMENT_CHUNK : splits
    DOCUMENT_CHUNK ||--o{ VECTOR_EMBEDDING : indexed_in
```

### Relational Database Schema Specifications (PostgreSQL DDL Reference)

```sql
-- 1. Multi-Tenant Partitioning Base
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    subscription_tier VARCHAR(50) DEFAULT 'ENTERPRISE',
    telephony_balance NUMERIC(12, 4) DEFAULT 0.0000,
    whatsapp_balance NUMERIC(12, 4) DEFAULT 0.0000,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Core CRM Leads Table
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    phone_number VARCHAR(30) NOT NULL,
    email VARCHAR(255),
    company_name VARCHAR(255),
    source VARCHAR(100) DEFAULT 'Direct Inbound',
    campaign_name VARCHAR(150),
    utm_source VARCHAR(100),
    utm_medium VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Fresh', -- Fresh, Untouched, Contacted, Interested, Converted, Lost
    sub_status VARCHAR(100),
    lead_score INT DEFAULT 50 CHECK (lead_score BETWEEN 0 AND 100),
    assigned_agent_id UUID REFERENCES users(id),
    re_enquired_count INT DEFAULT 0,
    last_contacted_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_leads_tenant_status ON leads(tenant_id, status);
CREATE INDEX idx_leads_phone ON leads(tenant_id, phone_number);

-- 3. Vector Embeddings Table (pgvector)
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    token_count INT NOT NULL,
    parent_chunk_id UUID REFERENCES document_chunks(id),
    metadata JSONB DEFAULT '{}'::jsonb,
    embedding vector(1536), -- OpenAI text-embedding-3-small (1536 dimensions)
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_document_chunks_embedding ON document_chunks USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
CREATE INDEX idx_document_chunks_fts ON document_chunks USING gin(to_tsvector('english', content));
```


# PHASE 5: COMPLETE API ARCHITECTURE & SPECIFICATIONS

The backend exposes an enterprise-grade RESTful API suite alongside real-time WebSockets. All requests enforce Bearer JWT authentication, `X-Tenant-ID` header validation, and strict Zod/Pydantic request payload validation.

### API Architecture & Endpoint Inventory (80+ Endpoints)

```
API Routing Hierarchy:
/api/v1/
 ├── auth/                        # Authentication & Token Refresh (6 APIs)
 ├── users/ & rbac/               # Team members, roles, permissions (5 APIs)
 ├── analytics/                   # Real-time dashboard telemetry (4 APIs)
 ├── leads/                       # CRM Leads CRUD, scoring & bulk actions (8 APIs)
 ├── organizations/ & contacts/   # Accounts directory, vCard generator (7 APIs)
 ├── pipeline/                    # Kanban deal board & stage progression (5 APIs)
 ├── orders/ & inventory/         # Product catalog, stock adjustments (6 APIs)
 ├── finance/                     # GST Invoices, quotations, receipts (7 APIs)
 ├── operations/                  # Followups, field GPS, activities (6 APIs)
 ├── voice/                       # Voice Agent Studio, acoustics, dialer (8 APIs)
 ├── knowledge/                   # RAG document ingestion & semantic search (5 APIs)
 ├── vault/                       # Encrypted API secret credentials (4 APIs)
 ├── whatsapp/                    # Meta Webhook, Templates, Flows & Inbox (10 APIs)
 └── automations/                 # Visual DAG workflows & event triggers (5 APIs)
/ws/v1/
 ├── voice/playground/{id}        # Bi-directional WebRTC media stream
 ├── telemetry/live               # Supervisor live call listen & barge-in
 └── whatsapp/inbox               # Real-time inbound chat message socket
```

### Detailed Endpoint Specifications (Sample Core Controllers)

#### 1. Inbound Lead Creation & Auto-Assignment
* **Endpoint:** `POST /api/v1/leads`
* **Permission:** `leads:create`
* **Request Body:**
  ```json
  {
    "first_name": "Rohan",
    "last_name": "Sharma",
    "phone_number": "+919876543210",
    "email": "rohan.sharma@enterprise.com",
    "company_name": "Sharma Logistics Pvt Ltd",
    "source": "Meta Lead Gen",
    "utm_campaign": "Q4_Enterprise_Launch",
    "custom_fields": {
      "budget": "500000",
      "requirement": "Fleet Telephony"
    }
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "lead_id": "7f8b9a12-4c3d-4e5f-a6b7-c8d9e0f1a2b3",
    "lead_score": 75,
    "assigned_agent": {
      "id": "usr-102",
      "name": "Charles Hamilton",
      "email": "charles@converiqo.ai"
    },
    "automation_triggered": ["AUTO_VOICE_OUTREACH", "WHATSAPP_WELCOME_TEMPLATE"],
    "created_at": "2026-11-20T10:45:00Z"
  }
  ```

#### 2. Bi-directional WebRTC Voice Audio Stream
* **Endpoint:** `WS /ws/v1/voice/playground/{agent_id}`
* **Protocol:** WebSocket (RFC 6455) + WebRTC Peer Connection (Opus 48kHz audio)
* **Message Frame In (User Speech):** Base64 PCM / Opus audio frame chunks with silence detection flags.
* **Message Frame Out (Agent Synthetic Audio + Telemetry):**
  ```json
  {
    "event": "media_chunk",
    "turn_id": "turn_881",
    "speaker": "agent",
    "audio_base64": "GkXfo59ChoEBQveBAULygQ8...",
    "transcript_delta": "Yes, we can definitely schedule a live walkthrough for tomorrow at 2 PM.",
    "latencyBreakdown": {
      "sttMs": 105,
      "llmMs": 178,
      "ttsMs": 85,
      "totalMs": 368
    }
  }
  ```

#### 3. Meta WhatsApp Webhook Ingestion
* **Endpoint:** `POST /api/v1/whatsapp/webhook`
* **Verification:** `X-Hub-Signature-256` HMAC-SHA256 signature verification against Meta App Secret.
* **Payload Handling:** Parses incoming messages (`text`, `interactive`, `button_reply`, `nfm_reply`), executes CRM contact correlation, updates 24h service window timer, and dispatches to shared inbox socket.

---

# PHASE 6: KNOWLEDGE BASE BACKEND & INGESTION PIPELINE

The Knowledge Base is the central intelligence engine that grounds all AI Voice conversations and WhatsApp automated responses in verified corporate truth.

```
+--------------------------------------------------------------------------------------------------------+
|                                  THE END-TO-END RAG INGESTION PIPELINE                                 |
+--------------------------------------------------------------------------------------------------------+
|                                                                                                        |
|  [ Ingestion Sources ]                                                                                 |
|  ├── PDF / DOCX / TXT Uploads (/voice/knowledge-hub/file-management)                                  |
|  ├── Excel / CSV Product Catalogs                                                                      |
|  └── Headless Web Crawler (Public Sitemap / Corporate URLs)                                            |
|         |                                                                                              |
|         v                                                                                              |
|  [ File Sanitization & Cloud Storage ] (AWS S3 / Cloudflare R2 with SHA-256 Checksum)                 |
|         |                                                                                              |
|         v                                                                                              |
|  [ Extraction & OCR Engine ]                                                                           |
|  ├── PyMuPDF / Unstructured.io for native text extraction                                              |
|  └── Tesseract OCR / AWS Textract for scanned documents & tables                                       |
|         |                                                                                              |
|         v                                                                                              |
|  [ Text Cleaning & Normalization ] (Strip boilerplate, normalize whitespace, handle Unicode)           |
|         |                                                                                              |
|         v                                                                                              |
|  [ Hybrid Document-Aware Chunking Engine ]                                                              |
|  ├── Semantic Markdown Header Chunking (512 tokens, 64 token overlap)                                  |
|  ├── Table-Aware Delimited Row Preservation                                                           |
|  └── Parent-Child Chunking (1500-token Parent Context <---> 300-token Dense Child Embeddings)          |
|         |                                                                                              |
|         v                                                                                              |
|  [ Vector Embedding Pipeline ] (OpenAI text-embedding-3-small, 1536 Dimensions, L2-Normalized)        |
|         |                                                                                              |
|         v                                                                                              |
|  [ Polyglot Indexing ]                                                                                 |
|  ├── Dense Vector Index: PostgreSQL pgvector (HNSW Index: m=16, ef_construction=64)                   |
|  └── Sparse Keyword Index: PostgreSQL GIN tsvector (BM25 Equivalent)                                  |
+--------------------------------------------------------------------------------------------------------+
```

### Document Ingestion State Machine
Documents transition through an observable status lifecycle:
`Uploading` → `Processing` (Extracting text & OCR) → `Chunking` → `Embedding` → `Indexed` (Ready for Agent Grounding) or `Failed` (with human-readable error reasons).


# PHASE 7: CHUNKING, EMBEDDING & VECTOR SIMILARITY MAINTENANCE (DEEP DIVE)

Chunking and embedding design directly dictates whether an AI Voice Agent answers a complex customer inquiry in 300ms or hallucinates incorrect pricing. Below is an exhaustive comparison of strategies and the recommended enterprise standard for Converiqo.

### Comprehensive Comparison of 10 Chunking Strategies

| Chunking Strategy | Mechanism | Pros | Cons | Best Fit in Converiqo |
|---|---|---|---|---|
| **1. Fixed-Size Chunking** | Splits strictly by N characters or tokens (e.g. 500 chars). | Trivial to compute; deterministic size. | Splits sentences mid-word; destroys semantic continuity. | Not recommended for production. |
| **2. Sentence-Based** | Splits on sentence boundary punctuation (`.`, `!`, `?`). | Preserves complete thoughts. | Highly variable chunk lengths; tiny chunks waste tokens. | Supplementary pre-processing. |
| **3. Paragraph-Based** | Splits on double newlines (`\n\n`). | Natural human conceptual grouping. | Uneven sizes; large paragraphs exceed token limits. | Long-form blog/narrative docs. |
| **4. Recursive Character** | Recursively checks `['\n\n', '\n', ' ', '']` to fit size. | Adaptable; maintains paragraphs where possible. | Ignorant of structural headings and tables. | Generic prose fallback. |
| **5. Heading-Aware (Markdown)**| Splits at `#`, `##`, `###` hierarchical headings. | Preserves topic boundaries; injects heading context. | Fails on unstructured non-markdown raw text. | Product manuals, API guides. |
| **6. Table-Aware Chunking** | Preserves row/column relations, transposing rows to JSON. | Prevents splitting numerical pricing rows. | Requires specialized table extraction parser. | Pricing lists, GST rate matrices. |
| **7. Semantic Chunking** | Computes cosine distance between adjacent sentence vectors. | Groups content purely by semantic shift. | Computationally expensive; slow ingestion. | Legal terms, regulatory filings. |
| **8. Sliding-Window** | Shifts chunk boundary by fixed stride (e.g. 512 size, 128 stride). | Guarantees zero boundary context loss. | Generates high chunk redundancy; increases index size. | Speech audio transcripts. |
| **9. Parent-Child Chunking** | Small child chunks (300t) point to large parent context (1500t).| High search precision + rich context for LLM synthesis. | Requires two-tier indexing infrastructure. | **Core Recommendation (RAG)** |
| **10. Hybrid Document-Aware** | Routes document types to specialized chunkers. | Maximizes precision across text, tables, and FAQs. | Moderate complexity in extraction orchestrator. | **Converiqo Master Standard** |

### The Converiqo Hybrid Document-Aware Chunking Specification
Converiqo implements a **Hybrid Document-Aware Pipeline**:
1. **Unstructured Narrative Prose (PDF/DOCX):** Recursive Markdown Chunking.
   - Target Chunk Size: **512 tokens**
   - Chunk Overlap: **64 tokens (12.5%)**
   - Tokenizer: `cl100k_base` (tiktoken)
2. **Product Catalogs & Pricing Tables (CSV/XLSX):** Table-Aware Transposition.
   - Each table row is transposed into an enriched semantic key-value chunk:
     `"Product: Enterprise SIP Trunk | SKU: SIP-ENT-100 | Setup Fee: ₹5000 | Monthly Rental: ₹1500/channel | Tax: 18% GST"`
3. **Parent-Child Vector Linkage:**
   - Small Child Chunks (250 tokens) are embedded and indexed into pgvector for dense cosine similarity search.
   - When a child chunk is retrieved, the RAG engine fetches its Parent Chunk (1,200 tokens) to supply the LLM with complete contextual grounding without truncation.

### Embedding Models Evaluation & Vector Maintenance

| Embedding Model | Provider | Dimensions | Pricing / 1M Tokens | MTEB Benchmark Rank | Production Evaluation for Converiqo |
|---|---|---|---|---|---|
| `text-embedding-3-small` | OpenAI | **1,536** | \$0.020 | High (62.3) | **Primary Production Standard:** Exceptional speed, low latency, optimal memory footprint in pgvector. |
| `text-embedding-3-large` | OpenAI | **3,072** | \$0.130 | Very High (64.6) | Reserved for complex legal and contract analysis. |
| `text-embedding-004` | Google Gemini | **768** | \$0.025 | High (63.8) | Secondary fallback provider in Credential Vault. |
| `embed-multilingual-v3.0`| Cohere | **1,024** | \$0.100 | Very High (64.5) | Specialized for multi-language Hindi/Hinglish retrieval. |
| `bge-large-en-v1.5` | Open-Source | **1,024** | Self-Hosted | Highest Open-Source | Recommended for on-premise air-gapped deployments. |

#### Vector Similarity Maintenance & Normalization
* **L2 Unit Normalization:** Every generated embedding vector is normalized to unit length before insertion:
  $$\hat{\mathbf{v}} = rac{\mathbf{v}}{\|\mathbf{v}\|_2}$$
* **Distance Metric:** Cosine similarity implemented via negative inner product on normalized vectors in pgvector:
  $$	ext{Cosine Similarity} = \hat{\mathbf{u}} \cdot \hat{\mathbf{v}} = \sum_{i=1}^{1536} u_i v_i$$
* **HNSW Index Optimization:**
  - `m = 16` (Number of bi-directional links per node)
  - `ef_construction = 64` (Size of dynamic candidate list during index construction)
  - Result: **<15ms vector retrieval** across 500,000 enterprise document chunks.

---

# PHASE 8: PRODUCTION RAG IMPLEMENTATION BLUEPRINT

Standard "naive RAG" (vector search -> prompt stuffing) fails in enterprise telephony and WhatsApp due to query ambiguity and context bloat. Converiqo implements an **Advanced Hybrid RAG Pipeline**:

```
+---------------------------------------------------------------------------------------------------------+
|                                    ADVANCED HYBRID RAG ARCHITECTURE                                     |
+---------------------------------------------------------------------------------------------------------+
|                                                                                                         |
|  Customer Inquiry (e.g. "What is the setup cost for 25 SIP channels and does it include GST?")        |
|         |                                                                                               |
|         v                                                                                               |
|  [ Multi-Query Expansion & HyDE ] (Generates 3 semantic sub-queries + hypothetical answer)              |
|         |                                                                                               |
|         +-------------------------------------+-------------------------------------+                   |
|         |                                                                           |                   |
|         v                                                                           v                   |
|  [ Dense Vector Retrieval ]                                          [ Sparse Keyword Search ]          |
|  - pgvector HNSW Index                                               - PostgreSQL GIN tsvector (BM25)   |
|  - Top-20 nearest chunks                                             - Top-20 lexical keyword matches   |
|         |                                                                           |                   |
|         +-------------------------------------+-------------------------------------+                   |
|                                               |                                                         |
|                                               v                                                         |
|  [ Reciprocal Rank Fusion (RRF) ]                                                                       |
|  - Computes combined score: RRF_Score = SUM( 1 / (60 + Rank_i) )                                        |
|  - Yields merged Top-20 candidates                                                                      |
|                                               |                                                         |
|                                               v                                                         |
|  [ Cross-Encoder Re-Ranking ] (Cohere Rerank v3 / BGE-Reranker-Large)                                   |
|  - Scores (Query, Chunk) pairs jointly with deep cross-attention                                         |
|  - Filters out irrelevant matches (Relevance Cutoff: Score > 0.72)                                      |
|  - Slices Top-4 highest precision chunks                                                                |
|                                               |                                                         |
|                                               v                                                         |
|  [ Parent Chunk Context Assembly & Token Budgeting ]                                                    |
|  - Swaps child chunk for Parent Chunk (Total context capped at 1,200 tokens)                            |
|                                               |                                                         |
|                                               v                                                         |
|  [ Grounded LLM Generation with Source Attribution ]                                                    |
|  - Enforces strict system instructions: "Answer ONLY using provided context. Never invent prices."      |
|  - Generates verifiable citations [Doc: 2026_Enterprise_Catalog.pdf, Page 4]                           |
+---------------------------------------------------------------------------------------------------------+
```

### Hallucination Prevention & Safety Rails
1. **Strict Context Boundaries:** The system prompt explicitly instructs the LLM: *"If the provided documents do not contain the answer, reply: 'I don't have that specific information in my records right now, let me connect you with our solutions specialist.'"*
2. **Deterministic No-Answer Fallback:** If the highest re-ranking score is below **0.65**, the RAG engine bypasses LLM synthesis and automatically triggers a human escalation task.


# PHASE 9: AGENTIC AI ARCHITECTURE & MULTI-AGENT SWARM

Converiqo does not deploy a single monolithic prompt. Instead, it implements a **Multi-Agent Specialized Swarm** where each agent possesses specific tool permissions, constrained memory scopes, and strict operational boundaries.

```
+--------------------------------------------------------------------------------------------------------+
|                                  CONVERIQO AGENTIC AI SWARM HIERARCHY                                  |
+--------------------------------------------------------------------------------------------------------+
|                                                                                                        |
|                          [ SUPERVISORY ROUTER AGENT / INTENT CLASSIFIER ]                              |
|                                                  |                                                     |
|         +-----------------------+----------------+-----------------------+--------------------+        |
|         |                       |                                        |                    |        |
|         v                       v                                        v                    v        |
|  [ Inbound Voice AI ]    [ Outbound Calling ]                     [ WhatsApp Sales ]   [ Support / SLA ]
|  Receptionist Agent      Campaign Agent                           Conversational Bot   Escalation Agent|
|  (WebRTC / Telephony)    (SIP Dialer / Retries)                   (Cloud API / Flows)  (Helpdesk / Desk|
|         |                       |                                        |                    |        |
|         +-----------------------+----------------+-----------------------+--------------------+        |
|                                                  |                                                     |
|                                                  v                                                     |
|                                  [ AUTONOMOUS CRM UPDATE & TASK AGENT ]                                |
|                                  - Extracts structured action items from transcripts                   |
|                                  - Updates Lead Score, Stage, and Follow-up Timers                     |
|                                  - Dispatches WhatsApp confirmations & Calendly links                 |
+--------------------------------------------------------------------------------------------------------+
```

### Specialized Enterprise Agent Profiles

#### 1. Inbound Voice AI Receptionist Agent (Sarah / Riya)
* **Purpose:** Greet incoming telephone callers, qualify inbound interest, answer FAQ questions grounded in knowledge docs, and book sales appointments.
* **Model Backend:** `gpt-4o` (temperature: 0.6, max_tokens: 180)
* **System Prompt:**
  ```text
  You are Sarah, an empathetic, concise, and professional enterprise concierge at Converiqo.
  Your objective is to greet callers warmly, understand their business telephony or CRM requirements, answer questions strictly from provided context, and secure a confirmed demo.
  RULES:
  1. Keep responses under 2 sentences (spoken dialogue must be punchy).
  2. Never list bullet points or markdown syntax. Speak naturally.
  3. If caller requests pricing, cite exact catalog figures. If unknown, offer a specialist callback.
  4. Always verify caller's name and confirm meeting date/time before calling tool 'book_appointment'.
  ```
* **Bound OpenAPI Tools:** `search_knowledge_hub`, `check_calendar_availability`, `book_appointment`, `escalate_to_human_supervisor`.
* **Memory Architecture:** Short-term sliding window of last 6 audio turns + Caller CRM record injected into context header.
* **Human Handoff Conditions:** Caller says "human", "agent", "representative", or sentiment score drops below 30% for 2 consecutive turns.

#### 2. WhatsApp Conversational Sales Agent
* **Purpose:** Engage prospects on WhatsApp, answer product queries, send catalog media, trigger interactive Flows, and qualify leads into CRM deals.
* **Model Backend:** `claude-3-5-sonnet` (temperature: 0.4, max_tokens: 300)
* **Bound OpenAPI Tools:** `search_knowledge_hub`, `send_whatsapp_flow`, `create_crm_deal`, `generate_quotation`.
* **Guardrails:** Automatically checks remaining hours in the 24-hour service window before attempting outbound freeform messaging.

---

# PHASE 10: WHATSAPP BUSINESS CLOUD API INTEGRATION BLUEPRINT

Converiqo integrates directly with Meta WhatsApp Business Cloud API (Graph API v20.0). Below is the comprehensive architectural blueprint for automated lead generation, broadcast messaging, and shared team collaboration.

```
+--------------------------------------------------------------------------------------------------------+
|                               WHATSAPP BUSINESS CLOUD API ARCHITECTURE                                 |
+--------------------------------------------------------------------------------------------------------+
|                                                                                                        |
|  Customer Device (WhatsApp)                                                                            |
|         |                                                                                              |
|         v                                                                                              |
|  [ Meta Cloud API Servers ] (v20.0 Webhook Dispatch)                                                  |
|         |                                                                                              |
|         v                                                                                              |
|  [ Converiqo Ingestion Gateway ] (POST /api/v1/whatsapp/webhook)                                      |
|  ├── 1. SHA-256 HMAC Signature Verification (X-Hub-Signature-256 vs META_APP_SECRET)                   |
|  ├── 2. Idempotency Check (Deduplicate via Meta message_id in Redis, 24h TTL)                         |
|  └── 3. Parse Message Type:                                                                            |
|        ├── Standard Text Message                                                                       |
|        ├── Interactive Button Reply                                                                    |
|        └── Native Flow Submission (`nfm_reply` decrypted form response)                                |
|         |                                                                                              |
|         v                                                                                              |
|  [ CRM Customer Correlation Engine ]                                                                   |
|  ├── Lookup `phone_number` in `contacts` & `leads`                                                     |
|  └── If NOT found: Auto-create new Lead with status "Fresh", Source "WhatsApp Inbound"                 |
|         |                                                                                              |
|         v                                                                                              |
|  [ 24-Hour Service Window Monitor ] (Updates `last_inbound_timestamp` in Redis)                        |
|         |                                                                                              |
|         v                                                                                              |
|  [ Routing & Response Engine ]                                                                         |
|  ├── If assigned to human agent: Push message to Shared Inbox WebSocket (`/ws/v1/whatsapp/inbox`)      |
|  └── If assigned to AI Bot: Dispatch to WhatsApp Sales Agent -> RAG Search -> Reply via Meta Cloud API |
+--------------------------------------------------------------------------------------------------------+
```

### Automated Lead Generation & Broadcast Campaigns
1. **Interactive In-App Lead Generation (WhatsApp Flows):**
   - The user receives an interactive CTA button: *"Book Free Telephony Audit"*.
   - Tapping the button opens a native multi-screen form inside WhatsApp (Company Name, Number of Callers, Current SIP Provider).
   - Upon submission, Meta dispatches an `nfm_reply` webhook. The backend decrypts the response payload and automatically creates an enriched Lead in CRM with `lead_score = 85`.
2. **High-Throughput Broadcast Campaigns:**
   - Campaigns chunk audience lists into batches of 500 recipients.
   - Redis token bucket throttles message dispatch at **80 transactions per second (TPS)** to maintain compliance with Meta tier limits.
   - Per-conversation cost is calculated: Marketing Conversation (₹0.78) / Utility Conversation (₹0.35) + 18% GST.
3. **Auto-Retry on Meta Error 131026:**
   - Network failure or transient rate limit triggers automatic retry with exponential backoff (Attempt 1: 30s, Attempt 2: 2m, Attempt 3: 10m). Permanent errors (unregistered WhatsApp phone) are flagged and suppressed.


# PHASE 11: AI VOICE BACKEND & TELEPHONY BLUEPRINT

Voice is the most latency-sensitive pillar of Converiqo. Humans perceive conversational gaps greater than **700ms** as unnatural. Converiqo implements a specialized streaming pipeline engineered for **sub-500ms round-trip latency**.

```
+---------------------------------------------------------------------------------------------------------+
|                                    LOW-LATENCY VOICE AI PIPELINE (<500ms)                               |
+---------------------------------------------------------------------------------------------------------+
|                                                                                                         |
|  PSTN / Mobile Network                                                                                  |
|         |                                                                                               |
|         v                                                                                               |
|  [ SIP Trunking Provider ] (Tata Telephony / Airtel / Twilio Inbound Trunk)                             |
|         |                                                                                               |
|         v                                                                                               |
|  [ Enterprise Media Gateway ] (FreeSWITCH / LiveKit WebRTC Gateway, SIP Signaling)                     |
|         |                                                                                               |
|         v                                                                                               |
|  [ Bi-Directional Audio WebSocket Server ] (16kHz PCM Opus Chunks)                                      |
|         |                                                                                               |
|         +---> [ Energy VAD & Silero VAD ] (Detects user speech onset & barge-in interruption <80ms)     |
|         |                                                                                               |
|         v                                                                                               |
|  [ Streaming Speech-to-Text (STT) ]                                                                     |
|  - Deepgram Nova-2 Streaming WebSocket / Whisper Large-v3 Turbo                                         |
|  - Latency: ~100ms - 130ms                                                                              |
|         |                                                                                               |
|         v                                                                                               |
|  [ Streaming LLM Inference & RAG ]                                                                      |
|  - gpt-4o / claude-3-5-sonnet streaming token chunks                                                    |
|  - First Token Latency (TTFT): ~160ms - 200ms                                                           |
|         |                                                                                               |
|         v                                                                                               |
|  [ Pipelined Streaming Text-to-Speech (TTS) ]                                                           |
|  - Cartesia Sonic / ElevenLabs Turbo v2.5                                                               |
|  - First Audio Chunk Latency: ~80ms - 110ms                                                             |
|         |                                                                                               |
|         v                                                                                               |
|  [ Inbound Media Gateway Buffer ] ---> Outbound Caller Audio (Total Round-Trip: 340ms - 460ms)          |
+---------------------------------------------------------------------------------------------------------+
```

### Answering Machine Detection (AMD) & Voicemail Handling
During outbound calling campaigns (`/voice/campaigns`), the telephony gateway runs dual-tier AMD:
1. **Acoustic Energy Analysis:** Analyzes first 2.5 seconds of audio. A short greeting (*"Hello?"*) followed by silence indicates a human. A continuous speech stream lasting >3 seconds indicates an answering machine greeting.
2. **Spectral Frequency Classifier:** If categorized as machine, the campaign engine executes the configured campaign rule:
   - **Drop Voicemail:** Plays pre-recorded WAV message after beep tone and logs status `Voicemail`.
   - **Hang Up:** Immediately terminates SIP call to conserve campaign credits and dials next recipient.

### Real-Time Call Supervision (Listen, Whisper, Barge-in)
The supervisor console (`/voice/dashboard`) connects to live calls via WebRTC audio conference bridges:
* **Listen In (Silent Monitor):** Supervisor receives live outbound audio stream of both customer and agent with zero audio transmission from supervisor.
* **Whisper (Agent Coaching):** Supervisor audio is mixed exclusively into the agent's earphone channel; customer cannot hear the supervisor.
* **Barge-in (Call Takeover):** Supervisor clicks 'Take Over'; the AI voice agent is instantly muted, and the human supervisor's microphone is bridged bi-directionally to the customer.

---

# PHASE 12: CENTRALIZED EVENT-DRIVEN AUTOMATION ENGINE

Converiqo operates an asynchronous, event-driven automation engine powered by **Redis Pub/Sub** and **BullMQ** worker queues. It decouples customer interactions from heavy backend processing (PDF rendering, WhatsApp broadcast delivery, RAG re-indexing).

```
+---------------------------------------------------------------------------------------------------------+
|                                    EVENT-DRIVEN AUTOMATION ARCHITECTURE                                 |
+---------------------------------------------------------------------------------------------------------+
|                                                                                                         |
|  [ Event Producers ]                                                                                    |
|  ├── CRM Core: LeadCreated, LeadStatusChanged, DealStageChanged, InvoicePaid                            |
|  ├── Voice AI: CallStarted, CallCompleted, CallDropped, ActionItemsExtracted                           |
|  └── WhatsApp: MessageReceived, FlowSubmitted, DeliveryFailed, OptOutTriggered                          |
|         |                                                                                               |
|         v                                                                                               |
|  [ Redis Event Bus & Topic Exchange ]                                                                  |
|         |                                                                                               |
|         +-----------------------+-----------------------+-----------------------+                       |
|         |                       |                       |                       |                       |
|         v                       v                       v                       v                       |
|  [ Queue: LeadEnrichment ] [ Queue: WhatsAppOutbound ] [ Queue: VoiceDialer ] [ Queue: Notification ]  |
|         |                       |                       |                       |                       |
|         v                       v                       v                       v                       |
|  [ Dedicated Workers ]    [ Dedicated Workers ]   [ Dedicated Workers ]   [ Dedicated Workers ]         |
|  - Deduplication          - Rate-limited 80 TPS   - Throttled SIP calls   - Email / SMS / Webhooks      |
|  - Lead Scoring           - Auto-retry (131026)   - AMD Classification    - SLA Overdue Alerts          |
|         |                       |                       |                       |                       |
|         +-----------------------+-----------------------+-----------------------+                       |
|                                 |                                                                       |
|                                 v (On Max Retries Exceeded)                                             |
|                   [ Dead Letter Queue (DLQ) & Alerting ]                                                |
|                   - Logs failure payload in MongoDB `failed_jobs`                                       |
|                   - Dispatches Slack/SMS notification to DevOps admin                                   |
+---------------------------------------------------------------------------------------------------------+
```

### Real-World CRM Automation Workflows
* **Workflow 1: Instant Inbound Speed-to-Lead:**
  `Inbound Web Lead Created` → Trigger WhatsApp Welcome Template + Queue Voice AI outbound call in 90 seconds → If call connected: Qualify interest & update CRM score → If call unanswered: Schedule WhatsApp follow-up sequence.
* **Workflow 2: Automated Won Deal Fulfillment:**
  `Deal Stage changed to 'Closed Won'` → Auto-generate GST Tax Invoice with line items → Render branded PDF → Send WhatsApp message with PDF download link → Update Warehouse stock in `inventory`.


# PHASE 13: COMPLETE BACKEND DIRECTORY & FILE ARCHITECTURE

The backend is architected as a **Modular Monolith** using TypeScript / Node.js (with Express/Fastify) or Python (FastAPI). It strictly follows Clean Architecture / Domain-Driven Design (DDD).

```
backend/
 ├── src/
 │    ├── config/                 # Environment variables, DB connections, Redis, S3
 │    │    ├── env.ts
 │    │    ├── database.ts
 │    │    └── redis.ts
 │    ├── modules/
 │    │    ├── auth/              # JWT issuance, refresh tokens, password hashing
 │    │    │    ├── auth.controller.ts
 │    │    │    ├── auth.service.ts
 │    │    │    └── auth.routes.ts
 │    │    ├── crm/               # Core CRM Leads, Accounts, Deals, Pipelines
 │    │    │    ├── leads/
 │    │    │    ├── organizations/
 │    │    │    ├── contacts/
 │    │    │    ├── pipeline/
 │    │    │    ├── followups/
 │    │    │    └── finance/
 │    │    ├── voice/             # Voice Agent Studio, WebRTC sockets, dialer
 │    │    │    ├── agents/
 │    │    │    ├── campaigns/
 │    │    │    ├── telephony/     # FreeSWITCH SIP client & LiveKit gateway
 │    │    │    └── sessions/
 │    │    ├── whatsapp/          # Meta Cloud API, templates, broadcast, flows
 │    │    │    ├── webhook/      # Ingestion & signature validation
 │    │    │    ├── templates/
 │    │    │    ├── campaigns/
 │    │    │    └── inbox/
 │    │    ├── rag/               # Knowledge hub, chunking, embeddings, vector search
 │    │    │    ├── parsers/      # PDF, DOCX, Table extractors
 │    │    │    ├── chunkers/     # Hybrid document-aware chunker
 │    │    │    ├── embeddings/   # OpenAI / Cohere / BGE wrappers
 │    │    │    └── retriever.ts  # Hybrid BM25 + pgvector + Cohere Rerank
 │    │    ├── agents/            # Multi-agent swarm prompts, memory, function calling
 │    │    │    ├── lead_agent.ts
 │    │    │    ├── voice_agent.ts
 │    │    │    ├── whatsapp_agent.ts
 │    │    │    └── tool_registry.ts
 │    │    └── automation/        # BullMQ job queues, event bus, workers
 │    │         ├── event_bus.ts
 │    │         ├── workers/
 │    │         └── workflows/
 │    ├── middleware/
 │    │    ├── tenantGuard.ts     # Multi-tenant isolation middleware
 │    │    ├── rbacGuard.ts       # Role & permission enforcement
 │    │    ├── rateLimiter.ts     # Redis token bucket rate limiting
 │    │    └── errorHandler.ts
 │    └── utils/
 ├── prisma/                      # Database migrations & schema definitions
 ├── docker-compose.yml
 └── Dockerfile
```

---

# PHASE 14: SECURITY, MULTI-TENANCY & ENTERPRISE GOVERNANCE

1. **Strict Multi-Tenant Isolation:**
   - Every database query automatically binds `WHERE tenant_id = :current_tenant_id` via ORM middleware.
   - Vector database queries apply metadata filtering: `{"tenant_id": {"$eq": tenantId}}` to prevent cross-tenant knowledge leaks.
2. **Authentication & Session Security:**
   - Stateless short-lived Access Tokens (15-minute JWT) paired with stateful Refresh Tokens (7-day TTL stored in Redis with rotation).
   - Cookies stored as `HttpOnly; Secure; SameSite=Strict`.
3. **Secret Vault Encryption:**
   - 3rd party credentials (Twilio Auth Tokens, Meta App Secrets, OpenAI API Keys) are encrypted at rest using **AES-256-GCM** with keys managed in AWS KMS / HashiCorp Vault.
4. **Prompt Injection & AI Sandboxing:**
   - Inbound customer queries are sanitized against adversarial prompt injection attacks (NeMo Guardrails).
   - Tool calling arguments are validated against strict JSON Schema definitions before execution.

---

# PHASE 15: SPRINT-WISE IMPLEMENTATION ROADMAP (SPRINTS 0 TO 15)

```
+----------------------------------------------------------------------------------------------------+
|                                    16-SPRINT PRODUCTION ROADMAP                                    |
+----------------------------------------------------------------------------------------------------+
| Sprint 0:  Architecture Blueprint, Repository Setup & CI/CD Pipeline (2 Weeks)                   |
| Sprint 1:  Multi-Tenant Database Migrations, JWT Auth & RBAC Middleware (2 Weeks)                  |
| Sprint 2:  CRM Leads Engine, Deduplication & Automated Scoring (2 Weeks)                          |
| Sprint 3:  Accounts (Organizations) 360, Contacts & vCard Generator (2 Weeks)                     |
| Sprint 4:  Sales Pipeline Kanban, Deals State Machine & Stage Aggregation (2 Weeks)                |
| Sprint 5:  Operations: Scheduled Follow-ups, SLA Overdue Timers & Field GPS (2 Weeks)             |
| Sprint 6:  Finance: GST Invoicing Engine, Quotations & Payment Gateways (2 Weeks)                 |
| Sprint 7:  Knowledge Base Ingestion: PDF/DOCX Parser, OCR & S3 Uploads (2 Weeks)                  |
| Sprint 8:  Chunking Engine, OpenAI Embeddings & pgvector HNSW Indexing (2 Weeks)                  |
| Sprint 9:  Hybrid RAG Retrieval, Cross-Encoder Reranking & Prompt Grounding (2 Weeks)             |
| Sprint 10: Agentic AI Swarm: Agent Studio, Tool Calling & State Memory (2 Weeks)                   |
| Sprint 11: Meta WhatsApp Cloud API: Embedded Signup, Webhooks & Shared Inbox (2 Weeks)            |
| Sprint 12: WhatsApp Mass Broadcast Campaigns, Flows & Rate Limiting (2 Weeks)                     |
| Sprint 13: Voice AI: WebRTC Media Gateway, STT, Streaming TTS & Sub-500ms Pipeline (3 Weeks)      |
| Sprint 14: Centralized Automation Engine: Redis BullMQ & Multi-Channel Triggers (2 Weeks)         |
| Sprint 15: E2E Integration Testing, Security Penetration & Production Deployment (2 Weeks)        |
+----------------------------------------------------------------------------------------------------+
```


# PHASE 16: FRONTEND-BACKEND INTEGRATION PLAN

The existing Next.js frontend is already developed and styled. The integration layer will connect frontend state to the real backend without modifying layout or visual styling.

### Screen-by-Screen Integration Checklist

1. **CRM Leads (`src/app/(crm)/crm-leads/page.tsx`):**
   - Replace in-memory `mockLeads` with React Query `useQuery(['leads', filters, page], () => api.leads.get(filters))`.
   - Wire debounce search (300ms) to `q` query parameter.
   - Bind status tabs to `status` filter parameter.
   - Wire `AddLeadModal` to `useMutation(api.leads.create)`.
2. **Lead 360 (`src/app/(crm)/crm-leads/[id]/page.tsx`):**
   - Connect `useQuery(['lead', id], () => api.leads.getById(id))`.
   - Wire inline score editor to `useMutation(api.leads.updateScore)`.
   - Bind Quick Action buttons (Call / WhatsApp / Email) to real gateway dispatch modals.
3. **Pipeline Kanban (`src/app/(crm)/pipeline-management/page.tsx`):**
   - Connect `useQuery(['pipeline-deals'])`.
   - Wire `onDragEnd` to optimistic UI state update with rollback on `useMutation(api.deals.updateStage)` error.
4. **GST Tax Invoicing (`src/app/(crm)/invoice/page.tsx`):**
   - Replace static invoice list with paginated API response.
   - Connect PDF invoice preview modal to pre-signed S3 URL.
5. **Voice AI Dashboard (`src/app/voice/dashboard/page.tsx`):**
   - Connect `/ws/v1/telemetry` socket to update active calls counter and audio wave pulse dynamically.
   - Bind 'Listen In' button to supervisor WebRTC audio bridge.
6. **Voice AI Playground (`src/app/voice/playground/page.tsx`):**
   - Replace simulated microphone recording with real WebRTC `RTCPeerConnection` streaming 16kHz PCM Opus audio.
   - Connect live STT transcription stream to transcript box.
   - Wire `latencyBreakdown` payload to STT, LLM, TTS millisecond latency pills.
7. **RAG Knowledge Hub (`src/app/voice/knowledge-hub/file-management/page.tsx`):**
   - Wire dropzone file uploader to multipart `POST /api/v1/knowledge/upload` with Axios upload progress bar.
   - Poll document status every 3 seconds until status transitions to `Indexed`.
8. **WhatsApp Shared Inbox (`src/app/whatsapp/inbox/page.tsx`):**
   - Connect `/ws/v1/whatsapp/inbox` WebSocket for real-time inbound chat bubbles.
   - Wire message composer to `POST /api/v1/whatsapp/messages/send`.
   - Wire Send Flow modal to `POST /api/v1/whatsapp/messages/flow`.
   - Enforce 24-hour service window timer and disable freeform input when window expires.
9. **WhatsApp Campaigns (`src/app/whatsapp/campaign/page.tsx`):**
   - Connect `useQuery(['whatsapp-campaigns'])`.
   - Wire 'Retry Failed Messages' button to `POST /api/v1/whatsapp/campaigns/:id/retry`.

---

# PHASE 17: TESTING, QA & PRODUCTION DEPLOYMENT PLAN

### Testing & Verification Pyramid
* **Unit Testing (Jest / Vitest):** >85% code coverage on business logic (lead scoring, GST tax calculations, chunking algorithms).
* **Integration Testing (Supertest):** End-to-end API integration tests verifying database commits and rollbacks.
* **RAG Quality Evaluation (RAGAS Framework):**
  - Faithfulness (>0.90)
  - Answer Relevance (>0.88)
  - Context Recall (>0.85)
* **Performance & Load Testing (k6 / Artillery):**
  - Voice WebRTC Media Gateway: 50 concurrent active voice calls under <500ms latency.
  - WhatsApp Broadcast Dispatcher: 80 messages/sec sustained throughput without packet loss.

### Production Deployment & Infrastructure Architecture
* **Containerization:** Multi-stage Dockerfiles for backend API, worker processors, and WebRTC media gateways.
* **Kubernetes Orchestration:**
  - Deployment 1: `converiqo-api` (Auto-scaling 3 to 10 pods)
  - Deployment 2: `converiqo-workers` (BullMQ asynchronous job consumers)
  - Deployment 3: `converiqo-voice-gateway` (Stateful media pods with host network mode for WebRTC/RTP)
* **Database High-Availability:**
  - PostgreSQL with primary-replica streaming replication and automatic failover.
  - Redis Sentinel / AWS ElastiCache cluster with multi-AZ replication.

---

# PHASE 18: MASTER SYNTHESIS: THE SELF-DRIVING REVENUE ENGINE

```
+---------------------------------------------------------------------------------------------------------+
|                                    THE COMPLETE CONVERIQO REVENUE FLOW                                  |
+---------------------------------------------------------------------------------------------------------+
|                                                                                                         |
|   1. ACQUISITION          2. ENRICHMENT & ROUTING        3. AUTONOMOUS OUTREACH   4. SALES CONVERSION   |
|   +----------------+      +-----------------------+      +--------------------+   +-------------------+ |
|   | Inbound Meta / | ---> | Instant Deduplication | ---> | <60s WhatsApp Flow |-> | Real-time RAG     | |
|   | Website / Call |      | & Lead Score Compute  |      | or Voice AI Call   |   | Appointment Demo  | |
|   +----------------+      +-----------------------+      +--------------------+   +-------------------+ |
|                                                                                             |           |
|                                                                                             v           |
|   8. COMPLIANCE & AUDIT   7. ORDER FULFILLMENT           6. FINANCIAL INVOICE     5. CLOSED WON DEAL    |
|   +----------------+      +-----------------------+      +--------------------+   +-------------------+ |
|   | Immutable Logs | <--- | Warehouse Inventory   | <--- | GST Tax Invoice    |<- | Automated Deal    | |
|   | & Diarized CDR |      | & Courier AWB Dispatch|      | & PDF Dispatch     |   | Stage Transition  | |
|   +----------------+      +-----------------------+      +--------------------+   +-------------------+ |
+---------------------------------------------------------------------------------------------------------+
```

### Final Architectural Recommendations
1. **Zero Frontend Rewrites:** The existing frontend is 100% complete and adheres to enterprise design standards. Retain every component and wire only the data layers.
2. **CRM as the Source of Truth:** Never store customer records in isolated AI or WhatsApp tables. All interactions must correlate to a primary `lead_id` or `contact_id`.
3. **Deterministic Guardrails Over Pure LLM:** Do not allow AI agents to guess prices or policies. Enforce strict RAG re-ranking cutoffs and human supervisor intervention triggers.
4. **Production Readiness:** With this master plan implemented, Converiqo Enterprise Suite operates as an autonomous, self-driving revenue machine.


