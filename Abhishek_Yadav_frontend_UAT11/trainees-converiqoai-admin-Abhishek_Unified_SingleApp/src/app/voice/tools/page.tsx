"use client";

import React, { useState } from 'react';
import {
  Wrench,
  Key,
  Shield,
  Plus,
  Copy,
  CheckCircle2,
  Code2,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  Check,
  FileCode
} from 'lucide-react';

export interface CustomTool {
  id: string;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  parameters: {
    name: string;
    type: 'string' | 'number' | 'boolean' | 'array' | 'object';
    description: string;
    required: boolean;
  }[];
  timeoutMs: number;
  status: 'Active' | 'Testing' | 'Disabled';
  enabledAgentsCount: number;
  authRequired: boolean;
}

export interface VaultCredential {
  id: string;
  name: string;
  provider: 'Twilio' | 'ElevenLabs' | 'OpenAI' | 'HubSpot' | 'Salesforce' | 'Stripe' | 'Cartesia' | 'Custom API';
  environment: 'Production' | 'Staging' | 'Development';
  maskedKey: string;
  fullPlaceholderKey: string;
  expiration: string;
  validationStatus: 'Validated' | 'Active' | 'Needs Re-auth' | 'Expired';
  lastUsed: string;
}

const INITIAL_TOOLS: CustomTool[] = [
  {
    id: 'tool-01',
    name: 'book_appointment',
    description: 'Queries calendar availability slots and books a confirmed appointment into Google Calendar or HubSpot.',
    method: 'POST',
    endpoint: '/v1/calendar/book',
    parameters: [
      { name: 'customer_name', type: 'string', description: 'Full name of the caller', required: true },
      { name: 'phone', type: 'string', description: 'Caller contact number in E.164 format', required: true },
      { name: 'appointment_time', type: 'string', description: 'ISO-8601 requested time slot', required: true },
      { name: 'service_type', type: 'string', description: 'Requested consultation type', required: false }
    ],
    timeoutMs: 5000,
    status: 'Active',
    enabledAgentsCount: 3,
    authRequired: true
  },
  {
    id: 'tool-02',
    name: 'check_order_status',
    description: 'Retrieves real-time shipment status, tracking number, and estimated arrival date from logistics database.',
    method: 'GET',
    endpoint: '/v1/orders/{order_id}',
    parameters: [
      { name: 'order_id', type: 'string', description: 'Unique order identifier code', required: true }
    ],
    timeoutMs: 3000,
    status: 'Active',
    enabledAgentsCount: 2,
    authRequired: true
  },
  {
    id: 'tool-03',
    name: 'escalate_to_human',
    description: 'Initiates a warm SIP transfer bridging the caller to a human agent queue with call context metadata.',
    method: 'POST',
    endpoint: '/v1/telephony/transfer',
    parameters: [
      { name: 'reason', type: 'string', description: 'Summary reason for escalation', required: true },
      { name: 'department', type: 'string', description: 'Destination team (billing, tech_support, sales)', required: true }
    ],
    timeoutMs: 2000,
    status: 'Active',
    enabledAgentsCount: 4,
    authRequired: false
  },
  {
    id: 'tool-04',
    name: 'send_sms_payment_link',
    description: 'Dispatches an SMS with a secure Stripe checkout booking link while on the voice call.',
    method: 'POST',
    endpoint: '/v1/payments/send-sms',
    parameters: [
      { name: 'phone', type: 'string', description: 'Destination mobile number', required: true },
      { name: 'amount', type: 'number', description: 'Payment amount in INR/USD', required: true },
      { name: 'description', type: 'string', description: 'Line item description', required: true }
    ],
    timeoutMs: 4000,
    status: 'Active',
    enabledAgentsCount: 2,
    authRequired: true
  }
];

const INITIAL_CREDENTIALS: VaultCredential[] = [];

export default function ToolsAndCredentialsPage() {
  const [activeTab, setActiveTab] = useState<'tools' | 'vault'>('tools');
  const [tools, setTools] = useState<CustomTool[]>([]);
  const [credentials, setCredentials] = useState<VaultCredential[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import('@/services/api/api-client').then(({ apiClient }) => {
      apiClient.get('/api/v1/admin/config/voice_tools').then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setTools(res.data.data);
      }).catch(() => {});
      apiClient.get('/api/v1/vault/credentials').then((res) => {
        if (!mounted) return;
        const raw = res.data?.credentials || res.data?.data || res.data?.items || [];
        if (Array.isArray(raw)) {
          setCredentials(raw.map((c: any) => ({
            id: c.id,
            name: c.label || c.provider || 'Credential',
            provider: c.provider || 'Custom',
            environment: 'Production',
            maskedKey: c.maskedKey || '••••••••',
            fullPlaceholderKey: '',
            expiration: 'Active',
            validationStatus: 'Validated',
            lastUsed: c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : '—',
          })));
        }
      }).catch(() => {});
    });
    return () => { mounted = false; };
  }, []);

  // Schema Viewer Modal
  const [schemaTool, setSchemaTool] = useState<CustomTool | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  // Tool Editor / Creator Drawer
  const [isEditingTool, setIsEditingTool] = useState(false);
  const [currentTool, setCurrentTool] = useState<CustomTool | null>(null);

  // Credential Modal
  const [isAddingCredential, setIsAddingCredential] = useState(false);
  const [revealedCreds, setRevealedCreds] = useState<Record<string, boolean>>({});
  const [copiedCredId, setCopiedCredId] = useState<string | null>(null);

  // Feedback Toast
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3000);
  };

  // OpenAPI 3.0 Schema Generator
  const generateOpenApiSchema = (tool: CustomTool) => {
    const properties: Record<string, { type: string; description: string }> = {};
    const required: string[] = [];

    tool.parameters.forEach(p => {
      properties[p.name] = { type: p.type, description: p.description };
      if (p.required) required.push(p.name);
    });

    return {
      openapi: '3.0.0',
      info: {
        title: tool.name,
        version: '1.0.0',
        description: tool.description
      },
      paths: {
        [tool.endpoint]: {
          [tool.method.toLowerCase()]: {
            summary: tool.name,
            description: tool.description,
            operationId: tool.name,
            parameters:
              tool.method === 'GET'
                ? tool.parameters.map(p => ({
                    name: p.name,
                    in: 'query',
                    required: p.required,
                    schema: { type: p.type },
                    description: p.description
                  }))
                : [],
            requestBody:
              tool.method !== 'GET'
                ? {
                    required: true,
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties,
                          required
                        }
                      }
                    }
                  }
                : undefined,
            responses: {
              '200': {
                description: 'Successful execution',
                content: { 'application/json': { schema: { type: 'object' } } }
              }
            }
          }
        }
      }
    };
  };

  const handleCopySchema = (tool: CustomTool) => {
    const json = JSON.stringify(generateOpenApiSchema(tool), null, 2);
    navigator.clipboard.writeText(json);
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2000);
  };

  // Tool Handlers
  const handleOpenCreateTool = () => {
    const newTool: CustomTool = {
      id: `tool-${Date.now()}`,
      name: 'new_custom_function',
      description: 'Executes a custom business action during voice conversations.',
      method: 'POST',
      endpoint: '/v1/custom/action',
      parameters: [
        { name: 'caller_id', type: 'string', description: 'Caller identifier', required: true },
        { name: 'notes', type: 'string', description: 'Optional operational notes', required: false }
      ],
      timeoutMs: 5000,
      status: 'Testing',
      enabledAgentsCount: 1,
      authRequired: true
    };
    setCurrentTool(newTool);
    setIsEditingTool(true);
  };

  const handleSaveTool = async () => {
    if (!currentTool) return;
    const idx = tools.findIndex(t => t.id === currentTool.id);
    const next = idx >= 0 ? tools.map((t, i) => (i === idx ? currentTool : t)) : [currentTool, ...tools];
    setTools(next);
    setIsEditingTool(false);
    try {
      const { apiClient } = await import('@/services/api/api-client');
      await apiClient.put('/api/v1/admin/config/voice_tools', { data: next });
      showToast(`Saved tool function "${currentTool.name}"`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to persist tool');
    }
  };

  const handleDeleteTool = async (id: string) => {
    const next = tools.filter(t => t.id !== id);
    setTools(next);
    try {
      const { apiClient } = await import('@/services/api/api-client');
      await apiClient.put('/api/v1/admin/config/voice_tools', { data: next });
      showToast('Tool deleted');
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to delete tool');
    }
  };

  const handleAddParameter = () => {
    if (!currentTool) return;
    setCurrentTool({
      ...currentTool,
      parameters: [
        ...currentTool.parameters,
        { name: 'new_param', type: 'string', description: 'Parameter description', required: false }
      ]
    });
  };

  const handleRemoveParameter = (index: number) => {
    if (!currentTool) return;
    setCurrentTool({
      ...currentTool,
      parameters: currentTool.parameters.filter((_, i) => i !== index)
    });
  };

  // Credential Handlers
  const toggleRevealCred = (id: string) => {
    setRevealedCreds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCred = (cred: VaultCredential) => {
    navigator.clipboard.writeText(cred.fullPlaceholderKey);
    setCopiedCredId(cred.id);
    setTimeout(() => setCopiedCredId(null), 2000);
    showToast(`Copied credential key for ${cred.name}`);
  };

  const handleDeleteCred = async (id: string) => {
    setCredentials(prev => prev.filter(c => c.id !== id));
    try {
      const { apiClient } = await import('@/services/api/api-client');
      await apiClient.delete(`/api/v1/vault/credentials/${id}`);
      showToast('Credential revoked and removed from vault');
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to revoke credential');
    }
  };

  const handleSaveNewCred = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const provider = formData.get('provider') as VaultCredential['provider'];
    const environment = formData.get('environment') as VaultCredential['environment'];
    const secret = (formData.get('apiKey') as string) || (formData.get('secret') as string) || '';

    try {
      const { apiClient } = await import('@/services/api/api-client');
      const res = await apiClient.post('/api/v1/vault/credentials', {
        label: name,
        provider,
        apiKey: secret || undefined,
        metadata: { environment },
      });
      const created = res.data?.data || res.data;
      const newCred: VaultCredential = {
        id: created?.id || `cred-${Date.now()}`,
        name: created?.label || name,
        provider: created?.provider || provider,
        environment,
        maskedKey: created?.maskedKey || '••••••••••••••••••••••••••••••••',
        fullPlaceholderKey: '',
        expiration: 'Active',
        validationStatus: 'Validated',
        lastUsed: 'Just now'
      };
      setCredentials([newCred, ...credentials]);
      setIsAddingCredential(false);
      showToast(`Added new credential "${name}"`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to save credential to vault');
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
            <Wrench className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Custom Tools & Credential Vault
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Manage OpenAPI 3.0 tool schemas callable by voice agents and securely manage encrypted API secrets.
          </p>
        </div>

        {activeTab === 'tools' ? (
          <button
            onClick={handleOpenCreateTool}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create Function Tool</span>
          </button>
        ) : (
          <button
            onClick={() => setIsAddingCredential(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Secret Credential</span>
          </button>
        )}
      </div>

      {/* Primary Tab Switcher */}
      <div className="flex border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-x-1">
        <button
          onClick={() => setActiveTab('tools')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'tools'
              ? 'border-[var(--ui-accent,#0B5FD3)] text-[var(--ui-accent,#0B5FD3)] font-semibold bg-[var(--ui-accent,#0B5FD3)]/5'
              : 'border-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>OpenAPI Function Tools ({tools.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('vault')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            activeTab === 'vault'
              ? 'border-[var(--ui-accent,#0B5FD3)] text-[var(--ui-accent,#0B5FD3)] font-semibold bg-[var(--ui-accent,#0B5FD3)]/5'
              : 'border-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]'
          }`}
        >
          <Key className="w-4 h-4" />
          <span>Encrypted Credential Vault ({credentials.length})</span>
        </button>
      </div>

      {/* PART C: CUSTOM TOOLS MANAGEMENT */}
      {activeTab === 'tools' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tools.map(tool => (
              <div
                key={tool.id}
                className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-4 flex flex-col justify-between hover:border-[var(--ui-accent,#0B5FD3)] transition-all shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                          tool.method === 'POST'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                            : tool.method === 'GET'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {tool.method}
                      </span>
                      <h3 className="text-xs font-mono font-bold text-[var(--ui-text,#181818)] dark:text-white">
                        {tool.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                          tool.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-amber-50 text-amber-600'
                        }`}
                      >
                        {tool.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mb-3 leading-relaxed">
                    {tool.description}
                  </p>

                  <div className="text-[11px] font-mono text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD] bg-gray-50 dark:bg-gray-900 px-2.5 py-1.5 rounded border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] mb-3 truncate">
                    {tool.endpoint}
                  </div>

                  {/* Parameters Table */}
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500">
                      <span>Parameters ({tool.parameters.length}):</span>
                      <span>Timeout: {tool.timeoutMs}ms</span>
                    </div>

                    <div className="space-y-1">
                      {tool.parameters.map((param, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-[11px] font-mono bg-gray-50/50 dark:bg-gray-900/40 px-2 py-1 rounded border border-gray-100 dark:border-gray-800"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-blue-600 dark:text-blue-400">{param.name}</span>
                            <span className="text-gray-400">({param.type})</span>
                          </div>
                          <span className={`text-[10px] ${param.required ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
                            {param.required ? 'Required' : 'Optional'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                  <span className="text-[11px] text-gray-400">
                    Bound to <span className="font-bold text-gray-700 dark:text-gray-200">{tool.enabledAgentsCount} agents</span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSchemaTool(tool)}
                      className="px-2.5 py-1 text-xs font-medium border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded hover:bg-gray-50 dark:hover:bg-[#13243F] flex items-center gap-1"
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>OpenAPI Spec</span>
                    </button>

                    <button
                      onClick={() => {
                        setCurrentTool(JSON.parse(JSON.stringify(tool)));
                        setIsEditingTool(true);
                      }}
                      className="p-1.5 text-gray-500 hover:text-blue-600 rounded"
                      title="Edit Tool"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleDeleteTool(tool.id)}
                      className="p-1.5 text-gray-400 hover:text-rose-500 rounded"
                      title="Delete Tool"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PART D: CREDENTIAL VAULT */}
      {activeTab === 'vault' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-[var(--radius-md,4px)] text-xs text-emerald-800 dark:text-emerald-300">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>
                <strong>Hardware Security Module Active:</strong> All secrets are encrypted with AES-256-GCM. Real secrets are never rendered in client JavaScript or browser inspect network traces.
              </span>
            </div>
          </div>

          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                <tr>
                  <th className="px-4 py-3">Credential Name & ID</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Environment</th>
                  <th className="px-4 py-3">Masked Secret</th>
                  <th className="px-4 py-3">Expiration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
                {credentials.map(cred => {
                  const isRevealed = !!revealedCreds[cred.id];
                  return (
                    <tr key={cred.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                          {cred.name}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">ID: {cred.id}</div>
                      </td>

                      <td className="px-4 py-3.5 font-medium text-gray-700 dark:text-gray-300">
                        {cred.provider}
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 font-semibold">
                          {cred.environment}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-gray-600 dark:text-gray-400">
                        <div className="flex items-center gap-2">
                          <span className="tracking-wider">
                            {isRevealed ? cred.fullPlaceholderKey : cred.maskedKey}
                          </span>
                          <button
                            onClick={() => toggleRevealCred(cred.id)}
                            className="p-1 text-gray-400 hover:text-gray-600"
                            title={isRevealed ? 'Mask' : 'Reveal'}
                          >
                            {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-gray-500 font-mono text-[11px]">
                        {cred.expiration}
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          {cred.validationStatus}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleCopyCred(cred)}
                            className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                            title="Copy Key"
                          >
                            {copiedCredId === cred.id ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => handleDeleteCred(cred.id)}
                            className="p-1.5 text-gray-400 hover:text-rose-500 rounded"
                            title="Revoke Credential"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OPENAPI 3.0 SCHEMA VIEWER MODAL */}
      {schemaTool && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-2xl w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <div className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
                <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                  OpenAPI 3.0 Specification: {schemaTool.name}
                </h3>
              </div>
              <button
                onClick={() => setSchemaTool(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                ✕
              </button>
            </div>

            <pre className="text-[11px] font-mono text-emerald-400 bg-gray-950 p-4 rounded max-h-96 overflow-y-auto border border-gray-800">
              {JSON.stringify(generateOpenApiSchema(schemaTool), null, 2)}
            </pre>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-gray-400 font-mono">
                Compliant with OpenAPI Specification 3.0.0
              </span>

              <button
                onClick={() => handleCopySchema(schemaTool)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded"
              >
                {copiedSchema ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSchema ? 'Copied Specification' : 'Copy OpenAPI JSON'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOOL EDITOR / CREATOR SLIDEOUT DRAWER */}
      {isEditingTool && currentTool && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border-l border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] w-full max-w-xl h-full flex flex-col justify-between overflow-y-auto p-6 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-4">
                <div className="flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
                  <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                    Tool Function Configuration
                  </h2>
                </div>
                <button
                  onClick={() => setIsEditingTool(false)}
                  className="text-gray-400 hover:text-gray-600 text-sm"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Function Name (LLM Identifier)
                  </label>
                  <input
                    type="text"
                    value={currentTool.name}
                    onChange={e => setCurrentTool({ ...currentTool, name: e.target.value })}
                    className="w-full text-xs font-mono h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Description for LLM Reasoning
                  </label>
                  <textarea
                    rows={2}
                    value={currentTool.description}
                    onChange={e => setCurrentTool({ ...currentTool, description: e.target.value })}
                    className="w-full text-xs p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                      HTTP Method
                    </label>
                    <select
                      value={currentTool.method}
                      onChange={e =>
                        setCurrentTool({
                          ...currentTool,
                          method: e.target.value as CustomTool['method']
                        })
                      }
                      className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent font-bold dark:text-white"
                    >
                      <option value="POST">POST</option>
                      <option value="GET">GET</option>
                      <option value="PUT">PUT</option>
                      <option value="DELETE">DELETE</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                      Execution Timeout (ms)
                    </label>
                    <input
                      type="number"
                      min="500"
                      max="15000"
                      step="500"
                      value={currentTool.timeoutMs}
                      onChange={e => setCurrentTool({ ...currentTool, timeoutMs: Number(e.target.value) })}
                      className="w-full text-xs font-mono h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Endpoint URL
                  </label>
                  <input
                    type="text"
                    value={currentTool.endpoint}
                    onChange={e => setCurrentTool({ ...currentTool, endpoint: e.target.value })}
                    className="w-full text-xs font-mono h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                  />
                </div>
              </div>

              {/* Dynamic Parameters Builder */}
              <div className="space-y-2 pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                    Function Parameters ({currentTool.parameters.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddParameter}
                    className="text-xs text-[var(--ui-accent,#0B5FD3)] hover:underline font-semibold"
                  >
                    + Add Parameter
                  </button>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {currentTool.parameters.map((param, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-800 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={param.name}
                          onChange={e => {
                            const next = [...currentTool.parameters];
                            next[idx].name = e.target.value;
                            setCurrentTool({ ...currentTool, parameters: next });
                          }}
                          placeholder="parameter_name"
                          className="flex-1 text-xs font-mono h-8 px-2 border rounded bg-transparent dark:text-white"
                        />
                        <select
                          value={param.type}
                          onChange={e => {
                            const next = [...currentTool.parameters];
                            next[idx].type = e.target.value as CustomTool['parameters'][number]['type'];
                            setCurrentTool({ ...currentTool, parameters: next });
                          }}
                          className="w-24 text-xs h-8 px-1 border rounded bg-transparent dark:text-white"
                        >
                          <option value="string">string</option>
                          <option value="number">number</option>
                          <option value="boolean">boolean</option>
                          <option value="array">array</option>
                          <option value="object">object</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveParameter(idx)}
                          className="p-1 text-gray-400 hover:text-rose-500"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <input
                          type="text"
                          value={param.description}
                          onChange={e => {
                            const next = [...currentTool.parameters];
                            next[idx].description = e.target.value;
                            setCurrentTool({ ...currentTool, parameters: next });
                          }}
                          placeholder="Description for LLM..."
                          className="flex-1 text-[11px] h-7 px-2 border rounded bg-transparent dark:text-white"
                        />

                        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={param.required}
                            onChange={e => {
                              const next = [...currentTool.parameters];
                              next[idx].required = e.target.checked;
                              setCurrentTool({ ...currentTool, parameters: next });
                            }}
                            className="rounded text-[var(--ui-accent,#0B5FD3)]"
                          />
                          <span>Required</span>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                type="button"
                onClick={() => setIsEditingTool(false)}
                className="px-4 py-2 text-xs text-gray-500 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTool}
                className="px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded"
              >
                Save Tool
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD CREDENTIAL MODAL */}
      {isAddingCredential && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <form
            onSubmit={handleSaveNewCred}
            className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
                <h3 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                  Add Secret Credential to Vault
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddingCredential(false)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-gray-700 dark:text-gray-300">
                  Credential Name
                </label>
                <input
                  name="name"
                  required
                  placeholder="e.g. ElevenLabs Secondary Voice Key"
                  className="w-full h-9 px-3 border rounded bg-transparent dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700 dark:text-gray-300">
                  Provider
                </label>
                <select
                  name="provider"
                  className="w-full h-9 px-2 border rounded bg-transparent dark:text-white"
                >
                  <option value="ElevenLabs">ElevenLabs Voice API</option>
                  <option value="Twilio">Twilio SIP Carrier</option>
                  <option value="OpenAI">OpenAI Realtime</option>
                  <option value="HubSpot">HubSpot CRM</option>
                  <option value="Salesforce">Salesforce Enterprise</option>
                  <option value="Stripe">Stripe Payments</option>
                  <option value="Cartesia">Cartesia Sonic</option>
                  <option value="Custom API">Custom API Webhook</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700 dark:text-gray-300">
                  Target Environment
                </label>
                <select
                  name="environment"
                  className="w-full h-9 px-2 border rounded bg-transparent dark:text-white"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Development">Development</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700 dark:text-gray-300">
                  Secret Key / Token Value
                </label>
                <input
                  type="password"
                  name="key"
                  required
                  placeholder="sk-••••••••••••••••••••"
                  className="w-full h-9 px-3 border rounded bg-transparent font-mono dark:text-white"
                />
                <p className="text-[10px] text-gray-400">
                  Will be encrypted with AES-256 before storing. Never exposed in plain text.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <button
                type="button"
                onClick={() => setIsAddingCredential(false)}
                className="px-3 py-1.5 text-xs text-gray-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded"
              >
                Store Credential
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
