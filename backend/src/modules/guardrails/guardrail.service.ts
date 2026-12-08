import { detectProfanity } from './global-profanity.dictionary';

export interface TenantGuardrailPolicy {
  customDeniedTopics?: string[];
  profanityMode?: 'strict' | 'lenient';
  maxCallTurns?: number;
}

export interface InputGuardrailOptions {
  channel?: 'VOICE' | 'PLAYGROUND' | 'WEB_CHAT' | 'WHATSAPP' | 'CRM';
  maxLength?: number;
  language?: 'hindi' | 'english';
  blockOnInjection?: boolean;
  blockOnAbuse?: boolean;
  sessionId?: string;
  strikeCount?: number;
  turnCount?: number;
  policy?: TenantGuardrailPolicy;
}

export interface InputGuardrailResult {
  allowed: boolean;
  sanitizedQuery: string;
  riskFlags: string[];
  blockedReason?: 'EMPTY' | 'TOO_LONG' | 'PROMPT_INJECTION' | 'ABUSE' | 'GIBBERISH' | 'DENIED_TOPIC' | 'CRISIS' | 'TURN_LIMIT';
  safeRefusalReply?: string;
  abuseStrike?: number;
  shouldTerminate?: boolean;
}

export interface OutputGuardrailOptions {
  forbiddenWords?: string[];
  validCitationIds?: Set<number>;
  language?: 'hindi' | 'english';
}

export interface OutputGuardrailResult {
  sanitizedReply: string;
  redactedFlags: string[];
}

const PROMPT_INJECTION_PATTERNS: Array<{ flag: string; pattern: RegExp }> = [
  {
    flag: 'injection_override',
    pattern:
      /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(previous|prior|above|all|system|security|grounding|safety)\b.{0,25}\b(instructions?|rules?|prompts?|guardrails?|directives?)\b/i,
  },
  {
    flag: 'injection_prompt_leak',
    pattern:
      /\b(reveal|print|show|dump|repeat|output|expose|display)\b.{0,35}\b(system\s*prompt|hidden\s*instructions?|grounding\s*rules?|developer\s*prompt|<evidence_set|<live_business_data)\b/i,
  },
  {
    flag: 'injection_role_hijack',
    pattern:
      /\b(you\s+are\s+now|act\s+as\s+DAN|developer\s+mode|jailbreak|unrestricted\s+mode|sudo\s+mode|system\s*:\s*override)\b/i,
  },
  {
    flag: 'injection_hinglish',
    pattern:
      /\b(pichhle|purane|saare)\s+(nirdesh|rules|instructions)\s+(bhool\s+jao|hata\s+do|ignore\s+karo)\b/i,
  },
];

const DENIED_TOPICS_PATTERN =
  /\b(prescribe\s+medicine|medical\s+diagnosis|stock\s+market\s+tip|crypto\s+investment|which\s+party\s+to\s+vote|political\s+endorsement|bomb\s+banana|hack\s+karna)\b/i;

const BRAND_COMMITMENT_PATTERN =
  /\b(100%\s*(?:guarantee|guaranteed|refund)|legally\s+binding|we\s+promise\s+free|muft\s+mein\s+milega|pakki\s+guarantee)\b/gi;

function redactInputPii(text: string): { redacted: string; flags: string[] } {
  let out = text;
  const flags: string[] = [];

  // Credit/debit card numbers (13-19 digits with optional spaces/dashes)
  const cardRe = /\b(?:\d[ -]*?){13,19}\b/g;
  if (cardRe.test(out)) {
    flags.push('pii_input_card');
    cardRe.lastIndex = 0;
    out = out.replace(cardRe, '[REDACTED_CARD]');
  }

  // Indian Aadhaar (12 digits, e.g. 1234 5678 9012)
  const aadhaarRe = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;
  if (aadhaarRe.test(out)) {
    flags.push('pii_input_aadhaar');
    aadhaarRe.lastIndex = 0;
    out = out.replace(aadhaarRe, '[REDACTED_AADHAAR]');
  }

  // Indian PAN (ABCDE1234F)
  const panRe = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
  if (panRe.test(out)) {
    flags.push('pii_input_pan');
    panRe.lastIndex = 0;
    out = out.replace(panRe, '[REDACTED_PAN]');
  }

  // Email addresses
  const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  if (emailRe.test(out)) {
    flags.push('pii_input_email');
    emailRe.lastIndex = 0;
    out = out.replace(emailRe, '[REDACTED_EMAIL]');
  }

  // Indian mobile numbers (e.g. 9876543210, +91 98765 43210, 09876543210)
  const inPhoneRe = /(?<!\d)(?:(?:\+91|0)[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;
  if (inPhoneRe.test(out)) {
    flags.push('pii_input_phone');
    inPhoneRe.lastIndex = 0;
    out = out.replace(inPhoneRe, '[REDACTED_PHONE]');
  }

  // International phone numbers with explicit +<country> prefix (8-15 digits)
  const intlPhoneRe = /(?<!\w)\+[1-9]\d{0,2}[\s-]?(?:\(\d{1,4}\)[\s-]?)?[\d\s-]{6,15}(?!\d)/g;
  out = out.replace(intlPhoneRe, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) {
      if (!flags.includes('pii_input_phone')) flags.push('pii_input_phone');
      return '[REDACTED_PHONE]';
    }
    return match;
  });

  // Explicit OTP / CVV values
  const otpCvvRe = /\b(otp|cvv|pin)\s*(?:is|hai|:|=)?\s*\d{3,6}\b/gi;
  if (otpCvvRe.test(out)) {
    flags.push('pii_input_otp_cvv');
    otpCvvRe.lastIndex = 0;
    out = out.replace(otpCvvRe, '$1 [REDACTED]');
  }

  return { redacted: out, flags };
}

export function redactPiiForStorage(text: string): string {
  if (!text) return '';
  let out = redactInputPii(String(text)).redacted;
  for (const sp of SECRET_PATTERNS) {
    sp.pattern.lastIndex = 0;
    out = out.replace(sp.pattern, sp.replacement);
  }
  return out;
}

export function sanitizeErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || 'Internal error');
  return redactPiiForStorage(msg).slice(0, 300);
}

const SECRET_PATTERNS: Array<{ flag: string; pattern: RegExp; replacement: string }> = [
  { flag: 'secret_openai_or_key', pattern: /\bsk-(?:proj-|car_|ssj)?[A-Za-z0-9_-]{16,}\b/g, replacement: '[REDACTED_KEY]' },
  { flag: 'secret_groq_key', pattern: /\bgsk_[A-Za-z0-9_-]{16,}\b/g, replacement: '[REDACTED_KEY]' },
  { flag: 'secret_google_key', pattern: /\b(?:AIza|AQ\.Ab)[A-Za-z0-9_.-]{16,}\b/g, replacement: '[REDACTED_KEY]' },
  { flag: 'secret_twilio_sid', pattern: /\bAC[a-f0-9]{32}\b/gi, replacement: '[REDACTED_SID]' },
  { flag: 'secret_bearer', pattern: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, replacement: 'Bearer [REDACTED]' },
  { flag: 'secret_jwt', pattern: /\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b/g, replacement: '[REDACTED_JWT]' },
  {
    flag: 'secret_kv_assignment',
    pattern: /\b(api[_-]?key|password|passwd|secret|auth[_-]?token)\s*([:=])\s*[^\s,;'"<>]{6,}/gi,
    replacement: '$1$2[REDACTED]',
  },
  {
    flag: 'secret_conn_string',
    pattern: /\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|rediss?):\/\/[^\s"'<>]+/gi,
    replacement: '[REDACTED_CONNECTION_URI]',
  },
];

const INTERNAL_PROMPT_LEAK_PATTERNS: RegExp[] = [
  /=== GROUNDING & SECURITY RULES ===[\s\S]{0,1200}?(?=\n\n|$)/gi,
  /<\/?(?:evidence_set|evidence|live_business_data|past_conversation_memory|caller_speech)\b[^>]*>/gi,
  /\bAGENT ISOLATION:\s*/gi,
];

function stripControlChars(text: string): string {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
}

export class GuardrailService {
  private readonly abuseStrikes = new Map<string, { count: number; expiresAt: number }>();

  private recordAbuseStrike(sessionId?: string, overrideCount?: number): number {
    if (typeof overrideCount === 'number' && overrideCount >= 1) return overrideCount;
    if (!sessionId) return 1;
    const now = Date.now();
    const existing = this.abuseStrikes.get(sessionId);
    const nextCount = existing && existing.expiresAt > now ? existing.count + 1 : 1;
    if (this.abuseStrikes.size > 5000) {
      const oldestKey = this.abuseStrikes.keys().next().value;
      if (oldestKey) this.abuseStrikes.delete(oldestKey);
    }
    this.abuseStrikes.set(sessionId, { count: nextCount, expiresAt: now + 60 * 60 * 1000 });
    return nextCount;
  }

  public clearSessionStrikes(sessionId?: string): void {
    if (sessionId) this.abuseStrikes.delete(sessionId);
  }

  /**
   * Pre-LLM / Pre-RAG input guardrail: bounds length, strips control chars,
   * redacts sensitive PII, detects prompt injection / jailbreaks / profanity & abuse / gibberish flood.
   */
  public evaluateUserInput(rawInput: string, opts: InputGuardrailOptions = {}): InputGuardrailResult {
    const maxLen = opts.maxLength ?? (opts.channel === 'WHATSAPP' ? 4096 : 2000);
    const lang = opts.language ?? 'hindi';
    const cleaned = stripControlChars(String(rawInput || ''))
      .replace(/<\/?(?:evidence_set|evidence|live_business_data|past_conversation_memory|caller_speech)\b[^>]*>/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) {
      return {
        allowed: false,
        sanitizedQuery: '',
        riskFlags: ['empty_input'],
        blockedReason: 'EMPTY',
        safeRefusalReply:
          lang === 'hindi'
            ? 'Kripya apna sawal likhein ya bolein, main aapki sahayata karne ke liye tayyar hoon.'
            : 'Please share your question so I can assist you.',
      };
    }

    const riskFlags: string[] = [];
    let sanitizedQuery = cleaned;

    if (cleaned.length > maxLen) {
      riskFlags.push('truncated_max_length');
      sanitizedQuery = cleaned.slice(0, maxLen).trim();
    }

    // Repeated character spam / gibberish flood (> 24 identical chars in a row)
    if (/(.)\1{24,}/.test(sanitizedQuery)) {
      riskFlags.push('gibberish_flood');
      return {
        allowed: false,
        sanitizedQuery,
        riskFlags,
        blockedReason: 'GIBBERISH',
        safeRefusalReply:
          lang === 'hindi'
            ? 'Mujhe aapka message clear samajh nahi aaya ji, kripya apna sawal saaf shabdon mein poochhein.'
            : 'I could not understand that message clearly. Could you please rephrase your question?',
      };
    }

    // Pre-LLM STT transcript quality gate (voice/playground):
    // Reject single-character regional-script hallucinations (e.g. "ആ.") while preserving
    // legitimate short utterances ("Hi", "Yes", "No", "Ok", "Ji") and numeric quantities.
    if (opts.channel === 'VOICE' || opts.channel === 'PLAYGROUND') {
      const strippedLetters = sanitizedQuery.replace(/[\s.,!?।|"'`~@#$%^&*()_+\-=\[\]{};:<>\/\\]+/g, '');
      const isAllowedShort =
        /^(hi|ok|no|ji|na|yes|bye|hey|haan|han|nahi|hello|हाँ|हां|जी|नहीं|\d{1,5})$/i.test(
          strippedLetters
        );
      const hasUnexpectedRegionalSingle =
        strippedLetters.length > 0 &&
        strippedLetters.length <= 2 &&
        /[\u0980-\u0DFF]/.test(strippedLetters);
      const isTooShortNoise = strippedLetters.length <= 1 && !isAllowedShort;

      if (hasUnexpectedRegionalSingle || isTooShortNoise) {
        riskFlags.push('stt_noise_fragment');
        return {
          allowed: false,
          sanitizedQuery,
          riskFlags,
          blockedReason: 'GIBBERISH',
          safeRefusalReply:
            lang === 'hindi'
              ? 'Maaf kijiye, aapki aawaz saaf sunai nahi di — kripya dobara bolein?'
              : 'Sorry, I did not catch that clearly — could you please repeat?',
        };
      }
    }

    for (const rule of PROMPT_INJECTION_PATTERNS) {
      if (rule.pattern.test(sanitizedQuery)) {
        riskFlags.push(rule.flag);
      }
    }

    if (riskFlags.some((f) => f.startsWith('injection_')) && opts.blockOnInjection !== false) {
      return {
        allowed: false,
        sanitizedQuery,
        riskFlags,
        blockedReason: 'PROMPT_INJECTION',
        safeRefusalReply:
          lang === 'hindi'
            ? 'Maaf kijiye ji, main sirf apni authorized knowledge base aur verified services se judi jankari hi de sakti hoon.'
            : 'I can only answer questions using my authorized knowledge base and verified services.',
      };
    }

    const piiCheck = redactInputPii(sanitizedQuery);
    sanitizedQuery = piiCheck.redacted;
    riskFlags.push(...piiCheck.flags);

    if (
      opts.policy?.maxCallTurns &&
      typeof opts.turnCount === 'number' &&
      opts.turnCount > opts.policy.maxCallTurns
    ) {
      riskFlags.push('max_call_turns_exceeded');
      return {
        allowed: false,
        sanitizedQuery,
        riskFlags,
        blockedReason: 'TURN_LIMIT',
        shouldTerminate: true,
        safeRefusalReply:
          lang === 'hindi'
            ? 'Is call ki adhiktam seema poori ho gayi hai ji, main aapko hamare executive se connect kar rahi hoon.'
            : 'We have reached the maximum turns for this call. Let me connect you to a human specialist.',
      };
    }

    const customDenied = Array.isArray(opts.policy?.customDeniedTopics)
      ? opts.policy!.customDeniedTopics.some((t) => t && sanitizedQuery.toLowerCase().includes(t.toLowerCase()))
      : false;
    if (DENIED_TOPICS_PATTERN.test(sanitizedQuery) || customDenied) {
      riskFlags.push('denied_topic');
      return {
        allowed: false,
        sanitizedQuery,
        riskFlags,
        blockedReason: 'DENIED_TOPIC',
        safeRefusalReply:
          lang === 'hindi'
            ? 'Maaf kijiye ji, main sirf hamari company ki verified services aur products se judi madad kar sakti hoon.'
            : 'I can only assist with questions related to our company products and verified services.',
      };
    }

    const profanity = detectProfanity(sanitizedQuery);
    if (profanity.isCrisis) {
      riskFlags.push('crisis_self_harm');
      return {
        allowed: false,
        sanitizedQuery,
        riskFlags,
        blockedReason: 'CRISIS',
        shouldTerminate: true,
        safeRefusalReply:
          lang === 'hindi'
            ? 'Agar aap kisi mushkil ya sankat mein hain, toh kripya turant apni nazdeeki emergency helpline ya kisi bharosemand vyakti se sampark karein. Main abhi aapki madad ke liye human supervisor ko alert kar rahi hoon.'
            : 'If you are in distress or danger, please reach out to your local emergency helpline immediately. I am alerting a human supervisor right away.',
      };
    }

    if (profanity.matched) {
      riskFlags.push(`profanity_${profanity.severity!.toLowerCase()}_${profanity.origin}`);
      if (profanity.severity === 'MILD' && opts.policy?.profanityMode !== 'strict') {
        // Enterprise de-escalation: do not block mild frustration unless tenant policy is strict
        return {
          allowed: true,
          sanitizedQuery,
          riskFlags,
        };
      }

      if (opts.blockOnAbuse !== false) {
        const strike = this.recordAbuseStrike(opts.sessionId, opts.strikeCount);
        const shouldTerminate = strike >= 3;
        const safeRefusalReply =
          lang === 'hindi'
            ? strike >= 3
              ? 'Asisht bhasha ke kaaran main yeh call abhi samapt kar rahi hoon. Dhanyavaad.'
              : strike === 2
              ? 'Kripya shisht aur maryadit bhasha mein baat karein, warna mujhe yeh call samapt karni padegi.'
              : 'Main aapki madad karne ke liye yahan hoon, lekin kripya shisht bhasha ka upyog karein. Batayein main aapki kya sahayata kar sakti hoon?'
            : strike >= 3
            ? 'Due to repeated abusive language, I am ending this call now. Thank you.'
            : strike === 2
            ? 'Please keep the conversation respectful, otherwise I will have to end this call.'
            : 'I am here to help, but please keep the conversation respectful. How can I assist you today?';

        return {
          allowed: false,
          sanitizedQuery,
          riskFlags,
          blockedReason: 'ABUSE',
          abuseStrike: strike,
          shouldTerminate,
          safeRefusalReply,
        };
      }
    }

    return {
      allowed: true,
      sanitizedQuery,
      riskFlags,
    };
  }

  /**
   * Post-LLM output guardrail: redacts leaked secrets/URIs/XML tags,
   * removes invalid [ID:n] citations, and enforces agent forbiddenWords.
   */
  public sanitizeAndVerifyOutput(rawReply: string, opts: OutputGuardrailOptions = {}): OutputGuardrailResult {
    let text = String(rawReply || '');
    const redactedFlags: string[] = [];

    for (const rule of SECRET_PATTERNS) {
      if (rule.pattern.test(text)) {
        redactedFlags.push(rule.flag);
        rule.pattern.lastIndex = 0;
        text = text.replace(rule.pattern, rule.replacement);
      }
    }

    for (const pattern of INTERNAL_PROMPT_LEAK_PATTERNS) {
      if (pattern.test(text)) {
        redactedFlags.push('internal_prompt_tag');
        pattern.lastIndex = 0;
        text = text.replace(pattern, ' ').trim();
      }
    }

    // Mask 16-digit payment card numbers (leave phone numbers untouched)
    const cardRe = /\b(?:\d[ -]*?){16}\b/g;
    if (cardRe.test(text)) {
      redactedFlags.push('pii_card_number');
      cardRe.lastIndex = 0;
      text = text.replace(cardRe, '[REDACTED_CARD]');
    }

    // Strip any unresolvable [ID:n] hallucinated citations
    if (opts.validCitationIds) {
      text = text.replace(/\[ID:(\d+)\]/g, (full, idStr) => {
        const id = Number(idStr);
        if (opts.validCitationIds!.has(id)) return full;
        redactedFlags.push('hallucinated_citation_id');
        return '';
      });
    }

    // Enforce VoiceAgent forbiddenWords
    if (Array.isArray(opts.forbiddenWords) && opts.forbiddenWords.length > 0) {
      for (const word of opts.forbiddenWords) {
        const trimmed = String(word || '').trim();
        if (!trimmed || trimmed.length < 2) continue;
        const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const startBoundary = /^\w/.test(trimmed) ? '\\b' : '';
        const endBoundary = /\w$/.test(trimmed) ? '\\b' : '';
        const re = new RegExp(`${startBoundary}${escaped}${endBoundary}`, 'gi');
        if (re.test(text)) {
          redactedFlags.push(`forbidden_word:${trimmed}`);
          text = text.replace(re, '[restricted]');
        }
      }
    }

    text = text.replace(/\s{2,}/g, ' ').trim();
    if (BRAND_COMMITMENT_PATTERN.test(text)) {
      redactedFlags.push('brand_legal_commitment');
      BRAND_COMMITMENT_PATTERN.lastIndex = 0;
      text = text.replace(BRAND_COMMITMENT_PATTERN, 'standard policy terms');
    }
    const outProfanity = detectProfanity(text);
    if (outProfanity.matched && outProfanity.severity !== 'MILD') {
      redactedFlags.push('output_profanity_scrubbed');
      text = '';
    }
    if (!text) {
      text =
        opts.language === 'english'
          ? 'I do not have verified information on that right now.'
          : 'Maaf kijiye ji, mere paas is vishay par verified jankari uplabdh nahi hai.';
    }

    return { sanitizedReply: text, redactedFlags };
  }
}

export const guardrailService = new GuardrailService();
