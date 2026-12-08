export type WebSourceStatus = 'PENDING' | 'CRAWLING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED';
export type CrawlJobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED';
export type CrawledPageStatus = 'DISCOVERED' | 'FETCHED' | 'EXTRACTED' | 'INDEXED' | 'UNCHANGED' | 'FAILED';

export interface WebSourceItem {
  id: string;
  tenantId: string;
  url: string;
  normalizedUrl: string;
  rootDomain: string;
  isSitemap: boolean;
  crawlDepth: number; // 1, 2, or 3
  category: string;
  status: WebSourceStatus;
  pagesDiscovered: number;
  pagesIndexed: number;
  lastCrawledAt: string | null;
  lastError: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrawlJobItem {
  id: string;
  tenantId: string;
  sourceId: string;
  status: CrawlJobStatus;
  attemptCount: number;
  maxAttempts: number;
  pagesTotal: number;
  pagesProcessed: number;
  pagesFailed: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrawledPageItem {
  id: string;
  tenantId: string;
  sourceId: string;
  documentId: string | null;
  url: string;
  canonicalUrl: string | null;
  title: string | null;
  depth: number;
  contentHash: string;
  status: CrawledPageStatus;
  httpStatusCode: number | null;
  errorMessage: string | null;
  lastFetchedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrawlOptions {
  depth: number; // 1 to 3
  category?: string;
  maxPages?: number; // default: 50
  timeoutMs?: number; // default: 10000
  allowedDomains?: string[]; // default: same root hostname
}

export interface PageExtractionResult {
  url: string;
  canonicalUrl: string;
  title: string;
  cleanedText: string;
  contentHash: string;
  discoveredLinks: string[];
  httpStatusCode: number;
}
