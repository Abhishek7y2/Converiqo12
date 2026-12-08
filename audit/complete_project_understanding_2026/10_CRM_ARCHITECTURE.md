# 10 — CRM Architecture

## 1. Core CRM, Operations & Finance Modules (`backend/src/modules/crm/`, `finance/`, `inbox/`, `automation/`, `journey/`)
- **CRM Entities:** `LeadService`, `ContactService`, `OrganizationService`, `PipelineService` (Kanban `Deal` + `DealStageHistory`), `OperationsService` (`Task`, `FollowUp`, `Appointment`, `FieldVisit`, `ReminderJob`), `AnalyticsService`.
- **Finance (`FinanceService`):** `Product`, `Warehouse`/`WarehouseStock`, `StockMovement`, `Quotation`, `Invoice` (GST + `InvoiceSequence`), `Order`, `Payment` (Razorpay webhook), `TenantWallet`.
- **Unified Inbox (`InboxService`, `InboxIngestionService`, `InboxGateway`):** Aggregates `CALL` and `WHATSAPP` conversations into `InboxConversation` + `InboxActivity`, broadcasting over `/ws/v1/inbox` (ticket-authenticated WS).
- **Automation (`AutomationService`, `WorkflowExecutionService`):** DAG-validated workflows (`WorkflowOutbox` + `BullmqWorkflowQueue`), dispatching `CREATE_TASK`, `CREATE_FOLLOWUP`, and `SEND_WHATSAPP_MESSAGE`.
- **Customer Journey (`CustomerJourneyService`):** Stitches `LeadActivity`, `ContactActivity`, `EntityJourneyEvent`, `Task`, `FollowUp`, `Appointment`, `Order`, and `InboxConversation` into one timeline.

## 2. Cross-Module Connections
- **CRM <-> Voice:** `VoiceAgentService.assembleContext` binds `Contact`/`Lead` into prompt variables; `DynamicToolsRegistry` queries `Lead`/`Appointment`/`Order` by `callerPhone`; `TwilioStreamGateway` & `voice-workers.ts` write `CALL_TRANSCRIPT` & post-call summaries back to `Lead` & `InboxActivity`.
- **CRM <-> WhatsApp:** Inbound WhatsApp auto-correlates/creates `Lead`/`Contact`; `WhatsAppAiQueue` queries CRM via `DynamicToolsRegistry`.
- **Disconnected Frontend CRM Pages:** `(crm)/leads/[id]` (hardcoded `"Rishav Raj"`), `invoice-create`, `partner-config`, `integrations`, `templates`, `m-views`, `reports`, `settings`.
