import { prisma } from '../../../config/database';
import {
  CreatePipelineInput,
  UpdatePipelineInput,
  ReorderStagesInput,
  CreateDealInput,
  UpdateDealInput,
  UpdateDealStageInput,
  ConvertLeadToDealInput,
  ListDealsQuery,
} from './pipeline.schema';
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
} from '../../../utils/errors';
import { journeyService, JourneyActor } from '../journey/journey.service';
import { entityTransitionService } from '../journey/entity-transition.service';
import { crmEventBus } from '../events/crm-event-bus';

export const DEFAULT_PIPELINE_STAGES = [
  { name: 'New Leads', code: 'new_leads', order: 1, probability: 10, isWon: false, isLost: false, color: '#3B82F6' },
  { name: 'Contacted', code: 'contacted', order: 2, probability: 25, isWon: false, isLost: false, color: '#6366F1' },
  { name: 'Meeting Scheduled', code: 'meeting_scheduled', order: 3, probability: 50, isWon: false, isLost: false, color: '#8B5CF6' },
  { name: 'Proposal Sent', code: 'proposal_sent', order: 4, probability: 70, isWon: false, isLost: false, color: '#EC4899' },
  { name: 'Negotiation', code: 'negotiation', order: 5, probability: 85, isWon: false, isLost: false, color: '#F59E0B' },
  { name: 'Closed Won', code: 'closed_won', order: 6, probability: 100, isWon: true, isLost: false, color: '#10B981' },
  { name: 'Closed Lost', code: 'closed_lost', order: 7, probability: 0, isWon: false, isLost: true, color: '#EF4444' },
];

export class PipelineService {
  /**
   * Ensures the tenant has at least one default pipeline with standard stages.
   */
  async ensureDefaultPipeline(tenantId: string) {
    const existing = await prisma.pipeline.findFirst({
      where: { tenantId },
      include: { stages: { orderBy: { order: 'asc' } } },
    });

    if (existing) {
      return existing;
    }

    // Create default pipeline and its canonical stages
    return await prisma.$transaction(async (tx: any) => {
      const pipeline = await tx.pipeline.create({
        data: {
          tenantId,
          name: 'Sales Pipeline',
          description: 'Default CRM Sales Process',
          isDefault: true,
          isActive: true,
        },
      });

      for (const stage of DEFAULT_PIPELINE_STAGES) {
        await tx.pipelineStage.create({
          data: {
            tenantId,
            pipelineId: pipeline.id,
            name: stage.name,
            code: stage.code,
            order: stage.order,
            probability: stage.probability,
            isWon: stage.isWon,
            isLost: stage.isLost,
            color: stage.color,
          },
        });
      }

      return await tx.pipeline.findUnique({
        where: { id: pipeline.id },
        include: { stages: { orderBy: { order: 'asc' } } },
      });
    });
  }

  /**
   * List all pipelines for a tenant with their stages.
   */
  async listPipelines(tenantId: string) {
    await this.ensureDefaultPipeline(tenantId);

    return await prisma.pipeline.findMany({
      where: { tenantId, isActive: true },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
        _count: {
          select: { deals: { where: { deletedAt: null } } },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Get single pipeline by ID.
   */
  async getPipelineById(tenantId: string, pipelineId: string) {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, isActive: true },
      include: {
        stages: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!pipeline) {
      throw new NotFoundError(`Pipeline with ID ${pipelineId} not found`);
    }

    return pipeline;
  }

  /**
   * Returns complete Kanban board data (stages + deals + aggregate metrics).
   */
  async getPipelineBoard(tenantId: string, pipelineId?: string) {
    let pipeline;
    if (pipelineId) {
      pipeline = await this.getPipelineById(tenantId, pipelineId);
    } else {
      pipeline = await this.ensureDefaultPipeline(tenantId);
    }

    const stages = pipeline.stages || [];
    const stageIds = stages.map((s: any) => s.id);

    // Fetch all active deals for this pipeline
    const deals = await prisma.deal.findMany({
      where: {
        tenantId,
        pipelineId: pipeline.id,
        deletedAt: null,
      },
      include: {
        stage: true,
        lead: { select: { id: true, name: true, phone: true, email: true } },
        contact: { select: { id: true, name: true, phone: true, email: true } },
        organization: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Compute board summary metrics
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    let totalRevenue = 0;
    let weightedRevenue = 0;
    let wonDeals = 0;
    let lostDeals = 0;
    let recentDealsCount = 0;

    for (const d of deals) {
      const amt = Number(d.amount) || 0;
      const wAmt = Number(d.weightedAmount) || 0;
      totalRevenue += amt;
      weightedRevenue += wAmt;

      if (d.stage?.isWon) wonDeals++;
      if (d.stage?.isLost) lostDeals++;
      if (new Date(d.createdAt) >= sevenDaysAgo) recentDealsCount++;
    }

    // Group deals by stages
    const boardStages = stages.map((st: any) => ({
      ...st,
      deals: deals.filter((d: any) => d.stageId === st.id),
      stageTotalAmount: deals
        .filter((d: any) => d.stageId === st.id)
        .reduce((sum: number, d: any) => sum + (Number(d.amount) || 0), 0),
    }));

    return {
      pipeline: {
        id: pipeline.id,
        name: pipeline.name,
        description: pipeline.description,
        isDefault: pipeline.isDefault,
      },
      stages: boardStages,
      metrics: {
        totalDeals: deals.length,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        weightedRevenue: Math.round(weightedRevenue * 100) / 100,
        wonDeals,
        lostDeals,
        recentDealsCount,
      },
    };
  }

  /**
   * Create a new custom sales pipeline.
   */
  async createPipeline(tenantId: string, input: CreatePipelineInput) {
    const existing = await prisma.pipeline.findFirst({
      where: { tenantId, name: input.name },
    });
    if (existing) {
      throw new BadRequestError(`Pipeline with name "${input.name}" already exists`);
    }

    return await prisma.$transaction(async (tx: any) => {
      if (input.isDefault) {
        await tx.pipeline.updateMany({
          where: { tenantId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const pipeline = await tx.pipeline.create({
        data: {
          tenantId,
          name: input.name,
          description: input.description || null,
          isDefault: input.isDefault || false,
        },
      });

      const stagesToCreate = input.stages && input.stages.length > 0 ? input.stages : DEFAULT_PIPELINE_STAGES;

      for (let i = 0; i < stagesToCreate.length; i++) {
        const st = stagesToCreate[i];
        await tx.pipelineStage.create({
          data: {
            tenantId,
            pipelineId: pipeline.id,
            name: st.name,
            code: st.code || st.name.toLowerCase().replace(/\s+/g, '_'),
            order: st.order ?? i + 1,
            probability: st.probability ?? 50,
            isWon: st.isWon ?? false,
            isLost: st.isLost ?? false,
            color: st.color || '#3B82F6',
          },
        });
      }

      return await tx.pipeline.findUnique({
        where: { id: pipeline.id },
        include: { stages: { orderBy: { order: 'asc' } } },
      });
    });
  }

  /**
   * Reorder stages within a pipeline.
   */
  async reorderStages(tenantId: string, pipelineId: string, input: ReorderStagesInput) {
    await this.getPipelineById(tenantId, pipelineId);

    return await prisma.$transaction(async (tx: any) => {
      for (const item of input.stages) {
        await tx.pipelineStage.updateMany({
          where: { id: item.id, pipelineId, tenantId },
          data: { order: item.order },
        });
      }

      return await tx.pipelineStage.findMany({
        where: { pipelineId, tenantId },
        orderBy: { order: 'asc' },
      });
    });
  }

  /**
   * Create an opportunity/deal.
   */
  async createDeal(tenantId: string, input: CreateDealInput, actor?: JourneyActor) {
    // 1. Verify Pipeline & Stage belong to tenant
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: input.pipelineId, tenantId, isActive: true },
    });
    if (!pipeline) {
      throw new BadRequestError('Invalid pipelineId: pipeline does not exist in this tenant');
    }

    const stage = await prisma.pipelineStage.findFirst({
      where: { id: input.stageId, pipelineId: input.pipelineId, tenantId },
    });
    if (!stage) {
      throw new BadRequestError('Invalid stageId: stage does not exist in the specified pipeline');
    }

    // 2. Strict Tenant Boundary Checks on relations
    if (input.organizationId) {
      const org = await prisma.organization.findFirst({
        where: { id: input.organizationId, tenantId, deletedAt: null },
      });
      if (!org) {
        throw new BadRequestError('organizationId does not belong to your organization/tenant');
      }
    }

    if (input.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId, deletedAt: null },
      });
      if (!contact) {
        throw new BadRequestError('contactId does not belong to your organization/tenant');
      }
    }

    if (input.leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: input.leadId, tenantId },
      });
      if (!lead) {
        throw new BadRequestError('leadId does not belong to your organization/tenant');
      }
    }

    const amount = Number(input.amount) || 0;
    const probability = input.probability !== undefined ? input.probability : stage.probability;
    const weightedAmount = Math.round(amount * (probability / 100) * 100) / 100;

    return await prisma.$transaction(async (tx: any) => {
      const deal = await tx.deal.create({
        data: {
          tenantId,
          pipelineId: input.pipelineId,
          stageId: input.stageId,
          leadId: input.leadId || null,
          contactId: input.contactId || null,
          organizationId: input.organizationId || null,
          assignedUserId: input.assignedUserId || null,
          title: input.title,
          companyName: input.companyName,
          leadName: input.leadName,
          amount,
          currency: input.currency || '$',
          probability,
          weightedAmount,
          closeDate: input.closeDate ? new Date(input.closeDate) : null,
          priority: input.priority || 'Normal',
          ownerName: input.ownerName || actor?.name || null,
          notes: input.notes || null,
          version: 1,
        },
        include: {
          stage: true,
          lead: true,
          contact: true,
          organization: true,
        },
      });

      // Record Deal Stage History
      await tx.dealStageHistory.create({
        data: {
          tenantId,
          dealId: deal.id,
          fromStageId: null,
          toStageId: stage.id,
          fromStageName: null,
          toStageName: stage.name,
          actorId: actor?.id || null,
          actorName: actor?.name || 'System',
          reason: 'Initial creation',
        },
      });

      // Append Entity Journey Event for Deal
      await journeyService.recordEvent(
        tenantId,
        {
          entityType: 'deal',
          entityId: deal.id,
          eventType: 'DEAL_CREATED',
          newState: stage.name,
          description: `Deal "${deal.title}" created with value ${deal.currency}${deal.amount} in stage "${stage.name}"`,
          metadata: { amount: deal.amount, stageId: stage.id, priority: deal.priority },
        },
        actor,
        tx
      );

      // If linked to lead, append to lead's journey
      if (deal.leadId) {
        await journeyService.recordEvent(
          tenantId,
          {
            entityType: 'lead',
            entityId: deal.leadId,
            eventType: 'DEAL_LINKED',
            newState: 'DEAL_CREATED',
            description: `Deal "${deal.title}" created and linked to this lead`,
            metadata: { dealId: deal.id, amount: deal.amount },
          },
          actor,
          tx
        );
      }

      return deal;
    });
  }

  /**
   * Get deal by ID.
   */
  async getDealById(tenantId: string, dealId: string) {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, tenantId, deletedAt: null },
      include: {
        stage: true,
        pipeline: true,
        lead: true,
        contact: true,
        organization: true,
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        stageHistory: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!deal) {
      throw new NotFoundError(`Deal with ID ${dealId} not found`);
    }

    return deal;
  }

  /**
   * List deals with filters and pagination.
   */
  async listDeals(tenantId: string, query: ListDealsQuery) {
    const { pipelineId, stageId, search, status, priority, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (pipelineId) where.pipelineId = pipelineId;
    if (stageId) where.stageId = stageId;
    if (priority) where.priority = priority;

    if (status === 'won') {
      where.stage = { isWon: true };
    } else if (status === 'lost') {
      where.stage = { isLost: true };
    } else if (status === 'active') {
      where.stage = { isWon: false, isLost: false };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { companyName: { contains: search, mode: 'insensitive' } },
        { leadName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [deals, total] = await Promise.all([
      prisma.deal.findMany({
        where,
        include: {
          stage: true,
          lead: { select: { id: true, name: true, phone: true, email: true } },
          contact: { select: { id: true, name: true, phone: true, email: true } },
          organization: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.deal.count({ where }),
    ]);

    return {
      deals,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update deal details.
   */
  async updateDeal(tenantId: string, dealId: string, input: UpdateDealInput, actor?: JourneyActor) {
    const deal = await this.getDealById(tenantId, dealId);

    // Strict boundary checks on foreign keys if provided
    if (input.organizationId) {
      const org = await prisma.organization.findFirst({
        where: { id: input.organizationId, tenantId, deletedAt: null },
      });
      if (!org) throw new BadRequestError('organizationId does not belong to your organization/tenant');
    }

    if (input.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: input.contactId, tenantId, deletedAt: null },
      });
      if (!contact) throw new BadRequestError('contactId does not belong to your organization/tenant');
    }

    if (input.leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: input.leadId, tenantId },
      });
      if (!lead) throw new BadRequestError('leadId does not belong to your organization/tenant');
    }

    const newAmount = input.amount !== undefined ? input.amount : Number(deal.amount);
    const newProbability = input.probability !== undefined ? input.probability : deal.probability;
    const weightedAmount = Math.round(newAmount * (newProbability / 100) * 100) / 100;

    const data: any = {
      ...input,
      amount: newAmount,
      probability: newProbability,
      weightedAmount,
      version: deal.version + 1,
    };

    if (input.closeDate !== undefined) {
      data.closeDate = input.closeDate ? new Date(input.closeDate) : null;
    }

    const updated = await prisma.deal.update({
      where: { id: dealId },
      data,
      include: { stage: true, lead: true, contact: true, organization: true },
    });

    await journeyService.recordEvent(
      tenantId,
      {
        entityType: 'deal',
        entityId: dealId,
        eventType: 'DEAL_UPDATED',
        description: `Deal "${updated.title}" fields updated`,
        metadata: { changes: Object.keys(input) },
      },
      actor
    );

    crmEventBus.publish({
      tenantId,
      event: 'crm.deal.updated',
      entityId: dealId,
      entityType: 'deal',
      data: { stageId: updated.stageId, stageName: updated.stage?.name },
    });

    return updated;
  }

  /**
   * Kanban Drag-and-Drop stage transition with Optimistic Concurrency Detection.
   */
  async updateDealStage(tenantId: string, dealId: string, input: UpdateDealStageInput, actor?: JourneyActor) {
    const result = await entityTransitionService.transitionDeal(
      tenantId,
      dealId,
      {
        targetState: input.targetStageId,
        expectedVersion: input.expectedVersion,
        reason: input.reason,
        remarks: input.reason || input.wonReason || input.lostReason,
      },
      actor
    );

    crmEventBus.publish({
      tenantId,
      event: 'crm.deal.updated',
      entityId: dealId,
      entityType: 'deal',
      data: { stageId: result.deal.stageId, targetStageId: input.targetStageId },
    });

    return result.deal;
  }

  /**
   * Soft delete a deal.
   */
  async deleteDeal(tenantId: string, dealId: string, actor?: JourneyActor) {
    const deal = await this.getDealById(tenantId, dealId);

    await prisma.deal.update({
      where: { id: dealId },
      data: { deletedAt: new Date() },
    });

    await journeyService.recordEvent(
      tenantId,
      {
        entityType: 'deal',
        entityId: dealId,
        eventType: 'DEAL_DELETED',
        description: `Deal "${deal.title}" was deleted`,
      },
      actor
    );

    return { success: true, message: 'Deal deleted successfully' };
  }

  /**
   * Convert Lead to Deal (Atomic & Idempotent).
   */
  async convertLeadToDeal(tenantId: string, leadId: string, input: ConvertLeadToDealInput, actor?: JourneyActor) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, tenantId },
    });

    if (!lead) {
      throw new NotFoundError(`Lead with ID ${leadId} not found in this tenant`);
    }

    // Determine target pipeline & stage
    let pipeline;
    if (input.pipelineId) {
      pipeline = await this.getPipelineById(tenantId, input.pipelineId);
    } else {
      pipeline = await this.ensureDefaultPipeline(tenantId);
    }

    let stage;
    if (input.stageId) {
      stage = pipeline.stages.find((s: any) => s.id === input.stageId);
      if (!stage) throw new BadRequestError('stageId does not belong to the selected pipeline');
    } else {
      stage = pipeline.stages[0];
    }

    const title = input.dealTitle || `${lead.name} - Deal`;
    const amount = Number(input.amount) || 0;
    const probability = stage.probability;
    const weightedAmount = Math.round(amount * (probability / 100) * 100) / 100;

    return await prisma.$transaction(async (tx: any) => {
      // 1. Update Lead Status to CONVERTED
      await tx.lead.update({
        where: { id: leadId },
        data: { status: 'CONVERTED' },
      });

      // 2. Create Deal linked to Lead, Contact & Org
      const deal = await tx.deal.create({
        data: {
          tenantId,
          pipelineId: pipeline.id,
          stageId: stage.id,
          leadId: lead.id,
          contactId: lead.contactId || null,
          organizationId: lead.organizationId || null,
          assignedUserId: lead.assignedAgentId || null,
          title,
          companyName: lead.companyName || lead.name,
          leadName: lead.name,
          amount,
          currency: input.currency || '$',
          probability,
          weightedAmount,
          closeDate: input.closeDate ? new Date(input.closeDate) : null,
          priority: 'Normal',
          ownerName: actor?.name || null,
          notes: input.notes || null,
          version: 1,
        },
        include: {
          stage: true,
          pipeline: true,
          lead: true,
          contact: true,
          organization: true,
        },
      });

      // 3. Stage history
      await tx.dealStageHistory.create({
        data: {
          tenantId,
          dealId: deal.id,
          fromStageId: null,
          toStageId: stage.id,
          fromStageName: null,
          toStageName: stage.name,
          actorId: actor?.id || null,
          actorName: actor?.name || 'System',
          reason: `Converted from lead #${lead.id}`,
        },
      });

      // 4. Lead Activity record
      await tx.leadActivity.create({
        data: {
          tenantId,
          leadId: lead.id,
          actorId: actor?.id || null,
          actorName: actor?.name || 'System',
          eventType: 'LEAD_CONVERTED',
          description: `Lead converted to Deal "${deal.title}" with initial value ${deal.currency}${deal.amount}`,
          metadata: JSON.stringify({ dealId: deal.id, pipelineId: pipeline.id, stageId: stage.id }),
        },
      });

      // 5. Append Journey Events for both Lead and Deal
      await journeyService.recordEvent(
        tenantId,
        {
          entityType: 'lead',
          entityId: lead.id,
          eventType: 'LEAD_CONVERTED_TO_DEAL',
          previousState: lead.status,
          newState: 'CONVERTED',
          description: `Converted to deal "${deal.title}"`,
          metadata: { dealId: deal.id },
        },
        actor,
        tx
      );

      await journeyService.recordEvent(
        tenantId,
        {
          entityType: 'deal',
          entityId: deal.id,
          eventType: 'DEAL_CREATED_FROM_LEAD',
          newState: stage.name,
          description: `Deal created from Lead conversion (${lead.name})`,
          metadata: { leadId: lead.id },
        },
        actor,
        tx
      );

      return deal;
    });
  }

  /**
   * Update pipeline metadata / default flag within tenant scope
   */
  async updatePipeline(tenantId: string, pipelineId: string, input: UpdatePipelineInput) {
    const existing = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, isActive: true },
    });

    if (!existing) {
      throw new NotFoundError(`Pipeline with ID ${pipelineId} not found`);
    }

    return await prisma.$transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx.pipeline.updateMany({
          where: { tenantId, id: { not: pipelineId } },
          data: { isDefault: false },
        });
      }

      return await tx.pipeline.update({
        where: { id: pipelineId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          stages: {
            orderBy: { order: 'asc' },
          },
        },
      });
    });
  }

  /**
   * Soft-delete (deactivate) a non-default pipeline
   */
  async deletePipeline(tenantId: string, pipelineId: string) {
    const existing = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, isActive: true },
    });

    if (!existing) {
      throw new NotFoundError(`Pipeline with ID ${pipelineId} not found`);
    }

    if (existing.isDefault) {
      throw new BadRequestError('Cannot delete the default pipeline');
    }

    await prisma.pipeline.update({
      where: { id: pipelineId },
      data: { isActive: false },
    });

    return {
      deleted: true,
      pipelineId,
    };
  }
}

export const pipelineService = new PipelineService();
