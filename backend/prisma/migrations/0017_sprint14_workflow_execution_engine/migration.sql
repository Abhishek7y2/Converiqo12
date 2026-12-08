-- =========================================================================
-- Migration: 0017_sprint14_workflow_execution_engine
-- Scope: Sprint 14 Milestone 14.2 — Centralized Automation Engine Execution Runtime
-- Target Database: PostgreSQL 16 (Neon / Local)
-- State: AUTHORED & VALIDATED (FORWARD-ONLY)
-- =========================================================================

-- CreateTable: workflow_executions
CREATE TABLE "workflow_executions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "workflowVersion" INTEGER NOT NULL,
    "workflowSnapshot" JSONB NOT NULL,
    "triggerType" VARCHAR(100) NOT NULL,
    "triggerPayload" JSONB NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "idempotencyKey" VARCHAR(255),
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "failureCode" VARCHAR(100),
    "failureMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: workflow_node_executions
CREATE TABLE "workflow_node_executions" (
    "id" TEXT NOT NULL,
    "executionId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nodeId" VARCHAR(100) NOT NULL,
    "nodeType" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "nextAttemptAt" TIMESTAMP(3),
    "result" JSONB,
    "failureCode" VARCHAR(100),
    "failureMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_node_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: workflow_outbox
CREATE TABLE "workflow_outbox" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "executionId" TEXT NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_outbox_pkey" PRIMARY KEY ("id")
);

-- Execution indexes and uniqueness
CREATE INDEX "workflow_executions_tenantId_status_idx" ON "workflow_executions"("tenantId", "status");
CREATE INDEX "workflow_executions_tenantId_workflowId_idx" ON "workflow_executions"("tenantId", "workflowId");
CREATE INDEX "workflow_executions_tenantId_createdAt_idx" ON "workflow_executions"("tenantId", "createdAt");
CREATE INDEX "workflow_executions_status_createdAt_idx" ON "workflow_executions"("status", "createdAt");
CREATE UNIQUE INDEX "workflow_executions_tenantId_idempotencyKey_key" ON "workflow_executions"("tenantId", "idempotencyKey");

-- Node execution indexes and uniqueness
CREATE UNIQUE INDEX "workflow_node_executions_executionId_nodeId_key" ON "workflow_node_executions"("executionId", "nodeId");
CREATE INDEX "workflow_node_executions_tenantId_status_idx" ON "workflow_node_executions"("tenantId", "status");
CREATE INDEX "workflow_node_executions_executionId_status_idx" ON "workflow_node_executions"("executionId", "status");

-- Outbox indexes
CREATE INDEX "workflow_outbox_status_scheduledAt_idx" ON "workflow_outbox"("status", "scheduledAt");
CREATE INDEX "workflow_outbox_tenantId_status_idx" ON "workflow_outbox"("tenantId", "status");
CREATE INDEX "workflow_outbox_executionId_idx" ON "workflow_outbox"("executionId");

-- Foreign key constraints with cascade delete
ALTER TABLE "workflow_executions" ADD CONSTRAINT "workflow_executions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workflow_executions" ADD CONSTRAINT "workflow_executions_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "automation_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workflow_node_executions" ADD CONSTRAINT "workflow_node_executions_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "workflow_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workflow_node_executions" ADD CONSTRAINT "workflow_node_executions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workflow_outbox" ADD CONSTRAINT "workflow_outbox_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workflow_outbox" ADD CONSTRAINT "workflow_outbox_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "workflow_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
