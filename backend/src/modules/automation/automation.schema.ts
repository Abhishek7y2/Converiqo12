import { z } from 'zod';

// =========================================================================
// Approved Trigger Event Mappings (Decision 4)
// =========================================================================
export const EVENT_TO_TRIGGER_TYPE_MAP: Record<string, string> = {
  ON_LEAD_CREATION: 'lead.created',
  LEAD_REQUEST_STATUS_CHANGE: 'lead.status_changed',
  ON_MISSED_FOLLOWUP: 'followup.missed',
  DEAL_STAGE_CHANGED: 'deal.stage_changed',
  CALL_COMPLETED: 'call.completed',
};

export const TRIGGER_TYPE_TO_EVENT_MAP: Record<string, string> = Object.entries(
  EVENT_TO_TRIGGER_TYPE_MAP
).reduce((acc, [event, trigger]) => {
  acc[trigger] = event;
  return acc;
}, {} as Record<string, string>);

export const ALLOWED_TRIGGER_TYPES = [
  'lead.created',
  'lead.status_changed',
  'followup.missed',
  'deal.stage_changed',
  'call.completed',
] as const;

export const ALLOWED_NODE_TYPES = ['TRIGGER', 'CONDITION', 'ACTION', 'DELAY'] as const;
export const ALLOWED_ACTION_TYPES = [
  'WHATSAPP',
  'SEND_WHATSAPP_MESSAGE',
  'EMAIL',
  'SMS',
  'WEBHOOK',
  'ACTION_SELECT',
  'CREATE_TASK',
  'UPDATE_TASK',
  'CREATE_FOLLOWUP',
] as const;
export const ALLOWED_CONDITION_OPERATORS = ['EQUALS', 'NOT_EQUALS', 'GREATER_THAN', 'LESS_THAN', 'CONTAINS', 'IN'] as const;
export const ALLOWED_DELAY_UNITS = ['minutes', 'hours', 'days'] as const;

// =========================================================================
// Node Configuration Sub-Schemas
// =========================================================================

export const TriggerConfigSchema = z.object({
  event: z.string().optional(),
  description: z.string().optional(),
  filters: z.record(z.any()).optional(),
}).passthrough();

export const ConditionConfigSchema = z.object({
  field: z.string().min(1, 'Condition field is required'),
  operator: z.enum(ALLOWED_CONDITION_OPERATORS, {
    errorMap: () => ({ message: `Invalid condition operator. Allowed: ${ALLOWED_CONDITION_OPERATORS.join(', ')}` }),
  }),
  value: z.any(),
}).passthrough();

export const DelayConfigSchema = z.object({
  mode: z.enum(['Immediately', 'After Delay', 'Before Time']).default('Immediately'),
  delay: z.number().nonnegative('Delay must be a non-negative number').default(0),
  unit: z.enum(ALLOWED_DELAY_UNITS).default('minutes'),
}).passthrough();

export const ActionConfigSchema = z.object({
  actionType: z.enum(ALLOWED_ACTION_TYPES, {
    errorMap: () => ({ message: `Invalid action type. Allowed: ${ALLOWED_ACTION_TYPES.join(', ')}` }),
  }),
  template: z.string().optional(),
  recipient: z.string().optional(),
  recipients: z.string().optional(),
  isInternal: z.boolean().optional(),
  url: z.string().url().optional(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).optional(),
  headers: z.record(z.string()).optional(),
  payload: z.any().optional(),
  selected: z.string().optional(),
}).passthrough();

// =========================================================================
// Node & Edge Request Schemas
// =========================================================================

export const WorkflowNodeInputSchema = z.object({
  id: z.string().min(1, 'Node ID is required'),
  // Support both canonical uppercase nodeType and frontend lowercase type
  nodeType: z.string().optional(),
  type: z.string().optional(),
  title: z.string().optional(),
  config: z.record(z.any()).optional(),
  data: z.record(z.any()).optional(),
  positionX: z.number().optional(),
  positionY: z.number().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
}).refine(
  (data) => Boolean(data.nodeType || data.type),
  { message: 'Either nodeType or type must be specified', path: ['nodeType'] }
);

export const WorkflowConnectionInputSchema = z.object({
  id: z.string().optional(),
  // Canonical endpoint keys
  sourceNodeId: z.string().optional(),
  targetNodeId: z.string().optional(),
  // Frontend alias endpoint keys
  fromNodeId: z.string().optional(),
  toNodeId: z.string().optional(),
  // Logical DAG branch handle
  sourceHandle: z.string().nullable().optional(),
  // Physical canvas anchors (preserved separately per Decision 4)
  fromAnchor: z.string().nullable().optional(),
  toAnchor: z.string().nullable().optional(),
}).refine(
  (data) => Boolean((data.sourceNodeId || data.fromNodeId) && (data.targetNodeId || data.toNodeId)),
  { message: 'Connection must specify source/fromNodeId and target/toNodeId', path: ['sourceNodeId'] }
);

// =========================================================================
// Workflow CRUD Schemas
// =========================================================================

export const CreateWorkflowSchema = z.object({
  name: z.string().trim().min(1, 'Workflow name is required').max(255),
  description: z.string().trim().max(4000).optional().nullable(),
  triggerType: z.string().optional(),
  event: z.string().optional(),
  isActive: z.boolean().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  bulkWorkflow: z.boolean().default(false),
  nodes: z.array(WorkflowNodeInputSchema).optional().default([]),
  connections: z.array(WorkflowConnectionInputSchema).optional().default([]),
}).refine(
  (data) => Boolean(data.triggerType || data.event),
  { message: 'Either triggerType or event must be provided', path: ['triggerType'] }
);

export const UpdateWorkflowSchema = z.object({
  name: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(4000).optional().nullable(),
  triggerType: z.string().optional(),
  event: z.string().optional(),
  isActive: z.boolean().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  bulkWorkflow: z.boolean().optional(),
  nodes: z.array(WorkflowNodeInputSchema).optional(),
  connections: z.array(WorkflowConnectionInputSchema).optional(),
});

export const ListWorkflowsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  triggerType: z.string().optional(),
  event: z.string().optional(),
  search: z.string().optional(),
  bulkWorkflow: z.preprocess((val) => {
    if (val === 'true' || val === true) return true;
    if (val === 'false' || val === false) return false;
    return undefined;
  }, z.boolean().optional()),
});

export const PublishEventSchema = z.object({
  eventType: z.string().min(1, 'eventType is required'),
  payload: z.record(z.any()).default({}),
  idempotencyKey: z.string().optional(),
});

// =========================================================================
// Types
// =========================================================================

export type CreateWorkflowInput = z.infer<typeof CreateWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowSchema>;
export type ListWorkflowsQuery = z.infer<typeof ListWorkflowsQuerySchema>;
export type WorkflowNodeInput = z.infer<typeof WorkflowNodeInputSchema>;
export type WorkflowConnectionInput = z.infer<typeof WorkflowConnectionInputSchema>;
export type PublishEventInput = z.infer<typeof PublishEventSchema>;
