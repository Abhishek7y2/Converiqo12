import { prisma } from '../../config/database';
import { AppError, NotFoundError } from '../../utils/errors';
import { whatsAppGateway } from './whatsapp.gateway';
import { whatsAppMetaClient } from './whatsapp-meta.client';
import {
  ConversationFilterQuery,
  ServiceWindowStatus,
  WhatsAppDashboardMetrics,
} from './whatsapp.types';
import {
  QuickActionBody,
  SendMessageBody,
  UpdateConversationBody,
} from './whatsapp.schema';
import { WhatsAppChatStatus, WhatsAppMessageType } from '@prisma/client';

export class WhatsAppService {
  /**
   * Retrieves high-level dashboard metrics for a tenant
   */
  public async getDashboard(tenantId: string, clockFn: () => Date = () => new Date()): Promise<WhatsAppDashboardMetrics> {
    const now = clockFn();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      accountsCount,
      primaryAccount,
      phoneNumbers,
      totalConversations,
      openConversations,
      resolvedConversations,
      totalInboundMessages,
      totalOutboundMessages,
      deliveredMessages,
      readMessages,
      consumedToday,
      serviceWindowsOpen,
      serviceWindowsExpired,
      wallet,
      groupedAssignments,
    ] = await Promise.all([
      prisma.whatsAppAccount.count({ where: { tenantId } }),
      prisma.whatsAppAccount.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'asc' },
        select: {
          businessName: true,
          status: true,
          messagingLimitTier: true,
        },
      }),
      prisma.whatsAppPhoneNumber.findMany({
        where: { tenantId },
        select: {
          phoneNumberId: true,
          displayPhoneNumber: true,
          verifiedName: true,
          qualityRating: true,
          status: true,
        },
      }),
      prisma.whatsAppConversation.count({ where: { tenantId } }),
      prisma.whatsAppConversation.count({ where: { tenantId, status: 'OPEN' } }),
      prisma.whatsAppConversation.count({ where: { tenantId, status: 'RESOLVED' } }),
      prisma.whatsAppMessage.count({ where: { tenantId, direction: 'INBOUND' } }),
      prisma.whatsAppMessage.count({ where: { tenantId, direction: 'OUTBOUND' } }),
      prisma.whatsAppMessage.count({
        where: {
          tenantId,
          direction: 'OUTBOUND',
          OR: [{ status: 'DELIVERED' }, { status: 'READ' }, { deliveredAt: { not: null } }],
        },
      }),
      prisma.whatsAppMessage.count({
        where: {
          tenantId,
          direction: 'OUTBOUND',
          OR: [{ status: 'READ' }, { readAt: { not: null } }],
        },
      }),
      prisma.whatsAppMessage.count({
        where: {
          tenantId,
          direction: 'OUTBOUND',
          createdAt: { gte: last24h },
        },
      }),
      prisma.whatsAppConversation.count({
        where: {
          tenantId,
          status: 'OPEN',
          serviceWindowExpiresAt: { gt: now },
        },
      }),
      prisma.whatsAppConversation.count({
        where: {
          tenantId,
          status: 'OPEN',
          OR: [
            { serviceWindowExpiresAt: { lte: now } },
            { serviceWindowExpiresAt: null },
          ],
        },
      }),
      prisma.tenantWallet.findUnique({
        where: { tenantId },
        select: { availableBalanceInr: true },
      }),
      prisma.whatsAppConversation.groupBy({
        by: ['assignedUserId'],
        where: { tenantId, assignedUserId: { not: null } },
        _count: { _all: true },
      }),
    ]);

    const userIds = groupedAssignments
      .map((g) => g.assignedUserId)
      .filter((id): id is string => Boolean(id));

    const users = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const assignedChatsByAgent = groupedAssignments
      .map((g) => {
        const u = g.assignedUserId ? userMap.get(g.assignedUserId) : undefined;
        const fullName = [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();
        return {
          userId: g.assignedUserId || 'unassigned',
          name: fullName || u?.email || 'Agent',
          role: 'Agent',
          assignedCount: g._count._all,
        };
      })
      .sort((a, b) => b.assignedCount - a.assignedCount);

    const tier = primaryAccount?.messagingLimitTier || 'TIER_1K';
    const dailyLimit =
      tier === 'TIER_UNLIMITED'
        ? 1000000
        : tier === 'TIER_100K'
        ? 100000
        : tier === 'TIER_10K'
        ? 10000
        : 1000;

    return {
      accountsCount,
      phoneNumbersCount: phoneNumbers.length,
      totalConversations,
      openConversations,
      resolvedConversations,
      totalInboundMessages,
      totalOutboundMessages,
      deliveredMessages,
      readMessages,
      consumedToday,
      dailyLimit,
      messagingLimitTier: tier,
      accountStatus: primaryAccount?.status || 'PENDING',
      businessName: primaryAccount?.businessName || null,
      walletBalanceInr: wallet ? Number(wallet.availableBalanceInr) : 0,
      assignedChatsByAgent,
      serviceWindowsOpen,
      serviceWindowsExpired,
      phoneNumbers,
    };
  }

  /**
   * Starts or resumes a WhatsApp conversation for a customer phone / CRM contact
   */
  public async startConversation(
    tenantId: string,
    input: {
      customerPhone?: string;
      customerName?: string;
      contactId?: string;
      leadId?: string;
      assignedUserId?: string;
    }
  ) {
    const rawPhone = (input.customerPhone || '').trim();
    if (!rawPhone) {
      throw new AppError('customerPhone is required', 400, 'VALIDATION_ERROR');
    }
    const normalizedCustomerPhone = rawPhone.replace(/[^\d+]/g, '');

    const existing = await prisma.whatsAppConversation.findFirst({
      where: {
        tenantId,
        OR: [
          { normalizedCustomerPhone },
          { customerPhone: rawPhone },
        ],
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (existing) {
      if (existing.status === 'ARCHIVED') {
        return prisma.whatsAppConversation.update({
          where: { id: existing.id },
          data: { status: 'OPEN' },
        });
      }
      return existing;
    }

    let phoneRecord = await prisma.whatsAppPhoneNumber.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });

    if (!phoneRecord) {
      let account = await prisma.whatsAppAccount.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'asc' },
      });
      if (!account) {
        account = await prisma.whatsAppAccount.create({
          data: {
            tenantId,
            wabaId: `default-${tenantId}`,
            businessName: 'Workspace WhatsApp',
          },
        });
      }
      phoneRecord = await prisma.whatsAppPhoneNumber.create({
        data: {
          tenantId,
          accountId: account.id,
          phoneNumberId: `default-${tenantId}`,
          displayPhoneNumber: 'Not connected',
          normalizedPhone: '0000000000',
        },
      });
    }

    return prisma.whatsAppConversation.create({
      data: {
        tenantId,
        accountId: phoneRecord.accountId,
        phoneNumberId: phoneRecord.phoneNumberId,
        customerPhone: rawPhone,
        normalizedCustomerPhone,
        customerName: input.customerName?.trim() || null,
        contactId: input.contactId || null,
        leadId: input.leadId || null,
        assignedUserId: input.assignedUserId || null,
        status: 'OPEN',
        lastMessageTime: new Date(),
      },
    });
  }

  /**
   * Lists conversations with pagination, search, status filters, and CRM persona
   */
  public async listConversations(
    tenantId: string,
    query: ConversationFilterQuery,
    clockFn: () => Date = () => new Date()
  ) {
    const now = clockFn();
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.status && query.status !== 'ALL') {
      where.status = query.status as WhatsAppChatStatus;
    }

    if (query.assignedUserId) {
      where.assignedUserId = query.assignedUserId;
    }

    if (query.phoneNumberId) {
      where.phoneNumberId = query.phoneNumberId;
    }

    if (query.search && query.search.trim().length > 0) {
      const s = query.search.trim();
      where.OR = [
        { customerPhone: { contains: s } },
        { normalizedCustomerPhone: { contains: s } },
        { customerName: { contains: s, mode: 'insensitive' } },
        { lastMessageText: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [totalCount, items] = await Promise.all([
      prisma.whatsAppConversation.count({ where }),
      prisma.whatsAppConversation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { lastMessageTime: 'desc' },
        include: {
          contact: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              accountName: true,
              role: true,
              status: true,
            },
          },
          lead: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              companyName: true,
              status: true,
              subStatus: true,
              leadScore: true,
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
          phoneNumber: {
            select: {
              phoneNumberId: true,
              displayPhoneNumber: true,
              verifiedName: true,
            },
          },
        },
      }),
    ]);

    const mappedItems = items.map((conv: any) => {
      const windowStatus = this.calculateServiceWindow(conv.lastInboundAt, conv.serviceWindowExpiresAt, now);
      return {
        ...conv,
        serviceWindow: windowStatus,
        persona: this.formatPersona(conv),
      };
    });

    const totalPages = Math.ceil(totalCount / limit);

    return {
      success: true,
      items: mappedItems,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Retrieves single conversation details, message timeline, and resets unread count
   */
  public async getConversation(
    tenantId: string,
    conversationId: string,
    clockFn: () => Date = () => new Date()
  ) {
    const now = clockFn();

    const conversation = await prisma.whatsAppConversation.findFirst({
      where: {
        id: conversationId,
        tenantId, // Strict tenant boundary
      },
      include: {
        contact: true,
        lead: true,
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        phoneNumber: {
          select: { phoneNumberId: true, displayPhoneNumber: true, verifiedName: true },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundError(`WhatsApp conversation ${conversationId} not found`);
    }

    // Reset unread count on view
    if (conversation.unreadCount > 0) {
      await prisma.whatsAppConversation.update({
        where: { id: conversationId },
        data: { unreadCount: 0 },
      });
      conversation.unreadCount = 0;
    }

    const messages = await prisma.whatsAppMessage.findMany({
      where: {
        tenantId,
        conversationId,
      },
      orderBy: { createdAt: 'asc' },
    });

    const windowStatus = this.calculateServiceWindow(
      conversation.lastInboundAt,
      conversation.serviceWindowExpiresAt,
      now
    );

    return {
      success: true,
      conversation: {
        ...conversation,
        serviceWindow: windowStatus,
        persona: this.formatPersona(conversation),
      },
      messages,
    };
  }

  /**
   * Updates conversation metadata (status, assigned user)
   */
  public async updateConversation(
    tenantId: string,
    conversationId: string,
    input: UpdateConversationBody
  ) {
    const existing = await prisma.whatsAppConversation.findFirst({
      where: { id: conversationId, tenantId },
    });

    if (!existing) {
      throw new NotFoundError(`WhatsApp conversation ${conversationId} not found`);
    }

    const updated = await prisma.whatsAppConversation.update({
      where: { id: conversationId },
      data: {
        ...(input.status ? { status: input.status as WhatsAppChatStatus } : {}),
        ...(input.assignedUserId !== undefined ? { assignedUserId: input.assignedUserId } : {}),
      },
      include: {
        contact: true,
        lead: true,
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    whatsAppGateway.broadcastToTenant(tenantId, 'inbox:conversation_updated', {
      conversation: updated,
    });

    return {
      success: true,
      conversation: updated,
    };
  }

  /**
   * Performs quick actions: RESOLVE, REOPEN, ARCHIVE, BLOCK, ASSIGN
   */
  public async executeQuickAction(
    tenantId: string,
    conversationId: string,
    input: QuickActionBody
  ) {
    let statusUpdate: WhatsAppChatStatus | undefined;
    let assignedUserId: string | undefined;

    switch (input.action) {
      case 'RESOLVE':
        statusUpdate = 'RESOLVED';
        break;
      case 'REOPEN':
        statusUpdate = 'OPEN';
        break;
      case 'ARCHIVE':
        statusUpdate = 'ARCHIVED';
        break;
      case 'BLOCK':
        statusUpdate = 'BLOCKED';
        break;
      case 'ASSIGN':
        assignedUserId = input.assignedUserId;
        break;
    }

    return this.updateConversation(tenantId, conversationId, {
      status: statusUpdate,
      assignedUserId,
    });
  }

  /**
   * Enforces 24-hour service window and stores outbound message
   */
  public async sendMessage(
    tenantId: string,
    conversationId: string,
    input: SendMessageBody,
    clockFn: () => Date = () => new Date()
  ) {
    const now = clockFn();

    const conversation = await prisma.whatsAppConversation.findFirst({
      where: { id: conversationId, tenantId },
    });

    if (!conversation) {
      throw new NotFoundError(`WhatsApp conversation ${conversationId} not found`);
    }

    const windowStatus = this.calculateServiceWindow(
      conversation.lastInboundAt,
      conversation.serviceWindowExpiresAt,
      now
    );

    // Meta WhatsApp Cloud API Policy:
    // Freeform messages (TEXT, IMAGE, VIDEO, etc.) are ONLY allowed within the 24-hour customer service window.
    // If the window has expired, businesses MUST send an approved Meta Template Message.
    if (input.type !== 'TEMPLATE' && !windowStatus.isOpen) {
      throw new AppError(
        '24-hour customer service window expired. Freeform messages are blocked by Meta WhatsApp policy. You must use an approved Meta message template to re-engage this customer.',
        403,
        'SERVICE_WINDOW_EXPIRED',
        {
          templateFallbackUrl: '/whatsapp/templates',
          serviceWindowExpiresAt: conversation.serviceWindowExpiresAt?.toISOString() || null,
          expiredAt: conversation.serviceWindowExpiresAt?.toISOString() || null,
        }
      );
    }

    const messageText = input.text || (input.type === 'TEMPLATE' ? `[Template: ${input.templateName}]` : '');

    // Persist outbound message as PENDING before external Meta Graph API call
    let message = await prisma.whatsAppMessage.create({
      data: {
        tenantId,
        conversationId,
        providerMessageId: `wamid.outbound.${Date.now()}.${Math.random().toString(36).substring(2, 9)}`,
        direction: 'OUTBOUND',
        type: input.type as WhatsAppMessageType,
        body: messageText,
        mediaUrl: input.mediaUrl || null,
        mediaType: input.mediaType || null,
        templateName: input.templateName || null,
        status: 'PENDING',
        sentAt: now,
      },
    });

    // Attempt real Meta Graph API transmission when WHATSAPP_META credential is configured in Vault
    const waPhone = await prisma.whatsAppPhoneNumber
      ?.findFirst?.({
        where: {
          tenantId,
          OR: [
            { phoneNumberId: conversation.phoneNumberId },
            { id: conversation.phoneNumberId },
          ],
        },
        select: { phoneNumberId: true },
      })
      .catch(() => null);

    const resolvedMetaPhoneId =
      waPhone?.phoneNumberId && !waPhone.phoneNumberId.startsWith('default-')
        ? waPhone.phoneNumberId
        : conversation.phoneNumberId && !conversation.phoneNumberId.startsWith('default-')
        ? conversation.phoneNumberId
        : '';

    const metaResult = await whatsAppMetaClient
      .sendMessage({
        tenantId,
        phoneNumberId: resolvedMetaPhoneId,
        toPhone: conversation.customerPhone,
        type: input.type,
        text: messageText,
        mediaUrl: input.mediaUrl || undefined,
        templateName: input.templateName,
      })
      .catch((err) => ({
        sent: false,
        configured: true,
        providerMessageId: undefined as string | undefined,
        error: (err as Error)?.message || 'Meta Graph API call failed',
      }));

    if (metaResult.configured) {
      if (metaResult.sent) {
        message = await prisma.whatsAppMessage.update({
          where: { id: message.id },
          data: {
            status: 'SENT',
            ...(metaResult.providerMessageId ? { providerMessageId: metaResult.providerMessageId } : {}),
          },
        });
      } else {
        message = await prisma.whatsAppMessage.update({
          where: { id: message.id },
          data: {
            status: 'FAILED',
            rawPayload: JSON.stringify({ error: metaResult.error || 'Meta delivery failed' }),
          },
        });
      }
    }

    const updatedConv = await prisma.whatsAppConversation.update({
      where: { id: conversationId },
      data: {
        lastMessageText: messageText,
        lastMessageTime: now,
        lastMessageDirection: 'OUTBOUND',
      },
    });

    whatsAppGateway.broadcastToTenant(tenantId, 'inbox:new_message', {
      conversation: updatedConv,
      message,
    });

    return {
      success: true,
      message,
      serviceWindow: windowStatus,
      metaDelivery: metaResult,
    };
  }

  /**
   * Calculates service window status and countdown
   */
  public calculateServiceWindow(
    lastInboundAt: Date | null,
    serviceWindowExpiresAt: Date | null,
    now: Date
  ): ServiceWindowStatus {
    if (!serviceWindowExpiresAt) {
      return {
        isOpen: false,
        expiresAt: null,
        remainingSeconds: 0,
        lastInboundAt: lastInboundAt?.toISOString() || null,
      };
    }

    const remainingMs = serviceWindowExpiresAt.getTime() - now.getTime();
    const isOpen = remainingMs > 0;
    const remainingSeconds = isOpen ? Math.max(0, Math.floor(remainingMs / 1000)) : 0;

    return {
      isOpen,
      expiresAt: serviceWindowExpiresAt.toISOString(),
      remainingSeconds,
      lastInboundAt: lastInboundAt?.toISOString() || null,
    };
  }

  /**
   * Formats contact persona summary from Contact or Lead
   */
  private formatPersona(conversation: any) {
    if (conversation.contact) {
      return {
        type: 'CONTACT' as const,
        id: conversation.contact.id,
        name: conversation.contact.name,
        email: conversation.contact.email,
        phone: conversation.contact.phone,
        company: conversation.contact.accountName,
        role: conversation.contact.role,
        status: conversation.contact.status,
      };
    }

    if (conversation.lead) {
      return {
        type: 'LEAD' as const,
        id: conversation.lead.id,
        name: conversation.lead.name,
        email: conversation.lead.email,
        phone: conversation.lead.phone,
        company: conversation.lead.companyName,
        subStatus: conversation.lead.subStatus,
        score: conversation.lead.leadScore,
        status: conversation.lead.status,
      };
    }

    return {
      type: 'ANONYMOUS' as const,
      id: null,
      name: conversation.customerName || conversation.customerPhone,
      email: null,
      phone: conversation.customerPhone,
      company: null,
      status: 'NEW',
    };
  }
}

export const whatsAppService = new WhatsAppService();
