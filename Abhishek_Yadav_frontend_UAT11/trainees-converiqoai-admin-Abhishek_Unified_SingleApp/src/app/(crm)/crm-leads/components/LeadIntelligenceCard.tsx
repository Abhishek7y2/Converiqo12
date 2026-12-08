'use client';

import React from 'react';
import {
  TrendingUp,
  Smile,
  Frown,
  Meh,
  Zap,
  Target,
  MessageSquare,
  AlertCircle,
  Calendar
} from 'lucide-react';
import type { LeadIntelligence } from '../config/intelligence-api';

interface LeadIntelligenceCardProps {
  intelligence: LeadIntelligence;
}

// Helper functions for colors
const getSentimentIcon = (score: number) => {
  if (score >= 0.5) return <Smile className="w-4 h-4" />;
  if (score <= -0.1) return <Frown className="w-4 h-4" />;
  return <Meh className="w-4 h-4" />;
};

const getSentimentColor = (score: number) => {
  if (score >= 0.5) return 'text-emerald-600 bg-emerald-50';
  if (score <= -0.1) return 'text-rose-600 bg-rose-50';
  return 'text-amber-600 bg-amber-50';
};

const getLeadCategoryColor = (category: string) => {
  switch (category.toLowerCase()) {
    case 'hot': return 'bg-emerald-50 text-emerald-700';
    case 'warm': return 'bg-amber-50 text-amber-700';
    default: return 'bg-slate-50 text-slate-600';
  }
};

const getLeadScoreColor = (score: number) => {
  if (score >= 70) return 'text-emerald-600';
  if (score >= 40) return 'text-amber-600';
  return 'text-slate-500';
};

export const LeadIntelligenceCard: React.FC<LeadIntelligenceCardProps> = ({ intelligence }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      {/* Header with Lead Score */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Lead Intelligence</h3>
          <p className="text-xs text-slate-500 mt-1">AI-Driven Insights</p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-bold ${getLeadScoreColor(intelligence.lead_score)}`}>
            {intelligence.lead_score}
          </div>
          <span 
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${getLeadCategoryColor(intelligence.lead_category)}`}
          >
            {intelligence.lead_category.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-3 gap-3">
        {/* Conversion Probability */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-1">
            <Target className="w-3 h-3" />
            Conversion
          </div>
          <div className="text-lg font-bold text-slate-900">
            {intelligence.conversion_probability}%
          </div>
          <div className="text-[9px] text-emerald-600 font-medium flex items-center gap-0.5 mt-0.5">
            <TrendingUp className="w-3 h-3" />
            High Potential
          </div>
        </div>

        {/* Sentiment */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-1">
            <MessageSquare className="w-3 h-3" />
            Sentiment
          </div>
          <div className={`text-lg font-bold ${(intelligence.sentiment?.score ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {intelligence.sentiment?.label || 'neutral'}
          </div>
          <div className={`flex items-center gap-1 text-[9px] font-medium ${getSentimentColor(intelligence.sentiment?.score || 0)} rounded-full w-fit px-1.5 py-0.5 mt-1`}>
            {getSentimentIcon(intelligence.sentiment?.score || 0)}
            {((intelligence.sentiment?.score ?? 0) * 100).toFixed(0)}%
          </div>
        </div>

        {/* Intent */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-1">
            <Zap className="w-3 h-3" />
            Intent
          </div>
          <div className="text-lg font-bold text-indigo-600">
            {intelligence.intent?.intent_level?.replace('_', ' ') || 'researching'}
          </div>
          <div className="text-[9px] text-indigo-500 font-medium mt-1">
            Score: {intelligence.intent?.intent_score || 0}/100
          </div>
        </div>
      </div>

      {/* Engagement */}
      {intelligence.engagement && (
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700">Engagement Quality</span>
            <span className={`text-sm font-bold ${
              intelligence.engagement.engagement_quality === 'high' ? 'text-emerald-600' :
              intelligence.engagement.engagement_quality === 'medium' ? 'text-amber-600' : 'text-slate-500'
            }`}>
              {intelligence.engagement.engagement_quality.toUpperCase()}
            </span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-1.5">
            <div 
              className={`h-1.5 rounded-full ${
                intelligence.engagement.engagement_score >= 70 ? 'bg-emerald-500' :
                intelligence.engagement.engagement_score >= 40 ? 'bg-amber-500' : 'bg-slate-400'
              }`}
              style={{ width: `${intelligence.engagement.engagement_score}%` }}
            />
          </div>
          <div className="flex justify-between mt-1 text-[9px] text-slate-500">
            {intelligence.engagement.response_quality && (
              <span>Response: {(intelligence.engagement.response_quality * 100).toFixed(0)}%</span>
            )}
            {intelligence.engagement.topic_participation && (
              <span>Participation: {(intelligence.engagement.topic_participation * 100).toFixed(0)}%</span>
            )}
          </div>
        </div>
      )}

      {/* Objections */}
      {intelligence.objections && intelligence.objections.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
            Detected Objections
          </div>
          <div className="flex flex-wrap gap-1.5">
            {intelligence.objections.map((obj, idx) => (
              <div
                key={idx}
                className={`text-[10px] px-2 py-1 rounded-full border font-semibold ${
                  obj.severity === 'high' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                  obj.severity === 'medium' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                  'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {obj.type.replace('_', ' ')} • {obj.severity}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Topics */}
      {intelligence.topics && intelligence.topics.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-700">Topics Discussed</div>
          <div className="flex flex-wrap gap-1.5">
            {intelligence.topics.map((topic, idx) => (
              <div
                key={idx}
                className="text-[10px] px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 font-medium"
              >
                {topic}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Qualification Signals */}
      {intelligence.qualification && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Qualification Signals
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            {intelligence.qualification.contact_shared && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Contact Shared</span>
              </div>
            )}
            {intelligence.qualification.budget_mentioned && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Budget Mentioned</span>
              </div>
            )}
            {intelligence.qualification.timeline_mentioned && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Timeline Mentioned</span>
              </div>
            )}
            {intelligence.qualification.decision_maker_identified && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Decision Maker</span>
              </div>
            )}
            {intelligence.qualification.demo_requested && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Demo Requested</span>
              </div>
            )}
            {intelligence.qualification.callback_requested && (
              <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <span>✓ Callback Requested</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-slate-100 pt-3 mt-3 flex items-center justify-between">
        <div className="text-[10px] text-slate-500">
          Version {intelligence.model_version} • Prompt v{intelligence.prompt_version}
        </div>
        <div className="text-[10px] text-slate-400">
          {new Date(intelligence.created_at).toLocaleString()}
        </div>
      </div>
    </div>
  );
};

export default LeadIntelligenceCard;
