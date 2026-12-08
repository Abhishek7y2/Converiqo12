# Stage 0 — Baseline & Safety Report

**Date:** 2026-11-26  
**Scope:** Read-only pre-implementation baseline before Stage 1 changes. Zero secrets or credentials exposed.

---

## 1. Git Branch & Working Tree State
- **Git Status:** Neither `c:\Users\Admin\Pictures\Camera Roll\New Converico` nor `backend/` is currently initialized as a Git repository (`fatal: not a git repository`).
- **Safety Implication:** Because there is no `.git` branch to `git checkout -b` or `git diff`, all Stage 1 edits must be minimal, surgical, and fully documented in `STAGE_0_1_IMPLEMENTATION_REPORT.md` with exact rollback instructions.

---

## 2. Baseline Vitest Suite Results
Executed in `backend/` via:
`npx vitest run tests/sprint7.test.ts tests/sprint8.test.ts tests/rag-retrieval-optimization.test.ts tests/crawler.test.ts tests/embedding-adapters.test.ts tests/observability.test.ts`

- **Test Files:** `6 passed (6)`
- **Tests:** `111 passed (111)`
- **Duration:** `38.90s`
- **Breakdown:**
  - `tests/sprint7.test.ts`: 29 passed (3097ms)
  - `tests/sprint8.test.ts`: 21 passed (2503ms)
  - `tests/rag-retrieval-optimization.test.ts`: 14 passed (5689ms)
  - `tests/crawler.test.ts`: 35 passed (3665ms)
  - `tests/embedding-adapters.test.ts`: 7 passed (17ms)
  - `tests/observability.test.ts`: 5 passed (355ms)

### Baseline RAG Retrieval Evaluation (Mock/In-Memory Harness)
- `sprint8.test.ts` (6.1): Mock-only Top-3 `6/6 (100.0%)` (explicitly noted as not provider-quality evidence).
- `rag-retrieval-optimization.test.ts` (6.1): `6` queries (3 exact, 3 semantic) — `Recall@1: 100.0%`, `Recall@3: 100.0%`, `Recall@5: 100.0%`, `MRR: 1.0000`, `Avg In-Memory/Mock Latency: 148.51 ms`.

---

## 3. Configuration & Database Boundary Audit (No Secrets Exposed)

### Non-Secret `.env` Configuration (`backend/.env`)
- `NODE_ENV=development`
- `PORT=8000`
- `EMBEDDING_PROVIDER=mock`
- `EMBEDDING_DIMENSIONS=384` *(Typo: `config/env.ts` reads `EMBEDDING_DIMENSION` singular, default `768`)*
- `OPENAI_EMBEDDING_MODEL=text-embedding-3-large`
- `RERANKER_PROVIDER=mock`
- `STORAGE_DRIVER=s3` *(Falls back to `./uploads` because `aws-sdk` is not installed in `backend/package.json`)*
- `AI_PROVIDER=groq`, `GROQ_MODEL=qwen/qwen3.8-27b`, `GEMINI_MODEL=gemini-1.5-flash`
- `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `AWS_*`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED` are `[SET]`.

### Database Boundary & Live Neon State
- **Connected Host:** `ep-wispy-frost-a1wqe29b-pooler.ap-southeast-1.aws.neon.tech` (Neon PostgreSQL)
- **Documents by Status (`knowledge_documents`):** `INDEXED`: `2`
- **Chunks by Embedding Provider (`knowledge_chunks`):** `mock` / `deterministic-hash-v1`: `25` chunks (100% of existing chunks are mock-embedded).
- **Live Indexes on `knowledge_chunks` (`pg_indexes`):**
  1. `knowledge_chunks_pkey` (`btree (id)`)
  2. `knowledge_chunks_tenantId_documentId_idx` (`btree ("tenantId", "documentId")`)
  3. `knowledge_chunks_tenantId_chunkIndex_idx` (`btree ("tenantId", "chunkIndex")`)
  - **Critical Live DB Discovery:** Neither `knowledge_chunks_embedding_hnsw_idx` (from migration `0008`) nor any GIN FTS index is present in `pg_indexes` on the live Neon database!
  - `_prisma_migrations` confirms `0008_sprint8_knowledge_rag_indexing` finished on `2026-11-21T10:39:03.093Z`.
