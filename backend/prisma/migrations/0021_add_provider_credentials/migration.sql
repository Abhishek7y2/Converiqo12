-- CreateTable
CREATE TABLE "provider_credentials" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "provider" VARCHAR(60) NOT NULL,
    "label" VARCHAR(150) NOT NULL,
    "encryptedDek" TEXT NOT NULL,
    "encryptedPayload" TEXT NOT NULL,
    "iv" VARCHAR(64) NOT NULL,
    "authTag" VARCHAR(64) NOT NULL,
    "dekIv" VARCHAR(64) NOT NULL,
    "dekAuthTag" VARCHAR(64) NOT NULL,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "maskedHint" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastValidatedAt" TIMESTAMP(3),
    "lastRotatedAt" TIMESTAMP(3),
    "createdBy" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "provider_credentials_tenantId_provider_isActive_idx" ON "provider_credentials"("tenantId", "provider", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "provider_credentials_tenantId_provider_label_key" ON "provider_credentials"("tenantId", "provider", "label");

-- AddForeignKey
ALTER TABLE "provider_credentials" ADD CONSTRAINT "provider_credentials_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
