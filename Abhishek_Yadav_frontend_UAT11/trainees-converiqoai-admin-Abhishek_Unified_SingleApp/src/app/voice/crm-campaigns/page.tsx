"use client";

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Megaphone,
  Play,
  CheckCircle2,
  Pause,
  FileText,
  Power,
  Search,
  RefreshCw,
  LayoutGrid,
  List,
  PhoneCall,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock,
  Trash2,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { voiceAgentService } from '@/services/voiceAgentService';

export interface CrmCampaignItem {
  id: string;
  name: string;
  assignedAgentName: string;
  assignedAgentId: string;
  targetListCount: number;
  totalRecipients: number;
  connectedCount: number;
  completedCalls: number;
  failedCalls: number;
  connectRate: number;
  spendAmount: number;
  status: 'draft' | 'scheduled' | 'running' | 'paused' | 'completed';
  scheduledDate: string;
  pacingRatio: number;
  callerId: string;
}

export default function CrmCampaignsDirectoryPage() {
  const [campaigns, setCampaigns] = useState<CrmCampaignItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'running' | 'completed' | 'paused' | 'scheduled' | 'draft'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const fetchCampaigns = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await voiceAgentService.getCampaigns();
      const data: CrmCampaignItem[] = Array.isArray(res?.data) ? res.data : [];
      setCampaigns(data);
    } catch (err: any) {
      console.error('Failed to load campaigns:', err);
      setLoadError(err?.message || 'Failed to load campaigns from server');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const filteredCampaigns = campaigns.filter((camp) => {
    const matchesSearch =
      camp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      camp.assignedAgentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      camp.callerId.includes(searchQuery);
    const matchesStatus = statusFilter === 'all' || camp.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleCampaignStatus = async (id: string) => {
    const target = campaigns.find((c) => c.id === id);
    if (!target) return;
    const nextStatus = target.status === 'running' ? 'paused' : 'running';
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
    );

    try {
      await voiceAgentService.updateCampaign(id, { status: nextStatus });
    } catch (err) {
      console.error('Failed to update campaign status:', err);
      fetchCampaigns();
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!confirm('Are you sure you want to delete this voice campaign?')) return;
    setCampaigns((prev) => prev.filter((c) => c.id !== id));

    try {
      await voiceAgentService.deleteCampaign(id);
    } catch (err) {
      console.error('Failed to delete campaign:', err);
      fetchCampaigns();
    }
  };

  // Counts for Top 6 KPI summary cards computed from real campaigns
  const totalCount = campaigns.length;
  const activeCount = campaigns.filter((c) => c.status === 'running').length;
  const completedCount = campaigns.filter((c) => c.status === 'completed').length;
  const pausedCount = campaigns.filter((c) => c.status === 'paused').length;
  const draftCount = campaigns.filter((c) => c.status === 'draft').length;
  const deactivatedCount = campaigns.filter((c) => c.status === 'paused' || c.status === 'draft').length;

  return (
    <div className="space-y-6">
      {/* Top Header matching screenshot 18_12_55.png */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              Outbound Campaign Overview
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Automated high-throughput AI voice dialing campaigns, pacing, and lead list monitoring.
            </p>
          </div>

          <Link
            href="/voice/crm-campaigns/new"
            className="h-9 px-5 text-xs font-bold rounded-[var(--radius-md,4px)] bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-sm transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Deploy New Campaign
          </Link>
        </div>

        {/* 6 Top KPI Cards matching screenshot 18_12_55.png */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Total */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Total</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : totalCount}
            </span>
          </div>

          {/* Active */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-green-50 dark:bg-green-950/60 text-green-600 flex items-center justify-center">
                <Play className="w-4 h-4 fill-current" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Active</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : activeCount}
            </span>
          </div>

          {/* Completed */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Comple...</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : completedCount}
            </span>
          </div>

          {/* Paused */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
                <Pause className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Paused</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : pausedCount}
            </span>
          </div>

          {/* Drafts */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Drafts</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : draftCount}
            </span>
          </div>

          {/* Deactivated */}
          <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 flex items-center justify-center">
                <Power className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Deactiv...</span>
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white">
              {isLoading ? '...' : deactivatedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Control & Filter Bar matching screenshot 18_12_55.png */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-gray-900 p-3 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 shadow-xs">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search campaigns"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={fetchCampaigns}
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-500"
            title="Refresh campaigns from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Dropdown matching screenshot */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'running' | 'completed' | 'paused' | 'scheduled' | 'draft')}
            className="h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium"
          >
            <option value="all">● All Statuses</option>
            <option value="running">● Running</option>
            <option value="completed">● Completed</option>
            <option value="scheduled">● Scheduled</option>
            <option value="paused">● Paused</option>
            <option value="draft">● Draft</option>
          </select>

          {/* View Toggle */}
          <div className="flex items-center p-0.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-xs' : 'text-gray-400'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-xs' : 'text-gray-400'}`}
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area: Loading / Error / Empty / Grid / Table */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 shadow-xs">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            Loading outbound voice campaigns...
          </span>
        </div>
      ) : loadError ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-rose-200 dark:border-rose-900/50 shadow-xs text-center p-6">
          <AlertCircle className="w-8 h-8 text-rose-500" />
          <span className="text-sm font-bold text-gray-900 dark:text-white">Failed to load campaigns</span>
          <span className="text-xs text-rose-500 max-w-md">{loadError}</span>
          <button
            onClick={fetchCampaigns}
            className="mt-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-xs transition-colors"
          >
            Retry Loading
          </button>
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 shadow-xs text-center p-6">
          <Megaphone className="w-10 h-10 text-gray-300 dark:text-gray-600" />
          <span className="text-sm font-bold text-gray-800 dark:text-gray-200">No campaigns found</span>
          <span className="text-xs text-gray-400 max-w-sm">
            {searchQuery || statusFilter !== 'all'
              ? 'No campaigns match your active search or status filter.'
              : 'You have not deployed any outbound AI voice campaigns in this workspace yet.'}
          </span>
          <Link
            href="/voice/crm-campaigns/new"
            className="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Deploy New Campaign
          </Link>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCampaigns.map((camp) => (
            <div
              key={camp.id}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] p-5 shadow-xs hover:border-blue-400 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/60 text-blue-600 border border-blue-100 dark:border-blue-900 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/voice/crm-campaigns/${camp.id}`}
                        className="text-sm font-bold text-gray-900 dark:text-white hover:text-blue-600 truncate block"
                      >
                        {camp.name}
                      </Link>
                      <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                        <span className="truncate">{camp.assignedAgentName}</span>
                        <span>•</span>
                        <span className="shrink-0">{camp.targetListCount} Lists</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 border ${
                      camp.status === 'running'
                        ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300'
                        : camp.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : camp.status === 'paused'
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'
                        : camp.status === 'scheduled'
                        ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300'
                        : 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400'
                    }`}
                  >
                    • {camp.status.charAt(0).toUpperCase() + camp.status.slice(1)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-gray-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-blue-500" /> Connect Rate
                  </span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">
                    {camp.connectRate.toFixed(1)}%
                  </span>
                </div>

                {/* 3-Column stats strip matching screenshot 18_12_55.png */}
                <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50/70 dark:bg-gray-850 rounded-[var(--radius-md,4px)] border border-gray-100 dark:border-gray-800 text-center">
                  <div>
                    <div className="text-[10px] text-gray-400 uppercase font-medium">Recipients</div>
                    <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">{camp.totalRecipients}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 uppercase font-medium">Connected</div>
                    <div className="text-sm font-bold text-emerald-600 mt-0.5">{camp.connectedCount}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 uppercase font-medium">Cost</div>
                    <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">${camp.spendAmount.toFixed(2)}</div>
                  </div>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs">
                <span className="text-[11px] text-gray-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {camp.scheduledDate}
                </span>

                <div className="flex items-center gap-1">
                  <Link
                    href={`/voice/crm-campaigns/${camp.id}`}
                    className="h-7 px-3 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 flex items-center gap-1"
                  >
                    Details <ArrowRight className="w-3 h-3" />
                  </Link>

                  <button
                    onClick={() => toggleCampaignStatus(camp.id)}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-500"
                    title={camp.status === 'running' ? 'Pause Campaign' : 'Start Campaign'}
                  >
                    {camp.status === 'running' ? <Pause className="w-3.5 h-3.5 text-amber-500" /> : <Play className="w-3.5 h-3.5 text-green-600" />}
                  </button>

                  <button
                    onClick={() => handleDeleteCampaign(camp.id)}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-400 hover:text-red-500"
                    title="Delete Campaign"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] overflow-hidden shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="px-4 py-3">Campaign Title</th>
                <th className="px-4 py-3">Assigned AI Agent</th>
                <th className="px-4 py-3">Recipients</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Failed</th>
                <th className="px-4 py-3">Connect Rate</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Scheduled Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredCampaigns.map((camp) => (
                <tr key={camp.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3.5 font-bold text-gray-900 dark:text-white">
                    <Link href={`/voice/crm-campaigns/${camp.id}`} className="hover:text-blue-600">
                      {camp.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-gray-700 dark:text-gray-300">
                    {camp.assignedAgentName}
                  </td>
                  <td className="px-4 py-3.5 font-mono">{camp.totalRecipients}</td>
                  <td className="px-4 py-3.5 font-mono text-emerald-600 font-bold">{camp.completedCalls}</td>
                  <td className="px-4 py-3.5 font-mono text-red-500">{camp.failedCalls}</td>
                  <td className="px-4 py-3.5 font-mono font-bold text-blue-600">{camp.connectRate.toFixed(1)}%</td>
                  <td className="px-4 py-3.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-gray-50 dark:bg-gray-800">
                      {camp.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-gray-400 font-mono">{camp.scheduledDate}</td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/voice/crm-campaigns/${camp.id}`}
                      className="px-2.5 py-1 text-xs font-semibold rounded bg-blue-50 text-blue-600 hover:bg-blue-100"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
