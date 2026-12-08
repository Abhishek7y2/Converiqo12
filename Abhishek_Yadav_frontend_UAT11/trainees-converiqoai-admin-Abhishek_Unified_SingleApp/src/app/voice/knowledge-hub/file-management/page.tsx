"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Upload,
  Search,
  RotateCcw,
  Trash2,
  Globe,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  knowledgeDocumentsApi,
  BackendKnowledgeDocument,
  BackendKnowledgeChunk,
  BackendWebSource,
} from '@/services/knowledgeDocumentsApi';
import { voiceAgentService } from '@/services/voiceAgentService';
import { VoiceAgent } from '@/types/voice';

export interface KnowledgeDocumentItem {
  id: string;
  fileName: string;
  fileFormat: 'PDF' | 'DOCX' | 'TXT' | 'CSV' | 'URL';
  sourceUrl?: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  category: string;
  chunkCount: number;
  tokenCount: number;
  status: 'Uploading' | 'Processing' | 'Indexed' | 'Failed';
  uploadProgress?: number;
  attachedAgents: string[];
  lastUpdated: string;
  errorMessage?: string | null;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mapBackendStatus(status: string): KnowledgeDocumentItem['status'] {
  const s = (status || '').toUpperCase();
  if (s === 'INDEXED') return 'Indexed';
  if (s === 'FAILED') return 'Failed';
  if (s === 'UPLOADED') return 'Uploading';
  return 'Processing';
}

function mapBackendFormat(fmt: string): KnowledgeDocumentItem['fileFormat'] {
  const f = (fmt || '').toUpperCase();
  if (f === 'PDF' || f === 'DOCX' || f === 'TXT' || f === 'CSV' || f === 'URL') {
    return f;
  }
  return 'TXT';
}

function formatDateLabel(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function KnowledgeHubFileManagementPage() {
  const [documents, setDocuments] = useState<KnowledgeDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Drag and Drop & Upload state
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadTab, setUploadTab] = useState<'file' | 'url'>('file');
  const [urlInput, setUrlInput] = useState('');
  const [urlCategory, setUrlCategory] = useState('Website Knowledge');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Delete modal confirmation
  const [documentToDelete, setDocumentToDelete] = useState<KnowledgeDocumentItem | null>(null);

  // Chunks inspector modal state
  const [chunksModalDoc, setChunksModalDoc] = useState<KnowledgeDocumentItem | null>(null);
  const [chunksList, setChunksList] = useState<BackendKnowledgeChunk[]>([]);
  const [chunksLoading, setChunksLoading] = useState<boolean>(false);
  const [chunksError, setChunksError] = useState<string | null>(null);
  const [chunksPage, setChunksPage] = useState<number>(1);
  const [chunksTotalPages, setChunksTotalPages] = useState<number>(1);
  const [chunksTotalCount, setChunksTotalCount] = useState<number>(0);
  const [chunksSearch, setChunksSearch] = useState<string>('');

  const loadDocumentChunks = useCallback(async (doc: KnowledgeDocumentItem, page = 1) => {
    setChunksModalDoc(doc);
    setChunksLoading(true);
    setChunksError(null);
    try {
      const res = await knowledgeDocumentsApi.listChunks(doc.id, { page, pageSize: 20 });
      setChunksList(Array.isArray(res?.data) ? res.data : []);
      setChunksPage(res?.pagination?.page || page);
      setChunksTotalPages(res?.pagination?.totalPages || 1);
      setChunksTotalCount(res?.pagination?.totalCount || 0);
    } catch (err: any) {
      setChunksError(
        err?.response?.data?.message || err?.message || 'Failed to load chunks for this document.'
      );
      setChunksList([]);
    } finally {
      setChunksLoading(false);
    }
  }, []);

  const filteredModalChunks = useMemo(() => {
    const q = chunksSearch.trim().toLowerCase();
    if (!q) return chunksList;
    return chunksList.filter(
      (c) =>
        c.content.toLowerCase().includes(q) ||
        (c.heading && c.heading.toLowerCase().includes(q)) ||
        `#${c.chunkIndex}`.includes(q)
    );
  }, [chunksList, chunksSearch]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3500);
  };

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [docsRes, sourcesRes, agentsRes] = await Promise.all([
        knowledgeDocumentsApi.listDocuments({ page: 1, pageSize: 100 }),
        knowledgeDocumentsApi.listWebSources().catch(() => ({ success: false, data: [] as BackendWebSource[] })),
        voiceAgentService.getAgents({ pageSize: 100 }).catch(() => ({ data: [] as VoiceAgent[] })),
      ]);

      const agents: VoiceAgent[] = Array.isArray(agentsRes?.data) ? agentsRes.data : [];

      const docItems: KnowledgeDocumentItem[] = (docsRes?.data || [])
        .filter((doc: BackendKnowledgeDocument) => doc.category !== 'FAQ Source')
        .map((doc: BackendKnowledgeDocument) => {
        const boundAgentNames = agents
          .filter((ag) => ag.knowledgeDocs?.includes(doc.id) || ag.knowledgeDocs?.includes(doc.fileName))
          .map((ag) => ag.name);

        const wordCount = doc.wordCount || 0;
        const estimatedTokens = wordCount > 0 ? Math.round(wordCount * 1.3) : 0;
        const estimatedChunks = wordCount > 0 ? Math.max(1, Math.ceil(wordCount / 350)) : 0;

        return {
          id: doc.id,
          fileName: doc.fileName,
          fileFormat: mapBackendFormat(doc.fileFormat),
          fileSizeBytes: doc.fileSizeBytes || 0,
          fileSizeFormatted: formatBytes(doc.fileSizeBytes || 0),
          category: doc.category || 'General Knowledge',
          chunkCount: estimatedChunks,
          tokenCount: estimatedTokens,
          status: mapBackendStatus(doc.status),
          attachedAgents: boundAgentNames,
          lastUpdated: formatDateLabel(doc.updatedAt || doc.createdAt),
          errorMessage: doc.errorMessage,
        };
      });

      const webItems: KnowledgeDocumentItem[] = (sourcesRes?.data || []).map((src: BackendWebSource) => {
        const boundAgentNames = agents
          .filter((ag) => ag.knowledgeDocs?.includes(src.id) || ag.knowledgeDocs?.includes(src.url))
          .map((ag) => ag.name);

        return {
          id: src.id,
          fileName: src.url || src.name || 'Web Source',
          fileFormat: 'URL',
          sourceUrl: src.url,
          fileSizeBytes: 0,
          fileSizeFormatted: `${src.pagesCount ?? 0} pages`,
          category: 'Knowledge Base Web',
          chunkCount: 0,
          tokenCount: 0,
          status: mapBackendStatus(src.status),
          attachedAgents: boundAgentNames,
          lastUpdated: formatDateLabel(src.updatedAt || src.createdAt),
        };
      });

      setDocuments([...docItems, ...webItems]);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to load knowledge documents from backend.';
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Stats calculation
  const totalChunks = useMemo(() => documents.reduce((acc, d) => acc + d.chunkCount, 0), [documents]);
  const totalTokens = useMemo(() => documents.reduce((acc, d) => acc + d.tokenCount, 0), [documents]);
  const indexedCount = useMemo(() => documents.filter(d => d.status === 'Indexed').length, [documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter(doc => {
      const matchesSearch =
        doc.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFormat = formatFilter === 'ALL' || doc.fileFormat === formatFilter;
      const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter;

      return matchesSearch && matchesFormat && matchesStatus;
    });
  }, [documents, searchQuery, formatFilter, statusFilter]);

  // Upload handler for File (persisted to backend)
  const handleProcessUploadedFile = async (file: File) => {
    setUploadError(null);

    const MAX_SIZE_BYTES = 25 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      setUploadError(`File "${file.name}" exceeds the 25MB limit. Please upload a smaller file.`);
      return;
    }

    const ext = file.name.split('.').pop()?.toUpperCase();
    if (!['PDF', 'DOCX', 'TXT', 'CSV'].includes(ext || '')) {
      setUploadError(`Unsupported format ".${ext}". Supported formats are: PDF, DOCX, TXT, CSV.`);
      return;
    }

    const tempId = `uploading-${Date.now()}`;
    const optimisticDoc: KnowledgeDocumentItem = {
      id: tempId,
      fileName: file.name,
      fileFormat: ext as KnowledgeDocumentItem['fileFormat'],
      fileSizeBytes: file.size,
      fileSizeFormatted: formatBytes(file.size),
      category: 'General Knowledge',
      chunkCount: 0,
      tokenCount: 0,
      status: 'Uploading',
      uploadProgress: 35,
      attachedAgents: [],
      lastUpdated: 'Just now',
    };

    setDocuments(prev => [optimisticDoc, ...prev]);
    showToast(`Uploading "${file.name}"...`);

    try {
      const uploadRes = await knowledgeDocumentsApi.uploadDocument(file, 'General Knowledge');
      const created = uploadRes.data;

      setDocuments(prev =>
        prev.map(d =>
          d.id === tempId ? { ...d, id: created.id, uploadProgress: 75, status: 'Processing' } : d
        )
      );

      if (created.status === 'CHUNKING' || created.status === 'EMBEDDING') {
        showToast(`Uploaded and queued "${file.name}" for vector indexing.`);
      } else if (created.status === 'EXTRACTED') {
        try {
          await knowledgeDocumentsApi.indexDocument(created.id);
          showToast(`Uploaded and queued "${file.name}" for vector indexing.`);
        } catch (idxErr: any) {
          const idxMsg = idxErr?.response?.data?.message || idxErr?.message || 'Indexing queue failed';
          showToast(`Uploaded "${file.name}", but indexing failed: ${idxMsg}`);
        }
      } else {
        showToast(`Uploaded "${file.name}".`);
      }

      await loadDocuments();
    } catch (err: any) {
      setDocuments(prev => prev.filter(d => d.id !== tempId));
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        `Failed to upload "${file.name}".`;
      setUploadError(msg);
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    try {
      new URL(urlInput);
    } catch {
      setUploadError('Invalid URL. Please enter a valid URL including http:// or https://');
      return;
    }

    setUploadError(null);
    const submittedUrl = urlInput.trim();
    setUrlInput('');
    showToast(`Ingesting webpage URL "${submittedUrl}"...`);

    try {
      await knowledgeDocumentsApi.crawlUrl(submittedUrl, submittedUrl);
      showToast('Webpage crawl job queued successfully.');
      await loadDocuments();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to queue website crawl.';
      setUploadError(msg);
    }
  };

  const confirmDeleteDocument = async () => {
    if (!documentToDelete) return;
    const target = documentToDelete;
    setDocumentToDelete(null);

    try {
      if (target.fileFormat === 'URL') {
        await knowledgeDocumentsApi.deleteWebSource(target.id);
      } else {
        await knowledgeDocumentsApi.deleteDocument(target.id);
      }
      setDocuments(prev => prev.filter(d => d.id !== target.id));
      showToast(`Removed "${target.fileName}" from Knowledge Hub`);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        `Failed to delete "${target.fileName}".`;
      setUploadError(msg);
    }
  };

  const handleRetryIndex = async (docId: string) => {
    const target = documents.find(d => d.id === docId);
    setDocuments(prev =>
      prev.map(d => (d.id === docId ? { ...d, status: 'Processing' } : d))
    );
    showToast('Re-indexing document...');

    try {
      if (target?.status === 'Failed') {
        await knowledgeDocumentsApi.retryDocument(docId);
      }
      await knowledgeDocumentsApi.indexDocument(docId);
      showToast('Document re-indexing queued!');
      await loadDocuments();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to re-index document.';
      setUploadError(msg);
      await loadDocuments();
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {feedbackToast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium border border-gray-700 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Knowledge Hub & Vector Embeddings
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Upload enterprise documents (PDF, DOCX, TXT, CSV) or ingest URL sources for grounded RAG voice retrieval.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* Executive Telemetry Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Indexed Documents
          </span>
          <span className="text-xl font-bold font-mono text-[var(--ui-text,#181818)] dark:text-white mt-1 block">
            {indexedCount} / {documents.length}
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Total Vector Chunks
          </span>
          <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1 block">
            {totalChunks.toLocaleString()}
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Total Token Count
          </span>
          <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
            {totalTokens.toLocaleString()}
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Vector Dimension
          </span>
          <span className="text-xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1 block">
            1536-d (Cosine)
          </span>
        </div>
      </div>

      {/* DRAG AND DROP & URL INGESTION BOX */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-5 shadow-xs space-y-4">
        {/* Upload Switcher */}
        <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
          <div className="flex gap-2">
            <button
              onClick={() => setUploadTab('file')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                uploadTab === 'file'
                  ? 'bg-[var(--ui-accent,#0B5FD3)] text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
              }`}
            >
              Upload Document Files
            </button>
            <button
              onClick={() => setUploadTab('url')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                uploadTab === 'url'
                  ? 'bg-[var(--ui-accent,#0B5FD3)] text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
              }`}
            >
              Ingest Website / URL
            </button>
          </div>
          <span className="text-[11px] text-gray-400 hidden sm:inline">
            Max 25MB per file • PDF, DOCX, TXT, CSV
          </span>
        </div>

        {/* File Drag and Drop Zone */}
        {uploadTab === 'file' ? (
          <div
            onDragOver={e => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-[var(--radius-md,4px)] p-8 text-center cursor-pointer transition-colors ${
              isDragOver
                ? 'border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/5'
                : 'border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] hover:border-gray-400 hover:bg-gray-50/50 dark:hover:bg-gray-900/30'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={e => {
                if (e.target.files && e.target.files[0]) {
                  handleProcessUploadedFile(e.target.files[0]);
                }
              }}
              accept=".pdf,.docx,.txt,.csv"
              className="hidden"
            />
            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[var(--ui-accent,#0B5FD3)] flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Drag and drop your knowledge files here, or <span className="text-[var(--ui-accent,#0B5FD3)] underline">browse files</span>
              </p>
              <p className="text-[11px] text-gray-400">
                Supports PDF, Microsoft Word (.docx), Plain Text (.txt), and Spreadsheets (.csv)
              </p>
            </div>
          </div>
        ) : (
          /* URL Source Ingestion */
          <form onSubmit={handleUrlSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  placeholder="https://converiqo.com/pricing-and-faqs"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-mono dark:text-white"
                />
              </div>

              <input
                type="text"
                value={urlCategory}
                onChange={e => setUrlCategory(e.target.value)}
                placeholder="Category (e.g. FAQ)"
                className="w-44 px-3 py-2 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
              />

              <button
                type="submit"
                className="px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded transition-colors whitespace-nowrap"
              >
                Crawl & Vectorize
              </button>
            </div>
          </form>
        )}

        {/* Upload Error Banner */}
        {uploadError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
            <button onClick={() => setUploadError(null)} className="text-gray-400 hover:text-gray-600">✕</button>
          </div>
        )}
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'ALL', label: 'All Formats' },
              { id: 'PDF', label: 'PDF' },
              { id: 'DOCX', label: 'DOCX' },
              { id: 'TXT', label: 'TXT' },
              { id: 'CSV', label: 'CSV' },
              { id: 'URL', label: 'URL' }
            ].map(fmt => (
              <button
                key={fmt.id}
                onClick={() => setFormatFilter(fmt.id)}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  formatFilter === fmt.id
                    ? 'bg-[var(--ui-accent,#0B5FD3)] text-white font-semibold'
                    : 'bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>

          <span className="text-gray-300 dark:text-gray-700">|</span>

          <div className="flex items-center gap-1">
            {[
              { id: 'ALL', label: 'All Status' },
              { id: 'Indexed', label: 'Indexed' },
              { id: 'Processing', label: 'Processing' },
              { id: 'Failed', label: 'Failed' }
            ].map(st => (
              <button
                key={st.id}
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  statusFilter === st.id
                    ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900 font-semibold'
                    : 'bg-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search documents or category..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] bg-transparent dark:text-white"
          />
        </div>
      </div>

      {/* KNOWLEDGE SOURCE DIRECTORY TABLE */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <tr>
              <th className="px-4 py-3">Document Source</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">File Size</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Chunks</th>
              <th className="px-4 py-3">Tokens</th>
              <th className="px-4 py-3">Attached Agents</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span>Loading knowledge documents...</span>
                  </div>
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-rose-600">
                    <div className="flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-4 h-4" />
                      <span>{loadError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={loadDocuments}
                      className="px-3 py-1 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Retry
                    </button>
                  </div>
                </td>
              </tr>
            ) : filteredDocuments.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                  No knowledge documents found. Upload a file (PDF, DOCX, TXT, CSV) or ingest a URL above.
                </td>
              </tr>
            ) : (
              filteredDocuments.map(doc => (
              <tr key={doc.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors">
                <td className="px-4 py-3.5 max-w-xs">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
                        doc.fileFormat === 'PDF'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : doc.fileFormat === 'DOCX'
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          : doc.fileFormat === 'CSV'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : doc.fileFormat === 'URL'
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                      }`}
                    >
                      {doc.fileFormat}
                    </span>
                    <div className="truncate">
                      <p className="font-semibold text-[var(--ui-text,#181818)] dark:text-white truncate" title={doc.fileName}>
                        {doc.fileName}
                      </p>
                      <span className="text-[10px] text-gray-400">Updated: {doc.lastUpdated}</span>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3.5 font-medium text-gray-600 dark:text-gray-300">
                  {doc.category}
                </td>

                <td className="px-4 py-3.5 font-mono text-gray-500">
                  {doc.fileSizeFormatted}
                </td>

                <td className="px-4 py-3.5">
                  {doc.status === 'Indexed' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Indexed</span>
                    </span>
                  )}
                  {doc.status === 'Processing' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 animate-pulse">
                      <RotateCcw className="w-3 h-3 animate-spin" />
                      <span>Vectorizing...</span>
                    </span>
                  )}
                  {doc.status === 'Uploading' && (
                    <div className="w-24 space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-gray-500">
                        <span>Uploading</span>
                        <span>{doc.uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${doc.uploadProgress || 20}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {doc.status === 'Failed' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                      <AlertCircle className="w-3 h-3" />
                      <span>Failed</span>
                    </span>
                  )}
                </td>

                <td className="px-4 py-3.5 font-mono font-medium text-gray-700 dark:text-gray-300">
                  {doc.chunkCount > 0 || doc.status === 'Indexed' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setChunksSearch('');
                        void loadDocumentChunks(doc, 1);
                      }}
                      className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline font-mono font-medium"
                      title="Inspect vector chunks"
                    >
                      <span>{doc.chunkCount > 0 ? `${doc.chunkCount} chunks` : 'View chunks'}</span>
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    '—'
                  )}
                </td>

                <td className="px-4 py-3.5 font-mono text-gray-500">
                  {doc.tokenCount > 0 ? doc.tokenCount.toLocaleString() : '—'}
                </td>

                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap gap-1 max-w-xs">
                    {doc.attachedAgents.length > 0 ? (
                      doc.attachedAgents.map((ag, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                        >
                          {ag}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-gray-400 italic">None bound</span>
                    )}
                  </div>
                </td>

                <td className="px-4 py-3.5 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {doc.status === 'Failed' && (
                      <button
                        onClick={() => handleRetryIndex(doc.id)}
                        className="p-1.5 text-blue-600 hover:text-blue-800 rounded"
                        title="Retry Indexing"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {doc.fileFormat !== 'URL' && (doc.chunkCount > 0 || doc.status === 'Indexed') && (
                      <button
                        type="button"
                        onClick={() => {
                          setChunksSearch('');
                          void loadDocumentChunks(doc, 1);
                        }}
                        className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                        title="View Chunks"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => setDocumentToDelete(doc)}
                      className="p-1.5 text-gray-400 hover:text-rose-500 rounded"
                      title="Delete Document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>

      {/* VECTOR CHUNKS INSPECTOR MODAL */}
      {chunksModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-4xl w-full max-h-[85vh] flex flex-col shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <div>
                <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>Vector Chunks — {chunksModalDoc.fileName}</span>
                </h3>
                <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-0.5">
                  {chunksTotalCount} total indexed chunks • Page {chunksPage} of {chunksTotalPages}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChunksModalDoc(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded"
                aria-label="Close chunks modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-gray-50/70 dark:bg-[#0B172B] flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chunksSearch}
                  onChange={(e) => setChunksSearch(e.target.value)}
                  placeholder="Filter chunks on this page by text, heading, or #index..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800 dark:text-gray-100"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {chunksLoading ? (
                <div className="flex items-center justify-center py-12 text-xs text-gray-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span>Loading chunks...</span>
                </div>
              ) : chunksError ? (
                <div className="p-4 rounded border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  {chunksError}
                </div>
              ) : filteredModalChunks.length === 0 ? (
                <div className="text-center py-10 text-xs text-gray-500">
                  No chunks found for this document.
                </div>
              ) : (
                filteredModalChunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-lg p-3.5 bg-white dark:bg-[#0B172B] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          Chunk #{chunk.chunkIndex + 1}
                        </span>
                        {chunk.heading && (
                          <span className="font-medium text-gray-700 dark:text-gray-200">
                            {chunk.heading}
                          </span>
                        )}
                        {chunk.pageNumber != null && (
                          <span className="text-gray-500 dark:text-gray-400">
                            Page {chunk.pageNumber}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-mono text-gray-500 dark:text-gray-400">
                        <span>{chunk.tokenCount} tokens</span>
                        <span>•</span>
                        <span>{chunk.charCount} chars</span>
                      </div>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-gray-800 dark:text-gray-200 bg-gray-50/80 dark:bg-[#0E1C33] p-3 rounded border border-gray-100 dark:border-[#1B2E4E]">
                      {chunk.content}
                    </pre>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-gray-50/70 dark:bg-[#0B172B]">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Showing {filteredModalChunks.length} of {chunksTotalCount} chunks
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={chunksLoading || chunksPage <= 1}
                  onClick={() => void loadDocumentChunks(chunksModalDoc, chunksPage - 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-gray-200 dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="text-xs font-mono text-gray-600 dark:text-gray-300">
                  {chunksPage} / {chunksTotalPages}
                </span>
                <button
                  type="button"
                  disabled={chunksLoading || chunksPage >= chunksTotalPages}
                  onClick={() => void loadDocumentChunks(chunksModalDoc, chunksPage + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-gray-200 dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {documentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Delete Knowledge Source
              </h3>
            </div>

            <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] leading-relaxed">
              Are you sure you want to delete <strong className="text-gray-900 dark:text-white">{documentToDelete.fileName}</strong>? All {documentToDelete.chunkCount} vector chunks will be permanently purged from the RAG embedding database.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                onClick={() => setDocumentToDelete(null)}
                className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteDocument}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
