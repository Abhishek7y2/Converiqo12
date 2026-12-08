import crypto from 'crypto';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { ForbiddenError, UnauthorizedError } from '../../utils/errors';
import { normalizePhone } from '../crm/leads/lead.normalization';
import { leadService } from '../crm/leads/lead.service';
import { whatsAppGateway } from './whatsapp.gateway';
import { whatsAppAiQueue } from './whatsapp-ai.queue';
import {
  MetaWebhookPayload,
  MetaWebhookMessage,
  MetaWebhookStatus,
} from './whatsapp.types';
import { WebhookChallengeQuery } from './whatsapp.schema';
import { WhatsAppDeliveryStatus, WhatsAppMessageType } from '@prisma/client';

const STATUS_RANK: Record<string, number> = {
  PENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: -1,
};

export class WhatsAppWebhookService {
  /**
   * Verifies the Meta Webhook setup challenge (GET request)
   */
  public verifyWebhookChallenge(query: WebhookChallengeQuery): string {
    const mode = query['hub.mode'];
    const token = query['hub.verify_token'];
    const challenge = query['hub.challenge'];

    if (mode === 'subscribe' && token === env.WHATSAPP_VERIFY_TOKEN) {
      return challenge;
    }

    throw new ForbiddenError('Invalid webhook verification token or mode');
  }

  /**
   * Verifies the raw-byte HMAC-SHA256 signature from Meta (POST request)
   */
  public verifyWebhookSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): boolean {
    if (!signatureHeader) {
      throw new UnauthorizedError('Missing X-Hub-Signature-256 header');
    }

    if (!rawBody || rawBody.length === 0) {
      throw new UnauthorizedError('Empty webhook request body');
    }

    const parts = signatureHeader.split('=');
    if (parts.length !== 2 || parts[0] !== 'sha256') {
      throw new UnauthorizedError('Malformed X-Hub-Signature-256 header format');
    }

    const providedSignatureHex = parts[1];
    const expectedSignatureHex = crypto
      .createHmac('sha256', env.WHATSAPP_APP_SECRET)
      .update(rawBody)
      .digest('hex');

    const providedBuffer = Buffer.from(providedSignatureHex, 'hex');
    const expectedBuffer = Buffer.from(expectedSignatureHex, 'hex');

    if (providedBuffer.length !== expectedBuffer.length) {
      throw new UnauthorizedError('HMAC-SHA256 signature length mismatch');
    }

    const isValid = crypto.timingSafeEqual(providedBuffer, expectedBuffer);
    if (!isValid) {
      throw new UnauthorizedError('Invalid HMAC-SHA256 signature');
    }

    return true;
  }

  /**
   * Processes the parsed Meta Webhook payload
   */
  public async processWebhook(
    rawBody: Buffer,
    payload: MetaWebhookPayload,
    signatureHeader?: string
  ): Promise<{ processed: boolean; messagesCount: number; statusesCount: number }> {
    const rawSha256 = crypto.createHash('sha256').update(rawBody).digest('hex');
    let messagesCount = 0;
    let statusesCount = 0;

    if (!payload.entry || !Array.isArray(payload.entry)) {
      return { processed: false, messagesCount: 0, statusesCount: 0 };
    }

    for (const entry of payload.entry) {
      const wabaId = entry.id;

      for (const change of entry.changes || []) {
        if (change.field !== 'messages' || !change.value) {
          continue;
        }

        const value = change.value;
        const rawPhoneNumberId = value.metadata?.phone_number_id;

        // Resolve tenant and account from WABA ID or Phone Number ID
        const resolved = await this.resolveTenantAndAccount(wabaId, rawPhoneNumberId);
        if (!resolved) {
          // Log unassociated webhook event for auditing
          await prisma.whatsAppWebhookEvent.create({
            data: {
              eventType: 'UNRESOLVED_ACCOUNT',
              payloadSha256: rawSha256,
              signature: signatureHeader || null,
              isVerified: true,
              processed: false,
              error: `Could not resolve WABA ID ${wabaId} or Phone Number ID ${rawPhoneNumberId}`,
            },
          });
          continue;
        }

        const { tenantId, accountId, phoneNumberId } = resolved;

        // 1. Process Inbound Messages
        if (value.messages && Array.isArray(value.messages)) {
          for (const msg of value.messages) {
            const processed = await this.processSingleInboundMessage({
              tenantId,
              accountId,
              phoneNumberId,
              msg,
              contactName: value.contacts?.[0]?.profile?.name,
              rawSha256,
              signatureHeader,
            });
            if (processed) messagesCount++;
          }
        }

        // 2. Process Message Delivery & Read Status Callbacks
        if (value.statuses && Array.isArray(value.statuses)) {
          for (const status of value.statuses) {
            const processed = await this.processSingleStatusUpdate(tenantId, status);
            if (processed) statusesCount++;
          }
        }
      }
    }

    return { processed: true, messagesCount, statusesCount };
  }

  /**
   * Resolves tenant, account and phone number from database
   */
  private async resolveTenantAndAccount(
    wabaId: string,
    phoneNumberId?: string
  ): Promise<{ tenantId: string; accountId: string; phoneNumberId: string } | null> {
    if (phoneNumberId) {
      const phone = await prisma.whatsAppPhoneNumber.findUnique({
        where: { phoneNumberId },
        include: { account: true },
      });
      if (phone) {
        return {
          tenantId: phone.tenantId,
          accountId: phone.accountId,
          phoneNumberId: phone.phoneNumberId,
        };
      }
    }

    const account = await prisma.whatsAppAccount.findFirst({
      where: { wabaId },
      include: {
        phoneNumbers: {
          where: { status: 'CONNECTED' },
          take: 1,
        },
      },
    });

    if (account && account.phoneNumbers.length > 0) {
      return {
        tenantId: account.tenantId,
        accountId: account.id,
        phoneNumberId: account.phoneNumbers[0].phoneNumberId,
      };
    }

    return null;
  }

  /**
   * Ingests an inbound WhatsApp message idempotently with CRM correlation
   */
  private async processSingleInboundMessage(params: {
    tenantId: string;
    accountId: string;
    phoneNumberId: string;
    msg: MetaWebhookMessage;
    contactName?: string;
    rawSha256: string;
    signatureHeader?: string;
  }): Promise<boolean> {
    const { tenantId, accountId, phoneNumberId, msg, contactName, rawSha256, signatureHeader } = params;

    // Idempotency: Check if this providerMessageId has already been recorded
    const existingMsg = await prisma.whatsAppMessage.findUnique({
      where: { providerMessageId: msg.id },
    });
    if (existingMsg) {
      return false; // Skip duplicate message safely
    }

    if (!msg.from || typeof msg.from !== 'string') {
      return false;
    }

    // Record audit event in WhatsAppWebhookEvent (atomic P2002 deduplication)
    try {
      await prisma.whatsAppWebhookEvent.create({
        data: {
          tenantId,
          accountId,
          providerMessageId: msg.id,
          eventType: 'INBOUND_MESSAGE',
          payloadSha256: rawSha256,
          signature: signatureHeader || null,
          isVerified: true,
          processed: true,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        return false; // Duplicate delivery handled idempotently
      }
      throw err;
    }

    const normPhone = normalizePhone(msg.from) || (msg.from.startsWith('+') ? msg.from : `+${msg.from}`);
    const parsedTs = Number.parseInt(String(msg.timestamp || ''), 10);
    const messageDate = Number.isFinite(parsedTs) && parsedTs > 0 ? new Date(parsedTs * 1000) : new Date();
    const serviceWindowExpiresAt = new Date(messageDate.getTime() + 24 * 60 * 60 * 1000);
    const bodyText = this.extractBody(msg);
    const msgType = this.mapMessageType(msg.type);

    // CRM Customer Correlation: Contact -> Lead -> Create Lead
    let contactId: string | null = null;
    let leadId: string | null = null;

    const existingContact = await prisma.contact.findFirst({
      where: {
        tenantId,
        normalizedPhone: normPhone,
      },
    });

    if (existingContact) {
      contactId = existingContact.id;
    } else {
      const existingLead = await prisma.lead.findFirst({
        where: {
          tenantId,
          normalizedPhone: normPhone,
        },
      });

      if (existingLead) {
        leadId = existingLead.id;
      } else {
        // Auto-create CRM lead for new inbound inquiries
        try {
          const leadResult = await leadService.createLead(
            tenantId,
            {
              firstName: contactName?.split(' ')[0] || 'WhatsApp',
              lastName: contactName?.split(' ').slice(1).join(' ') || normPhone,
              name: contactName || `WhatsApp ${normPhone}`,
              phone: normPhone,
              source: 'WHATSAPP',
              sourceType: 'Inbound',
              status: 'FRESH',
              policy: 're_enquire',
            },
            { name: 'WhatsApp Cloud Inbound' }
          );
          if (leadResult?.lead) {
            leadId = leadResult.lead.id;
          }
        } catch {
          // If lead creation has a conflict or error, proceed without blocking message ingestion
        }
      }
    }

    // Upsert WhatsAppConversation
    const conversation = await prisma.whatsAppConversation.upsert({
      where: {
        tenantId_phoneNumberId_normalizedCustomerPhone: {
          tenantId,
          phoneNumberId,
          normalizedCustomerPhone: normPhone,
        },
      },
      update: {
        lastInboundAt: messageDate,
        serviceWindowExpiresAt,
        unreadCount: { increment: 1 },
        lastMessageText: bodyText,
        lastMessageTime: messageDate,
        lastMessageDirection: 'INBOUND',
        status: 'OPEN',
        ...(contactId ? { contactId } : {}),
        ...(leadId ? { leadId } : {}),
        ...(contactName ? { customerName: contactName } : {}),
      },
      create: {
        tenantId,
        accountId,
        phoneNumberId,
        customerPhone: msg.from,
        normalizedCustomerPhone: normPhone,
        customerName: contactName || null,
        contactId,
        leadId,
        lastInboundAt: messageDate,
        serviceWindowExpiresAt,
        unreadCount: 1,
        lastMessageText: bodyText,
        lastMessageTime: messageDate,
        lastMessageDirection: 'INBOUND',
        status: 'OPEN',
      },
      include: {
        contact: true,
        lead: true,
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    // Create WhatsAppMessage record
    const savedMessage = await prisma.whatsAppMessage.create({
      data: {
        tenantId,
        conversationId: conversation.id,
        providerMessageId: msg.id,
        direction: 'INBOUND',
        type: msgType,
        body: bodyText,
        mediaUrl: msg.image?.link || msg.document?.link || msg.video?.link || null,
        mediaType: msg.image?.mime_type || msg.document?.mime_type || msg.video?.mime_type || null,
        status: 'DELIVERED',
        deliveredAt: messageDate,
        rawPayload: JSON.stringify(msg),
      },
    });

    // Broadcast real-time event to connected agents in this tenant
    whatsAppGateway.broadcastToTenant(tenantId, 'inbox:new_message', {
      conversation,
      message: savedMessage,
    });

    // Dispatch inbound TEXT message to BullMQ WhatsApp AI Orchestrator (unless human agent assigned)
    if (msgType === 'TEXT' && bodyText.trim() && !conversation.assignedUserId) {
      await whatsAppAiQueue.enqueueInboundReply({
        tenantId,
        conversationId: conversation.id,
        inboundMessageId: savedMessage.id,
        customerPhone: conversation.customerPhone,
        messageText: bodyText.trim(),
      });
    }

    return true;
  }

  /**
   * Updates message delivery and read receipts monotonically
   */
  private async processSingleStatusUpdate(tenantId: string, statusUpdate: MetaWebhookStatus): Promise<boolean> {
    const existingMsg = await prisma.whatsAppMessage.findUnique({
      where: { providerMessageId: statusUpdate.id },
    });

    if (!existingMsg) {
      return false;
    }

    const newStatus = this.mapDeliveryStatus(statusUpdate.status);
    const currentRank = STATUS_RANK[existingMsg.status] ?? 0;
    const newRank = STATUS_RANK[newStatus] ?? 0;

    // Monotonic guard: do not revert a higher status (e.g. READ back to DELIVERED)
    const shouldUpdateStatus = newStatus === 'FAILED' ? true : newRank > currentRank;
    const statusTimestamp = new Date(parseInt(statusUpdate.timestamp, 10) * 1000);

    const updateData: any = {};
    if (shouldUpdateStatus) {
      updateData.status = newStatus;
    }

    if (newStatus === 'SENT' && !existingMsg.sentAt) {
      updateData.sentAt = statusTimestamp;
    } else if (newStatus === 'DELIVERED' && !existingMsg.deliveredAt) {
      updateData.deliveredAt = statusTimestamp;
    } else if (newStatus === 'READ') {
      updateData.readAt = statusTimestamp;
      if (!existingMsg.deliveredAt) {
        updateData.deliveredAt = statusTimestamp;
      }
    } else if (newStatus === 'FAILED') {
      updateData.errorCode = statusUpdate.errors?.[0]?.code ? String(statusUpdate.errors[0].code) : null;
      updateData.errorMessage = statusUpdate.errors?.[0]?.message || statusUpdate.errors?.[0]?.title || 'Failed';
    }

    if (Object.keys(updateData).length === 0) {
      return false;
    }

    const updated = await prisma.whatsAppMessage.update({
      where: { id: existingMsg.id },
      data: updateData,
    });

    // Broadcast status update event
    whatsAppGateway.broadcastToTenant(tenantId, 'inbox:message_status_updated', {
      conversationId: existingMsg.conversationId,
      messageId: existingMsg.id,
      providerMessageId: statusUpdate.id,
      status: updated.status,
      timestamp: statusTimestamp.toISOString(),
    });

    return true;
  }

  private extractBody(msg: MetaWebhookMessage): string {
    if (msg.text?.body) return msg.text.body;
    if (msg.interactive?.button_reply?.title) return msg.interactive.button_reply.title;
    if (msg.interactive?.list_reply?.title) return msg.interactive.list_reply.title;
    if (msg.image) return msg.image.caption || '[Image]';
    if (msg.document) return msg.document.filename || '[Document]';
    if (msg.video) return msg.video.caption || '[Video]';
    if (msg.audio) return '[Audio]';
    return `[${msg.type || 'Message'}]`;
  }

  private mapMessageType(type: string): WhatsAppMessageType {
    switch (type?.toLowerCase()) {
      case 'text': return WhatsAppMessageType.TEXT;
      case 'image': return WhatsAppMessageType.IMAGE;
      case 'video': return WhatsAppMessageType.VIDEO;
      case 'audio': return WhatsAppMessageType.AUDIO;
      case 'document': return WhatsAppMessageType.DOCUMENT;
      case 'interactive': return WhatsAppMessageType.INTERACTIVE;
      case 'location': return WhatsAppMessageType.LOCATION;
      case 'contacts': return WhatsAppMessageType.CONTACTS;
      default: return WhatsAppMessageType.TEXT;
    }
  }

  private mapDeliveryStatus(status: string): WhatsAppDeliveryStatus {
    switch (status?.toLowerCase()) {
      case 'sent': return WhatsAppDeliveryStatus.SENT;
      case 'delivered': return WhatsAppDeliveryStatus.DELIVERED;
      case 'read': return WhatsAppDeliveryStatus.READ;
      case 'failed': return WhatsAppDeliveryStatus.FAILED;
      default: return WhatsAppDeliveryStatus.PENDING;
    }
  }
}

export const whatsAppWebhookService = new WhatsAppWebhookService();
