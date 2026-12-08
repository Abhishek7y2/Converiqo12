-- AlterTable: Add consentEvidenceJson to whatsapp_campaign_recipients
ALTER TABLE "whatsapp_campaign_recipients" ADD COLUMN IF NOT EXISTS "consentEvidenceJson" TEXT;
