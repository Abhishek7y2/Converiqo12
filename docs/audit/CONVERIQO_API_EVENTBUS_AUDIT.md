# CONVERIQO ENTERPRISE — API & EVENT BUS ARCHITECTURE AUDIT
**Module Name:** Fastify API Gateway, Event Bus & Automation Outbox  
**Auditor:** Principal Backend & DevOps Architect  
**Audit Date:** November 25, 2026  
**Status:** REST APIs Operational / Transactional Outbox Pattern Verified  

---

## 1. Executive Summary

Converiqo Enterprise employs a high-throughput Fastify API gateway configured with dual-prefix routing (`/api/v1/...` and frontend compatibility aliases). The architecture implements a **Transactional Outbox Pattern** (`WorkflowOutbox` table) ensuring that asynchronous business events (`lead.created`, `call.completed`, etc.) are written in the exact same database transaction as the primary entity mutation, preventing lost events.

The event queue uses the `IWorkflowQueue` abstraction designed for BullMQ / Redis. The DAG workflow engine features mathematical cycle detection and topological sorting. However, the action dispatcher's external communication handlers (`WHATSAPP`, `EMAIL`, `SMS`) are currently stubbed as deferred.

---

## 2. Event-Driven & Outbox Architecture

```
┌────────────────────────────────────────────────────────┐
│                   CRM / Voice Mutation                 │
│                 (e.g. Lead Created Event)              │
└────────────┬───────────────────────────────────────────┘
             │ Prisma Atomic Transaction ($transaction)
             ├──────────────────────────┐
             ▼                          ▼
┌─────────────────────────┐  ┌──────────────────────────┐
│ Lead Table Record       │  │ WorkflowOutbox Table     │
│ (Inserted into DB)      │  │ (status: 'PENDING')      │
└─────────────────────────┘  └──────────┬───────────────┘
                                        │
                                        │ Polled by WorkflowOutboxWorker
                                        ▼
                             ┌──────────────────────────┐
                             │ IWorkflowQueue (BullMQ)  │
                             │ (Enqueues job)           │
                             └──────────┬───────────────┘
                                        │
                                        │ Consumed by Worker
                                        ▼
                             ┌──────────────────────────┐
                             │ WorkflowExecutionService │
                             │ processExecutionJob()    │
                             └──────────┬───────────────┘
                                        │
                         ┌──────────────┴──────────────┐
                         ▼                             ▼
              ┌─────────────────────┐       ┌─────────────────────┐
              │ Condition Evaluator │       │ Action Dispatcher   │
              │ (True/False Branch) │       │ (Task / WhatsApp)   │
              └─────────────────────┘       └─────────────────────┘
```

---

## 3. Fastify Route Inventory

| Route Prefix | Module | Target Controller | Security Hooks | Status |
| :--- | :--- | :--- | :--- | :---: |
| `/api/v1/auth` | Authentication | `auth.controller.ts` | Public (Login, Refresh, Logout) | **VERIFIED** |
| `/api/v1/leads` | CRM Leads | `lead.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/contacts` | CRM Contacts | `contact.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/organizations` | Organizations | `organization.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/pipelines` | Pipelines & Deals | `pipeline.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/deals` | Deals | `pipeline.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/tasks` | Operations | `task.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/followups` | Operations | `followup.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/appointments` | Operations | `appointment.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/products` | Finance | `product.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/invoices` | Finance | `invoice.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/billing` | Tenant Wallet | `wallet.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/knowledge` | Knowledge RAG | `knowledge.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/whatsapp` | WhatsApp Cloud | `whatsapp.controller.ts` | Mixed (Webhook public / APIs guarded) | **VERIFIED** |
| `/api/v1/voice` | Voice AI Engine | `agent.controller.ts` | Mixed (Playground token / Studio guarded) | **VERIFIED** |
| `/api/v1/automations` | Workflow Engine | `automation.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/api/v1/inbox` | Unified Inbox | `inbox.controller.ts` | `[authenticate, tenantGuard, rbac]` | **VERIFIED** |
| `/metrics` | Telemetry | `metrics.service.ts` | Public (Prometheus / JSON) | **VERIFIED** |

---

## 4. Event Bus Specification & Action Dispatcher Gaps

### Supported Trigger Events:
* `ON_LEAD_CREATION` ➡️ `lead.created`
* `LEAD_REQUEST_STATUS_CHANGE` ➡️ `lead.status_changed`
* `ON_MISSED_FOLLOWUP` ➡️ `followup.missed`
* `DEAL_STAGE_CHANGED` ➡️ `deal.stage_changed`
* `CALL_COMPLETED` ➡️ `call.completed`

### Action Execution Reality:
* **`CREATE_TASK`:** Fully functional; constructs internal task objects.
* **`WHATSAPP`, `EMAIL`, `SMS`, `WEBHOOK`:** In [action-dispatcher.ts#L47-L58](file:///c:/Users/Admin/Pictures/Camera%20Roll/New%20Converico/backend/src/modules/automation/execution/action-dispatcher.ts#L47-L58), returns `{ success: false, failureCode: 'ACTION_NOT_CONFIGURED' }`.
* **Remediation Required:** Wire `actionDispatcher` to call `whatsAppService.sendMessage()` and `notificationService`.

---

## 5. Scoring & Readiness

* **API Gateway & Routing:** **98 / 100** (Full validation, dual aliases, error handling, Prometheus metrics).
* **Event Outbox & Queue Architecture:** **92 / 100** (Transactional outbox, idempotent delivery, DAG validation).
* **Action Dispatcher Completeness:** **50 / 100** (External communication actions deferred).
* **Overall API & Event Bus Score:** **80 / 100**
