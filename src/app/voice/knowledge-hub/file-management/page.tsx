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
  FileText,
  Loader2,
  Sparkles,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  Layers
} from 'lucide-react';
import {
  knowledgeService,
  KnowledgeDocument,
  WebSourceItem,
  CrawledPageItem
} from '@/services/knowledgeService';

export default function KnowledgeHubFileManagementPage() {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Drag and Drop & Upload state
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadTab, setUploadTab] = useState<'file' | 'url'>('file');
  const [urlInput, setUrlInput] = useState('');
  const [urlDepth, setUrlDepth] = useState<number>(2);
  const [urlName, setUrlName] = useState('');
  const [isSubmittingUrl, setIsSubmittingUrl] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('General');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Web Sources state (TSK-AI-09)
  const [webSources, setWebSources] = useState<WebSourceItem[]>([]);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [reindexingSourceId, setReindexingSourceId] = useState<string | null>(null);
  const [sourceToDelete, setSourceToDelete] = useState<WebSourceItem | null>(null);
  const [selectedSourceForPages, setSelectedSourceForPages] = useState<string | null>(null);
  const [sourcePages, setSourcePages] = useState<CrawledPageItem[]>([]);
  const [isLoadingPages, setIsLoadingPages] = useState(false);

  // Delete modal confirmation
  const [documentToDelete, setDocumentToDelete] = useState<KnowledgeDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Active view tab: Files, Web Sources, or Semantic RAG Sandbox
  const [activeTab, setActiveTab] = useState<'files' | 'web-sources' | 'rag-sandbox'>('files');
  const [indexingDocId, setIndexingDocId] = useState<string | null>(null);
  const [ragQuery, setRagQuery] = useState('');
  const [isSearchingRag, setIsSearchingRag] = useState(false);
  const [ragResults, setRagResults] = useState<any[]>([]);
  const [ragSearched, setRagSearched] = useState(false);
  const [ragEmbeddingProvider, setRagEmbeddingProvider] = useState<string | null>(null);
  const [ragRetrievalStages, setRagRetrievalStages] = useState<any | null>(null);
  const [ragAssembledContext, setRagAssembledContext] = useState<any | null>(null);
  const [enableReranking, setEnableReranking] = useState(true);
  const [assembleParentContext, setAssembleParentContext] = useState(true);
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setFeedbackToast({ type, message });
    setTimeout(() => setFeedbackToast(null), 4000);
  }, []);

  // Fetch documents from real backend API
  const fetchDocuments = useCallback(async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (formatFilter !== 'ALL') params.format = formatFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await knowledgeService.getDocuments(params);
      setDocuments(res.data || []);
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Failed to load knowledge documents';
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [formatFilter, statusFilter, searchQuery, showToast]);

  // Fetch web sources (TSK-AI-09)
  const fetchWebSources = useCallback(async () => {
    try {
      setIsLoadingSources(true);
      const sources = await knowledgeService.getWebSources();
      setWebSources(sources || []);
    } catch (err: any) {
      // Silent error or toast
    } finally {
      setIsLoadingSources(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
    fetchWebSources();
  }, [fetchDocuments, fetchWebSources]);

  // Polling for documents currently in processing/indexing status
  useEffect(() => {
    const processingDocs = documents.filter(
      (d) =>
        d.status === 'PROCESSING' ||
        d.status === 'UPLOADING' ||
        d.status === 'CHUNKING' ||
        d.status === 'EMBEDDING'
    );
    if (processingDocs.length === 0) return;

    const interval = setInterval(async () => {
      try {
        const res = await knowledgeService.getDocuments();
        setDocuments(res.data || []);
      } catch {
        // Silent catch during background poll
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [documents]);

  // Polling for web sources currently in CRAWLING status
  useEffect(() => {
    const crawlingSources = webSources.filter((s) => s.status === 'CRAWLING');
    if (crawlingSources.length === 0) return;

    const interval = setInterval(async () => {
      try {
        const sources = await knowledgeService.getWebSources();
        setWebSources(sources || []);
        // Also refresh documents as newly crawled pages reach INDEXED
        const docRes = await knowledgeService.getDocuments();
        setDocuments(docRes.data || []);
      } catch {
        // Silent catch
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [webSources]);

  // Stats calculation
  const totalWords = useMemo(() => documents.reduce((acc, d) => acc + (d.wordCount || 0), 0), [documents]);
  const totalPages = useMemo(() => documents.reduce((acc, d) => acc + (d.pageCount || 0), 0), [documents]);
  const extractedCount = useMemo(() => documents.filter((d) => d.status === 'EXTRACTED').length, [documents]);
  const indexedCount = useMemo(() => documents.filter((d) => d.status === 'INDEXED').length, [documents]);
  const crawledSourcesCount = useMemo(() => webSources.length, [webSources]);

  // Real upload handler
  const handleProcessUploadedFile = async (file: File) => {
    setUploadError(null);

    // Validate size (20MB)
    const MAX_SIZE_BYTES = 20 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      setUploadError(`File "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 20MB limit.`);
      return;
    }

    // Validate extension (.pdf, .docx, .csv, .txt, .md)
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'csv', 'txt', 'md', 'markdown'].includes(ext || '')) {
      setUploadError(`Unsupported format ".${ext}". Allowed formats: PDF, DOCX, CSV, TXT, Markdown.`);
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(10);
      showToast(`Uploading "${file.name}" to private tenant storage...`);

      const uploadedDoc = await knowledgeService.uploadDocument(
        file,
        uploadCategory,
        (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(pct);
          }
        }
      );

      showToast(`Document "${uploadedDoc.fileName}" uploaded and processed (${uploadedDoc.status})`);
      await fetchDocuments();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Upload failed';
      setUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessUploadedFile(e.dataTransfer.files[0]);
    }
  };

  // URL Crawl Submission (TSK-AI-09)
  const handleCrawlUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      setUploadError('Please enter a website URL or sitemap link.');
      return;
    }

    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      setUploadError('URL must use http:// or https:// protocol.');
      return;
    }

    try {
      setIsSubmittingUrl(true);
      showToast(`Initiating SSRF-safe crawl job for ${trimmedUrl}...`);

      const response = await knowledgeService.crawlUrl({
        url: trimmedUrl,
        maxDepth: urlDepth,
        name: urlName.trim() || undefined
      });

      showToast(`Crawl job queued! Domain: ${response.data.source.rootDomain} (Job ID: ${response.data.job.id.slice(0, 8)})`);
      setUrlInput('');
      setUrlName('');
      await fetchWebSources();
      setActiveTab('web-sources');
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Crawl submission failed';
      setUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmittingUrl(false);
    }
  };

  // Re-index Web Source (TSK-AI-09)
  const handleReindexSource = async (sourceId: string) => {
    try {
      setReindexingSourceId(sourceId);
      showToast('Queueing re-crawl job...');
      await knowledgeService.reindexWebSource(sourceId);
      showToast('Re-crawl job enqueued. Unchanged pages will be skipped via SHA-256 hash detection.');
      await fetchWebSources();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Re-crawl failed';
      showToast(msg, 'error');
    } finally {
      setReindexingSourceId(null);
    }
  };

  // Delete Web Source (TSK-AI-09)
  const handleDeleteSource = async (source: WebSourceItem) => {
    try {
      await knowledgeService.deleteWebSource(source.id);
      showToast(`Removed website source "${source.name || source.rootDomain}"`);
      setSourceToDelete(null);
      await fetchWebSources();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Delete failed';
      showToast(msg, 'error');
    }
  };

  // Inspect Crawled Pages (TSK-AI-09)
  const handleViewPages = async (sourceId: string) => {
    if (selectedSourceForPages === sourceId) {
      setSelectedSourceForPages(null);
      return;
    }
    try {
      setSelectedSourceForPages(sourceId);
      setIsLoadingPages(true);
      const details = await knowledgeService.getWebSource(sourceId);
      setSourcePages(details.crawledPages || []);
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Failed to load crawled pages';
      showToast(msg, 'error');
    } finally {
      setIsLoadingPages(false);
    }
  };

  const confirmDeleteDocument = async () => {
    if (!documentToDelete) return;
    try {
      setIsDeleting(true);
      await knowledgeService.deleteDocument(documentToDelete.id);
      showToast(`Removed "${documentToDelete.fileName}" from Knowledge Hub`);
      setDocumentToDelete(null);
      await fetchDocuments();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Failed to delete document';
      showToast(msg, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRetryExtraction = async (docId: string) => {
    showToast('Re-triggering text extraction...');
    try {
      const updated = await knowledgeService.retryDocument(docId);
      showToast(`Retry completed with status ${updated.status}`);
      await fetchDocuments();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Retry failed';
      showToast(msg, 'error');
    }
  };

  const handleIndexDocument = async (docId: string) => {
    showToast('Queueing document indexing...');
    try {
      setIndexingDocId(docId);
      const updated = await knowledgeService.indexDocument(docId);
      showToast(`Indexing queued for "${updated.fileName}". Status will update when vectors are persisted.`);
      await fetchDocuments();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Indexing failed';
      showToast(msg, 'error');
    } finally {
      setIndexingDocId(null);
    }
  };

  const handleSemanticSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ragQuery.trim()) return;

    try {
      setIsSearchingRag(true);
      setRagSearched(true);
      const res = await knowledgeService.semanticSearch(ragQuery.trim(), {
        limit: 10,
        denseTopK: 25,
        lexicalTopK: 25,
        enableReranking,
        assembleParentContext,
        maxContextTokens: 2000,
      });
      setRagResults(res.results || []);
      setRagEmbeddingProvider(res.embeddingProvider);
      setRagRetrievalStages(res.retrievalStages || null);
      setRagAssembledContext(res.assembledContext || null);
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.message || 'Search failed';
      showToast(msg, 'error');
    } finally {
      setIsSearchingRag(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {feedbackToast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded shadow-lg text-xs font-medium border animate-in fade-in ${
            feedbackToast.type === 'success'
              ? 'bg-gray-900 text-white border-gray-700'
              : 'bg-rose-900 text-white border-rose-700'
          }`}
        >
          {feedbackToast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400" />
          )}
          <span>{feedbackToast.message}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Knowledge Hub & Document Ingestion
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Enterprise document ingestion engine (PDF, DOCX, CSV, TXT, Markdown) & SSRF-safe Web Crawler with automatic change detection.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs disabled:opacity-50"
          >
            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{isUploading ? `Uploading (${uploadProgress}%)` : 'Upload Document'}</span>
          </button>
        </div>
      </div>

      {/* View Switcher: Document Management vs Web Crawler vs Semantic RAG Sandbox */}
      <div className="flex border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] gap-4">
        <button
          onClick={() => setActiveTab('files')}
          className={`pb-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'files'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Documents & Files ({documents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('web-sources')}
          className={`pb-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'web-sources'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'
          }`}
        >
          <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Web Sources & Crawler</span>
          <span className="px-1.5 py-0.5 text-[9px] font-mono bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 rounded font-semibold">
            {crawledSourcesCount} Sources
          </span>
        </button>

        <button
          onClick={() => setActiveTab('rag-sandbox')}
          className={`pb-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'rag-sandbox'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <span>Semantic RAG Search Sandbox</span>
          <span className="px-1.5 py-0.5 text-[9px] font-mono bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 rounded font-semibold">
            {indexedCount} Indexed
          </span>
        </button>
      </div>

      {/* Indexing status note */}
      <div className="p-3 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            Crawled web pages and documents are verified via SHA-256 hash checks and indexed asynchronously into PostgreSQL pgvector for semantic RAG grounding.
          </span>
        </div>
      </div>

      {/* Telemetry Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Indexed Documents
          </span>
          <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
            {indexedCount} / {documents.length}
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Web Sources Crawled
          </span>
          <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1 block">
            {crawledSourcesCount} Active
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Total Words Ingested
          </span>
          <span className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1 block">
            {totalWords.toLocaleString()}
          </span>
        </div>

        <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xs">
          <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
            Vector Indexing Engine
          </span>
          <span className="text-xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1 block">
            PostgreSQL pgvector
          </span>
        </div>
      </div>

      {/* TAB 1: FILE INGESTION & DOCUMENT DIRECTORY */}
      {activeTab === 'files' && (
        <>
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
                  Crawl Website / Sitemap
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-500">Category:</span>
                <input
                  type="text"
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  placeholder="e.g. Policies, Pricing, Specifications"
                  className="px-2.5 py-1 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                />
                <span className="text-[11px] text-gray-400 hidden sm:inline ml-2">
                  Max 20MB per file • PDF, DOCX, CSV, TXT, Markdown
                </span>
              </div>
            </div>

            {/* File Drag and Drop Zone */}
            {uploadTab === 'file' ? (
              <div
                onDragOver={(e) => {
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
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleProcessUploadedFile(e.target.files[0]);
                    }
                  }}
                  accept=".pdf,.docx,.csv,.txt,.md,.markdown"
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[var(--ui-accent,#0B5FD3)] flex items-center justify-center">
                    {isUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
                  </div>
                  <p className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Drag and drop files here, or <span className="text-[var(--ui-accent,#0B5FD3)] underline">browse files</span>
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Supports PDF, DOCX, CSV tables, Plain Text, and Markdown. Automatic SHA-256 deduplication per tenant.
                  </p>
                </div>
              </div>
            ) : (
              /* REAL URL / SITEMAP CRAWL FORM (TSK-AI-09) */
              <form onSubmit={handleCrawlUrlSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-6 relative">
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                      Website URL or Sitemap XML:
                    </label>
                    <div className="relative">
                      <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://example.com/docs or https://example.com/sitemap.xml"
                        className="w-full pl-9 pr-3 py-2 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-mono dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        required
                      />
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                      Source Label (Optional):
                    </label>
                    <input
                      type="text"
                      value={urlName}
                      onChange={(e) => setUrlName(e.target.value)}
                      placeholder="e.g. Help Center Documentation"
                      className="w-full px-3 py-2 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                      Crawl Depth:
                    </label>
                    <select
                      value={urlDepth}
                      onChange={(e) => setUrlDepth(parseInt(e.target.value, 10))}
                      className="w-full px-3 py-2 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-white dark:bg-[#0E1C33] dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value={1}>Depth 1: Single Page Only</option>
                      <option value={2}>Depth 2: Direct Links (Recommended)</option>
                      <option value={3}>Depth 3: Deep Traversal (Max 3 Hops)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <ShieldAlert className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      SSRF-hardened: Blocks private IPs, loopbacks, and cloud metadata. Strictly respects robots.txt disallow rules.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingUrl || !urlInput.trim()}
                    className="px-5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shadow-xs"
                  >
                    {isSubmittingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                    <span>{isSubmittingUrl ? 'Starting Crawl...' : 'Enqueue Website Crawl'}</span>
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
                <button onClick={() => setUploadError(null)} className="text-gray-400 hover:text-gray-600">
                  ✕
                </button>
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
                  { id: 'CSV', label: 'CSV' },
                  { id: 'TXT', label: 'TXT' },
                  { id: 'MARKDOWN', label: 'MD' },
                ].map((fmt) => (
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
                  { id: 'EXTRACTED', label: 'Extracted' },
                  { id: 'PROCESSING', label: 'Processing' },
                  { id: 'FAILED', label: 'Failed' },
                ].map((st) => (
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
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by file name..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] bg-transparent dark:text-white"
              />
            </div>
          </div>

          {/* KNOWLEDGE SOURCE DIRECTORY TABLE */}
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] overflow-hidden shadow-xs">
            {isLoading ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-2 text-gray-500">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <p className="text-xs">Loading tenant documents...</p>
              </div>
            ) : documents.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-2 text-gray-500">
                <FileText className="w-8 h-8 text-gray-400" />
                <p className="text-xs font-semibold">No knowledge documents found</p>
                <p className="text-[11px] text-gray-400">Upload a PDF, DOCX, CSV, TXT, or Markdown file to begin.</p>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                  <tr>
                    <th className="px-4 py-3">Document Source</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">File Size</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Words</th>
                    <th className="px-4 py-3">Pages</th>
                    <th className="px-4 py-3">SHA-256 Checksum</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
                  {documents.map((doc) => (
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
                                : doc.fileFormat === 'MARKDOWN'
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
                            <span className="text-[10px] text-gray-400">
                              Uploaded: {new Date(doc.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-medium text-gray-600 dark:text-gray-300">
                        {doc.category || 'General'}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-gray-500">
                        {formatFileSize(doc.fileSizeBytes)}
                      </td>

                      <td className="px-4 py-3.5">
                        {doc.status === 'INDEXED' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Indexed</span>
                          </span>
                        )}
                        {doc.status === 'EXTRACTED' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Extracted</span>
                          </span>
                        )}
                        {doc.status === 'CHUNKING' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800 animate-pulse">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Chunking...</span>
                          </span>
                        )}
                        {doc.status === 'EMBEDDING' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-50 text-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800 animate-pulse">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Embedding...</span>
                          </span>
                        )}
                        {doc.status === 'PROCESSING' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 animate-pulse">
                            <RotateCcw className="w-3 h-3 animate-spin" />
                            <span>Extracting text...</span>
                          </span>
                        )}
                        {doc.status === 'UPLOADING' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Uploading...</span>
                          </span>
                        )}
                        {doc.status === 'FAILED' && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800 cursor-help"
                            title={doc.errorMessage || 'Extraction failed'}
                          >
                            <AlertCircle className="w-3 h-3" />
                            <span>Failed</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-mono font-medium text-gray-700 dark:text-gray-300">
                        {doc.wordCount > 0 ? `${doc.wordCount.toLocaleString()} words` : '—'}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-gray-500">
                        {doc.pageCount > 0 ? doc.pageCount : '—'}
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[10px] text-gray-400">
                        {doc.checksumSha256 ? `${doc.checksumSha256.substring(0, 12)}...` : '—'}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {(doc.status === 'EXTRACTED' || doc.status === 'INDEXED' || doc.status === 'FAILED') && doc.wordCount > 0 && (
                            <button
                              onClick={() => handleIndexDocument(doc.id)}
                              disabled={indexingDocId === doc.id}
                              className="px-2 py-1 text-[10px] font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded flex items-center gap-1 transition-colors"
                              title={doc.status === 'INDEXED' ? 'Re-index vectors' : doc.status === 'FAILED' ? 'Retry indexing' : 'Generate chunks & vectors'}
                            >
                              {indexingDocId === doc.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Sparkles className="w-3 h-3" />
                              )}
                              <span>{doc.status === 'INDEXED' ? 'Re-index' : doc.status === 'FAILED' ? 'Retry index' : 'Index'}</span>
                            </button>
                          )}

                          {doc.status === 'FAILED' && doc.stage === 'EXTRACTION_FAILED' && (
                            <button
                              onClick={() => handleRetryExtraction(doc.id)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 rounded"
                              title="Retry Extraction"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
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
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* TAB 2: WEB SOURCES & CRAWLER MANAGEMENT (TSK-AI-09) */}
      {activeTab === 'web-sources' && (
        <div className="space-y-6">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Public Website Sources & Continuous Re-indexing</span>
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Manage public websites crawled for RAG grounding. The crawler enforces robots.txt policies, extracts clean Markdown, uses SHA-256 hashing to skip unchanged content, and queues new or modified pages for pgvector indexing.
                </p>
              </div>

              <button
                onClick={fetchWebSources}
                disabled={isLoadingSources}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 text-xs font-medium rounded transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSources ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>
            </div>

            {/* Registered Web Sources Table */}
            {isLoadingSources ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-2 text-gray-500">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                <p className="text-xs">Loading website sources...</p>
              </div>
            ) : webSources.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-2 text-gray-500">
                <Globe className="w-8 h-8 text-gray-400" />
                <p className="text-xs font-semibold">No website sources registered yet</p>
                <p className="text-[11px] text-gray-400">
                  Switch to the "Documents & Files" tab and enter a website URL or sitemap link to schedule your first crawl.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                    <tr>
                      <th className="px-4 py-3">Website / Source</th>
                      <th className="px-4 py-3">Domain</th>
                      <th className="px-4 py-3">Max Depth</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Pages Crawled</th>
                      <th className="px-4 py-3">Last Crawled</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
                    {webSources.map((source) => (
                      <React.Fragment key={source.id}>
                        <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                              <div className="truncate max-w-xs">
                                <p className="font-semibold text-gray-900 dark:text-white truncate" title={source.rootUrl}>
                                  {source.name || source.rootUrl}
                                </p>
                                <a
                                  href={source.rootUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 truncate"
                                >
                                  <span>{source.rootUrl}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 font-mono text-gray-600 dark:text-gray-300">
                            {source.rootDomain}
                          </td>

                          <td className="px-4 py-3.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                              Depth {source.maxDepth}
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            {source.status === 'ACTIVE' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Active</span>
                              </span>
                            )}
                            {source.status === 'CRAWLING' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800 animate-pulse">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>Crawling...</span>
                              </span>
                            )}
                            {source.status === 'FAILED' && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800 cursor-help"
                                title={source.lastError || 'Crawl failed'}
                              >
                                <AlertCircle className="w-3 h-3" />
                                <span>Failed</span>
                              </span>
                            )}
                            {source.status === 'PAUSED' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                                <span>Paused</span>
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 font-mono">
                            <button
                              onClick={() => handleViewPages(source.id)}
                              className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 hover:underline"
                            >
                              <span>{source._count?.crawledPages ?? 0} pages</span>
                              {selectedSourceForPages === source.id ? (
                                <ChevronDown className="w-3 h-3" />
                              ) : (
                                <ChevronRight className="w-3 h-3" />
                              )}
                            </button>
                          </td>

                          <td className="px-4 py-3.5 text-gray-500 font-mono text-[11px]">
                            {source.lastCrawledAt ? new Date(source.lastCrawledAt).toLocaleString() : 'Not yet crawled'}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleReindexSource(source.id)}
                                disabled={reindexingSourceId === source.id || source.status === 'CRAWLING'}
                                className="px-2.5 py-1 text-[10px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded flex items-center gap-1 transition-colors shadow-xs"
                                title="Re-crawl and index changes"
                              >
                                {reindexingSourceId === source.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <RefreshCw className="w-3 h-3" />
                                )}
                                <span>Re-crawl</span>
                              </button>

                              <button
                                onClick={() => setSourceToDelete(source)}
                                className="p-1.5 text-gray-400 hover:text-rose-500 rounded"
                                title="Delete Web Source"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Inline Expandable Crawled Pages Section */}
                        {selectedSourceForPages === source.id && (
                          <tr>
                            <td colSpan={7} className="px-4 py-3 bg-gray-50/80 dark:bg-slate-900/60 border-t border-b border-gray-200 dark:border-gray-800">
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Crawled Pages for {source.rootDomain} ({sourcePages.length} records)</span>
                                  </h4>
                                  <span className="text-[10px] text-gray-500 font-mono">
                                    Deduplication: SHA-256 content hashes
                                  </span>
                                </div>

                                {isLoadingPages ? (
                                  <div className="py-4 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                                    <span>Loading discovered pages...</span>
                                  </div>
                                ) : sourcePages.length === 0 ? (
                                  <div className="py-3 text-center text-xs text-gray-400">
                                    No pages crawled yet. Crawl worker processes queue in the background.
                                  </div>
                                ) : (
                                  <div className="max-h-64 overflow-y-auto rounded border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0E1C33]">
                                    <table className="w-full text-[11px] text-left">
                                      <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 uppercase font-semibold">
                                        <tr>
                                          <th className="px-3 py-1.5">URL & Title</th>
                                          <th className="px-3 py-1.5">Depth</th>
                                          <th className="px-3 py-1.5">HTTP Status</th>
                                          <th className="px-3 py-1.5">Crawl Status</th>
                                          <th className="px-3 py-1.5">Hash</th>
                                          <th className="px-3 py-1.5">Last Checked</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono">
                                        {sourcePages.map((page) => (
                                          <tr key={page.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30">
                                            <td className="px-3 py-2 max-w-sm truncate">
                                              <p className="font-semibold text-gray-800 dark:text-gray-200 truncate font-sans">
                                                {page.title || 'Untitled Web Page'}
                                              </p>
                                              <a
                                                href={page.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-[10px] text-blue-500 hover:underline truncate block"
                                              >
                                                {page.url}
                                              </a>
                                            </td>

                                            <td className="px-3 py-2 text-gray-500">
                                              Depth {page.depth}
                                            </td>

                                            <td className="px-3 py-2">
                                              <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                                                page.httpStatusCode && page.httpStatusCode < 400
                                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                              }`}>
                                                {page.httpStatusCode || '—'}
                                              </span>
                                            </td>

                                            <td className="px-3 py-2">
                                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                                page.status === 'INDEXED'
                                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                                  : page.status === 'UNCHANGED'
                                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                                  : page.status === 'FAILED'
                                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                                  : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
                                              }`}>
                                                {page.status}
                                              </span>
                                            </td>

                                            <td className="px-3 py-2 text-[10px] text-gray-400">
                                              {page.contentHash ? page.contentHash.substring(0, 10) + '...' : '—'}
                                            </td>

                                            <td className="px-3 py-2 text-[10px] text-gray-500">
                                              {page.lastFetchedAt ? new Date(page.lastFetchedAt).toLocaleTimeString() : '—'}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ADVANCED HYBRID RAG SEARCH SANDBOX */}
      {activeTab === 'rag-sandbox' && (
        <div className="space-y-6">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>Advanced Hybrid RAG Retrieval Sandbox</span>
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Hybrid retrieval combines Dense Vector similarity (pgvector), Lexical Full-Text Search (exact codes & identifiers), Reciprocal Rank Fusion (RRF), Cross-Encoder Reranking, and Parent-Context Assembly. Both uploaded files and crawled web pages are searchable.
              </p>
            </div>

            <form onSubmit={handleSemanticSearch} className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={ragQuery}
                    onChange={(e) => setRagQuery(e.target.value)}
                    placeholder="Search indexed documents and crawled pages (e.g. 'refund policy terms', 'SKU-CLOUD-ENT-01', or 'pricing')..."
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-gray-50 dark:bg-[#132342] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearchingRag || !ragQuery.trim()}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors shadow-xs"
                >
                  {isSearchingRag ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>{isSearchingRag ? 'Retrieving...' : 'Hybrid Retrieve'}</span>
                </button>
              </div>

              <div className="flex items-center gap-6 pt-1 text-xs text-gray-600 dark:text-gray-300">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={enableReranking}
                    onChange={(e) => setEnableReranking(e.target.checked)}
                    className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-[11px] font-medium">Cross-Encoder Reranking (with fallback)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={assembleParentContext}
                    onChange={(e) => setAssembleParentContext(e.target.checked)}
                    className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-[11px] font-medium">Source-Aware Parent-Context Assembly (2000 token budget)</span>
                </label>
              </div>
            </form>
          </div>

          {/* RAG RESULTS */}
          {ragSearched && (
            <div className="space-y-4">
              {ragEmbeddingProvider === 'mock' && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded text-xs text-amber-800 dark:text-amber-200">
                  Mock embeddings & reranker are active for development/offline testing. Production configurations will route to verified providers.
                </div>
              )}

              {/* PIPELINE STAGE AUDIT BAR */}
              {ragRetrievalStages && (
                <div className="p-3 bg-purple-50/50 dark:bg-[#132342]/70 border border-purple-100 dark:border-purple-900/50 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-purple-900 dark:text-purple-300">Stages Executed:</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-[10px] font-mono">
                      Dense Vector: {ragRetrievalStages.denseResultsCount}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-mono">
                      Lexical FTS: {ragRetrievalStages.lexicalResultsCount}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-[10px] font-mono">
                      RRF Fused: {ragRetrievalStages.fusedResultsCount}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      ragRetrievalStages.rerankingApplied
                        ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}>
                      Reranking: {ragRetrievalStages.rerankingApplied ? `Applied (${ragRetrievalStages.rerankerProvider})` : `Fallback (${ragRetrievalStages.fallbackReason || 'Disabled'})`}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                    RRF & Rerank scores are relative ordering metrics, not calibrated confidence.
                  </div>
                </div>
              )}

              {/* ASSEMBLED PARENT CONTEXT SUMMARY */}
              {ragAssembledContext && ragAssembledContext.sections && ragAssembledContext.sections.length > 0 && (
                <div className="p-4 bg-gray-50 dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Assembled Parent Prompt Context ({ragAssembledContext.sections.length} deduplicated sections)</span>
                    </h3>
                    <span className="text-[11px] font-mono text-gray-500">
                      Total Budget: {ragAssembledContext.totalEstimatedTokens} / {ragAssembledContext.tokenBudget} est. tokens
                      {ragAssembledContext.budgetExceeded && <strong className="text-amber-600 ml-1">(Budget Cap Applied)</strong>}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Child chunks have been expanded to parent section/adjacent hierarchy without duplicating sections. (Estimation method: {ragAssembledContext.tokenEstimationMethod})
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-gray-500 px-1">
                <span>
                  Returned <strong>{ragResults.length}</strong> ranked result{ragResults.length !== 1 ? 's' : ''} for query &ldquo;{ragQuery}&rdquo;
                </span>
              </div>

              {ragResults.length === 0 ? (
                <div className="text-center py-12 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-lg">
                  <p className="text-xs text-gray-500">
                     No matching chunks found. Confirm that documents have reached status <strong>INDEXED</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {ragResults.map((result: any, idx: number) => {
                    const chunkId = result.chunkId || `chunk-${idx}`;
                    const isParentExpanded = expandedParents[chunkId] || false;

                    return (
                      <div
                        key={chunkId}
                        className="p-4 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-lg shadow-xs space-y-2.5 hover:border-purple-300 dark:hover:border-purple-800 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                              Final Rank #{idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-gray-900 dark:text-white">
                              {result.fileName}
                            </span>
                            {result.heading && (
                              <span className="text-[11px] text-gray-500">
                                • {result.heading}
                              </span>
                            )}
                          </div>

                          {/* STAGE METRIC BADGES */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {result.denseSimilarity !== null && result.denseSimilarity !== undefined && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                Dense Sim: {Number(result.denseSimilarity).toFixed(4)} {result.denseRank ? `(#${result.denseRank})` : ''}
                              </span>
                            )}
                            {result.lexicalScore !== null && result.lexicalScore !== undefined && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                Lexical FTS: {Number(result.lexicalScore).toFixed(2)} {result.lexicalRank ? `(#${result.lexicalRank})` : ''}
                              </span>
                            )}
                            {result.rrfScore !== null && result.rrfScore !== undefined && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                RRF: {Number(result.rrfScore).toFixed(4)}
                              </span>
                            )}
                            {result.rerankScore !== null && result.rerankScore !== undefined && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-semibold">
                                Rerank: {Number(result.rerankScore).toFixed(4)} (#{result.rerankRank})
                              </span>
                            )}
                            <span className="text-[10px] text-gray-400 font-mono">
                              Chunk #{result.chunkIndex}
                            </span>
                          </div>
                        </div>

                        {/* CHILD MATCH CONTENT */}
                        <div className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed font-sans whitespace-pre-wrap bg-gray-50 dark:bg-[#132342]/50 p-3 rounded">
                          {result.content}
                        </div>

                        {/* EXPANDABLE PARENT CONTEXT ACCORDION */}
                        {result.parentContext && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => setExpandedParents((prev) => ({ ...prev, [chunkId]: !isParentExpanded }))}
                              className="text-[11px] text-purple-600 hover:text-purple-700 dark:text-purple-400 font-medium flex items-center gap-1"
                            >
                              <span>{isParentExpanded ? '▾ Hide Expanded Parent Context' : '▸ View Expanded Parent Context'}</span>
                              <span className="text-[10px] text-gray-400 font-mono">
                                (~{result.parentContext.estimatedTokens} est. tokens)
                              </span>
                            </button>

                            {isParentExpanded && (
                              <div className="mt-2 p-3 bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded text-xs text-gray-800 dark:text-gray-200 font-sans whitespace-pre-wrap leading-relaxed animate-in fade-in">
                                <div className="text-[10px] text-purple-800 dark:text-purple-300 font-bold mb-1">
                                  Parent Section: {result.parentContext.parentHeading || 'Document Body'} (Chunks {result.parentContext.adjacentChunkIndices.join(', ')})
                                </div>
                                {result.parentContext.parentContent}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-[10px] text-gray-400 font-mono pt-1">
                          <span>Format: {result.fileFormat}</span>
                          <span>Category: {result.category || 'General'}</span>
                          {result.tokenCount > 0 && <span>Tokens: ~{result.tokenCount}</span>}
                          {result.pageNumber && <span>Page: {result.pageNumber}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL (DOCUMENTS) */}
      {documentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Delete Knowledge Document
              </h3>
            </div>

            <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] leading-relaxed">
              Are you sure you want to delete <strong className="text-gray-900 dark:text-white">{documentToDelete.fileName}</strong>? The file will be permanently removed from private tenant storage and the document record deleted.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                onClick={() => setDocumentToDelete(null)}
                disabled={isDeleting}
                className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteDocument}
                disabled={isDeleting}
                className="flex items-center gap-1 px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{isDeleting ? 'Deleting...' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL (WEB SOURCES - TSK-AI-09) */}
      {sourceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Delete Website Source
              </h3>
            </div>

            <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] leading-relaxed">
              Are you sure you want to remove website source <strong className="text-gray-900 dark:text-white">{sourceToDelete.name || sourceToDelete.rootUrl}</strong>? Its crawl jobs and crawled page history will be removed.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                onClick={() => setSourceToDelete(null)}
                className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteSource(sourceToDelete)}
                className="flex items-center gap-1 px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded"
              >
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
