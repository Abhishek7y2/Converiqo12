import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  DlqEntry,
  InMemoryVoiceQueue,
  RecordingIngestPayload,
  VoiceQueuesManager,
} from '../src/modules/voice/queues/voice-queues';
import { recordingStorageService } from '../src/modules/voice/recording-storage.service';

describe('Prompt 3: Voice Queues, Idempotency, DLQ & Tenant Recording Storage', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    globalThis.fetch = originalFetch;
  });

  it('enforces idempotency for duplicate recording webhook payloads (callSid:recordingSid)', async () => {
    const manager = new VoiceQueuesManager();
    const payload: RecordingIngestPayload = {
      tenantId: 'tenant-alpha',
      callSid: 'CA123456789',
      recordingSid: 'RE987654321',
      recordingUrl: 'https://api.twilio.com/2010-04-01/Accounts/AC/Recordings/RE987654321',
      recordingDurationSec: 42,
    };

    const first = await manager.enqueueRecordingIngest(payload);
    const second = await manager.enqueueRecordingIngest(payload);

    expect(first.enqueued).toBe(true);
    expect(first.duplicate).toBe(false);
    expect(first.jobId).toBe('CA123456789:RE987654321');

    expect(second.enqueued).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.jobId).toBe('CA123456789:RE987654321');
  });

  it('retries failed jobs with exponential backoff and moves exhausted jobs to DLQ', async () => {
    const dlq: DlqEntry[] = [];
    const queue = new InMemoryVoiceQueue<{ id: string }>('recording-ingest', dlq, {
      maxAttempts: 3,
      baseBackoffMs: 5,
    });

    let attempts = 0;
    queue.registerProcessor(async () => {
      attempts++;
      throw new Error('Transient Twilio download failure');
    });

    const addRes = await queue.add('CA1:RE1', { id: 'CA1:RE1' });
    expect(addRes.enqueued).toBe(true);

    // Wait for async microtask + 3 exponential backoff attempts (5ms + 10ms)
    await new Promise((r) => setTimeout(r, 80));

    expect(attempts).toBe(3);
    expect(dlq.length).toBe(1);
    expect(dlq[0].queue).toBe('recording-ingest');
    expect(dlq[0].jobId).toBe('CA1:RE1');
    expect(dlq[0].attempts).toBe(3);
    expect(dlq[0].error).toContain('Transient Twilio download failure');

    const metrics = queue.getMetrics();
    expect(metrics.failed).toBe(1);
    expect(metrics.depth).toBe(0);
  });

  it('returns queue health snapshot with depth, failed, age and DLQ count', async () => {
    const manager = new VoiceQueuesManager();
    await manager.enqueueRecordingIngest({
      tenantId: 'tenant-beta',
      callSid: 'CA_HEALTH_1',
      recordingSid: 'RE_HEALTH_1',
      recordingUrl: 'https://example.com/rec',
      recordingDurationSec: 10,
    });

    const health = await manager.getHealth();
    expect(health.mode).toBe('in_memory');
    expect(health.dlqCount).toBe(0);
    expect(health.queues['recording-ingest'].depth).toBe(1);
    expect(health.queues['post-call-analysis'].depth).toBe(0);
    expect(health.queues['crm-sync'].depth).toBe(0);
    expect(health.queues['recording-ingest'].oldestAgeMs).toBeGreaterThanOrEqual(0);
  });

  it('uses tenant-scoped S3 key format and blocks local disk fallback in production', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(Buffer.from('fake-mp3-bytes'), { status: 200 })
    ) as unknown as typeof fetch;

    // Force S3 unavailable so we deterministically exercise the fallback chain
    vi.spyOn(recordingStorageService as any, 'getClient').mockReturnValue(null);

    // 1) In test/development, local disk fallback works and generates exact tenant key
    process.env.NODE_ENV = 'test';
    const devResult = await recordingStorageService.uploadTwilioRecording({
      tenantId: 'acme-corp',
      callSid: 'CA999',
      recordingSid: 'RE888',
      recordingUrl: 'https://api.twilio.com/rec',
    });
    expect(devResult.key).toBe('tenants/acme-corp/call-recordings/CA999/RE888.mp3');
    expect(['local', 'mongodb']).toContain(devResult.storageType);

    // 2) In production, local disk fallback is disabled when S3 & GridFS are unavailable
    process.env.NODE_ENV = 'production';
    if (devResult.storageType === 'local') {
      await expect(
        recordingStorageService.uploadTwilioRecording({
          tenantId: 'acme-corp',
          callSid: 'CA999',
          recordingSid: 'RE888',
          recordingUrl: 'https://api.twilio.com/rec',
        })
      ).rejects.toThrow(/local disk disabled outside development/i);
    }
  });
});
