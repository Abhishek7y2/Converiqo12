import { prisma } from '../../config/database';
import { NotFoundError, ValidationError } from '../../utils/errors';
import {
  CustomerJourneyTimelineEvent,
  CustomerJourneyTimelineResponse,
  CustomerSummary,
  GetTimelineQuery,
  JourneySourceChannel,
  SessionSummary,
} from './journey.types';

export class CustomerJourneyService {
  /**
   * Aggregates customer interactions into a deterministic chronological timeline.
   * Strict tenant isolation, safe summarization, and bounded pagination.
   */
  public async getCustomerTimeline(
    tenantId: string,
    query: GetTimelineQuery
  ): Promise<CustomerJourneyTimelineResponse> {
    const { leadId, contactId, sessionId, channel, eventType, startDate, endDate } = query;

    if (!leadId && !contactId && !sessionId) {
      throw new ValidationError('At least one of leadId, contactId, or sessionId must be provided.');
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const order = query.order || 'desc';

    let customerSummary: CustomerSummary | null = null;
    let sessionSummary: SessionSummary | null = null;

    // 1. Verify entity existence and tenant ownership
    if (leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: leadId, tenantId },
      });
      if (!lead) {
        throw new NotFoundError(`Lead with ID "${leadId}" not found in this tenant.`);
      }
      customerSummary = {
        type: 'lead',
        id: lead.id,
        name: lead.name || `${lead.firstName} ${lead.lastName || ''}`.trim(),
        email: lead.email,
        phone: lead.phone,
        company: lead.companyName,
        status: lead.status,
      };
    } else if (contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, tenantId, deletedAt: null },
      });
      if (!contact) {
        throw new NotFoundError(`Contact with ID "${contactId}" not found in this tenant.`);
      }
      customerSummary = {
        type: 'contact',
        id: contact.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        status: contact.status,
      };
    }

    let resolvedSessionId: string | null = null;
    if (sessionId) {
      const conv =
        (await prisma.inboxConversation.findFirst({
          where: { id: sessionId, tenantId, deletedAt: null },
        })) ||
        (await prisma.inboxConversation.findFirst({
          where: { channelConversationId: sessionId, tenantId, deletedAt: null },
        }));

      if (!conv) {
        throw new NotFoundError(`Session "${sessionId}" not found in this tenant.`);
      }
      resolvedSessionId = conv.id;
      sessionSummary = {
        id: conv.id,
        channel: conv.channel,
        participantPhone: conv.participantPhone,
        participantEmail: conv.participantEmail,
        participantName: conv.participantName,
        status: conv.status,
      };
    }

    // 2. Build Date Range Filter
    const dateFilter: any = {};
    if (startDate) {
      dateFilter.gte = new Date(startDate);
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate);
    }
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const timelineEvents: CustomerJourneyTimelineEvent[] = [];

    // 3. Query Sources
    if (leadId) {
      // 3.1 Lead CRM Activities
      const activities = await prisma.leadActivity.findMany({
        where: {
          tenantId,
          leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const act of activities) {
        timelineEvents.push({
          id: `crm_act:${act.id}`,
          sourceType: 'CRM_ACTIVITY',
          sourceId: act.id,
          channel: 'CRM',
          eventType: act.eventType,
          timestamp: act.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `CRM Activity: ${act.eventType}`,
          summary: act.description ? act.description.slice(0, 200) : 'Lead activity recorded',
          actor: { id: act.actorId, name: act.actorName, type: 'USER' },
          sourceRef: { entityType: 'lead', entityId: leadId },
        });
      }

      // 3.2 Lead Tasks
      const tasks = await prisma.task.findMany({
        where: {
          tenantId,
          leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const t of tasks) {
        timelineEvents.push({
          id: `task:${t.id}`,
          sourceType: 'TASK',
          sourceId: t.id,
          channel: 'CRM',
          eventType: `TASK_${t.status.toUpperCase()}`,
          timestamp: t.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Task: ${t.title}`,
          summary: t.description ? t.description.slice(0, 200) : `Priority: ${t.priority}`,
          actor: { id: t.assignedUserId, name: t.assignedToName, type: 'USER' },
          sourceRef: { entityType: 'lead', entityId: leadId },
        });
      }

      // 3.3 Lead FollowUps
      const followUps = await prisma.followUp.findMany({
        where: {
          tenantId,
          leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const f of followUps) {
        timelineEvents.push({
          id: `followup:${f.id}`,
          sourceType: 'FOLLOWUP',
          sourceId: f.id,
          channel: 'CRM',
          eventType: `FOLLOWUP_${f.status.toUpperCase()}`,
          timestamp: f.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Follow-up: ${f.title}`,
          summary: `Scheduled for ${f.scheduledAt.toISOString()}`,
          actor: { type: 'USER' },
          sourceRef: { entityType: 'lead', entityId: leadId },
        });
      }

      // 3.4 Lead Appointments
      const appointments = await prisma.appointment.findMany({
        where: {
          tenantId,
          leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const ap of appointments) {
        const timeStr = ap.endTime ? `${ap.startTime} - ${ap.endTime}` : ap.startTime;
        timelineEvents.push({
          id: `appointment:${ap.id}`,
          sourceType: 'APPOINTMENT',
          sourceId: ap.id,
          channel: 'CRM',
          eventType: `APPOINTMENT_${ap.status.toUpperCase()}`,
          timestamp: ap.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Appointment: ${ap.contactName}`,
          summary: `Date: ${ap.scheduledDate.toISOString().split('T')[0]}, Time: ${timeStr}`,
          actor: { id: ap.assignedUserId, name: ap.assignedToName, type: 'USER' },
          sourceRef: { entityType: 'lead', entityId: leadId },
        });
      }

      // 3.5 Lead Inbox Conversations & Activities
      const conversations = await prisma.inboxConversation.findMany({
        where: { tenantId, leadId, deletedAt: null },
        select: { id: true, channel: true },
        take: 50,
      });
      if (conversations.length > 0) {
        const convIds = conversations.map((c: any) => c.id);
        const convMap = new Map(conversations.map((c: any) => [c.id, c.channel]));

        const activities = await prisma.inboxActivity.findMany({
          where: {
            tenantId,
            conversationId: { in: convIds },
            ...(hasDateFilter ? { timestamp: dateFilter } : {}),
          },
          take: 200,
        });

        for (const act of activities) {
          const ch = (convMap.get(act.conversationId) || 'WEBCHAT') as JourneySourceChannel;
          timelineEvents.push({
            id: `inbox_act:${act.id}`,
            sourceType: 'INBOX_ACTIVITY',
            sourceId: act.id,
            channel: ch,
            eventType: `${act.activityType}_${act.status.toUpperCase()}`,
            timestamp: act.timestamp.toISOString(),
            direction: act.direction === 'INBOUND' ? 'INBOUND' : act.direction === 'OUTBOUND' ? 'OUTBOUND' : null,
            title: `${ch} ${act.activityType.toLowerCase()}`,
            summary: act.body ? act.body.slice(0, 200) : `${act.activityType} recorded`,
            actor: {
              id: act.senderId,
              type: act.senderType === 'CUSTOMER' ? 'CUSTOMER' : act.senderType === 'AGENT' ? 'USER' : 'SYSTEM',
            },
            sourceRef: { entityType: 'inbox_conversation', entityId: act.conversationId },
            sessionId: act.conversationId,
          });
        }
      }

      // 3.6 Lead Commercial Orders
      const orders = await prisma.order.findMany({
        where: {
          tenantId,
          leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 100,
      });
      for (const ord of orders) {
        timelineEvents.push({
          id: `order:${ord.id}`,
          sourceType: 'ORDER',
          sourceId: ord.id,
          channel: 'FINANCE',
          eventType: `ORDER_${ord.status.toUpperCase()}`,
          timestamp: ord.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Order #${ord.orderNumber}`,
          summary: `Status: ${ord.status}, Total: ₹${ord.totalAmount}`,
          actor: { type: 'SYSTEM' },
          sourceRef: { entityType: 'order', entityId: ord.id },
        });
      }

      // 3.7 Lead Milestones (EntityJourneyEvents)
      const milestones = await prisma.entityJourneyEvent.findMany({
        where: {
          tenantId,
          entityType: 'lead',
          entityId: leadId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 100,
      });
      for (const m of milestones) {
        timelineEvents.push({
          id: `milestone:${m.id}`,
          sourceType: 'ENTITY_MILESTONE',
          sourceId: m.id,
          channel: 'MILESTONE',
          eventType: m.eventType,
          timestamp: m.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Milestone: ${m.eventType}`,
          summary: m.description || `State transition to ${m.newState || 'current'}`,
          actor: { id: m.actorId, name: m.actorName, type: 'USER' },
          sourceRef: { entityType: 'lead', entityId: leadId },
        });
      }
    } else if (contactId) {
      // 3.8 Contact CRM Activities
      const activities = await prisma.contactActivity.findMany({
        where: {
          tenantId,
          contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const act of activities) {
        timelineEvents.push({
          id: `crm_act:${act.id}`,
          sourceType: 'CRM_ACTIVITY',
          sourceId: act.id,
          channel: 'CRM',
          eventType: act.eventType,
          timestamp: act.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `CRM Activity: ${act.eventType}`,
          summary: act.description ? act.description.slice(0, 200) : 'Contact activity recorded',
          actor: { id: act.actorId, name: act.actorName, type: 'USER' },
          sourceRef: { entityType: 'contact', entityId: contactId },
        });
      }

      // 3.9 Contact Tasks
      const tasks = await prisma.task.findMany({
        where: {
          tenantId,
          contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const t of tasks) {
        timelineEvents.push({
          id: `task:${t.id}`,
          sourceType: 'TASK',
          sourceId: t.id,
          channel: 'CRM',
          eventType: `TASK_${t.status.toUpperCase()}`,
          timestamp: t.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Task: ${t.title}`,
          summary: t.description ? t.description.slice(0, 200) : `Priority: ${t.priority}`,
          actor: { id: t.assignedUserId, name: t.assignedToName, type: 'USER' },
          sourceRef: { entityType: 'contact', entityId: contactId },
        });
      }

      // 3.10 Contact FollowUps
      const followUps = await prisma.followUp.findMany({
        where: {
          tenantId,
          contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const f of followUps) {
        timelineEvents.push({
          id: `followup:${f.id}`,
          sourceType: 'FOLLOWUP',
          sourceId: f.id,
          channel: 'CRM',
          eventType: `FOLLOWUP_${f.status.toUpperCase()}`,
          timestamp: f.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Follow-up: ${f.title}`,
          summary: `Scheduled for ${f.scheduledAt.toISOString()}`,
          actor: { type: 'USER' },
          sourceRef: { entityType: 'contact', entityId: contactId },
        });
      }

      // 3.11 Contact Appointments
      const appointments = await prisma.appointment.findMany({
        where: {
          tenantId,
          contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 200,
      });
      for (const ap of appointments) {
        const timeStr = ap.endTime ? `${ap.startTime} - ${ap.endTime}` : ap.startTime;
        timelineEvents.push({
          id: `appointment:${ap.id}`,
          sourceType: 'APPOINTMENT',
          sourceId: ap.id,
          channel: 'CRM',
          eventType: `APPOINTMENT_${ap.status.toUpperCase()}`,
          timestamp: ap.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Appointment: ${ap.contactName}`,
          summary: `Date: ${ap.scheduledDate.toISOString().split('T')[0]}, Time: ${timeStr}`,
          actor: { id: ap.assignedUserId, name: ap.assignedToName, type: 'USER' },
          sourceRef: { entityType: 'contact', entityId: contactId },
        });
      }

      // 3.12 Contact Inbox Conversations & Activities
      const conversations = await prisma.inboxConversation.findMany({
        where: { tenantId, contactId, deletedAt: null },
        select: { id: true, channel: true },
        take: 50,
      });
      if (conversations.length > 0) {
        const convIds = conversations.map((c: any) => c.id);
        const convMap = new Map(conversations.map((c: any) => [c.id, c.channel]));

        const activities = await prisma.inboxActivity.findMany({
          where: {
            tenantId,
            conversationId: { in: convIds },
            ...(hasDateFilter ? { timestamp: dateFilter } : {}),
          },
          take: 200,
        });

        for (const act of activities) {
          const ch = (convMap.get(act.conversationId) || 'WEBCHAT') as JourneySourceChannel;
          timelineEvents.push({
            id: `inbox_act:${act.id}`,
            sourceType: 'INBOX_ACTIVITY',
            sourceId: act.id,
            channel: ch,
            eventType: `${act.activityType}_${act.status.toUpperCase()}`,
            timestamp: act.timestamp.toISOString(),
            direction: act.direction === 'INBOUND' ? 'INBOUND' : act.direction === 'OUTBOUND' ? 'OUTBOUND' : null,
            title: `${ch} ${act.activityType.toLowerCase()}`,
            summary: act.body ? act.body.slice(0, 200) : `${act.activityType} recorded`,
            actor: {
              id: act.senderId,
              type: act.senderType === 'CUSTOMER' ? 'CUSTOMER' : act.senderType === 'AGENT' ? 'USER' : 'SYSTEM',
            },
            sourceRef: { entityType: 'inbox_conversation', entityId: act.conversationId },
            sessionId: act.conversationId,
          });
        }
      }

      // 3.13 Contact Commercial Orders
      const orders = await prisma.order.findMany({
        where: {
          tenantId,
          contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 100,
      });
      for (const ord of orders) {
        timelineEvents.push({
          id: `order:${ord.id}`,
          sourceType: 'ORDER',
          sourceId: ord.id,
          channel: 'FINANCE',
          eventType: `ORDER_${ord.status.toUpperCase()}`,
          timestamp: ord.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Order #${ord.orderNumber}`,
          summary: `Status: ${ord.status}, Total: ₹${ord.totalAmount}`,
          actor: { type: 'SYSTEM' },
          sourceRef: { entityType: 'order', entityId: ord.id },
        });
      }

      // 3.14 Contact Milestones (EntityJourneyEvents)
      const milestones = await prisma.entityJourneyEvent.findMany({
        where: {
          tenantId,
          entityType: 'contact',
          entityId: contactId,
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        take: 100,
      });
      for (const m of milestones) {
        timelineEvents.push({
          id: `milestone:${m.id}`,
          sourceType: 'ENTITY_MILESTONE',
          sourceId: m.id,
          channel: 'MILESTONE',
          eventType: m.eventType,
          timestamp: m.createdAt.toISOString(),
          direction: 'INTERNAL',
          title: `Milestone: ${m.eventType}`,
          summary: m.description || `State transition to ${m.newState || 'current'}`,
          actor: { id: m.actorId, name: m.actorName, type: 'USER' },
          sourceRef: { entityType: 'contact', entityId: contactId },
        });
      }
    } else if (resolvedSessionId) {
      // 3.15 Session-specific activities
      const activities = await prisma.inboxActivity.findMany({
        where: {
          tenantId,
          conversationId: resolvedSessionId,
          ...(hasDateFilter ? { timestamp: dateFilter } : {}),
        },
        take: 200,
      });

      for (const act of activities) {
        timelineEvents.push({
          id: `inbox_act:${act.id}`,
          sourceType: 'INBOX_ACTIVITY',
          sourceId: act.id,
          channel: (sessionSummary?.channel || 'WEBCHAT') as JourneySourceChannel,
          eventType: `${act.activityType}_${act.status.toUpperCase()}`,
          timestamp: act.timestamp.toISOString(),
          direction: act.direction === 'INBOUND' ? 'INBOUND' : act.direction === 'OUTBOUND' ? 'OUTBOUND' : null,
          title: `${sessionSummary?.channel || 'Session'} ${act.activityType.toLowerCase()}`,
          summary: act.body ? act.body.slice(0, 200) : `${act.activityType} recorded`,
          actor: {
            id: act.senderId,
            type: act.senderType === 'CUSTOMER' ? 'CUSTOMER' : act.senderType === 'AGENT' ? 'USER' : 'SYSTEM',
          },
          sourceRef: { entityType: 'inbox_conversation', entityId: resolvedSessionId },
          sessionId: resolvedSessionId,
        });
      }
    }

    // 4. Apply Channel, EventType & Date Range in-memory filters
    let filteredEvents = timelineEvents;
    if (channel) {
      filteredEvents = filteredEvents.filter((e) => e.channel === channel);
    }
    if (eventType) {
      filteredEvents = filteredEvents.filter((e) => e.eventType.toLowerCase().includes(eventType.toLowerCase()));
    }
    if (startDate) {
      const startIso = new Date(startDate).toISOString();
      filteredEvents = filteredEvents.filter((e) => e.timestamp >= startIso);
    }
    if (endDate) {
      const endIso = new Date(endDate).toISOString();
      filteredEvents = filteredEvents.filter((e) => e.timestamp <= endIso);
    }

    // 5. Deterministic Sort: primary by timestamp, secondary by stable event ID
    filteredEvents.sort((a, b) => {
      const timeDiff =
        order === 'asc'
          ? a.timestamp.localeCompare(b.timestamp)
          : b.timestamp.localeCompare(a.timestamp);

      if (timeDiff !== 0) return timeDiff;
      return order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
    });

    // 6. Pagination
    const total = filteredEvents.length;
    const skip = (page - 1) * limit;
    const paginatedEvents = filteredEvents.slice(skip, skip + limit);

    return {
      success: true,
      customer: customerSummary,
      session: sessionSummary,
      data: paginatedEvents,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const customerJourneyService = new CustomerJourneyService();
