-- =========================================================================
-- Migration: 0016_sprint14_workflow_schema
-- Scope: Sprint 14 Milestone 14.1 — Workflow Configuration, Tenant Isolation & DAG Validation (TSK-CRM-28 Slice)
-- Target Database: PostgreSQL 16 (Neon / Local)
-- State: AUTHORED & VALIDATED (NOT APPLIED TO PRODUCTION)
-- =========================================================================

-- CreateTable
CREATE TABLE "automation_workflows" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "triggerType" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "bulkWorkflow" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automation_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_nodes" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nodeType" VARCHAR(50) NOT NULL,
    "config" JSONB NOT NULL,
    "positionX" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "positionY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_connections" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sourceNodeId" TEXT NOT NULL,
    "targetNodeId" TEXT NOT NULL,
    "sourceHandle" VARCHAR(50),
    "fromAnchor" VARCHAR(50),
    "toAnchor" VARCHAR(50),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "automation_workflows_tenantId_isActive_idx" ON "automation_workflows"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "automation_workflows_tenantId_deletedAt_idx" ON "automation_workflows"("tenantId", "deletedAt");

-- CreateIndex
CREATE INDEX "automation_workflows_tenantId_triggerType_idx" ON "automation_workflows"("tenantId", "triggerType");

-- CreateIndex
CREATE INDEX "workflow_nodes_workflowId_tenantId_idx" ON "workflow_nodes"("workflowId", "tenantId");

-- CreateIndex
CREATE INDEX "workflow_nodes_tenantId_idx" ON "workflow_nodes"("tenantId");

-- CreateIndex
CREATE INDEX "workflow_connections_workflowId_tenantId_idx" ON "workflow_connections"("workflowId", "tenantId");

-- CreateIndex
CREATE INDEX "workflow_connections_tenantId_idx" ON "workflow_connections"("tenantId");

-- CreateIndex
CREATE INDEX "workflow_connections_sourceNodeId_idx" ON "workflow_connections"("sourceNodeId");

-- CreateIndex
CREATE INDEX "workflow_connections_targetNodeId_idx" ON "workflow_connections"("targetNodeId");

-- AddForeignKey
ALTER TABLE "automation_workflows" ADD CONSTRAINT "automation_workflows_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_nodes" ADD CONSTRAINT "workflow_nodes_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "automation_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_nodes" ADD CONSTRAINT "workflow_nodes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_connections" ADD CONSTRAINT "workflow_connections_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "automation_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_connections" ADD CONSTRAINT "workflow_connections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_connections" ADD CONSTRAINT "workflow_connections_sourceNodeId_fkey" FOREIGN KEY ("sourceNodeId") REFERENCES "workflow_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_connections" ADD CONSTRAINT "workflow_connections_targetNodeId_fkey" FOREIGN KEY ("targetNodeId") REFERENCES "workflow_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
