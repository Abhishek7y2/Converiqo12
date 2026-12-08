# Security Readiness Review (Post-Stage-3A)

---

## 1. Verified Security Controls Currently Active
- **JWT & Active Membership Guard:** `authMiddleware.ts` + `tenantGuard.ts` verify JWTs and active `TenantMembership` + active `Tenant` in Postgres.
- **RBAC:** `rbacGuard.ts` enforces `knowledge:read`, `knowledge:write`, `knowledge:delete`.
- **Crawler SSRF:** `url-validator.ts` + `safe-fetcher.ts` block private/loopback/metadata IPs and re-validate redirects.
- **Local Storage Containment:** `storage.adapter.ts` enforces `resolvedBase + path.sep` containment (`resolveContainedPath`).

## 2. Security Risks & Gaps Requiring Controls Before / During Stage 5
1. **Prompt Injection from Uploaded Docs / Crawled Pages:**
   - When Stage 5 feeds retrieved chunks into live LLMs (`sarvam` / `gemini`), malicious text inside a document or webpage could attempt instruction override.
   - **Required Mitigation:** Wrap all retrieved chunks in `<evidence id="n" trusted="false">...</evidence>` and add explicit system-prompt framing treating `<evidence>` strictly as untrusted data.
2. **Document & Role-Level ACLs Within a Tenant:**
   - Currently any `knowledge:read` user or `VoiceAgent` without `knowledgeDocsJson` could search all tenant docs if `documentIds` is omitted.
   - **Required Mitigation:** Fail-closed `QueryScope` (`agent.knowledgeDocsJson` binding for Voice/Bots; `accessScope` filtering). If an agent has `knowledgeDocsJson: []` configured, fail closed (`[]`), never fall back to all tenant docs.
3. **External OCR Data Egress (`ocr.adapter.ts`):**
   - **Keep `ENABLE_OCR_FALLBACK=false`** until per-tenant consent and PDF size/page-splitting guards are implemented.
4. **PII & Audit Logging:**
   - Do not log raw user queries or document text in Pino `info` logs when `NODE_ENV=production`; log only `ragRunId`, `tenantId`, `documentIds[]`, latencies, and token counts.
   - Add adversarial cross-tenant & prompt-injection tests in `KnowledgeOrchestrator` test suite.
