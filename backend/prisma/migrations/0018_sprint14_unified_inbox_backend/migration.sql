-- CreateTable
CREATE TABLE "inbox_conversations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "channel" VARCHAR(50) NOT NULL,
    "channelConversationId" VARCHAR(255),
    "participantPhone" VARCHAR(50),
    "participantEmail" VARCHAR(255),
    "participantName" VARCHAR(255),
    "contactId" TEXT,
    "leadId" TEXT,
    "assignedUserId" TEXT,
    "status" VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    "isRead" BOOLEAN NOT NULL DEFAULT true,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessagePreview" TEXT,
    "lastMessageDirection" VARCHAR(20),
    "metadata" JSONB,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbox_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbox_activities" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "channel" VARCHAR(50) NOT NULL,
    "activityType" VARCHAR(50) NOT NULL,
    "direction" VARCHAR(20),
    "senderType" VARCHAR(50) NOT NULL,
    "senderId" VARCHAR(255),
    "body" TEXT,
    "metadata" JSONB,
    "providerMessageId" VARCHAR(255),
    "idempotencyKey" VARCHAR(255),
    "status" VARCHAR(50) NOT NULL DEFAULT 'SENT',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbox_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inbox_conversations_tenantId_channel_channelConversationId_key" ON "inbox_conversations"("tenantId", "channel", "channelConversationId");

-- CreateIndex
CREATE INDEX "inbox_conversations_tenantId_status_lastActivityAt_idx" ON "inbox_conversations"("tenantId", "status", "lastActivityAt");

-- CreateIndex
CREATE INDEX "inbox_conversations_tenantId_assignedUserId_idx" ON "inbox_conversations"("tenantId", "assignedUserId");

-- CreateIndex
CREATE INDEX "inbox_conversations_tenantId_contactId_idx" ON "inbox_conversations"("tenantId", "contactId");

-- CreateIndex
CREATE INDEX "inbox_conversations_tenantId_leadId_idx" ON "inbox_conversations"("tenantId", "leadId");

-- CreateIndex
CREATE INDEX "inbox_conversations_tenantId_deletedAt_idx" ON "inbox_conversations"("tenantId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_activities_tenantId_idempotencyKey_key" ON "inbox_activities"("tenantId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "inbox_activities_tenantId_conversationId_timestamp_idx" ON "inbox_activities"("tenantId", "conversationId", "timestamp");

-- CreateIndex
CREATE INDEX "inbox_activities_tenantId_providerMessageId_idx" ON "inbox_activities"("tenantId", "providerMessageId");

-- AddForeignKey
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_conversations" ADD CONSTRAINT "inbox_conversations_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_activities" ADD CONSTRAINT "inbox_activities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_activities" ADD CONSTRAINT "inbox_activities_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "inbox_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
