import { Worker } from 'bullmq';
import { z } from 'zod';
import { prisma } from '../../../config/database';
import { inboxGateway } from '../../inbox/inbox.gateway';
import { crmEventBus } from '../../crm/events/crm-event-bus';
import { recordingStorageService } from '../recording-storage.service';
import { voiceProviderRouter } from '../providers/adapters';
import {
  CrmSyncPayload,
  PostCallAnalysisPayload,
  RecordingIngestPayload,
  voiceQueues,
} from './voice-queues';

const postCallAnalysisSchema = z.object({
  summary: z.string().min(1).max(500),
  sentiment: z.enum(['positive', 'neutral', 'negative']),
  outcome: z.string().min(1).max(120),
  nextAction: z.string().min(1).max(200),
});

export type PostCallAnalysisResult = z.infer<typeof postCallAnalysisSchema>;

export async function analyzeCallTranscriptWithFallback(
  turns: string[],
  durationSec = 0,
  llmCall?: (prompt: string, signal: AbortSignal) => Promise<string>
): Promise<PostCallAnalysisResult> {
  const joined = turns.join('\n');
  const fallback = (): PostCallAnalysisResult => {
    const sentiment = /thank|great|good|haan|bilkul|interested/i.test(joined)
      ? 'positive'
      : /issue|problem|cancel|refund|angry/i.test(joined)
      ? 'negative'
      : 'neutral';
    const outcome =
      turns.length >= 2 ? 'Connected & Engaged' : durationSec ? 'Short Call' : 'Completed';
    const summary =
      turns.length > 0
        ? `AI Call (${turns.length} turns): ${turns.slice(0, 3).join(' | ').slice(0, 220)}`
        : `Twilio AI Call (${durationSec}s)`;
    const nextAction =
      sentiment === 'negative'
        ? 'Assign to support supervisor for follow-up'
        : outcome === 'Connected & Engaged'
        ? 'Send follow-up summary to caller'
        : 'Log call attempt';
    return { summary, sentiment, outcome, nextAction };
  };

  if (turns.length === 0) return fallback();

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 4000);
  try {
    const prompt = `Analyze this call transcript and respond ONLY with valid JSON matching {"summary": string, "sentiment": "positive"|"neutral"|"negative", "outcome": string, "nextAction": string}:\n${joined.slice(0, 3000)}`;
    const raw = llmCall
      ? await llmCall(prompt, ac.signal)
      : (
          await voiceProviderRouter.streamLlmWithHedging(
            {
              userMessage: prompt,
              history: [],
              systemPrompt: 'You are a strict JSON post-call analyzer. Output JSON only.',
              temperature: 0.1,
              maxTokens: 200,
            },
            {},
            ac.signal
          )
        ).reply;

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback();
    const parsed = postCallAnalysisSchema.safeParse(JSON.parse(jsonMatch[0]));
    return parsed.success ? parsed.data : fallback();
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}

export async function processRecordingIngest(payload: RecordingIngestPayload): Promise<void> {
  const { callSid, recordingSid, recordingUrl, recordingDurationSec } = payload;

  const conv = await prisma.inboxConversation.findFirst({
    where: { channel: 'CALL', channelConversationId: callSid },
    select: { id: true, tenantId: true },
  });
  const tenantId = conv?.tenantId || payload.tenantId || null;

  const uploadRes = await recordingStorageService.uploadTwilioRecording({
    tenantId,
    callSid,
    recordingSid,
    recordingUrl,
  });

  await recordingStorageService.syncCallRecordingMetadata({
    tenantId,
    callSid,
    uploadRes,
    recordingDurationSec,
    recordingSid,
    twilioRecordingUrl: recordingUrl,
    source: 'twilio-callback',
  });

  await voiceQueues.enqueuePostCallAnalysis({
    tenantId,
    callSid,
    recordingSid,
    recordingKey: uploadRes.key,
    recordingDurationSec,
  });
}

export async function processPostCallAnalysis(payload: PostCallAnalysisPayload): Promise<void> {
  const conv = await prisma.inboxConversation.findFirst({
    where: { channel: 'CALL', channelConversationId: payload.callSid },
    include: {
      activities: {
        where: { activityType: 'CALL_TRANSCRIPT' },
        orderBy: { timestamp: 'asc' },
        take: 40,
      },
    },
  });

  const turns = (conv?.activities || []).map((a) => `${a.senderType}: ${a.body}`);
  const analysis = await analyzeCallTranscriptWithFallback(
    turns,
    payload.recordingDurationSec || 0
  );

  if (conv) {
    const createdActivity = await prisma.inboxActivity.create({
      data: {
        tenantId: conv.tenantId,
        conversationId: conv.id,
        channel: 'CALL',
        activityType: 'SYSTEM',
        direction: 'INBOUND',
        senderType: 'SYSTEM',
        body: analysis.summary,
        metadata: {
          callSid: payload.callSid,
          sentiment: analysis.sentiment,
          outcome: analysis.outcome,
          nextAction: analysis.nextAction,
          turnCount: turns.length,
        },
      },
    });

    inboxGateway.broadcastToTenant(conv.tenantId, 'inbox:activity_created', {
      conversationId: conv.id,
      activityId: createdActivity.id,
      activityType: 'SYSTEM',
      channel: 'CALL',
    });
    crmEventBus.publish({
      tenantId: conv.tenantId,
      event: 'crm.inbox.activity_created',
      entityId: conv.id,
      entityType: 'conversation',
      dedupeKey: createdActivity.id,
      data: {
        activityId: createdActivity.id,
        sentiment: analysis.sentiment,
        outcome: analysis.outcome,
        nextAction: analysis.nextAction,
      },
    });
  }

  await voiceQueues.enqueueCrmSync({
    tenantId: conv?.tenantId || payload.tenantId,
    callSid: payload.callSid,
    summary: analysis.summary,
    sentiment: analysis.sentiment,
    outcome: analysis.outcome,
    nextAction: analysis.nextAction,
  });
}

export async function processCrmSync(payload: CrmSyncPayload): Promise<void> {
  const recentLeads = await prisma.lead.findMany({
    where: payload.tenantId ? { tenantId: payload.tenantId } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 40,
  });
  const matchedLead = recentLeads.find((l) => {
    try {
      const m = typeof l.metadata === 'string' ? JSON.parse(l.metadata) : (l.metadata as any);
      return m && m.callSid === payload.callSid;
    } catch {
      return false;
    }
  });

  if (matchedLead) {
    let prevMeta: Record<string, any> = {};
    try {
      prevMeta =
        typeof matchedLead.metadata === 'string'
          ? JSON.parse(matchedLead.metadata)
          : (matchedLead.metadata as any) || {};
    } catch {}
    await prisma.lead.update({
      where: { id: matchedLead.id },
      data: {
        metadata: JSON.stringify({
          ...prevMeta,
          remarks: payload.summary,
          sentiment: payload.sentiment,
          outcome: payload.outcome,
          syncedAt: new Date().toISOString(),
        }),
      },
    });

    crmEventBus.publish({
      tenantId: matchedLead.tenantId,
      event: 'crm.lead.updated',
      entityId: matchedLead.id,
      entityType: 'lead',
      dedupeKey: payload.callSid,
      data: {
        sentiment: payload.sentiment,
        outcome: payload.outcome,
        nextAction: payload.nextAction,
      },
    });
  }
}

const activeWorkers: Worker[] = [];

function attachDlqListener(worker: Worker, queueName: 'recording-ingest' | 'post-call-analysis' | 'crm-sync'): void {
  worker.on('failed', (job, err) => {
    if (job && job.attemptsMade >= (job.opts.attempts || 3)) {
      void voiceQueues.pushToDlq({
        queue: queueName,
        jobId: String(job.id),
        payload: job.data,
        error: err.message,
        attempts: job.attemptsMade,
        failedAt: new Date().toISOString(),
      });
    }
  });
}

export function startVoiceWorkers(): void {
  // Always wire in-memory fallback processors for local dev / test mode
  voiceQueues.recordingIngestMem.registerProcessor(processRecordingIngest);
  voiceQueues.postCallAnalysisMem.registerProcessor(processPostCallAnalysis);
  voiceQueues.crmSyncMem.registerProcessor(processCrmSync);

  const conn = voiceQueues.getRedisConnection();
  if (!conn) return;

  const w1 = new Worker<RecordingIngestPayload>(
    'recording-ingest',
    async (job) => processRecordingIngest(job.data),
    { connection: conn as any, concurrency: 4 }
  );
  attachDlqListener(w1, 'recording-ingest');

  const w2 = new Worker<PostCallAnalysisPayload>(
    'post-call-analysis',
    async (job) => processPostCallAnalysis(job.data),
    { connection: conn as any, concurrency: 4 }
  );
  attachDlqListener(w2, 'post-call-analysis');

  const w3 = new Worker<CrmSyncPayload>(
    'crm-sync',
    async (job) => processCrmSync(job.data),
    { connection: conn as any, concurrency: 4 }
  );
  attachDlqListener(w3, 'crm-sync');

  activeWorkers.push(w1, w2, w3);
}

export async function stopVoiceWorkers(): Promise<void> {
  await Promise.allSettled(activeWorkers.map((w) => w.close()));
  activeWorkers.length = 0;
}
