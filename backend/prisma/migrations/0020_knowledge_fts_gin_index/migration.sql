-- Stage 1: Add PostgreSQL GIN Full-Text Search index matching LexicalSearchService expression
-- and ensure pgvector HNSW index exists on knowledge_chunks.
-- Note: CREATE INDEX CONCURRENTLY must execute outside a transaction block (e.g. via DATABASE_URL_UNPOOLED).

CREATE INDEX CONCURRENTLY IF NOT EXISTS "knowledge_chunks_content_fts_idx"
  ON "knowledge_chunks"
  USING gin (to_tsvector('english', "content"));

CREATE INDEX CONCURRENTLY IF NOT EXISTS "knowledge_chunks_embedding_hnsw_idx"
  ON "knowledge_chunks"
  USING hnsw ("embedding" vector_cosine_ops);
