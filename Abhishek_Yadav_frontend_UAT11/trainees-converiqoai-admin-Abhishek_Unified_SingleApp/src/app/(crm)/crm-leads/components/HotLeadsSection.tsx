'use client';

import React, { useState, useEffect } from 'react';
import {
  Flame,
  ArrowRight,
  Zap,
  MessageSquare,
  Target
} from 'lucide-react';
import IntelligenceService, { LeadIntelligence } from '../config/intelligence-api';

interface HotLeadsSectionProps {
  limit?: number;
  minConversionProbability?: number;
}

export const HotLeadsSection: React.FC<HotLeadsSectionProps> = ({
  limit = 5,
  minConversionProbability = 70
}) => {
  const [hotLeads, setHotLeads] = useState<LeadIntelligence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHotLeads = async () => {
      try {
        setLoading(true);
        const leads = await IntelligenceService.getHotLeads(limit, minConversionProbability);
        setHotLeads(leads);
        setError(null);
      } catch (err) {
        console.error('Error fetching hot leads:', err);
        setError('Failed to load hot leads');
      } finally {
        setLoading(false);
      }
    };

    fetchHotLeads();
  }, [limit, minConversionProbability]);

  const getLeadCategoryBadge = (category: string) => {
    switch (category.toLowerCase()) {
      case 'hot':
        return 'text-[#B83A22] bg-[#FDEBE7] border-[#B83A22]/20 dark:bg-[#B83A22]/20 dark:text-[#ff8a73]';
      case 'warm':
        return 'text-[#8C4B02] bg-[#FEF1E1] border-[#8C4B02]/20 dark:bg-[#8C4B02]/20 dark:text-[#FF9F43]';
      default:
        return 'text-[#444444] bg-[#ECEBEA] border-[#E5E5E5] dark:bg-[#182A47] dark:text-[#ACB9C8]';
    }
  };

  if (loading) {
    return (
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] p-4 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[0_2px_2px_rgba(0,0,0,0.06)]">
        <div className="flex items-center gap-2 mb-3">
          <Flame className="w-4 h-4 text-[#B83A22]" />
          <h2 className="text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] uppercase tracking-wider m-0">
            High-Intent Hot Leads
          </h2>
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] rounded-[4px] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || hotLeads.length === 0) {
    return (
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] p-4 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[0_2px_2px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#B83A22]" />
            <h2 className="text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] uppercase tracking-wider m-0">
              High-Intent Hot Leads
            </h2>
          </div>
          <span className="text-[10px] bg-[#E6F4EA] text-[#1F6E3B] border border-[#2E844A]/20 px-2 py-0.5 rounded-full font-medium">
            {minConversionProbability}%+ Target
          </span>
        </div>
        <p className="text-[12px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] text-center py-6 m-0">
          All high-intent voice and web leads will appear here with automated predictive conversion scoring.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] p-4 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[0_2px_2px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#B83A22]" />
          <h2 className="text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] uppercase tracking-wider m-0">
            High-Intent Hot Leads
          </h2>
        </div>
        <span className="text-[10px] bg-[#E6F4EA] text-[#1F6E3B] border border-[#2E844A]/20 px-2 py-0.5 rounded-full font-medium">
          {minConversionProbability}%+ Target
        </span>
      </div>

      <div className="space-y-2">
        {hotLeads.map((lead) => (
          <div
            key={lead.lead_id}
            className="p-3 bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] hover:border-[var(--ui-accent,#0B5FD3)]/40 hover:shadow-xs transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[20px] font-light leading-none text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] tabular-nums">
                    {lead.lead_score}
                  </span>
                  <span 
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getLeadCategoryBadge(lead.lead_category)}`}
                  >
                    {lead.lead_category.toUpperCase()}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                  {lead.conversion_probability && (
                    <div className="flex items-center gap-1 font-medium">
                      <Target className="w-3 h-3 text-[var(--ui-accent,#0B5FD3)]" />
                      <span>{lead.conversion_probability}% Conversion</span>
                    </div>
                  )}
                  {lead.sentiment && (
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-[#6D3FD8]" />
                      <span>{lead.sentiment.label}</span>
                    </div>
                  )}
                  {lead.intent && (
                    <div className="flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#8C4B02]" />
                      <span className="capitalize">{lead.intent.intent_level.replace('_', ' ')}</span>
                    </div>
                  )}
                </div>

                {lead.topics && lead.topics.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {lead.topics.slice(0, 3).map((topic, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.2 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[2px] text-[10px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="p-1.5 rounded-[4px] border border-[var(--ui-border-strong,#C9C9C9)] dark:border-[#34507A] text-[var(--ui-text-sub,#444444)] hover:text-[var(--ui-accent,#0B5FD3)] hover:border-[var(--ui-accent,#0B5FD3)] transition-colors"
                title="View lead details"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HotLeadsSection;
