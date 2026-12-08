# 10 — Deployment & Infrastructure Audit

## 1. Current Topology
- **Backend:** Fastify Node 20 (`backend/Dockerfile` multi-stage `node:20-alpine`, non-root `nodejs`, `dumb-init`, `HEALTHCHECK` on `/health`). Staging compose (`docker-compose.staging.yml`) defines `api`, `worker`, `postgres` (`pgvector:pg16`), `redis` (`7-alpine`), `prometheus`.
- **Frontend:** Next.js 15.5.7 (`Jenkinsfile` deploys via `pm2` on port `2370`, `NODE_ENV=staging`; `next.config.js` sets `eslint.ignoreDuringBuilds: true` and `typescript.ignoreBuildErrors: true`).
- **CI/CD:** `.github/workflows/ci.yml` (6 core suites + frontend `tsc`) and `.github/workflows/voice-ci.yml` (11 voice/orchestrator suites + `npm run build`).
- **Health Probes (`app.ts:127-185`):** Liveness (`/health`, `/health/live`) and Readiness (`/ready`, `/health/ready` checking Postgres `SELECT 1`, `isRedisHealthy()`, and `!twilioStreamGateway.isDraining()`).

## 2. Region Placement & Latency Impact
- **Neon Postgres & Exotel:** `ap-southeast-1` (Singapore).
- **Qdrant Cloud:** `ap-northeast-2` (Seoul).
- **UAT Server (`py-adminabhishek.converiqo.tech`):** Measured WSS handshake from local = `1,264 ms`; local -> Neon `SELECT 1` = `1,013 ms`.
- **Impact:** Cross-region hops between UAT backend, Neon (`ap-southeast-1`), Qdrant (`ap-northeast-2`), and Twilio Media Edge add `150–600 ms` per uncached network call. Colocating backend + DB + vector store in `ap-southeast-1` eliminates most of this RTT.
