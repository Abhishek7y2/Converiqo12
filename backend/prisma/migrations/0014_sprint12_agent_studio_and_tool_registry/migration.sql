-- =========================================================================
-- Migration: 0014_sprint12_agent_studio_and_tool_registry
-- Scope: Sprint 12 — Agent Studio (TSK-AI-02..04) & Custom Tool Registry (TSK-AI-10)
-- Target Database: PostgreSQL 16 (Neon / Local)
-- State: AUTHORED & VALIDATED (NOT APPLIED TO PRODUCTION)
-- =========================================================================

-- CreateEnum
CREATE TYPE "VoiceAgentStatus" AS ENUM ('active', 'draft', 'paused', 'archived');

-- CreateEnum
CREATE TYPE "ToolStatus" AS ENUM ('Active', 'Testing', 'Disabled');

-- CreateTable
CREATE TABLE "voice_agents" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "role" VARCHAR(255) NOT NULL DEFAULT 'Inbound Support & Triaging',
    "department" VARCHAR(100) NOT NULL DEFAULT 'Customer Service',
    "personaTitle" VARCHAR(255) NOT NULL DEFAULT 'Senior Customer Experience Specialist',
    "provider" VARCHAR(50) NOT NULL DEFAULT 'ElevenLabs',
    "voiceName" VARCHAR(100) NOT NULL DEFAULT 'Rachel (Calm & Clear)',
    "voiceId" VARCHAR(100),
    "phone" VARCHAR(50),
    "status" "VoiceAgentStatus" NOT NULL DEFAULT 'draft',
    "avatarUrl" VARCHAR(1024),
    "avatarBg" VARCHAR(50) DEFAULT 'bg-blue-600',
    "description" TEXT,
    "speakingRate" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "stability" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "interruptionSensitivity" VARCHAR(50) NOT NULL DEFAULT 'balanced',
    "backgroundAmbience" VARCHAR(50) NOT NULL DEFAULT 'none',
    "modelProvider" VARCHAR(50) NOT NULL DEFAULT 'gpt-4o',
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "maxTokens" INTEGER NOT NULL DEFAULT 250,
    "systemPrompt" TEXT,
    "greetingMessage" TEXT,
    "fallbackMessage" TEXT,
    "forbiddenWordsJson" TEXT,
    "knowledgeDocsJson" TEXT,
    "boundToolsJson" TEXT,
    "noiseSuppression" VARCHAR(50) NOT NULL DEFAULT 'medium',
    "silenceTimeoutMs" INTEGER NOT NULL DEFAULT 650,
    "webhookUrl" VARCHAR(1024),
    "webhookSecret" VARCHAR(255),
    "postCallSms" BOOLEAN NOT NULL DEFAULT false,
    "postCallCrmSync" BOOLEAN NOT NULL DEFAULT true,
    "callsHandled" INTEGER NOT NULL DEFAULT 0,
    "successRate" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "avgLatencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voice_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_tools" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "description" TEXT NOT NULL,
    "method" VARCHAR(10) NOT NULL DEFAULT 'POST',
    "endpoint" VARCHAR(1024) NOT NULL,
    "parametersJson" TEXT NOT NULL,
    "timeoutMs" INTEGER NOT NULL DEFAULT 5000,
    "status" "ToolStatus" NOT NULL DEFAULT 'Active',
    "authRequired" BOOLEAN NOT NULL DEFAULT true,
    "enabledAgentsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "custom_tools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "voice_agents_tenantId_status_idx" ON "voice_agents"("tenantId", "status");

-- CreateIndex
CREATE INDEX "voice_agents_tenantId_name_idx" ON "voice_agents"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "custom_tools_tenantId_name_key" ON "custom_tools"("tenantId", "name");

-- CreateIndex
CREATE INDEX "custom_tools_tenantId_status_idx" ON "custom_tools"("tenantId", "status");

-- AddForeignKey
ALTER TABLE "voice_agents" ADD CONSTRAINT "voice_agents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_tools" ADD CONSTRAINT "custom_tools_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
