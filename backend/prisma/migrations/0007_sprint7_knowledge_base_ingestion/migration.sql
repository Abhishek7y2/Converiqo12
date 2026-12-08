-- CreateEnum
CREATE TYPE "DocumentFormat" AS ENUM ('PDF', 'DOCX', 'CSV', 'TXT', 'MARKDOWN');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('UPLOADING', 'PROCESSING', 'EXTRACTED', 'FAILED');

-- CreateTable
CREATE TABLE "knowledge_documents" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "fileFormat" "DocumentFormat" NOT NULL,
    "category" VARCHAR(100) NOT NULL DEFAULT 'General Knowledge',
    "fileSizeBytes" INTEGER NOT NULL,
    "checksumSha256" VARCHAR(64) NOT NULL,
    "storageKey" VARCHAR(512) NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'UPLOADING',
    "stage" VARCHAR(50) NOT NULL DEFAULT 'QUEUED',
    "errorMessage" TEXT,
    "extractedText" TEXT,
    "extractedMetadata" JSONB,
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "pageCount" INTEGER NOT NULL DEFAULT 0,
    "createdById" VARCHAR(36),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "knowledge_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_documents_tenantId_checksumSha256_key" ON "knowledge_documents"("tenantId", "checksumSha256");

-- CreateIndex
CREATE INDEX "knowledge_documents_tenantId_status_idx" ON "knowledge_documents"("tenantId", "status");

-- CreateIndex
CREATE INDEX "knowledge_documents_tenantId_fileFormat_idx" ON "knowledge_documents"("tenantId", "fileFormat");

-- CreateIndex
CREATE INDEX "knowledge_documents_tenantId_category_idx" ON "knowledge_documents"("tenantId", "category");

-- CreateIndex
CREATE INDEX "knowledge_documents_tenantId_createdAt_idx" ON "knowledge_documents"("tenantId", "createdAt");

-- AddForeignKey
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
