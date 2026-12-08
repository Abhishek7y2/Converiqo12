import { z } from 'zod';

export const FollowUpIntentTypeSchema = z.enum([
  'PURCHASE_INTEREST',
  'INTERNAL_SALES_FOLLOWUP',
  'CUSTOMER_CALLBACK',
  'PRICE_FOLLOWUP',
  'APPOINTMENT_BOOKING',
  'DEMO_BOOKING',
  'NO_FOLLOWUP',
]);

export const CustomerIdentitySchema = z
  .object({
    leadId: z.string().min(1).max(128).optional(),
    name: z.string().min(1).max(200).nullable().optional(),
    phone: z.string().min(6).max(32).nullable().optional(),
    whatsappNumber: z.string().min(6).max(32).nullable().optional(),
    email: z.string().email().max(254).nullable().optional(),
    contactVerified: z.boolean().optional(),
  })
  .strict();

export const ScheduleFollowUpRequestSchema = z
  .object({
    callId: z.string().min(1).max(128),
    sessionId: z.string().min(1).max(128).optional(),
    utterance: z.string().min(1).max(2000).optional(),
    intentType: FollowUpIntentTypeSchema.optional(),
    scheduledAt: z.string().datetime({ offset: true }).optional(),
    timezone: z.string().min(1).max(64).default('Asia/Kolkata'),
    referenceTime: z.string().datetime({ offset: true }).optional(),
    customer: CustomerIdentitySchema,
    productSummary: z.string().max(1000).optional(),
    notes: z.string().max(2000).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const FollowUpStatusParamSchema = z
  .object({
    id: z.string().min(1).max(128),
  })
  .strict();

export type ScheduleFollowUpInput = z.infer<typeof ScheduleFollowUpRequestSchema>;
