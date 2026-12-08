import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { knowledgeOrchestrator, toWhatsAppRequest } from '../ai-orchestrator';
import { whatsAppService } from './whatsapp.service';
import { vaultService } from '../vault/vault.service';

export interface WhatsAppInboundAiJob {
  tenantId: string;
  conversationId: string;
  inboundMessageId: string;
  customerPhone: string;
  messageText: string;
}

export class WhatsAppAiQueue {
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private redis: Redis | null = null;
  private readonly queueName = 'converiqo-whatsapp-ai';

  private isRedisAllowed(): boolean {
    return !process.env.VITEST && env.NODE_ENV !== 'test';
  }

  private getRedis(): Redis {
    if (!this.redis) {
      if (env.REDIS_URL) {
        this.redis = new Redis(env.REDIS_URL, {
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
          lazyConnect: true,
        });
      } else {
        this.redis = new Redis({
          host: env.REDIS_HOST,
          port: env.REDIS_PORT,
          password: env.REDIS_PASSWORD || undefined,
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
          lazyConnect: true,
        });
      }
    }
    return this.redis;
  }

  private getQueue(): Queue {
    if (!this.queue) {
      this.queue = new Queue(this.queueName, {
        connection: this.getRedis() as any,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: false, // Dead-letter retention for failed jobs
        },
      });
    }
    return this.queue;
  }

  public startWorker() {
    if (!this.isRedisAllowed() || this.worker) return;
    this.worker = new Worker(
      this.queueName,
      async (job: Job<WhatsAppInboundAiJob>) => {
        await this.processInboundAiJob(job.data);
      },
      {
        connection: this.getRedis() as any,
        concurrency: 4,
      }
    );
    this.worker.on('failed', (job, err) => {
      console.error(`[WhatsAppAiQueue] Job ${job?.id} failed (dead-lettered if exhausted):`, err?.message);
    });
  }

  public async stopWorker() {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
    if (this.redis) {
      await this.redis.quit().catch(() => {});
      this.redis = null;
    }
  }

  /**
   * Enqueues an inbound WhatsApp message for AI response generation with jobId idempotency.
   */
  public async enqueueInboundReply(jobData: WhatsAppInboundAiJob): Promise<{ queued: boolean }> {
    if (!this.isRedisAllowed()) {
      return { queued: false };
    }
    try {
      this.startWorker();
      await this.getQueue().add('whatsapp-ai-reply', jobData, {
        jobId: `wa-ai:${jobData.tenantId}:${jobData.inboundMessageId}`,
      });
      return { queued: true };
    } catch (err) {
      console.warn('[WhatsAppAiQueue] Failed to enqueue AI reply job:', (err as Error)?.message);
      return { queued: false };
    }
  }

  /**
   * Processes an inbound WhatsApp message via KnowledgeOrchestrator and dispatches
   * the grounded reply through WhatsAppService (Meta Graph API + DB persistence).
   */
  public async processInboundAiJob(data: WhatsAppInboundAiJob): Promise<{
    replied: boolean;
    reason?: string;
    messageId?: string;
  }> {
    const conversation = await prisma.whatsAppConversation.findFirst({
      where: { id: data.conversationId, tenantId: data.tenantId },
    });

    if (!conversation) {
      return { replied: false, reason: 'Conversation not found' };
    }

    // Respect human-agent handover
    if (conversation.assignedUserId) {
      return { replied: false, reason: 'Human agent assigned (handover active)' };
    }

    // Check tenant-level WhatsApp AI enable/disable setting
    try {
      const secret = await vaultService.getDecryptedSecretForProvider(data.tenantId, 'WHATSAPP_META');
      if (secret && secret.aiEnabled === 'false') {
        return { replied: false, reason: 'WhatsApp AI auto-reply disabled for tenant' };
      }
    } catch {
      // Proceed if vault check is not blocking AI config
    }

    // Load recent tenant-scoped conversation history
    const recentMsgs = await prisma.whatsAppMessage.findMany({
      where: { tenantId: data.tenantId, conversationId: data.conversationId },
      orderBy: { createdAt: 'desc' },
      take: 8,
    });

    const history = recentMsgs
      .slice()
      .reverse()
      .filter((m) => m.id !== data.inboundMessageId && m.body)
      .map((m) => ({
        role: (m.direction === 'INBOUND' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: String(m.body || ''),
      }));

    const orchRes = await knowledgeOrchestrator.respond(
      toWhatsAppRequest({
        tenantId: data.tenantId,
        messageText: data.messageText,
        customerPhone: data.customerPhone,
        history,
      })
    );

    const replyText = (orchRes.reply || orchRes.spokenReply || '').trim();
    if (!replyText) {
      return { replied: false, reason: 'Empty orchestrator response' };
    }

    const sendRes = await whatsAppService.sendMessage(data.tenantId, data.conversationId, {
      type: 'TEXT',
      text: replyText,
    });

    return {
      replied: true,
      messageId: sendRes.message.id,
    };
  }
}

export const whatsAppAiQueue = new WhatsAppAiQueue();
