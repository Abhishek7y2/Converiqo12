# Converiqo Enterprise Backend — Platform Core

This is the high-performance Core Gateway & Business Backend for the Converiqo Enterprise Suite.

## Stack & Architecture (Sprint 1)
- **Runtime:** Node.js (v20+ LTS)
- **Framework:** Fastify v4 (High-throughput HTTP & WebSocket engine)
- **Language:** TypeScript 5 (Strict Mode enabled)
- **Database ORM:** Prisma ORM v5 (PostgreSQL 16)
- **Security:** bcryptjs password hashing, JWT Access Tokens (15m), Rotating Refresh Tokens (7d), SHA-256 session hashing.
- **Multi-Tenancy:** Hard row-level tenant boundary validation (`X-Tenant-ID` header verified against active user membership).
- **RBAC:** Server-side permission boundary enforcement (`requirePermission`, `requireRole`).

---

## Directory Structure
```
backend/
├── prisma/
│   ├── schema.prisma                       # Database models & relationships
│   └── migrations/
│       └── 0001_initial_sprint1_auth_tenancy_rbac/
│           └── migration.sql               # Pure PostgreSQL migration SQL
├── src/
│   ├── config/
│   │   ├── env.ts                          # Validated environment configuration
│   │   └── database.ts                     # Prisma client singleton
│   ├── middleware/
│   │   ├── authMiddleware.ts               # Bearer JWT verification
│   │   ├── tenantGuard.ts                  # Multi-tenant isolation boundary
│   │   ├── rbacGuard.ts                    # Server-side permission & role guards
│   │   └── errorHandler.ts                 # Standardized error response formatter
│   ├── modules/
│   │   ├── auth/                           # Authentication controllers, routes & schemas
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.schema.ts
│   │   │   └── auth.service.ts
│   │   └── tenant-test/                    # Tenant isolation & RBAC test endpoints
│   │       └── tenant.routes.ts
│   ├── utils/
│   │   ├── errors.ts                       # Custom domain error classes
│   │   ├── password.ts                     # Secure bcrypt hashing
│   │   └── tokens.ts                       # Cryptographic token hashing & generation
│   ├── app.ts                              # Fastify app factory
│   └── server.ts                           # Server startup & graceful shutdown
├── tests/
│   ├── mockDb.ts                           # Deterministic test fixtures & mock store
│   └── sprint1.test.ts                     # Comprehensive 18-test validation suite
├── .env.example                            # Safe template for environment variables
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## API Endpoints Implemented (Sprint 1)

### 1. Public Authentication Endpoints
* `POST /api/v1/auth/login` (and `/api/v1/login`): Authenticates user by email/identifier and password. Issues short-lived Access Token and single-use Refresh Token.
* `POST /api/v1/auth/refresh`: Rotates refresh token and issues a new pair. Detects token reuse and terminates compromised sessions.

### 2. Protected Authentication Endpoints (Requires `Authorization: Bearer <token>`)
* `POST /api/v1/auth/logout`: Revokes active refresh token session.
* `GET /api/v1/auth/me` (and `/api/v1/users/me`): Returns profile, active tenant, roles, and permissions.

### 3. Protected Multi-Tenant & RBAC Endpoints (Requires `Authorization: Bearer <token>` + `X-Tenant-ID: <uuid>`)
* `GET /api/v1/tenant/data`: Returns tenant-scoped isolated data. Rejects any user who is not an active member of that tenant (403 Forbidden).
* `GET /api/v1/tenant/admin-only`: Requires `admin:access` permission. Demonstrates server-side RBAC enforcement.
* `GET /api/v1/tenant/manager-only`: Requires `Admin` or `Manager` role.

### 4. Health Checks
* `GET /health` & `GET /api/v1/health`: Returns `{ status: 'ok', service: 'converiqo-backend', version: '1.0.0' }`.

---

## How to Run Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Environment
```bash
copy .env.example .env
```

### 3. Generate Prisma Client & Run Migrations
```bash
npm run prisma:generate
npm run prisma:deploy
```

### 4. Run Automated Tests
```bash
npm test
```

### 5. Start Development Server
```bash
npm run dev
```
Server listens on `http://localhost:8000`.
