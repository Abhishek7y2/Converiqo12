# CONVERIQO ENTERPRISE — AGENTIC RAG & KNOWLEDGE ENGINE AUDIT
**Module Name:** Agentic RAG / Knowledge Intelligence  
**Auditor:** Principal Enterprise Architect & AI/ML Specialist  
**Audit Date:** November 25, 2026  
**Status:** Backend Production-Grade Hybrid Search / Agent Ingestion Disconnected from WhatsApp  

---

## 1. Executive Summary

Converiqo's Agentic RAG pipeline is a high-performance, enterprise-grade information retrieval architecture implemented in `backend/src/modules/knowledge/`. It features multi-format document extraction (PDF, DOCX, TXT, OCR), background job queue indexing via `KnowledgeIndexWorker`, web crawling via `CrawlerWorker`, pgvector vector storage, hybrid lexical-dense search (BM25 + Cosine similarity), Reciprocal Rank Fusion (RRF), and Cohere reranking.

The RAG engine is fully integrated into the Voice AI context assembly pipeline. However, it is not wired into the WhatsApp channel or web chat interfaces.

---

## 2. Ingestion & Retrieval Architecture

```
┌──────────────────────────────────────────────┐
│ Document Upload (PDF, DOCX, TXT, Web Crawl)  │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────┐
│ KnowledgeIndexWorker & Extraction Pipeline   │
│ - Tika / PDF-Parse / DOCX / OCR Extractors   │
│ - Semantic & Markdown Chunking Engine        │
└──────────────────────┬───────────────────────┘
                       │ Chunks & Metadata
                       ▼
┌──────────────────────────────────────────────┐
│ Embedding Generation (OpenAI / Gemini / Coh) │
│ - 1536-dim / 768-dim normalized vectors      │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────┐
│ PostgreSQL pgvector Store (KnowledgeChunk)   │
│ - HNSW / IVFFlat Indexing with Tenant Filter │
└──────────────────────┬───────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ▼                             ▼
┌─────────────────────────┐ ┌─────────────────────────┐
│ Dense Vector Similarity │ │ BM25 Lexical Keyword    │
│ (Cosine Distance)       │ │ Search (Full Text TS)   │
└──────────────┬──────────┘ └──────────┬──────────────┘
               │                       │
               └──────────────┬────────┘
                              │
                              ▼
┌──────────────────────────────────────────────┐
│ Reciprocal Rank Fusion (rrf.fusion.ts)       │
│ Combines Lexical + Semantic Search Scores    │
└──────────────────────┬───────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────┐
│ Cohere / Cross-Encoder Reranker              │
│ Top-K Reranking & Provenance Assembly        │
└──────────────────────────────────────────────┘
```

---

## 3. Verified Technical Components

| Component | Source Path | Technology / Implementation | Verification Evidence |
| :--- | :--- | :--- | :---: |
| **Vector Store** | `vector-store/pgvector.store.ts` | PostgreSQL `pgvector` extension, HNSW indexing | **Verified** |
| **Lexical Search** | `retrieval/lexical.search.ts` | BM25 frequency-inverse document frequency | **Verified** |
| **Score Fusion** | `retrieval/rrf.fusion.ts` | Reciprocal Rank Fusion ($k=60$) | **Verified** |
| **Embedding Factory** | `embeddings/embedding.factory.ts` | OpenAI `text-embedding-3-small`, Gemini, Cohere | **Verified** |
| **Reranker Adapter** | `rerankers/cohere.reranker.adapter.ts` | Cohere Rerank v3 API / Mock adapter | **Verified** |
| **Background Indexer** | `knowledge-index.worker.ts` | Asynchronous job lease renewal & retry | **Verified** |
| **Web Crawler** | `crawler/crawler.worker.ts` | Cheerio HTML scraper & domain recursion | **Verified** |
| **Context Assembly** | `retrieval/context.assembly.ts` | Parent document metadata, token budgeting | **Verified** |

---

## 4. Cross-Module Availability & Gaps

* **Voice AI Agent Integration:** [agent.service.ts#L545-L595](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/voice/agent.service.ts#L545-L595) queries `knowledgeService.searchKnowledge()` when bound knowledge documents are configured on the agent.
* **WhatsApp Chatbot Disconnect:** Inbound messages received in `whatsapp-webhook.service.ts` do not execute RAG queries.
* **Web FAQ Bot Disconnect:** `faqAiBotService.ts` in the frontend calls `/api/v1/faq-ai` (which is unmapped in the backend).

---

## 5. Scoring & Readiness

* **RAG Backend Retrieval Pipeline:** **95 / 100** (Full hybrid search, pgvector, RRF, Cohere reranking).
* **Document Extraction & Workers:** **90 / 100** (Background workers active in `server.ts`).
* **Omnichannel Access:** **50 / 100** (Only Voice Agent currently leverages the RAG engine).
* **Overall RAG Module Score:** **78 / 100**
