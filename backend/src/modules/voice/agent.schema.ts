import { z } from 'zod';

/**
 * Explicit allowlist of LLM models supported by Converiqo Enterprise
 */
export const ALLOWED_LLM_MODELS = [
  'gpt-4o',
  'claude-3-5-sonnet',
  'llama-3-3-70b',
  'gemini-2-0-flash',
  'gemini-1.5-pro',
  'gemini-3.8-flash',
  'sarvam-105b-conversations',
  'mock-llm',
] as const;

/**
 * Explicit allowlist of Voice Synthesis Providers
 */
export const ALLOWED_VOICE_PROVIDERS = [
  'ElevenLabs',
  'Retell',
  'OpenAI',
  'Cartesia',
  'Gemini',
  'Sarvam',
  'Sarvam AI',
  'sarvam',
  'mock-tts',
] as const;

export const AGENT_STATUSES = ['active', 'draft', 'paused', 'archived'] as const;
export const INTERRUPTION_SENSITIVITIES = ['gentle', 'balanced', 'aggressive'] as const;
export const BACKGROUND_AMBIENCES = ['none', 'subtle_office', 'coffee_shop'] as const;
export const NOISE_SUPPRESSIONS = ['low', 'medium', 'high'] as const;

export const TOOL_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;
export const TOOL_STATUSES = ['Active', 'Testing', 'Disabled'] as const;
export const PARAMETER_TYPES = ['string', 'number', 'boolean', 'array', 'object'] as const;

/**
 * Voice Agent Creation Schema (TSK-AI-02, TSK-AI-04)
 */
export const createAgentSchema = z.object({
  name: z.string().trim().min(1, 'Agent name is required').max(255, 'Agent name must be <= 255 chars'),
  role: z.string().trim().max(255).default('Inbound Support & Triaging'),
  department: z.string().trim().max(100).default('Customer Service'),
  personaTitle: z.string().trim().max(255).default('Senior Customer Experience Specialist'),
  provider: z.enum(ALLOWED_VOICE_PROVIDERS, {
    errorMap: () => ({ message: `Invalid voice provider. Must be one of: ${ALLOWED_VOICE_PROVIDERS.join(', ')}` }),
  }).default('ElevenLabs'),
  voiceName: z.string().trim().max(100).default('Rachel (Calm & Clear)'),
  voiceId: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  status: z.preprocess((val) => typeof val === 'string' ? val.toLowerCase() : val, z.enum(AGENT_STATUSES)).default('draft'),
  avatarUrl: z.string().url().max(1024).optional().nullable(),
  avatarBg: z.string().max(50).default('bg-blue-600'),
  description: z.string().max(10000).optional().nullable(),
  speakingRate: z.number().min(0.5, 'Speaking rate must be >= 0.5x').max(2.0, 'Speaking rate must be <= 2.0x').default(1.0),
  stability: z.number().min(0.0, 'Stability must be >= 0.0').max(1.0, 'Stability must be <= 1.0').default(0.75),
  interruptionSensitivity: z.enum(INTERRUPTION_SENSITIVITIES).default('balanced'),
  backgroundAmbience: z.enum(BACKGROUND_AMBIENCES).default('none'),
  modelProvider: z.enum(ALLOWED_LLM_MODELS, {
    errorMap: () => ({ message: `Invalid LLM model. Must be one of: ${ALLOWED_LLM_MODELS.join(', ')}` }),
  }).default('gpt-4o'),
  temperature: z.number().min(0.0, 'Temperature must be >= 0.0').max(2.0, 'Temperature must be <= 2.0').default(0.7),
  maxTokens: z.number().int().min(1, 'Max tokens must be >= 1').max(4096, 'Max tokens must be <= 4096').default(250),
  systemPrompt: z.string().max(10000, 'System prompt must be <= 10,000 characters').optional().nullable(),
  greetingMessage: z.string().max(2000, 'Greeting message must be <= 2,000 characters').optional().nullable(),
  fallbackMessage: z.string().max(2000, 'Fallback message must be <= 2,000 characters').optional().nullable(),
  forbiddenWords: z.array(z.string().max(2000)).max(500).default([]),
  knowledgeDocs: z.array(z.string().max(255)).max(50).default([]),
  boundTools: z.array(z.string().max(100)).max(50).default([]),
  noiseSuppression: z.enum(NOISE_SUPPRESSIONS).default('medium'),
  silenceTimeoutMs: z.number().int().min(200, 'Silence timeout must be >= 200ms').max(10000, 'Silence timeout must be <= 10000ms').default(650),
  webhookUrl: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().url('Invalid webhook URL').max(1024).optional().nullable()
  ),
  postCallSms: z.boolean().default(false),
  postCallCrmSync: z.boolean().default(true),
});

export const updateAgentSchema = createAgentSchema.partial();

export const listAgentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.preprocess((val) => typeof val === 'string' ? val.toLowerCase() : val, z.enum(AGENT_STATUSES)).optional(),
  department: z.string().optional(),
});

/**
 * Custom OpenAPI Tool Schema (TSK-AI-10)
 */
export const toolParameterSchema = z.object({
  name: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/, 'Parameter name must be alphanumeric with dashes or underscores'),
  type: z.enum(PARAMETER_TYPES),
  description: z.string().max(500),
  required: z.boolean().default(false),
});

export const createToolSchema = z.object({
  name: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/, 'Tool name must be 1-64 alphanumeric characters, dashes, or underscores'),
  description: z.string().trim().min(1, 'Tool description is required').max(2000),
  method: z.enum(TOOL_METHODS).default('POST'),
  endpoint: z.string().trim().min(1).max(1024),
  parameters: z.array(toolParameterSchema).max(50).default([]),
  timeoutMs: z.number().int().min(500, 'Timeout must be >= 500ms').max(30000, 'Timeout must be <= 30000ms').default(5000),
  status: z.enum(TOOL_STATUSES).default('Active'),
  authRequired: z.boolean().default(true),
});

export const updateToolSchema = createToolSchema.partial();

export const listToolsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().optional(),
  status: z.enum(TOOL_STATUSES).optional(),
});

/**
 * Agent Prompt Variable Binding & RAG Context Assembly Schema (TSK-AI-02, TSK-AI-08)
 */
export const assembleAgentContextSchema = z.object({
  query: z.string().trim().max(2000, 'Search query must be <= 2,000 characters').optional(),
  callerPhone: z.string().trim().max(50).optional(),
  variables: z.record(z.string().max(64), z.unknown()).optional().default({}),
  maxContextTokens: z.number().int().min(100).max(8000).optional().default(2000),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
export type ListAgentsQuery = z.infer<typeof listAgentsQuerySchema>;
export type AssembleAgentContextInput = z.infer<typeof assembleAgentContextSchema>;

export type CreateToolInput = z.infer<typeof createToolSchema>;
export type UpdateToolInput = z.infer<typeof updateToolSchema>;
export type ListToolsQuery = z.infer<typeof listToolsQuerySchema>;
