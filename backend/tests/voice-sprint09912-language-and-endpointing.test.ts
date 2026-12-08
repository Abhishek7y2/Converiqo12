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
  process.env.APP_ENV = 'test';
});

import { guardrailService } from '../src/modules/guardrails/guardrail.service';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { sanitizeTtsOutputOrFallback } from '../src/modules/ai-orchestrator/citation-validator';
import {
  computeIncompleteUtteranceDelay,
  isLikelyIncompleteUtterance,
} from '../src/modules/voice/twilio-stream.gateway';

describe('Sprint 09.9.12 — Raj.webm Voice Bug Investigation & Remediation', () => {
  it('1, 7, 10. Single-character Malayalam STT noise ("ആ.") is blocked pre-LLM without altering language preference; genuine short utterances pass', async () => {
    const sess = `sess-09912-noise-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: 'tenant-09912',
      sessionKey: sess,
      userMessage: 'Hello, I want help',
      assistantReply: '',
      detectedLanguage: 'english',
    });

    let llmCalled = false;
    const mockLlm: LlmChatAdapter = {
      async generateChatReply() {
        llmCalled = true;
        return { reply: 'Should not be called', llmMs: 1, model: 'mock-local-llm' };
      },
    };
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    // 1. Single-character Malayalam noise from Raj.webm
    const noiseRes = await orchestrator.respond({
      tenantId: 'tenant-09912',
      sessionId: sess,
      channel: 'PLAYGROUND',
      query: 'ആ.',
      stripCitationsForSpeech: true,
    });
    expect(llmCalled).toBe(false);
    expect(noiseRes.model).toBe('guardrail-input-policy');
    expect(noiseRes.spokenReply).not.toMatch(/[\u0D00-\u0D7F]/);

    // 7. Language preference must remain unchanged ('english')
    const st = await shadowMemoryService.getState('tenant-09912', sess);
    expect(st?.preferredLanguage).toBe('english');

    // 10. Genuine short caller utterances must pass pre-LLM gate
    for (const shortWord of ['Hi', 'Yes', 'No', 'Ok', 'Ji', 'Haan', 'Nahi', '20']) {
      const check = guardrailService.evaluateUserInput(shortWord, { channel: 'VOICE', language: 'english' });
      expect(check.allowed).toBe(true);
    }
  });

  it('2, 3, 4, 5, 6. Per-turn 4-tier language resolution: English after Hindi greeting, Hindi after English, Hinglish, ambiguous short turns, explicit switch', () => {
    const orchestrator = new KnowledgeOrchestrator();

    // 2. English caller after Hindi greeting
    expect(orchestrator.resolveTurnLanguage('I want to order pizza and burger', 'hindi')).toBe('english');
    expect(orchestrator.resolveTurnLanguage('Yes, actually I want to order.', 'hindi')).toBe('english');

    // 3. Hindi caller after English greeting
    expect(orchestrator.resolveTurnLanguage('Mujhe 5 Samosa chahiye', 'english')).toBe('hindi');

    // 4. Hinglish product request
    expect(orchestrator.resolveTurnLanguage('2 plate Samosa aur 1 Tea bhej do', 'english')).toBe('hindi');

    // 5. Short ambiguous utterances preserve existing preference (no oscillation)
    expect(orchestrator.resolveTurnLanguage('Yes', 'hindi')).toBe('hindi');
    expect(orchestrator.resolveTurnLanguage('Yes', 'english')).toBe('english');
    expect(orchestrator.resolveTurnLanguage('20', 'hindi')).toBe('hindi');

    // 6. Explicit language switching overrides prior preference
    expect(orchestrator.resolveTurnLanguage('Speak in English please', 'hindi')).toBe('english');
    expect(orchestrator.resolveTurnLanguage('Hindi mein baat karo', 'english')).toBe('hindi');
  });

  it('8, 9. Endpointing extends boundedly for incomplete order clauses ("I want to order") and flushes after max extension', () => {
    // 8. Incomplete order clauses from Raj.webm
    expect(isLikelyIncompleteUtterance('I want to order')).toBe(true);
    expect(isLikelyIncompleteUtterance('Yes, actually I want to order.')).toBe(true);
    expect(isLikelyIncompleteUtterance('Mujhe order karna hai')).toBe(true);

    // Complete utterances do not extend
    expect(isLikelyIncompleteUtterance('I want to order 20 Samosa')).toBe(false);

    // 9. Bounded natural mid-sentence pause extension
    const ext1 = computeIncompleteUtteranceDelay({
      transcript: 'I want to order',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext1.shouldExtend).toBe(true);
    expect(ext1.delayMs).toBeGreaterThan(0);

    const extMax = computeIncompleteUtteranceDelay({
      transcript: 'I want to order',
      speechFinal: false,
      extensionCount: 2,
      elapsedMs: 500,
    });
    expect(extMax.shouldExtend).toBe(false);
    expect(extMax.delayMs).toBe(0);
  });

  it('11. Output TTS validation blocks unexpected regional drift on English/Hindi turns while preserving approved languages & order/price tokens', () => {
    // Unexpected Malayalam output when English or Hindi is selected -> safe fallback
    const blockedEn = sanitizeTtsOutputOrFallback('ക്ഷമിക്കണം ji, എനിക്ക് ആ ചോദ്യം...', 'english');
    expect(blockedEn).not.toMatch(/[\u0D00-\u0D7F]/);
    expect(blockedEn).toMatch(/here to help/i);

    const blockedHi = sanitizeTtsOutputOrFallback('ക്ഷമിക്കണം ji, എനിക്ക് ആ ചോദ്യം...', 'hindi');
    expect(blockedHi).not.toMatch(/[\u0D00-\u0D7F]/);

    // Approved Malayalam language is NOT blanket-blocked
    const allowedMl = sanitizeTtsOutputOrFallback('ക്ഷമിക്കണം, എനിക്ക് സഹായിക്കാം.', 'hindi', 'malayalam');
    expect(allowedMl).toMatch(/[\u0D00-\u0D7F]/);

    // Legitimate order numbers and prices are preserved
    const ord = sanitizeTtsOutputOrFallback('Your order #ORD-1001 is confirmed (Total: ₹400).', 'english');
    expect(ord).toContain('#ORD-1001');
    expect(ord).toContain('₹400');
  });
});
