import { connectDatabase, disconnectDatabase } from '../config/database';
import { startVoiceWorkers, stopVoiceWorkers } from '../modules/voice/queues/voice-workers';

async function main() {
  await connectDatabase();
  startVoiceWorkers();
  console.log('[VoiceWorkers] Standalone worker process started (recording-ingest, post-call-analysis, crm-sync)');

  const shutdown = async (signal: string) => {
    console.log(`[VoiceWorkers] Received ${signal}, draining workers...`);
    await stopVoiceWorkers();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void main();
