"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getAuthHeaders } from '@/utils/api';

export interface LeadPipelineStage {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  isActive: boolean;
  isCompleted: boolean;
  timestamp?: string;
  notes?: string;
  assignedTo?: string;
}

export interface PipelineHistory {
  id: string;
  stageId: string;
  stageName: string;
  timestamp: string;
  notes?: string;
  changedBy: string;
  previousStage?: string;
}

import { BACKEND_URL } from '@/utils/api';

const API_BASE = `${BACKEND_URL}/api/v1`;

export const useLeadPipeline = (leadId: string) => {
  const [currentStage, setCurrentStage] = useState<string>('Lead Captured');
  const [stages, setStages] = useState<LeadPipelineStage[]>([]);
  const [pipelineHistory, setPipelineHistory] = useState<PipelineHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Default pipeline stages
  const defaultStages: LeadPipelineStage[] = useMemo(() => [
    {
      id: 'Lead Captured',
      name: 'Lead Captured',
      description: 'Lead has been captured and entered into the system',
      icon: null, // Will be set by the component
      color: 'text-blue-600',
      bgColor: 'bg-blue-100 dark:bg-blue-900',
      borderColor: 'border-blue-300 dark:border-blue-600',
      isActive: true,
      isCompleted: false
    },
    {
      id: 'Lead Enriched',
      name: 'Lead Enriched',
      description: 'Lead data has been enriched with additional information',
      icon: null,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100 dark:bg-purple-900',
      borderColor: 'border-purple-300 dark:border-purple-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Lead Scored',
      name: 'Lead Scored',
      description: 'Lead has been scored based on qualification criteria',
      icon: null,
      color: 'text-green-600',
      bgColor: 'bg-green-100 dark:bg-green-900',
      borderColor: 'border-green-300 dark:border-green-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Contacted',
      name: 'Contacted',
      description: 'Initial contact has been made with the lead',
      icon: null,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100 dark:bg-orange-900',
      borderColor: 'border-orange-300 dark:border-orange-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Qualified',
      name: 'Qualified',
      description: 'Lead has been qualified as a potential customer',
      icon: null,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-100 dark:bg-indigo-900',
      borderColor: 'border-indigo-300 dark:border-indigo-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Proposal Sent',
      name: 'Proposal Sent',
      description: 'Proposal has been sent to the lead',
      icon: null,
      color: 'text-cyan-600',
      bgColor: 'bg-cyan-100 dark:bg-cyan-900',
      borderColor: 'border-cyan-300 dark:border-cyan-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Negotiation',
      name: 'Negotiation',
      description: 'Negotiating terms and conditions',
      icon: null,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100 dark:bg-yellow-900',
      borderColor: 'border-yellow-300 dark:border-yellow-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Closed Won',
      name: 'Closed Won',
      description: 'Deal has been successfully closed',
      icon: null,
      color: 'text-green-600',
      bgColor: 'bg-green-100 dark:bg-green-900',
      borderColor: 'border-green-300 dark:border-green-600',
      isActive: false,
      isCompleted: false
    },
    {
      id: 'Closed Lost',
      name: 'Closed Lost',
      description: 'Deal has been lost or closed without success',
      icon: null,
      color: 'text-red-600',
      bgColor: 'bg-red-100 dark:bg-red-900',
      borderColor: 'border-red-300 dark:border-red-600',
      isActive: false,
      isCompleted: false
    }
  ], []);

  // Initialize stages with default values
  useEffect(() => {
    if (stages.length === 0) {
      setStages(defaultStages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch current pipeline stage
  const fetchCurrentStage = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/leads-integration/${leadId}/pipeline`, {
        headers: getAuthHeaders()
      });

      if (response.ok) {
        const data = await response.json();
        console.log('Pipeline data from server:', data);

        // Set current stage from server response
        const serverStage = data.current_stage || data.stage || 'Lead Captured';
        setCurrentStage(serverStage);

        // Update stages based on fetched data
        setStages(prevStages =>
          prevStages.map(stage => {
            const isCurrentStage = stage.id === serverStage;
            const historyEntry = (data.history || data.pipeline_history || []).find((h: Record<string, unknown>) => h.stageId === stage.id || h.stage === stage.id);

            return {
              ...stage,
              isActive: isCurrentStage,
              isCompleted: isCurrentStage || (data.history || data.pipeline_history || []).some((h: Record<string, unknown>) =>
                (h.stageId === stage.id || h.stage === stage.id) && h.status === 'completed'
              ),
              timestamp: historyEntry?.timestamp || historyEntry?.created_at,
              notes: historyEntry?.notes,
              assignedTo: historyEntry?.assignedTo || historyEntry?.assigned_to,
            };
          })
        );
      } else {
        // Handle API error response
        console.log('Pipeline API error response:', response.status, response.statusText);
        try {
          const errorData = await response.json();
          console.log('Pipeline API error details:', errorData);
        } catch {
          console.log('Could not parse error response');
        }

        // If no server data, initialize with default stage
        console.log('No pipeline data found, initializing with Lead Captured');
        setCurrentStage('Lead Captured');
        setStages(defaultStages);
      }
    } catch (err) {
      console.error('Error fetching pipeline stage:', err);
      setError('Failed to fetch pipeline stage');
      // Fallback to default stage
      setCurrentStage('Lead Captured');
      setStages(defaultStages);
    } finally {
      setLoading(false);
    }
  }, [leadId, defaultStages]);

  // Fetch pipeline history
  const fetchPipelineHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/leads-integration/${leadId}/pipeline/history`, {
        headers: getAuthHeaders()
      });

      if (response.ok) {
        const data = await response.json();
        setPipelineHistory(data.history || []);
      }
    } catch (err) {
      console.error('Error fetching pipeline history:', err);
    }
  }, [leadId]);

  // Change pipeline stage
  const changeStage = async (stageId: string, notes?: string) => {
    try {
      setLoading(true);
      setError(null);
      console.log('🔄 Changing pipeline stage:', { leadId, stageId, notes });
      // /api/v1/leads-integration/pipeline is not implemented in backend; fail explicitly instead of calling 404.
      setError('Lead pipeline transition endpoint (/api/v1/leads-integration/pipeline) is not implemented in the backend.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Auto-enrichment trigger (unavailable in current backend)
  const triggerAutoEnrichment = async () => {
    setError('Lead auto-enrichment endpoint is not implemented in the backend.');
    return false;
  };

  // Auto-scoring trigger (unavailable in current backend)
  const triggerAutoScoring = async () => {
    setError('Lead auto-scoring endpoint is not implemented in the backend.');
    return false;
  };

  // Get stages with current status
  const getStagesWithStatus = () => {
    const currentIndex = stages.findIndex(stage => stage.id === currentStage);

    return stages.map((stage, index) => ({
      ...stage,
      isActive: stage.id === currentStage,
      isCompleted: index < currentIndex,
      timestamp: pipelineHistory.find(h => h.stageId === stage.id)?.timestamp
    }));
  };

  useEffect(() => {
    if (leadId) {
      fetchCurrentStage();
      fetchPipelineHistory();
    }
  }, [leadId, fetchCurrentStage, fetchPipelineHistory]); // Functions are memoized with useCallback

  return {
    currentStage,
    stages: getStagesWithStatus(),
    pipelineHistory,
    loading,
    error,
    changeStage,
    triggerAutoEnrichment,
    triggerAutoScoring,
    fetchCurrentStage,
    fetchPipelineHistory
  };
};

// Import required icons (removed unused imports)
// import {
//   Target,
//   TrendingUp,
//   CheckCircle,
//   Phone,
//   User,
//   FileText,
//   Handshake,
//   CheckCircle2,
//   XCircle
// } from 'lucide-react';
