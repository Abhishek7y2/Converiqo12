# 07 — Testing & RAG Evaluation Strategy

---

## 1. Automated RAG Evaluation Metrics

| Metric | Category | Formula / Method | Target Threshold |
| :--- | :--- | :--- | :--- |
| **Recall@K** (`K=5, 10`) | Retrieval | `|retrieved_topK ∩ expected| / |expected|` | `>= 0.85` @5, `>= 0.92` @10 |
| **Precision@K** (`K=5`) | Retrieval | `|retrieved_topK ∩ expected| / K` | `>= 0.50` @5 |
| **MRR** | Retrieval | Mean of `1 / rank_first_relevant` | `>= 0.78` |
| **NDCG@K** (`K=10`) | Retrieval | `DCG@K / IDCG@K` with graded relevance `(0, 1, 2)` | `>= 0.80` |
| **Context Relevance** | Retrieval | LLM-as-judge: fraction of retrieved sentences relevant to query | `>= 0.75` |
| **Answer Faithfulness** | Generation | LLM-as-judge: atomic claims in answer supported by `<evidence>` | `>= 0.95` |
| **Citation Accuracy** | Generation | `%` of `[ID:n]` markers resolving to valid served chunks supporting the claim | `>= 0.95` |
| **Hallucination Rate** | Generation | `1 - Faithfulness` (plus false-answer rate on missing-KB queries) | `<= 0.05` |
| **Latency (P50 / P95)** | System | Retrieval-only P95; End-to-end Orchestrator P95 | Retrieval `< 350ms` P95; Voice E2E `< 1200ms` P95 |
| **Token Consumption** | Cost | Prompt + completion tokens per turn (via `js-tiktoken` + provider usage) | `< 3,000` prompt tokens/turn |
| **Cost per Query** | Cost | `(embed_tokens * rate) + (rerank_calls * rate) + (llm_tokens * rate)` | Tracked per tenant |
| **Indexing Failure Rate** | Ingestion | `failed_jobs / total_jobs` over rolling 24h | `< 1.0%` |

---

## 2. Golden Evaluation Dataset Categories

We will construct a structured JSONL dataset (`backend/tests/eval/golden-dataset.json`) with **at least 100–150 curated test cases** across 11 mandatory categories:

1. **Exact Factual Questions:** SKU codes, policy numbers, GST/tax rates, phone numbers, SLA hours (tests lexical + trigram + exact `ILIKE` boost).
2. **Semantic Questions:** Paraphrased questions with zero keyword overlap with the document (tests dense `pgvector` embeddings).
3. **Multi-Document Questions:** Questions requiring synthesis across 2–3 documents (e.g., Warranty PDF + Return Policy MD).
4. **Hindi Questions (Devanagari):** e.g., *"आपकी रिफंड पॉलिसी क्या है?"* against English/Hindi KB docs.
5. **English Questions:** Standard enterprise queries across SaaS, healthcare, and restaurant personas.
6. **Hinglish Questions (Romanized Hindi):** e.g., *"Mera order cancel karna hai, kitna charge lagega?"* (critical for Converiqo Indian voice/WhatsApp traffic).
7. **Ambiguous Questions:** Short/underspecified queries (e.g., *"pricing?"*, *"timing"*) verifying query clarification or multi-aspect retrieval.
8. **Missing Knowledge (Abstention):** Questions on topics absent from the KB — must return abstention (*"I don't have verified information..."*), **never** hallucinate.
9. **Conflicting Documents:** Two documents with different prices/dates — must prefer latest `effectiveDate`/version or surface the conflict explicitly.
10. **Tenant Isolation:** Tenant A query containing exact keywords/phrases from Tenant B's high-similarity document — must return `0` Tenant B chunks.
11. **Dynamic Transactional Questions:** *"Where is my order #9981?"*, *"What is my current lead status?"* — must route to `DYNAMIC_TXN` tool or request caller verification, **never** fabricate from static RAG.

---

## 3. Baseline Testing Protocol (Before Making Changes)

Before implementing Stages 2–8, run a **Baseline Benchmark** against the current Converiqo system:

1. **Unit Baseline (`vitest run`):** Run existing `sprint7.test.ts`, `sprint8.test.ts`, `rag-retrieval-optimization.test.ts`, `crawler.test.ts` to record current pass/fail state.
2. **Live-DB Staging Baseline (after Stage 1.1–1.2 only):**
   - Seed a test tenant in a Neon branch with 20 representative documents (PDF, DOCX, CSV, MD, crawled HTML).
   - Run the 11-category golden dataset against `POST /api/v1/knowledge/search` and `POST /api/v1/voice/playground/chat`.
   - Record baseline `Recall@5`, `MRR`, `NDCG@10`, `Faithfulness`, `Hallucination Rate`, and `P95 Latency`.
   - Every subsequent stage (Stages 2–6) must demonstrate measurable improvement on this exact baseline without regression.
