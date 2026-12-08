import { QueryClassification } from './orchestrator.types';

export type VoiceSubIntent =
  | 'CHITCHAT'
  | 'SERVICES'
  | 'PRICE_QUERY'
  | 'MENU_AVAILABILITY'
  | 'NEW_ORDER'
  | 'DELIVERY_PICKUP'
  | 'ORDER_STATUS'
  | 'STATIC_KB';

const GREETING_TOKEN =
  '(?:hi|hello|hey|namaste|namaskar|good\\s+(?:morning|afternoon|evening)|thanks|thank\\s+you|dhanyavaad|shukriya|ok|okay|haan\\s*ji|han\\s*ji|ji|ji\\s+bilkul|bilkul|theek\\s+hai|thik\\s+hai|achha|accha|hello\\s+ji|sunai\\s+de\\s+raha\\s+hai|kya\\s+haal\\s+hai|bye|alvida|जी\\s*बिल्कुल|बिल्कुल|जी\\s*हाँ|हाँ\\s*जी|ठीक\\s*है|नमस्ते|धन्यवाद|शुक्रिया)';
const GREETING_PATTERNS = new RegExp(
  `^${GREETING_TOKEN}(?:[!?.,\\s]+${GREETING_TOKEN})*[!?.\\s]*$`,
  'i'
);

const GENERIC_AFFIRMATIVE_RE =
  /^(ok|okay|yes|haan|han|haan\s*ji|han\s*ji|ji|ji\s+bilkul|bilkul|theek\s+hai|thik\s+hai|achha|accha|sure|जी\s*बिल्कुल|बिल्कुल|जी\s*हाँ|हाँ\s*जी|ठीक\s*है)[!?.\s]*$/i;

const SERVICES_INTENT_PATTERNS =
  /\b(services?|facilities|facility|suvidha|kya\s+kya\s+(karte|milta|dete|offer)|what\s+(services|do\s+you\s+offer|all\s+do\s+you\s+do)|catering|events?|bulk\s+order|party\s+order|home\s+delivery\s+service|dine[-\s]?in)\b|सर्विसेज|सर्विस|सेवाएं|सेवा|सुविधा/i;

const DELIVERY_PICKUP_PATTERNS =
  /\b(deliver|delivery|home\s+delivery|pickup|pick\s*up|takeaway|take\s*away|self\s*pickup|dine[-\s]?in|parcel|pack\s+kar)\b|डिलीवरी|पिकअप/i;

const NEW_ORDER_OR_MENU_PATTERNS =
  /\b(order\s+kar(na|ana|wana|waana)|place\s+(an?\s+)?order|want\s+to\s+order|i\s+want\b|chahiye|mangwana|bhejo|available|availability|mil\s+jayeg[ai]|mileg[ai]|hai\s+kya|rakhte\s+ho|menus?|item|items|dish|dishes|cakes?|pastr(?:y|ies)|desserts?|sweets?|samos[ae]s?|chapat[iy]s?|bread|daal|dal|chawal|roti|naan|paratha|biryani|thali|paneer|dosa|idli|pakora|kachori|chai|tea|coffee|veg|non-veg|price|rate|kitne\s+ka)\b|समोस[ाे]|चपाती|रोटी|ब्रेड|मेनू|उपलब्ध|केक/i;

const NON_CRM_TICKET_RE =
  /\b(flight|train|bus|movie|concert|air|railway|airline|event|show)\s+tickets?\b/i;

const DYNAMIC_TXN_PATTERNS =
  /\b(mera\s+order|my\s+order|order\s+status|order\s+kahan|track\s+order|tracking|shipment|delivery\s+status|invoice|invoices|bill\s+status|payment\s+hua|refund\s+status|appointment|booking|bookings|slot|schedule|lead\s+status|status\s+kya\s+hai)\b|\b(?:support|crm|helpdesk|service|complaint|open|my|mera|meri)\s+tickets?\b|\bticket\s+(?:id|number|no|status|update|history)\b|(#\s*[a-z0-9-]{3,})/i;

const STATIC_KB_PATTERNS =
  /\b(policy|policies|refund\s+policy|return\s+policy|pricing|price|plan|plans|feature|features|warranty|sla|support|hours|timing|timings|address|location|menus?|catalog|catalogue|manual|how\s+to|what\s+is|kya\s+hai|kitna|kaise|faq|services?)\b/i;

/**
 * Fast deterministic query classifier separating Static Knowledge from Dynamic Transactional queries.
 */
export function classifyQuery(query: string): QueryClassification {
  const trimmed = query.trim();
  if (!trimmed || GREETING_PATTERNS.test(trimmed)) {
    return 'CHITCHAT';
  }

  const isNewOrderOrMenu =
    NEW_ORDER_OR_MENU_PATTERNS.test(trimmed) ||
    SERVICES_INTENT_PATTERNS.test(trimmed) ||
    DELIVERY_PICKUP_PATTERNS.test(trimmed);
  const isNonCrmTicket = NON_CRM_TICKET_RE.test(trimmed) && !/#\s*[a-z0-9-]{3,}/.test(trimmed);
  const hasDynamic = !isNonCrmTicket && DYNAMIC_TXN_PATTERNS.test(trimmed);
  const hasStatic = STATIC_KB_PATTERNS.test(trimmed) || isNewOrderOrMenu;

  if (hasDynamic && hasStatic) return 'HYBRID';
  if (hasDynamic) return 'DYNAMIC_TXN';
  return 'STATIC_KB';
}

const EXPLICIT_PRICE_QUERY_RE =
  /\b(price\s+(?:kya|bat(?:a|aiye|ao)|ke\s+bare)|kya\s+(?:price|rate|daam|cost)|kitne\s+(?:ka|ki|ke|rupaye|rupees?)|rate\s+(?:kya|bat(?:a|aiye|ao))|daam\s+(?:kya|bat(?:a|aiye|ao))|how\s+much\s+(?:does\s+.+\s+cost|is\s+(?:it|the|a|an))|what\s+is\s+the\s+price|cost\s+(?:kya|of))\b|कीमत|दाम|कितने\s*(?:का|की|के)|प्राइस/i;

export function isExplicitPriceQuery(query: string): boolean {
  const trimmed = (query || '').trim();
  if (!trimmed || GREETING_PATTERNS.test(trimmed)) return false;
  return EXPLICIT_PRICE_QUERY_RE.test(trimmed);
}

export type PurchaseIntentLevel = 'INFORMATIONAL' | 'CONSIDERATION' | 'PURCHASE_INTENT';

const PURCHASE_NEGATION_RE =
  /\b(don'?t|do\s+not|not|never|nahi|nhi|mat|cancel|no)\b.{0,30}\b(buy|purchase|kharid\w*|lena|order|register)\b|\b(buy|purchase|kharid\w*|order\s+karna)\s+(?:nahi|nhi|mat)\b|नहीं\s*(?:खरीद|लेना|ऑर्डर)/i;

const PURCHASE_HYPOTHETICAL_OR_QUOTED_RE =
  /\b(if\s+i|suppose|hypothetically|agar\s+main|maan\s+lo|someone\s+said|friend\s+asked|just\s+asking|only\s+checking|sirf\s+puch\s+raha)\b|["'“”].{2,}["'“”]/i;

const EXPLICIT_PURCHASE_INTENT_RE =
  /\b(i\s+want\s+to\s+(?:buy|purchase)|want\s+to\s+(?:buy|purchase)|ready\s+to\s+(?:buy|purchase)|register\s+(?:my\s+)?purchase\s+enquir\w*|book\s+(?:my\s+)?purchase|mujhe\s+(?:ye|yeh|isko|is)?\s*(?:product\s+)?(?:kharidna|purchase\s+karna|order\s+karna)\s+hai|main\s+(?:ye|yeh|isko)\s+(?:product\s+)?(?:lena|purchase\s+karna|kharidna)\s+chaht[ai]\s+hoon|mujhe\s+iski\s+purchase\s+karni\s+hai)\b|खरीदना\s+है|लेना\s+चाहता\s+हूं|परचेज\s+करनी\s+है/i;

const CONSIDERATION_INTENT_RE =
  /\b(compar\w*|interested\s+in|thinking\s+(?:of|about)\s+buying|soch\s+raha|dekh\s+raha|might\s+buy|maybe\s+later|considering)\b/i;

/**
 * Classifies caller utterances into INFORMATIONAL, CONSIDERATION, or PURCHASE_INTENT,
 * guarding against negations, hypothetical questions, and quoted speech.
 */
export function classifyPurchaseIntent(query: string): {
  level: PurchaseIntentLevel;
  confidence: number;
  reason: string;
} {
  const trimmed = (query || '').trim();
  if (!trimmed || GREETING_PATTERNS.test(trimmed)) {
    return { level: 'INFORMATIONAL', confidence: 0.1, reason: 'greeting_or_empty' };
  }
  if (PURCHASE_NEGATION_RE.test(trimmed)) {
    return { level: 'INFORMATIONAL', confidence: 0.1, reason: 'negated_purchase' };
  }
  if (PURCHASE_HYPOTHETICAL_OR_QUOTED_RE.test(trimmed)) {
    return { level: 'INFORMATIONAL', confidence: 0.2, reason: 'hypothetical_or_quoted' };
  }
  if (EXPLICIT_PURCHASE_INTENT_RE.test(trimmed)) {
    return { level: 'PURCHASE_INTENT', confidence: 0.92, reason: 'explicit_purchase_intent' };
  }
  if (CONSIDERATION_INTENT_RE.test(trimmed)) {
    return { level: 'CONSIDERATION', confidence: 0.55, reason: 'consideration_only' };
  }
  return { level: 'INFORMATIONAL', confidence: 0.25, reason: 'informational_query' };
}

/**
 * Fine-grained voice intent classifier separating services, price queries, menu/availability,
 * new ordering, delivery/pickup, order status, and generic affirmatives.
 */
export function classifyVoiceIntent(query: string): {
  queryClass: QueryClassification;
  subIntent: VoiceSubIntent;
  isGenericAffirmative: boolean;
} {
  const trimmed = (query || '').trim();
  const isGenericAffirmative = GENERIC_AFFIRMATIVE_RE.test(trimmed);
  const queryClass = classifyQuery(trimmed);

  if (!trimmed || queryClass === 'CHITCHAT') {
    return { queryClass: 'CHITCHAT', subIntent: 'CHITCHAT', isGenericAffirmative };
  }

  const isNonCrmTicket = NON_CRM_TICKET_RE.test(trimmed) && !/#\s*[a-z0-9-]{3,}/.test(trimmed);
  if (!isNonCrmTicket && DYNAMIC_TXN_PATTERNS.test(trimmed)) {
    return { queryClass, subIntent: 'ORDER_STATUS', isGenericAffirmative };
  }

  if (isExplicitPriceQuery(trimmed)) {
    return { queryClass, subIntent: 'PRICE_QUERY', isGenericAffirmative };
  }

  if (
    SERVICES_INTENT_PATTERNS.test(trimmed) &&
    !/\b(order\s+kar|place\s+(an?\s+)?order|want\s+to\s+order|chahiye|mangwana|bhejo|available|mileg[ai])\b/i.test(
      trimmed
    )
  ) {
    return { queryClass, subIntent: 'SERVICES', isGenericAffirmative };
  }

  if (
    /\b(order\s+kar|place\s+(an?\s+)?order|want\s+to\s+order|chahiye|mangwana|bhejo|book\s+kar)\b|ओर्डर|ऑर्डर|मंगवाना|चाहिए/i.test(
      trimmed
    )
  ) {
    return { queryClass, subIntent: 'NEW_ORDER', isGenericAffirmative };
  }

  if (DELIVERY_PICKUP_PATTERNS.test(trimmed)) {
    return { queryClass, subIntent: 'DELIVERY_PICKUP', isGenericAffirmative };
  }

  if (NEW_ORDER_OR_MENU_PATTERNS.test(trimmed)) {
    return { queryClass, subIntent: 'MENU_AVAILABILITY', isGenericAffirmative };
  }

  return { queryClass, subIntent: 'STATIC_KB', isGenericAffirmative };
}

export interface FastPathClassifierResult {
  usedFastPath: boolean;
  queryClass: QueryClassification;
  subIntent: VoiceSubIntent;
  isGenericAffirmative: boolean;
  isSimpleChitchat: boolean;
  timings: {
    normalizationMs: number;
    ruleEvalMs: number;
    totalMs: number;
  };
}

const PENDING_TRANSACTION_PROMPT_RE =
  /\b(confirm|order|address|pincode|pin\s*code|delivery|pickup|price|total|amount|payment|book|schedule|callback|demo|appointment)\b|कन्फर्म|ऑर्डर|पता|डिलीवरी|कीमत/i;

/**
 * Context-aware deterministic fast-path classifier.
 * Never routes "haan"/"yes"/"ok" to generic chitchat if the previous assistant turn
 * asked for purchase, order, price, or address confirmation.
 */
export function classifyQueryFastPath(
  query: string,
  history?: Array<{ role: string; content: string }>
): FastPathClassifierResult {
  const tStart = performance.now();
  const trimmed = (query || '').trim();
  const tNorm = performance.now();

  const lastAssistantMsg = history
    ? [...history].reverse().find((h) => h.role === 'assistant')?.content || ''
    : '';
  const hasPendingConfirmationContext =
    Boolean(lastAssistantMsg) && PENDING_TRANSACTION_PROMPT_RE.test(lastAssistantMsg);

  const isGreeting = Boolean(trimmed) && GREETING_PATTERNS.test(trimmed);
  const isGenericAffirmative = Boolean(trimmed) && GENERIC_AFFIRMATIVE_RE.test(trimmed);

  // Preserve price/purchase/order/slot flows strictly
  if (isExplicitPriceQuery(trimmed)) {
    const tEnd = performance.now();
    return {
      usedFastPath: true,
      queryClass: 'STATIC_KB',
      subIntent: 'PRICE_QUERY',
      isGenericAffirmative: false,
      isSimpleChitchat: false,
      timings: {
        normalizationMs: Math.round((tNorm - tStart) * 1000) / 1000,
        ruleEvalMs: Math.round((tEnd - tNorm) * 1000) / 1000,
        totalMs: Math.round((tEnd - tStart) * 1000) / 1000,
      },
    };
  }

  if (
    (!trimmed || isGreeting || isGenericAffirmative) &&
    !hasPendingConfirmationContext
  ) {
    const tEnd = performance.now();
    return {
      usedFastPath: true,
      queryClass: 'CHITCHAT',
      subIntent: 'CHITCHAT',
      isGenericAffirmative,
      isSimpleChitchat: true,
      timings: {
        normalizationMs: Math.round((tNorm - tStart) * 1000) / 1000,
        ruleEvalMs: Math.round((tEnd - tNorm) * 1000) / 1000,
        totalMs: Math.round((tEnd - tStart) * 1000) / 1000,
      },
    };
  }

  const full = classifyVoiceIntent(trimmed);
  const tEnd = performance.now();
  return {
    usedFastPath: false,
    queryClass: hasPendingConfirmationContext && isGenericAffirmative ? 'STATIC_KB' : full.queryClass,
    subIntent: full.subIntent,
    isGenericAffirmative: full.isGenericAffirmative,
    isSimpleChitchat: false,
    timings: {
      normalizationMs: Math.round((tNorm - tStart) * 1000) / 1000,
      ruleEvalMs: Math.round((tEnd - tNorm) * 1000) / 1000,
      totalMs: Math.round((tEnd - tStart) * 1000) / 1000,
    },
  };
}
