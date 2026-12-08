import { z } from 'zod';

export const webhookChallengeSchema = z.object({
  'hub.mode': z.string(),
  'hub.challenge': z.string(),
  'hub.verify_token': z.string(),
});

export const listConversationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['OPEN', 'RESOLVED', 'ARCHIVED', 'BLOCKED', 'ALL']).default('OPEN'),
  assignedUserId: z.string().optional(),
  phoneNumberId: z.string().optional(),
  search: z.string().trim().optional(),
});

export const updateConversationSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'ARCHIVED', 'BLOCKED']).optional(),
  assignedUserId: z.string().nullable().optional(),
});

export const sendMessageSchema = z.object({
  type: z.enum(['TEXT', 'TEMPLATE', 'IMAGE', 'DOCUMENT', 'VIDEO', 'AUDIO']).default('TEXT'),
  text: z.string().trim().optional(),
  templateName: z.string().trim().optional(),
  templateLanguage: z.string().default('en_US').optional(),
  templateComponents: z.any().optional(),
  mediaUrl: z.string().url().optional(),
  mediaType: z.string().optional(),
}).refine((data) => {
  if (data.type === 'TEXT') {
    return !!data.text && data.text.length > 0;
  }
  if (data.type === 'TEMPLATE') {
    return !!data.templateName && data.templateName.length > 0;
  }
  return true;
}, {
  message: 'Text body is required for TEXT messages, templateName is required for TEMPLATE messages',
});

export const quickActionSchema = z.object({
  action: z.enum(['RESOLVE', 'REOPEN', 'ARCHIVE', 'ASSIGN', 'BLOCK']),
  assignedUserId: z.string().optional(),
}).refine((data) => {
  if (data.action === 'ASSIGN') {
    return !!data.assignedUserId;
  }
  return true;
}, {
  message: 'assignedUserId is required when action is ASSIGN',
});

// =========================================================================
// Sprint 11: Templates, Campaigns & Flows Schemas
// =========================================================================

export const templateButtonSchema = z.object({
  type: z.enum(['QUICK_REPLY', 'URL', 'PHONE_NUMBER', 'FLOW']),
  text: z.string().min(1).max(25),
  url: z.string().url().max(2000).optional(),
  phoneNumber: z.string().max(20).optional(),
  flowId: z.string().optional(),
});

export const templateDraftCoreSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[a-z0-9_]+$/, 'Template name must contain only lowercase alphanumeric characters and underscores'),
  category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']).default('MARKETING'),
  language: z.string().min(2).max(20).default('en_US'),
  headerType: z.enum(['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT', 'LOCATION']).default('NONE'),
  headerText: z.string().max(60, 'Header text cannot exceed 60 characters').optional(),
  bodyText: z.string().min(1, 'Body text is required').max(1024, 'Body text cannot exceed 1024 characters'),
  footerText: z
    .string()
    .max(60, 'Footer text cannot exceed 60 characters')
    .optional()
    .refine((val) => !val || !/\{\{\d+\}\}/.test(val), {
      message: 'Footer text cannot contain variables',
    }),
  buttons: z.array(templateButtonSchema).max(10, 'Cannot exceed 10 buttons').optional(),
  variableSamples: z.record(z.string()).optional(),
});

function validateSequentialVariables(bodyText?: string): boolean {
  if (!bodyText) return true;
  const matches = bodyText.match(/\{\{(\d+)\}\}/g) || [];
  const numbers = matches.map((m) => parseInt(m.replace(/\D/g, ''), 10));
  for (let i = 1; i <= numbers.length; i++) {
    if (!numbers.includes(i)) {
      return false;
    }
  }
  return true;
}

export const createTemplateDraftSchema = templateDraftCoreSchema.refine(
  (data) => validateSequentialVariables(data.bodyText),
  {
    message: 'Body variables must be sequential starting from {{1}} (e.g. {{1}}, {{2}})',
    path: ['bodyText'],
  }
);

export const updateTemplateDraftSchema = templateDraftCoreSchema.partial().refine(
  (data) => validateSequentialVariables(data.bodyText),
  {
    message: 'Body variables must be sequential starting from {{1}} (e.g. {{1}}, {{2}})',
    path: ['bodyText'],
  }
);

export const listTemplatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION', 'ALL']).default('ALL'),
  status: z.string().optional(),
  search: z.string().trim().optional(),
});

export const createCampaignDraftSchema = z.object({
  name: z.string().min(1).max(255),
  templateId: z.string().min(1),
  scheduledAt: z.string().datetime().optional(),
});

export const consentEvidenceSchema = z.object({
  purpose: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION', 'ALL']).default('MARKETING'),
  source: z.string().min(1, 'Consent source is required').max(100),
  optInAt: z.union([z.string().datetime(), z.date(), z.string().min(1)]),
  isWithdrawn: z.boolean().default(false),
  withdrawnAt: z.union([z.string().datetime(), z.date(), z.string()]).nullable().optional(),
  proofUrl: z.string().url().max(1000).optional(),
});

export const recipientInputSchema = z.object({
  rawPhone: z.string().min(1).max(50),
  customerName: z.string().max(200).optional(),
  hasMarketingConsent: z.boolean().default(false),
  consentEvidence: consentEvidenceSchema.optional(),
  variables: z.record(z.string()).optional(),
});

export const validateAudienceSchema = z.object({
  recipients: z
    .array(recipientInputSchema)
    .min(1, 'At least one recipient is required')
    .max(10000, 'Batch limit is 10,000 recipients'),
});

export const validateAudienceCsvSchema = z.object({
  csvContent: z
    .string()
    .min(1, 'CSV content cannot be empty')
    .max(5 * 1024 * 1024, 'CSV content exceeds maximum allowed size of 5MB'),
  maxRows: z.number().int().min(1).max(10000).default(10000).optional(),
});

export const listCampaignsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  search: z.string().trim().optional(),
});

export const createFlowDraftSchema = z.object({
  name: z.string().min(1).max(200),
  categories: z.string().default('LEAD_GENERATION'),
  flowJson: z.union([z.string(), z.record(z.unknown())]),
  dataApiVersion: z.string().default('3.0'),
});

export type WebhookChallengeQuery = z.infer<typeof webhookChallengeSchema>;
export type ListConversationsQuery = z.infer<typeof listConversationsQuerySchema>;
export type UpdateConversationBody = z.infer<typeof updateConversationSchema>;
export type SendMessageBody = z.infer<typeof sendMessageSchema>;
export type QuickActionBody = z.infer<typeof quickActionSchema>;

export type CreateTemplateDraftInput = z.infer<typeof createTemplateDraftSchema>;
export type UpdateTemplateDraftInput = z.infer<typeof updateTemplateDraftSchema>;
export type ListTemplatesQuery = z.infer<typeof listTemplatesQuerySchema>;
export type CreateCampaignDraftInput = z.infer<typeof createCampaignDraftSchema>;
export type ValidateAudienceInput = z.infer<typeof validateAudienceSchema>;
export type ListCampaignsQuery = z.infer<typeof listCampaignsQuerySchema>;
export type CreateFlowDraftInput = z.infer<typeof createFlowDraftSchema>;
