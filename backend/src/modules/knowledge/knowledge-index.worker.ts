import { KnowledgeService, knowledgeService } from './knowledge.service';
import { faqExtractor } from '../faq/faq.extractor';

interface WorkerLogger {
  info: (obj: object, message?: string) => void;
  warn: (obj: object, message?: string) => void;
}

export class KnowledgeIndexWorker {
  private running = false;
  private loopPromise: Promise<void> | null = null;

  constructor(
    private readonly service: KnowledgeService = knowledgeService,
    private readonly logger?: WorkerLogger,
    private readonly idlePollMs = 1000
  ) {}

  public start() {
    if (this.running) return;
    this.running = true;
    this.logger?.info({}, 'Knowledge indexing worker started');
    this.service.enqueueOrphanExtractedDocuments().then((count) => {
      if (count > 0) {
        this.logger?.info({ count }, 'Auto-queued unindexed knowledge documents on startup');
      }
    }).catch(() => {});
    this.loopPromise = this.runLoop();
  }

  public async stop() {
    this.running = false;
    await this.loopPromise;
    this.loopPromise = null;
    this.logger?.info({}, 'Knowledge indexing worker stopped');
  }

  private async runLoop() {
    while (this.running) {
      try {
        const result = (await this.service.processNextIndexJob()) as any;
        if (result?.processed) {
          if (result.succeeded && result.tenantId && result.documentId) {
            faqExtractor.extractFromDocument(result.tenantId, result.documentId).catch(() => {});
          }
          continue;
        }
      } catch {
        // Keep the durable worker alive through transient database failures.
        this.logger?.warn({}, 'Knowledge indexing worker poll failed; it will retry');
      }
      await new Promise((resolve) => setTimeout(resolve, this.idlePollMs));
    }
  }
}
