import { describe, it, expect, vi, beforeEach } from 'vitest';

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

import {
  ShadowMemoryService,
  extractIndianPincode,
  isAssistantRequestingAddress,
  isCallerAddressIntentChange,
  parseDeliveryAddressDraft,
} from '../src/modules/ai-orchestrator/shadow-memory.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

describe('Sprint 09.9.20 — Deterministic Delivery Address Slot Capture', () => {
  let mem: ShadowMemoryService;

  beforeEach(() => {
    mem = new ShadowMemoryService();
    vi.restoreAllMocks();
  });

  it('1. Sets awaitingSlot=deliveryAddress only on explicit address prompt, then captures Okhla Phase 1, 110020', async () => {
    // Arbitrary historical mention must NOT trigger awaitingSlot
    expect(isAssistantRequestingAddress('Aapka previous order update ho gaya hai.')).toBe(false);
    expect(
      isAssistantRequestingAddress('Kya aap delivery ke liye apna address bata denge?')
    ).toBe(true);

    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-1',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-2'
    );
    const pending = await mem.getState('tenant-1', 'sess-1');
    expect(pending?.awaitingSlot).toBe('deliveryAddress');

    const res = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-1',
      rawUtterance: 'Okhla Phase 1, 110020',
    });
    expect(res?.intentChanged).toBe(false);
    expect(res?.draft.captured).toBe(true);
    expect(res?.state.address).toContain('Okhla Phase 1');
  });

  it('2. Pre-RAG routing captures address before RAG lookup and skips KB search', async () => {
    const cagSpy = vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue([]);
    const sessionKey = `sess-rag-skip-${Date.now()}`;
    await shadowMemoryService.recordAssistantTurn(
      'tenant-rag-test',
      sessionKey,
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-3'
    );

    const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 'tenant-rag-test',
      sessionId: sessionKey,
      agentName: 'Neha',
      query: 'Okhla Phase 1, 110020',
      channel: 'VOICE',
      history: [
        { role: 'assistant', content: 'Kya aap delivery ke liye apna address bata denge?' },
      ],
    });

    expect(cagSpy).not.toHaveBeenCalled();
    expect(ctx.retrievalMs).toBe(0);
    expect(ctx.dynamicToolsMs).toBe(0);
    expect(ctx.systemPrompt).toContain('<slot_capture slot="deliveryAddress" status="partial">');
    expect(ctx.systemPrompt).toContain('pincode=110020');
    expect(ctx.systemPrompt).toContain('NEVER say "address nahi mila"');

    await shadowMemoryService.clearSession('tenant-rag-test', sessionKey);
  });

  it('3. Locality and pincode are retained separately with serviceabilityVerified=false', () => {
    const draft = parseDeliveryAddressDraft('Okhla Phase 1, 110020');
    expect(draft.captured).toBe(true);
    expect(draft.locality).toContain('Okhla Phase 1');
    expect(draft.pincode).toBe('110020');
    expect(draft.complete).toBe(false); // Pincode alone does NOT complete delivery address
    expect(draft.serviceabilityVerified).toBe(false);
  });

  it('4. Incomplete address keeps awaitingSlot=deliveryAddress and requests missing house/street details', async () => {
    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-inc',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    const res = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-inc',
      rawUtterance: 'Okhla Phase 1, 110020',
    });
    expect(res?.draft.complete).toBe(false);
    expect(res?.state.awaitingSlot).toBe('deliveryAddress');
  });

  it('5. Additional address details merge with previously captured locality and pincode', async () => {
    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-merge',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-merge',
      rawUtterance: 'Okhla Phase 1, 110020',
    });

    const merged = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-merge',
      rawUtterance: 'House No 14, Street 2',
    });
    expect(merged?.draft.locality).toContain('Okhla Phase 1');
    expect(merged?.draft.pincode).toBe('110020');
    expect(merged?.draft.houseNumber).toMatch(/House No 14/i);
    expect(merged?.draft.street).toMatch(/Street 2/i);
    expect(merged?.draft.complete).toBe(true);
    expect(merged?.state.addressComplete).toBe(true);
    expect(merged?.state.awaitingSlot).toBeNull();
  });

  it('6. Devanagari pincode normalizes accurately to 110020', () => {
    const draft = parseDeliveryAddressDraft('Okhla Phase 1, ११००२०');
    expect(draft.pincode).toBe('110020');
    expect(draft.pincodeUncertain).toBe(false);
  });

  it('7. Spoken Hindi pincode "gyarah double zero bees" converts to 110020', () => {
    const pin = extractIndianPincode('Okhla Phase 1, gyarah double zero bees');
    expect(pin.pincode).toBe('110020');
    expect(pin.uncertain).toBe(false);
  });

  it('8. Ambiguous or incomplete spoken pincode sets pincodeUncertain=true for caller confirmation', () => {
    const shortPin = extractIndianPincode('Okhla Phase 1, pin ek do teen');
    expect(shortPin.pincode).toBeNull();
    expect(shortPin.uncertain).toBe(true);

    const lakhPin = extractIndianPincode('Okhla Phase 1, gyarah lakh bees');
    expect(lakhPin.pincode).toBeNull();
    expect(lakhPin.uncertain).toBe(true);
  });

  it('9. Caller changing intent while address slot is pending clears awaitingSlot without storing intent as address', async () => {
    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-intent',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    expect(isCallerAddressIntentChange('Nahi pehle menu dikhao, price kya hai?')).toBe(true);

    const res = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-intent',
      rawUtterance: 'Cancel order, mujhe menu dikhao',
    });
    expect(res?.intentChanged).toBe(true);
    expect(res?.state.awaitingSlot).toBeNull();
    expect(res?.state.address).toBeNull();
  });

  it('10. Completed address clears awaitingSlot so subsequent turns do not re-prompt for address', async () => {
    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-done',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    const done = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-done',
      rawUtterance: 'House No 22, Okhla Phase 1, 110020',
    });
    expect(done?.state.addressComplete).toBe(true);
    expect(done?.state.awaitingSlot).toBeNull();

    // Non-address follow-up does not reactivate awaitingSlot
    await mem.recordAssistantTurn('tenant-1', 'sess-done', 'Kya main order confirm kar doon?', 'turn-2');
    const after = await mem.getState('tenant-1', 'sess-done');
    expect(after?.awaitingSlot).toBeNull();
  });

  it('11. Cross-tenant address isolation keeps Tenant A and Tenant B completely separate', async () => {
    await mem.recordAssistantTurn(
      'tenant-A',
      'shared-sess',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    await mem.captureAddressSlotTurn({
      tenantId: 'tenant-A',
      sessionKey: 'shared-sess',
      rawUtterance: 'House No 10, Okhla Phase 1, 110020',
    });

    const tenantA = await mem.getState('tenant-A', 'shared-sess');
    const tenantB = await mem.getState('tenant-B', 'shared-sess');
    expect(tenantA?.address).toContain('Okhla Phase 1');
    expect(tenantB).toBeNull();
  });

  it('12. Address draft persists across conversation turns in ShadowMemoryService', async () => {
    await mem.recordAssistantTurn(
      'tenant-1',
      'sess-persist',
      'Kya aap delivery ke liye apna address bata denge?',
      'turn-1'
    );
    await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-persist',
      rawUtterance: 'Okhla Phase 1, 110020',
    });

    const loaded = await mem.getState('tenant-1', 'sess-persist');
    expect(loaded?.addressDraft?.locality).toContain('Okhla Phase 1');
    expect(loaded?.addressDraft?.pincode).toBe('110020');
  });

  it('13. Capturing a full address never auto-commits or confirms an order without explicit confirmation', async () => {
    const res = await mem.captureAddressSlotTurn({
      tenantId: 'tenant-1',
      sessionKey: 'sess-order-gate',
      rawUtterance: 'House No 5, Okhla Phase 1, 110020',
    });
    expect(res?.state.addressComplete).toBe(true);
    expect(res?.state.confirmed).toBe(false);
    expect(res?.state.orderStatus).not.toBe('committed');
  });

  it('14. Pincode alone does not mark addressComplete=true', () => {
    const pinOnly = parseDeliveryAddressDraft('110020');
    expect(pinOnly.pincode).toBe('110020');
    expect(pinOnly.captured).toBe(true);
    expect(pinOnly.complete).toBe(false);
  });

  it('15. Isolated VR-STG-004 check resolves trusted PUBLIC_URL and falls back to localhost when ngrok API is mocked offline', async () => {
    const { VoiceAgentController } = await import('../src/modules/voice/agent.controller');
    const controller = new VoiceAgentController();
    const origPublicUrl = process.env.PUBLIC_URL;
    const origWebhookUrl = process.env.TWILIO_WEBHOOK_URL;
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('mocked offline 4040'); }));
    try {
      process.env.PUBLIC_URL = 'https://staging.converiqo.tech';
      delete process.env.TWILIO_WEBHOOK_URL;
      const trusted = await (controller as any).resolvePublicBaseUrl({
        headers: { host: 'evil.attacker.example', 'x-forwarded-host': 'evil.attacker.example' },
      });
      expect(trusted).toBe('https://staging.converiqo.tech');

      delete process.env.PUBLIC_URL;
      const localUrl = await (controller as any).resolvePublicBaseUrl({
        headers: { host: 'localhost:8000' },
      });
      expect(localUrl).toBe('http://localhost:8000');
    } finally {
      vi.unstubAllGlobals();
      if (origPublicUrl === undefined) delete process.env.PUBLIC_URL;
      else process.env.PUBLIC_URL = origPublicUrl;
      if (origWebhookUrl === undefined) delete process.env.TWILIO_WEBHOOK_URL;
      else process.env.TWILIO_WEBHOOK_URL = origWebhookUrl;
    }
  });
});
