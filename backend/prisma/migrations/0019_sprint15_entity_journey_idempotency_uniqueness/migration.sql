-- AlterTable
ALTER TABLE "entity_journey_events" ADD COLUMN "idempotencyKey" VARCHAR(128);
ALTER TABLE "entity_journey_events" ADD COLUMN "payloadHash" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "entity_journey_events_tenantId_entityType_entityId_idempotencyKey_key" ON "entity_journey_events"("tenantId", "entityType", "entityId", "idempotencyKey");
