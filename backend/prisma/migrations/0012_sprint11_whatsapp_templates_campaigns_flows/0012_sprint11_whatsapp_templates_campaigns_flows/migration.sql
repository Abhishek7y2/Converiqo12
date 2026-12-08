-- Sprint 11: WhatsApp Templates, Campaigns & Flows
-- Migration: 0012_sprint11_whatsapp_templates_campaigns_flows

-- 1. Create Enums
CREATE TYPE "WhatsAppTemplateCategory" AS ENUM ('MARKETING', 'UTILITY', 'AUTHENTICATION');
CREATE TYPE "WhatsAppTemplateStatus" AS ENUM ('DRAFT', 'PENDING_SUBMISSION', 'META_PENDING', 'META_APPROVED', 'META_REJECTED', 'PAUSED', 'DISABLED');
CREATE TYPE "WhatsAppCampaignStatus" AS ENUM ('DRAFT', 'VALIDATING', 'VALIDATED', 'SCHEDULED', 'DISPATCHING', 'COMPLETED', 'CANCELLED', 'FAILED');
CREATE TYPE "WhatsAppRecipientStatus" AS ENUM ('PENDING_REVIEW', 'VALID', 'DUPLICATE', 'INVALID_PHONE', 'SUPPRESSED_NO_CONSENT', 'OPTED_OUT');

-- 2. Create WhatsApp Templates Table
CREATE TABLE "whatsapp_templates" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(512) NOT NULL,
    "category" "WhatsAppTemplateCategory" NOT NULL DEFAULT 'MARKETING',
    "language" VARCHAR(20) NOT NULL DEFAULT 'en_US',
    "status" "WhatsAppTemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "metaTemplateId" VARCHAR(100),
    "headerType" VARCHAR(50),
    "headerText" VARCHAR(200),
    "bodyText" TEXT NOT NULL,
    "footerText" VARCHAR(100),
    "buttonsJson" TEXT,
    "variableSampleJson" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_templates_pkey" PRIMARY KEY ("id")
);

-- 3. Create WhatsApp Campaigns Table
CREATE TABLE "whatsapp_campaigns" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "templateId" TEXT NOT NULL,
    "status" "WhatsAppCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledAt" TIMESTAMP(3),
    "totalRecipients" INTEGER NOT NULL DEFAULT 0,
    "validRecipients" INTEGER NOT NULL DEFAULT 0,
    "duplicateRecipients" INTEGER NOT NULL DEFAULT 0,
    "invalidRecipients" INTEGER NOT NULL DEFAULT 0,
    "suppressedRecipients" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostInr" DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    "variableMappingJson" TEXT,
    "createdById" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_campaigns_pkey" PRIMARY KEY ("id")
);

-- 4. Create WhatsApp Campaign Recipients Table
CREATE TABLE "whatsapp_campaign_recipients" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "rawPhone" VARCHAR(50) NOT NULL,
    "normalizedPhone" VARCHAR(50),
    "customerName" VARCHAR(200),
    "contactId" TEXT,
    "leadId" TEXT,
    "hasMarketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "status" "WhatsAppRecipientStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "validationError" VARCHAR(255),
    "variablesJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_campaign_recipients_pkey" PRIMARY KEY ("id")
);

-- 5. Create WhatsApp Suppressions Table
CREATE TABLE "whatsapp_suppressions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "normalizedPhone" VARCHAR(50) NOT NULL,
    "reason" VARCHAR(50) NOT NULL DEFAULT 'OPT_OUT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_suppressions_pkey" PRIMARY KEY ("id")
);

-- 6. Create WhatsApp Flows Table
CREATE TABLE "whatsapp_flows" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    "metaFlowId" VARCHAR(100),
    "categories" VARCHAR(100) NOT NULL DEFAULT 'LEAD_GENERATION',
    "flowJson" TEXT NOT NULL,
    "screensJson" TEXT,
    "dataApiVersion" VARCHAR(10) NOT NULL DEFAULT '3.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_flows_pkey" PRIMARY KEY ("id")
);

-- 7. Create Indexes and Unique Constraints
CREATE UNIQUE INDEX "whatsapp_templates_tenantId_name_language_key" ON "whatsapp_templates"("tenantId", "name", "language");
CREATE INDEX "whatsapp_templates_tenantId_status_idx" ON "whatsapp_templates"("tenantId", "status");

CREATE INDEX "whatsapp_campaigns_tenantId_status_idx" ON "whatsapp_campaigns"("tenantId", "status");
CREATE INDEX "whatsapp_campaigns_tenantId_templateId_idx" ON "whatsapp_campaigns"("tenantId", "templateId");

CREATE INDEX "whatsapp_campaign_recipients_tenantId_campaignId_status_idx" ON "whatsapp_campaign_recipients"("tenantId", "campaignId", "status");
CREATE INDEX "whatsapp_campaign_recipients_tenantId_normalizedPhone_idx" ON "whatsapp_campaign_recipients"("tenantId", "normalizedPhone");

CREATE UNIQUE INDEX "whatsapp_suppressions_tenantId_normalizedPhone_key" ON "whatsapp_suppressions"("tenantId", "normalizedPhone");
CREATE INDEX "whatsapp_suppressions_tenantId_reason_idx" ON "whatsapp_suppressions"("tenantId", "reason");

CREATE UNIQUE INDEX "whatsapp_flows_tenantId_name_key" ON "whatsapp_flows"("tenantId", "name");
CREATE INDEX "whatsapp_flows_tenantId_status_idx" ON "whatsapp_flows"("tenantId", "status");

-- 8. Add Foreign Keys
ALTER TABLE "whatsapp_templates" ADD CONSTRAINT "whatsapp_templates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "whatsapp_campaigns" ADD CONSTRAINT "whatsapp_campaigns_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_campaigns" ADD CONSTRAINT "whatsapp_campaigns_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "whatsapp_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "whatsapp_campaign_recipients" ADD CONSTRAINT "whatsapp_campaign_recipients_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_campaign_recipients" ADD CONSTRAINT "whatsapp_campaign_recipients_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "whatsapp_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_campaign_recipients" ADD CONSTRAINT "whatsapp_campaign_recipients_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "whatsapp_campaign_recipients" ADD CONSTRAINT "whatsapp_campaign_recipients_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "whatsapp_suppressions" ADD CONSTRAINT "whatsapp_suppressions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "whatsapp_flows" ADD CONSTRAINT "whatsapp_flows_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
