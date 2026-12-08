# 11 — Security & Multi-Tenancy Audit

*(Zero secrets, keys, or passwords exposed.)*

## 1. Verified Protections
- **JWT & Refresh:** `authMiddleware.ts` (`type === 'access'`), `bcryptjs` password hashing, `RefreshTokenSession` rotation.
- **Tenant & RBAC:** `tenantGuard.ts` verifies active `TenantMembership` & `Tenant.status === 'ACTIVE'`; `rbacGuard.ts` enforces `requirePermission`.
- **WS & Telephony:** `TwilioStreamGateway` enforces `tenantId` fail-closed, single-use HMAC `streamToken` (`jti` in Redis), `tenantId` match on `start`, `maxPayload: 64 KB`. `InboxGateway` uses single-use `?ticket=`.
- **Guardrails & SSRF:** `GuardrailService` blocks prompt injections/abuse/gibberish and redacts secrets/XML/`forbiddenWords` on `respond()`. `UrlSecurityValidator` blocks private IPv4/IPv6 (including `[::1]`) on crawler & `testWebhook`.

## 2. Classified Security Risks
| ID | Severity | Finding | Location |
|---|---|---|---|
| **SEC-01** | **CRITICAL** | Public unauthenticated `/livekit/*`, `/playground/token\|status\|chat\|chat-stream\|stt`, `/telephony/twilio/status` | `agent.routes.ts:44-62, 108` |
| **SEC-02** | **CRITICAL** | Cross-tenant `prisma.tenant.findFirst()` / hardcoded UUID fallbacks & missing `tenantId` in `where` | `agent.controller.ts:839, 1001, 1019, 1385, 1937, 2044, 2160, 2208` |
| **SEC-03** | **HIGH** | Streaming voice bypasses `inputGuard.allowed` refusal and `sanitizeAndVerifyOutput` / `forbiddenWords` | `orchestrator.service.ts:138-142`, `twilio-stream.gateway.ts:1396-1417` |
| **SEC-04** | **HIGH** | `TWILIO_VALIDATE_SIGNATURE` defaults `false` when `NODE_ENV !== 'production'` | `env.ts:92-95` |
| **SEC-05** | **MEDIUM** | Missing `@fastify/helmet`; `whatsapp.gateway.ts` accepts `?token=` query JWT; frontend stores JWTs in `localStorage` | `app.ts`, `whatsapp.gateway.ts:104`, `demoAuth.ts` |
