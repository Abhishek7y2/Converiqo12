# Converiqo Voice AI — Production Operations Runbook

## 1. Control Plane vs Media Plane vs Background Workers (F-11)

In local development (`NODE_ENV=development`), `ENABLE_IN_PROCESS_WORKERS` defaults to `true`, so `src/server.ts` runs the API, WebSocket media gateway, and BullMQ voice workers in a single process.

In **production (`NODE_ENV=production`)**, `ENABLE_IN_PROCESS_WORKERS` defaults to `false` so scaling API/WebSocket instances never spawns duplicate BullMQ worker loops.

### Running Standalone Workers in Production
```bash
# Build TypeScript
npm run build

# Start standalone BullMQ voice workers (recording-ingest, post-call-analysis, crm-sync)
node dist/workers/index.js
```
The worker process (`src/workers/index.ts`) handles `SIGINT` and `SIGTERM`, draining active BullMQ jobs via `stopVoiceWorkers()` before disconnecting PostgreSQL.

## 2. Graceful Shutdown & Rolling Deploys (API / Media Gateway)
1. On `SIGTERM`, `src/server.ts` calls `twilioStreamGateway.beginDrain(DRAIN_TIMEOUT_MS)` (`15000ms` default).
2. `/health/ready` immediately returns `503 { status: "draining" }` so load balancers stop routing new calls.
3. New `/ws/v1/twilio-stream` connections are rejected with `1013` while existing active calls finish cleanly.

## 3. Queue Health & Dead Letter Queue (DLQ) Replay
- **Inspect queue health & DLQ count:**
  `GET /api/v1/admin/queues/health` (requires admin `manage_roles` permission)
- **Replay failed DLQ jobs:**
  `POST /api/v1/admin/queues/dlq/replay` with optional `{ "jobId": "..." }` (replays all DLQ items if omitted).

## 4. Retention Cleanup
- `runRetentionCleanupJob()` deletes expired S3 & GridFS audio files strictly under `tenants/<tenant>/` and purges expired `CALL_TRANSCRIPT` rows per each tenant's `recordingRetentionDays` and `transcriptRetentionDays` (defaults: `90` days).
- Supports `dryRun: true` for safe pre-flight auditing before deletion.
