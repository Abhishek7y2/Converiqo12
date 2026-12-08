import { describe, it, expect } from 'vitest';
import { ShadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

describe('Enterprise Shadow Memory Service', () => {
  it('maintains structured <call_state> across turns and prevents premature order confirmation', async () => {
    const shadow = new ShadowMemoryService();
    const tenantId = 'tenant-shadow-1';
    const sessionKey = 'sess-shadow-1';

    // Turn 1: User asks for veg samosa order
    const s1 = await shadow.updateShadowAsync({
      tenantId,
      sessionKey,
      userMessage: 'Mujhe veg samosa order karna hai',
      assistantReply: 'Ji, aapko kitne samosa chahiye?',
    });
    expect(s1).not.toBeNull();
    expect(s1!.intent).toBe('ORDER');
    expect(s1!.dietaryPreference).toBe('VEG');
    expect(s1!.items).toContain('Samosa');
    expect(s1!.confirmed).toBe(false);

    // Turn 2: User adds 2 plates Dal Chawal
    const s2 = await shadow.updateShadowAsync({
      tenantId,
      sessionKey,
      userMessage: 'Do plate Dal Chawal bhi chahiye',
      assistantReply: 'Theek hai, delivery address bata dijiye.',
    });
    expect(s2!.items).toEqual(['Samosa', 'Dal Chawal']);
    expect(s2!.quantity).toMatch(/Do plate/i);
    expect(s2!.confirmed).toBe(false);

    // Turn 3: User says "confirm" WITHOUT address -> must remain confirmed=false
    const s3 = await shadow.updateShadowAsync({
      tenantId,
      sessionKey,
      userMessage: 'Haan confirm kar do',
      assistantReply: 'Kripya apna delivery address bataiye.',
    });
    expect(s3!.confirmed).toBe(false);

    // Turn 4: User provides address + confirm -> confirmed=true
    const s4 = await shadow.updateShadowAsync({
      tenantId,
      sessionKey,
      userMessage: 'Okhla Phase 1 Delhi mein bhej do, haan confirm',
      assistantReply: 'Dhanyavaad, aapka order confirm ho gaya hai.',
      history: [
        { role: 'user', content: 'Mujhe veg samosa order karna hai' },
        { role: 'assistant', content: 'Ji, kitne?' },
        { role: 'user', content: 'Do plate Dal Chawal' },
        { role: 'assistant', content: 'Address bataiye' },
        { role: 'user', content: 'Haan confirm kar do' },
      ],
    });
    expect(s4!.address).toContain('Okhla Phase 1');
    expect(s4!.confirmed).toBe(true);
    expect(s4!.turnCount).toBe(4);
    expect(s4!.rollingSummary).toContain('Items=[Samosa, Dal Chawal]');

    const block = await shadow.getPromptBlock(tenantId, sessionKey);
    expect(block).toContain('<call_state>');
    expect(block).toContain('items: Samosa, Dal Chawal');
    expect(block).toContain('confirmed: true');

    await shadow.clearSession(tenantId, sessionKey);
    expect(await shadow.getState(tenantId, sessionKey)).toBeNull();
  });

  it('locks preferredLanguage to hindi across ambiguous follow-up turns unless user requests English', async () => {
    const shadow = new ShadowMemoryService();
    const tid = 'tenant-lang-1';
    const sid = 'sess-lang-1';

    const t1 = await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'Mujhe veg samosa order karna hai',
      assistantReply: 'Ji, kitne chahiye?',
      detectedLanguage: 'hindi',
    });
    expect(t1!.preferredLanguage).toBe('hindi');

    // Turn 2: ambiguous English-looking short phrase should keep preferredLanguage='hindi'
    const t2 = await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'Veg options?',
      assistantReply: 'Hamare paas Samosa aur Dal Tadka hai.',
    });
    expect(t2!.preferredLanguage).toBe('hindi');
    expect(await shadow.getPromptBlock(tid, sid)).toContain('language: hindi');

    // Turn 3: explicit switch to English unlocks it
    const t3 = await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'Please speak in English only',
      assistantReply: 'Sure, I will speak in English.',
    });
    expect(t3!.preferredLanguage).toBe('english');
  });
});
