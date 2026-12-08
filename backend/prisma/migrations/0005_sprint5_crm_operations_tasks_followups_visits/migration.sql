-- =========================================================================
-- CONVERIQO ENTERPRISE SUITE - SPRINT 5 DATABASE MIGRATION
-- CRM Operations: Tasks, Follow-ups, Appointments, Field Visits Geofencing,
-- and Durable Reminder Outbox Queue
-- =========================================================================

-- 1. Create Enums if they do not exist
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TaskPriority') THEN
        CREATE TYPE "TaskPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TaskStatus') THEN
        CREATE TYPE "TaskStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FollowUpType') THEN
        CREATE TYPE "FollowUpType" AS ENUM ('CALL', 'EMAIL', 'MEETING', 'WALKIN');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FollowUpStatus') THEN
        CREATE TYPE "FollowUpStatus" AS ENUM ('PLANNED', 'RESCHEDULED', 'PENDING', 'MISSED', 'DONE', 'CANCELLED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AppointmentStatus') THEN
        CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReminderChannel') THEN
        CREATE TYPE "ReminderChannel" AS ENUM ('IN_APP', 'EMAIL', 'SMS', 'WHATSAPP');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReminderJobStatus') THEN
        CREATE TYPE "ReminderJobStatus" AS ENUM ('PENDING', 'CLAIMED', 'SENT', 'FAILED', 'CANCELLED');
    END IF;
END $$;

-- 2. Create Tasks Table
CREATE TABLE IF NOT EXISTS "tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "taskNumber" VARCHAR(50) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "dueDate" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "completedReason" TEXT,
    "assignedUserId" TEXT,
    "assignedToName" VARCHAR(150),
    "createdById" TEXT,
    "createdByName" VARCHAR(150),
    "linkedRecordType" VARCHAR(50),
    "linkedRecordId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tasks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tasks_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "tasks_tenantId_status_dueDate_idx" ON "tasks"("tenantId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_assignedUserId_idx" ON "tasks"("tenantId", "assignedUserId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_leadId_idx" ON "tasks"("tenantId", "leadId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_contactId_idx" ON "tasks"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_organizationId_idx" ON "tasks"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_dealId_idx" ON "tasks"("tenantId", "dealId");
CREATE INDEX IF NOT EXISTS "tasks_tenantId_createdAt_idx" ON "tasks"("tenantId", "createdAt");

-- 3. Create Follow-ups Table
CREATE TABLE IF NOT EXISTS "followups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "type" "FollowUpType" NOT NULL DEFAULT 'CALL',
    "status" "FollowUpStatus" NOT NULL DEFAULT 'PLANNED',
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "rescheduledReason" TEXT,
    "doneReason" TEXT,
    "cancelledReason" TEXT,
    "assignedUserId" TEXT,
    "assignedToName" VARCHAR(150),
    "createdById" TEXT,
    "createdByName" VARCHAR(150),
    "linkedRecordType" VARCHAR(50),
    "linkedRecordId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "followups_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "followups_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "followups_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "followups_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "followups_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "followups_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "followups_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "followups_tenantId_status_scheduledAt_idx" ON "followups"("tenantId", "status", "scheduledAt");
CREATE INDEX IF NOT EXISTS "followups_tenantId_assignedUserId_idx" ON "followups"("tenantId", "assignedUserId");
CREATE INDEX IF NOT EXISTS "followups_tenantId_leadId_idx" ON "followups"("tenantId", "leadId");
CREATE INDEX IF NOT EXISTS "followups_tenantId_contactId_idx" ON "followups"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "followups_tenantId_organizationId_idx" ON "followups"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "followups_tenantId_dealId_idx" ON "followups"("tenantId", "dealId");
CREATE INDEX IF NOT EXISTS "followups_tenantId_createdAt_idx" ON "followups"("tenantId", "createdAt");

-- 4. Create Appointments Table
CREATE TABLE IF NOT EXISTS "appointments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "serviceId" VARCHAR(100),
    "assignedUserId" TEXT,
    "assignedToName" VARCHAR(150),
    "contactName" VARCHAR(200) NOT NULL,
    "contactPhone" VARCHAR(50),
    "contactEmail" VARCHAR(255),
    "scheduledDate" DATE NOT NULL,
    "startTime" VARCHAR(20) NOT NULL,
    "endTime" VARCHAR(20),
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "location" VARCHAR(255),
    "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "linkedRecordType" VARCHAR(50),
    "linkedRecordId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "appointments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "appointments_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "appointments_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "appointments_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "appointments_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "appointments_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "appointments_tenantId_status_scheduledDate_idx" ON "appointments"("tenantId", "status", "scheduledDate");
CREATE INDEX IF NOT EXISTS "appointments_tenantId_assignedUserId_idx" ON "appointments"("tenantId", "assignedUserId");
CREATE INDEX IF NOT EXISTS "appointments_tenantId_leadId_idx" ON "appointments"("tenantId", "leadId");
CREATE INDEX IF NOT EXISTS "appointments_tenantId_contactId_idx" ON "appointments"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "appointments_tenantId_createdAt_idx" ON "appointments"("tenantId", "createdAt");

-- 5. Create Field Visits Table
CREATE TABLE IF NOT EXISTS "field_visits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "agentUserId" TEXT NOT NULL,
    "agentName" VARCHAR(150),
    "siteName" VARCHAR(255) NOT NULL,
    "address" TEXT,
    "targetLat" DOUBLE PRECISION NOT NULL,
    "targetLng" DOUBLE PRECISION NOT NULL,
    "checkInLat" DOUBLE PRECISION NOT NULL,
    "checkInLng" DOUBLE PRECISION NOT NULL,
    "distanceMeters" DOUBLE PRECISION NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "status" VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
    "checkInTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkOutTime" TIMESTAMP(3),
    "notes" TEXT,
    "linkedRecordType" VARCHAR(50),
    "linkedRecordId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "field_visits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "field_visits_agentUserId_fkey" FOREIGN KEY ("agentUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "field_visits_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "field_visits_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "field_visits_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "field_visits_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "field_visits_tenantId_agentUserId_checkInTime_idx" ON "field_visits"("tenantId", "agentUserId", "checkInTime");
CREATE INDEX IF NOT EXISTS "field_visits_tenantId_isVerified_idx" ON "field_visits"("tenantId", "isVerified");
CREATE INDEX IF NOT EXISTS "field_visits_tenantId_leadId_idx" ON "field_visits"("tenantId", "leadId");
CREATE INDEX IF NOT EXISTS "field_visits_tenantId_contactId_idx" ON "field_visits"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "field_visits_tenantId_createdAt_idx" ON "field_visits"("tenantId", "createdAt");

-- 6. Create Reminder Jobs Outbox Table
CREATE TABLE IF NOT EXISTS "reminder_jobs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "taskId" TEXT,
    "followUpId" TEXT,
    "appointmentId" TEXT,
    "channel" "ReminderChannel" NOT NULL DEFAULT 'IN_APP',
    "status" "ReminderJobStatus" NOT NULL DEFAULT 'PENDING',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "recipientId" VARCHAR(36),
    "payload" TEXT,
    "claimedAt" TIMESTAMP(3),
    "claimedBy" VARCHAR(100),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reminder_jobs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "reminder_jobs_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "reminder_jobs_followUpId_fkey" FOREIGN KEY ("followUpId") REFERENCES "followups"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "reminder_jobs_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "reminder_jobs_tenantId_status_scheduledFor_idx" ON "reminder_jobs"("tenantId", "status", "scheduledFor");
CREATE INDEX IF NOT EXISTS "reminder_jobs_status_scheduledFor_idx" ON "reminder_jobs"("status", "scheduledFor");
CREATE INDEX IF NOT EXISTS "reminder_jobs_taskId_idx" ON "reminder_jobs"("taskId");
CREATE INDEX IF NOT EXISTS "reminder_jobs_followUpId_idx" ON "reminder_jobs"("followUpId");
