import {
  FollowUpIntentType,
  IntentDetectionContext,
  IntentDetectionResult,
} from './followup.types';

const NEGATION_PATTERNS: RegExp[] = [
  /\b(?:don'?t|do not|never|no|not)\s+(?:want|need|schedule|book|call|callback|follow[\s-]?up)\b/i,
  /\bno\s+(?:callback|follow[\s-]?up|demo|appointment)\b/i,
  /\b(?:callback|call|demo|appointment|follow[\s-]?up)\s+(?:nahi|mat|na)\s*(?:chahiye|karna|karo|kijiye|book)?\b/i,
  /\b(?:nahi|mat)\s+(?:call|phone|callback|book|schedule)\s*(?:karna|karo|kijiye|chahiye)?\b/i,
  /\bmujhe\s+(?:koi\s+)?(?:callback|call|follow[\s-]?up|demo)\s+nahi\s+chahiye\b/i,
  /\bcancel\s+(?:my\s+)?(?:callback|demo|appointment|follow[\s-]?up)\b/i,
];

const HYPOTHETICAL_PATTERNS: RegExp[] = [
  /\b(?:if i were to|suppose i|hypothetically|just wondering if|what if i|in case i ever)\b/i,
  /\b(?:agar\s+(?:kabhi|mujhe)\s+.*?\b(?:chahiye\s+hota|karna\s+hota|padta))\b/i,
  /\b(?:maan\s+lo|socho\s+agar)\b/i,
];

const QUOTED_PATTERNS: RegExp[] = [
  /["'“”‘’][^"'“”‘’]*(?:call\s+me|callback|demo|appointment|follow[\s-]?up|call\s+kar|phone\s+karna)[^"'“”‘’]*["'“”‘’]/i,
  /\b(?:he|she|they|someone|customer|friend)\s+said\b/i,
  /\b(?:usne|unhone|kisi\s+ne)\s+(?:bola|kaha)\b/i,
];

const CONDITIONAL_PATTERNS: RegExp[] = [
  /\bonly\s+if\b/i,
  /\bif\s+(?:the\s+)?(?:price|discount|manager|team|offer|budget|stock|approval)\b/i,
  /\bagar\s+(?:price|discount|rate|offer|approval|budget|stock)\b/i,
  /\bjab\s+(?:confirm|approve|ready)\s+ho\b/i,
];

const DEMO_PATTERNS: RegExp[] = [
  /\b(?:book|schedule|arrange|set\s*up|want|need)\s+(?:a\s+|an\s+|the\s+)?demo\b/i,
  /\bdemo\s+(?:book|schedule|kar|chahiye|dekhna|lena)\b/i,
  /\bproduct\s+demo\b/i,
];

const APPOINTMENT_PATTERNS: RegExp[] = [
  /\b(?:book|schedule|fix|set\s*up|want|need)\s+(?:an?\s+)?appointment\b/i,
  /\bappointment\s+(?:book|schedule|fix|kar|chahiye)\b/i,
  /\b(?:meeting|consultation|slot)\s+(?:book|schedule|fix)\b/i,
];

const PRICE_FOLLOWUP_PATTERNS: RegExp[] = [
  /\b(?:confirm|check|verify)\s+(?:the\s+)?price\b.*\b(?:call|callback|batana|bata|whatsapp|update|let me know)\b/i,
  /\bprice\s+(?:confirm|check|pata)\s+kar(?:ke)?\s+(?:mujhe\s+)?(?:baad\s+mein\s+)?(?:batana|call|whatsapp|bata\s+dena)\b/i,
  /\b(?:quote|quotation|pricing|rate)\s+(?:confirm|bhej|send|call)\b/i,
];

const CALLBACK_PATTERNS: RegExp[] = [
  /\b(?:schedule|arrange|book|request|want|need)\s+(?:a\s+)?(?:call[\s-]?back|follow[\s-]?up)\b/i,
  /\bcall\s+me\s+(?:back|tomorrow|today|later|on\s+\w+|at\s+\d+)\b/i,
  /\b(?:callback|call[\s-]?back)\s+(?:karna|kar\s+dena|kar\s+lena|chahiye|schedule)\b/i,
  /\b(?:call|phone)\s+(?:kar\s+lena|kar\s+dena|karna|kijiye)\b/i,
  /\bbaad\s+mein\s+(?:baat\s+karni|call|phone)\b/i,
  /\b(?:kal|aaj|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.*\b(?:call|phone|callback)\b/i,
];

const PURCHASE_INTEREST_PATTERNS: RegExp[] = [
  /\b(?:want|would like|interested|planning)\s+to\s+(?:buy|purchase|order)\b/i,
  /\b(?:khareedna|lena|order\s+karna|buy\s+karna)\s+(?:hai|chahta|chahti)\b/i,
  /\bi\s+want\s+this\s+product\b/i,
];

const INTERNAL_SALES_FOLLOWUP_PATTERNS: RegExp[] = [
  /\binternal\s+sales\s+follow[\s-]?up\b/i,
  /\bsales\s+team\s+(?:review|follow[\s-]?up)\b/i,
];

function collectMatches(utterance: string, patterns: RegExp[], label: string): string[] {
  const hits: string[] = [];
  for (const pattern of patterns) {
    if (pattern.test(utterance)) {
      hits.push(`${label}:${pattern.source.slice(0, 32)}`);
    }
  }
  return hits;
}

/**
 * Multilingual follow-up & booking intent detector (English, Hindi, Hinglish).
 * Enforces strict separation between purchase interest / internal sales tasks
 * and explicit customer-requested callbacks/appointments/demos.
 */
export function detectFollowUpIntent(
  utterance: string,
  _context?: IntentDetectionContext
): IntentDetectionResult {
  const text = (utterance ?? '').trim();
  const matchedSignals: string[] = [];

  if (!text) {
    return {
      intentType: 'NO_FOLLOWUP',
      confidence: 1,
      isNegated: false,
      isHypothetical: false,
      isQuoted: false,
      isConditional: false,
      requiresCustomerCallback: false,
      requiresInternalTask: false,
      matchedSignals: ['EMPTY_UTTERANCE'],
      rawUtterance: text,
    };
  }

  const negationHits = collectMatches(text, NEGATION_PATTERNS, 'NEGATION');
  const hypotheticalHits = collectMatches(text, HYPOTHETICAL_PATTERNS, 'HYPOTHETICAL');
  const quotedHits = collectMatches(text, QUOTED_PATTERNS, 'QUOTED');
  const conditionalHits = collectMatches(text, CONDITIONAL_PATTERNS, 'CONDITIONAL');

  const isNegated = negationHits.length > 0;
  const isHypothetical = hypotheticalHits.length > 0;
  const isQuoted = quotedHits.length > 0;
  const isConditional = conditionalHits.length > 0;

  matchedSignals.push(...negationHits, ...hypotheticalHits, ...quotedHits, ...conditionalHits);

  if (isNegated || isHypothetical || isQuoted) {
    return {
      intentType: 'NO_FOLLOWUP',
      confidence: 0.95,
      isNegated,
      isHypothetical,
      isQuoted,
      isConditional,
      requiresCustomerCallback: false,
      requiresInternalTask: false,
      matchedSignals,
      rawUtterance: text,
    };
  }

  const demoHits = collectMatches(text, DEMO_PATTERNS, 'DEMO');
  const appointmentHits = collectMatches(text, APPOINTMENT_PATTERNS, 'APPOINTMENT');
  const priceHits = collectMatches(text, PRICE_FOLLOWUP_PATTERNS, 'PRICE');
  const callbackHits = collectMatches(text, CALLBACK_PATTERNS, 'CALLBACK');
  const purchaseHits = collectMatches(text, PURCHASE_INTEREST_PATTERNS, 'PURCHASE');
  const internalHits = collectMatches(text, INTERNAL_SALES_FOLLOWUP_PATTERNS, 'INTERNAL');

  let intentType: FollowUpIntentType = 'NO_FOLLOWUP';
  let confidence = 0.5;

  if (demoHits.length > 0) {
    intentType = 'DEMO_BOOKING';
    confidence = 0.93;
    matchedSignals.push(...demoHits);
  } else if (appointmentHits.length > 0) {
    intentType = 'APPOINTMENT_BOOKING';
    confidence = 0.92;
    matchedSignals.push(...appointmentHits);
  } else if (priceHits.length > 0) {
    intentType = 'PRICE_FOLLOWUP';
    confidence = 0.91;
    matchedSignals.push(...priceHits);
  } else if (callbackHits.length > 0) {
    intentType = 'CUSTOMER_CALLBACK';
    confidence = 0.9;
    matchedSignals.push(...callbackHits);
  } else if (internalHits.length > 0) {
    intentType = 'INTERNAL_SALES_FOLLOWUP';
    confidence = 0.88;
    matchedSignals.push(...internalHits);
  } else if (purchaseHits.length > 0) {
    intentType = 'PURCHASE_INTEREST';
    confidence = 0.89;
    matchedSignals.push(...purchaseHits);
  }

  const isCustomerFacing =
    intentType === 'DEMO_BOOKING' ||
    intentType === 'APPOINTMENT_BOOKING' ||
    intentType === 'PRICE_FOLLOWUP' ||
    intentType === 'CUSTOMER_CALLBACK';

  // Conditional requests must not auto-schedule an unconditional customer callback without confirmation
  const requiresCustomerCallback = isCustomerFacing && !isConditional;
  const requiresInternalTask =
    intentType === 'PURCHASE_INTEREST' || intentType === 'INTERNAL_SALES_FOLLOWUP';

  return {
    intentType,
    confidence,
    isNegated,
    isHypothetical,
    isQuoted,
    isConditional,
    requiresCustomerCallback,
    requiresInternalTask,
    matchedSignals,
    rawUtterance: text,
  };
}
