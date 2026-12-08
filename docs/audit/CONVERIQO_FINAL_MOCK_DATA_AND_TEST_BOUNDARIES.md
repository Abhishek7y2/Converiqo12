# CONVERIQO ENTERPRISE — FINAL MOCK DATA & TEST BOUNDARIES AUDIT
**Document Code:** CE-MOCK-AUDIT-2026  
**Auditor:** Principal Enterprise Software Architect & QA Lead  
**Audit Date:** November 25, 2026  
**Standard:** Strict Non-Negotiable Mock Acceptance Criteria  

---

## 1. Executive Summary: The Dual-Reality Architecture

A rigorous, repository-wide search was executed to uncover all hardcoded business metrics, static fixtures, test doubles, `localStorage` dependencies, and fallback handlers. The audit revealed a pronounced **Dual-Reality Architecture**:

* **Backend Reality:** The Fastify server (`backend/`) connects directly to Neon Serverless PostgreSQL using Prisma ORM, executes real SQL aggregations, performs RFC 5322 and E.164 normalization, validates Meta HMAC SHA-256 signatures, and routes neural voice synthesis to Sarvam AI.
* **Frontend Presentation Reality:** Multiple core pages in the Next.js frontend (`Abhishek_Yadav_frontend_UAT11/.../src/`) bypass the live backend routes and render static fixtures, mock arrays, or browser `localStorage` entries directly.

---

## 2. Complete Inventory of Mocks, Fixtures & Storage Fallbacks

| Mock / Fixture Identifier | Exact Source Path | Simulates / Contains | Consumer(s) | Production Reachable? | Labeled as Demo in UI? | Silent Fallback on Error? | Acceptance Verdict |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`mockWhatsAppData.ts`** | `src/data/mockWhatsAppData.ts` (789 lines) | WhatsApp chats, messages, contacts, templates, campaign stats | 14 WhatsApp views in `src/features/whatsapp/` | **YES** (Direct import in prod bundle) | **NO** (Appears as live chats) | **YES** (Default state) | **FAIL** |
| **`INITIAL_LEADS`** | `src/data/leadsData.ts` | 6 static CRM leads with contact details & stages | `src/app/(crm)/crm-leads/page.tsx` (Lines 41, 54, 137, 606) | **YES** | **NO** | **YES** (Catches error and loads `INITIAL_LEADS`) | **FAIL** |
| **`CONVERIQO_CRM_LEADS`** | Browser `localStorage` | Serialized JSON array of mutated CRM leads | `src/app/(crm)/crm-leads/page.tsx` (Line 142) | **YES** | **NO** | **YES** | **FAIL** |
| **`creditBillingMockService`**| `src/services/creditBillingMockService.ts` | Wallet balance, invoices, transaction history | Billing & Subscription UI views | **YES** | **NO** | **YES** | **FAIL** |
| **`CallLogsTab.tsx` Mock Rows**| `src/app/voice/agents/[id]/components/CallLogsTab.tsx` | Historical calls for Jonathan Pierce, Elena Rostova, Marcus Sterling | Voice Agent Studio Tab 10 | **YES** | **NO** | Static JSX | **FAIL** |
| **`CallTranscriptModal` Dialogue**| `src/features/voice/components/CallTranscriptModal.tsx` | Robert Anderson 2m 45s audio transcript & sentiment | Voice Dashboard Call Details | **YES** | **NO** | Default if no ID passed | **FAIL** |
| **Static SVG Volume Trend**| `src/app/voice/dashboard/page.tsx` | Call volume & quality wavy bezier curve | Telephony Command Center | **YES** | **NO** | Renders SVG if `calls < 5` | **FAIL** |
| **Static 94.2% Donut Chart**| `src/app/voice/dashboard/page.tsx` | Call resolution breakdown donut chart | Telephony Command Center | **YES** | **NO** | Renders 94.2% if no calls | **FAIL** |
| **Hardcoded 94.2% Success Badge**| `src/app/voice/agents/page.tsx` | Average success rate metric badge | Voice Agents Directory | **YES** | **NO** | Hardcoded string | **FAIL** |
| **`mockDb.ts` Test Store**| `backend/tests/mockDb.ts` (140 lines) | In-memory arrays for 30 Prisma models | Vitest test suite (`sprint1.test.ts` to `sprint15.test.ts`)| **NO** (Test only) | N/A (Tests) | N/A | **PASS (Test Double)** |

---

## 3. Evaluation Against Non-Negotiable Mock Acceptance Criteria

### Criterion 1: Clear Labeling in UI
* **Requirement:** All mock or demo data must be explicitly labeled as such in the user interface (e.g., "[DEMO DATA]" banner).
* **Observed Reality:** **FAILED.** 
  - `mockWhatsAppData.ts` renders inside `ChatInbox.tsx` with active timestamps, green status indicators, and delivery ticks without any demo watermark.
  - `INITIAL_LEADS` renders on `/crm-leads` as legitimate customer records.
  - The `94.2%` badge on `/voice/agents` is displayed directly adjacent to live counters (`0 Total Agents`, `0 Calls Handled`).

### Criterion 2: Isolation from Production Configuration & Persistence
* **Requirement:** Mock data must be isolated from production configuration and cannot contaminate persistent databases.
* **Observed Reality:** **PARTIALLY COMPLIANT.**
  - Mocks do not corrupt the Neon PostgreSQL database because frontend mock views never issue write mutations to backend tables.
  - However, they completely mask production database rows from user view.

### Criterion 3: Prevention of Silent Fallbacks on Live API Errors
* **Requirement:** A failed live API request must display an explicit error/retry state; it must never silently revert to displaying mock data.
* **Observed Reality:** **FAILED.**
  - In `src/app/(crm)/crm-leads/page.tsx` (Lines 605–607):
    ```typescript
    } catch (err) {
      console.error("Failed to fetch leads from backend:", err);
      setLeads([...INITIAL_LEADS]); // SILENT FALLBACK TO MOCK DATA
    }
    ```
  - When the backend is offline or returns an HTTP error, the user is silently shown mock records without knowing the network call failed.

### Criterion 4: Prevention of Outbound Mutations & Side Effects
* **Requirement:** Mock flows must never trigger real outbound WhatsApp messages, phone calls, SMS alerts, or payments.
* **Observed Reality:** **COMPLIANT (SAFE).**
  - Mocks do not contain valid API credentials and do not trigger outbound webhooks or SIP trunking calls.

### Criterion 5: Test Verification of Success and Provider Failure States
* **Requirement:** Automated tests must verify both mock success and relevant API/provider failure states.
* **Observed Reality:** **COMPLIANT IN BACKEND, FAILED IN FRONTEND.**
  - Backend Vitest test suite thoroughly tests provider failure states (`SERVICE_WINDOW_EXPIRED`, `UNAUTHORIZED`, `TOOL_EXECUTION_BLOCKED`, `CYCLE_DETECTED`).
  - Frontend lacks component tests verifying error states for disconnected views.

---

## 4. Test Double Analysis: `backend/tests/mockDb.ts`

The backend test suite heavily relies on `mockDb.ts`:
* **Structure:** In-memory store containing arrays for `tenants`, `users`, `leads`, `contacts`, `pipelines`, `deals`, `tasks`, `documents`, and `whatsappMessages`.
* **Implication:** The 94 passing sprint tests verify controller logic, Zod validation schemas, RBAC middleware, and business algorithms against an in-memory test double. They do **not** verify live Neon PostgreSQL query performance, raw SQL migrations, pgvector HNSW index execution, or connection pooling.
* **Evidence Level:** All sprint tests must be classified as **MOCK-BASED VERIFIED**, not **ISOLATED-INTEGRATION VERIFIED**.

---

## 5. Mock Elimination Plan

```mermaid
flowchart LR
    subgraph CurrentDisconnection["Current Disconnected State"]
        F1["crm-leads/page.tsx"] -->|Import| M1["INITIAL_LEADS"]
        F1 -->|Fallback| M2["localStorage: CONVERIQO_CRM_LEADS"]
        F2["ChatInbox.tsx"] -->|Import| M3["mockWhatsAppData.ts"]
        F3["CallLogsTab.tsx"] -->|Hardcoded| M4["Static Call Rows"]
    end

    subgraph ProposedConnected["Phase 0 & Phase 1 Remediation"]
        F1_NEW["crm-leads/page.tsx"] ==>|useQuery| API1["GET /api/v1/leads"]
        F2_NEW["ChatInbox.tsx"] ==>|useQuery + Socket| API2["GET /api/v1/whatsapp/chats"]
        F3_NEW["CallLogsTab.tsx"] ==>|useQuery| API3["GET /api/v1/voice/agents/:id/calls"]
        API1 ==> DB["Neon PostgreSQL"]
        API2 ==> DB
        API3 ==> DB
    end
```

### Exact Remediation Tasks:
1. **Archive and Delete:** Move `src/data/mockWhatsAppData.ts` to `src/data/_deprecated/` and replace all imports with `src/services/whatsappService.ts`.
2. **Remove Silent Catch in CRM:** Remove `setLeads([...INITIAL_LEADS])` from `crm-leads/page.tsx`. Replace with standard React Query error boundary rendering `ErrorMessage` and `RetryButton`.
3. **Dynamic Zero State on Dashboard:** When `totalCalls === 0`, render an explicit empty state:
   - Line chart: Flat horizontal dashed axis with text `"No call traffic recorded for this period"`.
   - Donut chart: Neutral grey ring with `"0.0% / No Calls"`.
