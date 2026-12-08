import { z } from 'zod';
import { prisma } from '../../../config/database';
import { ALLOWED_ACTION_TYPES } from '../automation.schema';
import { whatsAppService } from '../../whatsapp/whatsapp.service';
import { whatsAppMetaClient } from '../../whatsapp/whatsapp-meta.client';
import { urlSecurityValidator } from '../../knowledge/crawler/url-validator';

export interface ActionResult {
  success: boolean;
  result?: any;
  failureCode?: string;
  failureMessage?: string;
}

export interface ActionExecutionContext {
  tenantId?: string;
  executionId?: string;
  nodeId?: string;
  idempotencyKey?: string;
}

const CreateTaskPayloadSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW', 'High', 'Medium', 'Low', 'Normal']).optional().default('MEDIUM'),
  dueDate: z.coerce.date().optional(),
  assignedUserId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
});

const UpdateTaskPayloadSchema = z.object({
  taskId: z.string().min(1, 'taskId is required'),
  status: z.string().optional(),
  priority: z.string().optional(),
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
});

const CreateFollowUpPayloadSchema = z.object({
  title: z.string().max(255).optional(),
  type: z.enum(['CALL', 'EMAIL', 'MEETING', 'WALKIN']).optional().default('CALL'),
  scheduledAt: z.coerce.date().optional(),
  notes: z.string().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.string().optional(),
  assignedUserId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
});

const WhatsAppPayloadSchema = z.object({
  conversationId: z.string().optional(),
  toPhone: z.string().optional(),
  phoneNumberId: z.string().optional(),
  text: z.string().optional(),
  templateName: z.string().optional(),
  type: z.enum(['TEXT', 'TEMPLATE']).optional().default('TEXT'),
});

const WebhookPayloadSchema = z.object({
  url: z.string().url('Valid webhook URL is required'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH']).optional().default('POST'),
  headers: z.record(z.string()).optional(),
  payload: z.any().optional(),
});

export class ActionDispatcher {
  private readonly completedIdempotencyKeys = new Set<string>();

  /**
   * Dispatches workflow actions with Zod validation, tenant isolation,
   * DB persistence, idempotency, and fail-closed behavior for unconfigured providers.
   */
  public async dispatchAction(
    actionType: string,
    config: Record<string, any>,
    contextPayload: Record<string, any>,
    executionContext?: ActionExecutionContext
  ): Promise<ActionResult> {
    const normalizedType = actionType?.toUpperCase();

    if (!ALLOWED_ACTION_TYPES.includes(normalizedType as any)) {
      return {
        success: false,
        failureCode: 'UNSUPPORTED_ACTION_TYPE',
        failureMessage: `Action type "${actionType}" is not supported by the workflow execution runtime.`,
      };
    }

    const tenantId = executionContext?.tenantId || contextPayload?.tenantId;
    const idempotencyKey =
      executionContext?.idempotencyKey ||
      (executionContext?.executionId && executionContext?.nodeId
        ? `wf:${executionContext.executionId}:${executionContext.nodeId}`
        : undefined);

    if (idempotencyKey && this.completedIdempotencyKeys.has(idempotencyKey)) {
      return {
        success: true,
        result: { duplicate: true, idempotent: true, idempotencyKey, action: normalizedType },
      };
    }

    switch (normalizedType) {
      case 'CREATE_TASK': {
        if (!tenantId) {
          return {
            success: false,
            failureCode: 'TENANT_CONTEXT_MISSING',
            failureMessage: 'Tenant ID is required to persist CREATE_TASK action.',
          };
        }

        const parsed = CreateTaskPayloadSchema.safeParse({
          title:
            config?.title ||
            config?.payload?.title ||
            `Automation Task: ${contextPayload?.event || 'Triggered'}`,
          description: config?.description || config?.payload?.description,
          priority: config?.priority || config?.payload?.priority || 'MEDIUM',
          dueDate: config?.dueDate || config?.payload?.dueDate || new Date(Date.now() + 24 * 60 * 60 * 1000),
          assignedUserId: config?.assignedUserId || config?.assignedTo || undefined,
          leadId: config?.leadId || contextPayload?.leadId,
          contactId: config?.contactId || contextPayload?.contactId,
          organizationId: config?.organizationId || contextPayload?.organizationId,
          dealId: config?.dealId || contextPayload?.dealId,
        });

        if (!parsed.success) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: `Invalid CREATE_TASK payload: ${parsed.error.message}`,
          };
        }

        const prioUpper = parsed.data.priority.toUpperCase();
        const mappedPriority = prioUpper === 'HIGH' ? 'HIGH' : prioUpper === 'LOW' ? 'LOW' : 'MEDIUM';

        // DB-level idempotency check via AuditLog if idempotencyKey provided
        if (idempotencyKey && prisma.auditLog?.findFirst) {
          const priorAudit = await prisma.auditLog
            .findFirst({
              where: {
                tenantId,
                action: 'AUTOMATION_CREATE_TASK',
                details: { contains: idempotencyKey },
              },
            })
            .catch(() => null);
          if (priorAudit) {
            this.completedIdempotencyKeys.add(idempotencyKey);
            return {
              success: true,
              result: { duplicate: true, idempotent: true, taskId: priorAudit.resourceId, idempotencyKey },
            };
          }
        }

        const task = await prisma.task.create({
          data: {
            tenantId,
            taskNumber: `TSK-${Date.now().toString().slice(-6)}`,
            title: parsed.data.title,
            description: parsed.data.description || null,
            priority: mappedPriority as any,
            status: 'NOT_STARTED',
            dueDate: parsed.data.dueDate || new Date(Date.now() + 24 * 60 * 60 * 1000),
            assignedUserId: parsed.data.assignedUserId || null,
            leadId: parsed.data.leadId || null,
            contactId: parsed.data.contactId || null,
            organizationId: parsed.data.organizationId || null,
            dealId: parsed.data.dealId || null,
          },
        });

        await prisma.auditLog
          ?.create?.({
            data: {
              tenantId,
              userId: null,
              action: 'AUTOMATION_CREATE_TASK',
              resource: 'TASK',
              resourceId: task.id,
              details: JSON.stringify({ idempotencyKey: idempotencyKey || null, title: task.title }),
            },
          })
          .catch(() => {});

        if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);

        return {
          success: true,
          result: {
            action: 'CREATE_TASK',
            taskId: task.id,
            title: task.title,
            priority: task.priority,
            status: task.status,
            executedAt: new Date().toISOString(),
          },
        };
      }

      case 'UPDATE_TASK': {
        if (!tenantId) {
          return {
            success: false,
            failureCode: 'TENANT_CONTEXT_MISSING',
            failureMessage: 'Tenant ID is required to update a task.',
          };
        }
        const parsed = UpdateTaskPayloadSchema.safeParse(config?.payload || config);
        if (!parsed.success) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: `Invalid UPDATE_TASK payload: ${parsed.error.message}`,
          };
        }
        const updated = await prisma.task.updateMany({
          where: { id: parsed.data.taskId, tenantId },
          data: {
            ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
            ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
            ...(parsed.data.status !== undefined ? { status: parsed.data.status as any } : {}),
            ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority as any } : {}),
          },
        });
        if (updated.count === 0) {
          return {
            success: false,
            failureCode: 'NOT_FOUND',
            failureMessage: `Task ${parsed.data.taskId} not found in tenant scope`,
          };
        }
        if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);
        return {
          success: true,
          result: { action: 'UPDATE_TASK', taskId: parsed.data.taskId, updatedCount: updated.count },
        };
      }

      case 'CREATE_FOLLOWUP': {
        if (!tenantId) {
          return {
            success: false,
            failureCode: 'TENANT_CONTEXT_MISSING',
            failureMessage: 'Tenant ID is required to create a follow-up.',
          };
        }
        const parsed = CreateFollowUpPayloadSchema.safeParse({
          ...(config?.payload || config),
          leadId: config?.leadId || contextPayload?.leadId,
          contactId: config?.contactId || contextPayload?.contactId,
        });
        if (!parsed.success) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: `Invalid CREATE_FOLLOWUP payload: ${parsed.error.message}`,
          };
        }
        const followUp = await prisma.followUp.create({
          data: {
            tenantId,
            title: parsed.data.title || 'Automation Follow-up',
            type: parsed.data.type as any,
            status: 'PLANNED',
            scheduledAt: parsed.data.scheduledAt || new Date(Date.now() + 24 * 60 * 60 * 1000),
            notes: parsed.data.notes || null,
            assignedUserId: parsed.data.assignedUserId || null,
            leadId: parsed.data.leadId || null,
            contactId: parsed.data.contactId || null,
          },
        });
        if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);
        return {
          success: true,
          result: { action: 'CREATE_FOLLOWUP', followUpId: followUp.id, status: followUp.status },
        };
      }

      case 'SEND_WHATSAPP_MESSAGE':
      case 'WHATSAPP': {
        if (!tenantId) {
          return {
            success: false,
            failureCode: 'TENANT_CONTEXT_MISSING',
            failureMessage: 'Tenant ID is required to dispatch WhatsApp message.',
          };
        }
        const parsed = WhatsAppPayloadSchema.safeParse({
          conversationId: config?.conversationId || contextPayload?.conversationId,
          toPhone: config?.recipient || config?.toPhone || contextPayload?.customerPhone || contextPayload?.phone,
          phoneNumberId: config?.phoneNumberId || contextPayload?.phoneNumberId,
          text: config?.template || config?.text || config?.payload?.text,
          templateName: config?.templateName || config?.payload?.templateName,
          type: config?.templateName ? 'TEMPLATE' : 'TEXT',
        });
        if (!parsed.success) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: `Invalid WhatsApp payload: ${parsed.error.message}`,
          };
        }

        if (parsed.data.conversationId) {
          const sendRes = await whatsAppService.sendMessage(tenantId, parsed.data.conversationId, {
            type: parsed.data.type,
            text: parsed.data.text || '',
            templateName: parsed.data.templateName,
          });
          if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);
          return {
            success: true,
            result: {
              action: normalizedType,
              messageId: sendRes.message.id,
              status: sendRes.message.status,
            },
          };
        }

        if (!parsed.data.toPhone) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: 'Either conversationId or recipient phone number is required for WhatsApp action.',
          };
        }

        const metaRes = await whatsAppMetaClient.sendMessage({
          tenantId,
          phoneNumberId: parsed.data.phoneNumberId || '',
          toPhone: parsed.data.toPhone,
          type: parsed.data.type,
          text: parsed.data.text,
          templateName: parsed.data.templateName,
        });

        if (!metaRes.sent) {
          return {
            success: false,
            failureCode: metaRes.configured ? 'META_API_ERROR' : 'ACTION_NOT_CONFIGURED',
            failureMessage: metaRes.error || 'WhatsApp Meta delivery failed or Vault credentials missing.',
          };
        }

        if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);
        return {
          success: true,
          result: { action: normalizedType, providerMessageId: metaRes.providerMessageId, status: 'SENT' },
        };
      }

      case 'WEBHOOK': {
        const parsed = WebhookPayloadSchema.safeParse(config);
        if (!parsed.success) {
          return {
            success: false,
            failureCode: 'VALIDATION_ERROR',
            failureMessage: `Invalid WEBHOOK config: ${parsed.error.message}`,
          };
        }
        try {
          await urlSecurityValidator.validateUrl(parsed.data.url);
        } catch (ssrfErr: any) {
          return {
            success: false,
            failureCode: 'SSRF_BLOCKED',
            failureMessage: ssrfErr?.message || 'Webhook target host is blocked by SSRF policy.',
          };
        }
        const res = await fetch(parsed.data.url, {
          method: parsed.data.method,
          headers: {
            'Content-Type': 'application/json',
            ...(parsed.data.headers || {}),
          },
          body: parsed.data.method === 'GET' ? undefined : JSON.stringify(parsed.data.payload ?? contextPayload),
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          return {
            success: false,
            failureCode: 'WEBHOOK_HTTP_ERROR',
            failureMessage: `Webhook returned HTTP ${res.status}`,
          };
        }
        if (idempotencyKey) this.completedIdempotencyKeys.add(idempotencyKey);
        return {
          success: true,
          result: { action: 'WEBHOOK', statusCode: res.status },
        };
      }

      case 'EMAIL':
      case 'SMS':
      case 'ACTION_SELECT': {
        return {
          success: false,
          failureCode: 'ACTION_NOT_CONFIGURED',
          failureMessage: `External action "${normalizedType}" provider is not configured.`,
        };
      }

      default:
        return {
          success: false,
          failureCode: 'UNSUPPORTED_ACTION_TYPE',
          failureMessage: `Unknown action type "${actionType}"`,
        };
    }
  }
}

export const actionDispatcher = new ActionDispatcher();
