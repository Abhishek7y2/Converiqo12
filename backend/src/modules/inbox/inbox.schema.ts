import { z } from 'zod';

export const ListConversationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  channel: z.enum(['WHATSAPP', 'SMS', 'CALL', 'EMAIL', 'WEBCHAT']).optional(),
  status: z.enum(['OPEN', 'RESOLVED', 'ARCHIVED', 'CLOSED']).optional(),
  assignedUserId: z.string().min(1).optional(),
  isRead: z
    .preprocess((val) => {
      if (typeof val === 'string') {
        if (val === 'true') return true;
        if (val === 'false') return false;
      }
      return val;
    }, z.boolean())
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const ListActivitiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  direction: z.enum(['INBOUND', 'OUTBOUND', 'MISSED']).optional(),
  activityType: z.enum(['MESSAGE', 'CALL', 'NOTE', 'SYSTEM']).optional(),
});

export const AssignConversationSchema = z.object({
  assignedUserId: z.string().min(1).nullable(),
});

export const UpdateReadStatusSchema = z.object({
  isRead: z.boolean(),
});

export const UpdateStatusSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'ARCHIVED', 'CLOSED']),
});

export const IngestActivitySchema = z.object({
  channel: z.enum(['WHATSAPP', 'SMS', 'CALL', 'EMAIL', 'WEBCHAT']),
  activityType: z.enum(['MESSAGE', 'CALL', 'NOTE', 'SYSTEM']),
  direction: z.enum(['INBOUND', 'OUTBOUND', 'MISSED']).optional(),
  senderType: z.enum(['CUSTOMER', 'AGENT', 'SYSTEM', 'BOT']),
  senderId: z.string().max(255).optional(),
  senderName: z.string().max(255).optional(),
  recipientPhone: z.string().max(50).optional(),
  participantPhone: z.string().max(50).optional(),
  participantEmail: z.string().email().optional(),
  participantName: z.string().max(255).optional(),
  contactId: z.string().min(1).optional(),
  leadId: z.string().min(1).optional(),
  channelConversationId: z.string().max(255).optional(),
  body: z.string().optional(),
  metadata: z.record(z.any()).optional(),
  providerMessageId: z.string().max(255).optional(),
  idempotencyKey: z.string().max(255).optional(),
  timestamp: z.union([z.string().datetime(), z.date()]).optional(),
  status: z.enum(['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'COMPLETED']).optional(),
});
