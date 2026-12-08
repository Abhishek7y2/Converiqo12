# Converiqo Enterprise Suite — Master Sprint Implementation Blueprint & RAG Architecture

**Document Version:** 1.0.0-PROD-BLUEPRINT  
**Author:** Principal Software Architect, Senior Full-Stack & AI Systems Architect  
**Scope:** CRM Core + Voice AI Telephony + WhatsApp Cloud API + 7-Stage World-Class RAG Engine  
**Frontend Context:** Next.js 15.5.7 App Router | React 19.2.1 | TypeScript 5 | Tailwind CSS v4  
**Target Backend:** Node.js (Fastify/TypeScript) Core API + Python (FastAPI) RAG Microservice + LiveKit Media Plane  
**Polyglot Storage:** PostgreSQL 16 (pgvector) + MongoDB 7.0 + Redis 7.2 Cluster + AWS S3 / Cloudflare R2  
**Date:** November 20, 2026  

---

# SECTION 1: THE DEFINITIVE WORLD-CLASS RAG ARCHITECTURE SPECIFICATION

In the Converiqo Enterprise Suite, the RAG engine powers two drastically different conversational interfaces:
1. **Real-time Voice AI:** Requires ultra-low latency (<35ms vector retrieval, <1,200 token context budget) so total conversation round-trip latency stays strictly under **500ms**.
2. **Asynchronous WhatsApp Business AI:** Requires rich, comprehensive context, formatted markdown (*bold*, bullet points), verifiable document citations, and interactive CTA buttons.

A "naive RAG" setup (simple character chunking + basic cosine search) will fail in production because:
- Document tables (e.g. pricing slabs, GST rates, product SKUs) get chopped in half, causing the LLM to invent prices.
- Character-based chunking truncates surrounding context, leading to incomplete or hallucinated policies.
- Generic vector distance does not capture keyword specificity (e.g., searching for SKU code `SIP-ENT-100`).

To solve this, Converiqo implements a **7-Stage Advanced Cognitive RAG Engine**.

---

## 1.1 The Selected Chunking Models & Strategies: Architectural Decision

We evaluated 10 chunking strategies and selected the **Converiqo Hybrid Document-Aware Standard**:

```
                                 [ Ingested Document ]
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
          [ Structured Data ]                           [ Unstructured Prose ]
          (CSV, XLSX, Catalogs)                         (PDF, DOCX, Web URLs)
                    │                                             │
                    ▼                                             ▼
       [ Table-Aware Delimited ]                     [ Hierarchical Parent-Child ]
       - Row-to-KeyValue Transposition               - Parent Chunk: 1,200 - 1,500 tokens
       - Full row preserved as 1 chunk               - Child Chunks: 250 - 300 tokens
       - Never splits SKU, Price, GST                - Markdown heading hierarchy preserved
                    │                                             │
                    └──────────────────────┬──────────────────────┘
                                           │
                                           ▼
                            [ Unit-Normalized Embeddings ]
                            (OpenAI text-embedding-3-small)
                                           │
                                           ▼
                                [ PostgreSQL pgvector ]
                                  (HNSW Graph Index)
```

### Strategy 1: Hierarchical Parent-Child Chunking (Primary Text Standard)
* **Child Chunk (Search Index):** Sliced to **250 – 300 tokens** with a 30-token overlap using `tiktoken` (`cl100k_base`). These small, highly focused chunks contain zero noise and yield extremely high cosine similarity scores during vector search.
* **Parent Chunk (Context Container):** Sliced to **1,200 – 1,500 tokens** covering the full logical section, its parent headings (`# Document > ## Policy > ### Terms`), and surrounding paragraphs.
* **Runtime Behavior:** The query searches child chunk vectors in `document_chunks`. Once the top child chunks are retrieved, the RAG engine fetches the corresponding `parent_content` from `parent_chunks` and injects that into the LLM context. This guarantees high search precision *without* truncating the context needed for synthesis.

### Strategy 2: Table-Aware Delimited Chunking (Pricing & Catalogs Standard)
* When parsing Excel (`.xlsx`) or CSV pricing and product catalogs, standard token slicing is strictly prohibited.
* Each row is transposed into a self-contained semantic statement:
  ```text
  [Document: Pricing_Master_2026.xlsx | Sheet: Telephony | Section: Virtual DIDs]
  Item: National Virtual DID (India) | SKU: DID-IND-01 | Setup Fee: ₹1,500 | Monthly Rental: ₹450 | Per-Minute Inbound: ₹0.45 | GST Rate: 18% | Carrier: Tata Telephony
  ```
  This ensures that SKU, price, tax, and features are never separated into different chunks.

---

## 1.2 The Selected Embedding Models: Architectural Decision

| Evaluated Model | Dimensions | MTEB Score | Latency (P95) | Cost / 1M Tokens | Verdict & Selection |
|---|---|---|---|---|---|
| **OpenAI `text-embedding-3-small`** | **1,536** | **62.3** | **~42ms** | **$0.02** | **SELECTED AS PRIMARY PRODUCTION STANDARD** |
| OpenAI `text-embedding-3-large` | 3,072 | 64.6 | ~95ms | $0.13 | Overkill memory consumption in pgvector; reserved for legal/audit |
| Google Gemini `text-embedding-004`| 768 | 63.8 | ~48ms | $0.025 | Secondary cloud fallback provider |
| Cohere `embed-multilingual-v3.0` | 1,024 | 64.5 | ~60ms | $0.10 | Specialized fallback for Hindi / Hinglish multi-language queries |
| Open-Source `bge-m3` | 1,024 | 64.8 | Self-hosted | Compute cost | Recommended for future on-premise deployments |

### Why OpenAI `text-embedding-3-small` is the Gold Standard for Converiqo:
1. **Sub-45ms Embedding Latency:** In voice calls, query embedding must happen in under 50ms. `text-embedding-3-small` consistently beats larger models in speed.
2. **Compact pgvector Index:** 1,536 dimensions require only ~6.14 GB RAM for 1,000,000 indexed chunks on PostgreSQL, fitting comfortably within standard cloud database instances.
3. **Native Matryoshka Support:** Can be shortened to 512 or 768 dimensions without significant loss of recall if extreme memory optimization is needed.

---

## 1.3 Vector Similarity Maintenance & Mathematical Indexing

### 1. Mathematical L2 Unit Normalization:
Every embedding vector $\mathbf{v}$ generated by the embedding pipeline is normalized to unit Euclidean length before insertion:
$$\hat{\mathbf{v}} = \frac{\mathbf{v}}{\|\mathbf{v}\|_2} = \left( \frac{v_1}{\sqrt{\sum v_i^2}}, \frac{v_2}{\sqrt{\sum v_i^2}}, \dots, \frac{v_d}{\sqrt{\sum v_i^2}} \right)$$
Because vectors are normalized ($\|\hat{\mathbf{v}}\|_2 = 1.0$), cosine similarity between query $\mathbf{q}$ and document $\mathbf{d}$ simplifies to an inner product dot multiplication:
$$\text{Cosine Similarity}(\mathbf{q}, \mathbf{d}) = \mathbf{q} \cdot \mathbf{d} = \sum_{i=1}^{1536} q_i d_i$$

### 2. PostgreSQL `pgvector` HNSW Graph Index:
Instead of slow IVFFlat lists that require periodic re-indexing, Converiqo creates **HNSW (Hierarchical Navigable Small World)** graphs:
```sql
CREATE INDEX idx_document_chunks_hnsw ON document_chunks 
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
```
* `m = 16`: Number of bidirectional links per graph node (optimal balance between memory and traversal speed).
* `ef_construction = 64`: Search depth during graph construction (guarantees >98% recall).
* `ef_search = 40`: Dynamic runtime search parameter for sub-15ms queries.

### 3. Hybrid Retrieval: Dense + Sparse Reciprocal Rank Fusion (RRF):
Vector search alone misses alphanumeric codes (e.g. `SKU-IND-409`). We execute parallel dual-retrieval:
* **Dense Retrieval:** Vector cosine search on `embedding` (Top-25 nearest chunks via `<#>`).
* **Sparse Lexical Search:** BM25 full-text ranking on PostgreSQL GIN index `to_tsvector('english', content)` (Top-25 keyword matches).
* **Reciprocal Rank Fusion (RRF):**
  $$RRF\_Score(d) = \sum_{m \in \{Dense, Sparse\}} \frac{1}{60 + Rank_m(d)}$$
  Produces a merged, ranked candidate list of 25 chunks combining semantic understanding with exact keyword matches.

### 4. Cross-Encoder Neural Re-Ranking:
* Model: **Cohere Rerank v3** (or self-hosted **BGE-Reranker-large**).
* Takes the top-25 candidates from RRF and scores `(Query, Chunk)` pairs jointly using full cross-attention.
* **Strict Relevance Cutoff:** Chunks with re-rank score $< 0.72$ are discarded.
* Top 3–4 precision chunks are selected, their corresponding Parent Chunks are loaded, and the context is passed to the LLM.

### 5. Deterministic Zero-Hallucination Guardrails:
* If the highest re-ranking score is $< 0.65$, the system triggers the **Fallback Circuit Breaker**:
  *"I don't have the exact verified documentation on that right now. Let me connect you directly with our senior solutions specialist."*
* Every generated fact includes an inline source citation: `[Doc: Converiqo_Pricing_2026.pdf, Page 4]`.

---

# SECTION 2: 16-SPRINT IMPLEMENTATION ROADMAP & PROMPTS

Below is the complete, dependency-ordered sprint roadmap covering all 80 tasks across CRM, Voice AI, and WhatsApp. Each sprint includes an **Executable Sprint Prompt** designed to guide immediate implementation.

---

## SPRINT 1: Backend Foundation, Polyglot Database Setup & Auth Engine

### Metadata:
* **Sprint Focus:** Infrastructure, Database Schemas, Multi-Tenant Partitioning, JWT & RBAC Engine.
* **Covered Tasks:** `TSK-CRM-29` (Enterprise RBAC), `TSK-WA-24` (Multi-number RBAC & Scopes).
* **Dependencies:** None.

### Technical Scope & Deliverables:
1. Initialize Node.js backend workspace with TypeScript, Fastify (or Express), and Prisma ORM.
2. Setup PostgreSQL 16 with `vector`, `uuid-ossp`, and `pg_trgm` extensions enabled.
3. Configure MongoDB 7.0 for unstructured logs and Redis 7.2 for caching and task queues.
4. Create database migrations for base schemas: `tenants`, `users`, `roles`, `permissions`, and `user_roles`.
5. Implement JWT Authentication service (15-min Access Tokens + 7-day Refresh Tokens stored in Redis).
6. Implement `tenantGuard` and `rbacGuard` middlewares enforcing tenant isolation (`WHERE tenant_id = :current_tenant_id`) and role permission scopes.

### Executable Sprint Prompt:
```text
SPRINT 1 EXECUTION PROMPT:
Act as Principal Backend Architect and Database Engineer.
Implement Sprint 1 for Converiqo Enterprise Suite:
1. Initialize the backend project under `backend/` using Node.js, TypeScript, Fastify, and Prisma ORM.
2. Create the Prisma schema file `prisma/schema.prisma` containing:
   - Tenant entity with fields: id (UUID), companyName, subdomain, subscriptionTier, telephonyBalance, whatsappBalance, timestamps.
   - User entity with fields: id (UUID), tenantId (FK), email, passwordHash, firstName, lastName, phone, isActive, timestamps.
   - Role and Permission entities with Many-to-Many mapping for granular permissions (leads:read, leads:write, campaigns:dispatch, etc.).
3. Write database migration scripts and enable PostgreSQL extensions: `vector`, `uuid-ossp`, and `pg_trgm`.
4. Implement JWT authentication module (`src/modules/auth/`):
   - POST /api/v1/auth/login: Validates credentials, issues access token (15m) and refresh token (7d).
   - POST /api/v1/auth/refresh: Rotates refresh token in Redis.
   - POST /api/v1/auth/logout: Blacklists refresh token in Redis.
5. Implement `tenantGuard.ts` and `rbacGuard.ts` middleware. Ensure all routes strictly validate tenant context and return 401 Unauthorized or 403 Forbidden on violation.
6. Verify with integration tests using Vitest/Supertest. Definition of Done: All auth endpoints return 200/201, Prisma migrations run cleanly with zero errors, and RBAC matrix blocks unauthorized access.
```

---

## SPRINT 2: CRM Core: Leads Engine, Ingestion, Scoring & Attribution

### Metadata:
* **Sprint Focus:** Leads CRUD, Multi-Facet Filtering, Ingestion Sources, Lead Scoring & Attribution.
* **Covered Tasks:** `TSK-CRM-01` (Lead Table & Filters), `TSK-CRM-02` (Lead 360 & Timeline), `TSK-CRM-04` (Source Attribution), `TSK-CRM-06` (Dashboard KPIs).
* **Dependencies:** Sprint 1 (Tenant DB & Auth).

### Technical Scope & Deliverables:
1. Create `leads`, `lead_sources`, and `lead_activity_timeline` Prisma models.
2. Implement `GET /api/v1/leads` with multi-facet query filtering (search debounce, status, tags, score, date range) and server-side cursor/offset pagination.
3. Implement `POST /api/v1/leads` with automatic deduplication check on `phone_number` and `email`. If duplicate found, increment `re_enquired_count` and move status to `Revived`.
4. Build deterministic lead scoring algorithm (0-100) based on source, company turnover, and interaction signals.
5. Implement `GET /api/v1/analytics/overview` aggregating lead counts (Total, Fresh, Closed, Revived, Re-enquired) with 90-day trend telemetry cached in Redis.

### Executable Sprint Prompt:
```text
SPRINT 2 EXECUTION PROMPT:
Act as Senior Full-Stack & CRM Domain Engineer.
Implement Sprint 2 for Converiqo CRM:
1. Update Prisma schema with `leads` and `lead_sources` entities. Include indexes on `(tenant_id, status)` and `(tenant_id, phone_number)`.
2. Implement Lead Controller & Service (`src/modules/crm/leads/`):
   - GET /api/v1/leads: Supports multi-facet filters (q, status, tags, assignedAgentId, scoreMin, scoreMax, page, limit).
   - POST /api/v1/leads: Validates payload with Zod. Checks for duplicates via phone/email. Calculates initial lead_score. Triggers event `LeadCreated`.
   - GET /api/v1/leads/:id: Returns full Lead 360 profile with linked activity timeline.
   - PATCH /api/v1/leads/:id/status: Updates status (Fresh, Contacted, Qualified, Converted, Lost) with audit log.
   - PATCH /api/v1/leads/:id/score: Re-calculates and persists lead score.
3. Implement Inbound Source Attribution (`src/modules/crm/sources/`):
   - POST /api/v1/sources/webhook: Ingests leads from Google Ads and Meta Lead Gen webhooks, parsing UTM parameters.
4. Implement Analytics Controller (`src/modules/crm/analytics/`):
   - GET /api/v1/analytics/overview: Computes 90-day lead counts and conversion deltas with Redis 5-minute cache.
5. Definition of Done: Connect existing frontend screens `/crm-leads` and `/leads-dashboard` via React Query; verify search, filtering, and lead creation without mock data.
```

---

## SPRINT 3: CRM B2B Accounts, Contacts & Sales Pipeline Kanban

### Metadata:
* **Sprint Focus:** Organizations, Contacts, vCard Generator, Pipeline Stages & Drag-and-Drop Deals.
* **Covered Tasks:** `TSK-CRM-10` (B2B Organizations), `TSK-CRM-11` (Contacts & vCard), `TSK-CRM-12` (Pipeline Kanban), `TSK-CRM-13` (Entity Journey).
* **Dependencies:** Sprint 2 (Leads).

### Technical Scope & Deliverables:
1. Create `organizations`, `contacts`, `deals`, and `deal_stages` database tables.
2. Build Organizations CRUD with GSTIN/PAN regex validation and corporate parent-subsidiary hierarchy.
3. Build Contacts CRUD with RFC 6350 compliant `.vcf` vCard download generator (`GET /api/v1/contacts/:id/vcard`).
4. Build Deals state machine with stages: *Qualification, Demo, Proposal, Negotiation, Closed Won, Closed Lost*.
5. Implement `PATCH /api/v1/pipeline/deals/:id/stage` with atomic transactions and stage deal sum recalculation.

### Executable Sprint Prompt:
```text
SPRINT 3 EXECUTION PROMPT:
Act as Senior Backend Engineer.
Implement Sprint 3 for Converiqo CRM:
1. Define Prisma models for `organizations`, `contacts`, and `deals`. Establish relationships: Organization 1-to-many Contacts, Organization 1-to-many Deals, Deal linked to Contact/Lead.
2. Implement Organization Module (`src/modules/crm/organizations/`):
   - GET /api/v1/organizations, POST /api/v1/organizations (validates GSTIN regex).
3. Implement Contact Module (`src/modules/crm/contacts/`):
   - GET /api/v1/contacts, POST /api/v1/contacts.
   - GET /api/v1/contacts/:id/vcard: Generates standard vCard (.vcf) byte stream for mobile synchronization.
4. Implement Pipeline & Deals Module (`src/modules/crm/pipeline/`):
   - GET /api/v1/pipeline/deals: Returns deals grouped by stage with calculated total value per column.
   - PATCH /api/v1/pipeline/deals/:id/stage: Transitions deal stage, records transition timestamp in `deal_stage_history`, and executes win/loss reason capture.
5. Definition of Done: Connect `/organizations`, `/contacts`, and `/pipeline-management` frontend screens; verify smooth Kanban drag-and-drop state syncing with backend.
```

---

## SPRINT 4: CRM Operations: Follow-ups, Overdue SLA Matrix & Field GPS

### Metadata:
* **Sprint Focus:** Follow-up Scheduler, Countdown Timers, Audit Trail & Field Rep GPS Geofencing.
* **Covered Tasks:** `TSK-CRM-22` (Scheduled Follow-ups), `TSK-CRM-23` (Activity Audit Trail), `TSK-CRM-24` (Field Visits GPS), `TSK-CRM-25` (Task Management).
* **Dependencies:** Sprint 3 (Accounts & Contacts).

### Technical Scope & Deliverables:
1. Create `followups`, `tasks`, `activity_logs`, and `field_visits` database entities.
2. Implement Follow-up Scheduler with BullMQ delayed queue sending reminder alerts before scheduled time.
3. Implement `GET /api/v1/followups` with SLA overdue countdown calculations.
4. Implement Activity Audit Trail streaming reverse-chronological event logs from MongoDB `activity_logs`.
5. Implement Field Visit GPS Geofencing: Haversine formula calculation verifying agent check-in is within **200 meters** of client office coordinates.

### Executable Sprint Prompt:
```text
SPRINT 4 EXECUTION PROMPT:
Act as Full-Stack & Geolocation Systems Engineer.
Implement Sprint 4 for Converiqo CRM:
1. Create Prisma entities for `followups`, `tasks`, and `field_visits`. Setup MongoDB collection `activity_logs` for immutable event streams.
2. Implement Follow-up Service (`src/modules/crm/followups/`):
   - GET /api/v1/followups: Calculates remaining minutes until callback or overdue delta.
   - POST /api/v1/followups: Schedules follow-up and enqueues BullMQ reminder job.
   - PATCH /api/v1/followups/:id/status: Marks done or reschedules.
3. Implement Activity Audit Trail (`src/modules/crm/activity/`):
   - GET /api/v1/activity/audit-trail: Streams filtered events (Calls, Notes, Status Changes).
4. Implement Field Visit GPS Engine (`src/modules/crm/field/`):
   - POST /api/v1/field/checkin: Takes agent GPS (latitude, longitude), calculates Haversine distance against organization address coordinates. Rejects check-in if distance > 200m. Stores signature and photo attachments in S3.
5. Definition of Done: Wire `/followup`, `/activity`, and `/field-visits` frontend screens to real APIs.
```

---

## SPRINT 5: Commercial Finance, GST Invoicing, Quotes & Billing

### Metadata:
* **Sprint Focus:** Product Catalog, Multi-Warehouse Stock, GST Tax Invoices, Quotes & Payment Gateways.
* **Covered Tasks:** `TSK-CRM-14` (Products & Tax), `TSK-CRM-15` (Inventory), `TSK-CRM-16` (Orders & Logistics), `TSK-CRM-18` (GST Invoicing), `TSK-CRM-19` (Quotations), `TSK-CRM-20` (Payments), `TSK-CRM-21` (Tenant Credit Billing).
* **Dependencies:** Sprint 3 (Accounts & Deals).

### Technical Scope & Deliverables:
1. Create `products`, `inventory_items`, `orders`, `invoices`, `invoice_items`, `quotations`, and `wallet_transactions` tables.
2. Build Product Catalog with SKU variants, HSN/SAC codes, and GST slabs (0%, 5%, 12%, 18%, 28%).
3. Build Multi-Warehouse Stock Adjustments with double-entry inventory ledger.
4. Implement GST Tax Invoicing Engine with automatic CGST+SGST (intra-state) or IGST (inter-state) calculation and PDF rendering.
5. Build Quotation-to-Invoice 1-click conversion pipeline.
6. Integrate Razorpay / Stripe payment gateway webhooks for credit wallet recharge.

### Executable Sprint Prompt:
```text
SPRINT 5 EXECUTION PROMPT:
Act as Enterprise Fintech & Systems Engineer.
Implement Sprint 5 for Converiqo Finance:
1. Define Prisma models for products, inventory, orders, invoices, quotations, and wallet.
2. Implement Product & Inventory Engine (`src/modules/finance/products/`):
   - Full CRUD for products with HSN code and GST tax slabs.
   - Stock adjustments with warehouse audit ledger.
3. Implement GST Tax Invoicing Engine (`src/modules/finance/invoices/`):
   - POST /api/v1/invoices: Computes CGST, SGST, IGST to 2 decimal places based on company vs client state code. Generates sequential invoice number (e.g. INV-2026-0001).
   - GET /api/v1/invoices/:id/pdf: Renders branded tax invoice PDF and uploads to S3.
4. Implement Quotations (`src/modules/finance/quotations/`):
   - POST /api/v1/quotations/:id/convert: Copies line items atomically into a new invoice and marks quotation accepted.
5. Implement Tenant Wallet & Credit Topup (`src/modules/finance/billing/`):
   - Integrates Razorpay order creation and webhook verification. On payment success, atomically credits `telephony_balance` and `whatsapp_balance`.
6. Definition of Done: Wire `/products`, `/inventory`, `/invoice`, `/quotation`, and `/credit-billing` frontend pages; verify GST calculations and PDF download.
```

---

## SPRINT 6: Knowledge Base Ingestion Pipeline (PDF, DOCX, CSV & Web Crawler)

### Metadata:
* **Sprint Focus:** File Uploads, S3 Storage, Text Extraction, OCR & Headless Web Crawler.
* **Covered Tasks:** `TSK-AI-07` (Knowledge Hub Ingestion), `TSK-AI-09` (Web URL Crawler & Re-indexing).
* **Dependencies:** Sprint 1 (Base DB & S3 Storage).

### Technical Scope & Deliverables:
1. Create `knowledge_documents` table with status: `Uploading`, `Processing`, `Chunking`, `Embedding`, `Indexed`, `Failed`.
2. Implement multipart file upload endpoint (`POST /api/v1/knowledge/upload`) with SHA-256 deduplication and S3 streaming.
3. Build Python FastAPI microservice (`knowledge_worker/`) consuming background ingestion jobs via Redis.
4. Integrate `PyMuPDF` (fitz) for PDF extraction, `python-docx` for Word documents, and `pandas` for CSV/XLSX catalogs.
5. Integrate Tesseract OCR for scanned PDF images.
6. Build Headless Web Crawler using Playwright to scrape public URLs and sitemaps up to 3 levels deep.

### Executable Sprint Prompt:
```text
SPRINT 6 EXECUTION PROMPT:
Act as Senior AI Ingestion & Data Engineer.
Implement Sprint 6 for Converiqo Knowledge Hub:
1. Setup Python FastAPI microservice under `services/knowledge_engine/` with requirements: fastapi, uvicorn, pydantic, pymupdf, python-docx, pandas, playwright, celery/redis.
2. Implement Document Ingestion API in Node.js Gateway (`src/modules/knowledge/`):
   - POST /api/v1/knowledge/upload: Accepts multipart files (PDF, DOCX, CSV, TXT). Calculates SHA-256 hash. Uploads to S3 bucket `converiqo-knowledge`. Creates record in `knowledge_documents`. Dispatches Celery/BullMQ ingestion job.
3. Implement Python Ingestion Worker (`services/knowledge_engine/ingestion/`):
   - Extracts raw text and tables from PDFs using PyMuPDF.
   - Cleans boilerplate, strips extra whitespace, and extracts document title and hierarchy.
4. Implement Web URL Crawler (`services/knowledge_engine/crawler/`):
   - POST /api/v1/knowledge/crawl-url: Accepts URL and depth (1-3). Uses Playwright to render JS pages, strips navigation/cookie banners, and yields clean markdown text.
5. Definition of Done: Upload 20MB PDF in frontend `/voice/knowledge-hub/file-management`; verify progress bar, text extraction, and status transition to `Processing`.
```

---

## SPRINT 7: The Cognitive RAG Core: Chunking, Embeddings & pgvector HNSW

### Metadata:
* **Sprint Focus:** Parent-Child Chunking, OpenAI Embeddings, PostgreSQL pgvector & HNSW Indexing.
* **Covered Tasks:** `TSK-AI-08` (Vector Embeddings Indexer & Semantic Retrieval).
* **Dependencies:** Sprint 6 (Document Ingestion).

### Technical Scope & Deliverables:
1. Create `parent_chunks` and `document_chunks` tables in PostgreSQL with `vector(1536)` column.
2. Implement **Hybrid Document-Aware Chunking Engine**:
   - Primary: Parent-Child Chunking (1,500 token parent context <---> 300 token search child chunks).
   - Table-Aware Delimited Chunking for CSV/XLSX product catalogs.
3. Implement Embedding Pipeline calling OpenAI `text-embedding-3-small` in batches of 100 chunks.
4. Apply L2 unit normalization ($\|\mathbf{v}\|_2 = 1.0$) on all vectors.
5. Build HNSW index (`m=16`, `ef_construction=64`) and GIN `tsvector` index for BM25 lexical search.
6. Implement Semantic Search Sandbox endpoint `POST /api/v1/knowledge/search`.

### Executable Sprint Prompt:
```text
SPRINT 7 EXECUTION PROMPT:
Act as Principal RAG & Vector Database Architect.
Implement Sprint 7 for Converiqo RAG Core:
1. Create PostgreSQL table `document_chunks` with columns:
   - id (UUID), tenant_id (UUID), document_id (UUID), chunk_index (INT), child_content (TEXT), parent_content (TEXT), token_count (INT), metadata (JSONB), embedding (vector(1536)), created_at (TIMESTAMPTZ).
   - Build HNSW index: `CREATE INDEX idx_chunks_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);`
   - Build GIN index: `CREATE INDEX idx_chunks_gin ON document_chunks USING gin (to_tsvector('english', child_content));`
2. Implement Hybrid Chunking Engine in Python (`services/knowledge_engine/chunking/`):
   - Markdown recursive splitter (512 token parent, 250 token child with 30 token overlap).
   - Table transposition for CSV/XLSX pricing catalogs.
3. Implement Embedding Worker:
   - Batches chunks to OpenAI `text-embedding-3-small`.
   - Normalizes vector to unit length before insertion into pgvector.
   - Implements Redis Semantic Cache to bypass API calls on duplicate chunk text.
4. Implement Search Sandbox API (`POST /api/v1/knowledge/search`):
   - Executes cosine similarity query: `SELECT id, child_content, parent_content, (embedding <#> :query_vector) * -1 AS score FROM document_chunks WHERE tenant_id = :tenant_id ORDER BY embedding <#> :query_vector LIMIT 5;`
5. Definition of Done: Searching a query in frontend `/voice/knowledge-hub` returns top-3 relevant chunks with >85% similarity in <100ms.
```

---

## SPRINT 8: Advanced RAG Optimization: Re-Ranking, Context Packing & Guardrails

### Metadata:
* **Sprint Focus:** Hybrid Retrieval (RRF), Neural Cross-Encoder Re-Ranking, Parent Context Expansion & RAGAS.
* **Covered Tasks:** `TSK-AI-08` (Retrieval Pipeline), `TSK-AI-02` (Prompt Architecture).
* **Dependencies:** Sprint 7 (pgvector & Chunking).

### Technical Scope & Deliverables:
1. Implement Reciprocal Rank Fusion (RRF) combining dense vector search (top 25) and sparse BM25 keyword search (top 25).
2. Integrate Cross-Encoder Neural Re-Ranker using **Cohere Rerank v3** (or self-hosted `BGE-Reranker-large`).
3. Implement Strict Relevance Threshold ($Score > 0.72$); discard noisy chunks.
4. Implement Parent Chunk Context Expansion: Swap top-3 child chunks with their 1,500-token parent context, capped at dynamic token budget (1,200 tokens for Voice AI / 2,000 for WhatsApp).
5. Implement Deterministic No-Answer Fallback Circuit Breaker (if score $< 0.65$, trigger human escalation).
6. Setup RAGAS automated benchmark test suite measuring Faithfulness (>0.92) and Context Recall (>0.86).

### Executable Sprint Prompt:
```text
SPRINT 8 EXECUTION PROMPT:
Act as Senior AI/RAG Performance Engineer.
Implement Sprint 8 for Converiqo Advanced RAG:
1. Implement Hybrid Retrieval Service (`services/knowledge_engine/retriever.py`):
   - Executes parallel Dense (pgvector cosine) and Sparse (PostgreSQL tsvector BM25) queries.
   - Combines results using Reciprocal Rank Fusion: `RRF_Score = SUM( 1 / (60 + Rank_i) )`.
2. Implement Neural Re-Ranking Pipeline:
   - Takes top-25 RRF candidates, passes (query, chunk) pairs to Cohere Rerank v3 API.
   - Filters out candidates with score < 0.72. Slices top-3 precision chunks.
3. Implement Parent Context Assembly:
   - Retrieves `parent_content` for selected child chunks.
   - Truncates context strictly to 1,200 tokens for Voice AI / 2,000 tokens for WhatsApp.
4. Implement Anti-Hallucination & Fallback Guardrails:
   - If highest rerank score < 0.65, returns deterministic fallback flag `FALLBACK_TO_HUMAN`.
   - Injects verifiable citation markers: `[Doc: filename, Page: X]`.
5. Implement RAGAS Benchmark Suite (`tests/rag_eval/`):
   - Computes Faithfulness, Answer Relevance, and Context Precision across 50 gold-standard enterprise QA pairs.
6. Definition of Done: Benchmark report demonstrates >92% Faithfulness and zero hallucination on out-of-domain questions.
```

---

## SPRINT 9: Agentic AI Swarm: Studio, OpenAPI Tools & Credential Vault

### Metadata:
* **Sprint Focus:** Agent Studio, Model Selection, Function Calling Tool Registry & AES-256 Vault.
* **Covered Tasks:** `TSK-AI-02` (Agent Studio), `TSK-AI-03` (Speech Tuning), `TSK-AI-04` (Agent Wizard), `TSK-AI-10` (Tool Registry), `TSK-AI-11` (Credential Vault), `TSK-AI-23` (Chatbot Flows).
* **Dependencies:** Sprint 8 (RAG Engine).

### Technical Scope & Deliverables:
1. Create `voice_agents`, `custom_tools`, and `credential_vault` tables.
2. Implement Agent Studio CRUD (`/api/v1/voice/agents`) supporting LLM selection (`gpt-4o`, `claude-3-5-sonnet`, `gemini-1.5-pro`), temperature, max tokens, and system prompts.
3. Build OpenAPI Tool Registry allowing agents to execute functions (`book_appointment`, `query_property_price`, `create_crm_lead`).
4. Implement AES-256-GCM Encrypted Credential Vault for Twilio, ElevenLabs, OpenAI, and Meta API keys.
5. Build Multi-Step Agent Provisioning Wizard with pre-configured industry templates (Real Estate, Healthcare, Fintech, Support).

### Executable Sprint Prompt:
```text
SPRINT 9 EXECUTION PROMPT:
Act as Senior Agentic AI & Security Engineer.
Implement Sprint 9 for Converiqo Agentic Studio:
1. Define Prisma models for `voice_agents`, `custom_tools`, and `credential_vault`.
2. Implement Credential Vault Module (`src/modules/vault/`):
   - Encrypts API keys (Twilio, ElevenLabs, OpenAI) at rest using AES-256-GCM.
   - POST /api/v1/vault/credentials: Saves and validates third-party API key connectivity.
   - GET /api/v1/vault/credentials: Returns masked strings (e.g. `sk-****1234`) with reveal toggle.
3. Implement Tool Registry Module (`src/modules/agents/tools/`):
   - CRUD for OpenAPI function tools. Validates parameters against JSON Schema v7.
   - Implements safe tool execution sandbox with timeout and permission checks.
4. Implement Agent Studio Service (`src/modules/voice/agents/`):
   - Full CRUD for agent profiles. Binds system prompt, acoustic sliders (speaking rate 0.5x-2.0x, stability), assigned Knowledge Bases, and enabled Tools.
5. Definition of Done: Wire `/voice/agents/[id]`, `/voice/tools`, and `/voice/tool-credentials` frontend pages; verify agent configuration persistence.
```

---

## SPRINT 10: WhatsApp Business Cloud API: Onboarding, Webhooks & Shared Inbox

### Metadata:
* **Sprint Focus:** Meta WABA Onboarding, Webhook Signature Verification, Shared Inbox & 24h Window.
* **Covered Tasks:** `TSK-WA-01` (Dashboard), `TSK-WA-02` (Meta Signup), `TSK-WA-10` (Shared Inbox), `TSK-WA-11` (24h Service Window), `TSK-WA-12` (Quick Actions), `TSK-WA-19` (Contact Persona).
* **Dependencies:** Sprint 2 (CRM Leads), Sprint 9 (Credential Vault).

### Technical Scope & Deliverables:
1. Create `waba_accounts`, `whatsapp_phone_numbers`, `whatsapp_chats`, and `whatsapp_messages` tables.
2. Implement Meta Embedded Signup OAuth token exchange flow storing WABA ID and system user tokens.
3. Build Webhook Ingestion Gateway (`POST /api/v1/whatsapp/webhook`):
   - Validates `X-Hub-Signature-256` HMAC.
   - Deduplicates incoming messages using Redis (24h TTL).
   - Correlates sender phone number with CRM `contacts` and `leads`. Auto-provisions new lead if not found.
4. Implement Shared Team Inbox with real-time WebSocket (`/ws/v1/whatsapp/inbox`).
5. Enforce Meta 24-hour Customer Service Window countdown; disable freeform text input and prompt template selection when expired.

### Executable Sprint Prompt:
```text
SPRINT 10 EXECUTION PROMPT:
Act as Senior WhatsApp Platform & Real-Time Communications Architect.
Implement Sprint 10 for Converiqo WhatsApp Suite:
1. Define Prisma models for WABA accounts, phone numbers, chats, and messages. Setup MongoDB collection `raw_whatsapp_webhooks` for payload audit dumps.
2. Implement Meta Webhook Gateway (`src/modules/whatsapp/webhook/`):
   - GET /api/v1/whatsapp/webhook: Meta webhook challenge verification (`hub.challenge`).
   - POST /api/v1/whatsapp/webhook: Validates X-Hub-Signature-256 HMAC against META_APP_SECRET.
   - Deduplicates message_id in Redis.
   - Correlates sender phone number in CRM `contacts`/`leads`. If new, creates Lead (Status: Fresh, Source: WhatsApp Inbound).
   - Updates `last_inbound_timestamp` in Redis to govern 24h service window.
3. Implement Outbound Messaging Service (`src/modules/whatsapp/messages/`):
   - POST /api/v1/whatsapp/messages/send: Dispatches freeform text/media via Meta Cloud API v20.0 if 24h window active.
4. Implement Shared Team Inbox WebSocket (`/ws/v1/whatsapp/inbox`):
   - Streams live chat bubbles, unread counts, and agent assignments.
5. Definition of Done: Connect `/whatsapp/dashboard` and `/whatsapp/inbox`; simulate incoming WhatsApp message, verify lead creation in CRM and live chat bubble in UI.
```

---

## SPRINT 11: WhatsApp High-Throughput Broadcasts, Flows & Rate Limiting

### Metadata:
* **Sprint Focus:** Broadcast Wizard, Rate Limiting (80 TPS), Interactive Flows & Bulk CSV Deduplication.
* **Covered Tasks:** `TSK-WA-04` (Template Builder), `TSK-WA-06` (Interactive Buttons), `TSK-WA-07` (Campaign Wizard), `TSK-WA-08` (Broadcast Dispatcher), `TSK-WA-09` (Auto-Retry), `TSK-WA-13` (Flows Builder), `TSK-WA-14` (Flow Sync), `TSK-WA-15` (Flow Responses), `TSK-WA-20` (CSV Upload & Scrubbing), `TSK-WA-21` (Wallet Billing).
* **Dependencies:** Sprint 10 (WhatsApp Cloud API Base).

### Technical Scope & Deliverables:
1. Create `whatsapp_templates`, `whatsapp_campaigns`, `campaign_recipients`, and `whatsapp_flows` tables.
2. Build Meta Cloud API Template Builder supporting Marketing, Utility, and Authentication templates with dynamic variables `{{1}}`, `{{2}}`.
3. Implement Bulk Contact CSV Uploader with E.164 phone formatting (`+91`), deduplication, and rejected row export.
4. Build Broadcast Campaign Dispatcher using BullMQ and Redis token bucket enforcing strict **80 TPS rate limits**.
5. Implement Intelligent Auto-Retry Engine for Meta Error 131026 (Message Undeliverable) with exponential backoff.
6. Build WhatsApp Native Interactive Flows Builder exporting Meta Flow JSON v3.0, with decryption handler for incoming `nfm_reply` form responses.

### Executable Sprint Prompt:
```text
SPRINT 11 EXECUTION PROMPT:
Act as Senior Distributed Systems & Meta Platform Engineer.
Implement Sprint 11 for Converiqo WhatsApp Campaigns & Flows:
1. Define Prisma models for templates, campaigns, recipients, and flows.
2. Implement Template Module (`src/modules/whatsapp/templates/`):
   - POST /api/v1/whatsapp/templates: Submits template JSON schema to Meta `/v20.0/{waba_id}/message_templates`.
   - POST /api/v1/whatsapp/templates/sync: Polls Meta Graph API and updates template status (APPROVED, REJECTED, PENDING).
3. Implement Broadcast Campaign Dispatcher (`src/modules/whatsapp/campaigns/`):
   - Ingests audience CSV, scrubs duplicates, and normalizes phone numbers to E.164.
   - Enqueues jobs in BullMQ. Worker executes Redis token bucket rate limiting at 80 TPS.
   - Computes dynamic per-message cost (Meta conversation fee + ₹0.10 platform fee + 18% GST) and debits tenant wallet.
4. Implement Auto-Retry Engine:
   - On Meta error 131026/timeout, schedules retry with exponential backoff. Rejects invalid mobile numbers permanently.
5. Implement WhatsApp Native Flows Module (`src/modules/whatsapp/flows/`):
   - Validates Meta Flow JSON v3.0 syntax.
   - Decrypts incoming `nfm_reply` webhook payload and automatically creates an enriched Lead in CRM.
6. Definition of Done: Wire `/whatsapp/templates`, `/whatsapp/campaign`, and `/whatsapp/flows` frontend screens; execute 1,000-recipient test broadcast at 80 TPS.
```

---

## SPRINT 12: Voice AI Telephony & Media Plane (Sub-500ms Audio Pipeline)

### Metadata:
* **Sprint Focus:** WebRTC Gateway (LiveKit), Streaming STT (Deepgram), Streaming TTS (Cartesia) & Latency Profiling.
* **Covered Tasks:** `TSK-AI-01` (Voice Dashboard), `TSK-AI-05` (WebRTC Playground), `TSK-AI-06` (Latency Diagnostics), `TSK-AI-14` (SIP Dispatcher), `TSK-AI-17` (Session History), `TSK-AI-19` (Supervisor Barge-in).
* **Dependencies:** Sprint 8 (RAG Engine), Sprint 9 (Agent Studio).

### Technical Scope & Deliverables:
1. Deploy LiveKit SFU / WebRTC media gateway server.
2. Implement Bi-directional WebRTC Audio Playground WebSocket (`/ws/v1/voice/playground/:id`).
3. Integrate Silero VAD (Voice Activity Detection) running on 20ms audio frames for sub-80ms speech onset and barge-in detection.
4. Integrate Deepgram Nova-2 streaming WebSocket for real-time speech-to-text (100–130ms latency).
5. Integrate Cartesia Sonic (or ElevenLabs Turbo v2.5) for streaming text-to-speech (80–100ms first chunk latency).
6. Implement Latency Profiling Engine emitting discrete millisecond breakdowns (`sttMs`, `llmMs`, `ttsMs`, `totalMs`) per conversation turn.
7. Build Supervisor Intervention Engine (Listen In, Whisper, Barge-in) over WebRTC audio conference bridges.

### Executable Sprint Prompt:
```text
SPRINT 12 EXECUTION PROMPT:
Act as Principal Real-Time Voice & Audio Systems Architect.
Implement Sprint 12 for Converiqo Voice AI Media Plane:
1. Setup LiveKit / WebRTC Audio Streaming Server under `services/voice_gateway/`.
2. Implement Bi-Directional Audio Pipeline:
   - Client sends 16kHz PCM Opus audio frames over WebRTC.
   - Energy/Silero VAD detects speech onset. When caller interrupts while agent is speaking, emits `interrupt_event` to instantly mute agent TTS and clear playback buffers.
   - Streams audio to Deepgram Nova-2 WebSocket (multi-lingual English & Hindi).
   - Pipes transcribed text to Speculative RAG + LLM streaming generator.
   - Pipes first sentence tokens to Cartesia Sonic streaming TTS. Emits audio chunks back to WebRTC peer connection.
3. Instrument Telemetry & Latency Diagnostics:
   - Emits `latencyBreakdown` header per turn: `{ sttMs, llmMs, ttsMs, totalMs }`. Enforces total round-trip latency < 500ms.
4. Implement Supervisor Live Call Console (`src/modules/voice/telephony/`):
   - Listen In: Streams live mixed audio to supervisor.
   - Whisper: Bridges supervisor audio exclusively to agent channel.
   - Barge-in: Mutes AI agent completely and connects supervisor microphone to caller.
5. Definition of Done: In `/voice/playground`, converse via live microphone; verify dual-waveform pulse, speech transcription, and total latency < 500ms on latency pills.
```

---

## SPRINT 13: Voice Outbound Campaigns, AMD & Autonomous CRM Sync

### Metadata:
* **Sprint Focus:** Outbound Dialer, Answering Machine Detection (AMD), Diarization & Post-Call CRM Sync.
* **Covered Tasks:** `TSK-AI-13` (Voice Campaigns), `TSK-AI-15` (AMD & Voicemail), `TSK-AI-16` (CRM Campaigns), `TSK-AI-18` (Diarization & Audio Player), `TSK-AI-20` (Post-Call Action Extraction), `TSK-AI-24` (Voice to WhatsApp Handoff), `TSK-CRM-07` (Call Insights), `TSK-CRM-17` (DID Management).
* **Dependencies:** Sprint 12 (Voice AI Base), Sprint 2 (CRM Leads).

### Technical Scope & Deliverables:
1. Create `voice_campaigns`, `call_sessions`, and `telecom_dids` database tables.
2. Build Outbound Campaign Dialer with concurrency channel sliders (1–100 channels) and DID pool allocation.
3. Implement Answering Machine Detection (AMD): Acoustic energy analysis detecting machine in <2.5s and executing configured rule (Drop Voicemail WAV vs Hang Up).
4. Build Speaker Diarization pipeline saving turn-by-turn timestamps in MongoDB `call_transcripts` and call recording audio in S3.
5. Implement Post-Call Intelligence: LLM extracts summary, sentiment score, and structured action items (e.g. *Schedule Site Visit*, *Send Brochure*).
6. Implement Autonomous CRM Lead Synchronization: Auto-updates lead score, stage, and triggers post-call WhatsApp template confirmation.

### Executable Sprint Prompt:
```text
SPRINT 13 EXECUTION PROMPT:
Act as Senior Telephony & AI Automation Engineer.
Implement Sprint 13 for Converiqo Voice Campaigns & Intelligence:
1. Define Prisma models for `voice_campaigns`, `call_sessions`, and `telecom_dids`. Setup MongoDB collection `call_transcripts`.
2. Implement Outbound Campaign Dialer (`src/modules/voice/campaigns/`):
   - Ingests CRM lead segments (e.g. Fresh Leads last 7 days).
   - Enqueues SIP calls through SIP trunk provider (Tata/Twilio) respecting concurrency channel limits.
3. Implement Answering Machine Detection (AMD):
   - Analyzes initial 2.5s of audio. If speech duration > 3s, marks outcome `Voicemail` and executes drop/hangup action.
4. Implement Post-Call Processing Worker (`services/voice_gateway/post_call.py`):
   - Compiles full audio recording to S3 bucket `converiqo-recordings`.
   - Diarizes transcript (Customer vs Agent) with millisecond timestamps.
   - Extracts structured action items and sentiment score (Positive, Neutral, Negative).
5. Implement Autonomous CRM Sync (`POST /api/v1/voice/sessions/:id/crm-sync`):
   - Auto-updates CRM Lead status to `Interested`, creates follow-up task, and triggers WhatsApp confirmation message via Converiqo WhatsApp Suite.
6. Definition of Done: Wire `/voice/campaigns`, `/voice/session-history`, and `/voice/unified-session-analysis` frontend screens; verify audio player seeks transcript turns and syncs tasks to CRM.
```

---

## SPRINT 14: Centralized Automation Engine & Cross-Product Unified Inbox

### Metadata:
* **Sprint Focus:** Visual DAG Workflow Engine, Event Bus, Omnichannel Inbox & Multi-Product Sync.
* **Covered Tasks:** `TSK-CRM-03` (Omnichannel Threads), `TSK-CRM-08` (Scheduled Reports), `TSK-CRM-09` (Unified Session Journey), `TSK-CRM-26` (Omnichannel Inbox & Softphone), `TSK-CRM-27` (Helpdesk), `TSK-CRM-28` (Visual DAG Automation), `TSK-WA-16` (Keyword Chatbots), `TSK-WA-17` (Decision Tree Builder).
* **Dependencies:** Sprint 5 (CRM Core), Sprint 11 (WhatsApp), Sprint 13 (Voice AI).

### Technical Scope & Deliverables:
1. Create `automation_workflows`, `workflow_nodes`, `helpdesk_tickets`, and `unified_sessions` tables.
2. Build Event-Driven Automation Engine using Redis Pub/Sub and BullMQ executing visual DAG workflows (Triggers, Conditions, Actions, Delays).
3. Implement Cross-Channel Unified Session Journey reconstructing full customer lifecycle touchpoints (Web visit $\rightarrow$ WhatsApp chat $\rightarrow$ Voice AI call).
4. Implement Omnichannel Team Inbox consolidating incoming chats, emails, and calls with softphone dialer.
5. Build Multi-Tier Helpdesk Ticketing with automated SLA breach escalation.

### Executable Sprint Prompt:
```text
SPRINT 14 EXECUTION PROMPT:
Act as Principal Systems Architect & Event-Driven Automation Engineer.
Implement Sprint 14 for Converiqo Automation & Unified Inbox:
1. Define Prisma models for workflows, workflow nodes, tickets, and unified sessions.
2. Implement Visual DAG Automation Engine (`src/modules/automation/`):
   - Parses workflow JSON graph schema (Triggers: LeadCreated, CallCompleted; Conditions: Score > 70; Actions: Send WhatsApp, Create Task, Webhook).
   - BullMQ worker executes nodes with durable state and retry handling.
3. Implement Unified Omnichannel Inbox (`src/modules/inbox/`):
   - Consolidates WhatsApp chats, SMS, and incoming call notifications into a single WebSocket stream.
   - Mounts WebRTC softphone dialer initiating browser outbound calls.
4. Implement Customer Unified Session Journey (`GET /api/v1/journey/entity/:id`):
   - Reconstructs chronological touchpoint milestones across CRM, WhatsApp, and Voice AI.
5. Definition of Done: Wire `/automation`, `/inbox`, `/helpdesk`, and `/unified-session-analysis` frontend screens; create an automation rule and verify WhatsApp message triggers automatically on new lead creation.
```

---

## SPRINT 15: Embeddable Widgets, Domain Whitelisting & Security Hardening

### Metadata:
* **Sprint Focus:** Floating Voice & WhatsApp Web Widgets, CORS Whitelisting, Rate Limiting & Penetration Testing.
* **Covered Tasks:** `TSK-AI-21` (Embeddable Voice Widget), `TSK-AI-22` (Domain Whitelisting & CORS), `TSK-WA-22` (Official WABA Profile), `TSK-WA-23` (Floating WhatsApp Widget).
* **Dependencies:** Sprint 12 (Voice Gateway), Sprint 10 (WhatsApp Base).

### Technical Scope & Deliverables:
1. Build embeddable standalone JavaScript bundles for external websites:
   - Floating Voice AI Assistant (`/public/embed/voice-widget.js`, bundle size < 45KB).
   - Floating WhatsApp Chat Button (`/public/embed/wa-widget.js`, vanilla JS, zero dependencies).
2. Implement Origin Whitelisting & Ephemeral Token Generator:
   - Validates HTTP `Origin` and `Referer` headers against tenant allowed domains list.
   - Unauthorized origins receive 403 Forbidden to prevent token scraping and unauthorized telephony usage.
3. Build Official WABA Business Profile management updating Meta profile (About, Address, Website, Category) via Graph API `/v20.0/{phone_number_id}/whatsapp_business_profile`.

### Executable Sprint Prompt:
```text
SPRINT 15 EXECUTION PROMPT:
Act as Senior Security Engineer & Webmaster.
Implement Sprint 15 for Converiqo Embeddable Widgets & Security:
1. Build Embeddable Voice Widget Bundle (`packages/embed-voice/`):
   - Lightweight vanilla JS bundle (<45KB) that renders a floating audio button on external websites.
   - Negotiates ephemeral WebRTC session token with backend API.
2. Implement CORS & Domain Origin Whitelisting Middleware (`src/middleware/domainGuard.ts`):
   - Validates `Origin` header against `tenant_allowed_domains`. Rejects unauthorized domains with 403.
   - Enforces per-IP rate limiting (max 10 sessions/minute) to prevent credit exhaustion attacks.
3. Build WhatsApp Floating Widget Generator (`/whatsapp/business-profile` widget tab):
   - Configurator generating HTML/React/Vue embed snippets with custom greeting and branding.
4. Definition of Done: Wire `/voice/iframe`, `/voice/embed`, and `/whatsapp/business-profile` frontend pages; embed widget in a standalone test HTML page and verify successful audio conversation.
```

---

## SPRINT 16: End-to-End Integration Testing, Load Benchmarking & Production Deploy

### Metadata:
* **Sprint Focus:** Full System E2E Testing, k6 Concurrency Benchmarks, Staging Verification & Docker Production Deploy.
* **Covered Tasks:** All 80 tasks (`TSK-CRM-01..30`, `TSK-AI-01..25`, `TSK-WA-01..25`).
* **Dependencies:** Sprints 1 to 15.

### Technical Scope & Deliverables:
1. Write End-to-End Playwright test suite validating complete self-driving revenue flow:
   * Lead capture $\rightarrow$ Deduplication $\rightarrow$ WhatsApp Flow $\rightarrow$ Voice AI call $\rightarrow$ RAG grounding $\rightarrow$ Deal closed won $\rightarrow$ GST invoice.
2. Execute k6 load tests:
   - WhatsApp Dispatcher: Sustained **80 TPS** message delivery without drops.
   - Voice AI Gateway: **50 concurrent WebRTC calls** maintaining sub-500ms latency.
3. Multi-stage production `Dockerfile` and `docker-compose.prod.yml` with health checks.
4. Setup Prometheus and Grafana dashboards tracking API latencies, active WebRTC sessions, Redis queue depths, and vector search durations.

### Executable Sprint Prompt:
```text
SPRINT 16 EXECUTION PROMPT:
Act as Principal DevOps & QA Lead Architect.
Implement Sprint 16 for Converiqo Production Readiness:
1. Implement Playwright E2E Master Test Suite (`tests/e2e/master_revenue_flow.spec.ts`):
   - Simulates inbound lead creation, verifies WhatsApp welcome template delivery, triggers outbound AI voice call, verifies RAG query response, advances pipeline deal to Closed Won, and asserts GST invoice generation.
2. Execute k6 Concurrency & Load Benchmarks (`tests/load/`):
   - WhatsApp broadcast test: 10,000 messages at 80 TPS.
   - Voice gateway test: 50 concurrent WebRTC audio streams under 500ms latency SLA.
3. Author Production Docker Infrastructure:
   - Multi-stage Dockerfile for Node.js API, Python Knowledge Engine, and LiveKit Gateway.
   - `docker-compose.prod.yml` configuring PostgreSQL (pgvector), MongoDB, Redis Cluster, API Gateway, and Prometheus/Grafana monitoring.
4. Definition of Done: All 80 workbook tasks verified against live backend APIs with zero mock data; test suite passes with 100% green status; system is production-ready.
```

---

# SECTION 3: THE SELF-DRIVING REVENUE LOOP (CRM + AI + WHATSAPP INTEGRATION)

```mermaid
sequenceDiagram
    autonumber
    actor Prospect as Customer / Lead
    participant Web as Meta Ads / Web Form
    participant CRM as Converiqo CRM Core
    participant WA as WhatsApp Cloud API
    participant Voice as Voice AI Gateway
    participant RAG as Cognitive RAG Engine
    participant Finance as GST Invoicing & Inventory

    Prospect->>Web: Submits Inbound Inquiry (Phone, Requirement)
    Web->>CRM: POST /api/v1/leads (Source: Meta Ads)
    CRM->>CRM: Deduplication & Lead Score Calculated (Score: 75)
    CRM->>WA: Trigger Welcome Template with Interactive Flow
    WA-->>Prospect: Delivers WhatsApp Flow ("Book Free Telephony Audit")
    
    alt Customer Completes WhatsApp Flow
        Prospect->>WA: Submits Flow Answers (Company Size, Budget)
        WA->>CRM: Decrypts `nfm_reply` & Updates Lead (Score: 90, Stage: Qualified)
    else Customer Does Not Reply within 3 Minutes
        CRM->>Voice: Enqueue Outbound AI Call
        Voice->>Prospect: SIP Telephone Call Placed
        Prospect->>Voice: Answers Phone ("How much for 50 SIP channels?")
        Voice->>RAG: Hybrid Search (pgvector + BM25 + Re-rank)
        RAG-->>Voice: Grounded Fact (Parent Chunk: Pricing Catalog)
        Voice-->>Prospect: Spoken Response in <450ms ("50 channels is ₹1,500/month...")
        Prospect->>Voice: "Sounds great, book my demo tomorrow at 3 PM."
        Voice->>CRM: Auto-extracts Action Items & Confirms Demo
    end

    CRM->>CRM: Converts Lead to Deal (Stage: Proposal)
    CRM->>Finance: Generates Quotation with 18% GST Slabs
    Prospect->>CRM: Accepts Proposal & Pays Deposit
    Finance->>Finance: Issues Tax Invoice PDF & Deducts Inventory Stock
    Finance->>WA: Dispatches Receipt & Invoice PDF on WhatsApp
    CRM->>CRM: Transitions Deal to 'Closed Won' (Revenue Realized!)
```

---

# SECTION 4: MASTER VERIFICATION & TRACEABILITY MATRIX

| Phase / Pillar | Workbook Task IDs | Backend Framework | Database & Storage | Key Deliverable | Status |
|---|---|---|---|---|---|
| **Phase 1: Foundation & Auth** | `TSK-CRM-29`, `TSK-WA-24` | Node.js Fastify (TypeScript) | PostgreSQL 16 + Redis 7.2 | JWT Auth & Multi-Tenant RBAC Middleware | Ready for Implementation |
| **Phase 2: CRM Core & Accounts** | `TSK-CRM-01..13` | Node.js Fastify + Prisma | PostgreSQL 16 (Relational) | Leads 360, B2B Orgs, Contacts, Pipeline Kanban | Ready for Implementation |
| **Phase 3: Operations & Finance** | `TSK-CRM-14..28` | Node.js Fastify | PostgreSQL + MongoDB + S3 | GST Invoicing, GPS Geofence, Follow-ups, Orders | Ready for Implementation |
| **Phase 4: Cognitive RAG Engine** | `TSK-AI-07..09` | Python FastAPI + PyMuPDF | PostgreSQL (pgvector HNSW) | Parent-Child Chunking, Embeddings, Re-Ranking | Ready for Implementation |
| **Phase 5: Agentic AI Swarm** | `TSK-AI-02..04, 10..12` | Python FastAPI + Node.js | PostgreSQL + Secret Vault (AES-256) | Agent Studio, OpenAPI Tools, Credential Vault | Ready for Implementation |
| **Phase 6: WhatsApp Suite** | `TSK-WA-01..25` | Node.js Fastify + BullMQ | PostgreSQL + MongoDB + Redis | Meta Cloud API, 80 TPS Dispatcher, Flows, Inbox | Ready for Implementation |
| **Phase 7: Real-Time Voice AI** | `TSK-AI-01, 05, 06, 13..20` | LiveKit + Deepgram + Cartesia | WebRTC Gateway + MongoDB + S3 | Sub-500ms Voice Pipeline, AMD, Diarization | Ready for Implementation |
| **Phase 8: Centralized Automation** | `TSK-CRM-03, 28`, `TSK-WA-16, 17` | Redis BullMQ Workers | Redis Cluster + PostgreSQL | Visual DAG Engine, Omnichannel Inbox | Ready for Implementation |
| **Phase 9: Production Readiness** | All 80 Tasks | Docker + Kubernetes | Full Polyglot Cluster | Playwright E2E & k6 Load Tests | Ready for Implementation |

---

*This document is the official, authoritative implementation guide for Converiqo Enterprise Suite. All subsequent development must follow these sprint prompts and architectural standards.*
