import { z } from 'zod';

export const LeadStatusEnum = z.enum([
  'FRESH',
  'UNTOUCHED',
  'CONTACTED',
  'INTERESTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
  'REVIVED',
]);

export type LeadStatus = z.infer<typeof LeadStatusEnum>;

export const TransitionEntitySchema = z.object({
  targetState: z.string().min(1, 'targetState is required'),
  expectedState: z.string().optional(),
  expectedVersion: z.number().int().optional(),
  reason: z.string().trim().max(1000).optional(),
  remarks: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
  subStatus: z.string().trim().max(100).optional(),
  metadata: z.record(z.any()).optional(),
});

export type TransitionEntityInput = z.infer<typeof TransitionEntitySchema>;

export const GetEntityJourneyByIdParamsSchema = z.object({
  id: z.string().min(1),
});

export const GetEntityJourneyByTypeParamsSchema = z.object({
  entityType: z.enum(['lead', 'deal', 'contact', 'organization', 'account']),
  entityId: z.string().min(1),
});

export const GetEntityJourneyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type GetEntityJourneyQuery = z.infer<typeof GetEntityJourneyQuerySchema>;
