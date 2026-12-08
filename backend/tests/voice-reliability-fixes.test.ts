import { describe, it, expect, vi, afterEach } from 'vitest';
import { prisma } from '../src/config/database';
import { VoiceSessionRegistry } from '../src/modules/voice/session/session-registry';
import { tenantIsolation } from '../src/modules/voice/tenancy/tenant-isolation';
import { VoiceQueuesManager } from '../src/modules/voice/queues/voice-queues';
import {
  runRetentionCleanupJob,
  setTenantVoicePolicy,
} from '../src/modules/voice/security/voice-security';

describe('Audit Fixes: F-05 (Janitor & Slot Leaks), F-06 (DLQ Replay), F-08 (Retention)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('F-05: janitor SCANs Redis crashed sessions and releases tenant concurrency slot idempotently', async () => {
    vi.spyOn(prisma.inboxConversation, 'findFirst').mockResolvedValue(null);

    const tenantId = 'tenant-janitor-1';
    const callId = 'CA_CRASH_1';
    tenantIsolation.setTenantLimits(tenantId, { maxConcurrentCalls: 2, callsPerMinute: 20 });

    const acq = await tenantIsolation.acquireCallSlot(tenantId, callId);
    expect(acq.allowed).toBe(true);
    expect(tenantIsolation.getConcurrentCount(tenantId)).toBe(1);

    const expiredRec = {
      sessionId: 'sess-crash-1',
      instanceId: 'crashed-pod-2',
      tenantId,
      callSid: callId,
      state: 'LISTENING',
      turnId: null,
      startedAt: Date.now() - 60_000,
      heartbeat: Date.now() - 40_000,
      expiresAt: Date.now() - 10_000,
    };

    const redisStore = new Map<string, string>([
      ['voice:session:sess-crash-1', JSON.stringify(expiredRec)],
    ]);

    const fakeRedis = {
      scan: vi.fn(async (cursor: string) => {
        if (cursor === '0') {
          return ['0', Array.from(redisStore.keys())] as [string, string[]];
        }
        return ['0', []] as [string, string[]];
      }),
      get: vi.fn(async (k: string) => redisStore.get(k) ?? null),
      del: vi.fn(async (k: string) => {
        redisStore.delete(k);
        return 1;
      }),
    };

    const registry = new VoiceSessionRegistry({ redisClient: fakeRedis });
    const cleaned = await registry.runJanitorCycle(Date.now());
    expect(cleaned).toBe(1);
    expect(fakeRedis.scan).toHaveBeenCalledWith('0', 'MATCH', 'voice:session:*', 'COUNT', 100);
    expect(redisStore.size).toBe(0);
    expect(tenantIsolation.getConcurrentCount(tenantId)).toBe(0);

    // Double release (e.g., race with normal disconnect) is a no-op
    const secondRelease = await tenantIsolation.releaseCallSlotIdempotent(tenantId, callId);
    expect(secondRelease).toBe(false);
    expect(tenantIsolation.getConcurrentCount(tenantId)).toBe(0);

    // Exit paths (normal hangup, WS error, silence timeout) all release cleanly & idempotently
    for (const exitCallId of ['CA_HANGUP', 'CA_WS_ERR', 'CA_TIMEOUT']) {
      await tenantIsolation.acquireCallSlot(tenantId, exitCallId);
      expect(tenantIsolation.getConcurrentCount(tenantId)).toBe(1);
      await tenantIsolation.releaseCallSlotIdempotent(tenantId, exitCallId);
      expect(tenantIsolation.getConcurrentCount(tenantId)).toBe(0);
    }
  });

  it('F-06: routes failed post-call-analysis & crm-sync jobs to DLQ and supports replayDlq', async () => {
    const mgr = new VoiceQueuesManager();
    mgr.postCallAnalysisMem.registerProcessor(async () => {
      throw new Error('Post-call DB timeout');
    });
    mgr.crmSyncMem.registerProcessor(async () => {
      throw new Error('CRM API 503');
    });

    await mgr.enqueuePostCallAnalysis({ tenantId: 't1', callSid: 'CA_PCA_1' });
    await mgr.enqueueCrmSync({
      tenantId: 't1',
      callSid: 'CA_CRM_1',
      summary: 'Test',
      sentiment: 'neutral',
      outcome: 'Completed',
    });

    // Wait for 3 exponential backoff attempts
    await new Promise((r) => setTimeout(r, 250));

    const dlq = mgr.getDlqEntries();
    expect(dlq.some((e) => e.queue === 'post-call-analysis')).toBe(true);
    expect(dlq.some((e) => e.queue === 'crm-sync')).toBe(true);

    // Register working processors and replay DLQ
    let pcaReplayed = false;
    let crmReplayed = false;
    mgr.postCallAnalysisMem.registerProcessor(async () => {
      pcaReplayed = true;
    });
    mgr.crmSyncMem.registerProcessor(async () => {
      crmReplayed = true;
    });

    const replayRes = await mgr.replayDlq();
    expect(replayRes.replayed).toBe(2);
    expect(replayRes.remaining).toBe(0);

    await new Promise((r) => setTimeout(r, 50));
    expect(pcaReplayed).toBe(true);
    expect(crmReplayed).toBe(true);
  });

  it('F-08: deletes expired S3 & GridFS files strictly inside tenants/<tenant>/ and honors dryRun', async () => {
    const deleteManySpy = vi.spyOn(prisma.inboxActivity, 'deleteMany').mockResolvedValue({ count: 2 });
    const countSpy = vi.spyOn(prisma.inboxActivity, 'count').mockResolvedValue(2);

    setTenantVoicePolicy({
      tenantId: 'tenant-ret',
      recordingRetentionDays: 30,
      transcriptRetentionDays: 30,
    });

    const now = new Date('2026-11-30T00:00:00Z');
    const oldDate = new Date('2026-09-01T00:00:00Z');
    const freshDate = new Date('2026-11-25T00:00:00Z');

    const deletedS3Keys: string[] = [];
    const deletedGridIds: unknown[] = [];

    const s3Override = {
      listObjects: async () => [
        { key: 'tenants/tenant-ret/call-recordings/CA1/old.mp3', lastModified: oldDate },
        { key: 'tenants/tenant-ret/call-recordings/CA2/fresh.mp3', lastModified: freshDate },
        { key: 'tenants/other-tenant/call-recordings/CA3/old.mp3', lastModified: oldDate },
      ],
      deleteObjects: async (keys: string[]) => {
        deletedS3Keys.push(...keys);
      },
    };

    const gridFsOverride = {
      findExpired: async () => [
        { id: 'grid-1', filename: 'tenants/tenant-ret/call-recordings/CA1/old.webm' },
        { id: 'grid-evil', filename: 'tenants/other-tenant/call-recordings/CA9/secret.webm' },
      ],
      deleteFile: async (id: unknown) => {
        deletedGridIds.push(id);
      },
    };

    // 1) Dry run counts without deleting
    const dryRes = await runRetentionCleanupJob({
      now,
      dryRun: true,
      tenantIds: ['tenant-ret'],
      s3Override,
      gridFsOverride,
    });
    expect(dryRes.dryRun).toBe(true);
    expect(dryRes.purgedS3Objects).toBe(1);
    expect(dryRes.purgedGridFsFiles).toBe(1);
    expect(dryRes.purgedTranscripts).toBe(2);
    expect(deletedS3Keys.length).toBe(0);
    expect(deletedGridIds.length).toBe(0);
    expect(deleteManySpy).not.toHaveBeenCalled();
    expect(countSpy).toHaveBeenCalled();

    // 2) Live run deletes only expired files inside tenants/tenant-ret/
    const liveRes = await runRetentionCleanupJob({
      now,
      dryRun: false,
      tenantIds: ['tenant-ret'],
      s3Override,
      gridFsOverride,
    });
    expect(liveRes.purgedS3Objects).toBe(1);
    expect(liveRes.purgedGridFsFiles).toBe(1);
    expect(liveRes.purgedTranscripts).toBe(2);
    expect(deletedS3Keys).toEqual(['tenants/tenant-ret/call-recordings/CA1/old.mp3']);
    expect(deletedGridIds).toEqual(['grid-1']);
  });
});
