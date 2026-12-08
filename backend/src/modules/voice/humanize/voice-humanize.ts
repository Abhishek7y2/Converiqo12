import { LayeredCacheStore } from '../session/cache-store';

// ---------------------------------------------------------------------------
// 1. Pre-synthesized Filler Cache (8-10 short Hinglish/English phrases)
// ---------------------------------------------------------------------------

export const FILLER_PHRASES: readonly string[] = [
  'Ek second, check karti hoon.',
  'Samajh gayi, dekh rahi hoon.',
  'Ji bilkul, ek moment.',
  'Haan ji, abhi verify karti hoon.',
  'Bas ek second dijiye.',
  'Achha, main abhi check kar rahi hoon.',
  'Sure, ek moment please.',
  'Theek hai, details dekh rahi hoon.',
  'Ek minute, system mein check kar rahi hoon.',
] as const;

export type FillerContextType =
  | 'LOOKUP_ACCOUNT'
  | 'LOOKUP_PRICING_PLANS'
  | 'TECHNICAL_TROUBLESHOOT'
  | 'SYSTEM_BUSY'
  | 'GENERAL_WAIT';

export const CONTEXTUAL_FILLER_PHRASES: Record<FillerContextType, readonly string[]> = {
  LOOKUP_ACCOUNT: [
    'Ji bilkul, abhi aapki details system mein check kar rahi hoon, bas ek second rukiye.',
    'Haan ji, main aapka record open kar rahi hoon, ek moment dijiye.',
  ],
  LOOKUP_PRICING_PLANS: [
    'Ji zaroor, main abhi latest plans aur pricing verify kar leti hoon.',
    'Ek second rukiye ji, main aapko exact rate aur details check karke batati hoon.',
  ],
  TECHNICAL_TROUBLESHOOT: [
    'Samajh gayi ji, main abhi backend status check kar rahi hoon, line par rahiye.',
    'Koi baat nahi ji, main abhi system mein verify kar leti hoon.',
  ],
  SYSTEM_BUSY: [
    'Maaf kariye ji, system thoda slow chal raha hai — abhi rukiye main check kar leti hoon.',
    'Bas ek second aur dijiye ji, main abhi verify kar rahi hoon.',
  ],
  GENERAL_WAIT: [
    'Abhi rukiye ji, main check karti hoon.',
    'Maaf kariye ji, bas ek second main check kar leti hoon.',
  ],
};

export function classifyFillerContext(transcript: string): FillerContextType {
  const t = (transcript || '').toLowerCase();
  if (
    /\b(order|booking|status|account|id|number|invoice|bill|payment|refund|receipt|track|delivery|lead)\b/i.test(t)
  ) {
    return 'LOOKUP_ACCOUNT';
  }
  if (
    /\b(price|pricing|plan|plans|cost|rate|rates|discount|offer|emi|package|packages|quote|quotation|kitne|kitna|charges|fee)\b/i.test(
      t
    )
  ) {
    return 'LOOKUP_PRICING_PLANS';
  }
  if (
    /\b(error|issue|problem|fail|failed|slow|down|bug|nahi\s+chal|band|kat\s+raha|disconnect|connect\s+nahi|trouble)\b/i.test(
      t
    )
  ) {
    return 'TECHNICAL_TROUBLESHOOT';
  }
  return 'GENERAL_WAIT';
}

export function isHumanHandoffRequested(transcript: string): boolean {
  const t = (transcript || '').toLowerCase();
  return /\b(human|agent|representative|executive|supervisor|manager|senior|insaan|kisi\s+se\s+baat|connect\s+kar|transfer\s+kar)\b/i.test(
    t
  );
}

export const FILLER_CACHE_TTL_MS = 30 * 60_000;

export function shouldPlayFiller(input: {
  ragLatencyMs: number;
  fillerUsedInTurn: boolean;
  previousTurnEndedWithFiller: boolean;
}): boolean {
  if (input.fillerUsedInTurn) return false;
  if (input.previousTurnEndedWithFiller) return false;
  return input.ragLatencyMs > 500;
}

export class FillerAudioCache {
  private readonly store = new LayeredCacheStore<Buffer>({
    namespace: 'voice:filler',
    serializeBuffer: true,
  });
  private readonly lastPickedByKey = new Map<string, number>();

  public async prewarmAgentFillers(
    agentId: string,
    speaker: string,
    synthesizeFn: (phrase: string, speaker: string) => Promise<Buffer>
  ): Promise<number> {
    let warmed = 0;
    await Promise.all(
      FILLER_PHRASES.map(async (phrase, idx) => {
        const key = `${agentId}:${speaker}:${idx}`;
        const existing = await this.store.get(key);
        if (existing && existing.length > 0) {
          warmed++;
          return;
        }
        try {
          const buf = await synthesizeFn(phrase, speaker);
          if (buf && buf.length > 0) {
            await this.store.set(key, buf, FILLER_CACHE_TTL_MS);
            warmed++;
          }
        } catch {
          // Non-fatal prewarm failure
        }
      })
    );
    return warmed;
  }

  public async prewarmContextualFillers(
    agentId: string,
    speaker: string,
    synthesizeFn: (phrase: string, speaker: string) => Promise<Buffer>
  ): Promise<number> {
    let warmed = 0;
    const entries: Array<{ key: string; phrase: string }> = [];
    for (const [ctx, phrases] of Object.entries(CONTEXTUAL_FILLER_PHRASES) as Array<
      [FillerContextType, readonly string[]]
    >) {
      phrases.forEach((phrase, idx) => {
        entries.push({ key: `${agentId}:${speaker}:ctx:${ctx}:${idx}`, phrase });
      });
    }

    await Promise.all(
      entries.map(async ({ key, phrase }) => {
        const existing = await this.store.get(key);
        if (existing && existing.length > 0) {
          warmed++;
          return;
        }
        try {
          const buf = await synthesizeFn(phrase, speaker);
          if (buf && buf.length > 0) {
            await this.store.set(key, buf, FILLER_CACHE_TTL_MS);
            warmed++;
          }
        } catch {
          // Non-fatal prewarm failure
        }
      })
    );
    return warmed;
  }

  public async pickContextualFiller(
    agentId: string,
    speaker: string,
    context: FillerContextType
  ): Promise<Buffer | null> {
    const phrases = CONTEXTUAL_FILLER_PHRASES[context] || CONTEXTUAL_FILLER_PHRASES.GENERAL_WAIT;
    const scopeKey = `${agentId}:${speaker}:ctx:${context}`;
    const lastIdx = this.lastPickedByKey.get(scopeKey);
    const indices = phrases.map((_, i) => i).filter((i) => i !== lastIdx);
    const chosenIdx = indices.length > 0 ? indices[Math.floor(Math.random() * indices.length)] : 0;

    const direct = await this.store.get(`${agentId}:${speaker}:ctx:${context}:${chosenIdx}`);
    if (direct && direct.length > 0) {
      this.lastPickedByKey.set(scopeKey, chosenIdx);
      return direct;
    }

    for (let i = 0; i < phrases.length; i++) {
      const buf = await this.store.get(`${agentId}:${speaker}:ctx:${context}:${i}`);
      if (buf && buf.length > 0) {
        this.lastPickedByKey.set(scopeKey, i);
        return buf;
      }
    }

    return this.pickRandomFiller(agentId, speaker);
  }

  public async pickRandomFiller(agentId: string, speaker: string): Promise<Buffer | null> {
    const scopeKey = `${agentId}:${speaker}`;
    const lastIdx = this.lastPickedByKey.get(scopeKey);
    const indices = FILLER_PHRASES.map((_, i) => i).filter((i) => i !== lastIdx);
    const chosenIdx = indices[Math.floor(Math.random() * indices.length)] ?? 0;

    const direct = await this.store.get(`${agentId}:${speaker}:${chosenIdx}`);
    if (direct && direct.length > 0) {
      this.lastPickedByKey.set(scopeKey, chosenIdx);
      return direct;
    }

    for (const idx of indices) {
      const buf = await this.store.get(`${agentId}:${speaker}:${idx}`);
      if (buf && buf.length > 0) {
        this.lastPickedByKey.set(scopeKey, idx);
        return buf;
      }
    }
    return null;
  }
}

export const fillerAudioCache = new FillerAudioCache();

// ---------------------------------------------------------------------------
// 2. Speech Normalizer Before TTS (Numbers, Currency, Dates, Times, Phones, URLs)
// ---------------------------------------------------------------------------

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function spellDigits(digits: string): string {
  return digits.split('').join(' ');
}

export function normalizeSpeechForTts(text: string): string {
  if (!text) return '';
  let out = text;

  // Strip RAG citation tags ([ID:0]), markdown, and emoji artifacts so TTS never reads them
  out = out
    .replace(/\[(?:ID|Source|Doc)\s*:\s*[^\]]+\]/gi, '')
    .replace(/[*_`~#]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  // URLs -> "domain dot tld"
  out = out.replace(/https?:\/\/(?:www\.)?([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(?:\/[^\s]*)?/gi, (_, host: string) => {
    return host.replace(/\./g, ' dot ');
  });

  // Currency: Rs. 1,500 / Rs 500 / INR 2,500 / ₹1,200 -> "1500 rupees"
  out = out.replace(/(?:Rs\.?|INR|₹)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi, (_, amt: string) => {
    const cleanNum = amt.replace(/,/g, '');
    return `${cleanNum} rupees`;
  });

  // Dates: YYYY-MM-DD or DD/MM/YYYY
  out = out.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y: string, m: string, d: string) => {
    const monthName = MONTHS[Math.max(0, Math.min(11, parseInt(m, 10) - 1))] || m;
    return `${parseInt(d, 10)} ${monthName} ${y}`;
  });
  out = out.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_, d: string, m: string, y: string) => {
    const monthName = MONTHS[Math.max(0, Math.min(11, parseInt(m, 10) - 1))] || m;
    return `${parseInt(d, 10)} ${monthName} ${y}`;
  });

  // Times: 10:30 AM / 4:05 p.m. / 14:30
  out = out.replace(/\b(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?\b/gi, (_, h: string, min: string, ampm?: string) => {
    const minPart = min === '00' ? '' : ` ${min}`;
    const period = ampm
      ? ` ${ampm.replace(/\./g, '').toUpperCase().split('').join(' ')}`
      : '';
    return `${h}${minPart}${period}`;
  });

  // Phone numbers: +91 9876543210 or 10-digit mobile numbers -> spaced digits
  out = out.replace(/(?:\+?(\d{1,3})[\s-]?)?(\d{10})\b/g, (_, cc: string | undefined, num: string) => {
    const prefix = cc ? `plus ${spellDigits(cc)} ` : '';
    return `${prefix}${spellDigits(num.slice(0, 5))}, ${spellDigits(num.slice(5))}`;
  });

  // Abbreviations
  out = out
    .replace(/\bDr\./g, 'Doctor')
    .replace(/\bMr\./g, 'Mister')
    .replace(/\bMrs\./g, 'Missus')
    .replace(/\bMs\./g, 'Miss')
    .replace(/\bvs\./gi, 'versus')
    .replace(/\betc\./gi, 'etcetera')
    .replace(/\bapprox\./gi, 'approximately')
    .replace(/\bSt\./g, 'Street');

  // Remove commas inside plain numbers (1,500 -> 1500)
  out = out.replace(/(\d),(?=\d)/g, '$1');

  return out.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// 3. Smart Voice Chunker
//    - First chunk: 20-40 chars at first clause boundary
//    - Later chunks: 80-150 chars ending at sentence boundaries, hard max 200
//    - Never splits on Rs., Dr., decimals (3.5), a.m./p.m., or inside quotes
// ---------------------------------------------------------------------------

const PROTECTED_ABBREV = /(?:Rs|Dr|Mr|Mrs|Ms|St|vs|etc|approx|a\.m|p\.m|A\.M|P\.M)$/i;

function isProtectedDot(text: string, dotIdx: number): boolean {
  const prev = text[dotIdx - 1] || '';
  const next = text[dotIdx + 1] || '';
  // Decimal like 3.5
  if (/\d/.test(prev) && /\d/.test(next)) return true;
  // a.m. / p.m. internal dot
  const around = text.slice(Math.max(0, dotIdx - 3), Math.min(text.length, dotIdx + 4));
  if (/^[ap]\.m\.?$/i.test(around.trim()) || /[ap]\.m\./i.test(around)) return true;
  // Known abbreviations ending at dotIdx
  const prefix = text.slice(Math.max(0, dotIdx - 10), dotIdx);
  if (PROTECTED_ABBREV.test(prefix)) return true;
  return false;
}

function findBoundaryPoints(text: string): Array<{ idx: number; isSentence: boolean }> {
  const points: Array<{ idx: number; isSentence: boolean }> = [];
  let inDoubleQuote = false;
  let inSingleQuote = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && text[i - 1] !== '\\') {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }
    if (ch === "'" && text[i - 1] !== '\\' && !(/\w/.test(text[i - 1] || '') && /\w/.test(text[i + 1] || ''))) {
      inSingleQuote = !inSingleQuote;
      continue;
    }
    if (inDoubleQuote || inSingleQuote) continue;

    if (ch === '.' || ch === '!' || ch === '?' || ch === '।') {
      if (ch === '.' && isProtectedDot(text, i)) continue;
      points.push({ idx: i + 1, isSentence: true });
    } else if (ch === ',' || ch === ';' || ch === '—' || ch === ':') {
      points.push({ idx: i + 1, isSentence: false });
    }
  }
  return points;
}

export function chunkForTts(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= 40) return [cleaned];

  const boundaries = findBoundaryPoints(cleaned);
  const chunks: string[] = [];
  let cursor = 0;

  // 1) First chunk: 20-40 chars at first clause/sentence boundary (fallback <= 40 word boundary)
  const firstBoundary = boundaries.find((b) => b.idx >= 20 && b.idx <= 40);
  if (firstBoundary) {
    chunks.push(cleaned.slice(0, firstBoundary.idx).trim());
    cursor = firstBoundary.idx;
  } else {
    // Look slightly wider up to 60 if a clause ends nearby, else cut at word boundary <= 40
    const nearBoundary = boundaries.find((b) => b.idx >= 15 && b.idx <= 55);
    if (nearBoundary) {
      chunks.push(cleaned.slice(0, nearBoundary.idx).trim());
      cursor = nearBoundary.idx;
    } else {
      let splitAt = cleaned.lastIndexOf(' ', 40);
      if (splitAt < 20) splitAt = Math.min(40, cleaned.length);
      chunks.push(cleaned.slice(0, splitAt).trim());
      cursor = splitAt;
    }
  }

  // 2) Subsequent chunks: 80-150 chars ending at sentence boundaries, hard max 200
  while (cursor < cleaned.length) {
    while (cursor < cleaned.length && cleaned[cursor] === ' ') cursor++;
    if (cursor >= cleaned.length) break;

    const remaining = cleaned.length - cursor;
    if (remaining <= 150) {
      chunks.push(cleaned.slice(cursor).trim());
      break;
    }

    const windowSent = boundaries.filter(
      (b) => b.isSentence && b.idx - cursor >= 80 && b.idx - cursor <= 150
    );
    let splitPoint = windowSent.length > 0 ? windowSent[windowSent.length - 1].idx : -1;

    if (splitPoint === -1) {
      // Allow up to hard max 200 for a sentence boundary
      const hardSent = boundaries.find(
        (b) => b.isSentence && b.idx - cursor > 150 && b.idx - cursor <= 200
      );
      if (hardSent) {
        splitPoint = hardSent.idx;
      }
    }

    if (splitPoint === -1) {
      // Fallback to clause boundary inside 80-200
      const clausePt = boundaries.filter(
        (b) => b.idx - cursor >= 80 && b.idx - cursor <= 200
      );
      if (clausePt.length > 0) {
        splitPoint = clausePt[clausePt.length - 1].idx;
      }
    }

    if (splitPoint === -1) {
      // Hard max 200 at word boundary (never inside quotes if avoidable)
      let cut = cleaned.lastIndexOf(' ', cursor + 200);
      if (cut <= cursor) cut = Math.min(cleaned.length, cursor + 200);
      splitPoint = cut;
    }

    chunks.push(cleaned.slice(cursor, splitPoint).trim());
    cursor = splitPoint;
  }

  return chunks.filter(Boolean);
}

// ---------------------------------------------------------------------------
// 4. Caller-in-a-Hurry Signal & Per-Agent Voice Prompt Additions
// ---------------------------------------------------------------------------

const HURRY_REGEX = /\b(jaldi|fast|hurry|quick|short|fatafat|time nahi|busy|seedha batao|cut it short)\b/i;

export function detectCallerInHurry(input: {
  transcript: string;
  audioDurationMs?: number | null;
}): { inHurry: boolean; wordsPerSec: number } {
  const words = input.transcript.trim().split(/\s+/).filter(Boolean).length;
  const durSec = input.audioDurationMs && input.audioDurationMs > 200 ? input.audioDurationMs / 1000 : 0;
  const wordsPerSec = durSec > 0 ? Math.round((words / durSec) * 100) / 100 : 0;
  const explicitCue = HURRY_REGEX.test(input.transcript);
  const fastRate = words >= 6 && wordsPerSec >= 3.2;
  return {
    inHurry: explicitCue || fastRate,
    wordsPerSec,
  };
}

export function buildVoicePersonaInstructions(input: {
  basePrompt?: string | null;
  inHurry?: boolean;
}): string {
  const rules = [
    'VOICE STYLE RULES:',
    '- Reply in 1 to 2 short spoken sentences max (under 30 words total).',
    '- Never read out entire menus or long lists at once — mention 2 to 3 top options and ask what the caller prefers.',
    '- Ask at most ONE question per turn.',
    '- Give the direct answer first, then ask if anything else is needed.',
    '- Never use markdown, bullet points, numbered lists, citation tags like [ID:0], asterisks, or emojis.',
  ];
  if (input.inHurry) {
    rules.push(
      '- CALLER IN A HURRY: Be extra concise (1 short sentence under 15 words), skip pleasantries and fillers, give the direct answer immediately.'
    );
  }
  return input.basePrompt ? `${input.basePrompt.trim()}\n\n${rules.join('\n')}` : rules.join('\n');
}
