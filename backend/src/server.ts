import { buildApp } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { closeAllOwnedRedisClients, closeSharedRedisClient } from './config/redis';
import { crmEventBus } from './modules/crm/events/crm-event-bus';
import { crmOutboxWorker } from './modules/crm/events/crm-outbox.worker';
import { reminderWorker } from './modules/crm/operations/reminder.worker';
import { followUpEventBridge, followUpSchedulerWorker } from './modules/voice-followup';
import { ensureDatabaseReady } from './config/bootstrap';
import { KnowledgeIndexWorker } from './modules/knowledge/knowledge-index.worker';
import { faqOutboxProcessor } from './modules/faq/faq.outbox';
import { CrawlerWorker } from './modules/knowledge/crawler/crawler.worker';
import { whatsAppGateway } from './modules/whatsapp/whatsapp.gateway';
import { inboxGateway } from './modules/inbox/inbox.gateway';
import { twilioStreamGateway } from './modules/voice/twilio-stream.gateway';
import { voiceSessionRegistry } from './modules/voice/session/session-registry';
import { scheduleRetentionCleanup, stopRetentionCleanup } from './modules/voice/security/voice-security';
import { startVoiceWorkers, stopVoiceWorkers } from './modules/voice/queues/voice-workers';
import { workflowExecutionWorker } from './modules/automation/execution';
import { whatsAppAiQueue } from './modules/whatsapp/whatsapp-ai.queue';
import { closeMongoClient } from './config/mongodb';

async function startServer() {
  const app = buildApp();
  const knowledgeIndexWorker = new KnowledgeIndexWorker(undefined, app.log);
  const crawlerWorker = new CrawlerWorker(undefined, app.log);

  // Attempt database connection
  await connectDatabase();
  await ensureDatabaseReady(app.log);

  // Attach Real-time WebSocket Gateways
  whatsAppGateway.attach(app.server);
  inboxGateway.attach(app.server);
  twilioStreamGateway.attach(app.server);

  try {
    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });
    app.log.info(`Converiqo Enterprise Backend listening on ${address}`);
    knowledgeIndexWorker.start();
    faqOutboxProcessor.start();
    crawlerWorker.start();
    voiceSessionRegistry.startJanitor();
    scheduleRetentionCleanup();
    if (env.ENABLE_IN_PROCESS_WORKERS) {
      startVoiceWorkers();
    }
    crmEventBus.initRedisDistribution();
    followUpEventBridge.start();
    followUpSchedulerWorker.start();
    reminderWorker.start();
    crmOutboxWorker.start();
    await workflowExecutionWorker.start();
  } catch (err) {
    app.log.error(err, 'Failed to start server');
    process.exit(1);
  }

  // Graceful Shutdown Handlers
  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
  signals.forEach((signal) => {
    process.on(signal, async () => {
      app.log.info(`Received ${signal}, initiating graceful shutdown...`);
      if ((globalThis as any).__converiqoShuttingDown) return;
      (globalThis as any).__converiqoShuttingDown = true;
      try {
        await twilioStreamGateway.beginDrain(Number(process.env.DRAIN_TIMEOUT_MS || 15000));
        voiceSessionRegistry.stopJanitor();
        stopRetentionCleanup();
        inboxGateway.close();
        whatsAppGateway.close();
        twilioStreamGateway.close();
        if (env.ENABLE_IN_PROCESS_WORKERS) {
          await stopVoiceWorkers();
        }
        followUpEventBridge.stop();
        await followUpSchedulerWorker.stop();
        await reminderWorker.stop();
        await crmOutboxWorker.stop();
        await workflowExecutionWorker.stop();
        await whatsAppAiQueue.stopWorker();
        await crawlerWorker.stop();
        await knowledgeIndexWorker.stop();
        faqOutboxProcessor.stop();
        await app.close();
        await closeMongoClient();
        await closeAllOwnedRedisClients();
        await closeSharedRedisClient();
        await disconnectDatabase();
        app.log.info('Server and database connections terminated safely.');
        process.exit(0);
      } catch (err) {
        app.log.error(err, 'Error during shutdown');
        process.exit(1);
      }
    });
  });
}

startServer().catch((err) => {
  console.error('Fatal error during startup:', err);
  process.exit(1);
});
