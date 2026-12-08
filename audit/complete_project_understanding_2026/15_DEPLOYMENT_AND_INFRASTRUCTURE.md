# 15 — Deployment & Infrastructure

- **Backend:** `backend/Dockerfile` (`node:20-alpine`, non-root `nodejs`, `dumb-init`, `/health` check) & `backend/docker-compose.staging.yml` (`api`, `worker`, `pgvector:pg16`, `redis:7-alpine`, `prometheus`).
- **Frontend:** `Jenkinsfile` (PM2 staging on port `2370`), `next.config.js` (rewrites `/api/v1/*` -> `NEXT_PUBLIC_API_URL`, `ignoreBuildErrors: true`).
- **CI/CD:** `.github/workflows/ci.yml` (6 core suites + frontend `tsc`) and `voice-ci.yml` (11 voice/orchestrator suites + build).
- **Cloud Services:** Neon PostgreSQL (`ap-southeast-1`), Upstash Redis (TLS + REST), Qdrant Cloud (`ap-northeast-2`), MongoDB Atlas, AWS S3 (`ap-south-1`).
- **Local vs Staging/Prod:** Local dev runs Fastify (`:8000`) + Next.js (`:3000`); UAT runs `adminabhishek.converiqo.tech` + `py-adminabhishek.converiqo.tech`. Cross-region hops between UAT, Neon, and Qdrant add avoidable RTT.
