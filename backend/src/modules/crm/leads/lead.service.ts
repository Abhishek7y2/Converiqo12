import { prisma } from '../../../config/database';
import { normalizeEmail, normalizePhone } from './lead.normalization';
import { calculateLeadScore } from './lead.scoring';
import { CreateLeadInput, QueryLeadsInput, LeadStatus } from './lead.schema';
import { NotFoundError, ConflictError, ValidationError } from '../../../utils/errors';
import { entityTransitionService } from '../journey/entity-transition.service';
import { crmEventBus } from '../events/crm-event-bus';
import { crmOutboxService } from '../events/crm-outbox.service';

export class LeadService {
  /**
   * Search, filter, and paginate leads strictly within tenant boundary.
   */
  async listLeads(tenantId: string, query: QueryLeadsInput) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    // 1. Build dynamic where filter
    const where: any = {
      tenantId, // Mandatory multi-tenant isolation
    };

    // Quick Tab filter (TOTAL, FRESH, RE-ENQUIRED)
    if (query.quickTab === 'FRESH') {
      where.status = 'FRESH';
    } else if (query.quickTab === 'RE-ENQUIRED') {
      where.reEnquiredCount = { gt: 0 };
    }

    // Status Filter
    if (query.status && query.status !== 'All') {
      where.status = query.status;
    }

    // Source Filter
    if (query.source && query.source !== 'All') {
      where.source = query.source;
    }

    // Assigned Agent Filter
    if (query.assignedAgentId && query.assignedAgentId !== 'All') {
      where.assignedAgentId = query.assignedAgentId;
    }

    // Score Filter: Hot (70+), Warm (40-69), Cold (<40)
    if (query.scoreFilter && query.scoreFilter !== 'All') {
      if (query.scoreFilter === 'Hot') {
        where.leadScore = { gte: 70 };
      } else if (query.scoreFilter === 'Warm') {
        where.leadScore = { gte: 40, lt: 70 };
      } else if (query.scoreFilter === 'Cold') {
        where.leadScore = { lt: 40 };
      }
    }

    // Search query over explicitly approved fields
    if (query.q && query.q.trim().length > 0) {
      const q = query.q.trim();
      const field = query.searchField || 'All';

      if (field === 'Name') {
        where.name = { contains: q, mode: 'insensitive' };
      } else if (field === 'Phone') {
        where.phone = { contains: q };
      } else if (field === 'Email') {
        where.email = { contains: q, mode: 'insensitive' };
      } else if (field === 'Lead ID') {
        where.id = q;
      } else {
        // Search across Name, Email, Phone, Company
        where.OR = [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { companyName: { contains: q, mode: 'insensitive' } },
        ];
      }
    }

    // 2. Build stable sort order
    let orderBy: any = { createdAt: 'desc' };
    if (query.sortBy === 'Oldest') {
      orderBy = { createdAt: 'asc' };
    } else if (query.sortBy === 'Score') {
      orderBy = { leadScore: query.sortOrder === 'asc' ? 'asc' : 'desc' };
    } else if (query.sortBy === 'Name') {
      orderBy = { name: query.sortOrder === 'desc' ? 'desc' : 'asc' };
    }

    // 3. Execute count and paginated query in parallel
    const [totalCount, items] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          assignedAgent: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return {
      success: true,
      items,
      pagination: {
        page,
        limit,
        pageSize: limit,
        totalCount,
        totalItems: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get single lead by ID, verifying tenant scope
   */
  async getLeadById(tenantId: string, leadId: string) {
    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        tenantId, // Strict tenant boundary
      },
      include: {
        assignedAgent: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!lead) {
      throw new NotFoundError(`Lead with ID ${leadId} not found in this organization`);
    }

    return {
      success: true,
      lead,
    };
  }

  /**
   * Create new lead with duplicate detection, deterministic scoring & activity history in an atomic transaction.
   */
  async createLead(
    tenantId: string,
    input: CreateLeadInput,
    actor?: { id?: string; name?: string }
  ) {
    const normEmail = normalizeEmail(input.email);
    const normPhone = normalizePhone(input.phone);

    if (!normEmail && !normPhone) {
      throw new ValidationError('At least one valid contact method (email or phone) is required');
    }

    // 1. Duplicate Detection Check within the verified Tenant
    const duplicateConditions: any[] = [];
    if (normPhone) duplicateConditions.push({ normalizedPhone: normPhone });
    if (normEmail) duplicateConditions.push({ normalizedEmail: normEmail });

    const existingDuplicate = await prisma.lead.findFirst({
      where: {
        tenantId,
        OR: duplicateConditions,
      },
    });

    if (existingDuplicate) {
      // If policy is reject, return 409 Conflict
      if (input.policy === 'reject') {
        throw new ConflictError(
          `A lead with matching phone (${input.phone || ''}) or email (${input.email || ''}) already exists in this tenant`
        );
      }

      // Re-enquire Policy: Increment count, update status to REVIVED, record activity (non-destructive)
      const updated = await prisma.$transaction(async (tx) => {
        const lead = await tx.lead.update({
          where: { id: existingDuplicate.id },
          data: {
            reEnquiredCount: { increment: 1 },
            status: 'REVIVED',
            lastContactedAt: new Date(),
          },
        });

        await tx.leadActivity.create({
          data: {
            tenantId,
            leadId: existingDuplicate.id,
            actorId: actor?.id,
            actorName: actor?.name || 'Inbound Webhook',
            eventType: 'LEAD_RE_ENQUIRED',
            description: `Lead re-enquired via ${input.source || 'Inbound'}. Total inquiries: ${lead.reEnquiredCount}`,
            metadata: JSON.stringify({
              previousStatus: existingDuplicate.status,
              reEnquiredAt: new Date().toISOString(),
              source: input.source,
            }),
          },
        });

        return lead;
      });

      return {
        success: true,
        isDuplicate: true,
        lead: updated,
        message: 'Existing lead matched and recorded as re-enquiry',
      };
    }

    // 2. Deterministic 0-100 Lead Scoring
    const scoringResult = calculateLeadScore({
      phone: normPhone,
      email: normEmail,
      companyName: input.companyName,
      source: input.source,
    });

    const derivedFullName =
      input.name ||
      `${input.firstName} ${input.lastName || ''}`.trim();

    // 3. Atomic Creation of Lead, Initial Activity Event & Durable Outbox
    const { created: newLead, outbox } = await prisma.$transaction(async (tx) => {
      const created = await tx.lead.create({
        data: {
          tenantId,
          firstName: input.firstName,
          lastName: input.lastName,
          name: derivedFullName,
          email: input.email,
          normalizedEmail: normEmail,
          phone: input.phone,
          normalizedPhone: normPhone,
          companyName: input.companyName,
          source: input.source || 'Website Direct',
          sourceType: input.sourceType || 'Inbound',
          status: input.status || 'FRESH',
          subStatus: input.subStatus,
          leadScore: scoringResult.score,
          scoringBreakdown: JSON.stringify(scoringResult.breakdown),
          assignedAgentId: input.assignedAgentId,
          metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        },
      });

      // Record Lead Created Activity
      await tx.leadActivity.create({
        data: {
          tenantId,
          leadId: created.id,
          actorId: actor?.id,
          actorName: actor?.name || 'System / Agent',
          eventType: 'LEAD_CREATED',
          description: `Lead created from source: ${created.source} with initial score ${created.leadScore}`,
          metadata: JSON.stringify({
            score: created.leadScore,
            scoringBreakdown: scoringResult.breakdown,
            status: created.status,
          }),
        },
      });

      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.lead.created',
        entityId: created.id,
        entityType: 'lead',
        data: {
          status: created.status,
          source: created.source,
          leadScore: created.leadScore,
        },
      });

      return { created, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.lead.created',
      entityId: newLead.id,
      entityType: 'lead',
      data: {
        status: newLead.status,
        source: newLead.source,
        leadScore: newLead.leadScore,
      },
    });

    return {
      success: true,
      isDuplicate: false,
      lead: newLead,
      message: 'Lead created successfully',
    };
  }

  /**
   * Get activity history for a specific lead
   */
  async getLeadActivities(tenantId: string, leadId: string) {
    // Verify lead exists in this tenant
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
      select: { id: true, name: true },
    });

    if (!lead) {
      throw new NotFoundError(`Lead with ID ${leadId} not found in this organization`);
    }

    const activities = await prisma.leadActivity.findMany({
      where: {
        leadId,
        tenantId, // Scoped to tenant
      },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    return {
      success: true,
      leadId,
      activities,
    };
  }

  /**
   * Transition lead status with state machine validation and immutable audit logging
   */
  async updateLeadStatus(
    tenantId: string,
    leadId: string,
    status: LeadStatus,
    subStatus?: string | null,
    remarks?: string | null,
    actor?: { id?: string; name?: string }
  ) {
    const result = await entityTransitionService.transitionLead(
      tenantId,
      leadId,
      {
        targetState: status,
        subStatus: subStatus || undefined,
        remarks: remarks || undefined,
      },
      actor
    );

    crmEventBus.publish({
      tenantId,
      event: 'crm.lead.updated',
      entityId: leadId,
      entityType: 'lead',
      data: {
        status: result.lead.status,
        subStatus: result.lead.subStatus,
      },
    });

    return {
      success: true,
      lead: result.lead,
      event: (result as any).event,
    };
  }

  /**
   * Update lead fields within tenant scope
   */
  async updateLead(
    tenantId: string,
    leadId: string,
    data: Record<string, any>,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!existing) {
      throw new NotFoundError(`Lead with ID ${leadId} not found`);
    }

    if (
      data.expectedUpdatedAt &&
      existing.updatedAt &&
      new Date(existing.updatedAt).getTime() !== new Date(data.expectedUpdatedAt).getTime()
    ) {
      throw new ConflictError(
        'CONCURRENT_MODIFICATION: Lead was modified by another session. Please refresh.'
      );
    }

    const { expectedUpdatedAt: _ignoredExpected, ...restData } = data;

    const nextFirst = data.firstName !== undefined ? data.firstName : existing.firstName;
    const nextLast = data.lastName !== undefined ? data.lastName : existing.lastName;
    const computedName =
      data.name !== undefined
        ? data.name
        : [nextFirst, nextLast].filter(Boolean).join(' ').trim() || existing.name;

    const sanitizedData: Record<string, any> = { ...restData, name: computedName };
    if (sanitizedData.metadata !== undefined && typeof sanitizedData.metadata !== 'string') {
      sanitizedData.metadata = sanitizedData.metadata === null ? null : JSON.stringify(sanitizedData.metadata);
    }
    if (typeof sanitizedData.phone === 'string') {
      sanitizedData.normalizedPhone = normalizePhone(sanitizedData.phone);
    }
    if (typeof sanitizedData.email === 'string') {
      sanitizedData.normalizedEmail = sanitizedData.email.trim().toLowerCase();
    }

    const updated = await prisma.lead.update({
      where: { id: leadId },
      data: sanitizedData,
    });

    await prisma.leadActivity.create({
      data: {
        tenantId,
        leadId,
        eventType: 'LEAD_UPDATED',
        description: `Lead details updated by ${actor?.name || 'User'}`,
        actorId: actor?.id,
        actorName: actor?.name,
      },
    }).catch(() => undefined);

    crmEventBus.publish({
      tenantId,
      event: 'crm.lead.updated',
      entityId: leadId,
      entityType: 'lead',
      data: {
        status: updated.status,
        subStatus: updated.subStatus,
      },
    });

    return {
      success: true,
      lead: updated,
    };
  }

  /**
   * Archive / soft-delete a lead within tenant scope
   */
  async deleteLead(
    tenantId: string,
    leadId: string,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!existing) {
      throw new NotFoundError(`Lead with ID ${leadId} not found`);
    }

    let existingMeta: Record<string, unknown> = {};
    if (typeof existing.metadata === 'string' && existing.metadata.trim()) {
      try {
        existingMeta = JSON.parse(existing.metadata);
      } catch {
        existingMeta = {};
      }
    }

    const archived = await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: 'LOST',
        subStatus: 'Archived',
        metadata: JSON.stringify({
          ...existingMeta,
          archived: true,
          archivedAt: new Date().toISOString(),
          archivedBy: actor?.id || actor?.name || 'system',
        }),
      },
    });

    await prisma.leadActivity.create({
      data: {
        tenantId,
        leadId,
        eventType: 'LEAD_ARCHIVED',
        description: `Lead archived by ${actor?.name || 'User'}`,
        actorId: actor?.id,
        actorName: actor?.name,
      },
    }).catch(() => undefined);

    return {
      success: true,
      message: 'Lead archived successfully',
      lead: archived,
    };
  }
}

export const leadService = new LeadService();
