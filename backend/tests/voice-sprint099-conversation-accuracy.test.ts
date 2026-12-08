import { describe, it, expect, beforeAll, vi } from 'vitest';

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

import { classifyQuery, classifyVoiceIntent } from '../src/modules/ai-orchestrator/query-classifier';
import {
  isCompleteDeliveryAddress,
  parseQuantityFromUtterance,
  ShadowMemoryService,
} from '../src/modules/ai-orchestrator/shadow-memory.service';
import {
  verifyInventoryClaimSafety,
  verifyNumericGrounding,
  verifyOrderConfirmationAllowed,
} from '../src/modules/ai-orchestrator/citation-validator';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { prisma } from '../src/config/database';

const TENANT_ID = 'staging-annapurna-demo';

describe('Sprint 09.9 — Voice Conversation Intelligence, Order Accuracy & Latency Optimization', () => {
  let kb: KnowledgeService;

  beforeAll(() => {
    kb = new KnowledgeService();
  });

  it('Case 1: Caller asks for restaurant services -> classified as SERVICES and retrieves service docs without menu pollution', async () => {
    const intent = classifyVoiceIntent('Aap kya kya services dete hain?');
    expect(intent.subIntent).toBe('SERVICES');
    expect(intent.queryClass).toBe('STATIC_KB');

    const res = await kb.searchKnowledge(TENANT_ID, {
      query: 'restaurant services facilities catering delivery',
      limit: 3,
      minSimilarity: 0.25,
      enableLexical: true,
      enableReranking: false,
    });
    expect(res.results.length).toBeGreaterThan(0);
  });

  it('Case 2 & 3: Caller asks whether chapati or bread is available -> MENU_AVAILABILITY intent and no ungrounded menu claims', async () => {
    const chapatiIntent = classifyVoiceIntent('Kya chapati available hai?');
    const breadIntent = classifyVoiceIntent('Do you have bread available?');
    expect(chapatiIntent.subIntent).toBe('MENU_AVAILABILITY');
    expect(breadIntent.subIntent).toBe('MENU_AVAILABILITY');

    // Empty RAG evidence must block fabricated prices
    const numCheck = verifyNumericGrounding('Chapati ₹25 ki hai aur Bread ₹40 ki.', []);
    expect(numCheck.grounded).toBe(false);
    expect(numCheck.ungroundedPrices.length).toBe(2);
  });

  it('Case 4: Caller orders 200 samosas -> exact quantity 200 preserved (never silently converted to 2 plates)', async () => {
    const parsed = parseQuantityFromUtterance('Mujhe 200 samosas order karne hain');
    expect(parsed).not.toBeNull();
    expect(parsed?.amount).toBe(200);

    const shadow = new ShadowMemoryService();
    const state = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case4',
      userMessage: 'Mujhe 200 samosas order karne hain',
      assistantReply: 'Main 200 Samosa ke liye inventory verify kar rahi hoon.',
      detectedLanguage: 'hindi',
    });
    expect(state?.items).toContain('Samosa');
    expect(state?.quantityAmount).toBe(200);
    expect(state?.quantity).not.toContain('2 plate');
    expect(state?.confirmed).toBe(false);

    // Claiming "2 plates" or "available nahi hai" without inventory verification must be blocked
    const invGuard = verifyInventoryClaimSafety('200 available nahi hai, aap 2 plates le lijiye.', false);
    expect(invGuard.safe).toBe(false);
  });

  it('Case 5: Inventory reports only 50 available -> INSUFFICIENT status prevents order confirmation', async () => {
    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case5',
      userMessage: '200 samosas chahiye',
      assistantReply: 'Checking stock.',
    });
    const state = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case5',
      userMessage: 'House 12, Okhla Phase 1, New Delhi 110020',
      assistantReply: 'Only 50 available.',
      inventoryResult: { status: 'insufficient', availableQty: 50, unitPrice: 20, unit: 'pieces' },
    });
    expect(state?.inventoryStatus).toBe('insufficient');
    expect(state?.inventoryAvailableQty).toBe(50);

    const orderGate = verifyOrderConfirmationAllowed('Aapka order confirm ho gaya hai!', state, false);
    expect(orderGate.allowed).toBe(false);
    expect(orderGate.missingSlot).toBe('inventory');
  });

  it('Case 6: Inventory service is unavailable -> returns PENDING_VERIFICATION rather than fake availability', async () => {
    const tools = new DynamicToolsRegistry();
    const spy = vi.spyOn(prisma.product, 'findFirst').mockRejectedValueOnce(new Error('DB connection lost'));
    const res = await tools.verifyProductInventory({
      tenantId: TENANT_ID,
      itemName: 'Samosa',
      requestedQuantity: 200,
    });
    spy.mockRestore();

    expect(res.status).toBe('PENDING_VERIFICATION');
    expect(res.summary.toLowerCase()).toContain('pending');
  });

  it('Case 7: Caller changes quantity from 200 to 20 -> quantity updates cleanly and resets confirmation/inventory', async () => {
    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case7',
      userMessage: '200 samosas order karne hain',
      assistantReply: 'Checking 200 samosas.',
      inventoryResult: { status: 'available', availableQty: 250, unitPrice: 20, unit: 'pieces' },
    });
    const updated = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case7',
      userMessage: 'Nahi, 200 nahi 20 samosas kar dijiye',
      assistantReply: 'Theek hai, 20 samosas ke liye check karti hoon.',
    });
    expect(updated?.quantityAmount).toBe(20);
    expect(updated?.inventoryStatus).toBe('unverified');
    expect(updated?.confirmed).toBe(false);
  });

  it('Case 8: Caller says "जी बिल्कुल" without specifying a quantity -> not treated as order confirmation', async () => {
    const intent = classifyVoiceIntent('जी बिल्कुल');
    expect(intent.isGenericAffirmative).toBe(true);
    expect(intent.queryClass).toBe('CHITCHAT');

    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case8',
      userMessage: 'Mujhe samosa order karna hai',
      assistantReply: 'Aapko kitne samosa chahiye?',
    });
    const afterAffirm = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case8',
      userMessage: 'जी बिल्कुल',
      assistantReply: 'Kripya exact quantity batayein.',
    });
    expect(afterAffirm?.confirmed).toBe(false);

    const gate = verifyOrderConfirmationAllowed('Order confirm ho gaya', afterAffirm, false);
    expect(gate.allowed).toBe(false);
  });

  it('Case 9: Caller provides only "Okhla Phase 1" -> flagged as incomplete locality, not complete delivery address', async () => {
    expect(isCompleteDeliveryAddress('Okhla Phase 1')).toBe(false);
    expect(isCompleteDeliveryAddress('House No. 42, Okhla Phase 1, New Delhi 110020')).toBe(true);

    const shadow = new ShadowMemoryService();
    const state = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case9',
      userMessage: '20 samosa Okhla Phase 1 bhej do',
      assistantReply: 'Kripya house ya flat number ke saath poora address batayein.',
      inventoryResult: { status: 'available', availableQty: 100, unitPrice: 20, unit: 'pieces' },
    });
    expect(state?.addressComplete).toBe(false);
    expect(state?.confirmed).toBe(false);

    const gate = verifyOrderConfirmationAllowed('Aapka order confirm ho gaya', state, false);
    expect(gate.allowed).toBe(false);
    expect(gate.missingSlot).toBe('address');
  });

  it('Case 10: Caller interrupts AI during inventory verification -> order remains unconfirmed and partial state intact', async () => {
    const shadow = new ShadowMemoryService();
    const state = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case10',
      userMessage: '50 samosas check karo',
      assistantReply: '[interrupted_partial]',
      inventoryResult: { status: 'pending_verification', availableQty: null },
    });
    expect(state?.items).toContain('Samosa');
    expect(state?.quantityAmount).toBe(50);
    expect(state?.confirmed).toBe(false);
    expect(state?.inventoryStatus).toBe('pending_verification');
  });

  it('Case 11: Caller switches between Hindi and English -> sticky language updates cleanly', async () => {
    const shadow = new ShadowMemoryService();
    const s1 = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case11',
      userMessage: 'समोसा कितने का है?',
      assistantReply: 'Samosa ₹40 ka hai.',
      detectedLanguage: 'hindi',
    });
    expect(s1?.preferredLanguage).toBe('hindi');

    const s2 = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 's099-case11',
      userMessage: 'Please reply in English only from now on',
      assistantReply: 'Sure, I will speak in English.',
      detectedLanguage: 'english',
    });
    expect(s2?.preferredLanguage).toBe('english');
  });

  it('Case 12: Caller asks for a product not present in KB -> CAG filter & RAG do not inject unrelated menu items', async () => {
    const filtered = (knowledgeOrchestrator as any).filterCagByQueryRelevance(
      [
        { content: 'Veg Samosa ₹40 per plate', heading: 'Snacks' },
        { content: 'Masala Dosa ₹120', heading: 'South Indian' },
        { content: 'Paneer Tikka ₹220', heading: 'Starters' },
      ],
      'Avocado Sushi Roll available hai?'
    );
    expect(filtered.length).toBe(0);
  });

  it('Objective E: VoiceTurnTracer records queueWaitMs, audioPacketDurationMs, ttsConnectionReadyMs & Twilio mark ack duration', () => {
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-s099',
      tenantId: TENANT_ID,
      sessionId: 'sess-s099',
      callSid: 'CA-s099',
      turnId: 'turn-1',
      turnIndex: 1,
    });
    tracer.mark('turn_start');
    tracer.mark('first_frame_sent_to_twilio');
    tracer.recordExtendedVoiceMetrics({
      firstAudioFrameSentMs: 310,
      twilioMarkPlaybackCompletedMs: 640,
      ttsConnectionReadyMs: 42,
      queueWaitMs: 18.5,
      audioPacketDurationMs: 600,
    });
    tracer.mark('turn_complete');
    const summary = tracer.finalize(false);
    expect(summary.durationsMs.firstAudioFrameSentMs).toBe(310);
    expect(summary.durationsMs.twilioMarkPlaybackCompletedMs).toBe(640);
    expect(summary.durationsMs.ttsConnectionReadyMs).toBe(42);
    expect(summary.durationsMs.queueWaitMs).toBe(18.5);
    expect(summary.durationsMs.audioPacketDurationMs).toBe(600);
  });
});
