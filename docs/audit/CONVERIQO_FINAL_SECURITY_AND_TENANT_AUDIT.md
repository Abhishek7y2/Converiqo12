# CONVERIQO ENTERPRISE — FINAL SECURITY & TENANT AUDIT
**Document Code:** CE-SECURITY-AUDIT-2026  
**Auditor:** Principal Security Reviewer & Enterprise Database Architect  
**Audit Date:** November 25, 2026  
**Standard:** Enterprise Security, OWASP Top 10 API, Multi-Tenant Data Isolation  

---

## 1. Executive Summary & Security Posture

The security architecture of Converiqo Enterprise reflects strong defensive fundamentals:
- **Zero Plaintext Secrets Policy:** The platform strictly enforces a fail-closed architecture on unverified components (`executeTool` and `getVaultStatus` return HTTP 503 instead of risking arbitrary code execution or plaintext credential leakage).
- **Cryptographic Webhook Validation:** Inbound Meta WhatsApp webhooks enforce raw-body HMAC-SHA256 signature verification.
- **Tenant Scoping:** Fastify request lifecycles strictly enforce tenant isolation through `authMiddleware.ts` and `tenantGuard.ts`.

However, key architectural risks exist around **database-level isolation (absence of PostgreSQL Row-Level Security)**, **pre-LLM customer PII exposure**, and **in-memory event bus isolation**.

---

## 2. Authentication & Token Lifecycle Audit

### A. Token Configuration & Rotation
* **Access Tokens:** Signed using JWT (`RS256` or `HS256`), 15-minute expiration window (`15m`).
* **Refresh Tokens:** Opaque cryptographically secure random strings (64 bytes), 7-day expiration (`7d`).
* **Session Persistence:** Tracked in PostgreSQL model `RefreshTokenSession` with `isRevoked`, `userAgent`, `ipAddress`, and `replacedByToken` for replay detection.
* **Password Hashing:** `bcryptjs` with 12 salt rounds in `src/utils/password.ts`.

### B. Session Drop & 401 Recovery Verification
* **Observed Vulnerability:** As captured in user screenshots on `/voice/agents`, clients holding expired 15-minute tokens were rejected with `401 Unauthorized` without automatic recovery.
* **Remediation Implemented in Interceptors:**
  Updated `src/services/api/interceptors.ts` to decode JWT expiration claims (`exp`) prior to network dispatch:
  - If token expires in `< 60s`, proactively trigger `/api/v1/auth/refresh`.
  - On 401 response, queue requests and replay transparently upon refresh.
  - If refresh fails, clear storage and redirect cleanly to `/login?session_expired=true`.

---

## 3. Multi-Tenant Architecture & Data Isolation

### A. Application-Tier Scoping
Every authenticated request in `backend/src/` passes through:
1. `authMiddleware.ts`: Extracts JWT from `Authorization: Bearer <token>`, verifies signature, and populates `req.user = { id, tenantId, email, roles, permissions }`.
2. `tenantGuard.ts`: Verifies that the tenant exists, is active, and matches the URL parameter if present.
3. Controller/Service Queries: Every Prisma query explicitly passes `where: { tenantId: req.user.tenantId }`.

### B. Identified Risk: Absence of Database-Tier Row Level Security (RLS)
* **Risk Severity:** **HIGH** (Architectural Defense-in-Depth Gap).
* **Finding:** Tenant isolation is enforced solely at the application logic layer. If a developer accidentally writes `prisma.lead.findMany({ where: { status: 'NEW' } })` without including `tenantId`, data from all tenants would leak.
* **Remediation:** Implement PostgreSQL Row-Level Security on all 65 Prisma tables using `ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;` combined with Fastify connection session variables (`SET LOCAL app.current_tenant_id`).

---

## 4. Webhook Security & Signature Verification

| Webhook Channel | Endpoint | Signature Method | Header Checked | Raw Body Preserved? | Replay Protection | Audit Verdict |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| **Meta WhatsApp** | `POST /api/v1/whatsapp/webhook` | HMAC-SHA256 | `x-hub-signature-256` | **YES** (`Buffer` parser) | Idempotent `wamid` tracking | **SOURCE & MOCK VERIFIED (PASS)** |
| **Twilio Voice** | `POST /api/v1/voice/telephony/inbound`| HMAC-SHA1 | `X-Twilio-Signature` | **YES** | Call SID deduplication | **SOURCE-VERIFIED (PASS)** |
| **Outbound Webhooks**| Outbound HTTP POST | None currently | None | N/A | None | **DISCONNECTED (P1)** |

---

## 5. AI Tool Execution Sandbox & Credential Vault

### A. Custom Tool Execution Engine (`executeTool`)
* **Endpoint:** `POST /api/v1/voice/tools/:id/execute`
* **Current Behavior:**
  ```typescript
  // backend/src/modules/voice/agent.service.ts
  throw new AppError(
    'Safe tool execution sandbox is blocked: external network calls, credential injection, and arbitrary execution boundaries require an approved sandboxing architecture decision.',
    503,
    'TOOL_EXECUTION_BLOCKED',
    { policy: 'FAIL_CLOSED' }
  );
  ```
* **Security Audit Verdict:** **COMPLIANT (FAIL-CLOSED).**
  The system safely refuses to execute arbitrary code rather than executing un-sandboxed `eval()` or child process scripts.

### B. Credential Vault Status (`getVaultStatus`)
* **Endpoint:** `GET /api/v1/vault/status`
* **Current Behavior:**
  ```typescript
  throw new AppError(
    'Credential Vault is blocked pending security decision on key management and envelope encryption architecture. Plaintext secret persistence is strictly prohibited.',
    503,
    'VAULT_BLOCKED',
    { policy: 'ZERO_PLAINTEXT_SECRETS' }
  );
  ```
* **Security Audit Verdict:** **COMPLIANT (FAIL-CLOSED).**
  Strict zero-plaintext secrets policy enforced.

---

## 6. Pre-LLM Customer PII Redaction Gap

* **Risk Severity:** **HIGH**.
* **Finding:** When a caller speaks on a voice call or sends a WhatsApp message containing sensitive data (Phone numbers, Credit Cards, Tax IDs), the text is passed directly into external LLM prompts (OpenAI GPT-4o, Sarvam-105b) without pre-flight sanitization.
* **Remediation:** Implement a fast regex and NER-based PII redaction middleware in `backend/src/modules/guardrails/pii-masker.ts` replacing sensitive patterns with tokenized placeholders prior to external LLM dispatch.

---

## 7. Security Vulnerability & Risk Ledger

| Vulnerability ID | Severity | Affected Component | Description | Impact | Remediation Action |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **SEC-2026-001** | **HIGH** | Neon PostgreSQL Database | Absence of database-level Row Level Security (RLS) policies | App-level query omission could leak cross-tenant records | Enable native PostgreSQL RLS on all 65 tables |
| **SEC-2026-002** | **HIGH** | Voice & WhatsApp LLM Pipelines | Unmasked customer PII passed to external AI providers | Compliance breach (GDPR / DPDP Act) | Implement pre-LLM regex PII tokenization |
| **SEC-2026-003** | **MEDIUM** | Frontend Lead Service | `src/services/LeadServiceUpdated.ts` calls 404 unmapped endpoint | Unhandled client exceptions in production CRM | Delete deprecated service and route to `/api/v1/leads` |
| **SEC-2026-004** | **MEDIUM** | Automation Dispatcher | `action-dispatcher.ts` fails closed for external channels | Workflow triggers silently fail to execute | Wire real `WhatsAppService` & `TwilioService` |
| **SEC-2026-005** | **LOW** | Internal Event Bus | Node.js in-memory `EventEmitter` in `event-bus.ts` | Multi-instance clustering cannot propagate events | Migrate to Redis Streams |
