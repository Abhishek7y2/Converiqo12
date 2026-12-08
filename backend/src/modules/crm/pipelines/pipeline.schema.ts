import { z } from 'zod';

export const StageInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(100),
  order: z.number().int().min(0).default(0),
  probability: z.number().int().min(0).max(100).default(50),
  isWon: z.boolean().default(false),
  isLost: z.boolean().default(false),
  color: z.string().max(50).optional(),
});

export const CreatePipelineSchema = z.object({
  name: z.string().min(1, 'Pipeline name is required').max(150),
  description: z.string().max(255).optional(),
  isDefault: z.boolean().optional().default(false),
  stages: z.array(StageInputSchema).optional(),
});

export const UpdatePipelineSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  description: z.string().max(255).optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const ReorderStagesSchema = z.object({
  stages: z
    .array(
      z.object({
        id: z.string().min(1),
        order: z.number().int().min(0),
      })
    )
    .min(1, 'At least one stage required for reordering'),
});

export const CreateDealSchema = z.object({
  title: z.string().min(1, 'Deal title is required').max(255),
  companyName: z.string().min(1, 'Company name is required').max(255),
  leadName: z.string().min(1, 'Lead name is required').max(200),
  pipelineId: z.string().min(1, 'Pipeline ID is required'),
  stageId: z.string().min(1, 'Stage ID is required'),
  leadId: z.string().max(36).optional(),
  contactId: z.string().max(36).optional(),
  organizationId: z.string().max(36).optional(),
  assignedUserId: z.string().max(36).optional(),
  amount: z.number().nonnegative().optional().default(0),
  currency: z.string().max(10).optional().default('$'),
  probability: z.number().int().min(0).max(100).optional(),
  closeDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional().default('Normal'),
  ownerName: z.string().max(150).optional(),
  notes: z.string().optional(),
});

export const UpdateDealSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  companyName: z.string().min(1).max(255).optional(),
  leadName: z.string().min(1).max(200).optional(),
  pipelineId: z.string().min(1).optional(),
  stageId: z.string().min(1).optional(),
  leadId: z.string().max(36).nullable().optional(),
  contactId: z.string().max(36).nullable().optional(),
  organizationId: z.string().max(36).nullable().optional(),
  assignedUserId: z.string().max(36).nullable().optional(),
  amount: z.number().nonnegative().optional(),
  currency: z.string().max(10).optional(),
  probability: z.number().int().min(0).max(100).optional(),
  closeDate: z.string().datetime().nullable().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/).nullable().optional()),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  ownerName: z.string().max(150).optional(),
  notes: z.string().nullable().optional(),
});

export const UpdateDealStageSchema = z.object({
  targetStageId: z.string().min(1, 'Target stage ID is required'),
  expectedVersion: z.number().int().positive().optional(),
  reason: z.string().optional(),
  wonReason: z.string().optional(),
  lostReason: z.string().optional(),
});

export const ConvertLeadToDealSchema = z.object({
  pipelineId: z.string().optional(),
  stageId: z.string().optional(),
  dealTitle: z.string().max(255).optional(),
  amount: z.number().nonnegative().optional().default(0),
  currency: z.string().max(10).optional().default('$'),
  closeDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
  notes: z.string().optional(),
});

export const ListDealsQuerySchema = z.object({
  pipelineId: z.string().optional(),
  stageId: z.string().optional(),
  search: z.string().optional(),
  status: z.enum(['active', 'won', 'lost', 'all']).optional().default('active'),
  priority: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export type CreatePipelineInput = z.infer<typeof CreatePipelineSchema>;
export type UpdatePipelineInput = z.infer<typeof UpdatePipelineSchema>;
export type ReorderStagesInput = z.infer<typeof ReorderStagesSchema>;
export type CreateDealInput = z.infer<typeof CreateDealSchema>;
export type UpdateDealInput = z.infer<typeof UpdateDealSchema>;
export type UpdateDealStageInput = z.infer<typeof UpdateDealStageSchema>;
export type ConvertLeadToDealInput = z.infer<typeof ConvertLeadToDealSchema>;
export type ListDealsQuery = z.infer<typeof ListDealsQuerySchema>;
