import { describe, it, expect, vi } from 'vitest';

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

import { classifyVoiceIntent } from '../src/modules/ai-orchestrator/query-classifier';
import {
  isCompleteDeliveryAddress,
  ShadowMemoryService,
} from '../src/modules/ai-orchestrator/shadow-memory.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import {
  stripCitationsForTts,
  verifyInventoryClaimSafety,
  verifyNumericGrounding,
  verifyOrderConfirmationAllowed,
} from '../src/modules/ai-orchestrator/citation-validator';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { enforceFemaleHindiGrammar } from '../src/modules/voice/human-like-instructions';
import {
  computeIncompleteUtteranceDelay,
  isLikelyIncompleteUtterance,
  twilioStreamGateway,
} from '../src/modules/voice/twilio-stream.gateway';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { prisma } from '../src/config/database';

const TENANT_ID = 'staging-annapurna-demo';

describe('MASTER FIX SPRINT — p3.webm Voice AI Production Conversation Reliability (14 Scenarios)', () => {
  it('1. English greeting followed by English food question resolves English language (even after prior Hindi)', () => {
    const lang = (knowledgeOrchestrator as any).resolveTurnLanguage(
      'Okay, so I want to order food, so what type of food is available?',
      'hindi'
    );
    expect(lang).toBe('english');
  });

  it('2. Hindi services question classifies as SERVICES and resolves Hindi', () => {
    const intent = classifyVoiceIntent('जी मुझे आपकी सर्विसेज के बारे में जानना है');
    expect(intent.subIntent).toBe('SERVICES');
    const lang = (knowledgeOrchestrator as any).resolveTurnLanguage(
      'जी मुझे आपकी सर्विसेज के बारे में जानना है',
      'english'
    );
    expect(lang).toBe('hindi');
  });

  it('3. Male caller with Hindi responses uses gender-neutral caller address while preserving female AI self-reference', () => {
    const out = enforceFemaleHindiGrammar(
      'Main aapki madad kar sakta hoon. Aap delivery ya pickup chun sakti hain aur bata dengi kya chahengi?'
    );
    expect(out).toContain('kar sakti hoon');
    expect(out).toContain('chun sakte hain');
    expect(out).toContain('bata denge');
    expect(out).toContain('chahenge');
    expect(out).not.toContain('sakti hain');
    expect(out).not.toContain('chahengi');
    expect(out).not.toContain('bata dengi');
  });

  it('4. "I want samosa with chapati and bread. Are these available?" -> English, MENU_AVAILABILITY/NEW_ORDER, no fabricated prices', () => {
    const lang = (knowledgeOrchestrator as any).resolveTurnLanguage(
      'I want samosa with chapati and bread. Are these available?',
      'hindi'
    );
    expect(lang).toBe('english');
    const intent = classifyVoiceIntent('I want samosa with chapati and bread. Are these available?');
    expect(['NEW_ORDER', 'MENU_AVAILABILITY']).toContain(intent.subIntent);
    expect(verifyNumericGrounding('Chapati is ₹30 and Bread is ₹40.', []).grounded).toBe(false);
  });

  it('5. "What chicken items do you have?" -> English and standalone dish switch does not leak prior samosa query', () => {
    const lang = (knowledgeOrchestrator as any).resolveTurnLanguage(
      'What chicken items do you have?',
      'hindi'
    );
    expect(lang).toBe('english');
    const rewritten = (knowledgeOrchestrator as any).rewriteQueryWithHistory(
      'What chicken items do you have?',
      [{ role: 'user', content: 'I want 200 samosas' }]
    );
    expect(rewritten.toLowerCase()).not.toContain('200 samosas');
  });

  it('6 & 7. Ask chicken question while samosa order is pending, then return to samosa order with exact 200 preserved', async () => {
    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-67',
      userMessage: 'I want to order 200 samosas',
      assistantReply: 'Checking 200 samosas.',
    });
    const afterChicken = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-67',
      userMessage: 'What chicken items do you have?',
      assistantReply: 'Chicken Seekh Kebab is available.',
    });
    expect(afterChicken?.items).toContain('Samosa');
    expect(afterChicken?.quantityAmount).toBe(200);
    expect(afterChicken?.confirmed).toBe(false);

    const afterReturn = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-67',
      userMessage: 'Okay, back to my samosa order',
      assistantReply: 'Your 200 Samosa order is still active.',
    });
    expect(afterReturn?.items).toContain('Samosa');
    expect(afterReturn?.quantityAmount).toBe(200);
  });

  it('8 & 9. Request 200 samosas -> remains 200; correct 200 to 20 -> resolves to 20', async () => {
    const shadow = new ShadowMemoryService();
    const s200 = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-89',
      userMessage: 'Mujhe 200 samosas order karne hain',
      assistantReply: 'Checking 200 samosas.',
    });
    expect(s200?.quantityAmount).toBe(200);
    expect(verifyInventoryClaimSafety('2 plates le lijiye', false).safe).toBe(false);

    const s20 = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-89',
      userMessage: '200 nahi, 20 samosas kar do',
      assistantReply: 'Updated to 20 samosas.',
    });
    expect(s20?.quantityAmount).toBe(20);
    expect(s20?.confirmed).toBe(false);
  });

  it('10. Inventory service unavailable -> returns PENDING_VERIFICATION', async () => {
    const tools = new DynamicToolsRegistry();
    vi.spyOn(prisma.product, 'findFirst').mockRejectedValueOnce(new Error('DB offline'));
    const res = await tools.verifyProductInventory({
      tenantId: TENANT_ID,
      itemName: 'Samosa',
      requestedQuantity: 200,
    });
    expect(res.status).toBe('PENDING_VERIFICATION');
  });

  it('11. Caller gives only "Okhla Phase 1" -> rejected as incomplete address, confirmation blocked', async () => {
    expect(isCompleteDeliveryAddress('Okhla Phase 1')).toBe(false);
    const shadow = new ShadowMemoryService();
    const state = await shadow.updateShadowAsync({
      tenantId: TENANT_ID,
      sessionKey: 'mfs-11',
      userMessage: '20 samosas Okhla Phase 1',
      assistantReply: 'Please share complete house/flat number.',
      inventoryResult: { status: 'available', availableQty: 100, unitPrice: 20, unit: 'pieces' },
    });
    expect(state?.addressComplete).toBe(false);
    const gate = verifyOrderConfirmationAllowed('Order confirm ho gaya', state, false);
    expect(gate.allowed).toBe(false);
    expect(gate.missingSlot).toBe('address');
  });

  it('12. Caller interrupts assistant during TTS -> resetTurnStateOnInterrupt invalidates generationId & cancels active playback', () => {
    const sent: string[] = [];
    const fakeWs = {
      readyState: 1,
      send: (p: string) => sent.push(p),
    } as any;
    const session: any = {
      sessionId: 'sess-mfs-12',
      tenantId: TENANT_ID,
      streamSid: 'MZ-mfs-12',
      state: 'PLAYING_AUDIO',
      isAiSpeaking: true,
      isProcessingTurn: true,
      activeGenerationId: 'gen-old',
      history: [],
      confirmedSpokenText: [],
      turnCount: 1,
      confirmedMarksBySeq: new Map(),
      spokenChunksByMark: new Map(),
      lastMarkConfirmedSeq: -1,
    };
    const abortCtrl = new AbortController();
    session.turnAbortController = abortCtrl;

    (twilioStreamGateway as any).resetTurnStateOnInterrupt(session);
    expect(abortCtrl.signal.aborted).toBe(true);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.isProcessingTurn).toBe(false);
    expect(session.activeGenerationId).not.toBe('gen-old');

    // Old generation audio must be rejected
    (twilioStreamGateway as any).sendMulawFrames(fakeWs, session, Buffer.alloc(320, 0xff), 'gen-old');
    expect(sent.length).toBe(0);
    expect(session.staleAudioPacketCount).toBe(1);
  });

  it('13 & 14. Natural incomplete pause extends boundedly; short complete question does not extend', () => {
    expect(isLikelyIncompleteUtterance('I want to order samosa with chapati and')).toBe(true);
    const ext = computeIncompleteUtteranceDelay({
      transcript: 'I want to order samosa with chapati and',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);
    expect(ext.delayMs).toBeLessThanOrEqual(400);

    expect(isLikelyIncompleteUtterance('What items do you have?')).toBe(false);
    expect(isLikelyIncompleteUtterance('Are these available?')).toBe(false);
    expect(stripCitationsForTts('[ID:1] के अनुसार 20 समोसे उपलब्ध हैं।')).toBe('20 समोसे उपलब्ध हैं।');

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-mfs',
      tenantId: TENANT_ID,
      sessionId: 'sess-mfs',
      callSid: 'CA-mfs',
      turnId: 'turn-1',
      turnIndex: 1,
    });
    tracer.mark('stt_final');
    tracer.mark('turn_complete');
    const summary = tracer.finalize(false);
    expect(summary.durationsMs.turnTotalMs).not.toBeNull();
  });
});
