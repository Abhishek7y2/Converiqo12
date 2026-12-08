# 08 — RAG & Knowledge Engine

## 1. End-to-End Lifecycle
1. **Upload & Extract (`knowledge.service.ts:128-236`):** 20 MB cap, magic-byte sniffing (`%PDF-`, `PK\x03\x04`, non-null CSV/TXT/MD), SHA-256 tenant dedupe, `StorageAdapter` (`local` / `s3` / `mongodb`), `PdfExtractor` (+ optional `GeminiVisionOcrAdapter`), `DocxExtractor` (+ `table-normalizer.ts`), `CsvExtractor`, `TextExtractor`.
2. **Chunking (`chunking/`):** `ProseChunker` (`160` tokens, `25` overlap, `[Heading: ...]` prefix) and `CsvChunker` (`500` tokens, header-preserved).
3. **Async Indexing (`KnowledgeIndexWorker`):** `FOR UPDATE SKIP LOCKED`, 5-min lease, `GeminiEmbeddingAdapter` (`768-d`, concurrency 3, 4 retries) -> `PgVectorStore` (120s transaction) or `QdrantVectorStore`.
4. **Retrieval (`knowledge.service.ts:675-895`):**
   - `MemoryVectorCache` (`512 MB` / `50,000` chunks/tenant, `1.08 ms` cosine dot-product) -> `PgVectorStore` (HNSW) / `QdrantVectorStore` **in parallel with** `LexicalSearchService` (`GIN` FTS + `ILIKE`).
   - `reciprocalRankFusion` (`k=60`) -> `MockRerankerAdapter` (default) / `CohereRerankerAdapter` -> `ContextAssemblyService` (`16.7 ms` steady-state RAM sibling lookup).
5. **Orchestration (`orchestrator.service.ts`):**
   - `Small-KB CAG` (`getSmallKbForCag`, `0.33 ms` when bound docs `<= 4,000` tokens).
   - `EvidenceRegistry` wraps chunks in `<evidence id="n" trusted="false">` (stripping XML breakout tags); `citation-validator.ts` validates `[ID:n]`.

## 2. Channel Parity Verification
- **Live Voice (`/ws/v1/twilio-stream`):** Uses `KnowledgeOrchestrator.prepareVoiceTurnContext()` (or `respond()` fallback) -> **YES, uses the same Knowledge Engine**.
- **Playground / Web Chat / WhatsApp / CRM:** All route through `KnowledgeOrchestrator.respond()` (`channel-adapters.ts`) -> **YES, unified Knowledge Engine**.
- **Known Bug (`RAG-01`):** When `VECTOR_STORE=qdrant`, `MemoryVectorCache` caches `[]` from text-only Postgres rows, breaking `getSmallKbForCag` and skipping Prisma sibling lookup.
