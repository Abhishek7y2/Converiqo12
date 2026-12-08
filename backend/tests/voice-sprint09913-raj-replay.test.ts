import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
  process.env.APP_ENV = 'test';
});

import net from 'net';
import { prisma } from '../src/config/database';
import { guardrailService } from '../src/modules/guardrails/guardrail.service';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { sanitizeTtsOutputOrFallback } from '../src/modules/ai-orchestrator/citation-validator';
import {
  computeIncompleteUtteranceDelay,
  isLikelyIncompleteUtterance,
} from '../src/modules/voice/twilio-stream.gateway';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';

const TENANT_A = 'staging-s09913-tenant-a';

async function isTcpOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(1000);
    sock.once('connect', () => {
      sock.destroy();
      resolve(true);
    });
    sock.once('error', () => resolve(false));
    sock.once('timeout', () => {
      sock.destroy();
      resolve(false);
    });
    sock.connect(port, host);
  });
}

describe('Sprint 09.9.13 — Raj.webm Replay & End-to-End Voice Acceptance', () => {
  let pgAvailable = false;
  let whId = '';
  let prodSamosaId = '';
  let prodTeaId = '';

  beforeAll(async () => {
    pgAvailable = await isTcpOpen('127.0.0.1', 5435);
    if (!pgAvailable) return;

    await prisma.tenant.upsert({
      where: { id: TENANT_A },
      update: {},
      create: { id: TENANT_A, name: 'Sprint 09.9.13 Tenant A', slug: 's09913-tenant-a' },
    });

    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-09913' } },
      update: { isActive: true },
      create: { tenantId: TENANT_A, name: 'Main Kitchen 09913', code: 'WH-09913', isDefault: true, isActive: true },
    });
    whId = wh.id;

    const samosa = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'SAM-09913' } },
      update: { price: 20, stockQuantity: 50, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Samosa', sku: 'SAM-09913', unit: 'pieces', price: 20, stockQuantity: 50, inventoryTracked: true, isActive: true },
    });
    prodSamosaId = samosa.id;

    const tea = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'TEA-09913' } },
      update: { price: 15, stockQuantity: 30, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Tea', sku: 'TEA-09913', unit: 'cups', price: 15, stockQuantity: 30, inventoryTracked: true, isActive: true },
    });
    prodTeaId = tea.id;

    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
      update: { quantity: 50, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodSamosaId, quantity: 50, reservedQuantity: 0 },
    });
    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodTeaId } },
      update: { quantity: 30, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodTeaId, quantity: 30, reservedQuantity: 0 },
    });
  });

  afterAll(async () => {
    if (pgAvailable) {
      await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.order.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
    }
  });

  it('Phase 5: Replays Raj.webm turns end-to-end (0 wrong-language responses, 0 Malayalam drift, order intent preserved)', async () => {
    expect(pgAvailable).toBe(true);
    const sessionId = `sess-raj-replay-${Date.now()}`;
    let wrongLanguageCount = 0;

    const mockLlm: LlmChatAdapter = {
      async generateChatReply(userMessage, _history, opts) {
        const sys = opts?.systemPrompt || '';
        const isEnglishLock = sys.includes('LANGUAGE LOCK (ENGLISH)');
        const ord = sys.match(/(ORD-[A-Z0-9-]+)/i);
        if (sys.includes('order_create') && ord) {
          return { reply: `Your order ${ord[1]} is confirmed!`, llmMs: 4, model: 'mock-local-llm' };
        }
        if (/pizza|burger|veg food/i.test(userMessage)) {
          if (!isEnglishLock) wrongLanguageCount++;
          return {
            reply: 'We currently have Samosa and Tea available. Would you like to order those?',
            llmMs: 4,
            model: 'mock-local-llm',
          };
        }
        if (sys.includes('Cart Summary:')) {
          return {
            reply: 'Summary: 2 pieces Samosa and 1 cup Tea for pickup. Please confirm your order.',
            llmMs: 4,
            model: 'mock-local-llm',
          };
        }
        return { reply: 'How can I help you today?', llmMs: 4, model: 'mock-local-llm' };
      },
    };

    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-raj-replay',
      tenantId: TENANT_A,
      sessionId,
      callSid: 'PLAYGROUND-RAJ',
      turnId: 'turn-1',
      turnIndex: 1,
    });

    // Turn 1 (Raj.webm 0:06): "ആ." single-char Malayalam STT noise -> blocked pre-LLM
    const r1 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'ആ.',
      stripCitationsForSpeech: true,
    });
    expect(r1.model).toBe('guardrail-input-policy');
    expect(r1.spokenReply).not.toMatch(/[\u0D00-\u0D7F]/);

    // Turn 2 (Raj.webm 0:18 / 00:51): Incomplete pause after "I want to order" extends boundedly
    expect(isLikelyIncompleteUtterance('I want to order')).toBe(true);
    expect(
      computeIncompleteUtteranceDelay({
        transcript: 'I want to order',
        speechFinal: false,
        extensionCount: 0,
        elapsedMs: 0,
      }).shouldExtend
    ).toBe(true);

    // Full spoken phrase preserved: "Okay, I want to order pizza and burger, so is this available?"
    const r2 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Okay, I want to order pizza and burger, so is this available?',
      stripCitationsForSpeech: true,
    });
    expect(r2.spokenReply).toMatch(/Samosa|Tea|available/i);
    expect(r2.spokenReply).not.toMatch(/[\u0D00-\u0D7F]/);

    // Turn 3 (Raj.webm 0:30 / 01:12): "Yes, actually I want to order veg food" -> English preserved
    const r3 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Yes, actually I want to order veg food',
      stripCitationsForSpeech: true,
    });
    expect(r3.spokenReply).not.toMatch(/[\u0D00-\u0D7F]/);
    expect(wrongLanguageCount).toBe(0);

    // Turn 4 & 5: Multi-item order -> explicit confirmation -> PG commit
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Order 2 Samosa and 1 Tea for pickup',
      stripCitationsForSpeech: true,
    });
    const r5 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const finalState = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(finalState?.orderStatus).toBe('committed');
    expect(finalState?.orderNumber).toBeTruthy();
    expect(r5.spokenReply).toContain(finalState!.orderNumber!);

    tracer.setProviders({ stt: 'mock-stt', llm: 'mock-local-llm', tts: 'mock-tts' });
    tracer.mark('llm_request_sent', 10);
    tracer.mark('llm_first_token', 14);
    tracer.mark('tts_request_sent', 15);
    tracer.mark('tts_first_byte', 25);
    const trace = tracer.finalize(false);
    expect(trace?.durationsMs.llmTtftMs).toBe(4);
    expect(trace?.durationsMs.ttsFirstByteMs).toBe(10);
  });

  it('Phase 4: Legitimate short regional utterances, mixed-script products, Hindi/English switches & TTS mismatch fallback', () => {
    // 2. Legitimate short regional utterances preserved when >= 3 chars or approved language
    expect(sanitizeTtsOutputOrFallback('ക്ഷമിക്കണം, എനിക്ക് സഹായിക്കാം.', 'hindi', 'malayalam')).toMatch(/[\u0D00-\u0D7F]/);
    expect(sanitizeTtsOutputOrFallback('வணக்கம், நான் உதவ முடியும்.', 'hindi', 'tamil')).toMatch(/[\u0B80-\u0BFF]/);

    // 1. Malayalam 1-char noise blocked pre-LLM, while Hindi "जी" / "हाँ" & English "Yes" / "No" pass
    expect(guardrailService.evaluateUserInput('ആ.', { channel: 'PLAYGROUND' }).allowed).toBe(false);
    expect(guardrailService.evaluateUserInput('Yes', { channel: 'PLAYGROUND' }).allowed).toBe(true);
    expect(guardrailService.evaluateUserInput('No', { channel: 'PLAYGROUND' }).allowed).toBe(true);
    expect(guardrailService.evaluateUserInput('जी', { channel: 'PLAYGROUND' }).allowed).toBe(true);

    // 9. Mixed-script product names & 10. TTS mismatch fallback
    const mixed = sanitizeTtsOutputOrFallback('Ji, 2 Masala Dosa aur 1 समोसा confirm ho gaya (#ORD-1009, ₹120).', 'hindi');
    expect(mixed).toContain('Masala Dosa');
    expect(mixed).toContain('#ORD-1009');
    expect(mixed).toContain('₹120');

    const mismatch = sanitizeTtsOutputOrFallback('ക്ഷമിക്കണം ji', 'english');
    expect(mismatch).not.toMatch(/[\u0D00-\u0D7F]/);
  });
});
