# Stage 5 — `KnowledgeOrchestrator` Architecture Design

**Decision:** **GO (Highest-ROI Next Stage)**

---

## 1. Core Objective
Unify all conversational AI channels (`Voice Playground`, `Twilio PSTN Voice`, `Web Chat`, `WhatsApp AI`, `CRM Copilot`) behind a single TypeScript **`KnowledgeOrchestrator`** (`backend/src/modules/ai-orchestrator/`), enforcing:
- Mandatory **tenant authorization** (`tenantId` from JWT/verified agent binding, never request body).
- Strict **Static Knowledge (RAG) vs. Dynamic Transactional Data (Authorized Live Tools)** separation.
- Grounded responses with **`[ID:n]` EvidenceRegistry** citations and **anti-prompt-injection** `<evidence>` boundaries.

---

## 2. Conceptual 10-Layer Pipeline

```mermaid
flowchart TB
    REQ["Channel Request (Voice / Playground / WebChat / WhatsApp / CRM)"] --> L1["1. Tenant & ACL Guard (QueryScope)"]
    L1 --> L2["2. Query Classifier (STATIC_KB | DYNAMIC_TXN | HYBRID | CHITCHAT)"]
    L2 -->|CHITCHAT| L8["8. Grounded LLM Reply"]
    L2 -->|STATIC_KB / HYBRID| L4["4. Hybrid RAG (knowledgeService.searchKnowledge)"]
    L2 -->|DYNAMIC_TXN / HYBRID| DYN["3. Authorized Live Business Tools (CRM / Orders / Appointments)"]
    L4 --> L5["5. Reranker (Cohere / Mock)"]
    L5 --> L6["6. Context Assembly (BPE Token Budget)"]
    L6 & DYN --> L7["7. EvidenceRegistry & Prompt Guard (<evidence id='0'>...</evidence>)"]
    L7 --> L8
    L8 --> L9["9. Citation Validator & TTS Bracket Stripper"]
    L9 --> L10["10. Observability (MetricsService + Pino ragRunId)"]
```

---

## 3. Static KB vs. Dynamic Business Data Boundary (Non-Negotiable)

| Query Type | Example | Allowed Data Source | Forbidden Behavior |
| :--- | :--- | :--- | :--- |
| **`STATIC_KB`** | *"What is your 30-day refund policy?"* | `knowledgeService.searchKnowledge` (`documentIds` scoped to agent/tenant) | Guessing policy without `<evidence>` |
| **`DYNAMIC_TXN`** | *"Where is my order #12345?"* / *"What is my appointment time?"* | Authorized read-only tool (`OrderTool`, `AppointmentTool`, `CrmLeadTool`) scoped by `tenantId` + verified caller | **NEVER** use RAG or LLM memory to guess live order/payment/booking status |
| **`HYBRID`** | *"Can I cancel order #12345 under your refund policy?"* | Both `OrderTool` (live status) + `knowledgeService.searchKnowledge` (refund policy) | Blending unverified facts |
| **Missing Tool / Unverified Caller** | Unauthenticated caller asks for order status | Grounded verification prompt (*"Please verify your phone/order ID..."*) | Returning another customer's record or inventing status |

---

## 4. Key Module Contracts (`backend/src/modules/ai-orchestrator/`)
- `orchestrator.service.ts`: `respond(input: OrchestratorRequest): Promise<OrchestratorResponse>`
- `query-classifier.ts`: Deterministic fast-path rules (greetings, order/invoice/appointment keywords) + optional lightweight LLM fallback.
- `dynamic-tools.registry.ts`: Tenant-scoped read-only adapters wrapping existing `prisma.lead`, `prisma.order`, `prisma.appointment`, `prisma.invoice` (replaces blocked `503` stub safely for read-only verified queries).
- `evidence-registry.ts`: Assigns `[ID:0]`, `[ID:1]` handles, deduplicates by `(chunkId, sha256)`, wraps in `<evidence>` XML tags.
- `citation-validator.ts`: Maps `[ID:n]` to `citations[]` and strips `[ID:n]` before TTS audio synthesis so voice calls sound natural.
- `observability`: Calls `metricsService.recordVectorSearch()` and logs `{ ragRunId, tenantId, channel, classification, retrievalMs, llmMs, citationCount }` (zero PII/secrets).
