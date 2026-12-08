import { ValidationError } from '../../utils/errors';
import {
  EVENT_TO_TRIGGER_TYPE_MAP,
  TRIGGER_TYPE_TO_EVENT_MAP,
  ALLOWED_TRIGGER_TYPES,
  ALLOWED_ACTION_TYPES,
  TriggerConfigSchema,
  ConditionConfigSchema,
  DelayConfigSchema,
  ActionConfigSchema,
  WorkflowNodeInput,
  WorkflowConnectionInput,
} from './automation.schema';
import { ValidatedNode, ValidatedConnection } from './dag-validator.service';

export class AutomationAdapter {
  /**
   * Resolves triggerType from canonical triggerType or legacy/frontend event name.
   */
  public resolveTriggerType(input: { triggerType?: string; event?: string }): string {
    if (input.triggerType) {
      const match = ALLOWED_TRIGGER_TYPES.find(
        (t) => t.toLowerCase() === input.triggerType!.toLowerCase()
      );
      if (match) return match;
    }

    if (input.event) {
      const mapped = EVENT_TO_TRIGGER_TYPE_MAP[input.event];
      if (mapped) return mapped;
    }

    throw new ValidationError(
      `Invalid triggerType or event. Allowed trigger types: [${ALLOWED_TRIGGER_TYPES.join(', ')}]. Allowed events: [${Object.keys(EVENT_TO_TRIGGER_TYPE_MAP).join(', ')}]`,
      { triggerType: input.triggerType, event: input.event },
      'INVALID_TRIGGER_TYPE'
    );
  }

  /**
   * Adapts a raw node input (whether frontend or backend format) into a validated canonical node.
   * Maps specific frontend subtypes (whatsapp, email, sms, webhook) to ACTION with explicit actionType in config.
   */
  public adaptNode(raw: WorkflowNodeInput): ValidatedNode {
    const rawType = (raw.nodeType || raw.type || '').trim();
    if (!rawType) {
      throw new ValidationError(`Node "${raw.id}" is missing nodeType/type.`, null, 'INVALID_NODE_TYPE');
    }

    const lower = rawType.toLowerCase();
    let canonicalType: 'TRIGGER' | 'CONDITION' | 'ACTION' | 'DELAY';
    let actionType: string | undefined;

    if (lower === 'trigger') {
      canonicalType = 'TRIGGER';
    } else if (lower === 'condition') {
      canonicalType = 'CONDITION';
    } else if (lower === 'timing' || lower === 'delay') {
      canonicalType = 'DELAY';
    } else if (['whatsapp', 'email', 'sms', 'webhook', 'action-select', 'action'].includes(lower)) {
      canonicalType = 'ACTION';
      if (lower === 'whatsapp') actionType = 'WHATSAPP';
      else if (lower === 'email') actionType = 'EMAIL';
      else if (lower === 'sms') actionType = 'SMS';
      else if (lower === 'webhook') actionType = 'WEBHOOK';
      else if (lower === 'action-select') actionType = 'ACTION_SELECT';
    } else {
      throw new ValidationError(
        `Unsupported node type "${rawType}" for node "${raw.id}". Allowed: TRIGGER, CONDITION, ACTION, DELAY.`,
        { nodeId: raw.id, rawType },
        'UNSUPPORTED_NODE_TYPE'
      );
    }

    // Merge data & config dictionaries
    const rawConfig = { ...(raw.data || {}), ...(raw.config || {}) };
    if (raw.title && !rawConfig.title) {
      rawConfig.title = raw.title;
    }

    let validatedConfig: Record<string, any>;

    switch (canonicalType) {
      case 'TRIGGER': {
        const parsed = TriggerConfigSchema.safeParse(rawConfig);
        if (!parsed.success) {
          throw new ValidationError(
            `Invalid TRIGGER node configuration for node "${raw.id}": ${parsed.error.message}`,
            parsed.error.flatten(),
            'INVALID_NODE_CONFIG'
          );
        }
        validatedConfig = parsed.data;
        break;
      }
      case 'CONDITION': {
        const parsed = ConditionConfigSchema.safeParse(rawConfig);
        if (!parsed.success) {
          throw new ValidationError(
            `Invalid CONDITION node configuration for node "${raw.id}": ${parsed.error.message}`,
            parsed.error.flatten(),
            'INVALID_NODE_CONFIG'
          );
        }
        validatedConfig = parsed.data;
        break;
      }
      case 'DELAY': {
        const parsed = DelayConfigSchema.safeParse(rawConfig);
        if (!parsed.success) {
          throw new ValidationError(
            `Invalid DELAY node configuration for node "${raw.id}": ${parsed.error.message}`,
            parsed.error.flatten(),
            'INVALID_NODE_CONFIG'
          );
        }
        validatedConfig = parsed.data;
        break;
      }
      case 'ACTION': {
        // Resolve actionType if not already established from subtype
        if (!actionType) {
          if (rawConfig.actionType) {
            actionType = String(rawConfig.actionType).toUpperCase();
          } else if (rawConfig.selected) {
            const selLower = String(rawConfig.selected).toLowerCase();
            if (selLower === 'whatsapp') actionType = 'WHATSAPP';
            else if (selLower === 'email') actionType = 'EMAIL';
            else if (selLower === 'sms') actionType = 'SMS';
            else if (selLower === 'webhook') actionType = 'WEBHOOK';
            else actionType = 'ACTION_SELECT';
          }
        }

        if (!actionType || !ALLOWED_ACTION_TYPES.includes(actionType as any)) {
          throw new ValidationError(
            `ACTION node "${raw.id}" must specify a valid actionType in config. Allowed: [${ALLOWED_ACTION_TYPES.join(', ')}].`,
            { nodeId: raw.id, actionType },
            'INVALID_ACTION_TYPE'
          );
        }

        const configWithAction = { ...rawConfig, actionType };
        const parsed = ActionConfigSchema.safeParse(configWithAction);
        if (!parsed.success) {
          throw new ValidationError(
            `Invalid ACTION node configuration for node "${raw.id}": ${parsed.error.message}`,
            parsed.error.flatten(),
            'INVALID_NODE_CONFIG'
          );
        }
        validatedConfig = parsed.data;
        break;
      }
    }

    const positionX = raw.positionX ?? raw.x ?? 0;
    const positionY = raw.positionY ?? raw.y ?? 0;

    return {
      id: raw.id,
      nodeType: canonicalType,
      config: validatedConfig,
      positionX,
      positionY,
    };
  }

  /**
   * Adapts a connection input.
   * Strictly preserves physical canvas anchors (fromAnchor/toAnchor) separately from
   * logical DAG branch handles (sourceHandle) per Decision 4.
   */
  public adaptConnection(raw: WorkflowConnectionInput): ValidatedConnection {
    const sourceNodeId = raw.sourceNodeId || raw.fromNodeId;
    const targetNodeId = raw.targetNodeId || raw.toNodeId;

    if (!sourceNodeId || !targetNodeId) {
      throw new ValidationError(
        'Connection must define sourceNodeId/fromNodeId and targetNodeId/toNodeId.',
        { connection: raw },
        'INVALID_EDGE_ENDPOINT'
      );
    }

    return {
      id: raw.id,
      sourceNodeId,
      targetNodeId,
      sourceHandle: raw.sourceHandle ?? null,
      fromAnchor: raw.fromAnchor ?? null,
      toAnchor: raw.toAnchor ?? null,
    };
  }

  /**
   * Converts a persisted workflow entity into the dual-compatible API response format.
   */
  public toResponse(workflow: any): Record<string, any> {
    const nodes = (workflow.nodes || []).map((node: any) => ({
      id: node.id,
      workflowId: node.workflowId,
      tenantId: node.tenantId,
      nodeType: node.nodeType,
      type: node.nodeType.toLowerCase(),
      title: node.config?.title || (node.config?.actionType ? `${node.nodeType}: ${node.config.actionType}` : node.nodeType),
      positionX: node.positionX,
      positionY: node.positionY,
      x: node.positionX,
      y: node.positionY,
      config: node.config,
      data: node.config,
      createdAt: node.createdAt,
      updatedAt: node.updatedAt,
    }));

    const connections = (workflow.connections || []).map((conn: any) => ({
      id: conn.id,
      workflowId: conn.workflowId,
      tenantId: conn.tenantId,
      sourceNodeId: conn.sourceNodeId,
      targetNodeId: conn.targetNodeId,
      fromNodeId: conn.sourceNodeId,
      toNodeId: conn.targetNodeId,
      sourceHandle: conn.sourceHandle,
      fromAnchor: conn.fromAnchor,
      toAnchor: conn.toAnchor,
      createdAt: conn.createdAt,
      updatedAt: conn.updatedAt,
    }));

    return {
      id: workflow.id,
      tenantId: workflow.tenantId,
      name: workflow.name,
      description: workflow.description || '',
      triggerType: workflow.triggerType,
      event: TRIGGER_TYPE_TO_EVENT_MAP[workflow.triggerType] || workflow.triggerType,
      isActive: workflow.isActive,
      status: workflow.isActive ? 'Active' : 'Inactive',
      version: workflow.version,
      bulkWorkflow: workflow.bulkWorkflow ?? false,
      deletedAt: workflow.deletedAt,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
      nodes,
      connections,
    };
  }
}

export const automationAdapter = new AutomationAdapter();
