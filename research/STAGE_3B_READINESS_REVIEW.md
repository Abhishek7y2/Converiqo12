# Stage 3B — Readiness Review (Hierarchical Parent-Child Chunks)

**Decision:** **HOLD (Pending Review / Defer Until After Stage 5)**

---

## 1. Proposed Schema Design Evaluation
- **Columns on `knowledge_chunks`:**
  - `parentChunkId TEXT NULL` (logical parent ID within same `(tenantId, documentId)`)
  - `chunkLevel INT NOT NULL DEFAULT 0` (`0` = searchable leaf, `1` = parent section)
  - `isSearchable BOOLEAN NOT NULL DEFAULT true` (`false` for parent rows)
- **Indexes:**
  - `CREATE INDEX CONCURRENTLY IF NOT EXISTS "knowledge_chunks_tenantId_parentChunkId_idx" ON "knowledge_chunks" ("tenantId", "parentChunkId");`
  - Partial HNSW or `WHERE "isSearchable" = true` filter in `PgVectorStore.search` and `LexicalSearchService.search`.
- **Documents Table (`knowledge_documents`):**
  - `embeddingVersion INT NOT NULL DEFAULT 1`
  - `tags TEXT[] NOT NULL DEFAULT '{}'`

## 2. Parent-Child Integrity & Auto-Merging Strategy
- **Integrity:** Parent rows (`chunkLevel = 1, isSearchable = false, embedding = NULL`) must share the exact `tenantId` and `documentId` of their leaves (`chunkLevel = 0`). Deleting a document cascades cleanly.
- **Auto-Merging (`ContextAssemblyService`):** When `> 50%` of a `parentChunkId`'s leaf chunks appear in the top-K reranked results, replace those leaf snippets with the parent chunk text (bounded by `maxContextTokens`).

## 3. Risks, Overhead & Why Stage 3B Should Be Held
1. **No Live Consumer Yet:** Currently, **zero** live AI channels call `searchKnowledge` or `assembleContext`. Adding hierarchical parent-child chunking before wiring `KnowledgeOrchestrator` (Stage 5) delivers **zero user-facing value**.
2. **Existing Sibling Expansion Already Works:** `ContextAssemblyService` already expands `chunkIndex ± 1` within the same `heading`, which covers most multi-sentence context needs for `2–5` page documents.
3. **Migration & Re-Indexing Overhead:** Requires a schema migration (`0021`), updating `PgVectorStore.persistDocumentIndex` + `search` + `LexicalSearchService` + `mockDb.ts`, and re-indexing all existing documents to generate `chunkLevel = 1` rows.
4. **Latency & Storage Impact:** Parent rows add ~15–20% text storage (no extra vector index bloat if `embedding = NULL`), and auto-merge adds 1 extra SQL `GROUP BY parentChunkId` query (~5–15 ms).

## 4. Rollback Strategy
- Gate auto-merging behind `ENABLE_PARENT_AUTO_MERGE=false` in `env.ts`.
- Additive nullable/defaulted columns require no destructive `DROP COLUMN` rollback if disabled.
