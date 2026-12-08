import { prisma } from '../../config/database';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { inboxGateway } from './inbox.gateway';
import {
  InboxConversationStatus,
  ListActivitiesQuery,
  ListConversationsQuery,
} from './inbox.types';

export class InboxService {
  /**
   * List tenant conversations with pagination, sorting, and filters
   */
  public async listConversations(tenantId: string, query: ListConversationsQuery) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (query.channel) {
      where.channel = query.channel;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.assignedUserId) {
      where.assignedUserId = query.assignedUserId;
    }

    if (query.isRead !== undefined) {
      where.isRead = query.isRead;
    }

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      where.OR = [
        { participantPhone: { contains: term, mode: 'insensitive' } },
        { participantName: { contains: term, mode: 'insensitive' } },
        { participantEmail: { contains: term, mode: 'insensitive' } },
        { lastMessagePreview: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, conversations] = await Promise.all([
      prisma.inboxConversation.count({ where }),
      prisma.inboxConversation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { lastActivityAt: 'desc' },
        include: {
          contact: {
            select: {
              id: true,
              name: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
          lead: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              status: true,
            },
          },
          assignedUser: {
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

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: conversations,
    };
  }

  /**
   * Retrieve conversation detail by ID
   */
  public async getConversationById(tenantId: string, conversationId: string) {
    const conversation = await prisma.inboxConversation.findFirst({
      where: {
        id: conversationId,
        tenantId,
        deletedAt: null,
      },
      include: {
        contact: {
          select: {
            id: true,
            name: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
          },
        },
        lead: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            status: true,
          },
        },
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundError(`Conversation "${conversationId}" not found.`);
    }

    return conversation;
  }

  /**
   * List activities / messages for a conversation
   */
  public async listActivities(tenantId: string, conversationId: string, query: ListActivitiesQuery) {
    // Verify conversation existence and tenant ownership
    await this.getConversationById(tenantId, conversationId);

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      conversationId,
    };

    if (query.direction) {
      where.direction = query.direction;
    }

    if (query.activityType) {
      where.activityType = query.activityType;
    }

    const [total, activities] = await Promise.all([
      prisma.inboxActivity.count({ where }),
      prisma.inboxActivity.findMany({
        where,
        skip,
        take: limit,
        orderBy: { timestamp: 'asc' },
      }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: activities,
    };
  }

  /**
   * Assign or unassign conversation
   */
  public async assignConversation(
    tenantId: string,
    conversationId: string,
    assignedUserId: string | null
  ) {
    const conversation = await this.getConversationById(tenantId, conversationId);

    if (assignedUserId) {
      // Verify assigned user is an active member of this tenant
      const membership = await prisma.tenantMembership.findUnique({
        where: {
          tenantId_userId: {
            tenantId,
            userId: assignedUserId,
          },
        },
      });

      if (!membership || membership.status !== 'ACTIVE') {
        throw new ValidationError('Assigned user is not an active member of this organization.');
      }
    }

    const updated = await prisma.inboxConversation.update({
      where: { id: conversation.id },
      data: { assignedUserId },
      include: {
        assignedUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    // Broadcast lightweight real-time notification
    inboxGateway.broadcastToTenant(tenantId, 'inbox:assignment_changed', {
      conversationId: updated.id,
      assignedUserId,
    });

    return updated;
  }

  /**
   * Mark conversation read or unread
   */
  public async updateReadStatus(tenantId: string, conversationId: string, isRead: boolean) {
    const conversation = await this.getConversationById(tenantId, conversationId);

    const updated = await prisma.inboxConversation.update({
      where: { id: conversation.id },
      data: {
        isRead,
        unreadCount: isRead ? 0 : (conversation.unreadCount > 0 ? conversation.unreadCount : 1),
      },
    });

    // Broadcast lightweight real-time notification
    inboxGateway.broadcastToTenant(tenantId, 'inbox:read_status_changed', {
      conversationId: updated.id,
      isRead: updated.isRead,
      unreadCount: updated.unreadCount,
    });

    return updated;
  }

  /**
   * Update conversation status
   */
  public async updateStatus(
    tenantId: string,
    conversationId: string,
    status: InboxConversationStatus
  ) {
    const conversation = await this.getConversationById(tenantId, conversationId);

    const updated = await prisma.inboxConversation.update({
      where: { id: conversation.id },
      data: { status },
    });

    // Broadcast lightweight real-time notification
    inboxGateway.broadcastToTenant(tenantId, 'inbox:conversation_updated', {
      conversationId: updated.id,
      status: updated.status,
    });

    return updated;
  }
}

export const inboxService = new InboxService();
