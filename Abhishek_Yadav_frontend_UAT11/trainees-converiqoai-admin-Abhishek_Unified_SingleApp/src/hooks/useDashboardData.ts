import { useState, useEffect, useCallback } from 'react';
import { getAuthHeaders } from '@/utils/api';

interface DashboardData {
  totalLeads: number;
  newLeads: number;
  convertedLeads: number;
  pendingLeads: number;
  averageScore: number;
  conversionRate: number;
  totalRevenue?: number;
  revenueGrowth?: number;
  avgResponseTime?: string;
  activeAgents?: number;
  leadsPerAgent?: number;
}

interface PipelineData {
  stage: string;
  count: number;
  value?: number;
  percentage?: number;
  trend?: 'up' | 'down' | 'stable';
}

interface FunnelData {
  stage: string;
  leads: number;
  conversion_rate?: number;
  drop_off_rate?: number;
  avg_duration?: string;
}

interface DropOffData {
  stage: string;
  drop_off_count?: number;
  drop_off_rate?: number;
  reasons?: Array<{
    reason: string;
    count: number;
    percentage: number;
  }>;
}

interface IPAnalytics {
  ip_address: string;
  count: number;
  location?: string;
  leads_count?: number;
  conversion_rate?: number;
  avg_score?: number;
  top_sources?: string[];
}

interface TrendData {
  date: string;
  value: number;
  stage?: string;
}

interface ScoreData {
  score_range: string;
  count: number;
  avg_score: number;
}

interface SourceScoreData {
  source: string;
  [key: string]: string | { count: number; avg_score: number };
}

export type DashboardChartKey =
  | 'pipeline'
  | 'funnel'
  | 'drop-off'
  | 'ip-analytics'
  | 'trends'
  | 'leads-by-score'
  | 'leads-by-source-score';

export interface UseDashboardDataOptions {
  /** When false, skip KPIs fetch. Default true. */
  fetchMetrics?: boolean;
  /** Subset of chart endpoints to load. Default: all. */
  charts?: DashboardChartKey[];
}

interface UseDashboardDataReturn {
  // Data
  metrics: DashboardData;
  pipelineData: PipelineData[];
  funnelData: FunnelData[];
  dropOffData: DropOffData[];
  ipAnalytics: IPAnalytics[];
  pipelineTrends: TrendData[];
  scoreData: ScoreData[];
  sourceScoreData: SourceScoreData[];

  // Loading states
  loading: boolean;
  metricsLoading: boolean;
  chartsLoading: boolean;

  // Error states
  error: string | null;
  metricsError: string | null;
  chartsError: string | null;

  // Actions
  refetch: () => void;
  refetchMetrics: () => void;
  refetchCharts: () => void;
}

// API Configuration - Use environment variables
import { BACKEND_URL } from '@/utils/api';

// API Configuration
const API_BASE = BACKEND_URL;

const ALL_CHARTS: DashboardChartKey[] = [
  'pipeline',
  'funnel',
  'drop-off',
  'ip-analytics',
  'trends',
  'leads-by-score',
  'leads-by-source-score',
];

const CHART_PATH: Record<DashboardChartKey, string> = {
  pipeline: 'pipeline',
  funnel: 'funnel',
  'drop-off': 'drop-off',
  'ip-analytics': 'ip-analytics',
  trends: 'trends',
  'leads-by-score': 'leads-by-score',
  'leads-by-source-score': 'leads-by-source-score',
};

export const useDashboardData = (
  options: UseDashboardDataOptions = {}
): UseDashboardDataReturn => {
  const fetchMetricsEnabled = options.fetchMetrics !== false;
  const chartKeys = options.charts?.length ? options.charts : ALL_CHARTS;
  const chartKeySet = new Set(chartKeys);

  // Data states
  const [metrics, setMetrics] = useState<DashboardData>({
    totalLeads: 0,
    newLeads: 0,
    convertedLeads: 0,
    pendingLeads: 0,
    averageScore: 0,
    conversionRate: 0,
    totalRevenue: 0,
    revenueGrowth: 0,
    avgResponseTime: 'N/A',
    activeAgents: 0,
    leadsPerAgent: 0,
  });

  const [pipelineData, setPipelineData] = useState<PipelineData[]>([]);
  const [funnelData, setFunnelData] = useState<FunnelData[]>([]);
  const [dropOffData, setDropOffData] = useState<DropOffData[]>([]);
  const [ipAnalytics, setIpAnalytics] = useState<IPAnalytics[]>([]);
  const [pipelineTrends, setPipelineTrends] = useState<TrendData[]>([]);
  const [scoreData, setScoreData] = useState<ScoreData[]>([]);
  const [sourceScoreData, setSourceScoreData] = useState<SourceScoreData[]>([]);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(fetchMetricsEnabled);
  const [chartsLoading, setChartsLoading] = useState(chartKeys.length > 0);

  // Error states
  const [error, setError] = useState<string | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [chartsError, setChartsError] = useState<string | null>(null);

  // Fetch metrics data
  const fetchMetrics = useCallback(async () => {
    if (!fetchMetricsEnabled) {
      setMetricsLoading(false);
      return;
    }
    setMetricsLoading(false);
    setMetricsError("Dashboard KPI endpoint (/api/v1/leads-integration/dashboard/kpis) is not implemented in the backend.");
  }, [fetchMetricsEnabled]);

  // Fetch charts data (only requested keys)
  const fetchCharts = useCallback(async () => {
    if (chartKeys.length === 0) {
      setChartsLoading(false);
      return;
    }
    setChartsLoading(false);
    setChartsError("Dashboard chart endpoints (/api/v1/leads-integration/dashboard/*) are not implemented in the backend.");
  }, [chartKeys.length]);

  // Fetch all data
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const tasks: Promise<void>[] = [];
      if (fetchMetricsEnabled) tasks.push(fetchMetrics());
      if (chartKeys.length > 0) tasks.push(fetchCharts());
      await Promise.all(tasks);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  }, [fetchMetrics, fetchCharts, fetchMetricsEnabled, chartKeys.length]);

  // Refetch functions
  const refetch = useCallback(() => {
    fetchAllData();
  }, [fetchAllData]);

  const refetchMetrics = useCallback(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  const refetchCharts = useCallback(() => {
    fetchCharts();
  }, [fetchCharts]);

  // Initial data fetch
  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  return {
    // Data
    metrics,
    pipelineData,
    funnelData,
    dropOffData,
    ipAnalytics,
    pipelineTrends,
    scoreData,
    sourceScoreData,

    // Loading states
    loading,
    metricsLoading,
    chartsLoading,

    // Error states
    error,
    metricsError,
    chartsError,

    // Actions
    refetch,
    refetchMetrics,
    refetchCharts,
  };
};
