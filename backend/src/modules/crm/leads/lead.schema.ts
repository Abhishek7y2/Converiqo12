import { z } from 'zod';

export const leadStatusEnum = z.enum([
  'FRESH',
  'UNTOUCHED',
  'CONTACTED',
  'INTERESTED',
  'QUALIFIED',
  'CONVERTED',
  'LOST',
  'REVIVED',
]);

export type LeadStatus = z.infer<typeof leadStatusEnum>;

export const createLeadSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().max(100).optional().nullable(),
  name: z.string().max(200).optional(),
  email: z.string().email('Invalid email address').optional().nullable(),
  phone: z.string().min(7, 'Phone number too short').max(30).optional().nullable(),
  companyName: z.string().max(255).optional().nullable(),
  source: z.string().max(100).optional().default('Website Direct'),
  sourceType: z.string().max(50).optional().default('Inbound'),
  status: leadStatusEnum.optional().default('FRESH'),
  subStatus: z.string().max(100).optional().nullable(),
  assignedAgentId: z.string().uuid().optional().nullable(),
  policy: z.enum(['reject', 're_enquire']).optional().default('re_enquire'),
  metadata: z.record(z.unknown()).optional().nullable(),
}).refine((data) => data.email || data.phone, {
  message: 'At least one contact method (email or phone) must be provided',
  path: ['phone'],
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const queryLeadsSchema = z.object({
  q: z.string().optional(),
  searchField: z.enum(['Name', 'Phone', 'Email', 'Lead ID', 'Agent', 'All']).optional().default('All'),
  status: z.union([leadStatusEnum, z.literal('All')]).optional().default('All'),
  source: z.string().optional().default('All'),
  assignedAgentId: z.string().optional().default('All'),
  quickTab: z.enum(['TOTAL', 'FRESH', 'RE-ENQUIRED', 'All']).optional().default('All'),
  scoreFilter: z.enum(['Hot', 'Warm', 'Cold', 'All']).optional().default('All'),
  sortBy: z.enum(['Newest', 'Oldest', 'Score', 'Name']).optional().default('Newest'),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type QueryLeadsInput = z.infer<typeof queryLeadsSchema>;

export const updateLeadStatusSchema = z.object({
  status: leadStatusEnum,
  subStatus: z.string().max(100).optional().nullable(),
  remarks: z.string().max(500).optional().nullable(),
});

export type UpdateLeadStatusInput = z.infer<typeof updateLeadStatusSchema>;

export const updateLeadSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().max(100).optional().nullable(),
  name: z.string().max(200).optional(),
  email: z.string().email('Invalid email address').optional().nullable(),
  phone: z.string().min(7).max(30).optional().nullable(),
  companyName: z.string().max(255).optional().nullable(),
  source: z.string().max(100).optional(),
  sourceType: z.string().max(50).optional(),
  status: leadStatusEnum.optional(),
  subStatus: z.string().max(100).optional().nullable(),
  assignedAgentId: z.string().uuid().optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
