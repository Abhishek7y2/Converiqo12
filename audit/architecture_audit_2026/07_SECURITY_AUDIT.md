# 07 — Security Audit

*(No secrets, keys, or passwords are exposed in this report.)*

## 1. Existing Security Controls Verified
- **Auth & Tenancy:** `authMiddleware.ts` verifies JWT (`type === 'access'`), `tenantGuard.ts` validates active `TenantMembership` and `Tenant.status === 'ACTIVE'` in Postgres, `rbacGuard.ts` enforces `requirePermission`.
- **WebSocket & Telephony:** `TwilioStreamGateway` enforces `tenantId` fail-closed, single-use HMAC-SHA256 `streamToken` (`jti` replay protection in Redis), `tenantId` match on WS `start`, and `maxPayload: 64 KB`. `verifyTwilioSignature` validates `X-Twilio-Signature` when `TWILIO_VALIDATE_SIGNATURE=true`.
- **Guardrails:** `GuardrailService` (`guardrail.service.ts`) blocks English/Hinglish prompt injections, gibberish floods, and severe abuse; redacts secrets/URIs/XML tags/`forbiddenWords` on non-streaming `respond()`. `EvidenceRegistry` strips orchestrator XML delimiters.
- **SSRF & Path Traversal:** `UrlSecurityValidator` blocks private IPv4/IPv6 (including bracketed `[::1]`, `[::ffff:169.254.169.254]`), `testWebhook` validates URLs via `urlSecurityValidator.validateUrl`, `canonicalizeRecordingKey` enforces `tenants/${safeTenant}/`.
- **Rate Limiting:** Global `120/min` (`app.ts:89`), `10/min` on `/api/v1/login` & `/api/v1/auth/login`, `30/min` on `makeTwilioCall`.

---

## 2. Security Findings

### Finding SEC-01
- **Severity:** CRITICAL
- **Component:** Voice / Playground / LiveKit Public Routes (`agent.routes.ts:44-62, 108`)
- **Status:** Missing authentication
- **Evidence:** `GET /livekit/config`, `POST /livekit/token`, `POST /playground/token`, `GET /playground/status`, `POST /playground/chat`, `POST /playground/chat-stream`, `POST /playground/stt`, and `GET /telephony/twilio/status` have no `authenticate`, `tenantGuard`, or `requirePermission`.
- **Recommended Improvement:** Require `[authenticate, tenantGuard, requirePermission(...)]` or short-lived signed widget session tokens.

### Finding SEC-02
- **Severity:** CRITICAL
- **Component:** Voice Controller Cross-Tenant Fallbacks (`agent.controller.ts:839, 1001, 1019, 1385, 1937, 2044, 2160, 2208`)
- **Status:** Missing strict `req.tenant!.id` enforcement
- **Evidence:** `createPlaygroundLead`, `getPlaygroundLeads`, `exportDashboardCSV` fall back to `prisma.tenant.findFirst()` or hardcoded tenant UUIDs; `getSessionDetails`, `playAgentSample`, `getCampaign`, `createCampaign` query without `tenantId` in `where`.
- **Recommended Improvement:** Remove all `findFirst()` / hardcoded tenant fallbacks and enforce `tenantId: req.tenant!.id` on every query.

### Finding SEC-03
- **Severity:** HIGH
- **Component:** Streaming Voice Guardrails (`orchestrator.service.ts:138-142`, `twilio-stream.gateway.ts:1396-1417`)
- **Status:** Bypassed on streaming path
- **Evidence:** `prepareVoiceTurnContext()` ignores `inputGuard.allowed === false`; streaming `onSentence -> enqueueClauseTts` skips `sanitizeAndVerifyOutput` & `forbiddenWords`.
- **Recommended Improvement:** Short-circuit in `prepareVoiceTurnContext()` when `inputGuard.allowed === false`, and apply lightweight secret/XML/forbidden-word filtering per clause before TTS.

### Finding SEC-04
- **Severity:** HIGH
- **Component:** `TWILIO_VALIDATE_SIGNATURE` & `DEV_ALLOW_UNSIGNED_WS` (`env.ts:92-95, 140-143`)
- **Status:** Disabled in non-production (`NODE_ENV !== 'production'`)
- **Evidence:** Staging/UAT servers running with `NODE_ENV=development` or `staging` skip Twilio signature validation.
- **Recommended Improvement:** Enable `TWILIO_VALIDATE_SIGNATURE=true` explicitly in UAT/staging `.env`.

### Finding SEC-05
- **Severity:** MEDIUM
- **Component:** `@fastify/helmet`, `whatsapp.gateway.ts` `?token=` JWT, `localStorage` JWTs
- **Status:** Missing / Weakening defense-in-depth
- **Evidence:** `backend/src/app.ts` does not register `@fastify/helmet`; `whatsapp.gateway.ts:104-106` accepts JWTs in `?token=` query string.
- **Recommended Improvement:** Register `@fastify/helmet` and migrate `whatsapp.gateway.ts` to single-use ticket auth (matching `inbox.gateway.ts`).
