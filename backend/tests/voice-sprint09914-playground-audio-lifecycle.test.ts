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
import {
  PlaygroundTurnManager,
  computePlaygroundSilenceTimeoutMs,
} from '../../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/app/voice/playground/audioLifecycle';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

const TENANT_A = 'staging-s09914-tenant-a';
const TENANT_B = 'staging-s09914-tenant-b';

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

describe('Sprint 09.9.14 — Frontend Audio Capture, Continuation Buffering & Turn Management', () => {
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
      create: { id: TENANT_A, name: 'Sprint 09.9.14 Tenant A', slug: 's09914-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.14 Tenant B', slug: 's09914-tenant-b' },
    });

    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-09914' } },
      update: { isActive: true },
      create: { tenantId: TENANT_A, name: 'Main Kitchen 09914', code: 'WH-09914', isDefault: true, isActive: true },
    });
    whId = wh.id;

    const samosa = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'SAM-09914' } },
      update: { price: 20, stockQuantity: 40, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Samosa', sku: 'SAM-09914', unit: 'pieces', price: 20, stockQuantity: 40, inventoryTracked: true, isActive: true },
    });
    prodSamosaId = samosa.id;

    const tea = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'TEA-09914' } },
      update: { price: 15, stockQuantity: 25, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Tea', sku: 'TEA-09914', unit: 'cups', price: 15, stockQuantity: 25, inventoryTracked: true, isActive: true },
    });
    prodTeaId = tea.id;

    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
      update: { quantity: 40, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodSamosaId, quantity: 40, reservedQuantity: 0 },
    });
    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodTeaId } },
      update: { quantity: 25, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodTeaId, quantity: 25, reservedQuantity: 0 },
    });
  });

  afterAll(async () => {
    if (pgAvailable) {
      await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.order.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
    }
  });

  it('1, 2, 5, 6, 7, 9. Endpointing >450ms pause, continuation buffering, duplicate suppression, tiny fragments & disconnect cleanup', () => {
    // 1. 450ms cognitive pause no longer terminates recording (base 650ms, incomplete clause extends <= 1200ms)
    const baseCfg = computePlaygroundSilenceTimeoutMs();
    expect(baseCfg.timeoutMs).toBeGreaterThan(450);

    const extCfg = computePlaygroundSilenceTimeoutMs({ partialTranscript: 'I want to order' });
    expect(extCfg.extended).toBe(true);
    expect(extCfg.timeoutMs).toBeLessThanOrEqual(1200);

    // 2 & 5. Caller continues while agent request is in flight -> buffered safely, never discarded
    const mgr = new PlaygroundTurnManager();
    const d1 = mgr.handleCallerTranscript('I want to order');
    expect(d1.action).toBe('dispatch');
    if (d1.action !== 'dispatch') return;

    const d2 = mgr.handleCallerTranscript('pizza and burger');
    expect(d2.action).toBe('queued_continuation');
    expect(mgr.diagnostics.some((e) => e.type === 'audio_chunk_flushed')).toBe(true);

    // 7. Duplicate STT submission within window is ignored
    const dup = mgr.handleCallerTranscript('I want to order');
    expect(dup.action).toBe('ignored');
    expect(mgr.diagnostics.some((e) => e.type === 'audio_discarded')).toBe(true);

    // 6. Empty/tiny fragment is ignored safely
    const tiny = mgr.handleCallerTranscript('   ');
    expect(tiny.action).toBe('ignored');

    // Finishing first turn returns queued continuation
    const done1 = mgr.finishAgentTurn(d1.requestSeq);
    expect(done1.nextQueuedTranscript).toBe('pizza and burger');

    // 9. Disconnect cleanup aborts active controller and resets state
    const d3 = mgr.handleCallerTranscript('2 Samosa');
    expect(d3.action).toBe('dispatch');
    if (d3.action === 'dispatch') {
      expect(d3.signal.aborted).toBe(false);
      mgr.resetOnDisconnect();
      expect(d3.signal.aborted).toBe(true);
      expect(mgr.isWaitingForAgent).toBe(false);
    }
  });

  it('3, 4. Barge-in during agent speech cancels stale response AbortSignal and dispatches new turn', () => {
    const mgr = new PlaygroundTurnManager();
    const d1 = mgr.handleCallerTranscript('Tell me about your menu');
    expect(d1.action).toBe('dispatch');
    if (d1.action !== 'dispatch') return;

    mgr.isAgentSpeaking = true;
    const d2 = mgr.handleCallerTranscript('Stop, I want 2 Samosa');
    expect(d1.signal.aborted).toBe(true);
    expect(d2.action).toBe('dispatch');
    expect(mgr.diagnostics.some((e) => e.type === 'caller_interrupted_assistant')).toBe(true);
    expect(mgr.diagnostics.some((e) => e.type === 'agent_response_cancelled')).toBe(true);
  });

  it('8, 10, 11, 12 & Phase 6 (Simulated Raj.webm Pipeline): Continuation + pre-LLM noise block + English preservation + multi-item PG order & tenant isolation', async () => {
    expect(pgAvailable).toBe(true);
    const mgr = new PlaygroundTurnManager();
    const sessionId = `sess-09914-sim-${Date.now()}`;

    const mockLlm: LlmChatAdapter = {
      async generateChatReply(_msg, _hist, opts) {
        const sys = opts?.systemPrompt || '';
        const ord = sys.match(/(ORD-[A-Z0-9-]+)/i);
        if (sys.includes('order_create') && ord) {
          return { reply: `Your order ${ord[1]} is confirmed!`, llmMs: 3, model: 'mock-local-llm' };
        }
        return { reply: 'We have Samosa and Tea available. Please confirm your order.', llmMs: 3, model: 'mock-local-llm' };
      },
    };
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    // Simulated Raj.webm turn 1: "ആ." blocked pre-LLM
    const noiseRes = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'ആ.',
      stripCitationsForSpeech: true,
    });
    expect(noiseRes.model).toBe('guardrail-input-policy');
    expect(noiseRes.spokenReply).not.toMatch(/[\u0D00-\u0D7F]/);

    // Simulated Raj.webm turn 2: Caller says "Order 2 Samosa" -> pauses -> continues "and 1 Tea for pickup"
    const t1 = mgr.handleCallerTranscript('Order 2 Samosa');
    expect(t1.action).toBe('dispatch');
    const t2 = mgr.handleCallerTranscript('and 1 Tea for pickup');
    expect(t2.action).toBe('queued_continuation');
    if (t1.action === 'dispatch') {
      const done = mgr.finishAgentTurn(t1.requestSeq);
      const combinedQuery = `Order 2 Samosa ${done.nextQueuedTranscript}`;
      await orchestrator.respond({
        tenantId: TENANT_A,
        sessionId,
        channel: 'PLAYGROUND',
        query: combinedQuery,
        stripCitationsForSpeech: true,
      });
    }

    const confirmRes = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const st = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st?.cart).toHaveLength(2);
    expect(st?.orderStatus).toBe('committed');
    expect(confirmRes.spokenReply).toContain(st!.orderNumber!);

    // 8. Duplicate order prevention
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'PLAYGROUND',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(1);

    // 12. Tenant isolation
    expect(await shadowMemoryService.getState(TENANT_B, sessionId)).toBeNull();
  });
});
