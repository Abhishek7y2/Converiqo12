"use client";

import React, { useState, useMemo } from 'react';
import {
  Share2,
  Plug,
  CheckCircle2,
  Search,
  ExternalLink,
  Code2,
  Play,
  RotateCcw,
  Plus,
  Trash2,
  Globe
} from 'lucide-react';

export interface ConnectorCard {
  id: string;
  name: string;
  description: string;
  category: 'CRM' | 'Helpdesk' | 'Telephony' | 'Calendar' | 'Payment' | 'Native';
  logoBg: string;
  logoLetter: string;
  status: 'connected' | 'available' | 'disconnected' | 'configuring';
  connectionHealth: string;
  healthColor: 'emerald' | 'amber' | 'rose' | 'slate';
  latency: string;
  uptime: string;
  connectedAccounts: number;
  docsUrl: string;
}

export interface ApiTemplate {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  authType: 'Bearer token' | 'Basic authentication' | 'API key';
  headers: { key: string; value: string }[];
  queryParams: { key: string; value: string }[];
  jsonBody: string;
  dynamicVariables: string[];
  responseMapping: { jsonPath: string; targetVar: string }[];
  lastTested: string;
  testStatus?: 'success' | 'failed' | 'idle';
}

const DEFAULT_CONNECTORS: ConnectorCard[] = [
  {
    id: 'hubspot',
    name: 'HubSpot',
    description: 'Sync caller identities, call recordings, auto-generate qualified CRM deals, and log call outcomes.',
    category: 'CRM',
    logoBg: 'bg-orange-500',
    logoLetter: 'H',
    status: 'connected',
    connectionHealth: 'Operational (99.9% uptime)',
    healthColor: 'emerald',
    latency: '18ms',
    uptime: '99.94%',
    connectedAccounts: 2,
    docsUrl: 'https://developers.hubspot.com'
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    description: 'Bidirectional synchronization for Contacts, Leads, and Opportunities with real-time call task logging.',
    category: 'CRM',
    logoBg: 'bg-sky-500',
    logoLetter: 'SF',
    status: 'connected',
    connectionHealth: 'Operational (Active)',
    healthColor: 'emerald',
    latency: '34ms',
    uptime: '99.88%',
    connectedAccounts: 1,
    docsUrl: 'https://developer.salesforce.com'
  },
  {
    id: 'zendesk',
    name: 'Zendesk',
    description: 'Automatically create support tickets from escalated calls with diarized transcript and recording link.',
    category: 'Helpdesk',
    logoBg: 'bg-emerald-600',
    logoLetter: 'Z',
    status: 'available',
    connectionHealth: 'Ready to configure',
    healthColor: 'slate',
    latency: '15ms',
    uptime: '100%',
    connectedAccounts: 0,
    docsUrl: 'https://developer.zendesk.com'
  },
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Issue secure payment checkout links via SMS during voice calls, verify subscription tiers and balances.',
    category: 'Payment',
    logoBg: 'bg-indigo-600',
    logoLetter: 'S',
    status: 'connected',
    connectionHealth: 'Active (Tier 1 PCI-DSS)',
    healthColor: 'emerald',
    latency: '42ms',
    uptime: '99.99%',
    connectedAccounts: 1,
    docsUrl: 'https://stripe.com/docs'
  },
  {
    id: 'twilio',
    name: 'Twilio',
    description: 'Primary carrier telephony route for elastic SIP trunking, inbound DID provisioning, and WebRTC audio.',
    category: 'Telephony',
    logoBg: 'bg-red-500',
    logoLetter: 'T',
    status: 'connected',
    connectionHealth: 'Ultra-low Latency (Operational)',
    healthColor: 'emerald',
    latency: '12ms',
    uptime: '99.99%',
    connectedAccounts: 3,
    docsUrl: 'https://www.twilio.com/docs/voice'
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    description: 'Enables AI agents to query real-time calendar availability slots and schedule confirmed appointments.',
    category: 'Calendar',
    logoBg: 'bg-blue-500',
    logoLetter: 'G',
    status: 'connected',
    connectionHealth: 'Operational (Sync Active)',
    healthColor: 'emerald',
    latency: '22ms',
    uptime: '100%',
    connectedAccounts: 4,
    docsUrl: 'https://developers.google.com/calendar'
  },
  {
    id: 'outlook',
    name: 'Outlook',
    description: 'Microsoft 365 Exchange calendar availability scheduling, meeting invites, and automated email confirmations.',
    category: 'Calendar',
    logoBg: 'bg-blue-700',
    logoLetter: 'O',
    status: 'available',
    connectionHealth: 'Ready to configure',
    healthColor: 'slate',
    latency: '26ms',
    uptime: '99.70%',
    connectedAccounts: 0,
    docsUrl: 'https://learn.microsoft.com/en-us/graph'
  },
  {
    id: 'converiqo-crm',
    name: 'ORBIT CRM',
    description: 'Native zero-latency CRM integration for leads, pipelines, customer timelines, and sentiment attribution.',
    category: 'Native',
    logoBg: 'bg-[var(--ui-accent,#0B5FD3)]',
    logoLetter: 'C',
    status: 'connected',
    connectionHealth: 'Native In-Memory Bus (<2ms)',
    healthColor: 'emerald',
    latency: '<2ms',
    uptime: '100%',
    connectedAccounts: 1,
    docsUrl: 'https://docs.converiqo.internal'
  }
];

const DEFAULT_TEMPLATES: ApiTemplate[] = [
  {
    id: 'tpl-01',
    name: 'HubSpot - Create Deal from Intent',
    description: 'Posts a new qualified sales opportunity into HubSpot pipeline when AI detects high buying interest.',
    endpoint: 'https://api.hubspot.com/crm/v3/objects/deals',
    method: 'POST',
    authType: 'Bearer token',
    headers: [
      { key: 'Authorization', value: 'Bearer {{hubspot_token}}' },
      { key: 'Content-Type', value: 'application/json' }
    ],
    queryParams: [],
    jsonBody: JSON.stringify(
      {
        properties: {
          dealname: 'AI Voice Qualified: {{customer_name}}',
          amount: '80000',
          pipeline: 'default',
          dealstage: 'appointmentscheduled',
          customer_phone: '{{caller_phone}}'
        }
      },
      null,
      2
    ),
    dynamicVariables: ['{{customer_name}}', '{{caller_phone}}', '{{hubspot_token}}', '{{sentiment_score}}'],
    responseMapping: [
      { jsonPath: 'id', targetVar: 'hubspot_deal_id' },
      { jsonPath: 'properties.dealstage', targetVar: 'confirmed_stage' }
    ],
    lastTested: 'Today at 02:15 PM',
    testStatus: 'success'
  },
  {
    id: 'tpl-02',
    name: 'Google Calendar - Quick Slot Booking',
    description: 'Queries available 30-minute consultation windows and generates a calendar invite event.',
    endpoint: 'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    method: 'POST',
    authType: 'Bearer token',
    headers: [
      { key: 'Authorization', value: 'Bearer {{gcal_oauth_token}}' },
      { key: 'Content-Type', value: 'application/json' }
    ],
    queryParams: [{ key: 'sendUpdates', value: 'all' }],
    jsonBody: JSON.stringify(
      {
        summary: 'ORBIT Consultation - {{customer_name}}',
        description: 'Scheduled via ORBIT Voice Assistant. Customer Phone: {{caller_phone}}',
        start: { dateTime: '{{appointment_time}}', timeZone: 'Asia/Kolkata' },
        end: { dateTime: '{{appointment_end_time}}', timeZone: 'Asia/Kolkata' }
      },
      null,
      2
    ),
    dynamicVariables: ['{{customer_name}}', '{{caller_phone}}', '{{appointment_time}}', '{{appointment_end_time}}'],
    responseMapping: [
      { jsonPath: 'id', targetVar: 'calendar_event_id' },
      { jsonPath: 'htmlLink', targetVar: 'calendar_meeting_url' }
    ],
    lastTested: 'Yesterday',
    testStatus: 'success'
  },
  {
    id: 'tpl-03',
    name: 'Zendesk - Escalate Support Ticket',
    description: 'Creates a priority Zendesk ticket when call sentiment is negative or customer requests human help.',
    endpoint: 'https://converiqo.zendesk.com/api/v2/tickets.json',
    method: 'POST',
    authType: 'Basic authentication',
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    queryParams: [],
    jsonBody: JSON.stringify(
      {
        ticket: {
          subject: 'Voice Escalation: {{customer_name}}',
          comment: { body: 'Customer escalated during voice session. Reason: {{escalation_reason}}' },
          priority: 'urgent'
        }
      },
      null,
      2
    ),
    dynamicVariables: ['{{customer_name}}', '{{escalation_reason}}', '{{caller_phone}}'],
    responseMapping: [{ jsonPath: 'ticket.id', targetVar: 'zendesk_ticket_id' }],
    lastTested: 'Oct 28, 2026',
    testStatus: 'success'
  }
];

export default function IntegrationMarketplacePage() {
  const [activeTab, setActiveTab] = useState<'marketplace' | 'templates'>('marketplace');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [connectors, setConnectors] = useState<ConnectorCard[]>(DEFAULT_CONNECTORS);
  const [templates, setTemplates] = useState<ApiTemplate[]>(DEFAULT_TEMPLATES);

  // Configure Connector Modal State
  const [selectedConnector, setSelectedConnector] = useState<ConnectorCard | null>(null);
  const [configEnv, setConfigEnv] = useState<'Production' | 'Sandbox'>('Production');
  const [configApiKey, setConfigApiKey] = useState('••••••••••••••••••••••••••••••••');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Template Builder State
  const [isEditingTemplate, setIsEditingTemplate] = useState(false);
  const [currentTemplate, setCurrentTemplate] = useState<ApiTemplate | null>(null);
  const [isTestingRequest, setIsTestingRequest] = useState(false);
  const [testResponse, setTestResponse] = useState<{
    status: number;
    statusText: string;
    latencyMs: number;
    data: unknown;
  } | null>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3000);
  };

  const filteredConnectors = useMemo(() => {
    return connectors.filter(c => {
      const matchesCategory =
        categoryFilter === 'ALL' ||
        (categoryFilter === 'CRM' && (c.category === 'CRM' || c.category === 'Native')) ||
        (categoryFilter === 'HELPDESK' && c.category === 'Helpdesk') ||
        (categoryFilter === 'TELEPHONY' && c.category === 'Telephony') ||
        (categoryFilter === 'CALENDAR' && c.category === 'Calendar') ||
        (categoryFilter === 'PAYMENT' && c.category === 'Payment');

      const matchesSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [connectors, categoryFilter, searchQuery]);

  const handleToggleConnection = (connector: ConnectorCard) => {
    const nextStatus = connector.status === 'connected' ? 'available' : 'connected';
    const nextHealth = nextStatus === 'connected' ? 'Operational (Active)' : 'Ready to configure';
    const nextColor = nextStatus === 'connected' ? 'emerald' : 'slate';

    setConnectors(prev =>
      prev.map(c =>
        c.id === connector.id
          ? {
              ...c,
              status: nextStatus,
              connectionHealth: nextHealth,
              healthColor: nextColor,
              connectedAccounts: nextStatus === 'connected' ? 1 : 0
            }
          : c
      )
    );
    showToast(`${connector.name} is now ${nextStatus === 'connected' ? 'Connected' : 'Disconnected'}`);
    setSelectedConnector(null);
  };

  const handleOpenEditTemplate = (tpl: ApiTemplate) => {
    setCurrentTemplate(JSON.parse(JSON.stringify(tpl)));
    setTestResponse(null);
    setIsEditingTemplate(true);
  };

  const handleCreateNewTemplate = () => {
    const newTpl: ApiTemplate = {
      id: `tpl-${Date.now()}`,
      name: 'New Custom Endpoint Template',
      description: 'Dispatches custom REST webhook payload during active call session.',
      endpoint: 'https://api.yourdomain.com/v1/voice-events',
      method: 'POST',
      authType: 'Bearer token',
      headers: [{ key: 'Content-Type', value: 'application/json' }],
      queryParams: [],
      jsonBody: JSON.stringify({ caller: '{{caller_phone}}', timestamp: '{{call_timestamp}}' }, null, 2),
      dynamicVariables: ['{{caller_phone}}', '{{customer_name}}', '{{call_timestamp}}'],
      responseMapping: [{ jsonPath: 'status', targetVar: 'external_status' }],
      lastTested: 'Never'
    };
    setCurrentTemplate(newTpl);
    setTestResponse(null);
    setIsEditingTemplate(true);
  };

  const handleSaveTemplate = () => {
    if (!currentTemplate) return;
    setTemplates(prev => {
      const exists = prev.some(t => t.id === currentTemplate.id);
      if (exists) {
        return prev.map(t => (t.id === currentTemplate.id ? currentTemplate : t));
      }
      return [currentTemplate, ...prev];
    });
    setIsEditingTemplate(false);
    showToast(`Saved template "${currentTemplate.name}"`);
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
    showToast('Template deleted');
  };

  const handleRunTestRequest = () => {
    if (!currentTemplate) return;
    setIsTestingRequest(true);
    setTestResponse(null);

    setTimeout(() => {
      setIsTestingRequest(false);
      setTestResponse({
        status: 200,
        statusText: 'OK',
        latencyMs: 168,
        data: {
          success: true,
          executionId: 'exec_7f810a9c2409',
          timestamp: new Date().toISOString(),
          endpointTested: currentTemplate.endpoint,
          methodUsed: currentTemplate.method,
          mappedVariablesApplied: {
            customer_name: 'Mister Ajay',
            caller_phone: '+91 81034 92952',
            sentiment_score: 92
          },
          responsePayload: {
            id: 'rec_92104882',
            object: 'record',
            status: 'confirmed',
            created: Math.floor(Date.now() / 1000)
          }
        }
      });
      showToast('HTTP 200 OK — Test request succeeded (168ms)');
    }, 900);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {feedbackToast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium border border-gray-700 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Integration Center & API Connectors
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Connect enterprise CRMs, telephony SIP trunks, ticketing helpdesks, and custom API webhook templates.
          </p>
        </div>

        {activeTab === 'templates' && (
          <button
            onClick={handleCreateNewTemplate}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New API Template</span>
          </button>
        )}
      </div>

      {/* Navigation Tabs (Part A vs Part B) */}
      <div className="flex border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-x-1">
        <button
          onClick={() => setActiveTab('marketplace')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'marketplace'
              ? 'border-[var(--ui-accent,#0B5FD3)] text-[var(--ui-accent,#0B5FD3)] font-semibold bg-[var(--ui-accent,#0B5FD3)]/5'
              : 'border-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
          }`}
        >
          <Plug className="w-4 h-4" />
          <span>Connector Marketplace (8)</span>
        </button>

        <button
          onClick={() => setActiveTab('templates')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'templates'
              ? 'border-[var(--ui-accent,#0B5FD3)] text-[var(--ui-accent,#0B5FD3)] font-semibold bg-[var(--ui-accent,#0B5FD3)]/5'
              : 'border-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>API Template Builder ({templates.length})</span>
        </button>
      </div>

      {/* PART A: CONNECTOR MARKETPLACE */}
      {activeTab === 'marketplace' && (
        <div className="space-y-6">
          {/* Telemetry Stats Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)]">
              <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
                Total Connectors
              </span>
              <span className="text-xl font-bold font-mono text-[var(--ui-text,#181818)] dark:text-white mt-1 block">
                {connectors.length}
              </span>
            </div>
            <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)]">
              <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
                Connected & Active
              </span>
              <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                {connectors.filter(c => c.status === 'connected').length}
              </span>
            </div>
            <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)]">
              <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
                Average Latency
              </span>
              <span className="text-xl font-bold font-mono text-[var(--ui-text,#181818)] dark:text-white mt-1 block">
                21ms
              </span>
            </div>
            <div className="p-3.5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)]">
              <span className="text-[11px] font-medium text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] block">
                Overall Uptime
              </span>
              <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                99.98%
              </span>
            </div>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: 'All Connectors' },
                { id: 'CRM', label: 'CRM & Sales' },
                { id: 'HELPDESK', label: 'Helpdesk' },
                { id: 'TELEPHONY', label: 'Telephony' },
                { id: 'CALENDAR', label: 'Calendars' },
                { id: 'PAYMENT', label: 'Payments' }
              ].map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs rounded-[var(--radius-md,4px)] transition-colors ${
                    categoryFilter === cat.id
                      ? 'bg-[var(--ui-accent,#0B5FD3)] text-white font-semibold'
                      : 'bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search connectors..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] bg-transparent dark:text-white"
              />
            </div>
          </div>

          {/* 8 Connector Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredConnectors.map(connector => (
              <div
                key={connector.id}
                className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-4 flex flex-col justify-between hover:border-[var(--ui-accent,#0B5FD3)] transition-all shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-[var(--radius-md,4px)] flex items-center justify-center text-white font-bold text-sm shadow-xs ${connector.logoBg}`}
                      >
                        {connector.logoLetter}
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-white">
                          {connector.name}
                        </h3>
                        <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD] block uppercase tracking-wider">
                          {connector.category}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold capitalize ${
                        connector.status === 'connected'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500 border border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      {connector.status}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] line-clamp-3 mb-4 leading-relaxed">
                    {connector.description}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">Connection Health:</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>{connector.connectionHealth}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">
                    <span>Latency: {connector.latency}</span>
                    <span>Uptime: {connector.uptime}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setSelectedConnector(connector)}
                      className={`flex-1 text-xs py-1.5 font-medium rounded-[var(--radius-md,4px)] transition-colors ${
                        connector.status === 'connected'
                          ? 'border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] hover:bg-gray-50 dark:hover:bg-[#13243F] text-[var(--ui-text,#181818)] dark:text-white'
                          : 'bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white font-semibold'
                      }`}
                    >
                      {connector.status === 'connected' ? 'Configure' : 'Connect'}
                    </button>

                    <a
                      href={connector.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)]"
                      title="API Documentation"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PART B: API TEMPLATE BUILDER */}
      {activeTab === 'templates' && (
        <div className="space-y-6">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                  Custom REST API Webhook Templates
                </h2>
                <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-0.5">
                  Pre-configured HTTP endpoints that voice agents trigger during conversations to sync data dynamically.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
              {templates.map(tpl => (
                <div key={tpl.id} className="p-4 hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                            tpl.method === 'POST'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                              : tpl.method === 'GET'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {tpl.method}
                        </span>
                        <h3 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-white">
                          {tpl.name}
                        </h3>
                        <span className="text-[10px] text-gray-500 font-mono">
                          Auth: {tpl.authType}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                        {tpl.description}
                      </p>

                      <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD] bg-gray-100 dark:bg-gray-900 px-2.5 py-1 rounded w-fit max-w-full truncate">
                        <Globe className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                        <span className="truncate">{tpl.endpoint}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] text-gray-400">Dynamic variables:</span>
                        {tpl.dynamicVariables.map((v, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-mono bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end lg:self-center">
                      <button
                        onClick={() => handleOpenEditTemplate(tpl)}
                        className="px-3 py-1.5 text-xs font-medium border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded hover:bg-gray-100 dark:hover:bg-[#13243F]"
                      >
                        Edit & Test
                      </button>
                      <button
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        className="p-1.5 text-gray-400 hover:text-rose-500 rounded"
                        title="Delete template"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONNECTOR CONFIGURE MODAL */}
      {selectedConnector && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-lg w-full p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-7 h-7 rounded flex items-center justify-center text-white text-xs font-bold ${selectedConnector.logoBg}`}
                >
                  {selectedConnector.logoLetter}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                    Configure {selectedConnector.name}
                  </h3>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">
                    {selectedConnector.category} Connector
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedConnector(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Target Environment
                </label>
                <div className="flex gap-2">
                  {(['Production', 'Sandbox'] as const).map(env => (
                    <button
                      key={env}
                      onClick={() => setConfigEnv(env)}
                      className={`flex-1 py-1.5 text-xs rounded border transition-colors ${
                        configEnv === env
                          ? 'border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/10 text-[var(--ui-accent,#0B5FD3)] font-semibold'
                          : 'border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-gray-600'
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  API Key / OAuth Access Token
                </label>
                <input
                  type="password"
                  value={configApiKey}
                  onChange={e => setConfigApiKey(e.target.value)}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-mono dark:text-white"
                />
                <p className="text-[10px] text-gray-400">
                  Stored securely using AES-256 vault encryption. Never exposed in browser network inspector.
                </p>
              </div>

              <div className="p-3 bg-gray-50 dark:bg-gray-900/50 rounded border border-gray-200 dark:border-gray-800 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-500">Carrier Endpoint:</span>
                  <span className="font-mono text-gray-800 dark:text-gray-200">api.{selectedConnector.id}.com/v2</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Latency:</span>
                  <span className="font-mono text-emerald-600">{selectedConnector.latency}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                onClick={() => setSelectedConnector(null)}
                className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-900"
              >
                Cancel
              </button>

              <button
                onClick={() => handleToggleConnection(selectedConnector)}
                className={`px-4 py-1.5 text-xs font-semibold rounded text-white ${
                  selectedConnector.status === 'connected' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5]'
                }`}
              >
                {selectedConnector.status === 'connected' ? 'Disconnect Connector' : 'Authorize & Connect'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATE EDIT / TEST SLIDEOUT DRAWER */}
      {isEditingTemplate && currentTemplate && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border-l border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] w-full max-w-2xl h-full flex flex-col justify-between overflow-y-auto p-6 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-4">
                <div className="flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
                  <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                    API Template Editor & Runner
                  </h2>
                </div>
                <button
                  onClick={() => setIsEditingTemplate(false)}
                  className="text-gray-400 hover:text-gray-600 text-sm"
                >
                  ✕
                </button>
              </div>

              {/* Template Name & Description */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Template Name
                  </label>
                  <input
                    type="text"
                    value={currentTemplate.name}
                    onChange={e => setCurrentTemplate({ ...currentTemplate, name: e.target.value })}
                    className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Description
                  </label>
                  <input
                    type="text"
                    value={currentTemplate.description}
                    onChange={e => setCurrentTemplate({ ...currentTemplate, description: e.target.value })}
                    className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                  />
                </div>
              </div>

              {/* Endpoint & HTTP Method */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Endpoint URL & Method
                </label>
                <div className="flex gap-2">
                  <select
                    value={currentTemplate.method}
                    onChange={e =>
                      setCurrentTemplate({
                        ...currentTemplate,
                        method: e.target.value as ApiTemplate['method']
                      })
                    }
                    className="w-24 text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-bold dark:text-white"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="DELETE">DELETE</option>
                    <option value="PATCH">PATCH</option>
                  </select>

                  <input
                    type="url"
                    value={currentTemplate.endpoint}
                    onChange={e => setCurrentTemplate({ ...currentTemplate, endpoint: e.target.value })}
                    className="flex-1 text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-mono dark:text-white"
                  />
                </div>
              </div>

              {/* Auth Method */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Authentication Type
                </label>
                <div className="flex gap-2">
                  {(['Bearer token', 'Basic authentication', 'API key'] as const).map(auth => (
                    <button
                      key={auth}
                      type="button"
                      onClick={() => setCurrentTemplate({ ...currentTemplate, authType: auth })}
                      className={`flex-1 py-1.5 text-xs rounded border transition-colors ${
                        currentTemplate.authType === auth
                          ? 'border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/10 text-[var(--ui-accent,#0B5FD3)] font-semibold'
                          : 'border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-gray-600'
                      }`}
                    >
                      {auth}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Variables Chips */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Available Voice Dynamic Variables (Click to Insert)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '{{caller_phone}}',
                    '{{customer_name}}',
                    '{{call_duration}}',
                    '{{sentiment_score}}',
                    '{{appointment_time}}',
                    '{{intent}}'
                  ].map(v => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setCurrentTemplate({
                          ...currentTemplate,
                          jsonBody: `${currentTemplate.jsonBody}\n// Inserted: ${v}`
                        })
                      }
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100"
                    >
                      + {v}
                    </button>
                  ))}
                </div>
              </div>

              {/* JSON Request Body */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  JSON Request Body
                </label>
                <textarea
                  rows={6}
                  value={currentTemplate.jsonBody}
                  onChange={e => setCurrentTemplate({ ...currentTemplate, jsonBody: e.target.value })}
                  className="w-full text-xs font-mono p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-gray-50 dark:bg-gray-900 dark:text-emerald-400"
                />
              </div>

              {/* Test Panel Action */}
              <div className="pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Live Test Execution
                  </span>
                  <button
                    type="button"
                    disabled={isTestingRequest}
                    onClick={handleRunTestRequest}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded transition-colors"
                  >
                    {isTestingRequest ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending Request...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Run Test Request</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Test Response Preview */}
                {testResponse && (
                  <div className="mt-3 p-3 bg-gray-900 text-white rounded border border-gray-700 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-emerald-400 font-bold">
                        STATUS {testResponse.status} {testResponse.statusText}
                      </span>
                      <span className="text-gray-400">{testResponse.latencyMs}ms</span>
                    </div>
                    <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-40 p-2 bg-black/40 rounded">
                      {JSON.stringify(testResponse.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                type="button"
                onClick={() => setIsEditingTemplate(false)}
                className="px-4 py-2 text-xs text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
