import apiClient from '@/services/api/api-client';
import type { AutomationFlow, FlowNode, FlowConnection } from '@/app/(crm)/automation/data/automationData';

export interface BackendWorkflowRecord {
  id: string;
  name: string;
  description?: string | null;
  triggerType: string;
  event?: string;
  isActive: boolean;
  status?: 'Active' | 'Inactive';
  bulkWorkflow?: boolean;
  nodes?: FlowNode[];
  connections?: FlowConnection[];
  createdAt: string;
  updatedAt: string;
}

const TRIGGER_TO_EVENT: Record<string, string> = {
  'lead.created': 'ON_LEAD_CREATION',
  'lead.status_changed': 'LEAD_REQUEST_STATUS_CHANGE',
  'followup.missed': 'ON_MISSED_FOLLOWUP',
  'deal.stage_changed': 'DEAL_STAGE_CHANGED',
  'call.completed': 'CALL_COMPLETED',
};

function formatDisplayDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString('en-GB')} , ${d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function mapWorkflowToUi(w: BackendWorkflowRecord): AutomationFlow {
  return {
    id: w.id,
    name: w.name,
    event: w.event || TRIGGER_TO_EVENT[w.triggerType] || w.triggerType || 'ON_LEAD_CREATION',
    description: w.description || '-',
    createdAt: formatDisplayDate(w.createdAt),
    updatedAt: formatDisplayDate(w.updatedAt),
    status: w.status || (w.isActive ? 'Active' : 'Inactive'),
    bulkWorkflow: Boolean(w.bulkWorkflow),
    nodes: Array.isArray(w.nodes) ? w.nodes : [],
    connections: Array.isArray(w.connections) ? w.connections : [],
  };
}

function unwrapWorkflowRecord(res: any): BackendWorkflowRecord {
  const body = res && typeof res === 'object' && 'data' in res ? res.data : res;
  if (body && typeof body === 'object' && 'data' in body && body.data && typeof body.data === 'object') {
    return body.data as BackendWorkflowRecord;
  }
  return body as BackendWorkflowRecord;
}

export const automationService = {
  async listWorkflows(): Promise<AutomationFlow[]> {
    const res = await apiClient.get<{ success: boolean; data: BackendWorkflowRecord[] } | BackendWorkflowRecord[]>(
      '/api/v1/automations?limit=100'
    );
    const body: any = res?.data;
    const items = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
    return items.map(mapWorkflowToUi);
  },

  async createWorkflow(
    payload: Omit<AutomationFlow, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<AutomationFlow> {
    const res = await apiClient.post<{ success: boolean; data: BackendWorkflowRecord } | BackendWorkflowRecord>(
      '/api/v1/automations',
      {
        name: payload.name,
        description: payload.description || '',
        event: payload.event,
        isActive: payload.status === 'Active',
        status: payload.status,
        bulkWorkflow: payload.bulkWorkflow,
        nodes: payload.nodes || [],
        connections: payload.connections || [],
      }
    );
    return mapWorkflowToUi(unwrapWorkflowRecord(res));
  },

  async updateWorkflow(
    id: string,
    payload: Partial<AutomationFlow>
  ): Promise<AutomationFlow> {
    const res = await apiClient.patch<{ success: boolean; data: BackendWorkflowRecord } | BackendWorkflowRecord>(
      `/api/v1/automations/${encodeURIComponent(id)}`,
      {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.event !== undefined ? { event: payload.event } : {}),
        ...(payload.status !== undefined
          ? { status: payload.status, isActive: payload.status === 'Active' }
          : {}),
        ...(payload.bulkWorkflow !== undefined ? { bulkWorkflow: payload.bulkWorkflow } : {}),
        ...(payload.nodes !== undefined ? { nodes: payload.nodes } : {}),
        ...(payload.connections !== undefined ? { connections: payload.connections } : {}),
      }
    );
    return mapWorkflowToUi(unwrapWorkflowRecord(res));
  },

  async toggleWorkflow(id: string, active: boolean): Promise<AutomationFlow> {
    const action = active ? 'activate' : 'deactivate';
    const res = await apiClient.post<{ success: boolean; data: BackendWorkflowRecord } | BackendWorkflowRecord>(
      `/api/v1/automations/${encodeURIComponent(id)}/${action}`,
      {}
    );
    return mapWorkflowToUi(unwrapWorkflowRecord(res));
  },

  async deleteWorkflow(id: string): Promise<void> {
    await apiClient.delete(`/api/v1/automations/${encodeURIComponent(id)}`);
  },
};
