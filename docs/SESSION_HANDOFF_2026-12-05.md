# Converiqo Voice AI — Session Handoff (Saved 2026-12-05)

## 1. Current Verification Baseline
- **TypeScript (`npx tsc --noEmit`):** 0 errors.
- **Vitest:** **28/28 test files passed, 194/194 tests passed** (`114.11s`).
- **Local Staging Infra (Isolated):**
  - PostgreSQL (`voice-ai-local-postgres`): `127.0.0.1:5435/voice_ai_staging` (20/20 migrations, 120 seeded KB chunks under `staging-annapurna-demo`).
  - Redis (`voice-ai-local-redis`): `127.0.0.1:6381`.
  - Production Neon and remote Redis were never modified by tests.

---

## 2. Key Code Changes Saved in Workspace

### Intent Classification, Slot State & Conversation Continuity
- `backend/src/modules/ai-orchestrator/query-classifier.ts`:
  - Added `classifyVoiceIntent` separating `SERVICES` (including Devanagari `सर्विसेज|सर्विस`), `MENU_AVAILABILITY`, `NEW_ORDER`, `DELIVERY_PICKUP`, `ORDER_STATUS`, and `isGenericAffirmative` (including `"जी बिल्कुल"`).
- `backend/src/modules/ai-orchestrator/shadow-memory.service.ts`:
  - Added `parseQuantityFromUtterance` (preserves exact quantities like `200`, handles corrections like `"200 nahi, 20"` -> `20`, strips address numbers like `Phase 1`, Hindi verb `kar do`, and English `"what/how do"` / `"do you"`).
  - Added `isCompleteDeliveryAddress` (rejects bare locality `"Okhla Phase 1"` as incomplete).
  - Added `quantityAmount`, `quantityUnit`, `deliveryMode`, `addressComplete`, `inventoryStatus`, and strict confirmation gating.
- `backend/src/modules/ai-orchestrator/dynamic-tools.registry.ts`:
  - Added `verifyProductInventory` querying `prisma.product` + `prisma.warehouseStock` (`AVAILABLE`, `INSUFFICIENT`, `UNAVAILABLE`, `NOT_FOUND`, `PENDING_VERIFICATION`).
- `backend/src/modules/ai-orchestrator/citation-validator.ts`:
  - Fixed `verifyNumericGrounding` when `evidenceSnippets.length === 0`.
  - Added `verifyInventoryClaimSafety` and expanded `verifyOrderConfirmationAllowed`.
  - Updated `stripCitationsForTts` to cleanly strip `[ID:n] के अनुसार` and `According to [ID:n],` without dangling connectors.
- `backend/src/modules/ai-orchestrator/orchestrator.service.ts`:
  - Added `filterCagByQueryRelevance`, applied `evaluateEvidenceConfidence` in `respond()`, wired `verifyInventoryClaimSafety`, fixed `resolveTurnLanguage` for English switches, and guarded `rewriteQueryWithHistory` on dish switches (`chicken` vs pending `samosa`).

### Voice Gateway, Playground, Latency & Redis
- `backend/src/modules/voice/twilio-stream.gateway.ts`:
  - Fixed `playInitialGreeting` race (`greetGenId` + `isGreetingStillValid()`).
  - Fixed `isLikelyIncompleteUtterance` false positives while catching real cut-offs (`kya-kya items`, `are these`, `available for`).
  - Wired `VoiceTurnTracer.recordExtendedVoiceMetrics` (`firstAudioFrameSentMs`, `twilioMarkPlaybackCompletedMs`, `ttsConnectionReadyMs`, `queueWaitMs`, `audioPacketDurationMs`).
  - Fixed `sanitizeStreamedTtsClause` to skip `enforceFemaleHindiGrammar` when `preferredLanguage === 'english'`.
  - Added `allowedTtsOverride` to `synthesizeMulaw8k`, `lastAiTurnCompletedAt` on FAQ dispatch, and `fillerCoordinator?.cancel()` + `isProcessingTurn = false` in `cleanupSession`.
- `backend/src/modules/voice/human-like-instructions.ts`:
  - Neutralized caller-directed feminine verbs (`sakti hain` -> `sakte hain`, `chahengi` -> `chahenge`, `bata dengi` -> `bata denge`) while keeping AI first-person female grammar.
- `backend/src/modules/ai-orchestrator/channel-adapters.ts` & `backend/src/modules/voice/agent.controller.ts`:
  - Wired `sessionId` + `shadowMemoryService` in `playgroundChat` & `playgroundChatStream`.
  - Parallelized filler TTS with `prepareVoiceTurnContext` / `streamLlmWithHedging` via `TurnFillerStateMachine`.
- `backend/src/config/redis.ts`:
  - Added `resolveRedisClientTimeouts(redisUrl)` (`2000ms` local vs `5000ms` remote).

### New Regression Suites Added
- `backend/tests/voice-sprint0986-local-acceptance.test.ts`
- `backend/tests/voice-sprint099-conversation-accuracy.test.ts`
- `backend/tests/voice-sprint0991-p3-regression.test.ts`
- `backend/tests/voice-sprint0992-master-fix.test.ts`
- `backend/tests/voice-sprint0993-playground-redis.test.ts`
- `backend/tests/voice-sprint0994-twilio-critical-path.test.ts`

---

## 3. Environment Notes (Local Dev)
- `backend/.env` and root `.env` updated with the new Sarvam key, new Redis Cloud host/port/password (`candlelit-rub-calm-27435.db.redis.io:17438`), and `http://localhost:8000` / `http://localhost:3000` URLs (remote `py-adminabhishek.converiqo.tech` removed from `backend/.env` and frontend `.env.prod`).
- To start on Monday:
  - Backend: `cd "c:\Users\Admin\Pictures\Camera Roll\New Converico\backend"; $env:NODE_OPTIONS="--max-old-space-size=1024"; npm run dev`
  - Frontend: `cd "c:\Users\Admin\Pictures\Camera Roll\New Converico\Abhishek_Yadav_frontend_UAT11\trainees-converiqoai-admin-Abhishek_Unified_SingleApp"; npm run dev`

---

## 4. Monday Next Steps & Open Blockers
1. **Git Push:** Initialize/connect git remotes if needed and push backend to `abhishek_backend_uat` and frontend to `Frontend_Uat` (note: do NOT commit `.env` files with live secrets).
2. **Twilio Live PSTN:** Set up a working public `https://` / `wss://` tunnel to port `8000` (resolve `ngrok` `x509` TLS cert or use `cloudflared`) and update `PUBLIC_URL` & `TWILIO_WEBHOOK_URL` in `backend/.env` before live PSTN testing.
3. **Order / Inventory Schema:** `Order` still lacks `OrderLineItem` and `financeService.createOrder` does not deduct `WarehouseStock`.
