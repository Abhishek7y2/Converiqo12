-- Converiqo Enterprise Suite - Sprint 2 Migration
-- Description: CRM Leads Engine, Lead Sources & Lead Activity History

-- Create LeadStatus Enum
CREATE TYPE "LeadStatus" AS ENUM ('FRESH', 'UNTOUCHED', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'CONVERTED', 'LOST', 'REVIVED');

-- Create Leads Table
CREATE TABLE "leads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "firstName" VARCHAR(100) NOT NULL,
    "lastName" VARCHAR(100),
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(255),
    "normalizedEmail" VARCHAR(255),
    "phone" VARCHAR(30),
    "normalizedPhone" VARCHAR(30),
    "companyName" VARCHAR(255),
    "source" VARCHAR(100) NOT NULL DEFAULT 'Website Direct',
    "sourceType" VARCHAR(50) NOT NULL DEFAULT 'Inbound',
    "status" "LeadStatus" NOT NULL DEFAULT 'FRESH',
    "subStatus" VARCHAR(100),
    "leadScore" INTEGER NOT NULL DEFAULT 50,
    "scoringBreakdown" TEXT,
    "assignedAgentId" TEXT,
    "reEnquiredCount" INTEGER NOT NULL DEFAULT 0,
    "lastContactedAt" TIMESTAMP(3),
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "leads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "leads_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Create Lead Sources Table
CREATE TABLE "lead_sources" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "channel" VARCHAR(50) NOT NULL,
    "utmSource" VARCHAR(100),
    "utmMedium" VARCHAR(100),
    "utmCampaign" VARCHAR(150),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "lead_sources_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Create Lead Activities Table
CREATE TABLE "lead_activities" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" VARCHAR(150),
    "eventType" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_activities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "lead_activities_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "lead_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Indexes for Leads
CREATE INDEX "leads_tenantId_status_idx" ON "leads"("tenantId", "status");
CREATE INDEX "leads_tenantId_normalizedPhone_idx" ON "leads"("tenantId", "normalizedPhone");
CREATE INDEX "leads_tenantId_normalizedEmail_idx" ON "leads"("tenantId", "normalizedEmail");
CREATE INDEX "leads_tenantId_leadScore_idx" ON "leads"("tenantId", "leadScore");
CREATE INDEX "leads_tenantId_createdAt_idx" ON "leads"("tenantId", "createdAt");
CREATE INDEX "leads_assignedAgentId_idx" ON "leads"("assignedAgentId");

-- Indexes for Lead Sources
CREATE UNIQUE INDEX "lead_sources_tenantId_name_key" ON "lead_sources"("tenantId", "name");
CREATE INDEX "lead_sources_tenantId_channel_idx" ON "lead_sources"("tenantId", "channel");

-- Indexes for Lead Activities
CREATE INDEX "lead_activities_tenantId_leadId_idx" ON "lead_activities"("tenantId", "leadId");
CREATE INDEX "lead_activities_leadId_createdAt_idx" ON "lead_activities"("leadId", "createdAt");
CREATE INDEX "lead_activities_eventType_idx" ON "lead_activities"("eventType");
