import { z } from 'zod';

export const CreateJourneyEventSchema = z.object({
  entityType: z.enum(['lead', 'deal', 'contact', 'organization', 'account']),
  entityId: z.string().min(1).max(36),
  eventType: z.string().min(1).max(100),
  previousState: z.string().max(100).optional(),
  newState: z.string().max(100).optional(),
  description: z.string().min(1),
  metadata: z.record(z.any()).or(z.string()).optional(),
});

export const GetJourneyQuerySchema = z.object({
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
});

export type CreateJourneyEventInput = z.infer<typeof CreateJourneyEventSchema>;
export type GetJourneyQuery = z.infer<typeof GetJourneyQuerySchema>;
