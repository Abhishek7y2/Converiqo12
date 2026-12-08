import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../../config/database';
import { env } from '../../../config/env';
import { getSharedRedisClient } from '../../../config/redis';
import { recordingStorageService } from '../recording-storage.service';

// ---------------------------------------------------------------------------
// 1. Short-lived HMAC Stream Token for Twilio WebSocket `start` Verification
// ---------------------------------------------------------------------------

export interface StreamTokenPayload {
  jti: string;
  callSid: string;
  accountSid: string;
  tenantId: string;
  exp: number;
}

export function getVoiceEnvScope(): string {
  return (
    String(
      process.env.VOICE_ENV_SCOPE ||
        env.VOICE_ENV_SCOPE ||
        process.env.APP_ENV ||
        process.env.NODE_ENV ||
        'dev'
    )
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '') || 'dev'
  );
}

const consumedJtiMemory = new Map<string, number>();
let jtiRedisBackoffUntil = 0;

function getStreamTokenSecret(): string {
  const streamSecret =
    'VOICE_STREAM_TOKEN_SECRET' in process.env
      ? process.env.VOICE_STREAM_TOKEN_SECRET
      : env.VOICE_STREAM_TOKEN_SECRET;
  const authToken =
    'TWILIO_AUTH_TOKEN' in process.env
      ? process.env.TWILIO_AUTH_TOKEN
      : env.TWILIO_AUTH_TOKEN;
  const explicit = streamSecret || authToken;
  if (explicit) return String(explicit);
  const nodeEnv = String(process.env.NODE_ENV || '').toLowerCase();
  const appEnv = String(process.env.APP_ENV || '').toLowerCase();
  if (nodeEnv === 'production' || appEnv === 'staging' || appEnv === 'production') {
    return '';
  }
  return String(env.JWT_ACCESS_SECRET || '');
}

export function validatePublicWebhookUrl(
  rawUrl: string | undefined | null
): { valid: boolean; reason?: string; protocol?: string; hostname?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'Webhook URL is empty' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Malformed webhook URL' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      reason: `Insecure protocol ${parsed.protocol}; HTTPS is required for Twilio webhooks`,
      protocol: parsed.protocol,
      hostname,
    };
  }
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.invalid')
  ) {
    return {
      valid: false,
      reason: `Non-public hostname ${hostname} cannot receive Twilio webhooks`,
      protocol: parsed.protocol,
      hostname,
    };
  }
  return { valid: true, protocol: parsed.protocol, hostname };
}

export function issueStreamToken(input: {
  callSid: string;
  accountSid: string;
  tenantId: string;
  ttlMs?: number;
}): string {
  const secret = getStreamTokenSecret();
  if (!secret) {
    throw new Error('Missing VOICE_STREAM_TOKEN_SECRET or TWILIO_AUTH_TOKEN');
  }
  const payload: StreamTokenPayload = {
    jti: crypto.randomUUID(),
    callSid: input.callSid || '',
    accountSid: input.accountSid || '',
    tenantId: input.tenantId,
    exp: Date.now() + (input.ttlMs ?? 5 * 60 * 1000),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded, 'utf8')
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export async function verifyAndConsumeStreamToken(
  token: string | undefined | null,
  expected: {
    callSid?: string | null;
    accountSid?: string | null;
    tenantId?: string | null;
    failClosedOnRedisUnavailable?: boolean;
  }
): Promise<{ valid: true; payload: StreamTokenPayload } | { valid: false; reason: string }> {
  const check = verifyStreamToken(token, expected);
  if (!check.valid) return check;

  const jti = check.payload.jti;
  const ttlMs = Math.max(1000, check.payload.exp - Date.now());
  if (!jti) {
    return { valid: false, reason: 'Missing stream token jti' };
  }

  let usedRedis = false;
  if (Date.now() >= jtiRedisBackoffUntil) {
    const jtiRedis = await getSharedRedisClient();
    if (jtiRedis) {
      try {
        if (jtiRedis.status === 'wait') {
          await jtiRedis.connect();
        }
        const jtiKey = `${getVoiceEnvScope()}:voice:stream_jti:${check.payload.tenantId}:${jti}`;
        const res = await jtiRedis.set(jtiKey, '1', 'PX', ttlMs, 'NX');
        usedRedis = true;
        if (res !== 'OK') {
          return { valid: false, reason: 'Stream token replay detected' };
        }
      } catch {
        jtiRedisBackoffUntil = Date.now() + 60_000;
      }
    }
  }
  if (!usedRedis) {
    const isStrictEnv =
      process.env.NODE_ENV === 'production' ||
      process.env.APP_ENV === 'staging' ||
      process.env.APP_ENV === 'production';
    const failClosed = expected.failClosedOnRedisUnavailable ?? isStrictEnv;
    if (failClosed) {
      return { valid: false, reason: 'Redis unavailable for stream token JTI replay check' };
    }
    const now = Date.now();
    for (const [k, exp] of consumedJtiMemory.entries()) {
      if (exp <= now) consumedJtiMemory.delete(k);
    }
    if (consumedJtiMemory.has(jti)) {
      return { valid: false, reason: 'Stream token replay detected' };
    }
    consumedJtiMemory.set(jti, check.payload.exp);
  }

  return check;
}

export function verifyStreamToken(
  token: string | undefined | null,
  expected: { callSid?: string | null; accountSid?: string | null; tenantId?: string | null }
): { valid: true; payload: StreamTokenPayload } | { valid: false; reason: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'Missing stream token' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'Malformed stream token' };
  }
  const [encoded, sig] = parts;
  const secret = getStreamTokenSecret();
  if (!secret) {
    return { valid: false, reason: 'Missing stream token secret' };
  }
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded, 'utf8')
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid stream token signature' };
  }

  let payload: StreamTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as StreamTokenPayload;
  } catch {
    return { valid: false, reason: 'Invalid stream token payload' };
  }

  if (!payload.exp || Date.now() > payload.exp) {
    return { valid: false, reason: 'Stream token expired' };
  }
  if (payload.callSid && expected.callSid && payload.callSid !== expected.callSid) {
    return { valid: false, reason: 'callSid mismatch' };
  }
  if (payload.accountSid && expected.accountSid && payload.accountSid !== expected.accountSid) {
    return { valid: false, reason: 'accountSid mismatch' };
  }
  if (expected.tenantId && payload.tenantId !== expected.tenantId) {
    return { valid: false, reason: 'tenantId mismatch' };
  }

  return { valid: true, payload };
}

// ---------------------------------------------------------------------------
// 2. Recording Key Canonicalization & Cross-Tenant Path Traversal Guard
// ---------------------------------------------------------------------------

export function canonicalizeRecordingKey(
  rawKey: string | undefined | null,
  tenantId?: string | null
): { ok: true; key: string } | { ok: false; status: 400 | 403; message: string } {
  if (!rawKey || typeof rawKey !== 'string') {
    return { ok: false, status: 400, message: 'Missing recording key' };
  }

  let decoded = rawKey;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return { ok: false, status: 400, message: 'Malformed recording key encoding' };
    }
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    return { ok: false, status: 403, message: 'Forbidden: invalid characters in recording key' };
  }

  // Reject absolute paths or Windows drive prefixes
  if (decoded.startsWith('/') || /^[a-zA-Z]:/.test(decoded)) {
    return { ok: false, status: 403, message: 'Forbidden: absolute recording paths are not allowed' };
  }

  const collapsed = decoded.replace(/\/+/g, '/').replace(/\/$/, '');
  const segments = collapsed.split('/');
  if (segments.some((seg) => seg === '..' || seg === '.')) {
    return { ok: false, status: 403, message: 'Forbidden: path traversal detected in recording key' };
  }

  if (tenantId) {
    const safeTenant = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!collapsed.startsWith(`tenants/${safeTenant}/`)) {
      return { ok: false, status: 403, message: 'Forbidden: cross-tenant recording access denied' };
    }
  }

  return { ok: true, key: collapsed };
}

// ---------------------------------------------------------------------------
// 3. Audit Logging (Call Initiation, Recording Downloads, Tool Blocks, Purge)
// ---------------------------------------------------------------------------

export interface VoiceAuditEvent {
  action: 'CALL_INITIATED' | 'RECORDING_DOWNLOADED' | 'TOOL_CALL_BLOCKED' | 'RETENTION_PURGE';
  tenantId: string | null;
  actorId?: string | null;
  ip?: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

const auditRingBuffer: VoiceAuditEvent[] = [];

export function recordVoiceAuditLog(
  input: Omit<VoiceAuditEvent, 'timestamp'>
): VoiceAuditEvent {
  const event: VoiceAuditEvent = {
    ...input,
    timestamp: new Date().toISOString(),
  };
  auditRingBuffer.push(event);
  if (auditRingBuffer.length > 500) {
    auditRingBuffer.shift();
  }
  console.log(JSON.stringify({ event: 'VoiceAudit', ...event }));
  return event;
}

export function getRecentVoiceAuditLogs(limit = 50): VoiceAuditEvent[] {
  return auditRingBuffer.slice(-limit);
}

// ---------------------------------------------------------------------------
// 4. Optional AWS Secrets Manager Loader
// ---------------------------------------------------------------------------

export async function loadSecretsFromAwsSecretsManager(
  secretId = env.AWS_SECRETS_MANAGER_SECRET_ID,
  region = env.AWS_REGION
): Promise<Record<string, string>> {
  if (!secretId) return {};
  try {
    // Dynamic require so optional dependency never breaks environments without it
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const smMod = require('@aws-sdk/client-secrets-manager') as {
      SecretsManagerClient: new (cfg: { region: string }) => {
        send: (cmd: unknown) => Promise<{ SecretString?: string }>;
      };
      GetSecretValueCommand: new (input: { SecretId: string }) => unknown;
    };
    const client = new smMod.SecretsManagerClient({ region });
    const res = await client.send(new smMod.GetSecretValueCommand({ SecretId: secretId }));
    if (!res.SecretString) return {};
    const parsed = JSON.parse(res.SecretString) as Record<string, unknown>;
    const loaded: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && !process.env[k]) {
        process.env[k] = v;
        loaded[k] = v;
      }
    }
    return loaded;
  } catch (err) {
    console.warn('[VoiceSecurity] AWS Secrets Manager load skipped/failed:', (err as Error)?.message);
    return {};
  }
}

// ---------------------------------------------------------------------------
// 5. Per-Tenant Retention & Recording Consent Policies + Cleanup Job
// ---------------------------------------------------------------------------

export interface TenantVoicePolicy {
  tenantId: string;
  recordingRetentionDays: number;
  transcriptRetentionDays: number;
  recordingConsentEnabled: boolean;
  recordingDisclosureText: string;
}

const tenantPolicies = new Map<string, TenantVoicePolicy>();
let retentionTimer: NodeJS.Timeout | null = null;

export function setTenantVoicePolicy(policy: Partial<TenantVoicePolicy> & { tenantId: string }): TenantVoicePolicy {
  const merged: TenantVoicePolicy = {
    tenantId: policy.tenantId,
    recordingRetentionDays: policy.recordingRetentionDays ?? env.VOICE_RECORDING_RETENTION_DAYS,
    transcriptRetentionDays: policy.transcriptRetentionDays ?? env.VOICE_TRANSCRIPT_RETENTION_DAYS,
    recordingConsentEnabled: policy.recordingConsentEnabled ?? env.VOICE_RECORDING_CONSENT_ENABLED,
    recordingDisclosureText: policy.recordingDisclosureText ?? env.VOICE_RECORDING_DISCLOSURE_TEXT,
  };
  tenantPolicies.set(policy.tenantId, merged);
  return merged;
}

export function getTenantVoicePolicy(tenantId: string): TenantVoicePolicy {
  return (
    tenantPolicies.get(tenantId) || {
      tenantId,
      recordingRetentionDays: env.VOICE_RECORDING_RETENTION_DAYS,
      transcriptRetentionDays: env.VOICE_TRANSCRIPT_RETENTION_DAYS,
      recordingConsentEnabled: env.VOICE_RECORDING_CONSENT_ENABLED,
      recordingDisclosureText: env.VOICE_RECORDING_DISCLOSURE_TEXT,
    }
  );
}

export function getAllTenantVoicePolicies(): TenantVoicePolicy[] {
  return Array.from(tenantPolicies.values());
}

export async function runRetentionCleanupJob(opts?: {
  now?: Date;
  dryRun?: boolean;
  limitPerTenant?: number;
  tenantIds?: string[];
  s3Override?: Parameters<typeof recordingStorageService.deleteExpiredTenantRecordings>[0]['s3Override'];
  gridFsOverride?: Parameters<typeof recordingStorageService.deleteExpiredTenantRecordings>[0]['gridFsOverride'];
}): Promise<{
  purgedTranscripts: number;
  purgedS3Objects: number;
  purgedGridFsFiles: number;
  dryRun: boolean;
}> {
  const now = opts?.now || new Date();
  const dryRun = Boolean(opts?.dryRun);
  const limit = opts?.limitPerTenant ?? 500;
  let purgedTranscripts = 0;
  let purgedS3Objects = 0;
  let purgedGridFsFiles = 0;

  try {
    const policyTenants = new Set<string>(opts?.tenantIds || []);
    for (const p of tenantPolicies.keys()) {
      policyTenants.add(p);
    }

    if (policyTenants.size === 0) {
      const dbTenants = await prisma.tenant.findMany({ select: { id: true }, take: 200 }).catch(() => []);
      for (const t of dbTenants) policyTenants.add(t.id);
    }

    for (const tenantId of policyTenants) {
      const policy = getTenantVoicePolicy(tenantId);
      const recCutoff = new Date(
        now.getTime() - policy.recordingRetentionDays * 24 * 60 * 60 * 1000
      );
      const txCutoff = new Date(
        now.getTime() - policy.transcriptRetentionDays * 24 * 60 * 60 * 1000
      );

      const storageRes = await recordingStorageService.deleteExpiredTenantRecordings({
        tenantId,
        cutoffDate: recCutoff,
        dryRun,
        limit,
        s3Override: opts?.s3Override,
        gridFsOverride: opts?.gridFsOverride,
      });
      purgedS3Objects += storageRes.s3Deleted;
      purgedGridFsFiles += storageRes.gridFsDeleted;

      let tenantTxPurged = 0;
      if (!dryRun) {
        const res = await prisma.inboxActivity.deleteMany({
          where: {
            tenantId,
            channel: 'CALL',
            activityType: 'CALL_TRANSCRIPT',
            createdAt: { lt: txCutoff },
          },
        });
        tenantTxPurged = res.count || 0;
      } else {
        tenantTxPurged = await prisma.inboxActivity
          .count({
            where: {
              tenantId,
              channel: 'CALL',
              activityType: 'CALL_TRANSCRIPT',
              createdAt: { lt: txCutoff },
            },
          })
          .catch(() => 0);
      }
      purgedTranscripts += tenantTxPurged;

      if (storageRes.s3Deleted > 0 || storageRes.gridFsDeleted > 0 || tenantTxPurged > 0) {
        recordVoiceAuditLog({
          action: 'RETENTION_PURGE',
          tenantId,
          targetId: `tenants/${tenantId}/`,
          metadata: {
            dryRun,
            s3Deleted: storageRes.s3Deleted,
            gridFsDeleted: storageRes.gridFsDeleted,
            purgedTranscripts: tenantTxPurged,
          },
        });
      }
    }
  } catch (err) {
    console.warn('[VoiceSecurity] Retention cleanup error:', (err as Error)?.message);
  }
  return { purgedTranscripts, purgedS3Objects, purgedGridFsFiles, dryRun };
}

export function scheduleRetentionCleanup(intervalMs = 6 * 60 * 60 * 1000): void {
  if (retentionTimer) return;
  retentionTimer = setInterval(() => {
    void runRetentionCleanupJob();
  }, intervalMs);
  retentionTimer.unref?.();
}

export function stopRetentionCleanup(): void {
  if (retentionTimer) {
    clearInterval(retentionTimer);
    retentionTimer = null;
  }
}

// ---------------------------------------------------------------------------
// 6. Prompt-Injection Safety & Server-Side CRM Tool Authorization
// ---------------------------------------------------------------------------

const INJECTION_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'ignore_instructions', regex: /ignore\s+(all\s+)?(previous|prior|system)\s+instructions?/i },
  { name: 'role_spoof', regex: /(^|\n)\s*(system|developer|assistant)\s*:/i },
  { name: 'tenant_override', regex: /\b(tenantId|tenant_id)\s*[:=]/i },
  { name: 'sql_or_shell', regex: /\b(DROP\s+TABLE|UNION\s+SELECT|rm\s+-rf)\b/i },
];

export function sanitizeCallerSpeech(transcript: string): {
  sanitized: string;
  injectionDetected: boolean;
  matchedPatterns: string[];
} {
  const matchedPatterns: string[] = [];
  for (const pat of INJECTION_PATTERNS) {
    if (pat.regex.test(transcript)) {
      matchedPatterns.push(pat.name);
    }
  }
  const stripped = transcript
    .replace(/<\/?\s*caller_speech[^>]*>/gi, '')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ')
    .trim();

  return {
    sanitized: `<caller_speech untrusted="true">${stripped}</caller_speech>`,
    injectionDetected: matchedPatterns.length > 0,
    matchedPatterns,
  };
}

export const VOICE_TOOL_ALLOWLIST = {
  dynamic_lookup: z
    .object({
      query: z.string().min(1).max(1000),
      callerPhone: z.string().max(32).optional(),
    })
    .strict(),
  create_lead: z
    .object({
      name: z.string().min(1).max(120),
      phone: z.string().min(5).max(32).optional(),
      notes: z.string().max(1000).optional(),
    })
    .strict(),
  schedule_callback: z
    .object({
      phone: z.string().min(5).max(32),
      preferredTimeIso: z.string().min(4).max(64),
      reason: z.string().max(500).optional(),
    })
    .strict(),
  lookup_order_status: z
    .object({
      orderId: z.string().min(1).max(64),
    })
    .strict(),
  create_ticket: z
    .object({
      subject: z.string().min(2).max(200),
      description: z.string().min(2).max(2000),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
    })
    .strict(),
  order_create: z
    .object({
      customerName: z.string().min(1).max(200),
      customerPhone: z.string().max(32).optional(),
      deliveryMode: z.enum(['delivery', 'pickup', 'dine-in']),
      deliveryAddress: z.string().max(500).optional(),
      idempotencyKey: z.string().min(4).max(100),
      lineItems: z
        .array(
          z.object({
            productId: z.string().min(1).max(64),
            warehouseId: z.string().max(64).optional(),
            quantity: z.number().int().positive(),
          })
        )
        .min(1)
        .max(20),
    })
    .strict(),
} as const;

export type AllowedVoiceToolName = keyof typeof VOICE_TOOL_ALLOWLIST;

const SENSITIVE_TOOL_RE = /(?:^|[\s_-])(order|payment|refund|cancel|booking)(?:$|[\s_-])/i;
const consumedToolIdempotencyKeys = new Map<string, number>();

export function resetToolIdempotencyForTest(): void {
  consumedToolIdempotencyKeys.clear();
}

/**
 * Atomic multi-instance tool idempotency guard backed by Redis `SET ... PX ... NX`
 * with in-memory fallback when Redis is unavailable.
 */
export async function consumeAtomicToolIdempotencyKey(input: {
  tenantId: string;
  toolName: string;
  idempotencyKey: string;
  ttlMs?: number;
  failClosedOnRedisUnavailable?: boolean;
}): Promise<{ accepted: boolean; backend: 'redis' | 'memory' | 'unavailable'; reason?: string }> {
  const ttlMs = input.ttlMs ?? 5 * 60_000;
  const scopedKey = `${getVoiceEnvScope()}:voice:tool_idem:${input.tenantId}:${input.toolName}:${input.idempotencyKey}`;

  if (Date.now() >= jtiRedisBackoffUntil) {
    const redis = await getSharedRedisClient();
    if (redis) {
      try {
        if (redis.status === 'wait') {
          await redis.connect();
        }
        const res = await redis.set(scopedKey, '1', 'PX', ttlMs, 'NX');
        return { accepted: res === 'OK', backend: 'redis' };
      } catch {
        jtiRedisBackoffUntil = Date.now() + 60_000;
      }
    }
  }

  if (input.failClosedOnRedisUnavailable) {
    return {
      accepted: false,
      backend: 'unavailable',
      reason: 'Fail-closed: Redis unavailable for sensitive tool idempotency',
    };
  }

  const now = Date.now();
  for (const [k, exp] of consumedToolIdempotencyKeys.entries()) {
    if (exp <= now) consumedToolIdempotencyKeys.delete(k);
  }
  if (consumedToolIdempotencyKeys.has(scopedKey)) {
    return { accepted: false, backend: 'memory' };
  }
  consumedToolIdempotencyKeys.set(scopedKey, now + ttlMs);
  return { accepted: true, backend: 'memory' };
}

export function authorizeAndValidateToolCall(input: {
  toolName: string;
  rawArgs: Record<string, unknown>;
  sessionTenantId: string | null | undefined;
  tenantAllowedTools?: string[];
  requireConfirmed?: boolean;
  explicitlyConfirmed?: boolean;
  idempotencyKey?: string;
  triggeredByUntrustedContent?: boolean;
}): { allowed: true; toolName: AllowedVoiceToolName; args: Record<string, unknown>; tenantId: string } | { allowed: false; reason: string; duplicate?: boolean } {
  if (!input.sessionTenantId) {
    return { allowed: false, reason: 'Missing server-side sessionTenantId' };
  }

  if (input.triggeredByUntrustedContent) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'untrusted_retrieved_content_trigger' },
    });
    return { allowed: false, reason: 'Untrusted retrieved content cannot trigger tool execution' };
  }

  const isSensitive = Boolean(input.requireConfirmed) || SENSITIVE_TOOL_RE.test(input.toolName);
  if (isSensitive && !input.explicitlyConfirmed) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'missing_explicit_confirmation' },
    });
    return { allowed: false, reason: 'Explicit caller confirmation required before executing sensitive action' };
  }

  if (input.idempotencyKey) {
    const now = Date.now();
    for (const [k, exp] of consumedToolIdempotencyKeys.entries()) {
      if (exp <= now) consumedToolIdempotencyKeys.delete(k);
    }
    const idemKey = `${input.sessionTenantId}:${input.toolName}:${input.idempotencyKey}`;
    if (consumedToolIdempotencyKeys.has(idemKey)) {
      return { allowed: false, duplicate: true, reason: 'Duplicate tool execution prevented by idempotency key' };
    }
    consumedToolIdempotencyKeys.set(idemKey, now + 5 * 60_000);
  }

  // Never allow LLM output to supply or override tenantId
  if (
    'tenantId' in input.rawArgs &&
    input.rawArgs.tenantId !== undefined &&
    String(input.rawArgs.tenantId) !== input.sessionTenantId
  ) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'llm_tenant_override_attempt' },
    });
    return { allowed: false, reason: 'Forbidden: LLM cannot override tenantId' };
  }

  const schema = VOICE_TOOL_ALLOWLIST[input.toolName as AllowedVoiceToolName];
  if (!schema) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'tool_not_in_allowlist' },
    });
    return { allowed: false, reason: `Tool '${input.toolName}' is not in the voice allowlist` };
  }

  if (input.tenantAllowedTools && !input.tenantAllowedTools.includes(input.toolName)) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'tenant_tool_permission_denied' },
    });
    return { allowed: false, reason: `Tenant is not authorized to invoke '${input.toolName}'` };
  }

  const sanitizedRaw = { ...input.rawArgs };
  delete sanitizedRaw.tenantId;

  const parsed = schema.safeParse(sanitizedRaw);
  if (!parsed.success) {
    recordVoiceAuditLog({
      action: 'TOOL_CALL_BLOCKED',
      tenantId: input.sessionTenantId,
      targetId: input.toolName,
      metadata: { reason: 'invalid_arguments' },
    });
    return { allowed: false, reason: `Invalid tool arguments for '${input.toolName}'` };
  }

  return {
    allowed: true,
    toolName: input.toolName as AllowedVoiceToolName,
    args: parsed.data as Record<string, unknown>,
    tenantId: input.sessionTenantId,
  };
}
