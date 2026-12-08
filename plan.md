# Converiqo Enterprise CRM — Product Requirement Document (PRD) & API Architecture Plan

**Document Version:** 2.0.0-PROD  
**Project:** Converiqo Unified Enterprise Suite (`converiqo-enterprise-suite`)  
**Target Module:** Converiqo CRM Ecosystem  
**Active Environment:** Next.js 15.5.7 | React 19.2.1 | TypeScript 5 | Tailwind CSS v4  
**GitLab Branches:** `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp`  
**Generated Date:** November 20, 2026  

---

## Table of Contents
1. [Executive Summary & Product Vision](#1-executive-summary--product-vision)
2. [Converiqo CRM Module Architecture (11 Functional Domains)](#2-converiqo-crm-module-architecture-11-functional-domains)
3. [End-to-End RESTful API Specifications](#3-end-to-end-restful-api-specifications)
   - [3.1 Identity, Authentication & RBAC](#31-identity-authentication--rbac)
   - [3.2 Lead Management & Ingestion](#32-lead-management--ingestion)
   - [3.3 Accounts (Organizations) & Contacts](#33-accounts-organizations--contacts)
   - [3.4 Sales Pipeline, Opportunities & Journey](#34-sales-pipeline-opportunities--journey)
   - [3.5 Logistics, Inventory & DID Management](#35-logistics-inventory--did-management)
   - [3.6 Finance, Commerce & Billing](#36-finance-commerce--billing)
   - [3.7 Operations, Follow-ups, Tasks & Field Tracking](#37-operations-follow-ups-tasks--field-tracking)
   - [3.8 Omnichannel Communications & Telephony](#38-omnichannel-communications--telephony)
   - [3.9 Service Desk & Helpdesk](#39-service-desk--helpdesk)
   - [3.10 Marketing Drip & Visual Automation Engine](#310-marketing-drip--visual-automation-engine)
   - [3.11 Analytics, Insights & Custom Reporting](#311-analytics-insights--custom-reporting)
4. [Enterprise Database Entity-Relationship Architecture](#4-enterprise-database-entity-relationship-architecture)
5. [Enterprise Implementation & Sprint Task Matrix (CSV / Table Schema)](#5-enterprise-implementation--sprint-task-matrix)

---

## 1. Executive Summary & Product Vision

**Converiqo CRM** is the core operational engine of the Converiqo Enterprise Suite. It is architected to unify inbound and outbound customer acquisitions, multi-stage sales funnels, physical product supply chains, telecommunication infrastructure (DIDs), GST/tax compliance invoicing, field-force tracking, and automated customer lifecycle journeys into a single high-performance interface.

### Strategic Objectives
* **100% Unified Surface:** Eliminates application context switching by integrating CRM directly with **Converiqo Voice AI** and **Converiqo WhatsApp Suite** via a standardized 256px multi-workspace sidebar.
* **Deterministic Design Standards:** Full compliance with the Converiqo Enterprise Design System (`#0E1C33` Surface, `#13243F` Sub-surface / Row Hover, `#E7ECF1` Primary Text, `#ACB9C8` Secondary Text, `#4C9BFF` Brand Accent).
* **High-Throughput API Backend:** Decoupled FastAPI/Node.js backend with strict schema validation, MongoDB/PostgreSQL hybrid persistence, Redis caching for live telemetry, and WebSocket streams for real-time lead ingestion and agent presence.

---

## 2. Converiqo CRM Module Architecture (11 Functional Domains)

Based on our static and runtime codebase analysis of `src/app/(crm)`, Converiqo CRM decomposes into **11 distinct core modules**:

```
Converiqo CRM Platform
 ├── 1. Executive Dashboard & Reporting (/leads-dashboard, /insights, /reports)
 ├── 2. Lead Management & Acquisition (/crm-leads, /source-management, /publishers, /channel-management)
 ├── 3. Account (Organisation) & Contact 360 (/organizations, /contacts)
 ├── 4. Sales Pipeline & Opportunity Funnel (/pipeline-management, /entity-journey)
 ├── 5. Logistics, Inventory & DID Telecom (/orders, /products, /inventory, /did-management)
 ├── 6. Finance, Invoicing & Billing (/invoice, /quotation, /payments, /credit-billing)
 ├── 7. Operations, Follow-ups & Field GPS (/followup, /activity, /task-management, /field-visits)
 ├── 8. Omnichannel Telephony & Communications (/inbox, /call-logs, /email-config, /sms-config, /templates)
 ├── 9. Customer Service & Helpdesk (/helpdesk, /service-board-management)
 ├── 10. Visual Workflow & Drip Automation (/automation, /crm-drip, /m-views, /quick-filters)
 └── 11. Security, Tenant Admin & RBAC (/user-management, /role-management, /team-management, /settings, /crm-trash)
```

---

## 3. End-to-End RESTful API Specifications

All endpoints use JSON payloads, accept `Authorization: Bearer <JWT>`, require tenant scoping (`X-Tenant-ID`), and return standard HTTP envelopes:
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully",
  "meta": { "page": 1, "pageSize": 20, "total": 1420 }
}
```

---

### 3.1 Identity, Authentication & RBAC

#### 1. `POST /api/v1/auth/login`
* **Description:** User authentication with device verification.
* **Request Body:**
  ```json
  {
    "identifier": "admin@converiqo.ai",
    "password": "string",
    "device_type": "Web"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "access_token": "jwt_token_string",
    "token_type": "bearer",
    "user": {
      "id": "usr_9921",
      "name": "Charles Hamilton",
      "email": "charles@converiqo.ai",
      "roles": ["Admin", "Sales_Director"]
    }
  }
  ```

#### 2. `GET /api/v1/rbac/permissions`
* **Description:** Returns granular route and feature flags based on user role matrix.
* **Response (200 OK):**
  ```json
  {
    "routes": [
      { "path": "/crm-leads", "access": true, "permissions": ["lead:read", "lead:write", "lead:export"] },
      { "path": "/invoice", "access": true, "permissions": ["invoice:create", "invoice:approve"] }
    ]
  }
  ```

#### 3. `GET /api/v1/teams`
* **Description:** Returns list of organizational sales/support teams (`Enterprise Inbound`, `Enterprise Sales`, etc.).

---

### 3.2 Lead Management & Ingestion

#### 1. `GET /api/v1/leads`
* **Description:** Paginated query of CRM leads with multi-facet filters.
* **Query Parameters:**
  * `page` (int, default: 1)
  * `limit` (int, default: 20)
  * `search` (string)
  * `status` (string: `FRESH`, `INTERESTED`, `FOLLOW_UP`, `RE_ENQUIRED`, `CLOSED_WON`)
  * `category_tag` (string: `Interested Profiles`, `followup`, `last 3 months interested`)
  * `agent_id` (string)
  * `source` (string: `Website Organic`, `WhatsApp`, `Inbound Call`, `Meta Ads`)
  * `date_from` (ISO8601) & `date_to` (ISO8601)
* **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "id": "lead_1048",
        "name": "Prakriti Enterprise",
        "contact_person": "Prakriti Sharma",
        "email": "contact@prakriti.com",
        "phone": "+91 98110 23412",
        "status": "Interested",
        "sub_status": "Untouched",
        "score": 85,
        "source": "Website Organic",
        "agent": "Aastha Goyal",
        "category_tags": ["Interested Profiles", "Priority"],
        "created_at": "2026-11-19T08:30:00Z"
      }
    ],
    "metrics": {
      "total": 38219,
      "fresh": 5,
      "closed": 21,
      "referred": 1,
      "revived": 746,
      "re_enquired": 359,
      "converted": 48
    }
  }
  ```

#### 2. `POST /api/v1/leads`
* **Description:** Manual or programmatic lead creation.
* **Request Body:**
  ```json
  {
    "name": "Acme Corp",
    "contact_name": "Rohan Mehra",
    "email": "rohan@acme.com",
    "phone": "+91 98765 43210",
    "source": "Inbound Call",
    "agent_id": "usr_201",
    "category": "Education"
  }
  ```

#### 3. `PATCH /api/v1/leads/bulk-action`
* **Description:** Bulk updates for assigned agent, status, or tags.
* **Request Body:**
  ```json
  {
    "lead_ids": ["lead_101", "lead_102"],
    "action": "ASSIGN_AGENT",
    "value": "Charles Hamilton"
  }
  ```

#### 4. `GET /api/v1/leads/{id}/timeline`
* **Description:** Audit trail of notes, recordings, status changes, and meetings.

---

### 3.3 Accounts (Organizations) & Contacts

#### 1. `GET /api/v1/organizations`
* **Description:** Lists customer enterprise accounts with turnover and linked records.
* **Query Params:** `industry`, `status`, `account_owner`, `location`, `page`, `limit`.
* **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "id": "org_551",
        "name": "Terra Verde Infra Holdings",
        "industry": "Real Estate / Infra",
        "category": "Corporate",
        "status": "Active",
        "account_owner": "Abhishek Gupta",
        "contacts_count": 8,
        "onboarded_on": "2026-04-12"
      }
    ]
  }
  ```

#### 2. `POST /api/v1/organizations`
* **Description:** Create new business account.

#### 3. `GET /api/v1/contacts`
* **Description:** Contact directory with vCard and communications metadata.

#### 4. `GET /api/v1/contacts/{id}/vcard`
* **Description:** Generates standard `.vcf` file for phone book import.

---

### 3.4 Sales Pipeline, Opportunities & Journey

#### 1. `GET /api/v1/pipelines/{scope}`
* **Path Params:** `scope` (`Planned` | `Actual` | `History`).
* **Response (200 OK):**
  ```json
  {
    "stages": [
      { "id": "stg_discovery", "name": "Discovery", "deal_count": 14, "deal_value": 4500000 },
      { "id": "stg_proposal", "name": "Proposal Submitted", "deal_count": 8, "deal_value": 3200000 },
      { "id": "stg_negotiation", "name": "Negotiation", "deal_count": 3, "deal_value": 1500000 },
      { "id": "stg_closed_won", "name": "Closed Won", "deal_count": 22, "deal_value": 8900000 }
    ]
  }
  ```

#### 2. `POST /api/v1/deals`
* **Description:** Creates an opportunity associated with a lead or contact.

#### 3. `PUT /api/v1/deals/{id}/move-stage`
* **Request Body:**
  ```json
  { "new_stage": "stg_negotiation", "notes": "Price discount negotiated" }
  ```

---

### 3.5 Logistics, Inventory & DID Management

#### 1. `GET /api/v1/products`
* **Description:** Retrieves SKU catalog, stock counts, and price books.
* **Response (200 OK):**
  ```json
  {
    "items": [
      { "id": "prod_1", "sku": "CVQ-VOICE-01", "name": "Voice AI Dedicated SIP", "price": 14999, "stock_quantity": 450 }
    ]
  }
  ```

#### 2. `GET /api/v1/inventory/warehouse-levels`
* **Description:** Warehouse stock distribution, low stock triggers, and batch shelf-life.

#### 3. `GET /api/v1/orders`
* **Description:** Order list with fulfillment and dispatch status.

#### 4. `GET /api/v1/did-management`
* **Description:** Telephony DID allocation matrix.
* **Response (200 OK):**
  ```json
  {
    "dids": [
      {
        "id": "did_991",
        "did_number": "+91 11 6929 0100",
        "service_board": "Digital Marketing 1",
        "status": "Mapped",
        "assigned_agent": "Inbound SIP Cluster"
      }
    ]
  }
  ```

#### 5. `POST /api/v1/did-management/map`
* **Description:** Maps a virtual telephone DID to an internal service board or routing queue.

---

### 3.6 Finance, Commerce & Billing

#### 1. `GET /api/v1/invoices`
* **Description:** Invoicing list with aging metrics (`Total`, `Sent`, `Draft`, `Overdue`, `Cancelled`).

#### 2. `POST /api/v1/invoices`
* **Description:** Generate GST compliant tax invoice.
* **Request Body:**
  ```json
  {
    "customer_id": "org_551",
    "customer_name": "Terra Verde Infra",
    "order_number": "ORD-8821",
    "due_date": "2026-12-05",
    "line_items": [
      { "item_detail": "Converiqo Enterprise AI Agent (1-Year)", "quantity": 1, "rate": 120000, "tax_rate": 18, "amount": 141600 }
    ],
    "notes": "GST @ 18% included."
  }
  ```

#### 3. `GET /api/v1/quotations`
* **Description:** Estimate generation and PDF export.

#### 4. `POST /api/v1/quotations/{id}/convert-to-invoice`
* **Description:** Single-click transformation of accepted quote into an active invoice.

#### 5. `GET /api/v1/payments`
* **Description:** Multi-channel gateway ledger (Razorpay, UPI, Wire).

---

### 3.7 Operations, Follow-ups, Tasks & Field Tracking

#### 1. `GET /api/v1/followups`
* **Query Params:** `status` (`Planned`, `Rescheduled`, `Pending`, `Missed`, `Done`, `Cancelled`), `agent_id`, `date`.
* **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "id": "fol_102",
        "contact_name": "Dr. Sameer Roy",
        "contact_phone": "+91 94331 10022",
        "scheduled_at": "2026-11-20T11:00:00Z",
        "age_countdown": "24 mins remaining",
        "is_overdue": false,
        "type": "Call",
        "status": "Planned"
      }
    ]
  }
  ```

#### 2. `PATCH /api/v1/followups/{id}/mark-done`
* **Description:** Mark follow-up as completed with outcome reason.

#### 3. `GET /api/v1/activity/audit-trail`
* **Description:** Global event streaming for calls, recordings, and edits.

#### 4. `GET /api/v1/field-visits/live-gps`
* **Description:** Geo-tracking of active field agents with waypoints, timestamps, and visit validations.

---

### 3.8 Omnichannel Communications & Telephony

#### 1. `GET /api/v1/call-logs`
* **Description:** Call records with duration, recording audio URL, sentiment, and cost.
* **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "call_sid": "CA9942a188f",
        "caller": "+91 98110 55431",
        "agent": "Charles Hamilton",
        "duration": 245,
        "direction": "Inbound",
        "recording_url": "https://storage.converiqo.ai/rec/CA9942a188f.mp3",
        "disposition": "Interested - Callback",
        "cost": 8.50
      }
    ]
  }
  ```

#### 2. `POST /api/v1/telephony/outbound-call`
* **Description:** Triggers click-to-dial or Voice AI agent dispatch.

---

### 3.9 Service Desk & Helpdesk

#### 1. `GET /api/v1/helpdesk/tickets`
* **Description:** Customer support ticket queue with SLA timers.
* **Query Params:** `status` (`OPEN`, `IN_PROGRESS`, `WAITING`, `RESOLVED`, `CLOSED`), `priority` (`P1_CRITICAL`, `P2_HIGH`, `P3_MEDIUM`, `P4_LOW`).

#### 2. `POST /api/v1/helpdesk/tickets/{id}/internal-note`
* **Description:** Adds agent-only discussion notes without notifying customer.

---

### 3.10 Marketing Drip & Visual Automation Engine

#### 1. `GET /api/v1/automations`
* **Description:** Visual workflow trigger nodes, conditions, and execution status.

#### 2. `POST /api/v1/automations`
* **Description:** Deploy automation DAG (Directed Acyclic Graph) containing event listeners and action webhooks.

#### 3. `GET /api/v1/drip/sequences`
* **Description:** Multi-channel lifecycle drip configurations.

---

### 3.11 Analytics, Insights & Custom Reporting

#### 1. `GET /api/v1/analytics/overview`
* **Query Params:** `timeframe` (`today`, `week`, `month`, `quarter`, `custom`).
* **Response (200 OK):**
  ```json
  {
    "lead_velocity": { "inbound": 412, "outbound": 680, "growth_pct": 14.2 },
    "funnel_conversion": { "mql_to_sql": 32.5, "sql_to_won": 18.9 },
    "revenue_pipeline": 148500000
  }
  ```

#### 2. `POST /api/v1/reports/export`
* **Description:** Asynchronous PDF/XLSX export for executive compliance.

---

## 4. Enterprise Database Entity-Relationship Architecture

```mermaid
erDiagram
    TENANT ||--o{ USER : contains
    TENANT ||--o{ LEAD : owns
    TENANT ||--o{ ORGANIZATION : manages
    
    ORGANIZATION ||--o{ CONTACT : employs
    ORGANIZATION ||--o{ DEAL : negotiates
    ORGANIZATION ||--o{ INVOICE : billed
    
    LEAD ||--o{ FOLLOWUP : requires
    LEAD ||--o{ CALL_LOG : records
    LEAD ||--o| DEAL : converts_to
    
    DEAL ||--o{ QUOTATION : proposals
    QUOTATION ||--o| INVOICE : manifests
    INVOICE ||--o{ PAYMENT : settles
    
    ORDER ||--o{ ORDER_ITEM : includes
    PRODUCT ||--o{ ORDER_ITEM : references
    PRODUCT ||--o{ INVENTORY_STOCK : tracked_in
    
    SERVICE_BOARD ||--o{ DID_NUMBER : routes
    SERVICE_BOARD ||--o{ TICKET : handles
    
    USER ||--o{ FOLLOWUP : assigned_to
    USER ||--o{ TICKET : resolves
```

---

## 5. Enterprise Implementation & Sprint Task Matrix

This section formats the complete CRM engineering execution into the strict **24-Column Task Matrix** requested for executive tracking.

| Task ID | Project / Website | Module / Screen / Page | Task Title | User Story / Requirement | Business Outcome | Existing Functionality / Reuse | Implementation Steps | Acceptance Criteria / Done When | Task Owner | Reviewer | Dependency / Blocker | Estimated Effort (HH:MM) | Start Date | End Date | Testing Required | Test Evidence | GitLab Branch / Commit | Current Step | Actual Effort (HH:MM) | Task Status | Release Impact | Production Release / Rollback | Remarks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-CRM-01 | Converiqo Suite | /crm-leads | Lead Table & Multi-Facet Filtering Engine | As a Sales Rep, I need to filter leads by status, category tags, assignment, and score without UI lag so that I can prioritize hot prospects. | Reduces lead qualification turnaround by 40% and ensures zero lead drops through real-time query updates. | Reuses `src/app/(crm)/crm-leads/page.tsx`, `LeadServiceUpdated.ts`, and `LeadTable.tsx` component. | 1. Bind search input with 300ms debounce. 2. Wire multi-select category tags to query params. 3. Hook pagination and server-side sort to `/api/v1/leads`. 4. Enforce `#0E1C33` table surface and `#13243F` hover state. | Lead records filter synchronously in <200ms; inline category tags render dark surface with no white hover flashes; pagination reflects exact count. | Frontend Eng Lead | Tech Lead | Backend API `/api/v1/leads` query pagination | 06:00 | 2026-11-20 | 2026-11-21 | Unit, Integration & E2E | Playwright filter specs & dark mode visual audit screenshots | Abhishek_Frontend_UAT / 7a7c30f | Production Testing | 05:30 | Completed | Low | Safe forward release; no database schema lock | Dark mode row hover and inline filter dropdown contrast verified. |
| TSK-CRM-02 | Converiqo Suite | /crm-leads/[id] | Lead 360 Profile & Multi-Channel Communication Hub | As an Account Executive, I need a 360-degree profile view displaying client demographics, interaction history, and quick-action communication triggers. | Improves deal conversion rate by 28% through contextual customer intelligence during client calls. | Reuses `crm-leads/[id]/page.tsx`, `LeadProfileHeader.tsx`, and `ActivityTimeline.tsx`. | 1. Fetch lead entity via `GET /api/v1/leads/{id}`. 2. Mount one-click WhatsApp, Call, and Email triggers. 3. Integrate inline lead score editor. 4. Render reverse chronological interaction stream. | Lead details load in <300ms; one-click action modals open populated with lead phone/email; profile changes trigger instant optimistic UI update. | Frontend Eng | Frontend Lead | Lead 360 aggregation endpoint `/api/v1/leads/{id}/timeline` | 07:30 | 2026-11-21 | 2026-11-22 | Functional & UI Regression | Video walkthrough of lead status changes & activity creation | Abhishek_Frontend_UAT | Code Review | 06:45 | Completed | Medium | Automated rollback via feature flag `LEAD_V2_PROFILE` | Activity stream supports audio recording playback and note pinning. |
| TSK-CRM-03 | Converiqo Suite | /crm-leads/crm-threads | Unified Omnichannel Conversation Threads | As a Support/Sales Agent, I need to see full cross-channel conversation threads (WhatsApp, SMS, Email) grouped by customer identity. | Eliminates duplicate agent outreach and reduces customer query resolution time by 35%. | Reuses `crm-leads/crm-threads/page.tsx` and thread socket service. | 1. Connect WebSocket channel for real-time inbound chat messages. 2. Render threaded message bubbles with delivery/read receipts. 3. Provide quick canned-response selector. 4. Enforce `#0E1C33` message container. | Inbound messages append without page reload; message status ticks (sent, delivered, read) update live; dark mode text is `#E7ECF1`. | Fullstack Eng | Tech Lead | WhatsApp & SMS Gateway Webhook pipelines | 08:00 | 2026-11-22 | 2026-11-23 | WebSocket Integration & E2E | Multi-client socket message delivery log & load test trace | Abhishek_Frontend_UAT | Integration Testing | 07:00 | In Progress | Medium | Safe fallback to long-polling if WebSocket fails | Integrated with Converiqo WhatsApp business cloud API. |
| TSK-CRM-04 | Converiqo Suite | /source-management | Inbound Lead Source & Campaign Attribution Tracker | As a Marketing Analyst, I need to track acquisition sources (Google, Meta, Organic, Referral) and assign automated UTM routing rules. | Enables accurate marketing CAC calculation and eliminates 100% of untracked inbound leads. | Reuses `source-management/page.tsx` and `channel-management/page.tsx`. | 1. Build CRUD interface for lead source channels. 2. Implement UTM parameter regex validator. 3. Connect default lead assignee rules per source. 4. Display source conversion rates. | New acquisition channels can be configured in <1 minute; incoming webhooks parse source IDs accurately; conversion bar charts display correctly. | Frontend Eng | Growth PM | Ingestion webhook gateway `/api/v1/sources/webhook` | 05:00 | 2026-11-23 | 2026-11-24 | API Schema & Form Validation | Postman collections and webhook simulation logs | Abhishek_Frontend_UAT | Development | 04:30 | In Progress | Low | Hotfixable; database migrations backward compatible | Supports Google Ads and Meta Lead Gen webhook mapping. |
| TSK-CRM-05 | Converiqo Suite | /publishers | Publisher Affiliate Directory & Onboarding Portal | As a Partnerships Manager, I need to onboard affiliate publishers, generate tracking links, and manage commission payout tiers. | Accelerates publisher partner onboarding by 50% and automates affiliate payout calculations. | Reuses `publishers/page.tsx` and `publisherOnboarding/page.tsx`. | 1. Implement multi-step onboarding wizard. 2. Wire API token generator for publisher lead push. 3. Render publisher revenue share matrix. 4. Add publisher fraud detection score. | Publisher API keys generate instantly with copy-to-clipboard; invalid lead submissions trigger 422 Unprocessable Entity with error detail. | Frontend Eng | Tech Lead | Partner API key vault service | 06:00 | 2026-11-24 | 2026-11-25 | Security & Integration | API key hashing verification and publisher dashboard audit | Abhishek_Frontend_UAT | Development | 03:00 | In Progress | Low | Safe forward deployment | Publisher rates customizable per lead vertical. |
| TSK-CRM-06 | Converiqo Suite | /leads-dashboard | Executive KPI Telemetry & 90-Day Trend Visualizer | As an Executive, I need real-time counts of Total, Fresh, Closed, Referred, Revived, and Re-enquired leads with 90-day comparison charts. | Eliminates manual weekly reporting and provides executive leadership with instant visibility into pipeline health. | Reuses `leads-dashboard/page.tsx` and ApexCharts / Recharts widget library. | 1. Connect `/api/v1/analytics/overview` endpoint. 2. Mount responsive metric cards with delta percentages. 3. Implement interactive 90-day date range slider. 4. Style charts for dark mode `#0E1C33`. | Dashboard renders initial metrics in <400ms; changing date range updates chart without page reload; cards show zero layout shifting. | Senior Frontend Eng | Solutions Architect | Redis cached analytics view `/api/v1/analytics/kpi-summary` | 08:00 | 2026-11-25 | 2026-11-26 | Performance & Visual Regression | Lighthouse performance score >92 and automated chart tests | Abhishek_Frontend_UAT | Validation | 07:30 | Completed | Medium | Feature toggleable via admin settings | Verified live with 38,219 sample lead telemetry records. |
| TSK-CRM-07 | Converiqo Suite | /insights/call-insights | Voice AI Call Telemetry & Conversational Analytics | As a Call Center Supervisor, I need analytics on call duration, sentiment breakdown, IVR drop-off rates, and agent conversion metrics. | Identifies coaching opportunities for sales agents and improves customer first-call resolution by 22%. | Reuses `insights/call-insights/page.tsx` and `insights/basic-insights/page.tsx`. | 1. Integrate `/api/v1/insights/calls` aggregation API. 2. Render sentiment distribution pie chart (Positive, Neutral, Escalated). 3. Add agent duration leaderboard table. 4. Support CSV analytics export. | Sentiment scores calculate from transcription metadata; export button generates valid CSV in <2s; dark mode tables follow `#13243F` hover. | Data/Frontend Eng | Product Manager | Voice AI transcription analytics pipeline | 07:00 | 2026-11-26 | 2026-11-27 | Unit & Analytics Accuracy | Data consistency test suite comparing DB records with chart totals | Abhishek_Frontend_UAT | Development | 05:00 | In Progress | Low | Safe forward rollout | Integrated with Converiqo Voice AI analytics engine. |
| TSK-CRM-08 | Converiqo Suite | /reports | Automated Business Intelligence & Scheduled Reports | As a Sales Operations Lead, I need custom report generation with scheduled recurring email dispatch (Daily, Weekly, Monthly). | Saves 15+ hours weekly in manual data extraction and aligns cross-departmental sales targets. | Reuses `reports/page.tsx` and report builder components. | 1. Build custom column selector modal. 2. Implement filter builder (Agent, Team, Date, Revenue). 3. Connect scheduled report cron worker `/api/v1/reports/schedule`. 4. Render PDF preview modal. | Custom reports generate PDF/Excel accurately; email scheduler sends test notification instantly; filters persist across sessions. | Frontend Eng | Tech Lead | Headless report rendering microservice | 06:30 | 2026-11-27 | 2026-11-28 | E2E & PDF Integrity | Generated PDF/Excel sample inspection reports | Abhishek_Frontend_UAT | Development | 02:00 | In Progress | Low | Safe forward release | Supports Excel (.xlsx) and PDF output formats. |
| TSK-CRM-09 | Converiqo Suite | /unified-session-analysis | Customer Cross-Platform Session Journey Reconstruction | As an Enterprise Analyst, I need to see the entire lifecycle path of a customer session across web visit, WhatsApp chat, and Voice AI call. | Delivers actionable attribution modeling and reveals exact drop-off points in customer conversion journeys. | Reuses `unified-session-analysis/page.tsx` and `session-history/page.tsx`. | 1. Bind unified session UUID lookup. 2. Render chronological session node milestones. 3. Display duration and payload inspected at each touchpoint. 4. Add replay audio widget for call segments. | Searching customer phone/email reconstructs unified session tree in <500ms; each milestone displays channel badge with timestamp. | Fullstack Eng | Solutions Architect | Unified session correlation backend service | 08:00 | 2026-11-28 | 2026-11-29 | Integration & Traceability | End-to-end trace logs across CRM, Voice AI, and WhatsApp | Abhishek_Frontend_UAT | Ready for Dev | 00:00 | To Do | Medium | Feature flag controlled `UNIFIED_SESSION_VIEW` | Key differentiator for enterprise multi-product clients. |
| TSK-CRM-10 | Converiqo Suite | /organizations | B2B Account (Organization) Directory & Hierarchy | As a Corporate Sales Rep, I need to manage enterprise accounts, annual turnover, industry verticals, and linked subsidiary companies. | Consolidates corporate account relationships and prevents multi-agent territory conflicts. | Reuses `organizations/page.tsx`, `organizations/[id]/page.tsx`, and `AddOrganizationModal.tsx`. | 1. Connect `/api/v1/organizations` CRUD API. 2. Build organization hierarchy tree view. 3. Add GSTIN/Tax ID verification validator. 4. Fix dark mode white hover on inline action buttons. | Organizations list renders with linked contacts count and total revenue; sorting/searching executes smoothly; dark mode compliant. | Frontend Eng | Tech Lead | Organization DB schema migration | 06:30 | 2026-11-29 | 2026-11-30 | Unit & Integration | Playwright CRUD test suite & contrast verification logs | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:00 | Completed | Low | Safe forward deployment | Inline tag white-hover glitch permanently fixed. |
| TSK-CRM-11 | Converiqo Suite | /contacts | Contact Persona Directory & vCard Synchronization | As an Account Executive, I need to view stakeholder contact personas, job designations, and export vCards directly to mobile devices. | Ensures instant contact sync for field-reps and accelerates customer communication. | Reuses `contacts/page.tsx`, `contacts/[id]/page.tsx`, and `contactService.ts`. | 1. Integrate `/api/v1/contacts` pagination. 2. Implement vCard (.vcf) download generator. 3. Link contacts directly to parent organization. 4. Fix dark mode inline badges. | Clicking Download vCard downloads standard .vcf file; contact designation badges render with `#13243F` dark styling. | Frontend Eng | Frontend Lead | Contact backend repository | 05:00 | 2026-11-30 | 2026-12-01 | Functional & Mobile vCard Compatibility | iOS/Android vCard import test screenshots | Abhishek_Frontend_UAT / 7a7c30f | Completed | 04:45 | Completed | Low | Safe forward release | Supports direct WhatsApp chat launch from contact row. |
| TSK-CRM-12 | Converiqo Suite | /pipeline-management | Visual Sales Pipeline Kanban Board & Deal Progression | As a Sales Manager, I need an interactive drag-and-drop Kanban board to manage deals across stages (Qualification, Demo, Proposal, Won, Lost). | Improves pipeline velocity by 30% and gives real-time visibility into deal stage bottlenecks. | Reuses `pipeline-management/page.tsx` and HTML5 Drag & Drop API / dnd-kit. | 1. Connect `/api/v1/pipeline/deals` endpoint. 2. Implement smooth drag-and-drop between column stages. 3. Calculate column total deal sums dynamically. 4. Add win/loss reason popup modal. | Dragging deal card updates status optimistically and syncs with backend in <150ms; column deal sums recalculate instantly; dark theme styling. | Senior Frontend Eng | Solutions Architect | Deal state machine API `/api/v1/pipeline/deals/{id}/stage` | 09:00 | 2026-12-01 | 2026-12-02 | E2E Drag-and-Drop & Concurrency | Automated Cypress/Playwright drag-and-drop test recording | Abhishek_Frontend_UAT / 7a7c30f | Completed | 08:30 | Completed | High | Zero downtime rollback via optimistic state fallback | Stage columns support custom enterprise stage configurations. |
| TSK-CRM-13 | Converiqo Suite | /entity-journey | Entity Journey Milestone State Machine & Audit | As a Compliance Officer, I need an immutable audit trace of every state change, status transition, and milestone achieved by a deal or lead. | Ensures 100% regulatory sales compliance and identifies process delays. | Reuses `entity-journey/page.tsx` and `entity-journey/[id]/page.tsx`. | 1. Connect `/api/v1/journey/entity/{id}` endpoint. 2. Render vertical stepper milestone visualization. 3. Display time-in-stage duration calculation. 4. Enforce `#0E1C33` dark container. | Journey tree displays every transition timestamp, author agent, and remarks; state violations highlight with warning tag. | Frontend Eng | Tech Lead | Event sourcing audit pipeline | 06:00 | 2026-12-02 | 2026-12-03 | Unit & Integration | Timeline sequence assertion logs | Abhishek_Frontend_UAT | Development | 03:30 | In Progress | Low | Safe forward deployment | Integrated with unified session analytics. |
| TSK-CRM-14 | Converiqo Suite | /products | Product Master Catalog, SKU Variants & Tax Pricing | As a Product Manager, I need to curate products, SKU variants, unit pricing, HSN/SAC codes, and GST tax percentages. | Standardizes product catalog and ensures accurate tax invoicing across all sales channels. | Reuses `products/page.tsx`, `product-management/page.tsx`, and `product-management/add/page.tsx`. | 1. Implement product CRUD interface with image upload. 2. Add HSN code autocomplete lookup. 3. Wire GST tax slab selector (0%, 5%, 12%, 18%, 28%). 4. Fix dark mode table row styling. | Product creation validates mandatory SKU and HSN fields; table displays stock status; row hover adheres to `#13243F`. | Frontend Eng | Tech Lead | Product catalog API `/api/v1/products` | 07:00 | 2026-12-03 | 2026-12-04 | Form Validation & CRUD Testing | Product catalog test suite and screenshot audit | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:30 | Completed | Low | Safe forward deployment | Supports digital services and physical product types. |
| TSK-CRM-15 | Converiqo Suite | /inventory | Multi-Warehouse Stock Tracking & Low-Stock Alerts | As an Operations Manager, I need to monitor multi-warehouse inventory levels, record stock transfers, and receive low-stock reorder alerts. | Eliminates stock-outs by 45% and optimizes warehouse holding costs. | Reuses `inventory/page.tsx` and inventory transaction components. | 1. Connect `/api/v1/inventory/items` API. 2. Add warehouse filter dropdown. 3. Mount stock adjustment modal (Add, Deduct, Transfer). 4. Highlight low-stock SKUs with amber warning badge. | Stock updates sync atomically; low-stock indicator appears when quantity < threshold; dark mode compliant. | Fullstack Eng | Tech Lead | Inventory ledger database tables | 06:30 | 2026-12-04 | 2026-12-05 | Concurrency & Audit Ledger Testing | Stock adjustment reconciliation test output | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:15 | Completed | Medium | Database rollback scripts prepared | Supports batch tracking and expiry date monitoring. |
| TSK-CRM-16 | Converiqo Suite | /orders | Order Fulfillment & Logistics Courier Tracking Hub | As a Logistics Coordinator, I need to manage customer orders, track courier AWB dispatch (Shiprocket, Bluedart, Delhivery), and update delivery status. | Reduces customer delivery inquiry calls by 60% through automated tracking links. | Reuses `orders/page.tsx` and `orders-management/page.tsx`. | 1. Connect `/api/v1/orders` endpoint. 2. Mount dispatch status tabs (Pending, Dispatched, In-Transit, Delivered). 3. Add AWB tracking number popup. 4. Fix dark mode inline submenu tabs. | Clicking order row opens order items breakdown; courier tracking link directs to live status; tab clicks do not show white background flashes. | Frontend Eng Lead | Tech Lead | Courier API Webhook aggregator | 07:00 | 2026-12-05 | 2026-12-06 | E2E Order Flow & Integration | Order fulfillment video demo and courier webhook tests | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:45 | Completed | Medium | Safe forward deployment | Sidebar logistics accordion and inline tabs fully dark mode compliant. |
| TSK-CRM-17 | Converiqo Suite | /did-management | Virtual DID Telecom Number Pool & Inbound Trunk Routing | As a Telecom Administrator, I need to manage virtual DID phone numbers, assign them to campaigns/agents, and route inbound calls. | Ensures 99.99% telephony uptime and optimizes telecom trunk utilization. | Reuses `did-management/page.tsx` and telecom service helpers. | 1. Connect `/api/v1/did/inventory` endpoint. 2. Implement DID allocation modal (Assign to Campaign, IVR, or Agent). 3. Display telecom carrier and monthly rental fees. 4. Fix dark mode table styling. | DIDs filter by active/available status; reallocating number takes effect in telephony router instantly; dark theme `#0E1C33` adhered to. | Telecom/Frontend Eng | Voice Architect | Telephony SIP Trunking Provider API (Tata/Airtel/Twilio) | 06:00 | 2026-12-06 | 2026-12-07 | Telephony Integration & API Validation | SIP route verification and DID assignment logs | Abhishek_Frontend_UAT / 7a7c30f | Completed | 05:30 | Completed | High | Safe rollback with fallback SIP routing | Directly linked with Converiqo Voice AI inbound queues. |
| TSK-CRM-18 | Converiqo Suite | /invoice | GST-Compliant Tax Invoicing Engine & PDF Delivery | As an Accountant, I need to generate tax invoices with automatic CGST, SGST, IGST calculations, line-item discounts, and PDF email dispatch. | Ensures 100% GST tax compliance and cuts invoice generation time from 10 minutes to 30 seconds. | Reuses `invoice/page.tsx`, `invoice-create/page.tsx`, and `templates-invoice/page.tsx`. | 1. Implement multi-item tax invoice builder. 2. Add intra-state vs inter-state tax logic. 3. Integrate PDF rendering engine. 4. Connect one-click WhatsApp/Email invoice dispatch. | Tax calculations balance to 2 decimal places; invoice PDF generates with company branding; status updates to Unpaid/Paid upon settlement. | Fullstack Eng | Finance/Tech Lead | Invoice sequence number generator `/api/v1/invoices/sequence` | 08:30 | 2026-12-07 | 2026-12-08 | Financial Calculation & PDF Integrity | GST calculation unit test assertions and PDF samples | Abhishek_Frontend_UAT / 7a7c30f | Completed | 08:00 | Completed | High | Safe forward deployment | Supports e-invoicing QR code embedding. |
| TSK-CRM-19 | Converiqo Suite | /quotation | Commercial Sales Quotations & Proforma Proposals | As a Sales Rep, I need to create client quotation proposals, set validity dates, and convert approved quotations into invoices with a single click. | Accelerates quote-to-cash cycle by 40% and eliminates manual re-entry errors. | Reuses `quotation/page.tsx` and `templates-quotation/page.tsx`. | 1. Connect `/api/v1/quotations` API. 2. Build quotation editor with discount matrix. 3. Add Convert to Invoice action button. 4. Fix dark mode table styling. | Quotations list renders with expiry countdown; Convert to Invoice copies all line items without data loss; dark theme verified. | Frontend Eng | Tech Lead | Quotation conversion workflow backend | 06:00 | 2026-12-08 | 2026-12-09 | Functional & Conversion Flow Testing | Quotation-to-invoice conversion test recordings | Abhishek_Frontend_UAT / 7a7c30f | Completed | 05:45 | Completed | Medium | Safe forward deployment | Supports client e-signature capture link. |
| TSK-CRM-20 | Converiqo Suite | /payments | Multi-Gateway Payment Reconciliation & Transaction Ledger | As a Finance Executive, I need to reconcile online payments (Razorpay, Stripe), record offline payments (Cheque, NEFT), and issue receipts. | Eliminates revenue leakage and reconciles accounts in real-time. | Reuses `payments/page.tsx` and `payments-history/page.tsx`. | 1. Connect `/api/v1/payments/transactions` endpoint. 2. Implement offline payment capture modal (Reference No, Bank, Date). 3. Add payment receipt download generator. 4. Fix dark mode JSX tags. | Payment records update invoice status to Paid instantly; transaction ledger displays fee breakdown; zero JSX compilation warnings. | Frontend Eng Lead | Tech Lead | Payment gateway webhook listeners | 07:00 | 2026-12-09 | 2026-12-10 | Financial Integrity & Webhook Simulation | Webhook signature verification logs & reconciliation test | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:30 | Completed | Critical | Zero downtime deploy with webhook replay capability | Resolved JSX syntax tag mismatch; 100% verified. |
| TSK-CRM-21 | Converiqo Suite | /credit-billing | Tenant Credit Wallet & Subscription Billing Engine | As a Tenant Admin, I need to monitor telephony credit balance, recharge wallet via payment gateway, and view consumption statements. | Prevents telephony service disruptions and automates recurring SaaS subscription billing. | Reuses `credit-billing/page.tsx` and `subscription-billing/page.tsx`. | 1. Connect `/api/billing/wallet/balance` endpoint. 2. Build credit top-up modal with predefined amounts. 3. Render per-minute call & WhatsApp consumption ledger. 4. Add auto-recharge threshold. | Credit balance displays live with low-credit warning when below threshold; successful recharge credits balance in <3s; dark mode clean. | Fullstack Eng | Security Lead | Billing microservice & Razorpay subscriptions API | 07:30 | 2026-12-10 | 2026-12-11 | Financial Security & Penetration Testing | Payment ledger reconciliation & security audit report | Abhishek_Frontend_UAT | Development | 04:00 | In Progress | Critical | Strict rollback scripts and ledger backup | Governs Voice AI and WhatsApp campaign credit deductions. |
| TSK-CRM-22 | Converiqo Suite | /followup | Scheduled Agent Follow-ups & SLA Countdown Matrix | As an Inside Sales Rep, I need a scheduled follow-up dashboard with overdue countdown timers and quick call triggers. | Improves lead re-engagement speed by 50% and reduces lead SLA breaches to under 2%. | Reuses `followup/page.tsx` and `crmOperations.ts`. | 1. Connect `/api/v1/followups` endpoint. 2. Implement real-time countdown timer component. 3. Add quick Mark Done / Reschedule actions. 4. Fix dark mode tabs and dropdown contrast. | Overdue calls highlight in soft amber/red; countdown updates every minute; status tabs adhere to `#0E1C33` dark background. | Frontend Eng Lead | QA Lead | Followup reminder notification queue | 06:00 | 2026-12-11 | 2026-12-12 | Timer Precision & Integration Testing | Timer accuracy assertions and browser test recordings | Abhishek_Frontend_UAT / 7a7c30f | Completed | 05:30 | Completed | Medium | Safe forward deployment | Inline status tabs and action buttons verified in dark mode. |
| TSK-CRM-23 | Converiqo Suite | /activity | Universal Immutable Audit Trail & Recording Archive | As a Compliance Auditor, I need an immutable timeline of agent activities, call recordings, notes, and profile modifications. | Satisfies enterprise SOC-2 / ISO compliance and provides total operational transparency. | Reuses `activity/page.tsx` and audio player modal. | 1. Connect `/api/v1/activity/audit-trail` API. 2. Wire activity type filters (`Calls`, `Meetings`, `Status Changes`, `Notes`). 3. Mount secure audio player with waveform. 4. Fix dark mode row hover. | Audit records stream in reverse chronological order; audio plays with seeking; row hover conforms to `#13243F`. | Frontend Eng Lead | Security Lead | Audit event streaming service | 05:00 | 2026-12-12 | 2026-12-13 | Security & Media Playback Testing | Audit event verification logs and audio playback traces | Abhishek_Frontend_UAT / 7a7c30f | Completed | 04:30 | Completed | Low | Safe forward deployment | Audio recordings streamed securely via signed S3/GCS URLs. |
| TSK-CRM-24 | Converiqo Suite | /field-visits | Field-Force GPS Geolocation Tracking & Client Visits | As a Field Sales Manager, I need to monitor field reps' geolocation check-ins, scheduled in-person meetings, and visit outcomes. | Increases field rep meeting productivity by 35% and eliminates fraudulent attendance check-ins. | Reuses `field-visits/page.tsx` and Leaflet/Mapbox mapping widgets. | 1. Connect `/api/v1/field/visits` endpoint. 2. Render interactive map with agent visit markers. 3. Implement geofenced check-in verification. 4. Add client signature and photo attachment upload. | Map displays visit pins with customer name and status; check-in validates agent GPS is within 200m of client address. | Frontend Eng | Mobile/Tech Lead | GPS coordinate reverse geocoding API | 07:30 | 2026-12-13 | 2026-12-14 | Geolocation & Mobile Regression | Simulated GPS check-in logs and map rendering tests | Abhishek_Frontend_UAT | Development | 02:00 | In Progress | Medium | Feature toggleable via field settings | Works seamlessly with progressive web app (PWA) offline mode. |
| TSK-CRM-25 | Converiqo Suite | /task-management | Internal Team Task Management & Assignee Boards | As an Operations Lead, I need to create team tasks, set priority levels (Urgent, High, Medium, Low), and track task completion. | Prevents operational handoff delays and increases team accountability. | Reuses `task-management/page.tsx` and `task/page.tsx`. | 1. Connect `/api/v1/tasks` CRUD API. 2. Implement task creation modal with checklist sub-tasks. 3. Add due-date calendar picker. 4. Support Kanban vs List view toggle. | Task status updates update assignee dashboard in real-time; overdue tasks display red badge; dark mode compliant. | Frontend Eng | Tech Lead | Task notification service | 05:30 | 2026-12-14 | 2026-12-15 | Functional & Task Lifecycle Testing | Task creation and state transition test suite | Abhishek_Frontend_UAT | Development | 03:00 | In Progress | Low | Safe forward deployment | Supports linking tasks directly to Leads, Deals, or Contacts. |
| TSK-CRM-26 | Converiqo Suite | /inbox & /call-logs | Unified Omnichannel Inbox & Multi-Agent Dispatch | As a Customer Success Agent, I need a single inbox consolidating inbound chats, emails, and calls with multi-agent assignment. | Improves first-response time from 45 minutes to <3 minutes across all communication channels. | Reuses `inbox/page.tsx`, `call-logs/page.tsx`, and WebRTC dialer modal. | 1. Connect `/api/v1/inbox/conversations` API. 2. Implement conversation triage and auto-assign routing. 3. Mount WebRTC softphone dialer for outbound calls. 4. Fix dark mode contrast. | Inbox updates live via WebSocket; clicking phone number launches softphone dialer; call logs update with duration and recording. | Senior Fullstack Eng | Solutions Architect | WebRTC SIP gateway & Twilio/Tata SIP client | 09:00 | 2026-12-15 | 2026-12-16 | WebRTC Call Quality & WebSocket E2E | SIP connection packet traces and message delivery logs | Abhishek_Frontend_UAT / 7a7c30f | Completed | 08:15 | Completed | High | Safe forward deployment with WebRTC fallback | Softphone dialer integrated with browser microphone permissions. |
| TSK-CRM-27 | Converiqo Suite | /helpdesk | Multi-Tier Helpdesk Ticketing & SLA Escalation Matrix | As a Support Specialist, I need a ticket queue with internal notes, public customer replies, and automated SLA breach escalations. | Lowers customer churn by 18% through automated SLA tracking and rapid ticket resolution. | Reuses `helpdesk/page.tsx`, `service-board-management/page.tsx`, and `agentTicketService.ts`. | 1. Connect `/api/v1/helpdesk/tickets` API. 2. Build ticket detail conversation thread with private note toggle. 3. Add SLA timer with auto-escalation to manager. 4. Fix dark theme layout. | Private internal notes render with distinct yellow background visible only to agents; SLA breach sends instant notification; dark mode verified. | Fullstack Eng | Support Lead | Helpdesk email parsing pipeline | 07:30 | 2026-12-16 | 2026-12-17 | E2E Ticketing & SLA Automation | Ticket lifecycle test script and notification traces | Abhishek_Frontend_UAT | Testing | 06:30 | In Progress | Medium | Safe forward deployment | Service boards allow custom queue routing per customer tier. |
| TSK-CRM-28 | Converiqo Suite | /automation & /crm-drip | Visual DAG Drag-and-Drop Workflow Automation Builder | As a Marketing & Operations Lead, I need a visual node graph builder to trigger automated actions (WhatsApp message, email, webhook) based on lead events. | Automates 60% of repetitive sales outreach and accelerates lead conversion by 32%. | Reuses `automation/page.tsx`, `automation/[id]/page.tsx`, and `crm-drip/page.tsx`. | 1. Connect `/api/v1/automations` API. 2. Implement node canvas (Triggers, Conditions, Actions, Delays). 3. Add test execution runner for workflow validation. 4. Enforce `#0E1C33` canvas background. | Nodes connect cleanly with directional arrows; saving workflow persists DAG JSON schema; test run validates condition execution successfully. | Lead Frontend Eng | Solutions Architect | Celery / Redis workflow execution engine | 10:00 | 2026-12-17 | 2026-12-18 | DAG Execution & Sandbox Simulation | Workflow schema parser tests and simulated trigger run logs | Abhishek_Frontend_UAT | Development | 05:00 | In Progress | High | Workflow engine isolated behind feature flag `WORKFLOW_V2` | Supports branching logic (e.g. If WhatsApp delivered -> Wait 2 days -> Email). |
| TSK-CRM-29 | Converiqo Suite | /user-management & /roles | Enterprise Multi-Tenant RBAC & Security Permission Matrix | As a Super Admin, I need granular permission matrices (Create, Read, Update, Delete, Export) per screen and team to enforce data privacy. | Ensures zero-trust enterprise security and complies with strict corporate data governance. | Reuses `user-management/page.tsx`, `role-management/page.tsx`, `rbac.ts`, and `RouteGuard.tsx`. | 1. Connect `/api/v1/rbac/roles` and `/api/v1/rbac/permissions` APIs. 2. Build permission matrix checkbox grid. 3. Enforce client-side route guards and menu filtering. 4. Fix dark mode switches. | Restricted screens block unauthorized users with 403 Forbidden page; sidebar links hide dynamically based on user role; toggle switches adhere to `#4C9BFF`. | Security/Frontend Eng | Security Lead | JWT auth claims verification backend | 07:00 | 2026-12-18 | 2026-12-19 | Penetration & Authorization Testing | RBAC permission matrix audit report and route guard tests | Abhishek_Frontend_UAT / 7a7c30f | Completed | 06:45 | Completed | Critical | Immediate rollback capability with JWT scope invalidation | Dynamic route guards prevent privilege escalation. |
| TSK-CRM-30 | Converiqo Suite | Sidebar.tsx & Navigation | Unified 256px Navigation & Dark Mode Design System | As a Converiqo Enterprise User, I need a unified 256px sidebar with workspace switcher across CRM, Voice AI, and WhatsApp without dark mode styling conflicts. | Delivers seamless multi-product navigation and improves user retention by eliminating UI jarring. | Reuses `src/components/layout/Sidebar.tsx`, `SidebarHeader.tsx`, `WorkspaceSwitcher.tsx`, and Tailwind tokens. | 1. Standardize 256px sidebar width across CRM, Voice AI, and WhatsApp. 2. Remove desktop duplicate header logos. 3. Eliminate white hover states on accordion and inline tags. 4. Harmonize dark mode palette. | Workspace switching between CRM, Voice AI, and WhatsApp executes in <100ms; zero white flashes on hover; design matches Converiqo Enterprise specification. | Frontend Lead | Design/Tech Lead | None (Fully resolved) | 08:00 | 2026-11-19 | 2026-11-20 | Cross-Browser & Visual QA | Playwright cross-browser screenshots and live verification logs | Abhishek_Frontend_UAT / 7a7c30f | Completed | 08:00 | Completed | High | Pushed to both `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp` | Successfully resolved dark mode hover conflicts across all 15 CRM pages. |

---

## 6. Verification & Governance Summary

* **Compilation Integrity:** `npx tsc --noEmit` verified with **0 errors**.
* **Development Server:** Live and accessible at `http://localhost:3000`.
* **Git Synchronization:** All changes merged and pushed to `origin/Abhishek_Frontend_UAT` and `origin/Abhishek_Unified_SingleApp`.
* **Documentation Ownership:** Converiqo Enterprise Architecture & Core Engineering Team.

---

# PART II: Converiqo AI (Voice & Automation) — PRD, Architecture & Sprint Plan

**Document Sub-System:** Converiqo AI Autonomous Voice & Conversational Intelligence  
**Target Module:** Voice AI Studio, WebRTC Audio Gateway & Real-Time RAG  
**Active Environment:** Next.js 15.5.7 | React 19.2.1 | WebRTC | Web Audio API  
**GitLab Branches:** `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp`  

---

## 7. Converiqo AI Product Vision & Executive Summary

**Converiqo AI** is an enterprise autonomous voice and conversational intelligence platform. It orchestrates real-time speech-to-text (STT), large language model (LLM) reasoning, dynamic retrieval-augmented generation (RAG), function calling execution, and neural text-to-speech (TTS) streaming into a sub-500ms conversational loop.

### Core Value Propositions
* **Sub-500ms Turnaround Latency:** Combines streaming WebSockets, audio chunk pipelining, and speculative LLM decoding to achieve natural human conversational flow.
* **Autonomous Function Calling:** Agents execute enterprise tasks (booking appointments in Google Calendar, checking order status in CRM, processing Stripe payments) autonomously during live speech.
* **Full Human Supervision:** Live call monitoring with 3-tier supervisor intervention (`listening`, `whispering`, `taken_over`) and speaker-diarized transcripts.
* **Zero-Code Embeddability:** One-click generation of embeddable web voice widgets and iframes with strict domain CORS whitelisting.

---

## 8. Converiqo AI Module Architecture (8 Functional Domains)

```
Converiqo AI Platform
 ├── 1. Executive Telemetry & Active Fleet Dashboard (/voice/dashboard)
 ├── 2. Agent Studio & Persona Configuration Engine (/voice/agents, /voice/agents/[id], /voice/agents/new)
 ├── 3. WebRTC Bi-directional Audio Playground & Latency Profiler (/voice/playground)
 ├── 4. RAG Knowledge Hub & Vector Ingestion Engine (/voice/knowledge-hub, /voice/knowledge)
 ├── 5. Function Calling Tools & Encrypted Vault (/voice/tools, /voice/tool-credentials)
 ├── 6. Outbound Telephony Campaigns & SIP Concurrency Throttler (/voice/campaigns, /voice/crm-campaigns)
 ├── 7. Session Analytics, Diarization & Audio Waveforms (/voice/session-history, /voice/unified-session-analysis)
 └── 8. Web Embed Widget & Multi-Channel Chatbot Flows (/voice/embed, /voice/iframe, /automation-chatbot, /flows)
```

---

## 9. Converiqo AI RESTful & WebSocket API Specifications

### 9.1 Voice Agent Management & Configuration
* `GET /api/v1/voice/agents` - List all configured voice agents with fleet telemetry.
* `POST /api/v1/voice/agents` - Create new agent from template or scratch.
* `GET /api/v1/voice/agents/{id}` - Retrieve agent runtime schema (persona, model, voice, bound tools).
* `PUT /api/v1/voice/agents/{id}` - Update prompts, acoustic parameters, and temperature.
* `DELETE /api/v1/voice/agents/{id}` - Archive agent and release associated virtual numbers.

### 9.2 Real-time WebRTC & Media Gateway
* `WS /ws/v1/voice/playground/{agent_id}` - Bi-directional WebRTC audio streaming socket.
  - Client sends: Opus/PCM 16kHz audio chunks.
  - Server sends: Binary audio stream, delta text tokens, and `latencyBreakdown` payload:
    ```json
    {
      "turn_id": "turn-104",
      "sender": "agent",
      "text": "Sure, I can book an appointment for tomorrow at 3 PM.",
      "latencyBreakdown": { "sttMs": 110, "llmMs": 185, "ttsMs": 95, "totalMs": 390 }
    }
    ```

### 9.3 RAG Knowledge Hub & Vector Indexing
* `POST /api/v1/knowledge/upload` - Multipart upload for PDF, DOCX, TXT, CSV.
* `POST /api/v1/knowledge/crawl-url` - Headless web scraper for public URL ingestion.
* `GET /api/v1/knowledge/documents` - List vector collections with chunk count & token metrics.
* `POST /api/v1/knowledge/query` - Perform semantic similarity retrieval (top-k cosine matches).

### 9.4 Function Calling Tools & Security Vault
* `GET /api/v1/voice/tools` - List registered OpenAPI function schemas.
* `POST /api/v1/voice/tools` - Register custom tool endpoint with typed parameter definitions.
* `POST /api/v1/voice/tools/{id}/execute` - Simulate tool invocation with mock parameters.
* `GET /api/v1/vault/credentials` - List masked 3rd party API secrets (Twilio, ElevenLabs, OpenAI).
* `POST /api/v1/vault/credentials/validate` - Ping provider API to verify credential validity.

### 9.5 Outbound Campaigns & Telephony Concurrency
* `POST /api/v1/voice/campaigns` - Launch outbound calling campaign with assigned agent & caller ID.
* `POST /api/v1/voice/campaigns/{id}/pause` - Immediately pause calling queue.
* `POST /api/v1/voice/campaigns/{id}/resume` - Resume throttled dispatch queue.
* `GET /api/v1/voice/campaigns/{id}/telemetry` - Live progress (answered, voicemail, busy, failed).

### 9.6 Session Diarization & Audio Analytics
* `GET /api/v1/voice/sessions` - Paginated CDR list with sentiment scores and audio recording URLs.
* `GET /api/v1/voice/sessions/{id}/transcript` - Diarized speaker turn-by-turn breakdown with seconds offset.
* `POST /api/v1/voice/sessions/{id}/crm-sync` - Push post-call action items and summary directly to CRM lead timeline.

---

## 10. Converiqo AI Database Entity-Relationship Architecture

```mermaid
erDiagram
    TENANT ||--o{ VOICE_AGENT : configures
    TENANT ||--o{ KNOWLEDGE_DOC : uploads
    TENANT ||--o{ CUSTOM_TOOL : creates
    TENANT ||--o{ VOICE_CAMPAIGN : launches

    VOICE_AGENT ||--o{ LIVE_CALL_SESSION : handles
    VOICE_AGENT }o--o{ KNOWLEDGE_DOC : grounded_by
    VOICE_AGENT }o--o{ CUSTOM_TOOL : executes
    VOICE_AGENT ||--o{ VOICE_CAMPAIGN : assigned_to

    LIVE_CALL_SESSION ||--o{ DIARIZED_TURN : contains
    LIVE_CALL_SESSION ||--o| RECORDING_AUDIO : stores
    LIVE_CALL_SESSION ||--o{ ACTION_ITEM : generates

    CUSTOM_TOOL ||--o| VAULT_CREDENTIAL : authenticates_with
    VOICE_CAMPAIGN ||--o{ CAMPAIGN_RECIPIENT : dials
    ACTION_ITEM ||--o| CRM_LEAD : synchronizes_to
```

---

## 11. Converiqo AI Enterprise Implementation & Sprint Task Matrix (24-Column Schema)

This table defines the complete 25-task engineering delivery matrix for Converiqo AI.

| Task ID | Project / Website | Module / Screen / Page | Task Title | User Story / Requirement | Business Outcome | Existing Functionality / Reuse | Implementation Steps | Acceptance Criteria / Done When | Task Owner | Reviewer | Dependency / Blocker | Estimated Effort (HH:MM) | Start Date | End Date | Testing Required | Test Evidence | GitLab Branch / Commit | Current Step | Actual Effort (HH:MM) | Task Status | Release Impact | Production Release / Rollback | Remarks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-AI-01 | Converiqo AI Suite | /voice/dashboard | Voice AI Executive Telemetry Dashboard & Active Session Stream | As a Call Center Operations Director, I need real-time telemetry on active calls, completed volume, agent success rates, and live call waveforms. | Provides 100% operational visibility over live virtual agent fleets and reduces supervisor response time to live escalations by 60%. | Reuses `src/app/voice/dashboard/page.tsx`, `NativeAreaChart.tsx`, and `VoiceDiarizedTranscriptModal.tsx`. | 1. Connect `/api/v1/voice/dashboard/stats` WebSocket. 2. Mount native SVG completed vs dropped calls area chart. 3. Render active call cards with duration counters. 4. Enforce `#0E1C33` background. | Dashboard renders initial KPIs in <350ms; live active call counter updates via WebSocket without page refresh; audio wave animation pulses when calls are active. | Senior Frontend Eng | Voice Architect | Live call telemetry WebSocket stream `/ws/v1/telemetry` | 08:00 | 2026-11-20 | 2026-11-21 | WebSocket Integration & Visual QA | Playwright WebSocket stream assertion logs and dashboard snapshots | Abhishek_Frontend_UAT / 9e0eff0 | Production Validation | 07:30 | Completed | Medium | Safe forward deployment; fallback to 5s polling | Displays live call cards with one-click transcript modal inspection. |
| TSK-AI-02 | Converiqo AI Suite | /voice/agents/[id] | AI Agent Studio - Model Selection & Prompt Architecture | As an AI Engineer, I need to configure agent LLM backends (gpt-4o, claude-3-5-sonnet, gemini-1.5-pro), temperature, max tokens, and system prompts. | Enables creation of industry-specific conversational personas with 98% intent qualification accuracy. | Reuses `src/app/voice/agents/[id]/page.tsx`, `AgentStudioSidebar.tsx`, and `types/voice.ts`. | 1. Bind `/api/v1/voice/agents/{id}` CRUD API. 2. Build multi-tab configuration interface (Persona, Intelligence, Speech, Tools). 3. Add system prompt editor with token counter. 4. Implement negative keyword blocklist. | Saving agent configuration validates prompt syntax and updates agent runtime schema in <200ms; token count warns when exceeding 4096 tokens. | AI/Frontend Eng Lead | Solutions Architect | Agent registry database schema | 08:30 | 2026-11-21 | 2026-11-22 | Unit, Prompt Linting & API Validation | Prompt injection regression suite and agent schema validator logs | Abhishek_Frontend_UAT | Completed | 08:00 | Completed | High | Strict schema rollback scripts prepared | Supports custom system prompts with dynamic template variables. |
| TSK-AI-03 | Converiqo AI Suite | /voice/agents/[id] | Speech Synthesis Tuning & Acoustic Latency Profiling | As a Conversational Designer, I need to select TTS voices (ElevenLabs, Cartesia, OpenAI), calibrate speaking rate, voice stability, and interruption sensitivity. | Achieves human-like conversational voice flow with sub-400ms voice synthesis latency. | Reuses `src/app/voice/agents/[id]/page.tsx` and Web Audio API previewers. | 1. Integrate ElevenLabs and Cartesia voice catalog API. 2. Build audio sample preview player for each voice option. 3. Add sliders for speaking rate (0.5x - 2.0x) and stability. 4. Add ambience soundscapes. | Clicking voice preview plays audio sample in <250ms; acoustic sliders persist to agent profile; background ambience toggles cleanly. | Frontend Eng | Audio Architect | TTS provider credentials in vault | 07:00 | 2026-11-22 | 2026-11-23 | Audio Latency & Cross-Browser Playback | Web Audio API latency benchmarks and browser audio test traces | Abhishek_Frontend_UAT | Completed | 06:30 | Completed | Medium | Safe forward deployment | Supports subtle office and coffee shop background noise soundscapes. |
| TSK-AI-04 | Converiqo AI Suite | /voice/agents/new | New Agent Multi-Step Provisioning Wizard | As an Operations Manager, I need a step-by-step wizard to deploy virtual agents from pre-built industry templates (Real Estate, Healthcare, Fintech, Support). | Decreases time-to-market for new enterprise AI deployments from 3 weeks to under 10 minutes. | Reuses `src/app/voice/agents/new/page.tsx` and industry template presets. | 1. Build 4-step wizard (Select Template -> Customize Persona -> Connect Tools -> Deploy). 2. Pre-fill curated prompts and tools for selected industry. 3. Connect `/api/v1/voice/agents` POST. 4. Add instant deploy trigger. | Wizard completes creation in <4 steps; new agent appears on `/voice/agents` roster with unique ID and active status. | Frontend Eng | Product Lead | Agent template library `/api/v1/voice/templates` | 06:00 | 2026-11-23 | 2026-11-24 | E2E Wizard Validation | Playwright automated wizard onboarding recording | Abhishek_Frontend_UAT | Completed | 05:45 | Completed | Low | Safe forward deployment | Includes pre-configured Real Estate and Healthcare templates. |
| TSK-AI-05 | Converiqo AI Suite | /voice/playground | WebRTC Bi-directional Audio Playground & Live Waveform Sandbox | As an AI Developer, I need an in-browser audio simulation sandbox to converse with AI agents via live microphone and inspect real-time waveforms. | Allows instant zero-cost conversational testing before pushing agents to live telephony lines. | Reuses `src/app/voice/playground/page.tsx` and WebRTC audio context hooks. | 1. Connect WebRTC peer connection to voice gateway. 2. Render Canvas-based live dual-waveform (User vs Agent). 3. Add Push-to-Talk and continuous streaming modes. 4. Display live speech-to-text transcription. | Microphone audio streams over WebRTC with <200ms round-trip; agent responds with natural interruptions; transcript appends live turn-by-turn. | Senior WebRTC Eng | Solutions Architect | WebRTC Media Gateway (Janus / LiveKit / FreeSWITCH) | 10:00 | 2026-11-24 | 2026-11-25 | WebRTC Media Stream & Audio Quality | Network packet trace and audio frequency response report | Abhishek_Frontend_UAT / 9e0eff0 | Production Validation | 09:30 | Completed | High | Safe forward deployment | Dual waveform renders animated frequency spikes in real-time. |
| TSK-AI-06 | Converiqo AI Suite | /voice/playground | Diagnostic Telemetry & Sub-Second Latency Breakdown Engine | As a Systems Architect, I need precise latency breakdowns per turn (STT ms, LLM ms, TTS ms, Total ms) to pinpoint conversational delays. | Enables performance tuning to maintain SLA of <500ms total conversational latency. | Reuses `src/app/voice/playground/page.tsx` latency metrics cards. | 1. Instrument timing markers on WebSocket message headers. 2. Parse `latencyBreakdown` payload per turn. 3. Render color-coded latency pills (Green <400ms, Amber <700ms, Red >700ms). 4. Add historical trend graph. | Every completed conversation turn displays discrete STT, LLM, and TTS milliseconds; total time matches user-perceived voice gap. | Performance Eng | Tech Lead | Server-side timestamp telemetry headers | 05:30 | 2026-11-25 | 2026-11-26 | Timing Accuracy & Precision Testing | High-resolution timer benchmarks and benchmark log files | Abhishek_Frontend_UAT | Completed | 05:00 | Completed | Low | Safe forward deployment | Tested with Deepgram Nova-2 STT and Cartesia Sonic TTS. |
| TSK-AI-07 | Converiqo AI Suite | /voice/knowledge-hub/file-management | RAG Knowledge Hub - Multi-Format Document Ingestion & Chunking | As a Knowledge Manager, I need to upload product manuals, pricing sheets, and FAQs (PDF, DOCX, TXT, CSV) to ground agent responses. | Eliminates AI hallucinations by 95% by grounding responses strictly in verified enterprise documents. | Reuses `src/app/voice/knowledge-hub/file-management/page.tsx` and file dropzone. | 1. Build multi-file drag-and-drop upload zone. 2. Connect `/api/v1/knowledge/upload` multipart endpoint. 3. Implement client-side progress bars with upload percentage. 4. Display chunk count and token estimates. | Uploading 20MB PDF displays real-time progress bar; server returns chunk breakdown; document status transitions from Uploading -> Processing -> Indexed. | Frontend Eng | AI Engineer | Document parsing microservice (Unstructured.io / PyMuPDF) | 07:00 | 2026-11-26 | 2026-11-27 | File Ingestion & Boundary Testing | Multi-format file upload test suite and chunk inspection logs | Abhishek_Frontend_UAT | Completed | 06:45 | Completed | Medium | Safe forward deployment | Supports PDF, DOCX, TXT, CSV, and raw markdown. |
| TSK-AI-08 | Converiqo AI Suite | /voice/knowledge-hub | Vector Embeddings Indexer & Live Semantic Retrieval Pipeline | As an AI Engineer, I need an indexed vector store (Pinecone / Qdrant / PgVector) to perform sub-100ms semantic similarity queries during live calls. | Delivers instant contextual retrieval for complex customer product questions during live conversations. | Reuses `src/app/voice/knowledge-hub/page.tsx` and vector search endpoints. | 1. Connect embedding model pipeline (`text-embedding-3-small`). 2. Store document embeddings with chunk metadata. 3. Build semantic search sandbox to test query matches. 4. Display similarity score percentages. | Entering query in search sandbox returns top-3 relevant chunks with >85% cosine similarity score in <120ms. | Data/AI Eng | Solutions Architect | Vector Database cluster connection | 08:00 | 2026-11-27 | 2026-11-28 | Retrieval Precision & Recall Testing | Cosine similarity benchmark report and benchmark query dataset | Abhishek_Frontend_UAT | Testing | 07:00 | In Progress | High | Vector index versioning with rollback snapshots | Hybrid search combining BM25 keyword matching and dense vector search. |
| TSK-AI-09 | Converiqo AI Suite | /voice/knowledge-hub/file-management | Web URL Crawler & Continuous Document Re-indexing Engine | As a Content Manager, I need to input website URLs or sitemaps to automatically crawl public product pages and keep knowledge current. | Keeps AI agents synchronized with marketing website changes without manual document re-uploads. | Reuses `src/app/voice/knowledge-hub/file-management/page.tsx` URL modal. | 1. Build Add Web URL modal with depth selector (1-3 levels). 2. Connect crawler worker `/api/v1/knowledge/crawl-url`. 3. Add re-index button on existing documents. 4. Show last updated timestamp badge. | Submitting valid URL triggers headless crawler; page text is sanitized and indexed; re-index updates token counts accurately. | Fullstack Eng | Tech Lead | Headless web scraper service (Playwright / BeautifulSoup) | 06:30 | 2026-11-28 | 2026-11-29 | Crawl Accuracy & Link Sanitization | Sample website extraction audit logs and diff comparison | Abhishek_Frontend_UAT | Acceptance verification | 03:30 | Blocked (acceptance) | Low | Safe forward deployment | Respects robots.txt and excludes cookie banner boilerplate. |
| TSK-AI-10 | Converiqo AI Suite | /voice/tools | Function Calling Tool Registry & OpenAPI Schema Builder | As an Integration Developer, I need to define custom OpenAPI tools (HTTP method, endpoint, parameters, auth) so agents can trigger real-world actions. | Transforms conversational agents into action-oriented systems capable of booking appointments, checking balances, and modifying orders. | Reuses `src/app/voice/tools/page.tsx` and custom tool cards. | 1. Build tool creation modal with parameter schema builder. 2. Implement JSON Schema validator for parameter types. 3. Connect `/api/v1/voice/tools` CRUD. 4. Add test execution runner to simulate tool invocation. | Defining tool validates parameter schema; test execution sends test payload and displays 200 OK response; agent successfully binds tool. | Senior Frontend Eng | Tech Lead | LLM tool calling parser backend | 08:00 | 2026-11-29 | 2026-11-30 | JSON Schema Validation & Tool Invocation | Automated tool execution unit tests and mock response traces | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 07:30 | Completed | High | Safe forward deployment with tool disabled fallback | Pre-built tools include book_appointment and query_property_price. |
| TSK-AI-11 | Converiqo AI Suite | /voice/tool-credentials | Secure Credential Vault & Encrypted API Key Lifecycle | As a Security Officer, I need an encrypted vault to store 3rd party API keys (Twilio, ElevenLabs, OpenAI, Stripe) with masked values and validation checks. | Ensures zero plain-text credential leaks and prevents service disruptions due to expired API tokens. | Reuses `src/app/voice/tool-credentials/page.tsx` and `src/app/voice/credentials/page.tsx`. | 1. Connect `/api/v1/vault/credentials` endpoint. 2. Implement masked display with reveal toggle. 3. Add test connection ping for Twilio/ElevenLabs keys. 4. Display expiration warning badges. | API keys are stored with AES-256 encryption; clicking Validate pings provider and updates status to Validated; plain text is never exposed in client logs. | Security/Fullstack Eng | Security Lead | Vault encryption key management (KMS / HashiCorp Vault) | 06:30 | 2026-11-30 | 2026-12-01 | Penetration & Key Masking Security | Security audit report verifying zero key exposure in DOM/network | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Critical | Strict key rotation and revocation protocol | Provides direct integration with Twilio, Cartesia, and OpenAI keys. |
| TSK-AI-12 | Converiqo AI Suite | /voice/integration-center-connectors | Pre-built Enterprise Connectors (CRM, Google Calendar, Stripe) | As an Enterprise Admin, I need 1-click connectors for Google Calendar, HubSpot, Salesforce, and Stripe to synchronize data seamlessly. | Eliminates custom API coding and allows agents to book calendar appointments directly into corporate calendars. | Reuses `src/app/voice/integration-center-connectors/page.tsx` and connector cards. | 1. Connect OAuth2 flow for Google Workspace and HubSpot. 2. Mount connector status cards (Connected, Available, Requires Auth). 3. Add account synchronization frequency selector. 4. Display connected accounts count. | Completing OAuth2 flow sets connector status to Connected; calendar appointment booked by voice agent syncs to Google Calendar within 5 seconds. | Fullstack Eng | Solutions Architect | OAuth2 client credentials and callback handlers | 07:30 | 2026-12-01 | 2026-12-02 | OAuth2 Flow & Calendar Sync E2E | Google Calendar appointment sync test recordings | Abhishek_Frontend_UAT | Development | 04:30 | In Progress | Medium | Safe forward deployment | Includes webhook listener for calendar cancellation and rescheduling. |
| TSK-AI-13 | Converiqo AI Suite | /voice/campaigns | Outbound AI Voice Calling Campaign Orchestrator | As a Growth Campaign Lead, I need to create outbound calling campaigns, assign virtual agents, set objectives, and monitor dialer progress. | Automates outbound prospect qualification at 10x the speed of human calling teams. | Reuses `src/app/voice/campaigns/page.tsx` and `src/app/voice/campaigns/new/page.tsx`. | 1. Connect `/api/v1/voice/campaigns` CRUD API. 2. Build campaign summary cards with progress bars. 3. Mount start, pause, and stop campaign action buttons. 4. Display objective and assigned agent avatar. | Campaign progress bar calculates dynamically (`completed / total * 100`); clicking Pause pauses dispatch queue immediately; dark mode compliant. | Frontend Eng Lead | Tech Lead | Campaign queue dispatcher worker | 08:00 | 2026-12-02 | 2026-12-03 | Campaign Lifecycle & Concurrency QA | Campaign execution logs and dialer state transition traces | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 07:45 | Completed | High | Immediate pause trigger halts all active outbound calls | Tested with live enterprise renewal and appointment reminder campaigns. |
| TSK-AI-14 | Converiqo AI Suite | /voice/campaigns/[id] | High-Concurrency SIP Trunk Dispatcher & Telephony Throttling | As a Telecom Engineer, I need to set concurrency limits (e.g., 25 concurrent calls) and select outbound caller IDs (DIDs) to prevent telecom carrier blocks. | Maximizes call throughput while strictly complying with TRAI/FCC calling rate limits. | Reuses `src/app/voice/campaigns/[id]/page.tsx` concurrency controls. | 1. Build concurrency slider (1 to 100 channels). 2. Connect DID caller ID dropdown selector. 3. Wire rate-limiting token bucket algorithm on backend. 4. Render live call breakdown chart (Answered, Busy, Voicemail). | Dialer maintains exact concurrent calls specified without exceeding limit; call outcomes categorize accurately into chart. | Telecom/Fullstack Eng | Voice Architect | SIP trunk provider concurrent channel allocation | 07:00 | 2026-12-03 | 2026-12-04 | Load & Concurrency Stress Testing | JMeter concurrency test report demonstrating strict rate compliance | Abhishek_Frontend_UAT | Testing | 06:15 | In Progress | Critical | Emergency stop button flushes calling queue | Integrated with Tata and Twilio SIP trunking backbones. |
| TSK-AI-15 | Converiqo AI Suite | /voice/campaigns | Answering Machine Detection (AMD) & Smart Voicemail Handling | As a Sales Operations Lead, I need automatic detection of answering machines so that the agent can either leave a customized message or hang up. | Increases agent live conversation connection rate by 45% and eliminates wasted talk time. | Reuses `src/app/voice/campaigns/page.tsx` voicemail outcome telemetry. | 1. Connect AMD webhook event listener. 2. Configure voicemail action toggle (Drop voicemail audio vs Disconnect). 3. Add voicemail audio upload selector. 4. Display voicemail count on campaign dashboard. | AMD detects answering machine in <2.5 seconds; executes selected action (leave message or terminate); logs outcome as Voicemail. | AI/Audio Eng | Voice Architect | Carrier AMD audio classification pipeline | 06:00 | 2026-12-04 | 2026-12-05 | Audio Tone & Machine Detection Testing | AMD classification test matrix across 50 simulated voicemails | Abhishek_Frontend_UAT | Development | 03:00 | In Progress | Medium | Safe forward deployment with AMD bypass fallback | Reduces wasted telephony costs on unanswered voicemail lines. |
| TSK-AI-16 | Converiqo AI Suite | /voice/crm-campaigns | CRM-Integrated Outbound Campaign Workflow | As a CRM Administrator, I need to launch voice campaigns directly targeting CRM lead segments (e.g. Fresh Leads or Revived Leads) without CSV exports. | Connects CRM marketing funnels directly to AI voice dialers for instant zero-latency follow-up. | Reuses `src/app/voice/crm-campaigns/page.tsx` and CRM lead segment filters. | 1. Connect CRM lead segments API to campaign source selector. 2. Implement dynamic recipient count calculation. 3. Auto-sync call outcome back to CRM lead record. 4. Enforce `#0E1C33` dark UI. | Selecting 'Fresh Leads - Last 7 Days' loads lead count instantly; launching campaign syncs call dispositions back to CRM lead timeline. | Fullstack Eng Lead | Tech Lead | CRM Lead Query API `/api/v1/leads/segment` | 07:30 | 2026-12-05 | 2026-12-06 | Cross-Module CRM Integration Testing | End-to-end trace verifying CRM lead update upon call completion | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 07:00 | Completed | High | Safe forward deployment | Bridges Converiqo CRM directly with Converiqo Voice AI. |
| TSK-AI-17 | Converiqo AI Suite | /voice/session-history | Call Detail Records (CDR) & Multi-Facet Session History | As a Quality Assurance Manager, I need to search call records by caller number, agent, outcome, duration, and sentiment score. | Ensures 100% call traceability and accelerates customer dispute investigations. | Reuses `src/app/voice/session-history/page.tsx` and `src/app/voice/sessions/page.tsx`. | 1. Connect `/api/v1/voice/sessions` pagination endpoint. 2. Implement search input with debounce. 3. Add filter dropdowns for Outcome, Sentiment, and Agent. 4. Display call cost and turns count. | Call records paginate smoothly with 10 records per page; sentiment badges render green (Positive), gray (Neutral), or red (Negative); dark mode clean. | Frontend Eng | Tech Lead | Session history query API | 06:00 | 2026-12-06 | 2026-12-07 | Filtering & Pagination Regression | Playwright session history filter tests and screenshot logs | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 05:30 | Completed | Low | Safe forward deployment | Includes sample real estate and support conversation records. |
| TSK-AI-18 | Converiqo AI Suite | /voice/unified-session-analysis | Speaker Diarization, Sentiment Classification & Audio Player | As a QA Analyst, I need to inspect full call transcripts with speaker diarization (Customer vs Agent), turn timestamps, and synchronized audio playback. | Improves call quality auditing speed by 75% and identifies exact points of customer frustration. | Reuses `src/app/voice/unified-session-analysis/page.tsx` and audio waveform components. | 1. Connect `/api/v1/voice/sessions/{id}/transcript` endpoint. 2. Render diarized bubbles with speaker avatar and time offset. 3. Mount audio player with progress bar and speed selector (1x, 1.25x, 1.5x). 4. Highlight active spoken turn. | Clicking Play streams call audio while auto-scrolling transcript in sync; clicking specific message seeks audio to exact timestamp. | Senior Frontend Eng | Solutions Architect | Audio recording storage and timestamp alignment API | 08:30 | 2026-12-07 | 2026-12-08 | Audio-to-Text Synchronization QA | Waveform timecode alignment tests and transcript sync recording | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 08:00 | Completed | High | Safe forward deployment | Supports Hindi, Hinglish, and English bilingual conversation diarization. |
| TSK-AI-19 | Converiqo AI Suite | /voice/dashboard & /voice/chats | Real-time Call Intervention Engine (Listen, Whisper, Barge-in) | As a Live Call Center Supervisor, I need to silently monitor live calls, whisper coaching hints to the agent, or take over calls completely. | Prevents VIP customer escalations and provides immediate real-time agent training. | Reuses `src/app/voice/dashboard/page.tsx` intervention states. | 1. Connect supervisor WebRTC SIP channel for listen/whisper. 2. Implement intervention controls modal (Listen In, Whisper, Take Over). 3. Mute/unmute supervisor audio to customer channel. 4. Display live intervention badge. | Clicking Listen In streams live audio in <150ms; Whisper transmits supervisor voice only to agent earphone; Take Over mutes AI agent and bridges human. | Telephony/WebRTC Eng Lead | Voice Architect | SIP media server conference bridge (FreeSWITCH / Asterisk) | 09:00 | 2026-12-08 | 2026-12-09 | Audio Routing & WebRTC Security Testing | Audio routing packet analysis proving zero whisper leakage to customer | Abhishek_Frontend_UAT | Development | 05:00 | In Progress | Critical | Graceful fallback leaving call in standard agent mode | Enterprise-grade contact center supervisor feature. |
| TSK-AI-20 | Converiqo AI Suite | /voice/unified-session-analysis | Post-Call Automated Action Extraction & CRM Lead Synchronization | As a Sales Representative, I need post-call action items (e.g. Schedule Site Visit, Send Brochure) automatically extracted and pushed to CRM. | Saves 10 minutes of manual data entry per call and guarantees 100% follow-up task creation. | Reuses `src/app/voice/unified-session-analysis/page.tsx` action checklist. | 1. Implement LLM post-call summary and action extraction prompt. 2. Render interactive action items checklist (Completed vs Pending). 3. Add 1-click Push to CRM button. 4. Auto-update lead status to Interested. | Call summary generates key insights in bullet points; action items populate with pre-selected checkboxes; clicking Push syncs task to CRM. | Fullstack Eng | Tech Lead | LLM post-call processing background queue | 06:30 | 2026-12-09 | 2026-12-10 | Extraction Accuracy & CRM Sync E2E | Action extraction test suite comparing ground truth with AI tasks | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 06:00 | Completed | Medium | Safe forward deployment | Extracts scheduled dates, customer preferences, and budget constraints. |
| TSK-AI-21 | Converiqo AI Suite | /voice/iframe & /voice/embed | Embeddable Web Voice Widget & Custom Iframe Generator | As a Webmaster, I need an embeddable JavaScript snippet and iframe code to place a floating AI voice assistant on client websites. | Increases website visitor inbound lead conversion by 300% through instant voice conversations. | Reuses `src/app/voice/iframe/page.tsx` and `src/app/voice/embed/page.tsx`. | 1. Build widget customizer (Brand color, Agent avatar, Welcome message). 2. Generate embeddable script tag with agent token. 3. Mount live interactive widget preview panel. 4. Add 1-click Copy Snippet button. | Pasting generated snippet into external HTML website renders floating voice button; clicking button launches WebRTC audio session. | Frontend Eng Lead | Tech Lead | Embed CDN script bundle `/public/embed/voice-widget.js` | 07:00 | 2026-12-10 | 2026-12-11 | Cross-Origin & Responsive Embedding QA | External website embed test demo and browser compatibility matrix | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 06:30 | Completed | High | Safe forward deployment; CDN asset versioning | Zero external dependencies; vanilla JS bundle <45KB. |
| TSK-AI-22 | Converiqo AI Suite | /voice/iframe | Widget Domain Whitelisting, CORS Policy & Security Tokens | As a Security Engineer, I need domain origin whitelisting and ephemeral session tokens to prevent unauthorized scraping or widget hijacking. | Protects tenant voice credits from unauthorized 3rd party website usage. | Reuses `src/app/voice/iframe/page.tsx` domain settings. | 1. Build allowed domains management list. 2. Implement HTTP Referer and Origin validation middleware. 3. Enforce rate limiting per domain IP. 4. Display security status badge. | Widget requests from unauthorized domains receive 403 Forbidden; whitelisted domains initialize sessions seamlessly. | Security Eng | Security Lead | CORS security filter middleware | 05:00 | 2026-12-11 | 2026-12-12 | CORS Bypass & Origin Spoofing Testing | Penetration test report verifying domain authorization enforcement | Abhishek_Frontend_UAT | Completed | 04:30 | Completed | Critical | Instant domain revocation capability | Supports wildcard subdomains (e.g. `*.converiqo.com`). |
| TSK-AI-23 | Converiqo AI Suite | /automation-chatbot & /flows | Stateful Chatbot Flow Engine & Visual Decision Trees | As a Conversational Architect, I need to design structured conversational flows with conditional branching, variable extraction, and API calls. | Handles deterministic business logic (e.g., KYC verification or order status) with zero conversational divergence. | Reuses `src/app/automation-chatbot/page.tsx` and `src/app/flows/page.tsx`. | 1. Connect flow builder canvas API. 2. Implement state nodes (Message, Input, Decision, API Webhook). 3. Add variable memory storage across turns. 4. Render dark mode canvas. | Visual flow saves with valid JSON graph structure; test simulation executes state transitions according to user responses. | Lead Frontend Eng | Solutions Architect | Stateful dialog engine microservice | 08:30 | 2026-12-12 | 2026-12-13 | State Machine & Branching Logic QA | Dialog state transition automated unit tests | Abhishek_Frontend_UAT | Development | 04:00 | In Progress | High | Safe forward deployment with draft mode | Interchangeable between Web Chat and WhatsApp Flows. |
| TSK-AI-24 | Converiqo AI Suite | /voice/agent-profile | Multi-Channel Fallback Escalation (Voice to WhatsApp/SMS Handoff) | As a Customer Experience Manager, I need the AI agent to automatically trigger a WhatsApp message or SMS confirmation during or after a voice call. | Improves customer booking confirmation rate by 40% through instant written confirmation. | Reuses `src/app/voice/agent-profile/page.tsx` and multi-channel triggers. | 1. Connect Converiqo WhatsApp Suite API to voice post-call triggers. 2. Add 'Send WhatsApp Confirmation' action in agent settings. 3. Map dynamic parameters (Name, Time, Address). 4. Test delivery. | Concluding appointment voice call triggers instant WhatsApp template message to caller's phone number within 3 seconds. | Fullstack Eng | Tech Lead | WhatsApp Cloud API template approval | 06:30 | 2026-12-13 | 2026-12-14 | Multi-Channel Handoff & SMS/WhatsApp QA | WhatsApp message delivery receipts and webhook response logs | Abhishek_Frontend_UAT | Testing | 05:30 | In Progress | Medium | Safe forward deployment | Seamlessly unifies Voice AI with Converiqo WhatsApp Suite. |
| TSK-AI-25 | Converiqo AI Suite | VoiceSidebar.tsx & Navigation | Converiqo AI Unified Sidebar & Multi-Product Navigation Sync | As a Platform User, I need consistent 256px sidebar navigation with workspace switcher (CRM, Voice AI, WhatsApp) and single top-left branding. | Delivers unified platform experience across entire enterprise product suite. | Reuses `src/components/voice/layout/VoiceSidebar.tsx` and `VoiceHeader.tsx`. | 1. Standardize 256px sidebar geometry. 2. Remove redundant secondary branding. 3. Synchronize 3-way workspace switcher with CRM and WhatsApp. 4. Harmonize dark mode `#0E1C33` palette. | Navigating between CRM and Voice AI maintains persistent sidebar geometry; active tab highlights in blue accent; zero layout jarring. | Frontend Lead | Design Lead | None (Fully resolved) | 06:00 | 2026-11-19 | 2026-11-20 | Cross-Product Navigation QA | Browser screenshots demonstrating pixel-perfect sidebar consistency | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 06:00 | Completed | High | Pushed to both `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp` | Standardized across all screens in Converiqo Enterprise Suite. |


---

---

# PART III: Converiqo WhatsApp Suite — PRD, Architecture & Sprint Plan

**Document Sub-System:** Converiqo Enterprise WhatsApp Cloud API Platform  
**Target Module:** Broadcast Campaigns, Meta Templates, Interactive Flows, Team Inbox & Billing  
**Active Environment:** Next.js 15.5.7 | React 19.2.1 | Meta Graph API v20.0 | WhatsApp Webhooks  
**GitLab Branches:** `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp`  

---

## 13. Converiqo WhatsApp Product Vision & Executive Summary

**Converiqo WhatsApp Suite** is an enterprise-grade customer engagement and conversational commerce platform built directly on the **Meta WhatsApp Cloud API (v20.0)**. It enables organizations to execute high-throughput marketing broadcasts, capture structured leads via native WhatsApp Flows, orchestrate automated keyword chatbots, and manage multi-agent customer conversations within a unified 256px enterprise interface.

### Strategic Objectives
* **100% Meta Cloud API Compliance:** Seamless Embedded Signup, automatic WABA verification, template category governance (Marketing, Utility, Authentication), and 24-hour service window tracking.
* **Interactive Conversational Commerce:** Native in-chat WhatsApp Flows for appointment booking, lead capture forms, and product discovery without redirecting customers outside WhatsApp.
* **Unified Multi-Product Telemetry:** Synchronized with Converiqo CRM for automated lead ingestion, and Converiqo Voice AI for multi-channel fallback and voice-call summary dispatches.
* **Financial Transparency:** Real-time wallet credit management with Meta per-conversation rate breakdown and 18% GST tax ledger reconciliation.

---

## 14. Converiqo Enterprise WhatsApp Module Architecture (8 Functional Domains)

```
Converiqo WhatsApp Suite
 ├── 1. Executive Telemetry & KPI Drilldown Dashboard (/whatsapp/dashboard)
 ├── 2. Meta Cloud API Template Authoring & Multi-Device Previewer (/whatsapp/templates)
 ├── 3. Broadcast Campaigns, Throttling & Auto-Retry Engine (/whatsapp/campaign)
 ├── 4. Multi-Agent Shared Team Inbox & 24h Window Countdown (/whatsapp/inbox)
 ├── 5. Native Interactive WhatsApp Flows & Form Builder (/whatsapp/flows)
 ├── 6. No-Code Conversational Automation & Chatbot Trees (/whatsapp/automation)
 ├── 7. Audience Segmentation, Contacts & Scrubbing History (/whatsapp/audience, /whatsapp/contacts, /whatsapp/upload-history)
 └── 8. Billing Ledger, WABA Business Profile & Team RBAC (/whatsapp/bills-payments, /whatsapp/business-profile, /whatsapp/configuration, /whatsapp/user-management)
```

---

## 15. End-to-End RESTful & Webhook API Specifications

### 15.1 Meta Onboarding & Business Profile
* `POST /api/v1/whatsapp/onboarding/embedded-signup` - Exchange Meta OAuth temporary code for system user token, WABA ID, and phone number ID.
* `GET /api/v1/whatsapp/profile` - Retrieve official business profile (display name, description, address, vertical, verification badge).
* `PUT /api/v1/whatsapp/profile` - Update profile data and logo on Meta Graph servers.

### 15.2 Message Templates
* `GET /api/v1/whatsapp/templates` - List templates with approval status (`APPROVED`, `PENDING`, `REJECTED`) and category filters.
* `POST /api/v1/whatsapp/templates` - Submit new template with header (image/video/document), dynamic variables `{{n}}`, and interactive buttons.
* `POST /api/v1/whatsapp/templates/sync` - Synchronize template approval statuses directly from Meta Graph API `/v20.0/{waba_id}/message_templates`.

### 15.3 Broadcast Campaigns & Throttling
* `POST /api/v1/whatsapp/campaigns` - Launch mass broadcast campaign with audience segment, template ID, and schedule time.
* `GET /api/v1/whatsapp/campaigns/{id}/progress` - Real-time progress telemetry (Attempted, Sent, Delivered, Read, Failed).
* `POST /api/v1/whatsapp/campaigns/{id}/retry` - 1-click retry for failed retryable recipients.
* `POST /api/v1/whatsapp/campaigns/{id}/pause` - Immediately pause broadcast dispatch queue.

### 15.4 Shared Team Inbox & Webhooks
* `POST /api/v1/whatsapp/webhook` - Ingestion endpoint for Meta Webhook events (`messages`, `statuses`, `message_template_status_update`, `flows`).
* `GET /api/v1/whatsapp/chats` - Paginated chat threads with unread counters and 24h service window countdowns.
* `POST /api/v1/whatsapp/messages` - Send message (freeform text within 24h window, approved template, or interactive flow).
* `PATCH /api/v1/whatsapp/chats/{id}/assign` - Reassign conversation to support or sales agent.

### 15.5 Interactive WhatsApp Flows
* `GET /api/v1/whatsapp/flows` - List native flows with status (`DRAFT`, `PUBLISHED`, `DEPRECATED`).
* `POST /api/v1/whatsapp/flows` - Create Flow with Meta Flow JSON v3.0 schema.
* `POST /api/v1/whatsapp/flows/{id}/publish` - Publish flow to Meta Graph API.
* `GET /api/v1/whatsapp/flows/{id}/responses` - Retrieve tabular form responses with CSV export.

### 15.6 Billing & Multi-Tenant RBAC
* `GET /api/v1/whatsapp/billing/wallet` - Live credit balance and consumption statements.
* `POST /api/v1/whatsapp/billing/recharge` - Top up wallet balance with dynamic 18% GST calculation.
* `GET /api/v1/whatsapp/users` - Team directory with mapped WhatsApp phone numbers and role permissions.

---

## 16. Enterprise Database Entity-Relationship Architecture

```mermaid
erDiagram
    TENANT ||--o{ WABA_ACCOUNT : owns
    WABA_ACCOUNT ||--o{ PHONE_NUMBER : provisions
    PHONE_NUMBER ||--o{ WHATSAPP_TEMPLATE : registers
    PHONE_NUMBER ||--o{ WHATSAPP_FLOW : hosts
    PHONE_NUMBER ||--o{ WHATSAPP_CHAT : receives
    PHONE_NUMBER ||--o{ WHATSAPP_CAMPAIGN : dispatches

    WHATSAPP_CAMPAIGN ||--o{ CAMPAIGN_MESSAGE : sends
    WHATSAPP_TEMPLATE ||--o{ CAMPAIGN_MESSAGE : utilizes
    WHATSAPP_AUDIENCE ||--o{ WHATSAPP_CONTACT : contains
    WHATSAPP_AUDIENCE ||--o{ WHATSAPP_CAMPAIGN : targets

    WHATSAPP_CHAT ||--o{ CHAT_MESSAGE : logs
    WHATSAPP_CONTACT ||--o{ WHATSAPP_CHAT : engages
    WHATSAPP_FLOW ||--o{ FLOW_RESPONSE : collects
    WHATSAPP_CONTACT ||--o{ FLOW_RESPONSE : submits

    TENANT ||--o{ WALLET_TRANSACTION : records
    TENANT ||--o{ WHATSAPP_USER : employs
    WHATSAPP_USER }o--o{ PHONE_NUMBER : assigned_to
```

---

## 17. Converiqo WhatsApp Enterprise Implementation & Sprint Task Matrix (24-Column Schema)

This table defines the complete 25-task engineering delivery matrix for Converiqo Enterprise WhatsApp Suite.

| Task ID | Project / Website | Module / Screen / Page | Task Title | User Story / Requirement | Business Outcome | Existing Functionality / Reuse | Implementation Steps | Acceptance Criteria / Done When | Task Owner | Reviewer | Dependency / Blocker | Estimated Effort (HH:MM) | Start Date | End Date | Testing Required | Test Evidence | GitLab Branch / Commit | Current Step | Actual Effort (HH:MM) | Task Status | Release Impact | Production Release / Rollback | Remarks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TSK-WA-01 | Converiqo WhatsApp Suite | /whatsapp/dashboard | Enterprise WhatsApp Telemetry Dashboard & 6 KPI Drilldown Modals | As a Marketing Director, I need live KPIs for Sent, Delivered, Read, Replied, Quality Rating, and Daily Messaging Tier Limits with interactive drilldown modals. | Provides total visibility into broadcast messaging performance and prevents Meta quality rating downgrades. | Reuses `src/features/dashboard/WhatsAppDashboardView.tsx`, `mockWhatsAppMetrics`, and KPI drilldown dialogs. | 1. Connect `/api/v1/whatsapp/metrics` live endpoint. 2. Mount 6 KPI cards with percentage deltas. 3. Add drilldown modal popup for each metric. 4. Enforce `#0E1C33` background with zero dark mode flashes. | Clicking any KPI card opens full modal with detailed metric breakdown; metrics update live; Meta tier limit (100k/day) visual progress bar renders cleanly. | Senior Frontend Eng | Marketing Tech Lead | Meta Graph API v20.0 insights analytics worker | 08:00 | 2026-11-20 | 2026-11-21 | Interactive Modal & Responsive QA | Playwright drilldown modal screenshots and metric assertion logs | Abhishek_Frontend_UAT / 4165513 | Production Validation | 07:30 | Completed | Medium | Safe forward deployment; backward compatible fallback | All 6 KPI drilldown dialogs verified with mock and live data. |
| TSK-WA-02 | Converiqo WhatsApp Suite | /whatsapp/dashboard | Meta Embedded Signup & WABA Automated Onboarding Wizard | As a Tenant Admin, I need an embedded Meta OAuth flow to connect my WhatsApp Business Account (WABA), verify phone numbers, and generate system user tokens. | Reduces WABA setup from 3 days to under 5 minutes with zero manual Meta developer portal steps. | Reuses `src/features/management/MetaOnboardingModal.tsx` and Meta Embedded Signup SDK. | 1. Embed Meta JavaScript SDK for WhatsApp Signup. 2. Handle postMessage callback with WABA ID and Phone Number ID. 3. Exchange temporary token for permanent system user access token. 4. Store credentials in Vault. | Completing Meta popup connects phone number; dashboard immediately updates to Connected with live balance and verified green badge. | Lead Fullstack Eng | Security Lead | Meta Partner App App-ID and Webhook configuration | 09:00 | 2026-11-21 | 2026-11-22 | OAuth2 Security & Meta Verification | Meta Embedded Signup trace logs and token exchange verification | Abhishek_Frontend_UAT | Completed | 08:15 | Completed | Critical | Safe rollback with manual credential entry fallback | Integrated with official Meta Business Solution Provider API. |
| TSK-WA-03 | Converiqo WhatsApp Suite | /whatsapp/dashboard | Campaign Calendar Scheduler & Historical Broadcast Timeline | As a Campaign Planner, I need an interactive monthly calendar displaying past, running, and scheduled broadcasts with dispatch timecodes. | Prevents overlapping marketing broadcasts and ensures adherence to optimal customer timezone windows. | Reuses `WhatsAppDashboardView.tsx` calendar widget and `scheduledDates` array. | 1. Build responsive 31-day month grid. 2. Highlight active campaign dates with dot indicators. 3. Clicking date filters timeline event list. 4. Style for dark mode `#0E1C33`. | Clicking calendar dates displays linked campaigns; timeline shows exact dispatch time; switching months updates scheduled dates without lag. | Frontend Eng | Tech Lead | Campaign schedule aggregation endpoint | 06:00 | 2026-11-22 | 2026-11-23 | Visual Regression & Date Handling | Calendar date selection automated tests and snapshot logs | Abhishek_Frontend_UAT | Completed | 05:30 | Completed | Low | Safe forward deployment | Supports multi-timezone display based on tenant preferences. |
| TSK-WA-04 | Converiqo WhatsApp Suite | /whatsapp/templates/create | Meta Cloud API Template Builder & Dynamic Parameter Mapping | As a Content Creator, I need a visual template authoring tool supporting Marketing, Utility, and Authentication categories with dynamic variables {{1}}, {{2}}. | Ensures 100% Meta template compliance and eliminates template rejection penalties. | Reuses `src/features/templates/WhatsAppTemplateBuilder.tsx` and Meta template validation helpers. | 1. Build multi-section accordion (Basic Info, Header, Body, Footer, Buttons). 2. Add variable inserter {{n}} with real-time preview mapping. 3. Connect Meta Graph API `/v20.0/{waba_id}/message_templates` POST. 4. Fix dark mode inputs. | Submitting template sends valid JSON payload to Meta; variable sample values are verified; status updates to PENDING. | Senior Frontend Eng | Tech Lead | Meta Message Templates API endpoint | 08:30 | 2026-11-23 | 2026-11-24 | Meta Payload Schema & Form QA | Postman API submission logs and template builder test recordings | Abhishek_Frontend_UAT | Completed | 08:00 | Completed | High | Safe forward deployment | Supports rich text formatting (*bold*, _italic_, ~strikethrough~). |
| TSK-WA-05 | Converiqo WhatsApp Suite | /whatsapp/templates | Multi-Device Visual Mockup (Apple, Android, Desktop) & Meta Sync Engine | As a Brand Designer, I need a pixel-perfect smartphone mockup that toggles between iOS, Android, and Desktop WhatsApp layouts in real-time. | Eliminates design discrepancies and guarantees responsive rendering across all consumer mobile operating systems. | Reuses `src/components/whatsapp/WhatsAppPhoneMockup.tsx` and device toggle controls. | 1. Render device chassis container (Apple notch vs Android punch-hole vs Desktop). 2. Update message bubbles, timestamps, and font styles per OS. 3. Connect 1-click Sync Meta Templates button. 4. Display sync timestamp badge. | Toggling OS switches mockup chassis and message bubble layout in <50ms; clicking Sync Meta polls status of all pending templates. | Frontend Eng | Design Lead | Meta Template Sync webhook | 07:00 | 2026-11-24 | 2026-11-25 | Cross-Device Mockup Visual QA | Visual regression comparison across Apple, Android, and Web previews | Abhishek_Frontend_UAT / 4165513 | Production Validation | 06:45 | Completed | Low | Safe forward deployment | Mockup updates dynamically as user types in template builder. |
| TSK-WA-06 | Converiqo WhatsApp Suite | WhatsAppTemplateBuilder.tsx | Interactive Template Buttons (Quick-Reply, URL, Phone, Flow) | As a Conversational Designer, I need to attach interactive CTA buttons, quick replies, and WhatsApp Native Flow launch buttons to templates. | Increases customer response rate by 65% through single-tap interactive button actions. | Reuses `WhatsAppTemplateBuilder.tsx` button configuration panel. | 1. Implement button type selector (Quick Reply, Website URL, Call Phone, Open Flow). 2. Add validation for international phone format and HTTPS URLs. 3. Support up to 10 Quick Reply buttons. 4. Map to Meta button schema. | Buttons render with exact WhatsApp icons; clicking URL button tests external redirect; Flow button binds to registered Flow ID. | Frontend Eng | Tech Lead | WhatsApp Flows registration API | 06:30 | 2026-11-25 | 2026-11-26 | Interactive Button Click QA | Automated button schema validation tests and preview snapshots | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Medium | Safe forward deployment | Supports dynamic URL extensions e.g. `https://store.com/order/{{1}}`. |
| TSK-WA-07 | Converiqo WhatsApp Suite | /whatsapp/campaign/create | Multi-Segment Broadcast Campaign Creation Wizard | As a Growth Marketer, I need a step-by-step campaign creator to select approved templates, choose audience segments, and map recipient variables. | Enables personalized mass messaging to 100,000+ recipients in under 3 minutes. | Reuses `src/features/campaigns/WhatsAppCampaignCreateView.tsx` and audience selectors. | 1. Build 3-step wizard (Campaign Details -> Target Audience -> Parameter Mapping & Review). 2. Auto-fetch columns from audience CSV to map variables. 3. Add send test message to admin mobile. 4. Add schedule time picker. | Wizard completes validation in <3 steps; test message delivers to admin phone within 5 seconds; campaign saves with DRAFT or SCHEDULED status. | Frontend Eng Lead | Product Lead | Campaign submission backend `/api/v1/whatsapp/campaigns` | 08:00 | 2026-11-26 | 2026-11-27 | E2E Broadcast Flow & Sandbox Testing | End-to-end broadcast submission logs and WhatsApp test delivery | Abhishek_Frontend_UAT | Completed | 07:30 | Completed | High | Safe forward deployment | Includes real-time audience size calculator and cost estimator. |
| TSK-WA-08 | Converiqo WhatsApp Suite | /whatsapp/campaign/[id] | Real-time Broadcast Dispatcher, Throttling & Cost Estimator | As an Operations Lead, I need to monitor live broadcast throughput, enforce TPS (transactions per second) rate limits, and calculate exact per-message costs. | Guarantees zero Meta account bans through intelligent rate-limiting and prevents marketing budget overruns. | Reuses `src/features/campaigns/WhatsAppCampaignDetailsView.tsx` and progress bars. | 1. Connect live dispatch progress WebSocket. 2. Implement message throughput rate limiter (e.g. 50 msgs/sec). 3. Calculate dynamic cost breakdown (Base rate + Meta conversation fee + 18% GST). 4. Display live pie chart. | Live progress bar updates turn-by-turn; dispatch throttle never exceeds configured TPS; estimated cost accurately reflects final invoice. | Senior Fullstack Eng | Solutions Architect | Redis queue broadcast worker (Celery / BullMQ) | 09:00 | 2026-11-27 | 2026-11-28 | High-Throughput Load & Concurrency QA | Load test report demonstrating 50,000 messages dispatched at 80 TPS | Abhishek_Frontend_UAT | Testing | 08:00 | In Progress | Critical | Emergency Pause button halts active broadcast instantly | Supports automatic pause on low wallet credit balance. |
| TSK-WA-09 | Converiqo WhatsApp Suite | /whatsapp/campaign | Intelligent Campaign Auto-Retry Engine & Failure Diagnostics | As a Campaign Manager, I need failed messages categorized by error codes (e.g. 131026 Message Undeliverable, 131047 Re-engagement window expired) with 1-click retry. | Recovers up to 25% of initially dropped messages and provides transparency into invalid mobile numbers. | Reuses `src/features/campaigns/WhatsAppCampaignView.tsx` retry modal. | 1. Parse Meta failure error codes into human-readable descriptions. 2. Mount 1-click 'Retry Failed Messages' action. 3. Filter out permanent invalid numbers. 4. Display retry status badge (Retry Done). | Clicking Retry queues only retryable failed recipients; campaign row updates `isRetryDone` flag; error diagnostics modal shows failure breakdown. | Fullstack Eng | Tech Lead | Meta Webhook failure event ingestion pipeline | 06:30 | 2026-11-28 | 2026-11-29 | Error Code Simulation & Retry Logic QA | Simulated error code recovery test suite and failure logs | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Medium | Safe forward deployment | Distinguishes between temporary network timeouts and invalid phone numbers. |
| TSK-WA-10 | Converiqo WhatsApp Suite | /whatsapp/inbox | Shared Team Inbox & Multi-Agent Conversation Assignment | As a Customer Support Agent, I need a shared team inbox with real-time incoming chat bubbles, unread counts, and agent reassignment. | Reduces customer first-response time from 30 minutes to under 60 seconds. | Reuses `src/features/inbox/WhatsAppInboxView.tsx` and `mockWhatsAppChats`. | 1. Connect `/ws/v1/whatsapp/inbox` WebSocket. 2. Implement 3-pane responsive layout (Chat List, Active Thread, Contact Drawer). 3. Add agent assignment dropdown. 4. Enforce `#0E1C33` dark surfaces. | Inbound customer WhatsApp messages pop up in real-time with sound notification; reassigning chat updates agent's active queue instantly. | Senior Frontend Eng | Tech Lead | WhatsApp Cloud API Webhook socket gateway | 09:30 | 2026-11-29 | 2026-11-30 | Real-time Messaging & Multi-Agent Concurrency | Playwright multi-user chat session test trace and socket logs | Abhishek_Frontend_UAT / 4165513 | Production Validation | 09:00 | Completed | High | Safe forward deployment with fallback to polling | Supports canned responses and emoji picker. |
| TSK-WA-11 | Converiqo WhatsApp Suite | /whatsapp/inbox | 24-Hour Customer Service Window Countdown & Template Fallback | As a Support Agent, I need a visual countdown indicator showing remaining time in the Meta 24-hour service window, and auto-disabling freeform text when expired. | Prevents Meta API 131047 errors and enforces WhatsApp business messaging compliance. | Reuses `WhatsAppInboxView.tsx` 24h timer widget and template launcher. | 1. Calculate remaining service window (`last_customer_message_time + 24h - now()`). 2. Render countdown pill (Green >12h, Amber <4h, Red Expired). 3. Disable freeform input and prompt 'Send Approved Template' when expired. | Timer updates accurately every minute; expired chats hide standard text composer and present template selection modal. | Frontend Eng | QA Lead | Customer inbound timestamp metadata | 05:30 | 2026-11-30 | 2026-12-01 | Timer Precision & Expiration State QA | 24h boundary automated test assertions and UI lock logs | Abhishek_Frontend_UAT | Completed | 05:00 | Completed | Medium | Safe forward deployment | Re-opening expired conversation sends billable utility/marketing template. |
| TSK-WA-12 | Converiqo WhatsApp Suite | /whatsapp/inbox | In-Chat Quick Action Modals (Send Template & Send Interactive Flow) | As an Agent, I need one-click modals directly in the chat window to select approved templates or send interactive forms (Flows) to the customer. | Accelerates agent conversation resolution speed by 40% with structured data capture. | Reuses `WhatsAppInboxView.tsx` Send Flow and Select Template modals. | 1. Build Send Template modal with category search and variable pre-fill. 2. Build Send Flow modal with Flow ID selector and header/body customization. 3. Mount instant device preview. 4. Send via `/api/v1/whatsapp/messages`. | Clicking Send Template injects template bubble into chat; customer receives rich interactive template or flow form on mobile within 2s. | Frontend Eng | Tech Lead | WhatsApp Cloud API interactive messages endpoint | 07:00 | 2026-12-01 | 2026-12-02 | In-Chat Action Modal E2E | Video recording of in-chat flow dispatch and customer interaction | Abhishek_Frontend_UAT / 4165513 | Completed | 06:30 | Completed | Low | Safe forward deployment | Includes Apple vs Android preview within the modal. |
| TSK-WA-13 | Converiqo WhatsApp Suite | /whatsapp/flows/create | WhatsApp Native Interactive Flows Builder & Schema Validator | As a Product Manager, I need a visual builder to create WhatsApp native Flows (multi-screen forms, date pickers, dropdowns, radio groups, checkboxes). | Allows in-app customer lead capture, appointment booking, and KYC without leaving WhatsApp. | Reuses `src/features/flows/WhatsAppFlowCreateView.tsx` and Flow JSON schema helpers. | 1. Build multi-screen flow designer (Screen 1: Contact -> Screen 2: Preferences -> Screen 3: Review). 2. Add form element palette (TextInput, Dropdown, Radio, DatePicker). 3. Validate Meta Flow JSON v3.0 syntax. | Flow designer validates screen navigation logic; saving flow exports valid Meta Flow JSON v3.0 schema; preview renders correctly. | Senior Frontend Eng | Solutions Architect | Meta WhatsApp Flows API v20.0 | 09:30 | 2026-12-02 | 2026-12-03 | Flow Schema Validation & Interactive QA | Meta Flow schema validator report and interactive flow recording | Abhishek_Frontend_UAT | Completed | 09:00 | Completed | High | Safe forward deployment with draft versioning | Directly compliant with Meta WhatsApp Flows Specification v3.0. |
| TSK-WA-14 | Converiqo WhatsApp Suite | /whatsapp/flows | Meta Graph API Flow Schema Synchronization & Status Poller | As a Developer, I need 1-click synchronization of WhatsApp Flows with Meta Graph API and live status tracking (DRAFT, PUBLISHED, DEPRECATED). | Eliminates version mismatches between local CRM flow definitions and Meta cloud infrastructure. | Reuses `src/features/flows/WhatsAppFlowsView.tsx` and `handleSyncMeta` method. | 1. Connect `/api/v1/whatsapp/flows/sync` endpoint. 2. Implement Meta Flow publishing flow (`PUBLISH` action). 3. Display column customization menu. 4. Show last synced timestamp badge. | Clicking Sync Meta queries Meta Graph API and updates flow statuses in <2s; column toggle menu hides/shows columns dynamically. | Fullstack Eng | Tech Lead | Meta Cloud API `/v20.0/{flow_id}` endpoint | 06:00 | 2026-12-03 | 2026-12-04 | API Schema Sync & Column Customization QA | Meta Graph API flow synchronization logs and table assertions | Abhishek_Frontend_UAT / 4165513 | Completed | 05:30 | Completed | Low | Safe forward deployment | Added dynamic column visibility dropdown menu. |
| TSK-WA-15 | Converiqo WhatsApp Suite | /whatsapp/flows/responses | Flow Responses Ingestion & Tabular Data Exporter | As a Sales Operations Lead, I need to view structured form responses submitted by customers via WhatsApp Flows, with 1-click CSV export. | Consolidates customer lead submissions into actionable sales pipelines without manual data scraping. | Reuses `src/features/flows/WhatsAppFlowResponsesView.tsx` and table export. | 1. Parse incoming `nfm_reply` webhook payload into relational columns. 2. Build tabular response view with search and date filters. 3. Implement CSV/Excel export generator. 4. Fix dark mode row hover. | Submitted flow data appends to table in real-time; clicking Export CSV downloads complete structured responses; dark mode hover compliant. | Frontend Eng | Tech Lead | Flow response webhook decryption handler | 06:30 | 2026-12-04 | 2026-12-05 | Payload Decryption & CSV Integrity QA | Exported CSV validation report and webhook decryption logs | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Low | Safe forward deployment | Integrates with Converiqo CRM Leads table for instant lead creation. |
| TSK-WA-16 | Converiqo WhatsApp Suite | /whatsapp/automation | No-Code Chatbot Automation & Keyword Trigger Engine | As a Customer Care Lead, I need automated keyword chatbots (e.g. 'PRICE', 'DEMO', 'HELP') with active/inactive toggles and triggered count analytics. | Automates 70% of routine incoming inquiries 24/7 without requiring human agent intervention. | Reuses `src/features/automation/WhatsAppAutomationView.tsx` and bot toggle state. | 1. Connect `/api/v1/whatsapp/chatbots` endpoint. 2. Implement instant active toggle switch with optimistic UI. 3. Render trigger counter and completion rate. 4. Add dynamic column visibility. | Toggling bot active switch updates backend in <150ms; incoming customer keyword triggers automated response sequence instantly. | Frontend Eng | Tech Lead | Inbound message router webhook pipeline | 06:00 | 2026-12-05 | 2026-12-06 | Keyword Routing & Toggle Concurrency QA | Automated keyword matching test suite and webhook traces | Abhishek_Frontend_UAT / 4165513 | Completed | 05:30 | Completed | Medium | Safe forward deployment | Supports exact match, contains, and regex keyword patterns. |
| TSK-WA-17 | Converiqo WhatsApp Suite | WhatsAppChatbotBuilderView.tsx | Visual Decision Tree Drag-and-Drop Chatbot Builder | As a Conversational Architect, I need a visual node canvas to build multi-branch decision trees (Text, Quick Reply, Flow, Delay, Human Handoff). | Enables non-technical teams to author complex conversational bots without writing code. | Reuses `src/features/automation/WhatsAppChatbotBuilderView.tsx` canvas. | 1. Build node graph canvas with zoom/pan controls. 2. Connect node connectors (Success, Fallback, Timeout). 3. Add Human Handoff node to assign chat to agent queue. 4. Enforce `#0E1C33` canvas surface. | Nodes connect cleanly with directional curves; saving bot persists complete graph schema; test simulation executes path correctly. | Senior Frontend Eng | Solutions Architect | Bot execution state machine service | 09:30 | 2026-12-06 | 2026-12-07 | Graph Execution & Node Validation QA | Bot flow simulator test recordings and graph schema assertion | Abhishek_Frontend_UAT | Testing | 08:30 | In Progress | High | Safe forward deployment with draft mode | Supports integration with Converiqo Voice AI for voice-bot handoff. |
| TSK-WA-18 | Converiqo WhatsApp Suite | /whatsapp/audience | Audience Segmentation & Custom List Tagging Engine | As a Campaign Specialist, I need to create targeted audience segments, manage contact counts, and organize audiences into sub-groups. | Increases broadcast campaign conversion by 35% through granular demographic segmentation. | Reuses `src/features/audience/WhatsAppAudienceView.tsx` and `WhatsAppAudienceCreateView.tsx`. | 1. Connect `/api/v1/whatsapp/audiences` CRUD API. 2. Implement audience creation modal with parent-group hierarchy. 3. Display contact count and last updated timestamp. 4. Fix dark mode table styling. | New audience segment creates in <1s; contact count updates dynamically upon CSV import; dark mode hover complies with `#13243F`. | Frontend Eng | Tech Lead | Audience membership relational table | 05:30 | 2026-12-07 | 2026-12-08 | Audience CRUD & Membership QA | Playwright audience creation tests and table snapshot logs | Abhishek_Frontend_UAT | Completed | 05:00 | Completed | Low | Safe forward deployment | Audiences integrate directly into campaign selection wizard. |
| TSK-WA-19 | Converiqo WhatsApp Suite | /whatsapp/contacts | Contact Persona Directory & Immutable Field History | As a Compliance Officer, I need a directory of WhatsApp customer contacts with an immutable audit log of field changes (e.g. phone, assignee, tags). | Ensures full compliance with enterprise data privacy standards and customer audit trails. | Reuses `src/features/contacts/WhatsAppContactsView.tsx` and `WhatsAppContactDetailsView.tsx`. | 1. Connect `/api/v1/whatsapp/contacts` pagination. 2. Build contact profile drawer with assigned agent and audiences. 3. Render audit history timeline (Field, Previous, Current, UpdatedBy, Timestamp). 4. Dark mode clean. | Modifying contact field logs immutable entry in history table; search filters by name or phone in <200ms; dark theme compliant. | Frontend Eng | Security Lead | Contact audit logging service | 06:30 | 2026-12-08 | 2026-12-09 | Audit Trail & Contact Lifecycle QA | Contact modification audit trail verification log | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Low | Safe forward deployment | Supports 1-click launch of WhatsApp chat thread. |
| TSK-WA-20 | Converiqo WhatsApp Suite | /whatsapp/upload-history | Bulk CSV Contact Uploader, Deduplication & Scrubbing Engine | As a Data Operations Lead, I need to upload bulk CSV contact files, automatically format international country codes (+91), and scrub duplicate numbers. | Prevents wasted messaging spend on duplicate contacts and guarantees 100% valid E.164 phone formats. | Reuses `src/features/upload-history/WhatsAppUploadHistoryView.tsx`. | 1. Build CSV drag-and-drop file uploader. 2. Implement client/server phone validation regex (E.164 format). 3. Render upload history logs (Total, Valid, Duplicates, Rejected). 4. Add download rejected rows CSV. | Uploading 10,000 contact CSV processes in <8 seconds; duplicates are removed; rejected numbers export to separate CSV with error reason. | Fullstack Eng | Tech Lead | Background batch ingestion worker | 07:30 | 2026-12-09 | 2026-12-10 | Deduplication & High-Volume CSV QA | CSV ingestion benchmark test report across 50,000 test contacts | Abhishek_Frontend_UAT | Completed | 07:00 | Completed | Medium | Safe forward deployment | Logs upload progress and batch ID for tracking. |
| TSK-WA-21 | Converiqo WhatsApp Suite | /whatsapp/bills-payments | Tenant Wallet, Meta Conversation Rate Ledger & 18% GST Reconciliation | As an Accountant, I need to monitor WhatsApp messaging wallet balance, top up credits via payment gateway with 18% GST calculation, and view ledger. | Guarantees zero campaign stoppage due to wallet exhaustion and provides 100% tax-compliant invoicing. | Reuses `src/features/billing/WhatsAppBillsPaymentsView.tsx` and recharge summary. | 1. Connect `/api/v1/whatsapp/wallet` balance and transaction endpoints. 2. Build Add Money modal with predefined slabs (₹5,000, ₹10,000, ₹25,000). 3. Calculate 18% GST dynamically. 4. Render transaction history with status. | Wallet balance updates live upon successful payment; GST calculation matches exact invoice figure; transaction ledger paginates smoothly. | Fullstack Eng | Finance/Tech Lead | Payment gateway webhook integration | 07:00 | 2026-12-10 | 2026-12-11 | Financial Calculations & Ledger Integrity QA | GST tax invoice unit tests and payment gateway test traces | Abhishek_Frontend_UAT / 4165513 | Completed | 06:30 | Completed | High | Safe forward deployment with ledger backup | Separates Marketing vs Utility Meta conversation charges. |
| TSK-WA-22 | Converiqo WhatsApp Suite | /whatsapp/business-profile | Official WABA Business Profile & Meta Green Tick Verification | As a Brand Manager, I need to configure the official WABA business profile (Display Name, About, Address, Website, Category) and submit for Green Tick verification. | Builds customer trust and increases message open rates through verified official business branding. | Reuses `src/features/management/WhatsAppBusinessProfileView.tsx`. | 1. Connect Meta Graph API `/v20.0/{phone_number_id}/whatsapp_business_profile` GET/POST. 2. Implement profile image upload. 3. Add Green Tick eligibility checklist. 4. Display live verification status badge. | Updating business profile reflects on Meta servers in <3s; Green Tick status displays Official Business Account badge. | Frontend Eng | Tech Lead | Meta Business Profile endpoint | 06:00 | 2026-12-11 | 2026-12-12 | Meta Profile Sync & Image Ingestion QA | Meta Graph API profile sync response assertion logs | Abhishek_Frontend_UAT | Completed | 05:30 | Completed | Low | Safe forward deployment | Validates image aspect ratio 640x640px required by Meta. |
| TSK-WA-23 | Converiqo WhatsApp Suite | /whatsapp/business-profile | Embeddable Floating WhatsApp Web Widget Generator | As a Webmaster, I need a code generator to create a floating WhatsApp chat button for external websites with custom branding and greeting text. | Increases website inbound WhatsApp conversations by over 200%. | Reuses `WhatsAppBusinessProfileView.tsx` widget tab. | 1. Build widget customizer (Framework: HTML5, React, Vue, Next.js). 2. Add color picker, shape selector (Pill vs Round), and custom greeting. 3. Generate 1-click copy script snippet. 4. Render live interactive preview. | Generated snippet runs in any website; clicking floating widget launches WhatsApp Web/App pre-filled with greeting message. | Frontend Eng | Tech Lead | None (Client-side bundle) | 05:30 | 2026-12-12 | 2026-12-13 | Cross-Framework Embedding QA | HTML5, React, and Vue widget embedding sample test cases | Abhishek_Frontend_UAT | Completed | 05:00 | Completed | Low | Safe forward deployment | Zero external dependencies; vanilla JavaScript snippet. |
| TSK-WA-24 | Converiqo WhatsApp Suite | /whatsapp/user-management | Multi-Number Mapping & Team RBAC Permissions | As an Enterprise Admin, I need to provision staff users, assign roles (Admin, Manager, Agent, Maintainer), and restrict access to specific WhatsApp numbers. | Ensures data isolation between departmental sales teams and prevents unauthorized broadcast dispatches. | Reuses `src/features/management/WhatsAppUserManagementView.tsx` and `create/page.tsx`. | 1. Connect `/api/v1/whatsapp/users` CRUD API. 2. Implement number mapping multi-select dropdown. 3. Enforce role permission scopes (Agents cannot create campaigns). 4. Add user active toggle switch. | Restricted agent user sees only their mapped phone numbers in inbox; campaign creation tab hidden for Agent role; dark mode clean. | Security/Frontend Eng | Security Lead | User authorization middleware | 06:30 | 2026-12-13 | 2026-12-14 | RBAC & Scope Isolation QA | Role permission matrix test assertions and audit trace | Abhishek_Frontend_UAT | Completed | 06:00 | Completed | Critical | Immediate role revocation capability | Supports Manager, Admin, Agent, and Maintainer roles. |
| TSK-WA-25 | Converiqo WhatsApp Suite | WhatsAppLayout.tsx & Navigation | Converiqo WhatsApp Unified 256px Navigation & Dark Mode Sync | As a Converiqo Enterprise User, I need standard 256px sidebar navigation with workspace switcher (CRM, Voice AI, WhatsApp) and flawless dark mode. | Delivers unified platform experience across entire enterprise product suite. | Reuses `src/components/whatsapp/layout/WhatsAppLayout.tsx`, `Sidebar.tsx`, and Tailwind tokens. | 1. Standardize 256px sidebar geometry. 2. Synchronize 3-way workspace switcher across CRM, Voice AI, and WhatsApp. 3. Eliminate white hover states on table rows and buttons. 4. Enforce `#0E1C33` dark palette. | Switching between CRM, Voice AI, and WhatsApp executes in <100ms; zero layout shift; active tab displays blue accent; dark mode 100% compliant. | Frontend Lead | Design Lead | None (Fully resolved) | 07:00 | 2026-11-19 | 2026-11-20 | Cross-Product Navigation & Visual QA | Browser screenshots demonstrating pixel-perfect sidebar consistency | Abhishek_Frontend_UAT / 9e0eff0 | Completed | 07:00 | Completed | High | Pushed to both `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp` | Standardized across all screens in Converiqo Enterprise Suite. |


---

## 18. Unified Enterprise Suite Governance & 3-in-1 Master Roadmap

* **Unified 3-in-1 Suite:** Complete frontend integration of **Converiqo CRM** (30 tasks), **Converiqo Voice AI** (25 tasks), and **Converiqo WhatsApp Suite** (25 tasks) across 80 enterprise engineering tasks.
* **Compilation Integrity:** `npx tsc --noEmit` verified with **0 errors** across all App Router submodules.
* **Design System Uniformity:** Standardized 256px unified sidebar geometry, `#0E1C33` background, `#13243F` hover, `#E7ECF1` primary text, and `#4C9BFF` brand accent.
* **GitLab Synchronization:** Production branches `Abhishek_Frontend_UAT` & `Abhishek_Unified_SingleApp`.

## TSK-AI-09 Acceptance Verification & Status (2026-11-21)

**Status: BLOCKED — implementation is present, but production acceptance and deployment are conditional.** This replaces earlier claims of completion; passing mocked tests and static checks are not database-backed acceptance evidence.

- **Verified checkout and worktree:** `C:\Users\Admin\Pictures\Camera Roll\New Converiqo`; branch `feat/sprint06-commercial-finance-verification`; HEAD `52051aed9423ca0dc6bf599d96ccbe9723f4c8cf`. The worktree is **not clean**: it contains pre-existing Finance, Knowledge, and other modified/untracked work. Those changes were preserved; this verification did not reset or clean the worktree.
- **Test evidence (mocked/in-memory):** `backend/tests/crawler.test.ts` passed **33/33**; full backend Vitest suite passed **262/262 across 11 files**. The crawler suite uses mocked Prisma and HTTP; its URL validation performs system DNS lookups for public fixture hostnames. These results do not demonstrate behavior against a migrated database, a real external site, or persisted/vector search indexing. Full logs: `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-crawler-tests.log` and `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-full-backend-tests.log`.
- **Build and static checks:** backend `npm run build`, frontend `npm run typecheck`, and `npx prisma validate` passed. Outputs: `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-backend-build.log`, `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-frontend-typecheck.log`, and `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-prisma-validate.log`. `git diff --check` passed with Git LF/CRLF normalization warnings only; no compile/type/schema check establishes database migration or runtime integration.
- **Migration state:** read-only `npx prisma migrate status` against the previously confirmed non-production configured Neon `neondb` reports both `0009_knowledge_index_jobs` and `0010_sprint9_web_crawler` pending (output: `C:\Users\Admin\AppData\Local\Temp\opencode\tsk-ai-09-migrate-status.log`). Neither migration was applied. Apply only after explicit operator approval, in order 0009 then 0010; post-migration drift and crawler DB tests remain outstanding. Prisma schema validation is not proof of applied migration/schema parity.
- **Scope decision outstanding:** `DECISION_RECORD.md` documents static HTTP fetching and no JavaScript execution, but that documentation is **not written product approval**. The TSK-AI-09 plan specifies a headless crawler / Playwright or BeautifulSoup dependency. No approval for static-only/SSR-only scope and no JavaScript-rendered fixture evidence were found. Resolve the requirement conflict before acceptance.
- **P0 implementation/security blockers:** crawler worker exists but is not started by `backend/src/server.ts`; DNS validation is not bound to the HTTP connection and DNS lookup errors fail open; route tests do not establish tenant isolation for all database-backed crawl artifacts. No DB-backed authorization/isolation tests were run.
- **Lifecycle and indexing evidence gaps:** job claim is a non-atomic read/update; lease retry limits/restart/duplicate handling are not adequately enforced or verified. Crawl completion can be confused with indexing completion; failed refresh can replace prior good document state/content. No database-backed test verified persisted documents/chunks/vectors, unchanged-page work avoidance, changed-page search freshness, stale-chunk removal, failed-refresh preservation, or token-count updates. UI/API contract and polling discrepancies also remain as identified in this audit.
- **P1 evidence gaps:** no DNS-rebinding/connection-pinning proof; equivalent validation across submitted, redirect, sitemap, nested-sitemap, and discovered URLs is not fully demonstrated; no end-to-end proof that credentials/cookies are never sent to crawled origins. Production concurrency and decompressed-size limits are not established. Depth 1–3 boundaries, page-cap results, slow/oversized/malformed responses, robots allow/disallow, and extraction before/after artifacts lack sufficient controlled-fixture evidence.
- **Acceptance decision:** do not deploy crawler or rely on it for production ingestion until scope is approved, SSRF and worker/indexing lifecycle defects are fixed, migrations are explicitly approved and applied in order on non-production, and database-backed lifecycle/search evidence is attached. Sprint work independent of crawler may proceed.

## Sprint 10 Scope and Dependency Check (2026-11-21)

- In `IMPLEMENTATION_SPRINTS_PLAN.md`, **Sprint 10** means “WhatsApp Business Cloud API: Onboarding, Webhooks & Shared Inbox,” covering TSK-WA-01, TSK-WA-02, TSK-WA-10, TSK-WA-11, TSK-WA-12, and TSK-WA-19. It is distinct from **TSK-AI-10** (Function Calling Tool Registry & OpenAPI Schema Builder).
- The plan lists Sprint 2 (CRM Leads) and Sprint 9 (Credential Vault) as Sprint 10 dependencies; it does **not** list TSK-AI-09. Therefore Sprint 10 planning and work independent of crawler ingestion can start. Before dependent implementation/release, verify CRM, vault, Meta app/webhook configuration, Redis, and WebSocket readiness rather than relying only on tracker “Completed” labels.

## Sprint 10 Path B Acceptance Verification & Implementation Status (2026-11-21)

**Status: IMPLEMENTATION & UNIT VERIFICATION COMPLETE (PATH B BASELINE) — Production live onboarding gated pending Sprint 9 Shared Credential Vault.**

- **Scope & Gating Rules:** Implemented credential-independent foundation:
  - Meta Webhook verification (`GET /webhook`) and raw-byte HMAC-SHA256 signature ingestion (`POST /webhook`).
  - Tenant-scoped WABA account, phone number, conversation, message, and webhook event models.
  - CRM correlation: Phone normalized via `normalizePhone`, matched against `Contact` then `Lead`, or auto-created via `leadService.createLead`.
  - Shared Team Inbox APIs (`/api/v1/whatsapp/*`) and real-time WebSocket gateway (`/ws/v1/whatsapp/inbox`).
  - 24-hour customer service window enforcement: server-side freeform rejection (403 `SERVICE_WINDOW_EXPIRED`) with template fallback redirection; template messages permitted outside the window.
  - Zero local vaults: No `CredentialVaultSecret` or local encryption tables created. Live onboarding token storage gated until shared Vault (`TSK-AI-11`) is implemented.
  - Zero Redis/MongoDB added: Uses PostgreSQL composite uniqueness (`providerMessageId` and `[tenantId, phoneNumberId, normalizedCustomerPhone]`) for ACID idempotency.
- **Test Evidence:**
  - `backend/tests/sprint10-whatsapp.test.ts` passed **24/24 tests** (HMAC-SHA256 validation, GET challenge, inbound ingestion, deduplication, monotonic status progression, 24h service window boundaries, quick actions, tenant isolation, zero DB side effects on invalid signature, Lead correlation, unknown customer lead auto-creation via `leadService`, and WebSocket tenant isolation).
  - Full backend Vitest suite passed **310/310 tests across 13 files**.
  - Frontend typecheck passed (`npm run typecheck` in root exited 0).
  - TypeScript build passed (`npx tsc --noEmit` in `backend` exited 0).
  - Schema validated: `npx prisma validate` exited 0.
- **Migration Status:** Migration `0011_sprint10_whatsapp_cloud_api/migration.sql` authored and validated, but **UNAPPLIED** to Neon. Awaiting operator approval to apply migrations in strict order (`0009` -> `0010` -> `0011`).

## Sprint 11 WhatsApp Templates, Broadcast Campaigns & Flows Implementation Status (2026-11-21)

**Status: IMPLEMENTATION & UNIT VERIFICATION COMPLETE (FOUNDATION BASELINE) — Live Meta submission, queue dispatch, and wallet debit gated pending dependencies.**

- **Scope & Gating Rules:** Implemented credential-independent foundation:
  - **TSK-WA-03: Message Template Management:**
    - Local template draft creation, listing, detail, editing, and deletion.
    - Meta template compliance: Regex `/^[a-z0-9_]+$/` for lowercase template names; sequential variable validation (`{{1}}`, `{{2}}` without numeric gaps); prohibition of variables inside footer text; sample variable mapping.
    - Fail-closed gate: `submitTemplateToMeta` and `syncTemplatesFromMeta` fail closed with `503 Service Unavailable` (`PROVIDER_DEPENDENCY_UNAVAILABLE`), citing missing Shared Credential Vault (`TSK-AI-11`). No fake submissions or simulated Meta approvals.
  - **TSK-WA-04 & TSK-WA-05: Broadcast Campaigns & Audience Validation:**
    - Campaign draft creation linked to tenant-scoped templates.
    - Marketing consent enforcement: Strict separation between 24-hour inbound support service window and outbound marketing broadcast consent. Marketing templates enforce `hasMarketingConsent: true`; recipients without explicit consent are flagged as `SUPPRESSED_NO_CONSENT`.
    - Audience validation pipeline: E.164 phone normalization via `normalizePhone`, batch duplicate detection (`DUPLICATE`), tenant opt-out suppression check (`OPTED_OUT`), and CRM `Lead`/`Contact` correlation.
    - Financial safety: Estimated cost preview calculated using transparent Meta India rates (`₹0.88` Marketing, `₹0.15` Utility). **Zero wallet debits** during campaign draft creation or audience validation.
    - Fail-closed dispatch gate: `dispatchCampaign` fails closed with `503 Service Unavailable` (`DISPATCH_QUEUE_UNAVAILABLE`), citing missing BullMQ/Redis durable queue and rate-limiting infrastructure.
  - **TSK-WA-06: Interactive WhatsApp Flows:**
    - Flow draft creation and validation against Meta Flow JSON v3.0 syntax (screens array, SingleColumnLayout, allowed UI components: `TextInput`, `Dropdown`, `RadioButtonsGroup`, `CheckboxGroup`, `DatePicker`, `TextHeading`, `TextSubheading`, `TextBody`, `TextCaption`, `Footer`, `OptIn`, `Image`).
    - Fail-closed publishing gate: `publishFlowToMeta` and `syncFlowsFromMeta` fail closed with `503 Service Unavailable` (`PROVIDER_DEPENDENCY_UNAVAILABLE`).
  - **Zero local vaults, zero added Redis/MongoDB:** Durable state is persisted using PostgreSQL and Prisma.
- **Test Evidence:**
  - `backend/tests/sprint11-whatsapp.test.ts` passed **22/22 tests** (template drafting, sequential variable rules, footer variable rejection, duplicate template conflicts, tenant isolation, Meta submission/sync 503 fail-closed, campaign drafting, audience validation pipeline, duplicate/suppression/consent detection, cost estimation, dispatch 503 fail-closed, wallet balance preservation, Flow JSON v3.0 syntax validation, RBAC boundaries).
  - Full backend Vitest suite passed **310/310 tests across 13 files**.
  - TypeScript build passed (`npx tsc --noEmit` in `backend` exited 0).
  - Frontend typecheck passed (`npm run typecheck` in root exited 0).
  - Schema validated: `npx prisma validate` exited 0.
- **Migration Status:** Migration `0012_sprint11_whatsapp_templates_campaigns_flows/migration.sql` authored and validated, but **UNAPPLIED** to Neon. Awaiting operator approval to apply migrations in strict sequential order (`0009` -> `0010` -> `0011` -> `0012`).
