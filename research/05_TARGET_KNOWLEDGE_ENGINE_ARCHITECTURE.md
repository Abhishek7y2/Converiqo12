# 05 — Target Converiqo Knowledge Engine Architecture

## 1. Design Principles

1. **Native TypeScript Modular Monolith:** Built inside `backend/src/modules/knowledge/` and `backend/src/modules/ai-orchestrator/` (no Python migration, no LangChain/LlamaIndex runtime dependencies).
2. **Single Shared `KnowledgeOrchestrator`:** Every AI channel (Voice, Playground, WhatsApp AI, Web Chat, CRM Copilot, Future Agents) invokes the exact same orchestrator rather than calling LLM providers directly.
3. **Strict Static vs. Dynamic Separation:**
   - **Static Knowledge** (company info, catalogs, policies, FAQs, manuals, crawled sites) → retrieved exclusively via **Hybrid RAG** with `[ID:n]` citations.
   - **Dynamic Transactional Data** (lead status, orders, invoices, payments, appointments, inventory) → fetched exclusively via **Authorized Live Business Tools** scoped by `tenantId` + caller/user identity. RAG is **never** allowed to invent or guess live transactional state.
4. **Fail-Closed Multi-Tenant & ACL Security:** Authorization predicates are pushed into SQL `WHERE` clauses *before* vector/lexical ranking.

---

## 2. Conceptual Architecture Diagram

```mermaid
flowchart TB
    subgraph Channels["Converiqo AI Channels"]
        V[Twilio / LiveKit Voice]
        PG[AI Playground]
        WA[WhatsApp AI]
        WC[Web Chat]
        CRM[CRM Copilot]
    end

    Channels --> ORCH["KnowledgeOrchestrator (Shared TS Engine)"]

    subgraph ORCH_LAYERS["Conceptual Layers"]
        L1["1. Tenant & ACL Guard (QueryScope)"]
        L2["2. Query Classifier (Static | Dynamic | Hybrid | OutOfScope)"]
        L3["3. Query Rewriter (Coreference + Hinglish/Hindi Normalization)"]
        L4["4. Knowledge Source Router"]
        L1 --> L2 --> L3 --> L4
    end

    L4 -->|Static / Hybrid| RAG_PIPE
    L4 -->|Dynamic / Hybrid| DYN_TOOLS["Authorized Live Business Tools (CRM, Orders, Bookings)"]

    subgraph RAG_PIPE["Hybrid RAG Pipeline"]
        DENSE["5. Dense Retrieval (pgvector HNSW)"]
        LEX["6. Lexical Retrieval (GIN FTS + pg_trgm)"]
        META["7. Metadata & ACL SQL Pre-Filter"]
        RRF["8. Weighted RRF / DBSF Fusion"]
        RERANK["9. Cross-Encoder Reranker + Lost-in-the-Middle Reorder"]
        PARENT["10. Parent/Child Auto-Merge & Sibling Assembly"]
        DENSE & LEX --> META --> RRF --> RERANK --> PARENT
    end

    PARENT & DYN_TOOLS --> L11["11. EvidenceRegistry ([ID:n] + Anti-Injection Delimiters)"]
    L11 --> L12["12. Grounded Answer Generator (Sarvam / Gemini / Groq)"]
    L12 --> L13["13. Citation & Evidence Validator"]
    L13 --> L14["14. Observability & Async Eval Telemetry"]
```

---

## 3. Detailed Layer Specifications

### Layer 1: Tenant & Authorization Layer (`QueryScope`)
- Derives `tenantId` from `req.tenant.id` (or verified webhook/agent binding, **never** from client request body).
- Resolves `allowedDocumentIds`, `accessScope` (`PUBLIC_BOT` | `INTERNAL_STAFF` | `AGENT_BOUND`), and `allowedRoles`.
- Fails closed (`WHERE 1 = 0` or empty result) if `tenantId` or scope is missing.

### Layer 2: Query Classification
- Lightweight classifier (fast deterministic rules + optional small/fast LLM call) categorizes each turn:
  - `STATIC_KB`: Product specs, pricing, policies, FAQs, manuals.
  - `DYNAMIC_TXN`: Order status, payment status, lead stage, booking slot.
  - `HYBRID`: E.g., *"Can I cancel my order #12345 under your refund policy?"* (needs both Order API + Refund Policy KB).
  - `CHITCHAT_GREETING`: Greetings/acknowledgments (skip expensive retrieval).

### Layer 3: Query Rewriting
- Resolves pronouns from conversation history (e.g., *"What is its price?"* → *"What is the price of Converiqo Enterprise Plan?"*).
- Normalizes Hindi/Hinglish queries into dual search forms (original script/transliteration + English semantic equivalent) so both `pgvector` and lexical search match English/multilingual documents.

### Layer 4: Knowledge Source Routing
- Routes `STATIC_KB` leg to Hybrid RAG (`knowledgeService.searchKnowledge`) and `DYNAMIC_TXN` leg to `AuthorizedToolExecutor` (scoped read-only CRM/Finance/Booking adapters).
- Enforces **Static/Dynamic Boundary**: if a `DYNAMIC_TXN` query has no authorized tool available (e.g., unauthenticated caller asking for order status), the orchestrator returns a grounded refusal/verification prompt instead of falling back to RAG or letting the LLM guess.

### Layers 5–8: Dual Retrieval, Metadata Filtering & Fusion
- **Dense (`PgVectorStore`):** `vector(768)` HNSW `<=>` cosine search with `inputType: 'query'`, `minSimilarity` threshold, and SQL `WHERE` pre-filters (`tenantId`, `status='INDEXED'`, `category`, `tags`, `language`, `accessScope`, `documentIds`).
- **Lexical (`LexicalSearchService`):** Indexed `GIN (to_tsvector('simple', content))` + `pg_trgm` trigram similarity + exact SKU/code `ILIKE` boost. **Zero-hit FTS returns `[]` cleanly** (no full-table scan fallback).
- **Fusion (`rrf.fusion.ts`):** Weighted RRF (`w_dense * 1/(k + r_d) + w_lex * 1/(k + r_l)`) with tunable weights per channel/query type.

### Layers 9–10: Reranking, Reordering & Parent-Child Assembly
- Cross-encoder reranker (`CohereRerankerAdapter`) scores top `max(25, limit)` fused candidates, with timeout fallback to RRF order.
- `LostInTheMiddleRanker` reorders final chunks so highest-scoring evidence sits at the start and end of the context window.
- `ContextAssemblyService` supports both sibling expansion (`chunkIndex ± 1`) and `parentChunkId` auto-merging when `> 50%` of a parent's leaves are retrieved, bounded by exact `js-tiktoken` token budget.

### Layers 11–14: Evidence Registry, Grounding, Citations & Observability
- **EvidenceRegistry:** Assigns deterministic `[ID:0]`, `[ID:1]`, ... handles per turn, deduplicates repeated snippets via `(chunkId, sha256)`, and wraps retrieved text in `<evidence id="0" source="...">...</evidence>` delimiters with explicit anti-prompt-injection instructions.
- **Grounded Generation & Citation Validation:** System prompt mandates citing `[ID:n]` for static facts, using live tool outputs for transactional facts, and abstaining (*"I don't have verified information on that..."*) when evidence is absent. Post-generation validator maps `[ID:n]` to `citations[]` (`documentId`, `fileName`, `pageNumber`, `heading`, `snippet`).
- **Observability:** Every orchestrator run emits a structured `ragRunId` trace recording `classification`, `denseMs`, `lexicalMs`, `rerankMs`, `llmMs`, `totalMs`, `topSimilarity`, `citationCount`, and `tokenUsage` to `MetricsService` and Pino logs.
