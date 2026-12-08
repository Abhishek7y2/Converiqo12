import { prisma } from '../../config/database';
import { ValidationError } from '../../utils/errors';
import { inboxGateway } from './inbox.gateway';
import { IngestActivitySchema } from './inbox.schema';
import { NormalizedInboxEvent } from './inbox.types';

export class InboxIngestionService {
  /**
   * Ingest an activity or message from a trusted internal service.
   * Safe persistence, idempotency, strict tenant validation, and real-time broadcasting.
   */
  public async ingestActivity(
    tenantId: string,
    rawEvent: NormalizedInboxEvent
  ) {
    if (!tenantId) {
      throw new ValidationError('Tenant context is required for inbox ingestion.');
    }

    // 1. Validate schema
    const event = IngestActivitySchema.parse(rawEvent);

    // 2. Validate cross-tenant entity references
    if (event.contactId) {
      const contact = await prisma.contact.findFirst({
        where: { id: event.contactId, tenantId },
      });
      if (!contact) {
        throw new ValidationError(`Referenced contact "${event.contactId}" does not belong to tenant.`);
      }
    }

    if (event.leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: event.leadId, tenantId },
      });
      if (!lead) {
        throw new ValidationError(`Referenced lead "${event.leadId}" does not belong to tenant.`);
      }
    }

    // 3. Idempotency Check via idempotencyKey or providerMessageId
    if (event.idempotencyKey) {
      const existingActivity = await prisma.inboxActivity.findFirst({
        where: { tenantId, idempotencyKey: event.idempotencyKey },
      });

      if (existingActivity) {
        const conversation = await prisma.inboxConversation.findUnique({
          where: { id: existingActivity.conversationId },
        });
        return {
          conversation: conversation!,
          activity: existingActivity,
          duplicate: true,
        };
      }
    }

    if (event.providerMessageId) {
      const existingActivity = await prisma.inboxActivity.findFirst({
        where: { tenantId, providerMessageId: event.providerMessageId },
      });

      if (existingActivity) {
        const conversation = await prisma.inboxConversation.findUnique({
          where: { id: existingActivity.conversationId },
        });
        return {
          conversation: conversation!,
          activity: existingActivity,
          duplicate: true,
        };
      }
    }

    const eventTimestamp = event.timestamp ? new Date(event.timestamp) : new Date();
    const previewText = event.body ? event.body.slice(0, 200) : null;
    const isInbound = event.direction === 'INBOUND';

    // 4. Resolve or create parent conversation
    let conversation = null;

    if (event.channelConversationId) {
      conversation = await prisma.inboxConversation.findUnique({
        where: {
          tenantId_channel_channelConversationId: {
            tenantId,
            channel: event.channel,
            channelConversationId: event.channelConversationId,
          },
        },
      });
    }

    if (!conversation && event.participantPhone) {
      conversation = await prisma.inboxConversation.findFirst({
        where: {
          tenantId,
          channel: event.channel,
          participantPhone: event.participantPhone,
          status: { not: 'CLOSED' },
          deletedAt: null,
        },
        orderBy: { lastActivityAt: 'desc' },
      });
    }

    // 5. Execute atomic transaction: create/update conversation + create activity
    const result = await prisma.$transaction(async (tx) => {
      let activeConversation = conversation;

      if (!activeConversation) {
        // Create new conversation
        activeConversation = await tx.inboxConversation.create({
          data: {
            tenantId,
            channel: event.channel,
            channelConversationId: event.channelConversationId || null,
            participantPhone: event.participantPhone || null,
            participantEmail: event.participantEmail || null,
            participantName: event.participantName || event.senderName || null,
            contactId: event.contactId || null,
            leadId: event.leadId || null,
            status: 'OPEN',
            isRead: !isInbound,
            unreadCount: isInbound ? 1 : 0,
            lastActivityAt: eventTimestamp,
            lastMessagePreview: previewText,
            lastMessageDirection: event.direction || null,
          },
        });
      } else {
        // Update existing conversation
        const updateData: any = {
          lastActivityAt: eventTimestamp,
          lastMessagePreview: previewText,
          lastMessageDirection: event.direction || null,
        };

        if (isInbound) {
          updateData.isRead = false;
          updateData.unreadCount = { increment: 1 };
        }

        if (event.participantName && !activeConversation.participantName) {
          updateData.participantName = event.participantName;
        }
        if (event.contactId && !activeConversation.contactId) {
          updateData.contactId = event.contactId;
        }
        if (event.leadId && !activeConversation.leadId) {
          updateData.leadId = event.leadId;
        }

        activeConversation = await tx.inboxConversation.update({
          where: { id: activeConversation.id },
          data: updateData,
        });
      }

      // Create activity record
      const activity = await tx.inboxActivity.create({
        data: {
          tenantId,
          conversationId: activeConversation.id,
          channel: event.channel,
          activityType: event.activityType,
          direction: event.direction || null,
          senderType: event.senderType,
          senderId: event.senderId || null,
          body: event.body || null,
          metadata: event.metadata || undefined,
          providerMessageId: event.providerMessageId || null,
          idempotencyKey: event.idempotencyKey || null,
          status: event.status || 'SENT',
          timestamp: eventTimestamp,
        },
      });

      return { conversation: activeConversation, activity };
    });

    // 6. Broadcast real-time events to connected tenant WebSocket clients
    inboxGateway.broadcastToTenant(tenantId, 'inbox:activity_created', {
      conversationId: result.conversation.id,
      activityId: result.activity.id,
      channel: result.activity.channel,
      activityType: result.activity.activityType,
      direction: result.activity.direction,
      timestamp: result.activity.timestamp.toISOString(),
    });

    inboxGateway.broadcastToTenant(tenantId, 'inbox:conversation_updated', {
      conversationId: result.conversation.id,
      status: result.conversation.status,
      lastActivityAt: result.conversation.lastActivityAt.toISOString(),
      unreadCount: result.conversation.unreadCount,
      isRead: result.conversation.isRead,
    });

    return {
      conversation: result.conversation,
      activity: result.activity,
      duplicate: false,
    };
  }
}

export const inboxIngestionService = new InboxIngestionService();
