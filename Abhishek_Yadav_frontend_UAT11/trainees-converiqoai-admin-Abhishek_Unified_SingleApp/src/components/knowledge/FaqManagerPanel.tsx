'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  Archive,
  RefreshCw,
  FileText,
  Sparkles,
  Upload,
  ChevronDown,
  ChevronRight,
  Pencil,
  BarChart3,
  Eye,
  X,
} from 'lucide-react';
import { knowledgeDocumentsApi } from '@/services/knowledgeDocumentsApi';
import { voiceAgentService } from '@/services/voiceAgentService';
import { VoiceAgent } from '@/types/voice';
import apiClient from '@/services/api/api-client';

export interface FaqVariantItem {
  id: string;
  variantQuestion: string;
  language: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  language: 'en' | 'hi' | 'hinglish' | string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  hitCount: number;
  agentId?: string | null;
  documentId?: string | null;
  variants?: FaqVariantItem[];
  updatedAt: string;
}

export default function FaqManagerPanel({ agentId }: { agentId?: string } = {}) {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('General');
  const [language, setLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [variantsText, setVariantsText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [sourceDocs, setSourceDocs] = useState<any[]>([]);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [metricsData, setMetricsData] = useState<any>(null);
  const [evidenceData, setEvidenceData] = useState<any>(null);

  const getErrText = (err: any, fallback: string): string => {
    const apiErr = err?.response?.data?.error;
    if (typeof apiErr === 'string') return apiErr;
    if (apiErr && typeof apiErr === 'object' && typeof apiErr.message === 'string') {
      return apiErr.message;
    }
    if (typeof err?.response?.data?.message === 'string') return err.response.data.message;
    if (typeof err?.message === 'string') return err.message;
    return fallback;
  };

  const loadMetrics = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/v1/faqs/metrics');
      if (res.data?.success) setMetricsData(res.data.data);
    } catch {}
  }, []);

  const openEvidence = async (faqId: string) => {
    try {
      const res = await apiClient.get(`/api/v1/faqs/${faqId}/evidence`);
      if (res.data?.success) setEvidenceData(res.data.data);
    } catch {}
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    try {
      await apiClient.patch(`/api/v1/faqs/${editingFaq.id}`, {
        question: editingFaq.question,
        answer: editingFaq.answer,
        category: editingFaq.category,
        language: editingFaq.language,
      });
      setEditingFaq(null);
      fetchFaqs();
    } catch (err: any) {
      setUploadNotice({
        type: 'error',
        text: getErrText(err, 'Request failed.'),
      });
    }
  };

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const fetchFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (agentId) params.agentId = agentId;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const [faqResult, docsResult, agentsResult] = await Promise.allSettled([
        apiClient.get('/api/v1/faqs', { params }),
        knowledgeDocumentsApi.listDocuments(),
        voiceAgentService.getAgents({ pageSize: 100 }),
      ]);

      if (faqResult.status === 'fulfilled') {
        const json = faqResult.value.data;
        if (json?.success && Array.isArray(json.data)) {
          setFaqs(json.data);
        }
      } else {
        console.error('Failed to load FAQs', faqResult.reason);
        setUploadNotice((prev) =>
          prev?.type === 'error'
            ? prev
            : {
                type: 'error',
                text: getErrText(faqResult.reason, 'Failed to load FAQs from server.'),
              }
        );
      }

      if (docsResult.status === 'fulfilled') {
        const docsRes = docsResult.value;
        if (docsRes?.data && Array.isArray(docsRes.data)) {
          setSourceDocs(docsRes.data.filter((d: any) => d.category === 'FAQ Source'));
        }
      } else {
        console.error('Failed to load FAQ source documents', docsResult.reason);
      }

      if (agentsResult.status === 'fulfilled') {
        const agList = (agentsResult.value as any)?.data;
        if (Array.isArray(agList)) {
          setAgents(agList);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [agentId, statusFilter, search]);

  useEffect(() => {
    fetchFaqs();
  }, [fetchFaqs]);

  useEffect(() => {
    const hasProcessing = sourceDocs.some((d) =>
      ['UPLOADING', 'PROCESSING', 'EXTRACTED', 'CHUNKING', 'EMBEDDING'].includes(
        String(d.status || '').toUpperCase()
      )
    );
    if (!hasProcessing) return;
    const id = setInterval(fetchFaqs, 3000);
    return () => clearInterval(id);
  }, [sourceDocs, fetchFaqs]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    const variants = variantsText
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);

    try {
      await apiClient.post('/api/v1/faqs', {
        agentId: agentId ?? null,
        question,
        answer,
        category,
        language,
        variants,
        status: 'PUBLISHED',
      });
      setQuestion('');
      setAnswer('');
      setVariantsText('');
      setShowCreate(false);
      fetchFaqs();
    } catch (err: any) {
      setUploadNotice({
        type: 'error',
        text: getErrText(err, 'Failed to create FAQ.'),
      });
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await apiClient.post(`/api/v1/faqs/${id}/approve`);
      fetchFaqs();
    } catch (err: any) {
      if (err?.response?.status === 404) {
        fetchFaqs();
        return;
      }
      setUploadNotice({
        type: 'error',
        text: getErrText(err, 'Failed to approve FAQ.'),
      });
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await apiClient.patch(`/api/v1/faqs/${id}`, { status: 'ARCHIVED' });
      fetchFaqs();
    } catch (err: any) {
      if (err?.response?.status === 404) {
        fetchFaqs();
        return;
      }
      setUploadNotice({
        type: 'error',
        text: getErrText(err, 'Failed to archive FAQ.'),
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/api/v1/faqs/${id}`);
      fetchFaqs();
    } catch (err: any) {
      if (err?.response?.status === 404) {
        fetchFaqs();
        return;
      }
      setUploadNotice({
        type: 'error',
        text: getErrText(err, 'Failed to delete FAQ.'),
      });
    }
  };

  const processUploadedFile = async (file: File) => {
    setUploadNotice({ type: 'info', text: `Uploading ${file.name}...` });
    try {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        await knowledgeDocumentsApi.uploadDocument(file, 'FAQ Source');
        setUploadNotice({
          type: 'info',
          text: `PDF "${file.name}" uploaded! Indexing & Draft FAQ extraction started in background.`,
        });
        fetchFaqs();
        return;
      }

    const text = await file.text();
    let items: Array<{ question: string; answer: string; category?: string; language?: string; agentId?: string | null; status?: string }> = [];

    if (file.name.endsWith('.json')) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : parsed.items || parsed.faqs || [];
      items = arr.map((r: any) => ({
        question: r.question,
        answer: r.answer,
        category: r.category || 'General',
        language: r.language || 'en',
        agentId: agentId ?? null,
        status: 'PUBLISHED',
      }));
    } else {
      // Simple CSV: question,answer,category,language
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      for (let i = 0; i < lines.length; i++) {
        if (i === 0 && lines[i].toLowerCase().includes('question')) continue;
        const [q, a, cat, lang] = lines[i].split(',').map((s) => s?.trim().replace(/^"|"$/g, ''));
        if (q && a) {
          items.push({
            question: q,
            answer: a,
            category: cat || 'General',
            language: lang || 'en',
            agentId: agentId ?? null,
            status: 'PUBLISHED',
          });
        }
      }
    }

    if (items.length > 0) {
      await apiClient.post('/api/v1/faqs/import', { items });
      setUploadNotice({ type: 'info', text: `Imported ${items.length} FAQs from "${file.name}".` });
      fetchFaqs();
    } else {
      setUploadNotice({ type: 'error', text: `No valid FAQ rows found in "${file.name}".` });
    }
    } catch (err: any) {
      const serverMsg = err?.response?.data?.message;
      const status = err?.response?.status;
      if (status === 409) {
        setUploadNotice({
          type: 'error',
          text: serverMsg || 'This PDF is already uploaded and indexed.',
        });
      } else {
        setUploadNotice({
          type: 'error',
          text: serverMsg || err?.message || 'Upload failed.',
        });
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processUploadedFile(file);
  };

  const draftCount = faqs.filter((f) => f.status === 'DRAFT').length;
  const publishedCount = faqs.filter((f) => f.status === 'PUBLISHED').length;

  return (
    <div className="space-y-6 p-6 bg-white dark:bg-[#0E1C33] rounded-xl border border-slate-200 dark:border-[#22365A] shadow-sm text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            FAQ Intelligence Manager
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Review auto-extracted DRAFT FAQs, manage multilingual variants, and publish to real-time cache.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const next = !showAnalytics;
              setShowAnalytics(next);
              if (next) loadMetrics();
            }}
            className={`px-3 py-2 text-sm border rounded-lg flex items-center gap-1.5 transition-colors ${
              showAnalytics
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                : 'bg-white dark:bg-[#0B1628] border-slate-200 dark:border-[#22365A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#13233F]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </button>
          <button
            onClick={fetchFaqs}
            className="px-3 py-2 text-sm bg-white dark:bg-[#0B1628] border border-slate-200 dark:border-[#22365A] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-[#13233F] flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <label className="px-3 py-2 text-sm bg-white dark:bg-[#0B1628] border border-slate-200 dark:border-[#22365A] text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-[#13233F] flex items-center gap-1.5 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Upload CSV/JSON
            <input
              type="file"
              accept=".csv,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add FAQ
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-[#22365A]">
          <div className="text-xs text-slate-500 dark:text-slate-400 uppercase">Total FAQs</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{faqs.length}</div>
        </div>
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
          <div className="text-xs text-amber-700 dark:text-amber-300 uppercase">Draft Queue</div>
          <div className="text-2xl font-bold text-amber-900 dark:text-amber-200">{draftCount}</div>
        </div>
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
          <div className="text-xs text-emerald-700 dark:text-emerald-300 uppercase">Published (Live)</div>
          <div className="text-2xl font-bold text-emerald-900 dark:text-emerald-200">{publishedCount}</div>
        </div>
      </div>

      {/* Live Analytics Dashboard */}
      {showAnalytics && metricsData && (() => {
        const c = metricsData.counters || {};
        const total = c.faq_requests_total || 0;
        const hits = (c.faq_exact_hits_total || 0) + (c.faq_semantic_hits_total || 0);
        const hitRate = total > 0 ? ((hits / total) * 100).toFixed(1) : '0.0';
        const fallbackRate = total > 0 ? (((c.faq_fallback_total || 0) / total) * 100).toFixed(1) : '0.0';
        const retHist = metricsData.histograms?.faq_retrieval_duration_seconds || {};
        const missed = metricsData.recentMissedQueries || [];
        return (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-[#22365A] space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-lg border border-slate-200 dark:border-[#22365A]">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">FAQ Hit Rate</div>
                <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{hitRate}%</div>
                <div className="text-[11px] text-slate-400">{hits} / {total} requests</div>
              </div>
              <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-lg border border-slate-200 dark:border-[#22365A]">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">RAG Fallback Rate</div>
                <div className="text-xl font-bold text-amber-700 dark:text-amber-400">{fallbackRate}%</div>
                <div className="text-[11px] text-slate-400">{c.faq_fallback_total || 0} misses</div>
              </div>
              <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-lg border border-slate-200 dark:border-[#22365A]">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">Retrieval Latency</div>
                <div className="text-xl font-bold text-indigo-700 dark:text-indigo-400">{retHist.p95Ms ?? 0} ms</div>
                <div className="text-[11px] text-slate-400">P50: {retHist.p50Ms ?? 0}ms • P99: {retHist.p99Ms ?? 0}ms</div>
              </div>
              <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-lg border border-slate-200 dark:border-[#22365A]">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">Voice Audio Cache Hits</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white">{c.faq_audio_cache_hits_total || 0}</div>
                <div className="text-[11px] text-slate-400">Pre-warmed μ-law 8kHz</div>
              </div>
            </div>
            {missed.length > 0 && (
              <div className="bg-white dark:bg-[#0E1C33] rounded-lg border border-slate-200 dark:border-[#22365A] p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Recent Missed / Unanswered Questions</div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {missed.map((m: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-100 dark:border-[#22365A]">
                      <span className="text-slate-700 dark:text-slate-300 truncate">{m.query}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuestion(m.query);
                          setShowCreate(true);
                        }}
                        className="px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded shrink-0"
                      >
                        + Add as FAQ
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Drag & Drop FAQ Upload Dropzone (Click anywhere to upload) */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop as any}
        className={`block cursor-pointer border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
            : 'border-slate-200 dark:border-[#22365A] bg-slate-50/40 dark:bg-[#0B1628]/60 hover:border-indigo-300 dark:hover:border-indigo-500/60'
        }`}
      >
        <input
          type="file"
          accept=".csv,.json,.pdf"
          onChange={handleFileUpload}
          className="hidden"
        />
        <div className="mx-auto w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center mb-3">
          <Upload className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Drag and drop your FAQ files here, or{' '}
          <span className="text-indigo-600 dark:text-indigo-400 hover:underline">browse files</span>
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Supports PDF (.pdf), Spreadsheets (.csv), and JSON (.json)
        </p>
      </label>

      {uploadNotice && (
        <div
          className={`px-4 py-2.5 rounded-lg text-sm border ${
            uploadNotice.type === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300'
              : 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60 text-indigo-800 dark:text-indigo-200'
          }`}
        >
          {uploadNotice.text}
        </div>
      )}

      {/* Collapsible Table Tabs per FAQ Source Document */}
      {(() => {
        const visibleSourceDocs = agentId
          ? sourceDocs.filter((doc) => {
              const ag = agents.find((a) => a.id === agentId);
              return (
                ag?.knowledgeDocs?.includes(doc.id) ||
                ag?.knowledgeDocs?.includes(doc.fileName) ||
                faqs.some((f) => f.documentId === doc.id)
              );
            })
          : sourceDocs;
        if (visibleSourceDocs.length === 0) return null;
        return (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            FAQ Source Collections ({visibleSourceDocs.length})
          </div>
          <div className="border border-slate-200 dark:border-[#22365A] rounded-xl overflow-hidden bg-white dark:bg-[#0B1628]">
            <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-4 py-2.5 bg-slate-50 dark:bg-[#13233F] border-b border-slate-200 dark:border-[#22365A] text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <div className="col-span-4">Document Source</div>
              <div className="col-span-1">Category</div>
              <div className="col-span-1">File Size</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-1">Chunks</div>
              <div className="col-span-1">Tokens</div>
              <div className="col-span-2">Attached Agents</div>
              <div className="col-span-1 text-right">Actions</div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-[#22365A]">
          {visibleSourceDocs.map((doc) => {
            const st = String(doc.status || '').toUpperCase();
            const isIndexed = st === 'INDEXED';
            const isFailed = st === 'FAILED';
            const docFaqs = faqs.filter((f) => f.documentId === doc.id);
            const docDrafts = docFaqs.filter((f) => f.status === 'DRAFT');
            const isExpanded = !!expandedGroups[doc.id];
            const chunksCount =
              doc._count?.chunks ??
              (doc.wordCount > 0 ? Math.max(1, Math.ceil(doc.wordCount / 350)) : 0);
            const tokensCount = doc.wordCount > 0 ? Math.round(doc.wordCount * 1.3) : 0;
            const boundAgents = agents.filter(
              (ag) =>
                ag.knowledgeDocs?.includes(doc.id) ||
                ag.knowledgeDocs?.includes(doc.fileName) ||
                docFaqs.some((f) => f.agentId === ag.id)
            );

            return (
              <div key={doc.id}>
                <div
                  onClick={() => toggleGroup(doc.id)}
                  className="px-4 py-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-[#13233F]/70 transition-colors text-xs"
                >
                  <div className="lg:col-span-4 flex items-center gap-2.5 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    )}
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-300 rounded border border-red-100 dark:border-red-800/60 shrink-0">
                      PDF
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate" title={doc.fileName}>
                      {doc.fileName}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-full shrink-0">
                      {docFaqs.length} FAQs
                    </span>
                  </div>
                  <div className="lg:col-span-1 text-slate-600 dark:text-slate-300 truncate">
                    {doc.category || 'FAQ Source'}
                  </div>
                  <div className="lg:col-span-1 text-slate-500 dark:text-slate-400">
                    {doc.fileSizeBytes ? `${Math.round(doc.fileSizeBytes / 1024)} KB` : '—'}
                  </div>
                  <div className="lg:col-span-1">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full font-medium ${
                        isIndexed
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : isFailed
                          ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60'
                          : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60'
                      }`}
                    >
                      {isIndexed ? 'Indexed' : isFailed ? 'Failed' : 'Vectorizing...'}
                    </span>
                  </div>
                  <div className="lg:col-span-1 text-slate-600 dark:text-slate-300">
                    {chunksCount} chunks
                  </div>
                  <div className="lg:col-span-1 text-slate-600 dark:text-slate-300">
                    {tokensCount > 0 ? tokensCount.toLocaleString() : '—'}
                  </div>
                  <div className="lg:col-span-2 flex flex-wrap items-center gap-1">
                    {boundAgents.length === 0 ? (
                      <span className="text-slate-400 italic">None bound</span>
                    ) : (
                      boundAgents.map((ag) => (
                        <span
                          key={ag.id}
                          title={`${ag.name} (${ag.status || 'Active'})`}
                          className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 dark:bg-[#13233F] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#22365A]"
                        >
                          {ag.name}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="lg:col-span-1 flex items-center justify-end gap-1.5">
                    {isIndexed && docFaqs.length === 0 && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          setUploadNotice({ type: 'info', text: `Extracting FAQs from "${doc.fileName}"...` });
                          try {
                            const res = await apiClient.post(`/api/v1/faqs/extract/${doc.id}`);
                            const created = res.data?.data?.createdCount ?? 0;
                            setUploadNotice({
                              type: created > 0 ? 'info' : 'error',
                              text:
                                created > 0
                                  ? `Extracted ${created} DRAFT FAQs from "${doc.fileName}".`
                                  : `No FAQs could be extracted from "${doc.fileName}". Check LLM API keys or document text.`,
                            });
                            fetchFaqs();
                          } catch (err: any) {
                            setUploadNotice({
                              type: 'error',
                              text: getErrText(err, 'Failed to extract FAQs from document.'),
                            });
                          }
                        }}
                        className="px-2 py-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-700 rounded-lg hover:bg-indigo-100"
                      >
                        Extract
                      </button>
                    )}
                    {docDrafts.length > 0 && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            for (const df of docDrafts) {
                              await apiClient.post(`/api/v1/faqs/${df.id}/approve`);
                            }
                            fetchFaqs();
                          } catch (err: any) {
                            fetchFaqs();
                            if (err?.response?.status !== 404) {
                              setUploadNotice({
                                type: 'error',
                                text: getErrText(err, 'Failed to approve FAQs.'),
                              });
                            }
                          }
                        }}
                        className="px-2 py-1 text-[11px] font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 whitespace-nowrap"
                      >
                        Approve ({docDrafts.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          await knowledgeDocumentsApi.deleteDocument(doc.id);
                          fetchFaqs();
                        } catch (err: any) {
                          if (err?.response?.status === 404) {
                            fetchFaqs();
                            return;
                          }
                          setUploadNotice({
                            type: 'error',
                            text: getErrText(err, 'Failed to delete document.'),
                          });
                        }
                      }}
                      title="Delete Document"
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-[#22365A] divide-y divide-slate-200 dark:divide-[#22365A] bg-slate-50/40 dark:bg-[#081020]">
                    {docFaqs.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                        No FAQs extracted for this document yet.
                      </div>
                    ) : (
                      docFaqs.map((faq) => (
                        <div key={faq.id} className="p-4 flex items-start justify-between gap-4 bg-white dark:bg-[#0E1C33]">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                                  faq.status === 'PUBLISHED'
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                    : faq.status === 'DRAFT'
                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {faq.status}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">{faq.category}</span>
                              <span className="text-xs text-slate-400">• {faq.language.toUpperCase()}</span>
                              <span className="text-xs text-slate-400">• v{faq.version}</span>
                              <span className="text-xs text-slate-400">• {faq.hitCount} hits</span>
                            </div>
                            <div className="font-medium text-slate-900 dark:text-white">{faq.question}</div>
                            <div className="text-sm text-slate-600 dark:text-slate-300">{faq.answer}</div>
                            {faq.variants && faq.variants.length > 0 && (
                              <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                                Variants: {faq.variants.map((v) => v.variantQuestion).join(' | ')}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {faq.status === 'DRAFT' && (
                              <button
                                onClick={() => handleApprove(faq.id)}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {faq.status === 'PUBLISHED' && (
                              <button
                                onClick={() => handleArchive(faq.id)}
                                title="Archive"
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => openEvidence(faq.id)}
                              title="Source Evidence & Version History"
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingFaq(faq)}
                              title="Edit FAQ"
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(faq.id)}
                              title="Delete"
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Create Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="p-4 bg-slate-50 dark:bg-[#0B1628] rounded-lg border border-slate-200 dark:border-[#22365A] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Canonical Question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              required
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Category (e.g. Pricing)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </div>
          </div>
          <textarea
            placeholder="Approved Answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            required
          />
          <textarea
            placeholder="Multilingual / Paraphrase Variants (one per line)"
            value={variantsText}
            onChange={(e) => setVariantsText(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3 py-1.5 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#13233F] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              Save & Publish
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search questions or answers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>
        {(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              statusFilter === st
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                : 'bg-white dark:bg-[#0B1628] border-slate-200 dark:border-[#22365A] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#13233F]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Manual / CSV-JSON FAQ List (PDF FAQs live inside their collapsible tabs above) */}
      {(() => {
        const manualFaqs = faqs.filter((f) => !sourceDocs.some((d) => d.id === f.documentId));
        if (manualFaqs.length === 0 && sourceDocs.length > 0) return null;
        return (
          <div className="divide-y divide-slate-200 dark:divide-[#22365A] border border-slate-200 dark:border-[#22365A] rounded-lg">
            {manualFaqs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No FAQs found. Upload a Knowledge Base document or click &quot;Add FAQ&quot;.
              </div>
            ) : (
              manualFaqs.map((faq) => (
            <div key={faq.id} className="p-4 hover:bg-slate-50 dark:hover:bg-[#13233F]/60 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                        faq.status === 'PUBLISHED'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : faq.status === 'DRAFT'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {faq.status}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{faq.category}</span>
                    <span className="text-xs text-slate-400">• {faq.language.toUpperCase()}</span>
                    <span className="text-xs text-slate-400">• v{faq.version}</span>
                    <span className="text-xs text-slate-400">• {faq.hitCount} hits</span>
                    {faq.documentId && (
                      <span className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                        <FileText className="w-3 h-3" /> KB Linked
                      </span>
                    )}
                  </div>
                  <div className="font-medium text-slate-900 dark:text-white">{faq.question}</div>
                  <div className="text-sm text-slate-600 dark:text-slate-300">{faq.answer}</div>
                  {faq.variants && faq.variants.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      Variants: {faq.variants.map((v) => v.variantQuestion).join(' | ')}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {faq.status === 'DRAFT' && (
                    <button
                      onClick={() => handleApprove(faq.id)}
                      title="Approve & Publish"
                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                  )}
                  {faq.status === 'PUBLISHED' && (
                    <button
                      onClick={() => handleArchive(faq.id)}
                      title="Archive"
                      className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(faq.id)}
                    title="Delete"
                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
          </div>
        );
      })()}

      {/* Source Evidence & Version History Modal */}
      {evidenceData && (
        <div
          onClick={() => setEvidenceData(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-[#22365A] shadow-xl max-w-2xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#22365A] pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                FAQ Evidence & Version History
              </h3>
              <button onClick={() => setEvidenceData(null)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-[#0B1628] p-3 rounded-lg border border-slate-200 dark:border-[#22365A]">
              <div><span className="text-slate-400 block">Version</span><span className="font-semibold">v{evidenceData.faq?.version}</span></div>
              <div><span className="text-slate-400 block">Status</span><span className="font-semibold">{evidenceData.faq?.status}</span></div>
              <div><span className="text-slate-400 block">Hits</span><span className="font-semibold">{evidenceData.faq?.hitCount}</span></div>
              <div><span className="text-slate-400 block">Updated</span><span className="font-semibold">{evidenceData.faq?.updatedAt ? new Date(evidenceData.faq.updatedAt).toLocaleDateString() : '—'}</span></div>
            </div>
            {evidenceData.document && (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-slate-100">Source Document:</span> {evidenceData.document.fileName} ({evidenceData.document.pageCount || '—'} pages)
              </div>
            )}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase">Source Chunks</div>
              {(evidenceData.chunks || []).length === 0 ? (
                <div className="text-xs text-slate-400">No linked PDF chunks (manual or CSV/JSON FAQ).</div>
              ) : (
                evidenceData.chunks.map((c: any) => (
                  <div key={c.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#22365A] bg-slate-50 dark:bg-[#0B1628] text-xs space-y-1">
                    <div className="font-medium text-indigo-700 dark:text-indigo-400">
                      Chunk #{c.chunkIndex} {c.pageNumber ? `• Page ${c.pageNumber}` : ''} {c.heading ? `• ${c.heading}` : ''}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{c.content}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Edit FAQ Modal */}
      {editingFaq && (
        <div
          onClick={() => setEditingFaq(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-[#0E1C33] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-[#22365A] shadow-2xl max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#22365A] pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Edit FAQ (v{editingFaq.version})
              </h3>
              <button
                type="button"
                onClick={() => setEditingFaq(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Question</label>
              <input
                type="text"
                value={editingFaq.question}
                onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Answer</label>
              <textarea
                value={editingFaq.answer}
                onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                rows={4}
                className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Category</label>
                <input
                  type="text"
                  value={editingFaq.category}
                  onChange={(e) => setEditingFaq({ ...editingFaq, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Language</label>
                <select
                  value={editingFaq.language}
                  onChange={(e) => setEditingFaq({ ...editingFaq, language: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-[#22365A] rounded-lg text-sm bg-white dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="hinglish">Hinglish</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#22365A]">
              <button
                type="button"
                onClick={() => setEditingFaq(null)}
                className="px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0B1628] border border-slate-200 dark:border-[#22365A] hover:bg-slate-50 dark:hover:bg-[#13233F] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
