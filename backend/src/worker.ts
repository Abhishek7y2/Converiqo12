import './config/env';
import { prisma } from './config/database';
import { KnowledgeIndexWorker } from './modules/knowledge/knowledge-index.worker';
import { CrawlerWorker } from './modules/knowledge/crawler/crawler.worker';
import { workflowExecutionWorker } from './modules/automation/execution';
import { whatsAppAiQueue } from './modules/whatsapp/whatsapp-ai.queue';
import { closeAllOwnedRedisClients } from './config/redis';
import { reminderWorker } from './modules/crm/operations/reminder.worker';
import { crmOutboxWorker } from './modules/crm/events/crm-outbox.worker';
import { followUpEventBridge, followUpSchedulerWorker } from './modules/voice-followup';

const logger = {
  info: (obj: object, message?: string) => console.log('[Worker]', message || '', obj),
  warn: (obj: object, message?: string) => console.warn('[Worker]', message || '', obj),
};

async function startWorkers() {
  console.log('[Worker] Starting Converiqo Enterprise dedicated background worker...');
  await prisma.$connect();

  const knowledgeIndexWorker = new KnowledgeIndexWorker(undefined, logger);
  const crawlerWorker = new CrawlerWorker(undefined, logger);

  knowledgeIndexWorker.start();
  crawlerWorker.start();
  await workflowExecutionWorker.start();
  whatsAppAiQueue.startWorker();
  followUpEventBridge.start();
  followUpSchedulerWorker.start();
  reminderWorker.start();
  crmOutboxWorker.start();

  console.log('[Worker] All background workers started (no HTTP server bound).');

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Worker] Received ${signal}. Gracefully stopping workers...`);

    followUpEventBridge.stop();
    await Promise.allSettled([
      knowledgeIndexWorker.stop(),
      crawlerWorker.stop(),
      workflowExecutionWorker.stop(),
      whatsAppAiQueue.stopWorker(),
      followUpSchedulerWorker.stop(),
      reminderWorker.stop(),
      crmOutboxWorker.stop(),
      closeAllOwnedRedisClients(),
    ]);

    await prisma.$disconnect().catch(() => {});
    console.log('[Worker] Shutdown complete.');
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startWorkers().catch((err) => {
  console.error('[Worker] Fatal startup error:', err);
  process.exit(1);
});
