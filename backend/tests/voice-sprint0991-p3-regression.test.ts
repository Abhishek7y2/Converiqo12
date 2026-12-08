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

import {
  computeIncompleteUtteranceDelay,
  isLikelyIncompleteUtterance,
} from '../src/modules/voice/twilio-stream.gateway';
import { ShadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import {
  stripCitationsForTts,
  verifyInventoryClaimSafety,
  verifyOrderConfirmationAllowed,
} from '../src/modules/ai-orchestrator/citation-validator';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { prisma } from '../src/config/database';

const TENANT_ID = 'staging-annapurna-demo';

describe('Sprint 09.9.1 — p3.webm Regression & Conversational Continuity Audit', () => {
  describe('A. Endpointing tests (no false positives on complete sentences, catches real cut-offs)', () => {
    it('does not flag complete English/Hindi/Hinglish sentences (with or without punctuation)', () => {
      expect(isLikelyIncompleteUtterance('Are these available?')).toBe(false);
      expect(isLikelyIncompleteUtterance('Are these available')).toBe(false);
      expect(isLikelyIncompleteUtterance('Are these items available for delivery?')).toBe(false);
      expect(isLikelyIncompleteUtterance('Are these items available for delivery')).toBe(false);
      expect(isLikelyIncompleteUtterance('I want to order samosa.')).toBe(false);
      expect(isLikelyIncompleteUtterance('I want to order samosa')).toBe(false);
      expect(isLikelyIncompleteUtterance('I need 200 samosas.')).toBe(false);
      expect(isLikelyIncompleteUtterance('What items do you have?')).toBe(false);
      expect(isLikelyIncompleteUtterance('What items do you have')).toBe(false);
      expect(isLikelyIncompleteUtterance('So chicken mein aapke paas kya-kya items hain?')).toBe(false);
      expect(isLikelyIncompleteUtterance('I want that item')).toBe(false);
      expect(isLikelyIncompleteUtterance('Give me these')).toBe(false);
      expect(isLikelyIncompleteUtterance('Yes I want')).toBe(false);
      expect(isLikelyIncompleteUtterance('Haan ji')).toBe(false);
    });

    it('extends endpointing for real incomplete clauses and caps delay cleanly', () => {
      expect(isLikelyIncompleteUtterance('I want to order samosa with chapati and')).toBe(true);
      expect(isLikelyIncompleteUtterance('So chicken mein aapke paas kya-kya items')).toBe(true);
      expect(isLikelyIncompleteUtterance('Are these')).toBe(true);
      expect(isLikelyIncompleteUtterance('Mujhe')).toBe(true);
      expect(isLikelyIncompleteUtterance('I want to')).toBe(true);

      const ext1 = computeIncompleteUtteranceDelay({
        transcript: 'So chicken mein aapke paas kya-kya items',
        speechFinal: false,
        extensionCount: 0,
        elapsedMs: 0,
      });
      expect(ext1.shouldExtend).toBe(true);
      expect(ext1.delayMs).toBeLessThanOrEqual(400);

      const extMax = computeIncompleteUtteranceDelay({
        transcript: 'So chicken mein aapke paas kya-kya items',
        speechFinal: false,
        extensionCount: 2,
        elapsedMs: 500,
      });
      expect(extMax.shouldExtend).toBe(false);
      expect(extMax.delayMs).toBe(0);
    });
  });

  describe('B. Conversation continuity (information-seeking turn must not erase order state)', () => {
    it('preserves samosa order + exact 200 quantity across a chicken menu inquiry turn', async () => {
      const shadow = new ShadowMemoryService();
      const s1 = await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-cont-1',
        userMessage: 'I want to order 200 samosas',
        assistantReply: 'Sure, checking 200 samosas.',
      });
      expect(s1?.intent).toBe('ORDER');
      expect(s1?.items).toContain('Samosa');
      expect(s1?.quantityAmount).toBe(200);

      // Turn 2: standalone chicken inquiry must NOT leak "200 samosas" into query rewrite
      const rewrittenChicken = (knowledgeOrchestrator as any).rewriteQueryWithHistory(
        'What chicken items are available?',
        [{ role: 'user', content: 'I want to order 200 samosas' }]
      );
      expect(rewrittenChicken.toLowerCase()).not.toContain('200 samosas');

      const s2 = await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-cont-1',
        userMessage: 'So chicken mein aapke paas kya-kya items hain?',
        assistantReply: 'Chicken Samosa aur Chicken Seekh Kebab available hain.',
      });
      // Exact samosa quantity 200 is preserved and unmutated
      expect(s2?.intent).toBe('ORDER');
      expect(s2?.items).toContain('Samosa');
      expect(s2?.quantityAmount).toBe(200);
      expect(s2?.confirmed).toBe(false);
    });
  });

  describe('C. Citation cleanup (no dangling connectors or altered meaning)', () => {
    it('strips all citation patterns cleanly across Hindi, English, and mixed responses', () => {
      expect(stripCitationsForTts('[ID:1] के अनुसार दो प्लेट समोसा उपलब्ध है।')).toBe(
        'दो प्लेट समोसा उपलब्ध है।'
      );
      expect(stripCitationsForTts('[ID:2] according to the menu, Samosa is ₹40.')).toBe(
        'Samosa is ₹40.'
      );
      expect(stripCitationsForTts('According to [ID:2], Samosa is ₹40.')).toBe('Samosa is ₹40.');
      expect(
        stripCitationsForTts('Samosa ₹40 [ID:1] और Chicken Seekh Kebab ₹220 [ID:2] है।')
      ).toBe('Samosa ₹40 और Chicken Seekh Kebab ₹220 है।');
      expect(stripCitationsForTts('[ID:1] Hello [ID:2]')).toBe('Hello');
      expect(stripCitationsForTts('')).toBe('');
      expect(stripCitationsForTts('Plain response without citations.')).toBe(
        'Plain response without citations.'
      );
    });
  });

  describe('D. Quantity and inventory safety', () => {
    it('enforces 200 -> 200, "200 nahi, 20" -> 20, verified-only claims, and confirmation gating', async () => {
      const shadow = new ShadowMemoryService();
      const s1 = await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-qty-1',
        userMessage: 'Mujhe 200 samosas chahiye',
        assistantReply: 'Checking 200 samosas.',
      });
      expect(s1?.quantityAmount).toBe(200);

      const s2 = await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-qty-1',
        userMessage: '200 nahi, 20 samosas kar do',
        assistantReply: 'Checking 20 samosas.',
      });
      expect(s2?.quantityAmount).toBe(20);
      expect(s2?.confirmed).toBe(false);

      expect(verifyInventoryClaimSafety('200 available nahi hai', false).safe).toBe(false);

      const tools = new DynamicToolsRegistry();
      vi.spyOn(prisma.product, 'findFirst').mockResolvedValueOnce({
        id: 'prod-1',
        name: 'Samosa',
        unit: 'pieces',
        price: 20,
        inventoryTracked: true,
        stockQuantity: 50,
        warehouseStocks: [{ quantity: 50, reservedQuantity: 0 }],
      } as any);
      const stockRes = await tools.verifyProductInventory({
        tenantId: TENANT_ID,
        itemName: 'Samosa',
        requestedQuantity: 200,
      });
      expect(stockRes.status).toBe('INSUFFICIENT');
      expect(stockRes.availableQty).toBe(50);

      vi.spyOn(prisma.product, 'findFirst').mockRejectedValueOnce(new Error('DB offline'));
      const pendingRes = await tools.verifyProductInventory({
        tenantId: TENANT_ID,
        itemName: 'Samosa',
        requestedQuantity: 20,
      });
      expect(pendingRes.status).toBe('PENDING_VERIFICATION');

      const gate = verifyOrderConfirmationAllowed('Aapka order confirm ho gaya', s2, false);
      expect(gate.allowed).toBe(false);
    });
  });

  describe('E. p3.webm transcript replay fixture check (simulated replay, non-PSTN)', () => {
    it('replays p3.webm turns and prevents premature confirmation + broken citation output', async () => {
      const shadow = new ShadowMemoryService();
      await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-p3-replay',
        userMessage: 'Aapke services ke baare mein jaanna hai',
        assistantReply: 'Hum delivery aur pickup dono dete hain.',
      });
      await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-p3-replay',
        userMessage: 'I want to order samosa with chapati and bread',
        assistantReply: 'Checking availability.',
      });
      await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-p3-replay',
        userMessage: 'जी बिल्कुल',
        assistantReply: 'Kripya quantity batayein.',
      });
      const finalState = await shadow.updateShadowAsync({
        tenantId: TENANT_ID,
        sessionKey: 's0991-p3-replay',
        userMessage: 'Mujhe abhi 200 samose chahiye Okhla Phase 1',
        assistantReply: stripCitationsForTts('[ID:1] के अनुसार 200 Samosa ke liye inventory verify kar rahi hoon.'),
      });
      expect(finalState?.quantityAmount).toBe(200);
      expect(finalState?.addressComplete).toBe(false);
      expect(finalState?.confirmed).toBe(false);
    });
  });
});
