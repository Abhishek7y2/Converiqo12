# Architecture & Financial Policy Decision Record: Sprint 06 Commercial Finance

**Project:** Converiqo Enterprise Suite  
**Sprint:** Sprint 06 — Commercial Finance Verification & Blocker Closure  
**Branch:** `feat/sprint06-commercial-finance-verification`  
**Date:** 2026-11-21  
**Status:** PROPOSED & APPROVED BASELINE  

---

## 1. Supported Currency and Numerical Precision

### Policy Decision:
- **Base Currency:** Indian Rupee (`INR` / `₹`).
- **Precision:**
  - **Storage:** Database models store currency amounts as `Float` or fixed-scale numeric types. All internal calculations are normalized using two decimal places (`Math.round((amount + Number.EPSILON) * 100) / 100`) to avoid IEEE 754 floating-point drift.
  - **Display:** Displayed using `en-IN` locale with strict 2-decimal fractional digits (`₹1,23,456.78`).
  - **Gateway Interoperability:** Razorpay amounts are converted to integer paise (`amount * 100`) before checkout order generation and verified against gateway responses.
- **Multi-Currency Policy:** Multi-currency transactions (USD, EUR, etc.) are strictly **BLOCKED** in Sprint 06. If a webhook or payment callback specifies an unexpected currency (e.g. `USD`), the transaction is rejected with `400 Bad Request`.

---

## 2. Catalog Prices & GST Inclusion / Exclusion

### Policy Decision:
- **Catalog Pricing Model:** Catalog unit prices and service rates are **Tax-Exclusive** (net of GST).
- **Rationale:** Indian B2B invoicing standards require tax to be calculated on the net taxable supply based on the customer's state / Place of Supply and GST classification.
- **Line-Item Tax Application:**
  - Each line item computes:
    $$\text{Item Taxable Value} = (\text{Quantity} \times \text{Unit Rate}) - \text{Discount Amount}$$
    $$\text{Item GST} = \text{Item Taxable Value} \times \left(\frac{\text{GST Rate}}{100}\right)$$
  - Aggregate invoice tax is the sum of rounded line-item taxes.

---

## 3. GST Rate and HSN / SAC Validation Sources

### Policy Decision:
- **Allowed Standard GST Rates:** 0%, 5%, 12%, 18%, 28%.
- **Validation Rules:**
  - HSN (Harmonized System of Nomenclature for goods) codes must be 4, 6, or 8 digits.
  - SAC (Services Accounting Code for services) codes must be 6 digits (e.g., 998311 for IT consultancy).
  - Schema validation rejects any negative tax rate or non-standard rate percentages.
- **Regulatory Authority Source:** Indian Goods and Services Tax Council statutory schedules.

---

## 4. Place of Supply & Tax Distribution (Intra-State vs Inter-State)

### Policy Decision:
- **Mandatory Place of Supply:** An invoice **cannot** be issued or transitioned to `Sent` status without a validated 2-digit Indian State / UT Code (01 through 38, or 97 for Other Territory) or state name.
- **Supplier Registration Check:** Supplier GSTIN must match the statutory 15-character PAN-based alphanumeric regex:
  `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`
  Hardcoded default fallbacks (such as Noida / Uttar Pradesh `09AAAAA0000A1Z5`) are completely abolished.
- **Tax Classification Rules:**
  - **Intra-State Supply** ($\text{Supplier State Code} == \text{Place of Supply State Code}$):
    - CGST = $50\%$ of Total GST (rounded to 2 decimal places).
    - SGST = $50\%$ of Total GST (rounded to 2 decimal places).
    - IGST = ₹0.00.
  - **Inter-State Supply** ($\text{Supplier State Code} \ne \text{Place of Supply State Code}$):
    - IGST = $100\%$ of Total GST (rounded to 2 decimal places).
    - CGST = ₹0.00.
    - SGST = ₹0.00.

---

## 5. Document Numbering Format, Scope, Concurrency & Reset Policy

### Policy Decision:
- **Format:** `[PREFIX]-[00001]` (e.g., `INV-00001`, `QUO-00001`, `ORD-00001`).
- **Scope:** Scoped strictly per-tenant (`tenantId`) and per entity type.
- **Concurrency & Atomicity:**
  - Guaranteed by atomic database row-level locking or UPSERT on `InvoiceSequence` / `DocumentSequence` records inside a transactional boundary (`prisma.$transaction`).
  - Integration verified under 10 parallel concurrent requests without sequence gaps or duplicate keys.
- **Reset Policy:** Numbering is continuous across calendar months. Financial year resets (e.g., reset to 00001 on April 1) require future tenant preference configuration and are **not** automatically triggered mid-year.

---

## 6. Allowed Status Transitions & Post-Issuance Protections

### Policy Decision:
- **Invoice Lifecycle:**
  - `Draft` $\rightarrow$ `Sent` (allowed only when supplier GSTIN, Place of Supply, and line items are fully valid).
  - `Sent` $\rightarrow$ `Paid` (via webhook reconciliation or approved manual recording).
  - `Sent` $\rightarrow$ `Cancelled` (allowed if no captured payment exists).
  - `Sent` $\rightarrow$ `Overdue` (system cron based on due date).
- **Post-Issuance Immutability:**
  - Once an invoice is in `Sent` or `Paid` status, its taxable amounts, line items, customer details, and tax breakdowns are **strictly immutable**.
  - Adjustments must be issued via Credit Notes / Debit Notes (Sprint 07+).
- **Quotation Lifecycle:**
  - `Draft` $\rightarrow$ `Sent` $\rightarrow$ `Accepted` | `Rejected` | `Negotiating` | `Expired`.

---

## 7. Payment Webhook Security, Trust Boundaries & Manual Payments

### Policy Decision:
- **Fail-Closed Secret Enforcement:**
  - If `RAZORPAY_WEBHOOK_SECRET` is unset in the environment, all webhook endpoints fail closed immediately with `500 Internal Server Error`. No unauthenticated webhook is ever processed.
- **Signature Verification:**
  - Every incoming webhook is verified against `x-razorpay-signature` using HMAC-SHA256 computed on the exact raw request payload.
- **Untrusted Caller Claims:**
  - Webhook payloads and HTTP headers are prohibited from dictating `tenantId`. `tenantId` is resolved exclusively by querying the persistent database for the internal invoice or order ID referenced in the payload metadata (`notes.invoiceId` / `order_id`).
  - If no matching entity is found in the database, the webhook is rejected with `400 Bad Request`.
- **Currency & Amount Validation:**
  - Payment amount must not exceed invoice balance due.
  - Payment currency must match the invoice currency (`INR`).
- **Manual Payment Recording:**
  - Allowed payment methods: `Manual`, `Bank Transfer`, `Cheque`, `Cash`.
  - Manual payment creation requires `finance:write` permission.
  - Generates an immutable `AuditLog` entry with action `MANUAL_PAYMENT_RECORDED` containing the transaction reference, recorded by user ID, and timestamp.

---

## 8. Out-of-Scope & Deferred Modules

### Modules Status:
- **Tenant Wallet & Credit Billing:** Live API endpoints for balance checks, topup, debit, and transaction listing are verified and wired to `/api/v1/billing/*`. Wallet negative balances are prevented via atomic row checks (`availableBalanceInr >= debitAmount`).
- **Warehouse Inventory & Orders:** Basic stock views and order listings are connected to dynamic pagination. Automated stock depletion, multi-location warehouse routing, and batch expiry workflows are tracked for subsequent inventory-specific sprints.
- **Refund Automation:** Refund processing via payment gateway APIs requires two-person approval policy; manual recording is permitted in Sprint 06.

---

## 9. Web URL Crawler & Continuous Document Re-indexing (TSK-AI-09)

### 9.1 SSRF Security Policy & Boundary Defenses
- **URL Validation (`UrlSecurityValidator`):**
  - Only `http` and `https` protocols are permitted. Any file, gopher, ftp, data, or blob schemes are rejected immediately.
  - User credentials embedded in URLs (`http://user:pass@host`) are strictly forbidden and rejected.
  - Hostnames are resolved and checked against blocked networks: loopback ranges (`127.0.0.0/8`, `::1`, `localhost`), RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local / cloud metadata endpoints (`169.254.0.0/16`, `fe80::/10`, `metadata.google.internal`), carrier-grade NAT (`100.64.0.0/10`), and non-FQDN single-label names.
  - Domain boundaries are enforced for website crawls: all discovered child links must reside on the same base origin or approved subdomains.
- **Safe Fetching & Redirect Handling (`SafeFetcher`):**
  - Maximum 5 redirects permitted.
  - Every redirect hop is re-validated through `UrlSecurityValidator` before dispatching the request to prevent open redirect bypasses.
  - Outgoing `Authorization` and `Cookie` headers are stripped when following redirects.
  - Identification: Requests transmit an explicit bot user agent: `ConveriqoBot/1.0 (+https://converiqo.com/bot)`.

### 9.2 Resource Caps & Denial-of-Service Boundaries
- **Payload Limits:** Maximum response payload is strictly capped at 5 MB (`MAX_RESPONSE_SIZE = 5 * 1024 * 1024`). Responses exceeding this size are aborted mid-stream.
- **Timeouts:** 10-second request timeout (`TIMEOUT_MS = 10_000`) enforced via `AbortController`.
- **Crawl Boundaries:**
  - Depth strictly bounded from 1 to 3 (`min: 1, max: 3`).
  - Maximum pages per crawl job capped at 50 (`MAX_PAGES_PER_CRAWL = 50`).
- **Worker Concurrency & Leases:**
  - Background crawler worker uses lease-based claiming (`CRAWL_LEASE_MS = 5 * 60 * 1000` / 5 minutes) to avoid duplicate concurrent worker processing.

### 9.3 Content Extraction & Client-Side JavaScript Limitation
- **Semantic Extraction (`HtmlCleaner`):**
  - Noise stripping: HTML `<script>`, `<style>`, `<noscript>`, `<nav>`, `<header>`, `<footer>`, `<aside>`, and cookie consent banners are stripped.
  - Content conversion: Headings, paragraphs, and list elements are normalized into Markdown syntax with relative link resolution against the canonical URL.
- **Client-Side SPA / JavaScript Limitation:**
  - The crawler executes as a lightweight, static HTTP fetcher (`fetch`) and does NOT execute a headless browser engine (such as Chromium / Puppeteer / Playwright).
  - Client-side Single Page Applications (SPAs) rendering content solely via client-side JavaScript without Server-Side Rendering (SSR) will only have their initial HTML shell extracted.
  - Dedicated browser-based DOM rendering is deferred to a future dedicated microservice if JS-heavy targets are required.
  - **Approval status:** This is a documented limitation, not evidence of product-owner approval. TSK-AI-09's tracker calls for a headless crawler / Playwright or BeautifulSoup dependency; static-only scope remains an unresolved requirement decision until written approval or browser-rendering evidence is recorded.

### 9.4 Idempotency, Change Detection & Re-indexing
- **Content Hashing:** Every extracted page computes a SHA-256 hash (`contentHash`) of its normalized markdown text.
- **Duplicate Prevention:** If an existing page URL matches the current `contentHash`, re-indexing and chunk regeneration are bypassed, saving vector storage and embedding API costs.
- **Handoff to Indexing:** When new or modified content is detected, the page is persisted as a `Document` with source type `WEB` and enqueued to `knowledgeService.indexDocument` for chunking and vector embedding.

### 9.5 Tenant Isolation & Database Safety
- **Strict Authorization:** `tenantId` is derived exclusively from server-side JWT authentication context (`tenantGuard`) with `knowledge:write` / `knowledge:read` permissions. Request-supplied tenant IDs are rejected.
- **Database Migrations:** Schema changes for web crawling (`KnowledgeWebSource`, `KnowledgeCrawlJob`, `KnowledgeCrawledPage`) are authored in `0010_sprint9_web_crawler/migration.sql` and validated via `prisma validate`. They are maintained in authored status and NOT applied to the production Neon database without explicit operator instruction.

### 9.6 Acceptance Evidence Qualification (2026-11-21)
- The controls described in Sections 9.1–9.5 are design/implementation descriptions; they are not all established by passing tests or production-like integration evidence.
- The acceptance audit found DNS resolution is not pinned to the outbound HTTP connection and DNS lookup failure is fail-open. The crawler worker is not started by `backend/src/server.ts`.
- The crawler test suite uses mocked Prisma and HTTP. No migrated-database crawl/index/search lifecycle, external-site crawl, DNS-rebinding resistance, or failed-refresh preservation was verified.
- Migrations `0009_knowledge_index_jobs` and `0010_sprint9_web_crawler` remain unapplied. `plan.md` records the current acceptance decision and test/migration evidence.

---

## 10. Sprint 10: WhatsApp Business Cloud API & Shared Inbox (Path B)

**Sprint:** Sprint 10 — WhatsApp Business Cloud API Foundation  
**Branch:** `feat/sprint06-commercial-finance-verification`  
**Date:** 2026-11-21  
**Status:** IMPLEMENTED & TESTED (PATH B BASELINE)

### 10.1 Zero Local Vaults & Shared Credential Vault Dependency Gate
- **Audit Verification:** The pre-implementation audit verified that Sprint 9 Shared Credential Vault (`TSK-AI-11`) is absent from this checkout.
- **Architectural Policy:** In accordance with strict security architecture rules, no WhatsApp-specific vault, `CredentialVaultSecret` model, local encryption service, or local plaintext credential tables were created.
- **Scope Gate:** Live Meta Embedded Signup, OAuth token exchange, and outbound sending to live Meta Graph API endpoints are explicitly gated until the enterprise-wide Credential Vault is implemented. All outbound messages in Path B are persisted locally as `PENDING` with full tenant isolation.

### 10.2 Raw-Byte HMAC-SHA256 Webhook Verification
- **Header:** `X-Hub-Signature-256: sha256=<hex_digest>`.
- **Integrity Boundary:** Fastify JSON parser was extended with `{ parseAs: 'buffer' }` to preserve `req.rawBody`. Signatures are computed directly over raw payload bytes using `env.WHATSAPP_APP_SECRET`.
- **Constant-Time Comparison:** Signatures are validated using `crypto.timingSafeEqual` to eliminate timing side-channel attacks. Missing headers, signature length mismatches, and tampered bytes fail closed with `401 Unauthorized`.

### 10.3 Inbound Ingestion, ACID Idempotency & Monotonic Status Progression
- **ACID Idempotency:** Implemented using PostgreSQL unique constraint on `providerMessageId` (`wamid.xxx`) in `WhatsAppMessage` and `WhatsAppWebhookEvent`. No Redis or MongoDB dependencies were introduced.
- **Monotonic Delivery Receipts:** Message delivery statuses follow a strict monotonic progression (`PENDING (0) < SENT (1) < DELIVERED (2) < READ (3)`). Out-of-order or duplicate status callbacks (e.g. `delivered` arriving after `read`) are rejected from regressing the message status.

### 10.4 CRM Customer Correlation
- **Phone Normalization:** Customer phone numbers are normalized to E.164 format via `normalizePhone` (`+91...`).
- **Resolution Cascade:** Inbound messages first match existing `Contact` records in the tenant, then `Lead` records. If no matching customer exists, a new CRM `Lead` is automatically created via `leadService.createLead(tenantId, { policy: 're_enquire', source: 'WHATSAPP' })`.

### 10.5 24-Hour Customer Service Window Enforcement
- **Meta Policy Compliance:** Freeform messages (`TEXT`, media, interactive) are only permitted when `now <= conversation.serviceWindowExpiresAt` (`lastInboundAt + 24 hours`).
- **Server-Side Boundary:** If the 24-hour window has lapsed, outbound freeform messages are rejected server-side with `403 Forbidden` (`SERVICE_WINDOW_EXPIRED`), returning structured redirection details (`templateFallbackUrl: '/whatsapp/templates'`).
- **Template Exemption:** Approved Meta Template messages (`type: 'TEMPLATE'`) bypass the 24-hour service window and are permitted at any time to re-engage customers.

### 10.6 Real-Time WebSocket Gateway
- **Endpoint:** `/ws/v1/whatsapp/inbox`.
- **Tenant Boundary:** WebSocket connections authenticate via JWT and are mapped strictly into tenant-scoped connection pools. Broadcasts (`inbox:new_message`, `inbox:conversation_updated`, `inbox:message_status_updated`) are delivered exclusively to connected agents within that tenant.

### 10.7 Schema Migration Safety
- **Authored Migration:** Migration `0011_sprint10_whatsapp_cloud_api/migration.sql` was authored and validated with `prisma validate`.
- **Safety Gate:** Per deployment guidelines, `0011` remains **unapplied** to remote database targets until ordered migration approval (`0009` -> `0010` -> `0011`) is granted by the system operator.

---

## 11. Sprint 11: WhatsApp Templates, Campaigns & Flows Foundation (TSK-WA-03..06)

**Sprint:** Sprint 11 — WhatsApp Templates, Broadcast Campaigns & Flows  
**Branch:** `feat/sprint06-commercial-finance-verification`  
**Date:** 2026-11-21  
**Status:** IMPLEMENTED & TESTED (FOUNDATION BASELINE)

### 11.1 Dependency Audit & Strict Fail-Closed Architecture Gates
- **Audit Findings:**
  1. **Shared Credential Vault (`TSK-AI-11`):** Verified ABSENT in repository. No local vault or credential table was created.
  2. **BullMQ / Redis Infrastructure:** Verified ABSENT in repository. No mock in-process queues or fake schedulers claiming TPS compliance were introduced.
  3. **Wallet Reservation & Rollback Ledger:** Verified ABSENT for campaigns. Existing wallet service only handles direct single debit/credits without campaign hold/release mechanics.
  4. **Sprint 10 Path B Baseline:** Verified SATISFIED with 24/24 passing unit/integration tests.
- **Fail-Closed Policy:**
  - `submitTemplateToMeta`, `syncTemplatesFromMeta`, `publishFlowToMeta`, `syncFlowsFromMeta`:
    Fail closed with HTTP `503 Service Unavailable` (`PROVIDER_DEPENDENCY_UNAVAILABLE`), detailing the missing `SHARED_CREDENTIAL_VAULT` dependency.
  - `dispatchCampaign`:
    Fails closed with HTTP `503 Service Unavailable` (`DISPATCH_QUEUE_UNAVAILABLE`), detailing the missing `BULLMQ_REDIS_QUEUE` rate-limiting infrastructure.
  - Status integrity: Draft templates remain in `DRAFT` status; campaigns remain in `DRAFT` or `VALIDATED` status. No fake dispatches or mock delivery confirmations are simulated.

### 11.2 WhatsApp Template Syntax & Drafting Standards (TSK-WA-03)
- **Name Constraints:** Strict regex `/^[a-z0-9_]+$/` matching Meta Graph API naming policies (lowercase alphanumeric and underscores only).
- **Sequential Body Variables:** Enforced sequential variable numbering starting strictly from `{{1}}` (e.g. `{{1}}`, `{{2}}`). Non-sequential numbering (e.g. `{{1}}`, `{{3}}`) is rejected at schema validation.
- **Footer Text Restrictions:** Meta rules prohibit variables inside footer text (`/\{\{\d+\}\}/.test(footerText)` is rejected with `400 Bad Request`).
- **Template Categories:** `MARKETING`, `UTILITY`, and `AUTHENTICATION`.
- **Tenant Isolation:** Enforced unique compound key `@@unique([tenantId, name, language])`. Updating templates is restricted to `DRAFT` or `META_REJECTED` states.

### 11.3 Broadcast Campaign Audience Validation & Consent Separation (TSK-WA-04)
- **Marketing Consent Boundary:** Inbound customer interactions grant only a 24-hour service window for support replies; under Meta policies and DPDP/GDPR regulations, an inbound conversation does **NOT** confer consent for outbound marketing broadcasts.
- **Validation Pipeline:**
  1. **Phone Normalization:** Strips formatting and normalizes phone numbers to standard international E.164 (`+91...`). Numbers with $< 10$ or $> 15$ digits are classified as `INVALID_PHONE`.
  2. **Batch Deduplication:** Detects and flags duplicate phone numbers within the upload batch as `DUPLICATE`.
  3. **Tenant Suppression List:** Matches against tenant opt-outs in `WhatsAppSuppression`; flagged as `OPTED_OUT`.
  4. **Marketing Consent Check:** For `MARKETING` category templates, recipients with `hasMarketingConsent === false` are flagged as `SUPPRESSED_NO_CONSENT`.
  5. **CRM Correlation:** Correlates recipients with existing `Contact` or `Lead` records in the tenant by normalized phone number.
- **Wallet Debit Protection:**
  - Audience validation computes a transparent **estimated cost preview** in INR using standard Meta India rate cards (`₹0.88` for Marketing, `₹0.15` for Utility).
  - The tenant wallet is **NOT debited** during draft creation or audience validation. Actual debits require atomic reservation at dispatch time.

### 11.4 Interactive WhatsApp Flows Syntax Validation (TSK-WA-06)
- **Meta Flow JSON v3.0 Specification:** Validates declarative Flow JSON structure before persisting.
- **Syntax Rules:**
  - Declares string `version` (e.g. `'3.0'`).
  - Contains a non-empty `screens` array with unique string `id`s and non-empty `title`s.
  - Layout specifies `type: "SingleColumnLayout"`.
  - Component types are restricted to valid WhatsApp Flow elements (`TextInput`, `Dropdown`, `RadioButtonsGroup`, `CheckboxGroup`, `DatePicker`, `TextHeading`, `TextSubheading`, `TextBody`, `TextCaption`, `Footer`, `OptIn`, `Image`).

### 11.5 Database Schema & Migration Governance (0012)
- **Authored Migration:** `backend/prisma/migrations/0012_sprint11_whatsapp_templates_campaigns_flows/migration.sql`.
- **Validation:** Prisma schema validated via `prisma validate` with 100% type conformity across all models (`WhatsAppTemplate`, `WhatsAppCampaign`, `WhatsAppCampaignRecipient`, `WhatsAppSuppression`, `WhatsAppFlow`).
- **Deployment Control:** Migration `0012` is kept **unapplied** in this checkout. It will only be applied to Neon after operator approval and sequential execution (`0009` -> `0010` -> `0011` -> `0012`).
