# Stage 2 — Verification & Audit Report

**Date:** 2026-11-26  
**Auditor Role:** Principal TypeScript Engineer & RAG Quality Auditor  
**Scope:** Complete verification of Stage 2 parsing improvements, regression suites, and embedding provider diagnostics. Zero secrets exposed.

---

## 1. Actual Files Inspected
1. `backend/src/modules/knowledge/extractors/table-normalizer.ts`
2. `backend/src/modules/knowledge/extractors/docx.extractor.ts`
3. `backend/src/modules/knowledge/extractors/ocr.adapter.ts`
4. `backend/src/modules/knowledge/extractors/pdf.extractor.ts`
5. `backend/src/config/env.ts`
6. `backend/tests/stage2-extractors.test.ts`

---

## 2. Stage 2 Code & Edge-Case Verification Findings

### A. `table-normalizer.ts`
- **Verified Working:**
  - Parses `<table>...</table>` blocks, handles `colspan` and `rowspan` clamped to `MAX_SPAN = 64` (prevents OOM from malicious `colspan="999999"`), decodes common HTML entities, pads jagged rows to `maxCols`, and formats valid Markdown tables.
- **Verified Edge-Case Gaps:**
  1. **`rowspan` text repetition (`table-normalizer.ts:71`):** `grid[targetRow][targetCol] = r === 0 ? text : text;` repeats `text` across all spanned rows (fine for row-aligned RAG chunks, but `r === 0 ? text : ''` or explicit span markers may be preferred if exact numeric sums are needed).
  2. **Nested `<table>` & `<thead>`/`<tfoot>` ordering:** Regex `/<table\b[^>]*>([\s\S]*?)<\/table>/gi` is non-nested (outer `<table` matches up to inner `</table>` if a DOCX has nested tables), and `<tfoot>` rows appearing before `<tbody>` in HTML are not reordered to the bottom.
  3. **Header-only or captionless tables:** Always promotes `normalizedGrid[0]` to `headers` even if row 0 is a `<td>` data row without `<th>`.

### B. `docx.extractor.ts`
- **Verified Working:**
  - Preserves PK magic-byte validation (`PK\x03\x04`), `MAX_UNCOMPRESSED_TEXT_CHARS = 50 MB` zip-bomb guard, and non-fatal degradation if `mammoth.convertToHtml` fails.
  - Populates `sections[].tables` and `metadata.extractedTableCount`.
- **Verified Bug / Gap (Text Duplication):**
  - `mammoth.extractRawText({ buffer })` **already** emits the plain text of every table cell in reading order. Appending `markdownTablesText` at the end (`${rawText.trim()}\n\n${markdownTablesText}`) **duplicates** table content in `finalText` (once as flat unformatted cell lines, once as a Markdown table). Also, `stage2-extractors.test.ts` did not yet include a direct `DocxExtractor` unit test with a mocked `mammoth.convertToHtml` table.

### C. `ocr.adapter.ts` & `pdf.extractor.ts`
- **Verified Working:**
  - `isGarbledOrEmptyPage()` accurately flags pages with `< 30` non-whitespace chars or `> 30%` replacement/control characters.
  - Clean PDF pages do **not** invoke OCR (`ocrSpy` called `0` times on clean page 1).
  - Dirty/empty pages invoke OCR **only** when `this.ocr.isEnabled()` (`ENABLE_OCR_FALLBACK=true` and `NODE_ENV !== 'test'`).
  - OCR failures on a dirty page are caught per-page and degrade gracefully without destroying already-extracted text on other pages or aborting the document.
  - Existing `ExtractedDocumentResult` API contract (`text`, `wordCount`, `pageCount`, `sections`, `metadata`) remains 100% backward-compatible.
- **Verified Security, Payload & Performance Risks in `ocr.adapter.ts`:**
  1. **External Tenant Data Egress (Privacy Risk):** `GeminiVisionOcrAdapter` sends the base64 PDF to Google's external `generativelanguage.googleapis.com` API. Without per-tenant opt-in / DPA consent or PII redaction, sensitive tenant PDFs (contracts, IDs, invoices) would leave Converiqo's database boundary when `ENABLE_OCR_FALLBACK=true`.
  2. **Full-PDF Payload per Dirty Page (`ocr.adapter.ts:50`):** `pdfBuffer.toString('base64')` sends the **entire** PDF binary on **every** dirty page loop iteration (`N` dirty pages = `N` full-PDF uploads). For a 20 MB PDF with 10 scanned pages, this would upload 200 MB and likely hit Gemini inline-data request size limits (`20 MB` payload cap) or `15s` timeout.
  3. **No Retry / Rate-Limit Backoff:** `429` or transient `5xx` responses return `''` immediately without retry.

---

## 3. Part B — Freshly Executed Verification & Regression Results

All commands executed fresh in `c:\Users\Admin\Pictures\Camera Roll\New Converico\backend`:

1. **TypeScript Compiler (`npx tsc --noEmit`):**
   - Output: `TSC_EXIT=0` (Exit code `0`, 0 errors)
2. **Vitest Run 1 (`npx vitest run --no-file-parallelism tests/stage2-extractors.test.ts tests/sprint7.test.ts tests/sprint8.test.ts tests/crawler.test.ts tests/embedding-adapters.test.ts`):**
   - Exit code: `0`
   - `tests/crawler.test.ts`: **37 passed** (3112ms)
   - `tests/sprint8.test.ts`: **21 passed** (3008ms)
   - `tests/sprint7.test.ts`: **29 passed** (3384ms)
   - `tests/embedding-adapters.test.ts`: **7 passed** (22ms)
   - `tests/stage2-extractors.test.ts`: **5 passed** (14ms)
   - **Total Run 1:** **5 test files passed, 99 tests passed** (27.01s)
3. **Vitest Run 2 (`npx vitest run tests/rag-retrieval-optimization.test.ts`):**
   - Exit code: `0`
   - `tests/rag-retrieval-optimization.test.ts`: **17 passed** (5026ms)
   - Benchmark output: `6` queries, `Recall@1: 100.0%`, `Recall@3: 100.0%`, `Recall@5: 100.0%`, `MRR: 1.0000`, `Avg In-Memory / Mock Latency: 79.97 ms`.

**Grand Total:** **6 test files, 116 / 116 tests passed**, `tsc --noEmit` **0 errors**.

---

## 4. Part C — Embedding Provider Investigation (No Secrets Exposed)

| Provider | Config / Credential Status | Live Probe Result | Compatibility with `vector(768)` |
| :--- | :--- | :--- | :--- |
| **OpenAI** | `OPENAI_API_KEY=[SET]`, `OPENAI_EMBEDDING_MODEL=text-embedding-3-large` | **HTTP `429`** (`code: "credit_balance_exhausted"`, `type: "insufficient_quota"`) | Compatible (`dimensions: 768`), blocked on billing/credits |
| **Gemini (`text-embedding-004`)** | `GEMINI_API_KEY=[SET]` (hardcoded default in `gemini.embedding.adapter.ts`) | **HTTP `404`** (`NOT_FOUND` in `v1beta`) | Broken — `text-embedding-004` retired in `v1beta` |
| **Gemini (`gemini-embedding-001`)** | `GEMINI_API_KEY=[SET]` | **HTTP `200`**, `hasValues: true`, `dim: 768` | **LIVE & WORKING** (`outputDimensionality: 768`) |
| **Cohere** | `COHERE_API_KEY=[UNSET]` | Not probed (key unset) | Compatible (`projectVector` to `768`), blocked on missing key |
| **Mock** | `EMBEDDING_PROVIDER=mock`, `RERANKER_PROVIDER=mock` | Active in `backend/.env` | `768` dims (`deterministic-hash-v1`) |

### Existing Mock-Indexed Inventory & Safe Rollback
- **Neon DB Inventory:** `2` `INDEXED` documents, `25` chunks (`provider: "mock"`, `model: "deterministic-hash-v1"`).
- **Recommended Safe Provider Path:** Update `GeminiEmbeddingAdapter` default model from `text-embedding-004` to `gemini-embedding-001` (or configurable `GEMINI_EMBEDDING_MODEL`), switch `EMBEDDING_PROVIDER=gemini` in staging `.env` after approval, and re-index the 2 documents.
- **Rollback:** Set `EMBEDDING_PROVIDER=mock` in `.env` and re-index (or keep `mock` rows until `gemini` re-index succeeds).

---

## 5. Explicit GO / NO-GO Recommendation for Stage 2 & Stage 3

- **Stage 2 Status:** **CONDITIONAL PASS** — Safe for production *only* with `ENABLE_OCR_FALLBACK=false` (current default). Before enabling `ENABLE_OCR_FALLBACK=true`, `ocr.adapter.ts` should enforce a max PDF size guard / page-splitting and per-tenant OCR consent, and `docx.extractor.ts` should deduplicate table text from `rawText`.
- **Stage 3A (Token Counting + Ancestor Heading Paths):** **GO** (zero DB migration risk, backward-compatible).
- **Stage 3B (Parent-Child Chunks + DB Migration):** **HOLD pending review** of migration & re-indexing plan in `STAGE_3_READINESS_REPORT.md`.
