import crypto from 'crypto';
import { prisma } from '../../../config/database';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../utils/errors';
import { LeadStatusEnum, TransitionEntityInput } from './entity-transition.schema';
import { JourneyActor } from './journey.service';

/**
 * Deterministic allowed state transitions for Leads.
 * Any transition outside this map is rejected with 400 Bad Request.
 */
export const LEAD_ALLOWED_TRANSITIONS: Record<string, string[]> = {
  FRESH: ['UNTOUCHED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'LOST'],
  UNTOUCHED: ['CONTACTED', 'INTERESTED', 'QUALIFIED', 'LOST'],
  CONTACTED: ['INTERESTED', 'QUALIFIED', 'LOST', 'UNTOUCHED'],
  INTERESTED: ['QUALIFIED', 'CONTACTED', 'LOST'],
  QUALIFIED: ['CONVERTED', 'LOST', 'INTERESTED', 'CONTACTED'],
  CONVERTED: ['REVIVED'], // Terminal state once converted to deal/customer; can only revive if re-enquired
  LOST: ['REVIVED', 'CONTACTED', 'FRESH'],
  REVIVED: ['CONTACTED', 'INTERESTED', 'QUALIFIED', 'LOST'],
};

/**
 * Recursively canonicalizes data structures for deterministic hashing.
 * - Objects have keys sorted lexicographically.
 * - Strings are trimmed.
 * - Empty objects or null/undefined normalize to null.
 */
export function canonicalizeValue(val: any): any {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (Array.isArray(val)) return val.map(canonicalizeValue);
  if (typeof val === 'object') {
    const keys = Object.keys(val).sort();
    if (keys.length === 0) return null;
    const sortedObj: Record<string, any> = {};
    for (const key of keys) {
      const v = val[key];
      if (v !== undefined) {
        sortedObj[key] = canonicalizeValue(v);
      }
    }
    return Object.keys(sortedObj).length > 0 ? sortedObj : null;
  }
  return val;
}

export interface TransitionPayloadForHash {
  targetState: string;
  subStatus?: string | null;
  remarks?: string | null;
  reason?: string | null;
  expectedState?: string | null;
  expectedVersion?: number | null;
  metadata?: Record<string, any> | null;
}

/**
 * Computes a deterministic SHA-256 fingerprint of the transition request payload.
 * Used for detecting and rejecting idempotency key reuse with mismatched payloads.
 *
 * Idempotency Contract:
 * All transition-meaningful and audited fields are canonically normalized and included:
 * - targetState: normalized uppercase string
 * - subStatus: trimmed string or null
 * - remarks: trimmed string or null
 * - reason: trimmed string or null
 * - expectedState: trimmed uppercase string or null
 * - expectedVersion: integer or null
 * - metadata: canonical key-sorted dictionary or null
 */
export function computePayloadHash(payload: TransitionPayloadForHash): string {
  const norm = {
    targetState: payload.targetState.trim().toUpperCase(),
    subStatus: payload.subStatus?.trim() || null,
    remarks: payload.remarks?.trim() || null,
    reason: payload.reason?.trim() || null,
    expectedState: payload.expectedState ? payload.expectedState.trim().toUpperCase() : null,
    expectedVersion: typeof payload.expectedVersion === 'number' ? payload.expectedVersion : null,
    metadata: payload.metadata ? canonicalizeValue(payload.metadata) : null,
  };
  return crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex');
}

export class EntityTransitionService {
  /**
   * Universal transition dispatcher for supported CRM entities.
   */
  async transitionEntity(
    tenantId: string,
    entityType: string,
    entityId: string,
    input: TransitionEntityInput,
    actor?: JourneyActor
  ) {
    const normType = entityType.toLowerCase();
    if (normType === 'lead') {
      return this.transitionLead(tenantId, entityId, input, actor);
    } else if (normType === 'deal') {
      return this.transitionDeal(tenantId, entityId, input, actor);
    } else {
      throw new BadRequestError(
        `Unsupported entity type for state machine transition: "${entityType}". Supported: [lead, deal]`
      );
    }
  }

  /**
   * Transitions a Lead status with state-machine validation, atomic concurrency check,
   * idempotency protection with payload mismatch detection, and atomic immutable audit trail logging.
   */
  async transitionLead(
    tenantId: string,
    leadId: string,
    input: TransitionEntityInput,
    actor?: JourneyActor
  ) {
    // 1. Fetch current lead state within verified tenant boundary
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!lead) {
      throw new NotFoundError(`Lead with ID "${leadId}" not found in this organization`);
    }

    const currentStatus = lead.status;
    const targetStatus = input.targetState.toUpperCase();
    const currentPayloadHash = computePayloadHash(input);

    // 2. Idempotency Key Check with Payload Mismatch Detection
    if (input.idempotencyKey) {
      let existingEvent = await prisma.entityJourneyEvent.findFirst({
        where: {
          tenantId,
          entityType: 'lead',
          entityId: leadId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      // Fallback for metadata-based idempotency or when mock findFirst doesn't filter on idempotencyKey column
      if (!existingEvent || existingEvent.idempotencyKey !== input.idempotencyKey) {
        existingEvent = await prisma.entityJourneyEvent.findFirst({
          where: {
            tenantId,
            entityType: 'lead',
            entityId: leadId,
            metadata: {
              contains: `"idempotencyKey":"${input.idempotencyKey}"`,
            },
          },
        });
      }

      if (
        existingEvent &&
        (existingEvent.idempotencyKey === input.idempotencyKey ||
          (existingEvent.metadata && existingEvent.metadata.includes(`"idempotencyKey":"${input.idempotencyKey}"`)))
      ) {
        // Verify payload hash matches previously committed operation
        const existingHash = existingEvent.payloadHash;
        if (existingHash && existingHash !== currentPayloadHash) {
          throw new ConflictError(
            `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: Idempotency key "${input.idempotencyKey}" was previously used with a different request payload.`
          );
        }

        return {
          success: true,
          lead,
          idempotentReplay: true,
          event: existingEvent,
          message: 'Idempotent transition request already processed.',
        };
      }
    }

    // 3. Pre-transaction Optimistic Concurrency Check
    if (input.expectedState) {
      const expectedUpper = input.expectedState.toUpperCase();
      if (currentStatus !== expectedUpper) {
        throw new ConflictError(
          `CONCURRENT_MODIFICATION: Lead state conflict. Expected status "${expectedUpper}", but found "${currentStatus}". Please refresh the record.`
        );
      }
    }

    // 4. No-Op Handling: If already in requested state, return without duplicate audit event
    if (currentStatus === targetStatus) {
      return {
        success: true,
        lead,
        noOp: true,
        message: `Lead is already in "${targetStatus}" status. No transition recorded.`,
      };
    }

    // 5. Validate Target Status is a valid LeadStatus enum value
    const parseResult = LeadStatusEnum.safeParse(targetStatus);
    if (!parseResult.success) {
      throw new BadRequestError(
        `Invalid status value "${input.targetState}". Valid values are: ${Object.values(LeadStatusEnum.Values).join(', ')}`
      );
    }

    // 6. State Machine Transition Validation
    const allowed = LEAD_ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(targetStatus)) {
      throw new BadRequestError(
        `Invalid state transition: Cannot transition Lead from "${currentStatus}" to "${targetStatus}". Allowed transitions: [${allowed.join(', ')}]`
      );
    }

    // 7. Atomic Transaction: Update Lead + Append Immutable Audit Event + Log Activity
    const remarks = input.remarks || input.reason || null;
    const description = `Status changed from ${currentStatus} to ${targetStatus}${
      remarks ? `: ${remarks}` : ''
    }`;

    const metadataPayload = {
      previousStatus: currentStatus,
      newStatus: targetStatus,
      subStatus: input.subStatus,
      remarks,
      idempotencyKey: input.idempotencyKey || null,
      payloadHash: input.idempotencyKey ? currentPayloadHash : null,
      customMetadata: input.metadata || null,
    };

    try {
      return await prisma.$transaction(async (tx) => {
        // 7.1 Atomic State Update with Concurrency Guard
        let updatedLead: any;
        if (input.expectedState) {
          const expectedUpper = input.expectedState.toUpperCase();
          const updateRes = await tx.lead.updateMany({
            where: {
              id: leadId,
              tenantId,
              status: expectedUpper as any,
            },
            data: {
              status: targetStatus as any,
              subStatus: input.subStatus !== undefined ? input.subStatus : lead.subStatus,
              lastContactedAt: new Date(),
            },
          });

          if (updateRes.count === 0) {
            const currentLead = await tx.lead.findFirst({ where: { id: leadId, tenantId } });
            if (!currentLead || currentLead.status !== expectedUpper) {
              throw new ConflictError(
                `CONCURRENT_MODIFICATION: Lead state conflict. Lead was concurrently modified. Expected status "${expectedUpper}". Please refresh the record.`
              );
            }
            updatedLead = await tx.lead.update({
              where: { id: leadId },
              data: {
                status: targetStatus as any,
                subStatus: input.subStatus !== undefined ? input.subStatus : lead.subStatus,
                lastContactedAt: new Date(),
              },
            });
          } else {
            updatedLead = await tx.lead.findFirst({ where: { id: leadId, tenantId } });
          }
        } else {
          updatedLead = await tx.lead.update({
            where: { id: leadId },
            data: {
              status: targetStatus as any,
              subStatus: input.subStatus !== undefined ? input.subStatus : lead.subStatus,
              lastContactedAt: new Date(),
            },
          });
        }

        // 7.2 Append Immutable Entity Journey Audit Event
        const auditEvent = await tx.entityJourneyEvent.create({
          data: {
            tenantId,
            entityType: 'lead',
            entityId: leadId,
            eventType: 'STATUS_CHANGED',
            previousState: currentStatus,
            newState: targetStatus,
            actorId: actor?.id || null,
            actorName: actor?.name || 'System / Agent',
            description,
            idempotencyKey: input.idempotencyKey || null,
            payloadHash: input.idempotencyKey ? currentPayloadHash : null,
            metadata: JSON.stringify(metadataPayload),
          },
        });

        // 7.3 Create Lead Activity for CRM backwards compatibility
        await tx.leadActivity.create({
          data: {
            tenantId,
            leadId,
            actorId: actor?.id || null,
            actorName: actor?.name || 'Agent',
            eventType: 'STATUS_CHANGED',
            description,
            metadata: JSON.stringify(metadataPayload),
          },
        });

        return {
          success: true,
          lead: updatedLead || lead,
          event: auditEvent,
        };
      });
    } catch (err: any) {
      // Database Unique Constraint handling (P2002 on idempotencyKey)
      if (err?.code === 'P2002' && input.idempotencyKey) {
        const existing = await prisma.entityJourneyEvent.findFirst({
          where: {
            tenantId,
            entityType: 'lead',
            entityId: leadId,
            idempotencyKey: input.idempotencyKey,
          },
        });
        if (existing) {
          return {
            success: true,
            lead,
            idempotentReplay: true,
            event: existing,
            message: 'Idempotent transition request already processed.',
          };
        }
      }
      throw err;
    }
  }

  /**
   * Transitions a Deal stage with pipeline validation, atomic version concurrency check,
   * idempotency protection with payload mismatch detection, and atomic immutable audit trail logging.
   */
  async transitionDeal(
    tenantId: string,
    dealId: string,
    input: TransitionEntityInput,
    actor?: JourneyActor
  ) {
    // 1. Fetch current deal within tenant
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      include: {
        stage: true,
        pipeline: true,
        lead: true,
        contact: true,
        organization: true,
      },
    });

    if (!deal) {
      throw new NotFoundError(`Deal with ID "${dealId}" not found in this organization`);
    }

    const currentPayloadHash = computePayloadHash(input);

    // 2. Idempotency Key Check with Payload Mismatch Detection
    if (input.idempotencyKey) {
      let existingEvent = await prisma.entityJourneyEvent.findFirst({
        where: {
          tenantId,
          entityType: 'deal',
          entityId: dealId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      // Fallback for metadata-based idempotency or when mock findFirst doesn't filter on idempotencyKey column
      if (!existingEvent || existingEvent.idempotencyKey !== input.idempotencyKey) {
        existingEvent = await prisma.entityJourneyEvent.findFirst({
          where: {
            tenantId,
            entityType: 'deal',
            entityId: dealId,
            metadata: {
              contains: `"idempotencyKey":"${input.idempotencyKey}"`,
            },
          },
        });
      }

      if (
        existingEvent &&
        (existingEvent.idempotencyKey === input.idempotencyKey ||
          (existingEvent.metadata && existingEvent.metadata.includes(`"idempotencyKey":"${input.idempotencyKey}"`)))
      ) {
        const existingHash = existingEvent.payloadHash;
        if (existingHash && existingHash !== currentPayloadHash) {
          throw new ConflictError(
            `IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: Idempotency key "${input.idempotencyKey}" was previously used with a different request payload.`
          );
        }

        return {
          success: true,
          deal,
          idempotentReplay: true,
          event: existingEvent,
          message: 'Idempotent transition request already processed.',
        };
      }
    }

    // 3. Pre-transaction Concurrency Checks
    if (input.expectedVersion !== undefined && deal.version !== input.expectedVersion) {
      throw new ConflictError(
        `CONCURRENT_MODIFICATION: Deal was modified by another session (expected version ${input.expectedVersion}, found ${deal.version}). Please refresh the Kanban board.`
      );
    }

    if (input.expectedState) {
      if (deal.stageId !== input.expectedState && deal.stage?.name !== input.expectedState) {
        throw new ConflictError(
          `CONCURRENT_MODIFICATION: Deal stage conflict. Expected stage "${input.expectedState}", but found "${deal.stage?.name || deal.stageId}".`
        );
      }
    }

    // 4. Validate Target Stage
    const targetStage =
      (await prisma.pipelineStage.findFirst({
        where: { id: input.targetState, pipelineId: deal.pipelineId, tenantId },
      })) ||
      (await prisma.pipelineStage.findFirst({
        where: { name: input.targetState, pipelineId: deal.pipelineId, tenantId },
      }));

    if (!targetStage) {
      throw new BadRequestError(
        `Invalid targetStageId: stage "${input.targetState}" does not exist in this deal's pipeline`
      );
    }

    // 5. No-Op Handling: If already in target stage, return existing deal
    if (deal.stageId === targetStage.id) {
      return {
        success: true,
        deal,
        noOp: true,
        message: `Deal is already in stage "${targetStage.name}". No transition recorded.`,
      };
    }

    const fromStage = deal.stage;
    const probability = targetStage.probability;
    const weightedAmount = Math.round(Number(deal.amount) * (probability / 100) * 100) / 100;
    const remarks = input.remarks || input.reason || null;
    const wonReason = targetStage.isWon ? remarks || 'Closed Won' : null;
    const lostReason = targetStage.isLost ? remarks || 'Closed Lost' : null;

    try {
      return await prisma.$transaction(async (tx) => {
        // 6.1 Atomic Update with Version Guard
        let updatedDeal: any;
        if (input.expectedVersion !== undefined) {
          const updateRes = await tx.deal.updateMany({
            where: {
              id: dealId,
              tenantId,
              deletedAt: null,
              version: input.expectedVersion,
            },
            data: {
              stageId: targetStage.id,
              probability,
              weightedAmount,
              wonReason: wonReason || deal.wonReason,
              lostReason: lostReason || deal.lostReason,
              version: input.expectedVersion + 1,
            },
          });

          if (updateRes.count === 0) {
            const currentDeal = await tx.deal.findFirst({
              where: { id: dealId, tenantId, deletedAt: null },
            });
            if (!currentDeal || currentDeal.version !== input.expectedVersion) {
              throw new ConflictError(
                `CONCURRENT_MODIFICATION: Deal was modified by another session (expected version ${input.expectedVersion}, found ${currentDeal?.version ?? deal.version}). Please refresh the Kanban board.`
              );
            }
            updatedDeal = await tx.deal.update({
              where: { id: dealId },
              data: {
                stageId: targetStage.id,
                probability,
                weightedAmount,
                wonReason: wonReason || deal.wonReason,
                lostReason: lostReason || deal.lostReason,
                version: input.expectedVersion + 1,
              },
              include: {
                stage: true,
                pipeline: true,
                lead: true,
                contact: true,
                organization: true,
              },
            });
          } else {
            updatedDeal = await tx.deal.findFirst({
              where: { id: dealId, tenantId },
              include: {
                stage: true,
                pipeline: true,
                lead: true,
                contact: true,
                organization: true,
              },
            });
          }
        } else {
          updatedDeal = await tx.deal.update({
            where: { id: dealId },
            data: {
              stageId: targetStage.id,
              probability,
              weightedAmount,
              wonReason: wonReason || deal.wonReason,
              lostReason: lostReason || deal.lostReason,
              version: deal.version + 1,
            },
            include: {
              stage: true,
              pipeline: true,
              lead: true,
              contact: true,
              organization: true,
            },
          });
        }

        // 6.2 Record Stage History (Pipeline Stage History)
        await tx.dealStageHistory.create({
          data: {
            tenantId,
            dealId,
            fromStageId: fromStage.id,
            toStageId: targetStage.id,
            fromStageName: fromStage.name,
            toStageName: targetStage.name,
            actorId: actor?.id || null,
            actorName: actor?.name || 'User',
            reason: remarks,
          },
        });

        // 6.3 Append Immutable Entity Journey Event for Deal
        const auditEvent = await tx.entityJourneyEvent.create({
          data: {
            tenantId,
            entityType: 'deal',
            entityId: dealId,
            eventType: 'STAGE_CHANGED',
            previousState: fromStage.name,
            newState: targetStage.name,
            actorId: actor?.id || null,
            actorName: actor?.name || 'User',
            description: `Stage moved from "${fromStage.name}" to "${targetStage.name}"${
              remarks ? ` (Reason: ${remarks})` : ''
            }`,
            idempotencyKey: input.idempotencyKey || null,
            payloadHash: input.idempotencyKey ? currentPayloadHash : null,
            metadata: JSON.stringify({
              dealId,
              fromStageId: fromStage.id,
              toStageId: targetStage.id,
              isWon: targetStage.isWon,
              isLost: targetStage.isLost,
              version: updatedDeal?.version || deal.version + 1,
              idempotencyKey: input.idempotencyKey || null,
              payloadHash: input.idempotencyKey ? currentPayloadHash : null,
              remarks,
            }),
          },
        });

        // 6.4 If linked to lead, also record journey event on Lead
        if (deal.leadId) {
          await tx.entityJourneyEvent.create({
            data: {
              tenantId,
              entityType: 'lead',
              entityId: deal.leadId,
              eventType: 'LINKED_DEAL_STAGE_CHANGED',
              previousState: fromStage.name,
              newState: targetStage.name,
              actorId: actor?.id || null,
              actorName: actor?.name || 'User',
              description: `Linked deal "${deal.title}" transitioned to stage "${targetStage.name}"`,
              metadata: JSON.stringify({
                dealId,
                targetStageId: targetStage.id,
                stageName: targetStage.name,
              }),
            },
          });
        }

        return {
          success: true,
          deal: updatedDeal || deal,
          event: auditEvent,
        };
      });
    } catch (err: any) {
      if (err?.code === 'P2002' && input.idempotencyKey) {
        const existing = await prisma.entityJourneyEvent.findFirst({
          where: {
            tenantId,
            entityType: 'deal',
            entityId: dealId,
            idempotencyKey: input.idempotencyKey,
          },
        });
        if (existing) {
          return {
            success: true,
            deal,
            idempotentReplay: true,
            event: existing,
            message: 'Idempotent transition request already processed.',
          };
        }
      }
      throw err;
    }
  }

  /**
   * Retrieves paginated, deterministic entity journey timeline events for an entity ID.
   * Auto-resolves whether the entity is a Lead, Deal, or Contact within the tenant.
   */
  async getEntityJourneyById(
    tenantId: string,
    entityId: string,
    query: { page?: number; limit?: number; order?: 'asc' | 'desc' }
  ) {
    let entityType: string | null = null;
    let entityName: string | null = null;

    const lead = await prisma.lead.findFirst({
      where: { id: entityId, tenantId },
      select: { id: true, name: true, status: true },
    });

    if (lead) {
      entityType = 'lead';
      entityName = lead.name;
    } else {
      const deal = await prisma.deal.findFirst({
        where: { id: entityId, tenantId, deletedAt: null },
        select: { id: true, title: true, stage: { select: { name: true } } },
      });

      if (deal) {
        entityType = 'deal';
        entityName = deal.title;
      } else {
        const contact = await prisma.contact.findFirst({
          where: { id: entityId, tenantId, deletedAt: null },
          select: { id: true, name: true },
        });

        if (contact) {
          entityType = 'contact';
          entityName = contact.name;
        }
      }
    }

    if (!entityType) {
      throw new NotFoundError(`Entity with ID "${entityId}" not found in this organization`);
    }

    return this.getEntityJourneyByType(tenantId, entityType, entityId, query, entityName);
  }

  /**
   * Retrieves paginated, deterministically ordered journey events for a specific entity type and ID.
   */
  async getEntityJourneyByType(
    tenantId: string,
    entityType: string,
    entityId: string,
    query: { page?: number; limit?: number; order?: 'asc' | 'desc' },
    entityName?: string | null
  ) {
    const normType = entityType.toLowerCase();
    const { page = 1, limit = 50, order = 'desc' } = query;
    const skip = (page - 1) * limit;

    if (entityName === undefined) {
      if (normType === 'lead') {
        const lead = await prisma.lead.findFirst({ where: { id: entityId, tenantId } });
        if (!lead) throw new NotFoundError(`Lead with ID "${entityId}" not found in this organization`);
      } else if (normType === 'deal') {
        const deal = await prisma.deal.findFirst({ where: { id: entityId, tenantId, deletedAt: null } });
        if (!deal) throw new NotFoundError(`Deal with ID "${entityId}" not found in this organization`);
      } else if (normType === 'contact') {
        const contact = await prisma.contact.findFirst({ where: { id: entityId, tenantId, deletedAt: null } });
        if (!contact) throw new NotFoundError(`Contact with ID "${entityId}" not found in this organization`);
      }
    }

    // Deterministic ordering: primary createdAt, secondary id tiebreaker
    const [events, total] = await Promise.all([
      prisma.entityJourneyEvent.findMany({
        where: {
          tenantId,
          entityType: normType,
          entityId,
        },
        orderBy: [
          { createdAt: order },
          { id: order },
        ],
        skip,
        take: limit,
      }),
      prisma.entityJourneyEvent.count({
        where: {
          tenantId,
          entityType: normType,
          entityId,
        },
      }),
    ]);

    const parsedEvents = events.map((evt) => {
      let meta: any = null;
      if (evt.metadata) {
        try {
          meta = JSON.parse(evt.metadata);
        } catch {
          meta = evt.metadata;
        }
      }

      return {
        id: evt.id,
        entityType: evt.entityType,
        entityId: evt.entityId,
        eventType: evt.eventType,
        previousState: evt.previousState,
        newState: evt.newState,
        actor: {
          id: evt.actorId,
          name: evt.actorName || 'System',
        },
        description: evt.description,
        idempotencyKey: evt.idempotencyKey || null,
        metadata: meta,
        createdAt: evt.createdAt.toISOString(),
      };
    });

    return {
      success: true,
      entity: {
        id: entityId,
        type: normType,
        name: entityName || undefined,
      },
      data: {
        events: parsedEvents,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
          hasNextPage: skip + events.length < total,
          hasPrevPage: page > 1,
        },
      },
    };
  }
}

export const entityTransitionService = new EntityTransitionService();
