import { prisma } from '../../../config/database';
import { crmEventBus } from '../events/crm-event-bus';
import { crmOutboxService } from '../events/crm-outbox.service';
import {
  reminderDeliveryRegistry,
  computeReminderBackoffMs,
} from './reminder.delivery';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '../../../utils/errors';
import { JourneyService } from '../journey/journey.service';
import {
  CreateTaskInput,
  UpdateTaskInput,
  CompleteTaskInput,
  QueryTasksInput,
  CreateFollowUpInput,
  RescheduleFollowUpInput,
  CompleteFollowUpInput,
  CancelFollowUpInput,
  UpdateFollowUpInput,
  QueryFollowUpsInput,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  QueryAppointmentsInput,
  CheckInFieldVisitInput,
  CheckOutFieldVisitInput,
  QueryFieldVisitsInput,
} from './operations.schema';

export interface OperationsActor {
  id?: string;
  name?: string;
  email?: string;
}

/**
 * Calculates Haversine distance in meters between two GPS coordinates.
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/**
 * Computes human-readable SLA countdown and overdue state.
 */
export function computeAgeCountdown(scheduledAt: Date): { ageCountdown: string; isOverdue: boolean } {
  const now = new Date();
  const diffMs = scheduledAt.getTime() - now.getTime();
  const isOverdue = diffMs < 0;
  const absDiff = Math.abs(diffMs);

  const totalSeconds = Math.floor(absDiff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const sign = isOverdue ? '-' : '+';
  const ageCountdown = `${sign}${days}d ${sign}${hours}h : ${sign}${minutes}m : ${sign}${seconds}s`;

  return { ageCountdown, isOverdue };
}

export class OperationsService {
  private journeyService = new JourneyService();

  // =========================================================================
  // 1. TASKS MANAGEMENT
  // =========================================================================

  /**
   * Creates a tenant-scoped task and records an atomic journey event.
   */
  async createTask(tenantId: string, input: CreateTaskInput, actor?: OperationsActor) {
    // 1. Verify assignee belongs to the same tenant and is active
    let assignedUserName: string | null = null;
    if (input.assignedUserId) {
      const membership = await prisma.tenantMembership.findFirst({
        where: {
          tenantId,
          userId: input.assignedUserId,
          status: 'ACTIVE',
        },
        include: { user: true },
      });
      if (!membership) {
        throw new BadRequestError('Assignee must be an active member of the same tenant');
      }
      assignedUserName = membership.user
        ? `${membership.user.firstName} ${membership.user.lastName || ''}`.trim()
        : null;
    } else if (input.assignedTo) {
      assignedUserName = input.assignedTo;
    }

    // 2. Validate linked record tenant boundary
    let leadId = input.leadId;
    let contactId = input.contactId;
    let organizationId = input.organizationId;
    let dealId = input.dealId;

    if (input.linkedRecordType && input.linkedRecordId) {
      if (input.linkedRecordType === 'lead') leadId = input.linkedRecordId;
      if (input.linkedRecordType === 'contact') contactId = input.linkedRecordId;
      if (input.linkedRecordType === 'organization') organizationId = input.linkedRecordId;
      if (input.linkedRecordType === 'deal') dealId = input.linkedRecordId;
    }

    if (leadId) {
      const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
      if (!lead) throw new BadRequestError(`Lead ${leadId} does not belong to this tenant`);
    }
    if (contactId) {
      const contact = await prisma.contact.findFirst({ where: { id: contactId, tenantId, deletedAt: null } });
      if (!contact) throw new BadRequestError(`Contact ${contactId} does not belong to this tenant`);
    }
    if (organizationId) {
      const org = await prisma.organization.findFirst({ where: { id: organizationId, tenantId, deletedAt: null } });
      if (!org) throw new BadRequestError(`Organization ${organizationId} does not belong to this tenant`);
    }
    if (dealId) {
      const deal = await prisma.deal.findFirst({ where: { id: dealId, tenantId, deletedAt: null } });
      if (!deal) throw new BadRequestError(`Deal ${dealId} does not belong to this tenant`);
    }

    // 3. Generate sequential task number (e.g. # 626)
    const count = await prisma.task.count({ where: { tenantId } });
    const taskNumber = `# ${600 + count + 1}`;

    // Normalize Priority and Status
    const normalizedPriority = (input.priority.toUpperCase() as any);
    let normalizedStatus = (input.status.toUpperCase().replace(/\s+/g, '_') as any);
    if (!['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'].includes(normalizedStatus)) {
      normalizedStatus = 'NOT_STARTED';
    }

    // 4. Create Task within transaction
    const { task: createdTask, formatted, outbox } = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          tenantId,
          taskNumber,
          title: input.title,
          description: input.description || null,
          priority: normalizedPriority,
          status: normalizedStatus,
          dueDate: input.dueDate,
          assignedUserId: input.assignedUserId || null,
          assignedToName: assignedUserName,
          createdById: actor?.id || null,
          createdByName: actor?.name || 'System',
          linkedRecordType: input.linkedRecordType || null,
          linkedRecordId: input.linkedRecordId || null,
          leadId: leadId || null,
          contactId: contactId || null,
          organizationId: organizationId || null,
          dealId: dealId || null,
        },
      });

      // 5. Create Durable Reminder Job for Due Date (15 min prior or at due date)
      const reminderTime = new Date(input.dueDate.getTime() - 15 * 60 * 1000);
      await tx.reminderJob.create({
        data: {
          tenantId,
          taskId: task.id,
          channel: 'IN_APP',
          status: 'PENDING',
          scheduledFor: reminderTime > new Date() ? reminderTime : input.dueDate,
          recipientId: input.assignedUserId || actor?.id || null,
          payload: JSON.stringify({
            title: `Task Reminder: ${task.title}`,
            taskNumber: task.taskNumber,
            dueDate: task.dueDate.toISOString(),
          }),
        },
      });

      // 6. Record Journey Event if linked to an entity
      const linkedType = input.linkedRecordType || (leadId ? 'lead' : contactId ? 'contact' : organizationId ? 'organization' : dealId ? 'deal' : null);
      const linkedId = input.linkedRecordId || leadId || contactId || organizationId || dealId;

      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'TASK_CREATED',
            newState: normalizedStatus,
            description: `Task ${task.taskNumber} created: "${task.title}" (Due: ${task.dueDate.toLocaleDateString()})`,
            metadata: { taskId: task.id, taskNumber: task.taskNumber, priority: normalizedPriority },
          },
          actor,
          tx
        );
      }

      const formatted = this.formatTask(task);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.task.created',
        entityId: task.id,
        entityType: 'task',
        data: { status: task.status, priority: task.priority },
      });
      return { task, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.task.created',
      entityId: createdTask.id,
      entityType: 'task',
      data: { status: createdTask.status, priority: createdTask.priority },
    });
    return formatted;
  }

  /**
   * Retrieves paginated tasks for a tenant with dynamic overdue calculation.
   */
  async getTasks(tenantId: string, query: QueryTasksInput) {
    const { status, priority, assignedUserId, leadId, contactId, organizationId, dealId, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (status) {
      const normStatus = status.toUpperCase().replace(/\s+/g, '_');
      where.status = normStatus;
    }
    if (priority) {
      where.priority = priority.toUpperCase();
    }
    if (assignedUserId) {
      where.assignedUserId = assignedUserId;
    }
    if (leadId) where.leadId = leadId;
    if (contactId) where.contactId = contactId;
    if (organizationId) where.organizationId = organizationId;
    if (dealId) where.dealId = dealId;

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { taskNumber: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: { dueDate: 'asc' },
        skip,
        take: limit,
      }),
      prisma.task.count({ where }),
    ]);

    const formattedTasks = tasks.map((t) => this.formatTask(t));

    return {
      data: formattedTasks,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves single task by ID.
   */
  async getTaskById(tenantId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, tenantId },
      include: {
        lead: { select: { id: true, name: true, phone: true, email: true } },
        contact: { select: { id: true, name: true, phone: true, email: true } },
        organization: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true, amount: true } },
      },
    });

    if (!task) {
      throw new NotFoundError(`Task ${taskId} not found`);
    }

    return this.formatTask(task);
  }

  /**
   * Updates task details.
   */
  async updateTask(tenantId: string, taskId: string, input: UpdateTaskInput, actor?: OperationsActor) {
    const existing = await prisma.task.findFirst({ where: { id: taskId, tenantId } });
    if (!existing) throw new NotFoundError(`Task ${taskId} not found`);

    const expectedUpdatedAt = (input as any).expectedUpdatedAt;
    if (
      expectedUpdatedAt &&
      existing.updatedAt &&
      new Date(existing.updatedAt).getTime() !== new Date(expectedUpdatedAt).getTime()
    ) {
      throw new ConflictError(
        `CONCURRENT_MODIFICATION: Task was modified by another session. Please refresh.`
      );
    }

    let assignedUserName = existing.assignedToName;
    if (input.assignedUserId !== undefined) {
      if (input.assignedUserId) {
        const membership = await prisma.tenantMembership.findFirst({
          where: { tenantId, userId: input.assignedUserId, status: 'ACTIVE' },
          include: { user: true },
        });
        if (!membership) {
          throw new BadRequestError('Assignee must be an active member of the same tenant');
        }
        assignedUserName = membership.user
          ? `${membership.user.firstName} ${membership.user.lastName || ''}`.trim()
          : null;
      } else {
        assignedUserName = null;
      }
    }

    const data: any = {};
    if (input.title) data.title = input.title;
    if (input.description !== undefined) data.description = input.description;
    if (input.priority) data.priority = input.priority.toUpperCase();
    if (input.status) {
      data.status = input.status.toUpperCase().replace(/\s+/g, '_');
      if (data.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
        data.completedAt = new Date();
        data.completedReason = input.completedReason || null;
      }
    }
    if (input.dueDate) data.dueDate = input.dueDate;
    if (input.assignedUserId !== undefined) {
      data.assignedUserId = input.assignedUserId;
      data.assignedToName = assignedUserName;
    }

    const { updated: updatedTask, formatted, outbox } = await prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data,
      });

      // Record journey event if status changed
      if (input.status && data.status !== existing.status) {
        const linkedType = updated.linkedRecordType || (updated.leadId ? 'lead' : updated.contactId ? 'contact' : updated.organizationId ? 'organization' : updated.dealId ? 'deal' : null);
        const linkedId = updated.linkedRecordId || updated.leadId || updated.contactId || updated.organizationId || updated.dealId;
        if (linkedType && linkedId) {
          await this.journeyService.recordEvent(
            tenantId,
            {
              entityType: linkedType as any,
              entityId: linkedId,
              eventType: 'TASK_STATUS_CHANGED',
              previousState: existing.status,
              newState: data.status,
              description: `Task ${updated.taskNumber} status changed from ${existing.status} to ${data.status}`,
              metadata: { taskId, reason: input.completedReason },
            },
            actor,
            tx
          );
        }
      }

      const formatted = this.formatTask(updated);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.task.updated',
        entityId: updated.id,
        entityType: 'task',
        data: { status: updated.status, priority: updated.priority },
      });
      return { updated, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.task.updated',
      entityId: updatedTask.id,
      entityType: 'task',
      data: { status: updatedTask.status, priority: updatedTask.priority },
    });
    return formatted;
  }

  /**
   * Completes a task with completion reason.
   */
  async completeTask(tenantId: string, taskId: string, input: CompleteTaskInput, actor?: OperationsActor) {
    const existing = await prisma.task.findFirst({ where: { id: taskId, tenantId } });
    if (!existing) throw new NotFoundError(`Task ${taskId} not found`);

    const expectedUpdatedAt = (input as any).expectedUpdatedAt;
    if (
      expectedUpdatedAt &&
      existing.updatedAt &&
      new Date(existing.updatedAt).getTime() !== new Date(expectedUpdatedAt).getTime()
    ) {
      throw new ConflictError(
        `CONCURRENT_MODIFICATION: Task was modified by another session. Please refresh.`
      );
    }

    return await prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          completedReason: input.completedReason || 'Task completed successfully',
        },
      });

      // Cancel pending reminder jobs
      await tx.reminderJob.updateMany({
        where: { taskId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      // Record journey event
      const linkedType = updated.linkedRecordType || (updated.leadId ? 'lead' : updated.contactId ? 'contact' : updated.organizationId ? 'organization' : updated.dealId ? 'deal' : null);
      const linkedId = updated.linkedRecordId || updated.leadId || updated.contactId || updated.organizationId || updated.dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'TASK_COMPLETED',
            previousState: existing.status,
            newState: 'COMPLETED',
            description: `Task ${updated.taskNumber} completed: "${updated.title}"`,
            metadata: { taskId, reason: input.completedReason },
          },
          actor,
          tx
        );
      }

      return this.formatTask(updated);
    });
  }

  /**
   * Deletes a task.
   */
  async deleteTask(tenantId: string, taskId: string, actor?: OperationsActor) {
    const existing = await prisma.task.findFirst({ where: { id: taskId, tenantId } });
    if (!existing) throw new NotFoundError(`Task ${taskId} not found`);

    await prisma.$transaction(async (tx) => {
      await tx.reminderJob.deleteMany({ where: { taskId } });
      await tx.task.delete({ where: { id: taskId } });
    });

    return { success: true, message: `Task ${existing.taskNumber} deleted` };
  }

  private formatTask(task: any) {
    const now = new Date();
    const isOverdue = task.status !== 'COMPLETED' && new Date(task.dueDate) < now;

    // Display friendly statuses
    const statusMap: Record<string, string> = {
      NOT_STARTED: 'Not Started',
      IN_PROGRESS: 'In Progress',
      COMPLETED: 'Completed',
      OVERDUE: 'Overdue',
    };

    const priorityMap: Record<string, string> = {
      HIGH: 'High',
      MEDIUM: 'Medium',
      LOW: 'Low',
    };

    return {
      id: task.id,
      taskNumber: task.taskNumber,
      title: task.title,
      description: task.description || '',
      priority: priorityMap[task.priority] || task.priority,
      status: isOverdue ? 'Overdue' : statusMap[task.status] || task.status,
      dueDate: task.dueDate.toISOString ? task.dueDate.toISOString() : task.dueDate,
      assignedTo: task.assignedToName || 'Unassigned',
      assignedUserId: task.assignedUserId,
      createdBy: task.createdByName || 'System',
      createdById: task.createdById,
      createdAt: task.createdAt.toISOString ? task.createdAt.toISOString() : task.createdAt,
      completedAt: task.completedAt ? (task.completedAt.toISOString ? task.completedAt.toISOString() : task.completedAt) : null,
      completedReason: task.completedReason,
      linkedRecord: task.linkedRecordType && task.linkedRecordId ? `${task.linkedRecordType} #${task.linkedRecordId}` : undefined,
      linkedRecordType: task.linkedRecordType || undefined,
      leadId: task.leadId || undefined,
      contactId: task.contactId || undefined,
      organizationId: task.organizationId || undefined,
      dealId: task.dealId || undefined,
      lead: task.lead,
      contact: task.contact,
      organization: task.organization,
      deal: task.deal,
    };
  }

  // =========================================================================
  // 2. FOLLOW-UPS MANAGEMENT
  // =========================================================================

  /**
   * Schedules a follow-up with SLA tracking and durable reminder outbox.
   */
  async createFollowUp(tenantId: string, input: CreateFollowUpInput, actor?: OperationsActor) {
    // 1. Verify Assignee
    let assignedUserName: string | null = null;
    if (input.assignedUserId) {
      const membership = await prisma.tenantMembership.findFirst({
        where: { tenantId, userId: input.assignedUserId, status: 'ACTIVE' },
        include: { user: true },
      });
      if (!membership) {
        throw new BadRequestError('Assignee must be an active member of the same tenant');
      }
      assignedUserName = membership.user
        ? `${membership.user.firstName} ${membership.user.lastName || ''}`.trim()
        : null;
    } else if (input.agent) {
      assignedUserName = input.agent;
    }

    // 2. Resolve Linked Entity Contact Info
    let leadId = input.leadId;
    let contactId = input.contactId;
    let organizationId = input.organizationId;
    let dealId = input.dealId;
    let contactName = input.contactName;
    let contactPhone = input.contactPhone;
    let contactEmail = input.contactEmail;

    if (input.linkedRecordType && input.linkedRecordId) {
      if (input.linkedRecordType === 'lead') leadId = input.linkedRecordId;
      if (input.linkedRecordType === 'contact') contactId = input.linkedRecordId;
      if (input.linkedRecordType === 'organization') organizationId = input.linkedRecordId;
      if (input.linkedRecordType === 'deal') dealId = input.linkedRecordId;
    }

    if (leadId) {
      const lead = await prisma.lead.findFirst({ where: { id: leadId, tenantId } });
      if (!lead) throw new BadRequestError(`Lead ${leadId} not found in this tenant`);
      if (!contactName) contactName = lead.name;
      if (!contactPhone) contactPhone = lead.phone || undefined;
      if (!contactEmail) contactEmail = lead.email || undefined;
    } else if (contactId) {
      const contact = await prisma.contact.findFirst({ where: { id: contactId, tenantId, deletedAt: null } });
      if (!contact) throw new BadRequestError(`Contact ${contactId} not found in this tenant`);
      if (!contactName) contactName = contact.name;
      if (!contactPhone) contactPhone = contact.phone || undefined;
      if (!contactEmail) contactEmail = contact.email || undefined;
    }

    const normType = (input.type.toUpperCase() as any);
    const normStatus = (input.status.toUpperCase() as any);
    const title = input.title || `Follow-up ${normType} with ${contactName || 'Lead'}`;

    const { followUp: createdFollowUp, formatted, outbox } = await prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.create({
        data: {
          tenantId,
          title,
          type: normType,
          status: normStatus,
          scheduledAt: input.scheduledAt,
          notes: input.notes || input.reason || null,
          assignedUserId: input.assignedUserId || null,
          assignedToName: assignedUserName,
          createdById: actor?.id || null,
          createdByName: actor?.name || 'System',
          linkedRecordType: input.linkedRecordType || null,
          linkedRecordId: input.linkedRecordId || null,
          leadId: leadId || null,
          contactId: contactId || null,
          organizationId: organizationId || null,
          dealId: dealId || null,
        },
      });

      // Create Outbox Reminder Job (15m before)
      const reminderTime = new Date(input.scheduledAt.getTime() - 15 * 60 * 1000);
      await tx.reminderJob.create({
        data: {
          tenantId,
          followUpId: followUp.id,
          channel: 'IN_APP',
          status: 'PENDING',
          scheduledFor: reminderTime > new Date() ? reminderTime : input.scheduledAt,
          recipientId: input.assignedUserId || actor?.id || null,
          payload: JSON.stringify({
            title: `Follow-up Alert: ${followUp.title}`,
            type: followUp.type,
            scheduledAt: followUp.scheduledAt.toISOString(),
          }),
        },
      });

      // Record Journey Event
      const linkedType = input.linkedRecordType || (leadId ? 'lead' : contactId ? 'contact' : organizationId ? 'organization' : dealId ? 'deal' : null);
      const linkedId = input.linkedRecordId || leadId || contactId || organizationId || dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'FOLLOWUP_SCHEDULED',
            newState: normStatus,
            description: `Follow-up [${normType}] scheduled for ${followUp.scheduledAt.toLocaleString()}`,
            metadata: { followUpId: followUp.id, type: normType, notes: followUp.notes },
          },
          actor,
          tx
        );
      }

      const formatted = this.formatFollowUp(followUp, { contactName, contactPhone, contactEmail });
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.followup.scheduled',
        entityId: followUp.id,
        entityType: 'followup',
        data: { status: followUp.status, scheduledAt: followUp.scheduledAt.toISOString() },
      });
      return { followUp, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.followup.scheduled',
      entityId: createdFollowUp.id,
      entityType: 'followup',
      data: { status: createdFollowUp.status, scheduledAt: createdFollowUp.scheduledAt.toISOString() },
    });
    return formatted;
  }

  /**
   * Retrieves paginated follow-ups with real-time SLA countdown.
   */
  async getFollowUps(tenantId: string, query: QueryFollowUpsInput) {
    const { status, type, assignedUserId, leadId, contactId, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (status) {
      where.status = status.toUpperCase();
    }
    if (type) {
      where.type = type.toUpperCase();
    }
    if (assignedUserId) {
      where.assignedUserId = assignedUserId;
    }
    if (leadId) where.leadId = leadId;
    if (contactId) where.contactId = contactId;

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { assignedToName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [followUps, total] = await Promise.all([
      prisma.followUp.findMany({
        where,
        orderBy: { scheduledAt: 'asc' },
        include: {
          lead: { select: { id: true, name: true, phone: true, email: true } },
          contact: { select: { id: true, name: true, phone: true, email: true } },
        },
        skip,
        take: limit,
      }),
      prisma.followUp.count({ where }),
    ]);

    const formatted = followUps.map((flw) =>
      this.formatFollowUp(flw, {
        contactName: flw.lead?.name || flw.contact?.name || 'Unknown Contact',
        contactPhone: flw.lead?.phone || flw.contact?.phone || '',
        contactEmail: flw.lead?.email || flw.contact?.email || '',
      })
    );

    return {
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves single follow-up by ID.
   */
  async getFollowUpById(tenantId: string, followUpId: string) {
    const followUp = await prisma.followUp.findFirst({
      where: { id: followUpId, tenantId },
      include: {
        lead: { select: { id: true, name: true, phone: true, email: true } },
        contact: { select: { id: true, name: true, phone: true, email: true } },
        organization: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true } },
      },
    });

    if (!followUp) {
      throw new NotFoundError(`Follow-up ${followUpId} not found`);
    }

    return this.formatFollowUp(followUp, {
      contactName: followUp.lead?.name || followUp.contact?.name || 'Unknown',
      contactPhone: followUp.lead?.phone || followUp.contact?.phone || '',
      contactEmail: followUp.lead?.email || followUp.contact?.email || '',
    });
  }

  /**
   * Reschedules a follow-up with audit reason.
   */
  async rescheduleFollowUp(
    tenantId: string,
    followUpId: string,
    input: RescheduleFollowUpInput,
    actor?: OperationsActor
  ) {
    const existing = await prisma.followUp.findFirst({ where: { id: followUpId, tenantId } });
    if (!existing) throw new NotFoundError(`Follow-up ${followUpId} not found`);

    const { updated: updatedFollowUp, formatted, outbox } = await prisma.$transaction(async (tx) => {
      const updated = await tx.followUp.update({
        where: { id: followUpId },
        data: {
          scheduledAt: input.newScheduledAt,
          status: 'RESCHEDULED',
          rescheduledReason: input.rescheduledReason,
        },
      });

      // Update pending reminder job
      const reminderTime = new Date(input.newScheduledAt.getTime() - 15 * 60 * 1000);
      await tx.reminderJob.updateMany({
        where: { followUpId, status: 'PENDING' },
        data: {
          scheduledFor: reminderTime > new Date() ? reminderTime : input.newScheduledAt,
          payload: JSON.stringify({
            title: `Rescheduled Follow-up Alert: ${updated.title}`,
            type: updated.type,
            scheduledAt: updated.scheduledAt.toISOString(),
            reason: input.rescheduledReason,
          }),
        },
      });

      // Record Journey Event
      const linkedType = updated.linkedRecordType || (updated.leadId ? 'lead' : updated.contactId ? 'contact' : updated.organizationId ? 'organization' : updated.dealId ? 'deal' : null);
      const linkedId = updated.linkedRecordId || updated.leadId || updated.contactId || updated.organizationId || updated.dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'FOLLOWUP_RESCHEDULED',
            previousState: existing.status,
            newState: 'RESCHEDULED',
            description: `Follow-up rescheduled to ${updated.scheduledAt.toLocaleString()}. Reason: ${input.rescheduledReason}`,
            metadata: { followUpId, oldScheduledAt: existing.scheduledAt, newScheduledAt: updated.scheduledAt, reason: input.rescheduledReason },
          },
          actor,
          tx
        );
      }

      const formatted = this.formatFollowUp(updated);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.followup.updated',
        entityId: updated.id,
        entityType: 'followup',
        data: { status: updated.status, scheduledAt: updated.scheduledAt.toISOString() },
      });
      return { updated, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.followup.updated',
      entityId: updatedFollowUp.id,
      entityType: 'followup',
      data: { status: updatedFollowUp.status, scheduledAt: updatedFollowUp.scheduledAt.toISOString() },
    });
    return formatted;
  }

  /**
   * Completes a follow-up.
   */
  async completeFollowUp(tenantId: string, followUpId: string, input: CompleteFollowUpInput, actor?: OperationsActor) {
    const existing = await prisma.followUp.findFirst({ where: { id: followUpId, tenantId } });
    if (!existing) throw new NotFoundError(`Follow-up ${followUpId} not found`);

    const { updated: completedFollowUp, formatted, outbox } = await prisma.$transaction(async (tx) => {
      const updated = await tx.followUp.update({
        where: { id: followUpId },
        data: {
          status: 'DONE',
          completedAt: new Date(),
          doneReason: input.doneReason || 'Follow-up completed successfully',
        },
      });

      // Cancel pending reminders
      await tx.reminderJob.updateMany({
        where: { followUpId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      // Record Journey Event
      const linkedType = updated.linkedRecordType || (updated.leadId ? 'lead' : updated.contactId ? 'contact' : updated.organizationId ? 'organization' : updated.dealId ? 'deal' : null);
      const linkedId = updated.linkedRecordId || updated.leadId || updated.contactId || updated.organizationId || updated.dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'FOLLOWUP_COMPLETED',
            previousState: existing.status,
            newState: 'DONE',
            description: `Follow-up [${updated.type}] completed: ${input.doneReason || 'Success'}`,
            metadata: { followUpId, doneReason: input.doneReason },
          },
          actor,
          tx
        );
      }

      const formatted = this.formatFollowUp(updated);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.followup.updated',
        entityId: updated.id,
        entityType: 'followup',
        data: { status: updated.status, scheduledAt: updated.scheduledAt?.toISOString?.() || null },
      });
      return { updated, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.followup.updated',
      entityId: completedFollowUp.id,
      entityType: 'followup',
      data: { status: completedFollowUp.status, scheduledAt: completedFollowUp.scheduledAt?.toISOString?.() || null },
    });
    return formatted;
  }

  /**
   * Cancels a follow-up with reason.
   */
  async cancelFollowUp(tenantId: string, followUpId: string, input: CancelFollowUpInput, actor?: OperationsActor) {
    const existing = await prisma.followUp.findFirst({ where: { id: followUpId, tenantId } });
    if (!existing) throw new NotFoundError(`Follow-up ${followUpId} not found`);

    return await prisma.$transaction(async (tx) => {
      const updated = await tx.followUp.update({
        where: { id: followUpId },
        data: {
          status: 'CANCELLED',
          cancelledReason: input.cancelledReason,
        },
      });

      // Cancel pending reminders
      await tx.reminderJob.updateMany({
        where: { followUpId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      // Record Journey Event
      const linkedType = updated.linkedRecordType || (updated.leadId ? 'lead' : updated.contactId ? 'contact' : updated.organizationId ? 'organization' : updated.dealId ? 'deal' : null);
      const linkedId = updated.linkedRecordId || updated.leadId || updated.contactId || updated.organizationId || updated.dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: 'FOLLOWUP_CANCELLED',
            previousState: existing.status,
            newState: 'CANCELLED',
            description: `Follow-up [${updated.type}] cancelled. Reason: ${input.cancelledReason}`,
            metadata: { followUpId, cancelledReason: input.cancelledReason },
          },
          actor,
          tx
        );
      }

      return this.formatFollowUp(updated);
    });
  }

  /**
   * Deletes a follow-up.
   */
  async deleteFollowUp(tenantId: string, followUpId: string) {
    const existing = await prisma.followUp.findFirst({ where: { id: followUpId, tenantId } });
    if (!existing) throw new NotFoundError(`Follow-up ${followUpId} not found`);

    await prisma.$transaction(async (tx) => {
      await tx.reminderJob.deleteMany({ where: { followUpId } });
      await tx.followUp.delete({ where: { id: followUpId } });
    });

    return { success: true, message: `Follow-up ${followUpId} deleted` };
  }

  private formatFollowUp(flw: any, extra?: { contactName?: string; contactPhone?: string; contactEmail?: string }) {
    const scheduledDate = new Date(flw.scheduledAt);
    const { ageCountdown, isOverdue } = computeAgeCountdown(scheduledDate);

    const typeMap: Record<string, string> = {
      CALL: 'Call',
      EMAIL: 'Email',
      MEETING: 'Meeting',
      WALKIN: 'Walkin',
    };

    const statusMap: Record<string, string> = {
      PLANNED: 'Planned',
      RESCHEDULED: 'Rescheduled',
      PENDING: 'Pending',
      MISSED: 'Missed',
      DONE: 'Done',
      CANCELLED: 'Cancelled',
    };

    return {
      id: flw.id,
      title: flw.title,
      contactName: extra?.contactName || flw.contactName || 'Valued Client',
      contactPhone: extra?.contactPhone || flw.contactPhone || '',
      contactEmail: extra?.contactEmail || flw.contactEmail || '',
      type: typeMap[flw.type] || flw.type,
      scheduledAt: scheduledDate.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      scheduledTimestamp: scheduledDate.getTime(),
      ageCountdown,
      isOverdue: flw.status !== 'DONE' && flw.status !== 'CANCELLED' ? isOverdue : false,
      status: statusMap[flw.status] || flw.status,
      subStatus: flw.status === 'DONE' ? 'Done' : isOverdue ? 'Overdue Follow-up' : 'Pending Action',
      agent: flw.assignedToName || 'Unassigned',
      assignedUserId: flw.assignedUserId,
      createdAt: flw.createdAt.toLocaleString ? flw.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : flw.createdAt,
      createdBy: flw.createdByName || 'System',
      createdById: flw.createdById,
      reason: flw.rescheduledReason || flw.doneReason || flw.cancelledReason || flw.notes || '',
      notes: flw.notes,
      leadId: flw.leadId || undefined,
      contactId: flw.contactId || undefined,
      organizationId: flw.organizationId || undefined,
      dealId: flw.dealId || undefined,
    };
  }

  // =========================================================================
  // 3. APPOINTMENTS MANAGEMENT
  // =========================================================================

  async createAppointment(tenantId: string, input: CreateAppointmentInput, actor?: OperationsActor) {
    const serviceId = input.serviceId || input.service_id || null;
    const assignedUserId = input.assignedUserId || input.user_id || null;
    const scheduledDate = input.scheduledDate || input.date || new Date();
    const startTime = input.startTime || input.time || '09:00';

    let assignedUserName: string | null = null;
    if (assignedUserId) {
      const membership = await prisma.tenantMembership.findFirst({
        where: { tenantId, userId: assignedUserId, status: 'ACTIVE' },
        include: { user: true },
      });
      if (!membership) {
        throw new BadRequestError('Assigned user must be an active member of this tenant');
      }
      assignedUserName = membership.user
        ? `${membership.user.firstName} ${membership.user.lastName || ''}`.trim()
        : null;
    }

    const normStatus = (input.status.toUpperCase() as any);

    const appt = await prisma.appointment.create({
      data: {
        tenantId,
        serviceId,
        assignedUserId,
        assignedToName: assignedUserName,
        contactName: input.contactName,
        contactPhone: input.contactPhone || null,
        contactEmail: input.contactEmail || null,
        scheduledDate,
        startTime,
        endTime: input.endTime || null,
        durationMinutes: input.durationMinutes || 30,
        location: input.location || null,
        status: normStatus,
        notes: input.notes || null,
        linkedRecordType: input.linkedRecordType || null,
        linkedRecordId: input.linkedRecordId || null,
        leadId: input.leadId || null,
        contactId: input.contactId || null,
        organizationId: input.organizationId || null,
        dealId: input.dealId || null,
      },
    });

    const formatted = this.formatAppointment(appt);
    crmEventBus.publish({
      tenantId,
      event: 'crm.appointment.scheduled',
      entityId: appt.id,
      entityType: 'appointment',
      data: { status: appt.status },
    });
    return formatted;
  }

  async getAppointments(tenantId: string, query: QueryAppointmentsInput) {
    const { status, assignedUserId, scheduledDate, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (status) where.status = status.toUpperCase();
    if (assignedUserId) where.assignedUserId = assignedUserId;
    if (scheduledDate) where.scheduledDate = new Date(scheduledDate);
    if (search) {
      where.OR = [
        { contactName: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [appts, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        orderBy: [{ scheduledDate: 'asc' }, { startTime: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return {
      data: appts.map((a) => this.formatAppointment(a)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAppointmentById(tenantId: string, id: string) {
    const appt = await prisma.appointment.findFirst({ where: { id, tenantId } });
    if (!appt) throw new NotFoundError(`Appointment ${id} not found`);
    const formatted = this.formatAppointment(appt);
    crmEventBus.publish({
      tenantId,
      event: 'crm.appointment.scheduled',
      entityId: appt.id,
      entityType: 'appointment',
      data: { status: appt.status },
    });
    return formatted;
  }

  async updateAppointment(tenantId: string, id: string, input: UpdateAppointmentInput) {
    const existing = await prisma.appointment.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundError(`Appointment ${id} not found`);

    const data: any = {};
    if (input.serviceId !== undefined) data.serviceId = input.serviceId;
    if (input.contactName) data.contactName = input.contactName;
    if (input.contactPhone !== undefined) data.contactPhone = input.contactPhone;
    if (input.contactEmail !== undefined) data.contactEmail = input.contactEmail;
    if (input.scheduledDate) data.scheduledDate = input.scheduledDate;
    if (input.startTime) data.startTime = input.startTime;
    if (input.endTime !== undefined) data.endTime = input.endTime;
    if (input.durationMinutes !== undefined) data.durationMinutes = input.durationMinutes;
    if (input.location !== undefined) data.location = input.location;
    if (input.status) data.status = input.status.toUpperCase();
    if (input.notes !== undefined) data.notes = input.notes;

    const updated = await prisma.appointment.update({ where: { id }, data });
    return this.formatAppointment(updated);
  }

  async deleteAppointment(tenantId: string, id: string) {
    const existing = await prisma.appointment.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundError(`Appointment ${id} not found`);
    await prisma.appointment.delete({ where: { id } });
    return { success: true, message: `Appointment ${id} deleted` };
  }

  private formatAppointment(appt: any) {
    return {
      id: appt.id,
      service_id: appt.serviceId,
      serviceId: appt.serviceId,
      user_id: appt.assignedUserId,
      userId: appt.assignedUserId,
      assignedTo: appt.assignedToName || 'Unassigned',
      contactName: appt.contactName,
      contactPhone: appt.contactPhone,
      contactEmail: appt.contactEmail,
      date: appt.scheduledDate ? appt.scheduledDate.toISOString().split('T')[0] : '',
      scheduledDate: appt.scheduledDate,
      time: appt.startTime,
      startTime: appt.startTime,
      endTime: appt.endTime,
      durationMinutes: appt.durationMinutes,
      location: appt.location,
      status: appt.status.toLowerCase(),
      statusRaw: appt.status,
      notes: appt.notes,
      createdAt: appt.createdAt,
    };
  }

  // =========================================================================
  // 4. FIELD VISITS & 200M GEOFENCING
  // =========================================================================

  /**
   * Check in to a field visit, calculating distance via Haversine formula and verifying 200m radius.
   */
  async checkIn(tenantId: string, agentUserId: string, input: CheckInFieldVisitInput, actor?: OperationsActor) {
    // 1. Calculate distance between agent location and target site
    const distanceMeters = calculateHaversineDistance(
      input.checkInLat,
      input.checkInLng,
      input.targetLat,
      input.targetLng
    );

    const isVerified = distanceMeters <= 200;

    // Strict Mode: if requested, reject out-of-bounds check-ins with 400 Bad Request
    if (input.strictGeofence && !isVerified) {
      throw new BadRequestError(
        `Geofence verification failed: You are ${Math.round(distanceMeters)}m from the site. Maximum permitted check-in radius is 200m.`
      );
    }

    // 2. Fetch agent details
    const membership = await prisma.tenantMembership.findFirst({
      where: { tenantId, userId: agentUserId },
      include: { user: true },
    });
    const agentName = membership?.user
      ? `${membership.user.firstName} ${membership.user.lastName || ''}`.trim()
      : actor?.name || 'Field Agent';

    return await prisma.$transaction(async (tx) => {
      const visit = await tx.fieldVisit.create({
        data: {
          tenantId,
          agentUserId,
          agentName,
          siteName: input.siteName,
          address: input.address || null,
          targetLat: input.targetLat,
          targetLng: input.targetLng,
          checkInLat: input.checkInLat,
          checkInLng: input.checkInLng,
          distanceMeters,
          isVerified,
          status: isVerified ? 'COMPLETED' : 'REJECTED_GEOFENCE',
          notes: input.notes || null,
          linkedRecordType: input.linkedRecordType || null,
          linkedRecordId: input.linkedRecordId || null,
          leadId: input.leadId || null,
          contactId: input.contactId || null,
          organizationId: input.organizationId || null,
          dealId: input.dealId || null,
        },
      });

      // Record Journey Event if linked to entity
      const linkedType = input.linkedRecordType || (input.leadId ? 'lead' : input.contactId ? 'contact' : input.organizationId ? 'organization' : input.dealId ? 'deal' : null);
      const linkedId = input.linkedRecordId || input.leadId || input.contactId || input.organizationId || input.dealId;
      if (linkedType && linkedId) {
        await this.journeyService.recordEvent(
          tenantId,
          {
            entityType: linkedType as any,
            entityId: linkedId,
            eventType: isVerified ? 'FIELD_VISIT_VERIFIED' : 'FIELD_VISIT_BREACH',
            previousState: undefined,
            newState: visit.status,
            description: `Field visit to "${visit.siteName}" - ${isVerified ? 'Verified' : 'Geofence Breach'} (${Math.round(distanceMeters)}m from site)`,
            metadata: {
              visitId: visit.id,
              distanceMeters,
              isVerified,
              coordinates: { lat: input.checkInLat, lng: input.checkInLng },
            },
          },
          actor,
          tx
        );
      }

      return visit;
    });
  }

  async checkOut(tenantId: string, visitId: string, input: CheckOutFieldVisitInput) {
    const visit = await prisma.fieldVisit.findFirst({ where: { id: visitId, tenantId } });
    if (!visit) throw new NotFoundError(`Field visit ${visitId} not found`);

    const updated = await prisma.fieldVisit.update({
      where: { id: visitId },
      data: {
        checkOutTime: new Date(),
        notes: input.notes ? `${visit.notes ? visit.notes + ' | ' : ''}${input.notes}` : visit.notes,
      },
    });

    return updated;
  }

  async getFieldVisits(tenantId: string, query: QueryFieldVisitsInput) {
    const { agentUserId, isVerified, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (agentUserId) where.agentUserId = agentUserId;
    if (isVerified !== undefined) where.isVerified = isVerified;
    if (search) {
      where.OR = [
        { siteName: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { agentName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [visits, total] = await Promise.all([
      prisma.fieldVisit.findMany({
        where,
        orderBy: { checkInTime: 'desc' },
        skip,
        take: limit,
      }),
      prisma.fieldVisit.count({ where }),
    ]);

    return {
      data: visits,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getFieldVisitById(tenantId: string, id: string) {
    const visit = await prisma.fieldVisit.findFirst({ where: { id, tenantId } });
    if (!visit) throw new NotFoundError(`Field visit ${id} not found`);
    return visit;
  }

  // =========================================================================
  // 5. DURABLE REMINDERS OUTBOX WORKER
  // =========================================================================

  /**
   * Atomically claims due reminders to avoid duplicate processing.
   */
  async claimDueReminders(limit = 20, workerId = 'crm-worker-1', tenantId?: string) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
    const now = new Date();

    // In PostgreSQL / Prisma, claim pending due jobs
    const dueJobs = await prisma.reminderJob.findMany({
      where: {
        ...(tenantId ? { tenantId } : {}),
        status: 'PENDING',
        scheduledFor: { lte: now },
      },
      take: safeLimit,
    });

    if (dueJobs.length === 0) return [];

    const jobIds = dueJobs.map((j) => j.id);

    // Atomically transition status to CLAIMED
    await prisma.reminderJob.updateMany({
      where: {
        id: { in: jobIds },
        status: 'PENDING',
      },
      data: {
        status: 'CLAIMED',
        claimedAt: now,
        claimedBy: workerId,
      },
    });

    return await prisma.reminderJob.findMany({
      where: { id: { in: jobIds }, claimedBy: workerId },
    });
  }

  /**
   * Processes a claimed reminder and marks it as SENT or FAILED.
   */
  async processReminder(reminderId: string, workerId = 'crm-worker-1', tenantId?: string) {
    const job = await prisma.reminderJob.findUnique({ where: { id: reminderId } });
    if (!job || (tenantId && job.tenantId !== tenantId)) {
      throw new NotFoundError(`Reminder ${reminderId} not found`);
    }

    if (job.status === 'SENT') {
      return { success: true, duplicatePrevented: true, reminder: job };
    }

    const scheduledIso = job.scheduledFor ? new Date(job.scheduledFor).toISOString() : 'immediate';
    const idempotencyKey = `reminder:${job.id}:${scheduledIso}`;

    if (reminderDeliveryRegistry.hasDelivered(idempotencyKey)) {
      return { success: true, duplicatePrevented: true, reminder: job };
    }

    try {
      const channel = (job as any).channel || 'IN_APP';
      const provider = reminderDeliveryRegistry.getProvider(channel);
      if (!provider) {
        throw new Error(`No delivery provider configured for channel ${channel}`);
      }

      const delivery = await provider.deliver({
        id: job.id,
        tenantId: job.tenantId,
        channel,
        message: (job as any).message || null,
        followUpId: (job as any).followUpId || null,
        appointmentId: (job as any).appointmentId || null,
        taskId: (job as any).taskId || null,
        idempotencyKey,
      });

      if (!delivery.delivered) {
        throw new Error(delivery.error || 'Reminder delivery unconfirmed by provider');
      }

      reminderDeliveryRegistry.markDelivered(idempotencyKey);

      const sent = await prisma.reminderJob.update({
        where: { id: reminderId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          lastError: null,
        },
      });
      return { success: true, delivery, reminder: sent };
    } catch (err: any) {
      const nextRetry = (job.retryCount || 0) + 1;
      const maxRetries = job.maxRetries || 3;
      const failed = nextRetry >= maxRetries;
      const backoffMs = computeReminderBackoffMs(nextRetry);
      const nextScheduled = new Date(Date.now() + backoffMs);

      await prisma.reminderJob.update({
        where: { id: reminderId },
        data: {
          status: failed ? 'FAILED' : 'PENDING',
          retryCount: nextRetry,
          scheduledFor: failed ? job.scheduledFor : nextScheduled,
          lastError: err?.message || 'Delivery error',
        },
      });

      if (failed) {
        crmEventBus.publish({
          tenantId: job.tenantId,
          event: 'crm.reminder.failed',
          entityId: job.id,
          entityType: 'reminder',
          data: {
            retryCount: nextRetry,
            error: err?.message || 'Delivery error',
          },
        });
      }

      return { success: false, failed, retryCount: nextRetry, error: err?.message };
    }
  }

  /**
   * Lists reminder outbox jobs for a tenant.
   */
  async getReminders(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status) where.status = status.toUpperCase();
    return await prisma.reminderJob.findMany({
      where,
      orderBy: { scheduledFor: 'desc' },
      take: 50,
    });
  }
}

export const operationsService = new OperationsService();
