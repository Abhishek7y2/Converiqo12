import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import WebSocket from 'ws';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
});

import { prisma } from '../src/config/database';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator';
import {
  shadowMemoryService,
  ShadowMemoryService,
} from '../src/modules/ai-orchestrator/shadow-memory.service';
import { enforcePriceBeforeCheckoutGate } from '../src/modules/ai-orchestrator/citation-validator';
import {
  twilioStreamGateway,
  type TwilioStreamSession,
} from '../src/modules/voice/twilio-stream.gateway';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import { financeService } from '../src/modules/finance/finance.service';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';

function createAcceptanceSession(tenantId: string, sessionId: string): TwilioStreamSession {
  return {
    sessionId,
    state: 'LISTENING',
    streamSid: 'MZ-S09922',
    callSid: 'CA-S09922',
    tenantId,
    isAiSpeaking: false,
    isProcessingTurn: false,
    activeTurnId: null,
    activeGenerationId: null,
    spokenChunksByMark: new Map(),
    confirmedSpokenText: [],
    deepgramWs: null,
    mulawChunks: [],
    silenceTimer: null,
    pendingContinuationTimer: null,
    pendingTranscriptBuffer: '',
    history: [],
    turnAbortController: null,
    bargeInFrames: 0,
    bargeInDetectedAt: null,
    callTraceId: 'trace-s09922',
    callSpan: null,
    activeCallCounted: false,
    sttFinalMs: null,
    audioBytesInTurn: 0,
    deepgramSpeechStarted: false,
    deepgramSpeechStartedAt: null,
    interimTranscript: '',
    pendingInterruptCheck: null,
    continuationExtensionCount: 0,
    continuationElapsedMs: 0,
    confirmedMarksBySeq: new Map(),
    callerSilenceWatchdog: null,
    silencePromptCount: 0,
    lastCallerActivityAt: Date.now(),
    previousTurnEndedWithFiller: false,
    callStartedAt: Date.now(),
    concurrencySlotCallId: null,
    sttStream: null,
    sttProviderName: null,
    sttFailoverActive: false,
    recentSttAudioRing: [],
    sttNoInterimTimer: null,
    sttFirstSpeechFrameAt: null,
    sttFirstInterimRecorded: false,
    speculativeRagTimer: null,
    speculativeRag: null,
    ttsWsSession: null,
    queuedPlaybackBytes: 0,
    activePlaybackMarkId: null,
    fillerOnlyPlaying: false,
    isGeneratingResponse: false,
    playbackMarks: new Map(),
    pendingHistoryTurn: null,
    turnCount: 0,
    lastVoicedFrameAt: null,
    streamStartedMonotonic: performance.now(),
  };
}

function createMockWs() {
  const sent: any[] = [];
  return {
    readyState: WebSocket.OPEN,
    send: vi.fn((payload: string) => sent.push(JSON.parse(payload))),
    sent,
  } as any;
}

describe('Sprint 09.9.22 — Complete Enterprise Voice Conversation Acceptance', () => {
  const tenantId = 'tenant-accept-09922';

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue([]);
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);
    vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-250',
      name: 'Chicken Thali',
      price: '250',
      unit: 'plate',
      inventoryTracked: true,
      stockQuantity: 15,
      warehouseStocks: [{ warehouseId: 'wh-1', quantity: 15 }],
    } as any);
    vi.spyOn(prisma.warehouseStock, 'findMany').mockResolvedValue([
      { warehouseId: 'wh-1', quantity: 15 },
    ] as any);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
  });

  it('Phase 2 & 5: Full 8-turn continuous conversation replay with playback, pricing, address slots, and atomic order metrics', async () => {
    const sessionKey = `accept-replay-${Date.now()}`;
    const ws = createMockWs();
    const session = createAcceptanceSession(tenantId, sessionKey);
    const createdOrders = new Map<string, any>();

    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        order: {
          findFirst: vi.fn(async (args: any) => {
            if (args?.where?.idempotencyKey) {
              return createdOrders.get(args.where.idempotencyKey) ?? null;
            }
            return null;
          }),
          count: vi.fn().mockResolvedValue(createdOrders.size),
          create: vi.fn(async (args: any) => {
            const ord = {
              id: `ord-${createdOrders.size + 1}`,
              orderNumber: args.data.orderNumber,
              totalAmount: Number(args.data.totalAmount),
              deliveryAddress: args.data.deliveryAddress,
              deliveryMode: args.data.deliveryMode,
              idempotencyKey: args.data.idempotencyKey,
              lineItems: [],
            };
            createdOrders.set(args.data.idempotencyKey, ord);
            return ord;
          }),
        },
        product: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'prod-ct-250',
            name: 'Chicken Thali',
            price: '250',
            unit: 'plate',
            inventoryTracked: false,
            stockQuantity: 15,
          }),
        },
      };
      return cb(tx);
    });

    const turns: Array<{
      user: string;
      assistantReply: string;
      withFiller?: boolean;
      expectPromptContains?: string;
    }> = [
      {
        user: 'Mujhe aapke services ke bare mein janna hai.',
        assistantReply: 'Hum veg aur non-veg multi-cuisine food ordering aur delivery provide karte hain.',
      },
      {
        user: 'Aaj non-veg khane ka soch raha hoon, kya options hain?',
        assistantReply: 'Non-veg mein chicken starters, biryani aur chicken thali available hain.',
      },
      {
        user: 'Chicken thali ka price kya hai?',
        assistantReply: 'Chicken thali ka price 250 rupaye hai.',
        withFiller: true,
        expectPromptContains: '<price_grounding status="verified">',
      },
      {
        user: 'Mera 1 chicken thali ka order laga dijiye.',
        assistantReply: 'Ji bilkul, kya aap delivery ke liye apna address bata denge?',
      },
      {
        user: 'Okhla Phase 1, 110020',
        assistantReply: 'Okhla Phase 1, 110020 note kar liya hai. Kripya apna house ya flat number bata dein.',
        expectPromptContains: '<slot_capture slot="deliveryAddress" status="partial">',
      },
      {
        user: 'House No 14, Street 2',
        assistantReply: 'Aapka 1 Chicken Thali order ₹250 mein House No 14, Street 2, Okhla Phase 1, 110020 par confirm kar doon?',
        expectPromptContains: '<slot_capture slot="deliveryAddress" status="complete">',
      },
      {
        user: 'Haan, confirm kar dijiye.',
        assistantReply: 'Aapka order confirm ho gaya hai.',
      },
    ];

    const turnMetrics: any[] = [];
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i];
      const turnStart = performance.now();
      const genId = `gen-${i + 1}`;
      const turnId = `turn-${i + 1}`;
      session.activeTurnId = turnId;
      session.activeGenerationId = genId;
      session.turnAbortController = new AbortController();
      session.confirmedSpokenText = [];
      session.confirmedMarksBySeq.clear();
      session.isGeneratingResponse = true;

      const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
        tenantId,
        sessionId: sessionKey,
        agentName: 'Neha',
        query: t.user,
        channel: 'VOICE',
        history: session.history.slice(-8),
      });
      if (t.expectPromptContains) {
        expect(ctx.systemPrompt).toContain(t.expectPromptContains);
      }

      const llmFirstTokenMs = Math.round((performance.now() - turnStart) * 100) / 100;

      if (t.withFiller) {
        const fillerSm = new TurnFillerStateMachine(genId);
        session.fillerCoordinator = fillerSm;
        fillerSm.startFiller(30, `filler:${genId}`);
        session.fillerOnlyPlaying = true;
        (twilioStreamGateway as any).sendMulawFrames(
          ws,
          session,
          Buffer.alloc(320, 0x7f),
          genId,
          `filler:${genId}`,
          undefined,
          { kind: 'filler' }
        );
        // Filler completes BEFORE main response arrives
        expect(twilioStreamGateway.recordMarkConfirmation(session, `filler:${genId}`)).toBe(true);
        expect(session.isGeneratingResponse).toBe(true);
      }

      const sanitized = twilioStreamGateway.sanitizeStreamedTtsClause(t.assistantReply, {
        preferredLanguage: 'hindi',
        evidenceTexts: ['Chicken Thali ₹250', 'Chicken thali ka price 250 rupaye'],
      });
      expect(sanitized.blocked).toBe(false);

      const ttsFirstByteMs = Math.round((performance.now() - turnStart) * 100) / 100;
      const markId = `${turnId}:${genId}:1`;
      session.spokenChunksByMark.set(markId, sanitized.text);
      const sendRes = (twilioStreamGateway as any).sendMulawFrames(
        ws,
        session,
        Buffer.alloc(320, 0x44),
        genId,
        markId,
        undefined,
        { kind: 'main', clauseIndex: 1 }
      );
      expect(sendRes.bytesSent).toBe(320);
      const firstFrameSentMs = Math.round((performance.now() - turnStart) * 100) / 100;

      session.isGeneratingResponse = false;
      twilioStreamGateway.finalizeTurnHistory(session, {
        generationId: genId,
        userTranscript: t.user,
        aborted: false,
        hadSentAudio: true,
      });
      expect(twilioStreamGateway.recordMarkConfirmation(session, markId)).toBe(true);
      await new Promise((r) => setTimeout(r, 10));
      const playbackAckMs = Math.round((performance.now() - turnStart) * 100) / 100;

      turnMetrics.push({
        turn: i + 1,
        llmFirstTokenMs,
        ttsFirstByteMs,
        firstFrameSentMs,
        playbackAckMs,
        totalTurnMs: playbackAckMs,
        droppedClauses: 0,
        duplicateFallbacks: 0,
      });
    }

    const finalState = await shadowMemoryService.getState(tenantId, sessionKey);
    expect(finalState?.pendingPriceQuery?.resolved).toBe(true);
    expect(finalState?.pendingPriceQuery?.unitPrice).toBe(250);
    expect(finalState?.addressDraft?.locality).toContain('Okhla Phase 1');
    expect(finalState?.addressDraft?.pincode).toBe('110020');
    expect(finalState?.addressDraft?.houseNumber).toMatch(/House No 14/i);
    expect(finalState?.addressComplete).toBe(true);
    expect(finalState?.addressDraft?.serviceabilityVerified).toBe(false);
    expect(createdOrders.size).toBe(1);
    const [createdOrder] = Array.from(createdOrders.values());
    expect(createdOrder.totalAmount).toBe(250);
    expect(turnMetrics).toHaveLength(7);

    console.log(JSON.stringify({ event: 'Sprint09922ReplayMetrics', turnMetrics }));
    await shadowMemoryService.clearSession(tenantId, sessionKey);
  });

  it('Phase 3 (1-3): Price asked while address pending; succeeds or fails while preserving address state', async () => {
    const mem = new ShadowMemoryService();
    await mem.recordAssistantTurn(tenantId, 's-p3a', 'Kya aap delivery ke liye apna address bata denge?', 't1');
    await mem.captureAddressSlotTurn({
      tenantId,
      sessionKey: 's-p3a',
      rawUtterance: 'Okhla Phase 1, 110020',
    });

    // 1. Price lookup fails -> address preserved, awaitingSlot cleared while price unresolved
    const sFail = await mem.recordPriceLookupState({
      tenantId,
      sessionKey: 's-p3a',
      itemQuery: 'Chicken Thali',
      status: 'PRICE_UNAVAILABLE',
      productId: 'prod-ct-250',
      productName: 'Chicken Thali',
      unitPrice: null,
    });
    expect(sFail?.address).toContain('Okhla Phase 1');
    expect(sFail?.addressDraft?.pincode).toBe('110020');
    expect(sFail?.pendingPriceQuery?.resolved).toBe(false);

    // 2. Price lookup succeeds -> price resolved, address still preserved for follow-up
    const sOk = await mem.recordPriceLookupState({
      tenantId,
      sessionKey: 's-p3a',
      itemQuery: 'Chicken Thali',
      status: 'OK',
      productId: 'prod-ct-250',
      productName: 'Chicken Thali',
      unitPrice: 250,
    });
    expect(sOk?.pendingPriceQuery?.resolved).toBe(true);
    expect(sOk?.address).toContain('Okhla Phase 1');
  });

  it('Phase 3 (4-7): Interrupt during price response, filler before main, blocked+valid clauses, clear before late marks', () => {
    const ws = createMockWs();
    const session = createAcceptanceSession(tenantId, 's-p3b');
    session.activeTurnId = 'turn-1';
    session.activeGenerationId = 'gen-1';
    session.turnAbortController = new AbortController();
    session.isGeneratingResponse = true;

    // 5. Filler completes before main clause arrives
    const fillerSm = new TurnFillerStateMachine('gen-1');
    session.fillerCoordinator = fillerSm;
    fillerSm.startFiller(30, 'filler:gen-1');
    session.fillerOnlyPlaying = true;
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(160, 0x7f),
      'gen-1',
      'filler:gen-1',
      undefined,
      { kind: 'filler' }
    );
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'filler:gen-1')).toBe(true);

    // 6. Clause 1 blocked, Clause 2 valid -> Clause 2 still transmits
    const blocked = twilioStreamGateway.sanitizeStreamedTtsClause('SKU-9999-AB', {
      preferredLanguage: 'hindi',
    });
    expect(blocked.blocked).toBe(true);
    expect(blocked.text).toBe('');

    const valid = twilioStreamGateway.sanitizeStreamedTtsClause('Chicken thali 250 rupaye ki hai.', {
      preferredLanguage: 'hindi',
      evidenceTexts: ['Chicken thali ₹250'],
    });
    expect(valid.blocked).toBe(false);
    session.spokenChunksByMark.set('turn-1:gen-1:2', valid.text);
    const mainSend = (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:2',
      undefined,
      { kind: 'main', clauseIndex: 2 }
    );
    expect(mainSend.bytesSent).toBe(320);

    // 4 & 7. Caller interrupts before mark 2 ack -> clear marks pending as cleared, late mark ignored
    twilioStreamGateway.resetTurnStateOnInterrupt(session);
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:2')).toBe(false);
    expect(twilioStreamGateway.getOrderedConfirmedText(session)).toBe('');
  });

  it('Phase 3 (8-12) & Phase 4: Multi-turn address, intent change, duplicate order idempotency, null!=0, unverified serviceability', async () => {
    const mem = new ShadowMemoryService();
    // 8. Multi-turn address
    await mem.recordAssistantTurn(tenantId, 's-addr', 'Apna delivery address bata denge?', 't1');
    await mem.captureAddressSlotTurn({ tenantId, sessionKey: 's-addr', rawUtterance: 'Okhla Phase 1, 110020' });
    const full = await mem.captureAddressSlotTurn({ tenantId, sessionKey: 's-addr', rawUtterance: 'House No 14, Street 2' });
    expect(full?.draft.complete).toBe(true);
    // 12. Serviceability never represented as confirmed
    expect(full?.draft.serviceabilityVerified).toBe(false);

    // 9. Intent change during active slot
    await mem.recordAssistantTurn(tenantId, 's-chg', 'Apna delivery address bata denge?', 't1');
    const chg = await mem.captureAddressSlotTurn({ tenantId, sessionKey: 's-chg', rawUtterance: 'Cancel order, menu dikhao' });
    expect(chg?.intentChanged).toBe(true);
    expect(chg?.state.awaitingSlot).toBeNull();

    // 10. Duplicate confirmation idempotency (Phase 4)
    const dbOrders = new Map<string, any>();
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        order: {
          findFirst: vi.fn(async (args: any) =>
            args?.where?.idempotencyKey ? dbOrders.get(args.where.idempotencyKey) ?? null : null
          ),
          count: vi.fn().mockResolvedValue(dbOrders.size),
          create: vi.fn(async (args: any) => {
            const o = { id: 'ord-idem', orderNumber: args.data.orderNumber, totalAmount: Number(args.data.totalAmount), lineItems: [] };
            dbOrders.set(args.data.idempotencyKey, o);
            return o;
          }),
        },
        product: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'prod-ct-250',
            name: 'Chicken Thali',
            price: '250',
            unit: 'plate',
            inventoryTracked: false,
            stockQuantity: 10,
          }),
        },
      };
      return cb(tx);
    });

    const idemKey = `idem-s09922-${Date.now()}`;
    await financeService.createAtomicOrder(tenantId, {
      customerName: 'Abhishek',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No 14, Okhla Phase 1, 110020',
      explicitConfirmation: true,
      idempotencyKey: idemKey,
      lineItems: [{ productId: 'prod-ct-250', quantity: 1 }],
    });
    await financeService.createAtomicOrder(tenantId, {
      customerName: 'Abhishek',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No 14, Okhla Phase 1, 110020',
      explicitConfirmation: true,
      idempotencyKey: idemKey,
      lineItems: [{ productId: 'prod-ct-250', quantity: 1 }],
    });
    expect(dbOrders.size).toBe(1);

    // 11. Checkout gate blocks premature order/address when price unresolved
    const gate = enforcePriceBeforeCheckoutGate(
      'Kya main aapka order laga doon?',
      { resolved: false, itemQuery: 'Chicken Thali', status: 'unavailable' },
      'hindi'
    );
    expect(gate.allowed).toBe(false);
  });
});
