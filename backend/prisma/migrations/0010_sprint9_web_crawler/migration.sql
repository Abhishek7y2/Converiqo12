-- TSK-AI-09: Web URL Crawler & Continuous Document Re-indexing
-- This migration is authored only; apply it through the approved deployment workflow after review.

-- 1. Create Enums
CREATE TYPE "WebSourceStatus" AS ENUM ('PENDING', 'CRAWLING', 'COMPLETED', 'PARTIAL_FAILED', 'FAILED');
CREATE TYPE "CrawlJobStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'PARTIAL_FAILED', 'FAILED');
CREATE TYPE "CrawledPageStatus" AS ENUM ('DISCOVERED', 'FETCHED', 'EXTRACTED', 'INDEXED', 'UNCHANGED', 'FAILED');

-- 2. Create Web Sources Table
CREATE TABLE "knowledge_web_sources" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "url" VARCHAR(1024) NOT NULL,
    "normalizedUrl" VARCHAR(1024) NOT NULL,
    "rootDomain" VARCHAR(255) NOT NULL,
    "isSitemap" BOOLEAN NOT NULL DEFAULT false,
    "crawlDepth" INTEGER NOT NULL DEFAULT 1,
    "category" VARCHAR(100) NOT NULL DEFAULT 'Web Knowledge',
    "status" "WebSourceStatus" NOT NULL DEFAULT 'PENDING',
    "pagesDiscovered" INTEGER NOT NULL DEFAULT 0,
    "pagesIndexed" INTEGER NOT NULL DEFAULT 0,
    "lastCrawledAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdById" VARCHAR(36),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_web_sources_pkey" PRIMARY KEY ("id")
);

-- 3. Create Crawl Jobs Table
CREATE TABLE "knowledge_crawl_jobs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "status" "CrawlJobStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseToken" TEXT,
    "leaseExpiresAt" TIMESTAMP(3),
    "pagesTotal" INTEGER NOT NULL DEFAULT 0,
    "pagesProcessed" INTEGER NOT NULL DEFAULT 0,
    "pagesFailed" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_crawl_jobs_pkey" PRIMARY KEY ("id")
);

-- 4. Create Crawled Pages Table
CREATE TABLE "knowledge_crawled_pages" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "documentId" TEXT,
    "url" VARCHAR(1024) NOT NULL,
    "canonicalUrl" VARCHAR(1024),
    "title" VARCHAR(512),
    "depth" INTEGER NOT NULL DEFAULT 0,
    "contentHash" VARCHAR(64) NOT NULL,
    "status" "CrawledPageStatus" NOT NULL DEFAULT 'DISCOVERED',
    "httpStatusCode" INTEGER,
    "errorMessage" TEXT,
    "lastFetchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_crawled_pages_pkey" PRIMARY KEY ("id")
);

-- 5. Indexes
CREATE INDEX "knowledge_web_sources_tenantId_status_idx" ON "knowledge_web_sources"("tenantId", "status");
CREATE INDEX "knowledge_web_sources_tenantId_rootDomain_idx" ON "knowledge_web_sources"("tenantId", "rootDomain");

CREATE INDEX "knowledge_crawl_jobs_status_availableAt_idx" ON "knowledge_crawl_jobs"("status", "availableAt");
CREATE INDEX "knowledge_crawl_jobs_tenantId_sourceId_idx" ON "knowledge_crawl_jobs"("tenantId", "sourceId");

CREATE UNIQUE INDEX "knowledge_crawled_pages_tenantId_url_key" ON "knowledge_crawled_pages"("tenantId", "url");
CREATE INDEX "knowledge_crawled_pages_tenantId_sourceId_idx" ON "knowledge_crawled_pages"("tenantId", "sourceId");
CREATE INDEX "knowledge_crawled_pages_tenantId_contentHash_idx" ON "knowledge_crawled_pages"("tenantId", "contentHash");

-- 6. Foreign Key Constraints
ALTER TABLE "knowledge_web_sources"
    ADD CONSTRAINT "knowledge_web_sources_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "knowledge_web_sources"
    ADD CONSTRAINT "knowledge_web_sources_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "knowledge_crawl_jobs"
    ADD CONSTRAINT "knowledge_crawl_jobs_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "knowledge_crawl_jobs"
    ADD CONSTRAINT "knowledge_crawl_jobs_sourceId_fkey"
    FOREIGN KEY ("sourceId") REFERENCES "knowledge_web_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "knowledge_crawled_pages"
    ADD CONSTRAINT "knowledge_crawled_pages_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "knowledge_crawled_pages"
    ADD CONSTRAINT "knowledge_crawled_pages_sourceId_fkey"
    FOREIGN KEY ("sourceId") REFERENCES "knowledge_web_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "knowledge_crawled_pages"
    ADD CONSTRAINT "knowledge_crawled_pages_documentId_fkey"
    FOREIGN KEY ("documentId") REFERENCES "knowledge_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
