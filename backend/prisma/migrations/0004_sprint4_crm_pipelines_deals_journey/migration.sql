-- =========================================================================
-- CONVERIQO ENTERPRISE SUITE - SPRINT 4 DATABASE MIGRATION
-- Sales Pipelines, Pipeline Stages, Opportunities/Deals, Stage Transitions,
-- and Entity Journey Audit History
-- =========================================================================

-- 1. Create Pipelines Table
CREATE TABLE IF NOT EXISTS "pipelines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(255),
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pipelines_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "pipelines_tenantId_name_key" ON "pipelines"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "pipelines_tenantId_isDefault_idx" ON "pipelines"("tenantId", "isDefault");

-- 2. Create Pipeline Stages Table
CREATE TABLE IF NOT EXISTS "pipeline_stages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "pipelineId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "probability" INTEGER NOT NULL DEFAULT 50,
    "isWon" BOOLEAN NOT NULL DEFAULT false,
    "isLost" BOOLEAN NOT NULL DEFAULT false,
    "color" VARCHAR(50),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pipeline_stages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "pipeline_stages_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "pipeline_stages_pipelineId_name_key" ON "pipeline_stages"("pipelineId", "name");
CREATE INDEX IF NOT EXISTS "pipeline_stages_tenantId_pipelineId_order_idx" ON "pipeline_stages"("tenantId", "pipelineId", "order");

-- 3. Create Deals Table
CREATE TABLE IF NOT EXISTS "deals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "pipelineId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "assignedUserId" TEXT,
    "title" VARCHAR(255) NOT NULL,
    "companyName" VARCHAR(255) NOT NULL,
    "leadName" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "currency" VARCHAR(10) NOT NULL DEFAULT '$',
    "probability" INTEGER NOT NULL DEFAULT 50,
    "weightedAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "closeDate" TIMESTAMP(3),
    "priority" VARCHAR(50) NOT NULL DEFAULT 'Normal',
    "ownerName" VARCHAR(150),
    "wonReason" TEXT,
    "lostReason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "deals_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "deals_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "deals_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "deals_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "deals_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "deals_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "deals_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "deals_tenantId_pipelineId_stageId_idx" ON "deals"("tenantId", "pipelineId", "stageId");
CREATE INDEX IF NOT EXISTS "deals_tenantId_leadId_idx" ON "deals"("tenantId", "leadId");
CREATE INDEX IF NOT EXISTS "deals_tenantId_contactId_idx" ON "deals"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "deals_tenantId_organizationId_idx" ON "deals"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "deals_tenantId_priority_idx" ON "deals"("tenantId", "priority");
CREATE INDEX IF NOT EXISTS "deals_tenantId_createdAt_idx" ON "deals"("tenantId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "deals_tenantId_deletedAt_idx" ON "deals"("tenantId", "deletedAt");

-- 4. Create Deal Stage History Table (Audit Trail)
CREATE TABLE IF NOT EXISTS "deal_stage_history" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "fromStageId" TEXT,
    "toStageId" TEXT NOT NULL,
    "fromStageName" VARCHAR(100),
    "toStageName" VARCHAR(100) NOT NULL,
    "actorId" TEXT,
    "actorName" VARCHAR(150),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "deal_stage_history_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "deal_stage_history_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "deal_stage_history_fromStageId_fkey" FOREIGN KEY ("fromStageId") REFERENCES "pipeline_stages"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "deal_stage_history_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "deal_stage_history_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "deal_stage_history_tenantId_dealId_createdAt_idx" ON "deal_stage_history"("tenantId", "dealId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "deal_stage_history_dealId_createdAt_idx" ON "deal_stage_history"("dealId", "createdAt" DESC);

-- 5. Create Entity Journey Events Table (Universal CRM Immutable Timeline)
CREATE TABLE IF NOT EXISTS "entity_journey_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "entityType" VARCHAR(50) NOT NULL,
    "entityId" VARCHAR(36) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "previousState" VARCHAR(100),
    "newState" VARCHAR(100),
    "actorId" TEXT,
    "actorName" VARCHAR(150),
    "description" TEXT NOT NULL,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "entity_journey_events_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "entity_journey_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "entity_journey_events_tenantId_entityType_entityId_createdAt_idx" ON "entity_journey_events"("tenantId", "entityType", "entityId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "entity_journey_events_entityId_createdAt_idx" ON "entity_journey_events"("entityId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "entity_journey_events_eventType_idx" ON "entity_journey_events"("eventType");
