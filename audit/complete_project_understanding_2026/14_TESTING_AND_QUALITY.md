# 14 — Testing & Quality

- **Runner:** Vitest `^1.4.0` (`backend/vitest.config.ts`, `pool: 'forks'`, `fileParallelism: false`), `54` files in `backend/tests/`.
- **Categories:** Unit (15+ files), HTTP/API Integration with `mockDb.ts` (21 files), WebSocket/Real-time (9 files), RAG/Crawler (`crawler`, `sprint7`, `sprint8`, `rag-retrieval-optimization`, `eval/`), Security (`phase0-security`, `voice-security`, `voice-audit-fixes`, `guardrails`), E2E & Load (`e2e/master_revenue_flow.spec.ts`, `load/*`).
- **Observed Executed Results (This Session):**
  - `npx tsc --noEmit` -> exit code `0`.
  - Latest run (`task-8050`): `3 / 3` voice suites passed (**`31 / 31` tests**): `sprint13-agent-context-binding.test.ts` (17), `voice-turn-taking.test.ts` (7), `tier3-streaming.test.ts` (7).
  - Prior full RAG + Voice run (`task-7937`): `13 / 13` suites passed (**`136 / 136` tests**).
  - Remaining `41` test files: **NOT EXECUTED IN THIS SESSION**.
- **Coverage Gaps:** No live PSTN end-to-end latency test, no 50–500 call load test run, and no test validating `ProviderRouter` against `tenant-isolation.ts` default `allowedProviders`.
