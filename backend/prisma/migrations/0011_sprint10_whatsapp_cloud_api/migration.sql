-- Sprint 10: WhatsApp Business Cloud API & Shared Inbox (TSK-WA-01..19)
-- This migration is authored only; apply it through the approved deployment workflow after review.
-- Do NOT apply directly to production without operator authorization.

-- 1. Create Enums
CREATE TYPE "WabaAccountStatus" AS ENUM ('PENDING', 'CONNECTED', 'DISCONNECTED', 'RESTRICTED');
CREATE TYPE "WhatsAppPhoneStatus" AS ENUM ('PENDING', 'CONNECTED', 'DISCONNECTED');
CREATE TYPE "WhatsAppChatStatus" AS ENUM ('OPEN', 'RESOLVED', 'ARCHIVED', 'BLOCKED');
CREATE TYPE "MessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');
CREATE TYPE "WhatsAppMessageType" AS ENUM ('TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT', 'AUDIO', 'INTERACTIVE', 'TEMPLATE', 'FLOW', 'LOCATION', 'CONTACTS');
CREATE TYPE "WhatsAppDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- 2. Create WhatsApp Accounts Table
CREATE TABLE "whatsapp_accounts" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "wabaId" VARCHAR(100) NOT NULL,
    "businessName" VARCHAR(255),
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    "status" "WabaAccountStatus" NOT NULL DEFAULT 'PENDING',
    "qualityRating" VARCHAR(50) NOT NULL DEFAULT 'GREEN',
    "messagingLimitTier" VARCHAR(50) NOT NULL DEFAULT 'TIER_1K',
    "appId" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_accounts_pkey" PRIMARY KEY ("id")
);

-- 3. Create WhatsApp Phone Numbers Table
CREATE TABLE "whatsapp_phone_numbers" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "phoneNumberId" VARCHAR(100) NOT NULL,
    "displayPhoneNumber" VARCHAR(50) NOT NULL,
    "normalizedPhone" VARCHAR(50) NOT NULL,
    "verifiedName" VARCHAR(255),
    "codeVerificationStatus" VARCHAR(50) NOT NULL DEFAULT 'VERIFIED',
    "qualityRating" VARCHAR(50) NOT NULL DEFAULT 'GREEN',
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "status" "WhatsAppPhoneStatus" NOT NULL DEFAULT 'CONNECTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_phone_numbers_pkey" PRIMARY KEY ("id")
);

-- 4. Create WhatsApp Conversations Table
CREATE TABLE "whatsapp_conversations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "phoneNumberId" TEXT NOT NULL,
    "customerPhone" VARCHAR(50) NOT NULL,
    "normalizedCustomerPhone" VARCHAR(50) NOT NULL,
    "customerName" VARCHAR(200),
    "contactId" TEXT,
    "leadId" TEXT,
    "assignedUserId" TEXT,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "status" "WhatsAppChatStatus" NOT NULL DEFAULT 'OPEN',
    "lastInboundAt" TIMESTAMP(3),
    "serviceWindowExpiresAt" TIMESTAMP(3),
    "lastMessageText" TEXT,
    "lastMessageTime" TIMESTAMP(3),
    "lastMessageDirection" "MessageDirection",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_conversations_pkey" PRIMARY KEY ("id")
);

-- 5. Create WhatsApp Messages Table
CREATE TABLE "whatsapp_messages" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "providerMessageId" VARCHAR(128),
    "direction" "MessageDirection" NOT NULL,
    "type" "WhatsAppMessageType" NOT NULL DEFAULT 'TEXT',
    "body" TEXT,
    "mediaUrl" VARCHAR(1024),
    "mediaType" VARCHAR(100),
    "templateName" VARCHAR(255),
    "rawPayload" TEXT,
    "status" "WhatsAppDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "errorMessage" TEXT,
    "errorCode" VARCHAR(50),
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_messages_pkey" PRIMARY KEY ("id")
);

-- 6. Create WhatsApp Webhook Events Table (Durable Idempotency & Audit)
CREATE TABLE "whatsapp_webhook_events" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "accountId" TEXT,
    "providerMessageId" VARCHAR(128),
    "eventType" VARCHAR(50) NOT NULL,
    "payloadSha256" VARCHAR(64) NOT NULL,
    "signature" VARCHAR(128),
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_webhook_events_pkey" PRIMARY KEY ("id")
);

-- 7. Constraints & Indexes
CREATE UNIQUE INDEX "whatsapp_accounts_tenantId_wabaId_key" ON "whatsapp_accounts"("tenantId", "wabaId");
CREATE INDEX "whatsapp_accounts_tenantId_status_idx" ON "whatsapp_accounts"("tenantId", "status");

CREATE UNIQUE INDEX "whatsapp_phone_numbers_phoneNumberId_key" ON "whatsapp_phone_numbers"("phoneNumberId");
CREATE UNIQUE INDEX "whatsapp_phone_numbers_tenantId_normalizedPhone_key" ON "whatsapp_phone_numbers"("tenantId", "normalizedPhone");
CREATE INDEX "whatsapp_phone_numbers_tenantId_accountId_idx" ON "whatsapp_phone_numbers"("tenantId", "accountId");

CREATE UNIQUE INDEX "whatsapp_conversations_tenantId_phoneNumberId_normalizedCustomerPhone_key" ON "whatsapp_conversations"("tenantId", "phoneNumberId", "normalizedCustomerPhone");
CREATE INDEX "whatsapp_conversations_tenantId_status_idx" ON "whatsapp_conversations"("tenantId", "status");
CREATE INDEX "whatsapp_conversations_tenantId_assignedUserId_idx" ON "whatsapp_conversations"("tenantId", "assignedUserId");
CREATE INDEX "whatsapp_conversations_tenantId_serviceWindowExpiresAt_idx" ON "whatsapp_conversations"("tenantId", "serviceWindowExpiresAt");

CREATE UNIQUE INDEX "whatsapp_messages_providerMessageId_key" ON "whatsapp_messages"("providerMessageId");
CREATE INDEX "whatsapp_messages_tenantId_conversationId_createdAt_idx" ON "whatsapp_messages"("tenantId", "conversationId", "createdAt");
CREATE INDEX "whatsapp_messages_tenantId_status_idx" ON "whatsapp_messages"("tenantId", "status");

CREATE UNIQUE INDEX "whatsapp_webhook_events_providerMessageId_key" ON "whatsapp_webhook_events"("providerMessageId");
CREATE INDEX "whatsapp_webhook_events_payloadSha256_idx" ON "whatsapp_webhook_events"("payloadSha256");
CREATE INDEX "whatsapp_webhook_events_tenantId_receivedAt_idx" ON "whatsapp_webhook_events"("tenantId", "receivedAt");

-- 8. Foreign Key Relationships
ALTER TABLE "whatsapp_accounts" ADD CONSTRAINT "whatsapp_accounts_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "whatsapp_phone_numbers" ADD CONSTRAINT "whatsapp_phone_numbers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_phone_numbers" ADD CONSTRAINT "whatsapp_phone_numbers_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "whatsapp_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "whatsapp_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_phoneNumberId_fkey" FOREIGN KEY ("phoneNumberId") REFERENCES "whatsapp_phone_numbers"("phoneNumberId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "whatsapp_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "whatsapp_webhook_events" ADD CONSTRAINT "whatsapp_webhook_events_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whatsapp_webhook_events" ADD CONSTRAINT "whatsapp_webhook_events_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "whatsapp_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
