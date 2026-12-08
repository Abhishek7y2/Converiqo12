import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

// Load .env files (.env, .env.local, backend/.env)
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(8000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string(),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  NEON_BRANCH: z.string().optional(),
  NEON_BRANCH_ID: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16).default('converiqo_dev_access_secret_min_32_characters_long'),
  JWT_REFRESH_SECRET: z.string().min(16).default('converiqo_dev_refresh_secret_min_32_characters_long'),
  ACCESS_TOKEN_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().default(20 * 1024 * 1024), // 20 MB default per plan
  STORAGE_DRIVER: z.enum(['local', 's3', 'mongodb']).default('local'),
  UPLOAD_STORAGE_PATH: z.string().optional(),
  // AWS S3 Cloud Storage
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_S3_BUCKET: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  // AI Inference & Embeddings
  AI_PROVIDER: z.enum(['groq', 'gemini', 'mock']).default('groq'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('qwen/qwen3.8-27b'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_PROJECT_NAME: z.string().optional(),
  GEMINI_PROJECT_NUMBER: z.string().optional(),
  // OpenAI & Frontier Embedding Configuration (LangChain Ecosystem)
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_EMBEDDING_MODEL: z.string().default('text-embedding-3-large'),
  OPENAI_TTS_MODEL: z.string().default('tts-1'),
  VOYAGE_API_KEY: z.string().optional(),
  // Voice Synthesis & Telephony Providers (Cartesia, ElevenLabs, Deepgram)
  CARTESIA_API_KEY: z.string().optional(),
  CARTESIA_VERSION: z.string().default('2024-06-10'),
  CARTESIA_MODEL_ID: z.string().default('sonic-latest'),
  // Vector Embeddings & RAG Configuration
  EMBEDDING_PROVIDER: z.enum(['openai', 'gemini', 'cohere', 'voyage', 'mock']).default('mock'),
  EMBEDDING_DIMENSION: z.coerce.number().default(768),
  EMBEDDING_BATCH_SIZE: z.coerce.number().default(16),
  EMBEDDING_TIMEOUT_MS: z.coerce.number().default(10000),
  // Advanced RAG & Reranking Configuration
  RERANKER_PROVIDER: z.enum(['cohere', 'mock']).default('mock'),
  RERANKER_MODEL: z.string().default('rerank-english-v3.0'),
  RERANKER_TIMEOUT_MS: z.coerce.number().default(5000),
  COHERE_API_KEY: z.string().optional(),
  ENABLE_OCR_FALLBACK: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  USE_UNIFIED_ORCHESTRATOR: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // WhatsApp Cloud API Configuration (Sprint 10)
  WHATSAPP_VERIFY_TOKEN: z.string().default('converiqo_webhook_verify_token_secure_2026'),
  WHATSAPP_APP_SECRET: z.string().default('converiqo_meta_app_secret_test_key_32char'),
  META_GRAPH_API_VERSION: z.string().default('v21.0'),
  // Workflow Execution Engine (Sprint 14 Milestone 14.2)
  WORKFLOW_EXECUTION_ENABLED: z.coerce.boolean().default(false),
  REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  WORKFLOW_MAX_DELAY_MINUTES: z.coerce.number().default(43200), // 30 days max delay
  WORKFLOW_OUTBOX_POLL_MS: z.coerce.number().default(1000),
  // LiveKit WebRTC & Voice Media Plane
  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  DEEPGRAM_API_KEY: z.string().optional(),
  ASSEMBLYAI_API_KEY: z.string().optional(),
  SARVAM_API_KEY: z.string().optional(),
  // Twilio Telephony
  TWILIO_ACCOUNT_SID: z.string().optional(),
  APP_ENV: z.string().optional(),
  VOICE_ENV_SCOPE: z.string().optional(),
  VOICE_STREAM_TOKEN_SECRET: z.string().optional(),
  PUBLIC_URL: z.string().optional(),
  TWILIO_WEBHOOK_URL: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),
  TWILIO_VALIDATE_SIGNATURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => {
      if (v !== undefined) return v === 'true';
      const nodeEnv = String(process.env.NODE_ENV || '').toLowerCase();
      const appEnv = String(process.env.APP_ENV || '').toLowerCase();
      if (nodeEnv === 'production' || appEnv === 'staging' || appEnv === 'production') {
        return true;
      }
      const isTest = nodeEnv === 'test' || Boolean(process.env.VITEST);
      if (isTest) return false;
      const publicUrl = process.env.TWILIO_WEBHOOK_URL || process.env.PUBLIC_URL || '';
      if (publicUrl) {
        try {
          const parsed = new URL(publicUrl);
          const host = parsed.hostname.toLowerCase();
          if (host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') {
            return true;
          }
        } catch {
          // Ignore malformed URL here; fallback to false in local dev
        }
      }
      return false;
    }),
  // Qdrant Cloud Vector Database
  VECTOR_STORE: z.enum(['pgvector', 'qdrant']).default('pgvector'),
  QDRANT_URL: z.string().optional(),
  QDRANT_API_KEY: z.string().optional(),
  QDRANT_COLLECTION_NAME: z.string().optional(),
  // Optional MongoDB Database (Cloud Atlas M0 or Local)
  MONGODB_URL: z.string().optional(),
  MONGODB_URI: z.string().optional(),
  MONGODB_DB_NAME: z.string().default('converiqo_db'),
  MONGODB_MIN_POOL_SIZE: z.coerce.number().default(10),
  MONGODB_MAX_POOL_SIZE: z.coerce.number().default(50),
  // Phase 3: Credential Vault & Razorpay
  VAULT_MASTER_KEY: z.string().optional(),
  VAULT_KEY_VERSION: z.coerce.number().default(1),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  // Observability & OpenTelemetry (Prompt 4)
  DEBUG_TRANSCRIPTS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  METRICS_EXPORT_MODE: z.enum(['prometheus', 'otlp', 'both']).default('prometheus'),
  METRICS_INTERNAL_ONLY: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  METRICS_AUTH_TOKEN: z.string().optional(),
  VOICE_PRICING_JSON: z.string().optional(),
  // Security & Retention (Prompt 5)
  AWS_SECRETS_MANAGER_SECRET_ID: z.string().optional(),
  VOICE_RECORDING_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  VOICE_TRANSCRIPT_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  VOICE_RECORDING_CONSENT_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  VOICE_RECORDING_DISCLOSURE_TEXT: z
    .string()
    .default('This call may be recorded for quality and training purposes.'),
  // Turn-Taking & Barge-In Tuning (Prompt 6)
  BARGE_IN_CONSECUTIVE_FRAMES: z.coerce.number().int().positive().default(10),
  BARGE_IN_SPEAKING_ENERGY_THRESHOLD: z.coerce.number().positive().default(32),
  PLAYBACK_ECHO_COOLDOWN_MS: z.coerce.number().int().nonnegative().default(300),
  CALLER_SILENCE_TIMEOUT_MS: z.coerce.number().int().positive().default(7000),
  DEV_ALLOW_UNSIGNED_WS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  ENABLE_IN_PROCESS_WORKERS: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v !== undefined ? v === 'true' : process.env.NODE_ENV !== 'production')),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables configuration:', parsed.error.format());
  throw new Error('Environment configuration error');
}

if (parsed.data.NODE_ENV === 'production') {
  if (
    parsed.data.JWT_ACCESS_SECRET.startsWith('converiqo_dev_') ||
    parsed.data.JWT_REFRESH_SECRET.startsWith('converiqo_dev_')
  ) {
    throw new Error('Production requires explicit JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (dev defaults rejected).');
  }
  if (
    parsed.data.WHATSAPP_VERIFY_TOKEN === 'converiqo_webhook_verify_token_secure_2026' ||
    parsed.data.WHATSAPP_APP_SECRET === 'converiqo_meta_app_secret_test_key_32char'
  ) {
    console.warn('[Security] Production is using default WHATSAPP_VERIFY_TOKEN or WHATSAPP_APP_SECRET — set explicit values in .env.');
  }
}

export const env = parsed.data;
