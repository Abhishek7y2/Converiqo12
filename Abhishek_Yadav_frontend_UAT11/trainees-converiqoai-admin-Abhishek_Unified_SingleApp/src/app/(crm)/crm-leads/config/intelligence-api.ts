/**
 * Lead Intelligence API Configuration
 */

import { getBackendUrl } from '@/config/urls';

// Backend configuration — NEXT_PUBLIC_API_URL only
export const INTELLIGENCE_API_CONFIG = {
  BASE_URL: getBackendUrl(),
  ENDPOINTS: {
    SESSION: '/session/{sessionId}',
    ANALYZE_SESSION: '/session/{sessionId}/analyze',
    LEAD: '/lead/{leadId}',
    HOT_LEADS: '/leads/hot',
  }
} as const;

// Helper function to build full API URLs
export const getIntelligenceApiUrl = (endpoint: string, params?: Record<string, string>): string => {
  let url = endpoint;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`{${key}}`, value);
    });
  }
  return `${INTELLIGENCE_API_CONFIG.BASE_URL}/api/v1/intelligence${url}`;
};

// Type definitions for intelligence data
export interface SentimentAnalysis {
  score: number;
  label: string;
  confidence: number;
}

export interface IntentAnalysis {
  intent_score: number;
  intent_level: string;
  confidence: number;
}

export interface EngagementAnalysis {
  engagement_score: number;
  engagement_quality: string;
  response_quality?: number;
  question_quality?: number;
  topic_participation?: number;
}

export interface Objection {
  type: string;
  severity: string;
  confidence: number;
  text?: string;
}

export interface QualificationSignals {
  qualification_score: number;
  contact_shared: boolean;
  budget_mentioned: boolean;
  timeline_mentioned: boolean;
  decision_maker_identified: boolean;
  demo_requested: boolean;
  callback_requested: boolean;
}

export interface ConversationMessage {
  timestamp: string;
  speaker: string;
  text: string;
  sentiment?: SentimentAnalysis;
}

export interface SessionIntelligence {
  session_id: string;
  messages: ConversationMessage[];
  
  intent_score: number;
  engagement_score: number;
  qualification_score: number;
  sentiment_score: number;
  
  intent?: IntentAnalysis;
  sentiment?: SentimentAnalysis;
  engagement?: EngagementAnalysis;
  objections: Objection[];
  topics: string[];
  current_stage?: string;
  stage_confidence: number;
  qualification?: QualificationSignals;
  
  conversion_probability: number;
  lead_score: number;
  lead_category: string;
  
  confidence: number;
  
  model_version: string;
  prompt_version: string;
  analysis_version: string;
  
  last_analysis_at?: string;
  created_at: string;
  updated_at: string;
}

export interface LeadIntelligence {
  lead_id: string;
  session_id: string;
  
  lead_score: number;
  conversion_probability: number;
  confidence: number;
  lead_category: string;
  stage_confidence: number;
  
  intent?: IntentAnalysis;
  sentiment?: SentimentAnalysis;
  engagement?: EngagementAnalysis;
  qualification?: QualificationSignals;
  objections: Objection[];
  topics: string[];
  current_stage?: string;
  
  personal_information?: Record<string, unknown>;
  company_information?: Record<string, unknown>;
  business_need?: Record<string, unknown>;
  technology_information?: Record<string, unknown>;
  purchase_signals?: Record<string, unknown>;
  decision_information?: Record<string, unknown>;
  urgency?: Record<string, unknown>;
  budget_indicators?: Record<string, unknown>;
  conversation_outcome?: Record<string, unknown>;
  
  model_version: string;
  prompt_version: string;
  analysis_version: string;
  
  created_at: string;
}

// API service functions
export const IntelligenceService = {
  /**
   * Get session intelligence by session ID
   */
  async getSessionIntelligence(sessionId: string): Promise<SessionIntelligence> {
    const response = await fetch(getIntelligenceApiUrl(INTELLIGENCE_API_CONFIG.ENDPOINTS.SESSION, { sessionId }));
    if (!response.ok) {
      throw new Error(`Failed to fetch session intelligence: ${response.statusText}`);
    }
    return response.json();
  },

  /**
   * Trigger analysis for a session
   */
  async analyzeSession(sessionId: string, language?: string): Promise<SessionIntelligence> {
    const url = new URL(getIntelligenceApiUrl(INTELLIGENCE_API_CONFIG.ENDPOINTS.ANALYZE_SESSION, { sessionId }));
    if (language) {
      url.searchParams.set('language', language);
    }
    
    const response = await fetch(url.toString(), {
      method: 'POST',
    });
    
    if (!response.ok) {
      throw new Error(`Failed to analyze session: ${response.statusText}`);
    }
    return response.json();
  },

  /**
   * Get lead intelligence by lead ID
   */
  async getLeadIntelligence(leadId: string): Promise<LeadIntelligence> {
    const response = await fetch(getIntelligenceApiUrl(INTELLIGENCE_API_CONFIG.ENDPOINTS.LEAD, { leadId }));
    if (!response.ok) {
      throw new Error(`Failed to fetch lead intelligence: ${response.statusText}`);
    }
    return response.json();
  },

  /**
   * Get hot leads with high conversion probability
   */
  async getHotLeads(limit?: number, minConversionProbability?: number): Promise<LeadIntelligence[]> {
    const url = new URL(getIntelligenceApiUrl(INTELLIGENCE_API_CONFIG.ENDPOINTS.HOT_LEADS));
    
    if (limit) {
      url.searchParams.set('limit', limit.toString());
    }
    if (minConversionProbability) {
      url.searchParams.set('min_conversion_probability', minConversionProbability.toString());
    }
    
    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`Failed to fetch hot leads: ${response.statusText}`);
    }
    return response.json();
  },

  /**
   * Create test lead intelligence data
   */
  async createTestData(): Promise<unknown> {
    const response = await fetch(getIntelligenceApiUrl('/test/create'), {
      method: 'POST',
    });
    if (!response.ok) {
      throw new Error(`Failed to create test data: ${response.statusText}`);
    }
    return response.json();
  }
};

export default IntelligenceService;
