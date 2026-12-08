import { describe, it, expect } from 'vitest';
import { TenantIsolationService } from '../src/modules/voice/tenancy/tenant-isolation';

describe('Prompt 8: Tenant Isolation, Concurrency Caps, Bulkheads & Metering', () => {
  it('enforces maxConcurrentCalls and cleans up counters idempotently on disconnect/crash', async () => {
    const svc = new TenantIsolationService();
    svc.setTenantLimits('tenant-a', { maxConcurrentCalls: 2, callsPerMinute: 20, monthlyMinutesQuota: 500 });

    const s1 = await svc.acquireCallSlot('tenant-a', 'CA1');
    const s2 = await svc.acquireCallSlot('tenant-a', 'CA2');
    const s3 = await svc.acquireCallSlot('tenant-a', 'CA3');

    expect(s1.allowed).toBe(true);
    expect(s2.allowed).toBe(true);
    expect(s3.allowed).toBe(false);
    expect(s3.reason).toBe('CONCURRENCY_LIMIT');
    expect(s3.spokenMessage).toBeTruthy();
    expect(svc.getConcurrentCount('tenant-a')).toBe(2);

    // Idempotent release on disconnect/crash (double release must not go negative)
    await svc.releaseCallSlot('tenant-a', 'CA1');
    await svc.releaseCallSlot('tenant-a', 'CA1');
    expect(svc.getConcurrentCount('tenant-a')).toBe(1);

    // Now CA3 can enter
    const s3Retry = await svc.acquireCallSlot('tenant-a', 'CA3');
    expect(s3Retry.allowed).toBe(true);
    expect(svc.getConcurrentCount('tenant-a')).toBe(2);
  });

  it('enforces callsPerMinute rate limit and monthlyMinutesQuota', async () => {
    const svc = new TenantIsolationService();
    svc.setTenantLimits('tenant-rpm', { maxConcurrentCalls: 10, callsPerMinute: 2, monthlyMinutesQuota: 100 });

    expect((await svc.acquireCallSlot('tenant-rpm', 'C1')).allowed).toBe(true);
    expect((await svc.acquireCallSlot('tenant-rpm', 'C2')).allowed).toBe(true);
    const rpmExceeded = await svc.acquireCallSlot('tenant-rpm', 'C3');
    expect(rpmExceeded.allowed).toBe(false);
    expect(rpmExceeded.reason).toBe('RATE_LIMIT');

    // Quota exceeded
    svc.setTenantLimits('tenant-quota', { maxConcurrentCalls: 10, callsPerMinute: 50, monthlyMinutesQuota: 10 });
    svc.setMonthlyMinutesForTest('tenant-quota', 10.5);
    const quotaExceeded = await svc.acquireCallSlot('tenant-quota', 'CQ1');
    expect(quotaExceeded.allowed).toBe(false);
    expect(quotaExceeded.reason).toBe('MONTHLY_QUOTA_EXCEEDED');
    expect(quotaExceeded.spokenMessage).toBeTruthy();
  });

  it('isolates noisy tenants via per-tenant LLM/TTS bulkheads', async () => {
    const svc = new TenantIsolationService();
    svc.setTenantLimits('noisy-tenant', { maxConcurrentLlm: 1, maxConcurrentTts: 1 });
    svc.setTenantLimits('quiet-tenant', { maxConcurrentLlm: 2, maxConcurrentTts: 2 });

    const noisy1 = await svc.acquireProviderBulkhead('noisy-tenant', 'llm');
    const noisy2 = await svc.acquireProviderBulkhead('noisy-tenant', 'llm');
    expect(noisy1.acquired).toBe(true);
    expect(noisy2.acquired).toBe(false);

    // Quiet tenant is completely unaffected
    const quiet1 = await svc.acquireProviderBulkhead('quiet-tenant', 'llm');
    expect(quiet1.acquired).toBe(true);

    noisy1.release();
    quiet1.release();
    const noisyRetry = await svc.acquireProviderBulkhead('noisy-tenant', 'llm');
    expect(noisyRetry.acquired).toBe(true);
    noisyRetry.release();
  });

  it('records daily usage metering and monthly minutes per tenant', async () => {
    const svc = new TenantIsolationService();
    await svc.recordUsage({
      tenantId: 'tenant-meter',
      calls: 1,
      callSeconds: 90,
      sttSeconds: 45,
      llmInputTokens: 300,
      llmOutputTokens: 150,
      ttsChars: 420,
    });
    await svc.recordUsage({
      tenantId: 'tenant-meter',
      calls: 1,
      callSeconds: 30,
      sttSeconds: 15,
      llmInputTokens: 100,
      llmOutputTokens: 50,
      ttsChars: 180,
    });

    const report = await svc.getUsageReport('tenant-meter');
    expect(report.daily.length).toBe(1);
    expect(report.daily[0].calls).toBe(2);
    expect(report.daily[0].minutes).toBe(2);
    expect(report.daily[0].sttSeconds).toBe(60);
    expect(report.daily[0].llmInputTokens).toBe(400);
    expect(report.daily[0].llmOutputTokens).toBe(200);
    expect(report.daily[0].ttsChars).toBe(600);
    expect(report.monthlyMinutes['tenant-meter']).toBe(2);
  });

  it('degrades gracefully to in-memory counters when Redis throws (e.g. Upstash quota/connection down)', async () => {
    const failingRedis = {
      get: async () => {
        throw new Error('ERR max daily request limit exceeded');
      },
      incr: async () => {
        throw new Error('ERR max daily request limit exceeded');
      },
      expire: async () => 1,
      decr: async () => 0,
      set: async () => {
        throw new Error('Connection is closed');
      },
      incrbyfloat: async () => {
        throw new Error('Connection is closed');
      },
      on: () => {},
    } as any;

    const svc = new TenantIsolationService({ redisClient: failingRedis });
    svc.setTenantLimits('tenant-down', { maxConcurrentCalls: 2, callsPerMinute: 10 });

    const s1 = await svc.acquireCallSlot('tenant-down', 'pre:1');
    expect(s1.allowed).toBe(true);
    expect(svc.getConcurrentCount('tenant-down')).toBe(1);

    await svc.releaseCallSlotIdempotent('tenant-down', 'pre:1');
    expect(svc.getConcurrentCount('tenant-down')).toBe(0);
  });
});
