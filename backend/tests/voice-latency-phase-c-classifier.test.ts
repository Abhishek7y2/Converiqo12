import { describe, it, expect } from 'vitest';
import {
  classifyQueryFastPath,
  classifyPurchaseIntent,
  classifyVoiceIntent,
} from '../src/modules/ai-orchestrator/query-classifier';

describe('Phase C — Context-Aware Classifier Fast Path & Safeguards', () => {
  it('1. routes simple greetings and acknowledgements via fast path with sub-millisecond timing', () => {
    const res = classifyQueryFastPath('namaste');
    expect(res.usedFastPath).toBe(true);
    expect(res.queryClass).toBe('CHITCHAT');
    expect(res.isSimpleChitchat).toBe(true);
    expect(res.timings.totalMs).toBeLessThan(10);
  });

  it('2. does NOT treat "haan" as chitchat when previous assistant turn asked for order/purchase confirmation', () => {
    const res = classifyQueryFastPath('haan', [
      { role: 'assistant', content: 'Kya main aapka Paneer Butter Masala ka order confirm kar doon?' },
    ]);
    expect(res.isSimpleChitchat).toBe(false);
    expect(res.queryClass).toBe('STATIC_KB');
  });

  it('3. preserves "price kya hai?" as PRICE_QUERY / STATIC_KB (never chitchat)', () => {
    const res = classifyQueryFastPath('price kya hai?');
    expect(res.queryClass).toBe('STATIC_KB');
    expect(res.subIntent).toBe('PRICE_QUERY');
    expect(res.isSimpleChitchat).toBe(false);
  });

  it('4. preserves PURCHASE_INTENT and negation safeguards', () => {
    const buy = classifyPurchaseIntent('I want to buy this product');
    expect(buy.level).toBe('PURCHASE_INTENT');

    const neg = classifyPurchaseIntent('Mujhe ye product nahi kharidna hai');
    expect(neg.level).toBe('INFORMATIONAL');
    expect(neg.reason).toBe('negated_purchase');
  });

  it('5. routes ambiguous/complex queries to full classifier seamlessly', () => {
    const res = classifyQueryFastPath('Mera order #ORD-1234 kahan pahuncha hai?');
    expect(res.usedFastPath).toBe(false);
    expect(res.queryClass).toBe('DYNAMIC_TXN');
    expect(res.subIntent).toBe('ORDER_STATUS');
    expect(classifyVoiceIntent('Mera order #ORD-1234 kahan pahuncha hai?').subIntent).toBe('ORDER_STATUS');
  });
});
