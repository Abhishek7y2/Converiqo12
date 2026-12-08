# 09 — WhatsApp Enterprise Architecture

## 1. Inbound & Outbound Lifecycle (`backend/src/modules/whatsapp/`)
- **Webhook Verification (`GET /webhook`):** `verifyWebhookChallenge` (`whatsapp-webhook.service.ts:29`) checks `WHATSAPP_VERIFY_TOKEN`.
- **Inbound Message (`POST /webhook`):** `verifyWebhookSignature` (`:44`, HMAC-SHA256 on `rawBody` with `WHATSAPP_APP_SECRET`) -> `processSingleInboundMessage` (`:199`):
  - Deduplicates by `providerMessageId`, sets 24h `serviceWindowExpiresAt`, correlates `Contact` -> `Lead` (auto-creates `Lead` via `leadService.createLead` if missing), upserts `WhatsAppConversation`, saves `WhatsAppMessage`, broadcasts `inbox:new_message` over `/ws/v1/whatsapp/inbox`.
- **AI Auto-Reply & Human Handoff (`whatsapp-ai.queue.ts:17-189`):**
  - Enqueued on BullMQ (`converiqo-whatsapp-ai`) ONLY when `msgType === 'TEXT' && !conversation.assignedUserId`.
  - Loads last 8 messages, calls `knowledgeOrchestrator.respond(toWhatsAppRequest(...))` (**full RAG + DynamicTools + Guardrails**), sends reply via `whatsAppService.sendMessage` (`whatsapp-meta.client.ts` Graph API).
  - Assigning `assignedUserId` (`PATCH /conversations/:id` or `ASSIGN` quick-action) immediately halts AI auto-replies.
- **Outbound (`WhatsAppService.sendMessage`, `whatsapp.service.ts:517`):** Enforces 24h service window (`403 SERVICE_WINDOW_EXPIRED` for non-templates), decrypts `WHATSAPP_META` token from `VaultService`.

## 2. Templates, Campaigns & Flows (Gated Features)
- Local CRUD for `WhatsAppTemplate`, `WhatsAppCampaign` (CSV up to 10k rows, consent & suppression checks), and `WhatsAppFlow` (JSON v3.0 validation) is **implemented**.
- Meta template/flow submission (`submitTemplateToMeta`, `publishFlowToMeta`) and `dispatchCampaign` **fail closed with HTTP 503** (`SHARED_CREDENTIAL_VAULT` / `BULLMQ_REDIS_QUEUE` dependency gates).
