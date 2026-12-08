-- =========================================================================
-- CONVERIQO CRM - SPRINT 3 DATABASE MIGRATION
-- Organizations/Accounts 360, Contacts, and Relationship Linking
-- =========================================================================

-- 1. Create Organizations Table
CREATE TABLE IF NOT EXISTS "organizations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "email" VARCHAR(255),
  "normalizedEmail" VARCHAR(255),
  "phone" VARCHAR(50),
  "normalizedPhone" VARCHAR(50),
  "industry" VARCHAR(100),
  "category" VARCHAR(100),
  "status" VARCHAR(50) NOT NULL DEFAULT 'Active',
  "subStatus" VARCHAR(100),
  "accountOwner" VARCHAR(150),
  "employeeCount" VARCHAR(50),
  "hqAddress" TEXT,
  "city" VARCHAR(100),
  "state" VARCHAR(100),
  "country" VARCHAR(100) DEFAULT 'India',
  "taxNumber" VARCHAR(100),
  "gstin" VARCHAR(50),
  "website" VARCHAR(255),
  "linkedin" VARCHAR(255),
  "instagram" VARCHAR(255),
  "facebook" VARCHAR(255),
  "fax" VARCHAR(50),
  "totalRevenue" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  "onboardedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" TEXT,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "organizations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes for Organizations
CREATE INDEX IF NOT EXISTS "organizations_tenantId_name_idx" ON "organizations"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "organizations_tenantId_status_idx" ON "organizations"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "organizations_tenantId_industry_idx" ON "organizations"("tenantId", "industry");
CREATE INDEX IF NOT EXISTS "organizations_tenantId_createdAt_idx" ON "organizations"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "organizations_tenantId_deletedAt_idx" ON "organizations"("tenantId", "deletedAt");

-- 2. Create Contacts Table
CREATE TABLE IF NOT EXISTS "contacts" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "organizationId" TEXT,
  "firstName" VARCHAR(100) NOT NULL,
  "lastName" VARCHAR(100),
  "name" VARCHAR(200) NOT NULL,
  "email" VARCHAR(255),
  "normalizedEmail" VARCHAR(255),
  "phone" VARCHAR(50),
  "normalizedPhone" VARCHAR(50),
  "businessEmail" VARCHAR(255),
  "accountName" VARCHAR(255),
  "role" VARCHAR(100),
  "department" VARCHAR(100),
  "status" VARCHAR(50) NOT NULL DEFAULT 'New',
  "subStatus" VARCHAR(100),
  "assignee" VARCHAR(150),
  "assignedUserId" TEXT,
  "address" TEXT,
  "city" VARCHAR(100),
  "state" VARCHAR(100),
  "country" VARCHAR(100) DEFAULT 'India',
  "notes" TEXT,
  "significantDate" TIMESTAMP(3),
  "website" VARCHAR(255),
  "relatedPerson" VARCHAR(150),
  "type" VARCHAR(50),
  "emails" TEXT,
  "phones" TEXT,
  "nextFollowUp" TIMESTAMP(3),
  "dealsCount" INTEGER NOT NULL DEFAULT 0,
  "totalDealValue" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  "metadata" TEXT,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "contacts_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contacts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "contacts_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Indexes for Contacts
CREATE INDEX IF NOT EXISTS "contacts_tenantId_organizationId_idx" ON "contacts"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "contacts_tenantId_normalizedPhone_idx" ON "contacts"("tenantId", "normalizedPhone");
CREATE INDEX IF NOT EXISTS "contacts_tenantId_normalizedEmail_idx" ON "contacts"("tenantId", "normalizedEmail");
CREATE INDEX IF NOT EXISTS "contacts_tenantId_status_idx" ON "contacts"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "contacts_tenantId_createdAt_idx" ON "contacts"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "contacts_tenantId_deletedAt_idx" ON "contacts"("tenantId", "deletedAt");

-- 3. Extend Leads Table with Organization and Contact foreign keys
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "contactId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_organizationId_fkey'
  ) THEN
    ALTER TABLE "leads" ADD CONSTRAINT "leads_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_contactId_fkey'
  ) THEN
    ALTER TABLE "leads" ADD CONSTRAINT "leads_contactId_fkey"
      FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "leads_tenantId_organizationId_idx" ON "leads"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "leads_tenantId_contactId_idx" ON "leads"("tenantId", "contactId");

-- 4. Create Organization Activities Table
CREATE TABLE IF NOT EXISTS "organization_activities" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "actorId" TEXT,
  "actorName" VARCHAR(150),
  "eventType" VARCHAR(100) NOT NULL,
  "description" TEXT NOT NULL,
  "metadata" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "organization_activities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "organization_activities_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "organization_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "organization_activities_tenantId_organizationId_idx" ON "organization_activities"("tenantId", "organizationId");
CREATE INDEX IF NOT EXISTS "organization_activities_organizationId_createdAt_idx" ON "organization_activities"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "organization_activities_eventType_idx" ON "organization_activities"("eventType");

-- 5. Create Contact Activities Table
CREATE TABLE IF NOT EXISTS "contact_activities" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "contactId" TEXT NOT NULL,
  "actorId" TEXT,
  "actorName" VARCHAR(150),
  "eventType" VARCHAR(100) NOT NULL,
  "description" TEXT NOT NULL,
  "metadata" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "contact_activities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_activities_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "contact_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "contact_activities_tenantId_contactId_idx" ON "contact_activities"("tenantId", "contactId");
CREATE INDEX IF NOT EXISTS "contact_activities_contactId_createdAt_idx" ON "contact_activities"("contactId", "createdAt");
CREATE INDEX IF NOT EXISTS "contact_activities_eventType_idx" ON "contact_activities"("eventType");
