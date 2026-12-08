import { z } from 'zod';

export const GetTimelineQuerySchema = z.object({
  leadId: z.string().min(1).optional(),
  contactId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
  channel: z
    .enum(['CRM', 'WHATSAPP', 'SMS', 'CALL', 'EMAIL', 'WEBCHAT', 'FINANCE', 'WORKFLOW', 'MILESTONE'])
    .optional(),
  eventType: z.string().trim().max(100).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const GetCustomerTimelineParamsSchema = z.object({
  customerType: z.enum(['lead', 'contact']),
  customerId: z.string().min(1),
});

export const GetSessionTimelineParamsSchema = z.object({
  sessionId: z.string().min(1),
});
