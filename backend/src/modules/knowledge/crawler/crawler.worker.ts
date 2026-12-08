import { CrawlerService, crawlerService } from './crawler.service';

interface WorkerLogger {
  info: (obj: object, message?: string) => void;
  warn: (obj: object, message?: string) => void;
}

export class CrawlerWorker {
  private running = false;
  private loopPromise: Promise<void> | null = null;

  constructor(
    private readonly service: CrawlerService = crawlerService,
    private readonly logger?: WorkerLogger,
    private readonly idlePollMs = 1500
  ) {}

  public start() {
    if (this.running) return;
    this.running = true;
    this.logger?.info({}, 'Knowledge crawler background worker started');
    this.loopPromise = this.runLoop();
  }

  public async stop() {
    this.running = false;
    await this.loopPromise;
    this.loopPromise = null;
    this.logger?.info({}, 'Knowledge crawler background worker stopped');
  }

  private async runLoop() {
    while (this.running) {
      try {
        const result = await this.service.processNextCrawlJob();
        if (result.processed) continue; // Instantly process next pending job if one was just handled
      } catch {
        this.logger?.warn({}, 'Crawl worker poll cycle failed; will retry in next interval');
      }
      await new Promise((resolve) => setTimeout(resolve, this.idlePollMs));
    }
  }
}

export const crawlerWorker = new CrawlerWorker();
