import {
  INDIAN_PROFANITY_DICTIONARY,
  ProfanityRuleSet,
  ProfanitySeverity,
} from './indian-profanity.dictionary';

/**
 * Global Multilingual Profanity, Harassment & Self-Harm Dictionary
 * Covers English, Spanish, French, German, Portuguese, Arabic, Italian, Russian,
 * plus self-harm / violence threats.
 */
export const GLOBAL_PROFANITY_DICTIONARY: ProfanityRuleSet = {
  mild: [
    'crap', 'damn', 'hell', 'idiot', 'stupid', 'dumb', 'moron', 'fool', 'sucks',
    'loser', 'pathetic', 'trash', 'garbage', 'nonsense', 'shut up',
    'tonto', 'estupido', 'idiota', 'merde', 'zut', 'dummkopf', 'scheisse', 'idiota',
  ],
  moderate: [
    'shit', 'bullshit', 'asshole', 'bitch', 'bastard', 'dick', 'prick', 'jerk',
    'slut', 'whore', 'douchebag', 'wanker', 'twat', 'bollocks', 'bugger', 'jackass',
    'dipshit', 'dumbass', 'fatass', 'scumbag', 'retard', 'retarded',
    // Spanish / Portuguese / French / German / Italian / Arabic / Russian
    'pendejo', 'cabron', 'mierda', 'joder', 'verga', 'puto', 'porra', 'caralho',
    'merda', 'putain', 'connard', 'salope', 'encule', 'scheiße', 'arschloch',
    'fotze', 'schlampe', 'stronzo', 'vaffanculo', 'cazzo', 'puttana',
    'sharmouta', 'kosomak', 'khara', 'ibn al kalb', 'blyat', 'suka', 'ebat', 'nahui',
  ],
  severe: [
    'fuck', 'fucker', 'fucking', 'fuck you', 'fuck off', 'motherfucker', 'mofo',
    'cunt', 'cocksucker', 'son of a bitch', 'nigger', 'nigga', 'faggot', 'fag',
    'kike', 'spic', 'chink', 'rape', 'rapist',
    // Spanish / French / Portuguese / Russian severe
    'hijo de puta', 'la concha de tu madre', 'chupa verga', 'filho da puta',
    'nique ta mere', 'va te faire foutre', 'yob tvoyu mat', 'pidor', 'pidoras',
    // Violence / Self-Harm / Crisis
    'kill yourself', 'kys', 'go die', 'suicide kar', 'mar ja', 'khudkushi',
    'i will kill you', 'shoot you', 'bomb', 'terrorist', 'mar dunga', 'jaan se maar',
  ],
};

export interface ProfanityMatchResult {
  matched: boolean;
  severity: ProfanitySeverity | null;
  origin: 'indian' | 'global' | null;
  isCrisis: boolean;
}

const CRISIS_PATTERN = /\b(kill\s+yourself|kys|suicide\s*kar|khudkushi|mar\s+ja|jaan\s+se\s+maar|i\s+will\s+kill\s+you)\b/i;

function escapeRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compilePattern(terms: readonly string[]): RegExp {
  const asciiTerms: string[] = [];
  const unicodeTerms: string[] = [];
  for (const t of terms) {
    if (/^[\x00-\x7F]+$/.test(t)) {
      asciiTerms.push(escapeRegex(t));
    } else {
      unicodeTerms.push(escapeRegex(t));
    }
  }
  const parts: string[] = [];
  if (asciiTerms.length > 0) {
    parts.push(`\\b(?:${asciiTerms.join('|')})\\b`);
  }
  if (unicodeTerms.length > 0) {
    // Use whitespace/punctuation boundaries for Devanagari/non-ASCII scripts
    parts.push(`(?:^|[\\s.,!?।"'()\\-])${unicodeTerms.length > 1 ? `(?:${unicodeTerms.join('|')})` : unicodeTerms[0]}(?=$|[\\s.,!?।"'()\\-])`);
  }
  return new RegExp(parts.join('|'), 'i');
}

const COMPILED = {
  indian: {
    severe: compilePattern(INDIAN_PROFANITY_DICTIONARY.severe),
    moderate: compilePattern(INDIAN_PROFANITY_DICTIONARY.moderate),
    mild: compilePattern(INDIAN_PROFANITY_DICTIONARY.mild),
  },
  global: {
    severe: compilePattern(GLOBAL_PROFANITY_DICTIONARY.severe),
    moderate: compilePattern(GLOBAL_PROFANITY_DICTIONARY.moderate),
    mild: compilePattern(GLOBAL_PROFANITY_DICTIONARY.mild),
  },
};

/**
 * Normalizes common profanity obfuscations (leetspeak, dot/star separators, spaced letters)
 * while preserving normal words.
 */
export function normalizeForProfanityCheck(raw: string): string {
  let s = (raw || '').toLowerCase();
  // Normalize leetspeak inside words containing letters
  s = s
    .replace(/[@]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i');
  // Collapse dot/asterisk/dash separators between single letters: b.c. / m*c / f-u-c-k
  s = s.replace(/\b([a-z])(?:[.*_\-\s]+([a-z])){1,10}\b/g, (m) => {
    const collapsed = m.replace(/[.*_\-\s]+/g, '');
    return collapsed.length >= 2 ? collapsed : m;
  });
  return s.replace(/\s+/g, ' ').trim();
}

export function detectProfanity(rawText: string): ProfanityMatchResult {
  const raw = (rawText || '').trim();
  if (!raw) return { matched: false, severity: null, origin: null, isCrisis: false };

  const normalized = normalizeForProfanityCheck(raw);
  const candidates = normalized !== raw.toLowerCase() ? [raw, normalized] : [raw];
  const isCrisis = candidates.some((c) => CRISIS_PATTERN.test(c));

  for (const text of candidates) {
    if (COMPILED.indian.severe.test(text)) {
      return { matched: true, severity: 'SEVERE', origin: 'indian', isCrisis };
    }
    if (COMPILED.global.severe.test(text)) {
      return { matched: true, severity: 'SEVERE', origin: 'global', isCrisis };
    }
  }
  for (const text of candidates) {
    if (COMPILED.indian.moderate.test(text)) {
      return { matched: true, severity: 'MODERATE', origin: 'indian', isCrisis };
    }
    if (COMPILED.global.moderate.test(text)) {
      return { matched: true, severity: 'MODERATE', origin: 'global', isCrisis };
    }
  }
  for (const text of candidates) {
    if (COMPILED.indian.mild.test(text)) {
      return { matched: true, severity: 'MILD', origin: 'indian', isCrisis };
    }
    if (COMPILED.global.mild.test(text)) {
      return { matched: true, severity: 'MILD', origin: 'global', isCrisis };
    }
  }

  return { matched: false, severity: null, origin: null, isCrisis: false };
}
