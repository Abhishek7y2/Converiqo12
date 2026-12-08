-- Migration: 0015_sprint12_remove_webhook_secret
-- Scope: Remove plaintext webhookSecret column from voice_agents table per Zero Plaintext Secrets policy (§10.1, §11.1)

ALTER TABLE "voice_agents" DROP COLUMN IF EXISTS "webhookSecret";
