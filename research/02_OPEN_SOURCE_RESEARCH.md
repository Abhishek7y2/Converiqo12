# 02 — Open-Source RAG Research Findings

> **Research Method:** Direct source-level inspection of sparse-checked-out repositories (`ragflow`, `llama_index`, `haystack`, `langchainjs`, `langgraphjs`). All file paths and symbol names below are directly verified.

---

## 1. License Compliance Summary

| Repository | License | Commercial Use / Pattern Reuse |
| :--- | :--- | :--- |
| **RAGFlow** (`infiniflow/ragflow`) | **Apache-2.0** | Permissive; independent TypeScript re-implementation of architectural patterns is safe. |
| **LlamaIndex** (`run-llama/llama_index`) | **MIT** | Permissive; patterns freely adaptable to TypeScript. |
| **Haystack** (`deepset-ai/haystack`) | **Apache-2.0** | Permissive; patterns freely adaptable to TypeScript. |
| **LangChain.js / LangGraph.js** (`langchain-ai/*`) | **MIT** | Permissive; TypeScript interfaces & patterns freely adaptable. |

*(Per project rules, we do **not** install these frameworks or copy their source files verbatim; we adopt their proven engineering patterns in Converiqo's native TypeScript + Fastify + Postgres/pgvector stack.)*

---

## 2. Priority 1: RAGFlow (`infiniflow/ragflow`)

*Note: Modern RAGFlow uses a Go + Python hybrid architecture (`internal/`, `cmd/`, `docs/`).*

### Key Source Files & Engineering Patterns

1. **Page-Local PDF Pipeline & Per-Page OCR Fallback**
   - `internal/deepdoc/parser/pdf/parser.go` (`Parser`, `processPages`, `processPageBoxes`)
   - **Pattern:** Extracts embedded `TextChar`s per page first. If a page is clean (`!isScanNoise && !util.IsGarbledPage(chars)`), it merges text with layout; if scanned/garbled/empty, it triggers OCR only for that page (`ocrDetectAndRecognize`). If default DPI yields 0 boxes, it retries zoom **only on that page**. Render/OCR/TSR failures degrade per-page rather than aborting the entire document.
   - `internal/parser/splitter/plan.go` (`PlanAdaptiveChapters`): Splits large PDFs along PDF `Outline` trees into bounded `ChapterPlan` slices before parallel worker execution.

2. **Table Normalization & Consumer-Specific Projection**
   - `internal/parser/tableutil/table_html.go` (`ParseTableHTML`, `BuildTableData`, `buildGrid`)
   - `internal/parser/tableutil/table_rows.go` (`ResolveRows`)
   - **Pattern:** Normalizes `<table>` (`thead`, `tfoot`, `colspan`, `rowspan`) into a dense 2D grid with `Covered` cell markers, then projects differently for table QA vs. prose vs. structured row-chunking.

3. **3-Stage Chunking Pipeline & Hierarchy Title Chunker**
   - `internal/parser/chunk/chunk_type.go`, `internal/parser/chunk/execute.go` (`Run`): `preprocess` -> `split` -> `postprocess` (greedy merge to `MergeTargetSize`, filter `FilterMinLength`).
   - `internal/ingestion/component/chunker/hierarchy.go` (`buildTree`, `chunkNode.getPaths`, `invokeHierarchy`): Stack-tracked heading tree (`H1 > H2 > H3`) prepending full ancestor heading paths to every chunk and continuation chunk.

4. **Multi-Leg Retrieval & Forced Retrieval Guard**
   - `internal/agentic_rag/tool_search_chunks.go` (`SearchChunksTool`): Hybrid leg (`keywords_similarity_weight` default `0.7`, `similarity_threshold` `0.2`, `top_n` `12`).
   - `internal/agentic_rag/tool_search_semantic_chunks.go` (`SearchSemanticChunksTool`): Pure-vector leg (`weight: 0`) for vocabulary/ontology gaps.
   - `internal/agentic_rag/bm25_service.go` (`Bm25Adapter`, `QueryTokenizer`): Uses the **same** tokenizer/stemmer at query time as at ingestion.
   - `internal/agentic_rag/retrieval_model.go` (`retrievalModel`): Forces `ToolChoiceForced` on a search tool until at least one retrieval tool has executed in the current turn.

5. **Run-Scoped `EvidenceRegistry` & Deterministic Citations**
   - `internal/agentic_rag/evidence_registry.go` (`EvidenceRegistry`, `ServeText`, `Stamp`, `Resolve`): Assigns deterministic 0-based `[ID:n]` handles in first-seen order when passages enter LLM context; hashes `(chunkId, sha256(text)[:16])` to deduplicate across multi-step tool calls.
   - `internal/agentic_rag/citations.go` (`ExtractCitedChunkIDs`, `RewriteProvenance`) + `internal/rag/prompts/citation_prompt.md`: Enforces `[ID:i][ID:j]` (no ranges, max 4 per sentence) and maps citations 1:1 to `reference.chunks[N]`.
   - `internal/ingestion/task/indexdoc/position.go`: Stores PDF bounding boxes `[page, left, right, top, bottom]` for jump-to-source UI highlights.

6. **Parent-Child Materialization & Idempotent Ingestion**
   - `internal/ingestion/task/indexdoc/parent_child.go` (`MaterializeParentChunks`): Deduplicates parent text into non-searchable rows (`available_int: 0`) linked via `mom_id` with deterministic `xxhash(datasetID, docID, parentText)`.
   - `internal/ingestion/task/pipeline_executor.go`: Reserves a single `DatasetVersion` per run and tombstones dropped chunks on re-parse by diffing `WrittenChunkIDs` vs `OriginalChunkIDs`.
   - `internal/ingestion/component/idempotency.go`: `TaskID|PipelineVersion|ComponentName|ComponentVersion|InputFingerprint`.

7. **Fail-Closed `QueryScope` & Multi-Granularity Observability**
   - `internal/permission/query_scope.go` (`QueryScope`, `Apply`, `Intersect`): Pushes tenant/document ACL predicates into SQL `WHERE`; zero-value `QueryScope` fails closed (`WHERE 1 = 0`).
   - `internal/observability/ingestion_log.go`: Structured `task|component|progress` JSON lifecycle events with `waitDurationMs` and `parseDurationMs`.

---

## 3. Priority 2: LlamaIndex (`run-llama/llama_index`)

### Key Source Files & Engineering Patterns

1. **Semantic & Hierarchical Node Parsers**
   - `llama_index/core/node_parser/text/semantic_splitter.py` (`SemanticSplitterNodeParser`): Groups sentences into sliding windows (`buffer_size`), embeds windows in batch, computes adjacent cosine distances, and splits at `np.percentile(distances, 95)`.
   - `llama_index/core/node_parser/relational/hierarchical.py` (`HierarchicalNodeParser`): Splits at descending sizes (e.g., `[2048, 512, 128]`) linked via `PARENT`/`CHILD` relationships; only leaf nodes are embedded.

2. **Auto-Merging & Multi-Query Fusion**
   - `llama_index/core/retrievers/auto_merging_retriever.py` (`AutoMergingRetriever`): Retrieves leaf nodes, fills gaps between adjacent siblings, and promotes to the parent chunk when `retrieved_children / all_children > simple_ratio_thresh` (default `0.5`).
   - `llama_index/core/retrievers/fusion_retriever.py` (`QueryFusionRetriever`): Generates `num_queries - 1` query variants, runs all retrievers async, and fuses via `RECIPROCAL_RANK` (`1/(rank + 60)`), `RELATIVE_SCORE` (min-max), or `DIST_BASED_SCORE` (`mean ± 3*std`).

3. **Query Routing & Sub-Question Decomposition**
   - `llama_index/core/query_engine/router_query_engine.py` (`RouterQueryEngine`): Routes queries to 1 or N specialized engines/tools based on `ToolMetadata`.
   - `llama_index/core/query_engine/sub_question_query_engine.py` (`SubQuestionQueryEngine`): Decomposes multi-part queries into parallel `SubQuestion`s, executes each against its target tool, and synthesizes the final answer.

4. **Postprocessors & Citation Synthesis**
   - `llama_index/core/postprocessor/node.py`: `SimilarityPostprocessor` (hard score cutoff), `KeywordNodePostprocessor`, `AutoPrevNextNodePostprocessor`, and `LongContextReorder` (places highest-scoring chunks at start and end of prompt to counter lost-in-the-middle).
   - `llama_index/core/query_engine/citation_query_engine.py` (`CitationQueryEngine`): Numbers chunks `Source 1:`, `Source 2:` and instructs LLM to emit `[1]`, `[2]`.
   - `llama_index/core/response_synthesizers/refine.py` (`StructuredRefineResponse`): Emits `query_satisfied: bool` first in JSON so streaming/refinement can early-exit.

5. **Evaluation**
   - `llama_index/core/evaluation/faithfulness.py` (`FaithfulnessEvaluator`), `relevancy.py` (`RelevancyEvaluator`), and `retrieval/evaluator.py` (`RetrieverEvaluator` with `HitRate` & `MRR`).

---

## 4. Priority 3: Haystack (`deepset-ai/haystack`)

### Key Source Files & Engineering Patterns

1. **Typed Pipeline Composition & Tracing**
   - `haystack/core/pipeline/base.py` (`PipelineBase`), `pipeline.py` (`Pipeline`), `breakpoint.py`: Typed input/output socket validation, `max_runs_per_component` cycle guard, structured `PipelineRuntimeError` wrapping, and per-component tracing spans (`haystack.component.input`, `output`, `visits`) using deep-copied inputs.

2. **DocumentJoiner & Rankers**
   - `haystack/components/joiners/document_joiner.py` (`DocumentJoiner`): `RECIPROCAL_RANK_FUSION`, `DISTRIBUTION_BASED_RANK_FUSION` (`mean ± 3*std_dev` min-max rescale with `_finite_score` guard), `MERGE`, `CONCATENATE`.
   - `haystack/components/rankers/lost_in_the_middle.py` (`LostInTheMiddleRanker`): Interleaves top-ranked docs at start & end (`insertion_index = len // 2 + len % 2`).
   - `haystack/components/rankers/meta_field.py` (`MetaFieldRanker`): Blends retrieval score with recency/priority metadata (`float | int | date`).
   - `haystack/components/rankers/llm_ranker.py` (`LLMRanker`): Structured JSON rerank with `raise_on_failure=False` fallback.

3. **Evaluators & Citation Builder**
   - `haystack/components/evaluators/`: `DocumentMRREvaluator`, `DocumentRecallEvaluator` (`SINGLE_HIT | MULTI_HIT`), `DocumentMAPEvaluator`, `FaithfulnessEvaluator` (decomposes answer into atomic claims and scores `[0|1]` entailment), `ContextRelevanceEvaluator`, `AnswerExactMatchEvaluator`.
   - `haystack/components/builders/answer_builder.py` (`AnswerBuilder`): Regex-parses `[1]`, `[1,2]` citations and links `source_index`.

---

## 5. Priority 4: LangChain.js & LangGraph.js (`langchain-ai/*`)

### Key Source Files & Engineering Patterns

1. **Clean TypeScript Abstractions (`langchainjs/libs/langchain-core/src/`)**
   - `documents/document.ts`: `{ pageContent, metadata, id? }`.
   - `embeddings.ts`: `embedDocuments()` + `embedQuery()` with `AsyncCaller` concurrency/retry.
   - `vectorstores.ts`: `similaritySearchVectorWithScore` + `maxMarginalRelevanceSearch` (`MMR` for diversity).
   - `retrievers/document_compressors/index.ts`: `BaseDocumentCompressor.compressDocuments(docs, query)`.

2. **TypeScript Text Splitters (`langchainjs/libs/langchain-textsplitters/src/text_splitter.ts`)**
   - `RecursiveCharacterTextSplitter`: Hierarchical separator fallback (`["\n\n", "\n", " ", ""]`) with `lengthFunction` (can use `js-tiktoken`) and `loc.lines.from/to` provenance tracking.
   - `TokenTextSplitter`: Exact BPE token slicing via `js-tiktoken`.

3. **Stateful Agentic Orchestration & HITL (`langgraphjs/libs/langgraph-core/src/`)**
   - `graph/state.ts`, `graph/annotation.ts`: Typed state channels with per-field reducers (step functions return partial state patches).
   - `prebuilt/tool_node.ts` (`ToolNode`): Executes parallel `tool_calls` via `Promise.all`, converts tool errors into `ToolMessage`s (`handleToolErrors: true`) so the LLM can self-correct, and re-throws `GraphInterrupt`.
   - `interrupt.ts`: Persists checkpoint + `responseSchema` (Zod/JSON Schema) for human-in-the-loop pause/resume.
   - `callbacks.ts` & `langchain-core/src/callbacks/base.ts`: Structured `(runId, parentRunId)` lifecycle hooks (`handleLLMStart/End/Error`, `handleRetrieverStart/End/Error`, `handleToolStart/End/Error`).
