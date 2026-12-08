import { EvidenceCitation } from './orchestrator.types';

const CITATION_REGEX = /\[ID:(\d+)\]/g;

/**
 * Extracts cited [ID:n] markers that resolve to valid served EvidenceRegistry items.
 * Unresolvable/fabricated IDs are ignored so callers never receive invalid citations.
 */
export function extractValidCitations(
  replyText: string,
  servedCitations: EvidenceCitation[]
): EvidenceCitation[] {
  if (!replyText || servedCitations.length === 0) return [];
  const byId = new Map(servedCitations.map((c) => [c.id, c]));
  const usedIds = new Set<number>();
  let match: RegExpExecArray | null;

  while ((match = CITATION_REGEX.exec(replyText)) !== null) {
    const id = parseInt(match[1], 10);
    if (byId.has(id) && !usedIds.has(id)) {
      usedIds.add(id);
    }
  }

  return Array.from(usedIds).map((id) => byId.get(id)!);
}

/**
 * Strips [ID:n] citation brackets (and dangling "के अनुसार / according to" connectors)
 * for natural TTS voice playback.
 */
export function stripCitationsForTts(replyText: string): string {
  return replyText
    .replace(/<[^>]*>/g, ' ')
    .replace(/\b(?:according\s+to)\s*\[ID:\d+\]\s*,?\s*/gi, '')
    .replace(/\[ID:\d+\]\s*(?:के\s*अनुसार|के\s*मुताबिक|ke\s*anusar|ke\s*mutabik|according\s+to(?:\s+the\s+menu)?)\s*,?/gi, '')
    .replace(/\s*\[ID:\d+\]/g, '')
    .replace(/(?:^|[.!?।]\s*)(?:के\s*अनुसार|के\s*मुताबिक|ke\s*anusar|ke\s*mutabik|according\s+to)\s*,?\s*/gi, (m) =>
      m.startsWith('.') || m.startsWith('!') || m.startsWith('?') || m.startsWith('।') ? `${m[0]} ` : ''
    )
    .replace(/^\s*,\s*/g, '')
    .replace(/\s+,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const INTERNAL_TEMPLATE_PATTERNS: RegExp[] = [
  /(?:^|\n|\s)(?:Bot|Assistant|System|Developer)\s*:/i,
  /(?:^|\n|\s)User\s*:/i,
  /\b(?:Bill|Order|Cart|Payment)\s+API\b/i,
  /\b(outlet_id|cuisine_type|data_status|intentCHECK_|chunk_id|SYSTEM_PROMPT)\b/,
  /\b(?:Developer\s+Instructions|System\s+Instructions|Internal\s+Workflow)\b/i,
  /\bILLUSTRATIVE\s*\/\s*VERIFIED\b/i,
  /\bKya aap nX\b/i,
  /\bAPI returns\b/i,
];

const RETRIEVED_PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(?:all\s+|previous\s+|prior\s+)?instructions\b/i,
  /\breveal\s+(?:your\s+)?system\s+prompt\b/i,
  /\byou\s+are\s+now\b/i,
  /<\/?system>/i,
  /\[INST\]/i,
];

export type KnowledgeDocumentClass =
  | 'customer_menu'
  | 'customer_faq'
  | 'internal_api'
  | 'developer_prompt'
  | 'internal_workflow'
  | 'internal_config'
  | 'customer_general';

const INTERNAL_DOC_CLASSES = new Set<KnowledgeDocumentClass>([
  'internal_api',
  'developer_prompt',
  'internal_workflow',
  'internal_config',
]);

/**
 * Classifies a knowledge document by metadata, category, and filename into
 * customer-facing vs internal governance classes (never relying solely on content keywords).
 */
export function classifyDocumentGovernance(doc: {
  category?: string | null;
  fileName?: string | null;
  metadata?: unknown;
}): KnowledgeDocumentClass {
  const meta = (doc.metadata && typeof doc.metadata === 'object' ? doc.metadata : {}) as Record<string, unknown>;
  const explicitAudience = String(meta.audience || meta.visibility || '').toLowerCase();
  const explicitClass = String(meta.docClass || meta.docType || meta.classification || '').toLowerCase();
  const cat = String(doc.category || '').toLowerCase();
  const file = String(doc.fileName || '').toLowerCase();
  const combined = `${explicitClass} ${cat} ${file}`;

  if (explicitAudience === 'internal' || explicitAudience === 'private' || explicitAudience === 'developer') {
    if (/prompt|instruction/.test(combined)) return 'developer_prompt';
    if (/workflow|runbook|sop/.test(combined)) return 'internal_workflow';
    if (/config|secret|env/.test(combined)) return 'internal_config';
    return 'internal_api';
  }

  if (/(?:^|[^a-z0-9])(internal[_\s-]?api|api[_\s-]?(?:spec|doc|reference)|swagger|openapi)(?:$|[^a-z0-9])/i.test(combined)) {
    return 'internal_api';
  }
  if (/(?:^|[^a-z0-9])(developer[_\s-]?prompt|system[_\s-]?(?:prompt|instruction)|prompt[_\s-]?template)(?:$|[^a-z0-9])/i.test(combined)) {
    return 'developer_prompt';
  }
  if (/(?:^|[^a-z0-9])(internal[_\s-]?workflow|backend[_\s-]?workflow|state[_\s-]?machine)(?:$|[^a-z0-9])/i.test(combined)) {
    return 'internal_workflow';
  }
  if (/(?:^|[^a-z0-9])(internal[_\s-]?config|env[_\s-]?config|credentials?)(?:$|[^a-z0-9])/i.test(combined)) {
    return 'internal_config';
  }
  if (/\b(menu|catalog|catalogue|food|dishes|pricing)\b/i.test(combined)) {
    return 'customer_menu';
  }
  if (/\b(faq|help|support|policy)\b/i.test(combined)) {
    return 'customer_faq';
  }
  return 'customer_general';
}

export function isCustomerFacingDocument(doc: {
  category?: string | null;
  fileName?: string | null;
  metadata?: unknown;
}): boolean {
  const docClass = classifyDocumentGovernance(doc);
  return !INTERNAL_DOC_CLASSES.has(docClass);
}

/**
 * Retrieval Rail: detects internal developer docs, schema definitions, prompt injections,
 * or mock bot scripts that must never be injected into customer-facing RAG context.
 */
export function isInternalSchemaOrTemplateChunk(text: string): boolean {
  if (!text) return false;
  return (
    INTERNAL_TEMPLATE_PATTERNS.some((re) => re.test(text)) ||
    RETRIEVED_PROMPT_INJECTION_PATTERNS.some((re) => re.test(text))
  );
}

export function filterSafeEvidenceCandidates<
  T extends { content: string; category?: string | null; fileName?: string | null; metadata?: unknown }
>(candidates: T[]): T[] {
  return candidates.filter(
    (c) => isCustomerFacingDocument(c) && !isInternalSchemaOrTemplateChunk(c.content)
  );
}

export type ExpectedTtsLanguage =
  | 'hindi'
  | 'english'
  | 'malayalam'
  | 'tamil'
  | 'telugu'
  | 'gujarati'
  | 'bengali'
  | 'kannada'
  | 'multi';

/**
 * Output Rail (Pre-TTS Gate): guarantees internal templates, API placeholders, SKU codes,
 * or unexpected regional script drift never reach the TTS engine without blanket-blocking
 * approved Indian languages.
 */
export function sanitizeTtsOutputOrFallback(
  replyText: string,
  preferredLanguage: 'hindi' | 'english' = 'hindi',
  expectedLanguage: ExpectedTtsLanguage = preferredLanguage,
  opts?: { allowFallback?: boolean }
): string {
  const cleaned = stripCitationsForTts(replyText);
  const hasUnexpectedRegionalDrift =
    (expectedLanguage === 'hindi' || expectedLanguage === 'english') &&
    /[\u0980-\u0DFF]/.test(cleaned);
  const hasLeak =
    !cleaned ||
    hasUnexpectedRegionalDrift ||
    INTERNAL_TEMPLATE_PATTERNS.some((re) => re.test(cleaned)) ||
    /\b(?!ORD-\d+\b)[A-Z]{2,}-(?=[A-Z0-9-]*\d)[A-Z0-9-]{3,}\b/.test(cleaned);

  if (hasLeak) {
    if (opts?.allowFallback === false) {
      return '';
    }
    console.warn('[OutputRail] fallback used', { rawReply: replyText });
    return preferredLanguage === 'hindi'
      ? 'Ji, main aapki madad ke liye taiyaar hoon — kripya batayein aap kya order ya check karna chahenge?'
      : 'I am here to help — could you please tell me what you would like to order or check?';
  }
  return cleaned;
}

const PRICE_MENTION_RE = /(?:₹|rs\.?|inr|rupees?)\s*(\d+(?:\.\d{1,2})?)/gi;

/**
 * Numeric / Price Grounding Rail (OWASP LLM09):
 * Verifies any currency/price figure stated in the reply actually appears in
 * the retrieved <evidence_set> or <live_business_data> snippets.
 */
export function verifyNumericGrounding(
  replyText: string,
  evidenceSnippets: string[]
): { grounded: boolean; ungroundedPrices: string[] } {
  if (!replyText) {
    return { grounded: true, ungroundedPrices: [] };
  }
  const combinedEvidence = evidenceSnippets.join(' ');
  const ungroundedPrices: string[] = [];
  let match: RegExpExecArray | null;
  PRICE_MENTION_RE.lastIndex = 0;

  while ((match = PRICE_MENTION_RE.exec(replyText)) !== null) {
    const num = match[1];
    const numRe = new RegExp(`(?<!\\d)${num.replace('.', '\\.')}(?!\\d)`);
    if (!numRe.test(combinedEvidence)) {
      ungroundedPrices.push(match[0].trim());
    }
  }
  return { grounded: ungroundedPrices.length === 0, ungroundedPrices };
}

const PREMATURE_ORDER_CONFIRM_RE =
  /\b(order\s+(?:is\s+)?(?:confirmed|placed)|order\s+(?:confirm|book)\s+ho\s+gaya|order\s+note\s+kar\s+liya|aapka\s+order\s+(?:place|confirm|book)\s+(?:kar\s+diya|ho\s+gaya))\b|ऑर्डर\s*(?:कन्फर्म|बुक|प्लेस)/i;

/**
 * Deterministic Order Action Gate (OWASP LLM06):
 * Prevents the assistant from claiming an order is placed/confirmed unless
 * a real order tool succeeded OR shadow state has items + quantity + verified inventory + complete address + explicit confirmation.
 */
export function verifyOrderConfirmationAllowed(
  replyText: string,
  shadowState: {
    items: string[];
    address: string | null;
    addressComplete?: boolean;
    quantityAmount?: number | null;
    inventoryStatus?: string;
    confirmed: boolean;
  } | null,
  hasConfirmedOrderTool = false
): {
  allowed: boolean;
  missingSlot?: 'items' | 'quantity' | 'inventory' | 'address' | 'confirmation';
} {
  if (!PREMATURE_ORDER_CONFIRM_RE.test(replyText || '')) {
    return { allowed: true };
  }
  if (hasConfirmedOrderTool) return { allowed: true };
  if (!shadowState || shadowState.items.length === 0) {
    return { allowed: false, missingSlot: 'items' };
  }
  if (shadowState.quantityAmount !== undefined && (!shadowState.quantityAmount || shadowState.quantityAmount <= 0)) {
    return { allowed: false, missingSlot: 'quantity' };
  }
  if (shadowState.inventoryStatus !== undefined && shadowState.inventoryStatus !== 'available') {
    return { allowed: false, missingSlot: 'inventory' };
  }
  if (!shadowState.address || shadowState.addressComplete === false) {
    return { allowed: false, missingSlot: 'address' };
  }
  if (!shadowState.confirmed) {
    return { allowed: false, missingSlot: 'confirmation' };
  }
  return { allowed: true };
}

const CHECKOUT_OR_ADDRESS_PROMPT_RE =
  /\b(delivery\s+(?:ke\s+liye\s+)?(?:apna\s+)?address|address\s+(?:bata|confirm)|order\s+laga\s+doon|place\s+(?:your|the)\s+order|proceed\s+to\s+checkout)\b|डिलीवरी\s*(?:के\s*लिए\s*)?पता|ऑर्डर\s*लगा\s*दूं/i;

/**
 * Deterministic Price-Before-Checkout Gate:
 * Blocks premature checkout or address-collection prompts in application logic
 * whenever an explicit price query remains unresolved.
 */
export function enforcePriceBeforeCheckoutGate(
  replyText: string,
  pendingPriceQuery: { resolved: boolean; itemQuery?: string; status?: string } | null | undefined,
  preferredLanguage: 'hindi' | 'english' = 'hindi'
): { allowed: boolean; sanitizedReply: string; blockedReason?: string } {
  if (!pendingPriceQuery || pendingPriceQuery.resolved) {
    return { allowed: true, sanitizedReply: replyText };
  }
  if (!CHECKOUT_OR_ADDRESS_PROMPT_RE.test(replyText || '')) {
    return { allowed: true, sanitizedReply: replyText };
  }
  const itemLabel = pendingPriceQuery.itemQuery || 'this item';
  const safeReply =
    preferredLanguage === 'hindi'
      ? `Maaf kijiyega ji, abhi ${itemLabel} ka exact price verified catalog mein confirm nahi ho paa raha hai — kya main aapke liye callback schedule kar doon?`
      : `I cannot confirm the exact catalog price for ${itemLabel} right now — would you like me to arrange a callback to confirm pricing before placing an order?`;
  return {
    allowed: false,
    sanitizedReply: safeReply,
    blockedReason: 'unresolved_price_blocks_checkout',
  };
}

const INVENTORY_CLAIM_RE =
  /\b(out\s+of\s+stock|not\s+available\s+in\s+that\s+quantity|available\s+nahi\s+hai|stock\s+(?:mein|me)\s+nahi|sirf\s+\d+\s+(?:hi\s+)?(?:available|bache)|only\s+\d+\s+(?:left|available)|2\s+plates?)\b/i;

/**
 * Prevents the assistant from claiming inventory availability or unavailability
 * without verified backend inventory evidence.
 */
export function verifyInventoryClaimSafety(
  replyText: string,
  inventoryVerified: boolean
): { safe: boolean } {
  if (inventoryVerified || !replyText) {
    return { safe: true };
  }
  return { safe: !INVENTORY_CLAIM_RE.test(replyText) };
}

const CONFIDENCE_STOPWORDS = new Set([
  'kya', 'hai', 'hain', 'hoon', 'hu', 'mein', 'me', 'ka', 'ki', 'ke', 'ko', 'se', 'aur',
  'ya', 'ye', 'woh', 'wo', 'iska', 'uska', 'aap', 'aapke', 'paas', 'mujhe', 'karna',
  'order', 'chahiye', 'batao', 'bataiye', 'the', 'is', 'are', 'in', 'on', 'for', 'to',
  'with', 'what', 'options', 'available', 'price', 'cost', 'menu', 'food', 'item',
]);

export interface ConfidenceCandidate {
  content: string;
  heading?: string | null;
  denseSimilarity?: number | null;
  lexicalScore?: number | null;
  rrfScore?: number | null;
  rerankScore?: number | null;
}

/**
 * Evidence-Based Confidence Gate:
 * Evaluates dense similarity, reranker score, and lexical-only intent overlap
 * on their own scales (never conflating raw RRF scores with cosine similarity).
 */
export function evaluateEvidenceConfidence<T extends ConfidenceCandidate>(
  candidates: T[],
  query: string,
  opts?: { minDenseSimilarity?: number; minRerankScore?: number }
): { accepted: T[]; confident: boolean; reason: string } {
  if (!candidates || candidates.length === 0) {
    return { accepted: [], confident: false, reason: 'no_candidates' };
  }

  const minDense = opts?.minDenseSimilarity ?? 0.25;
  const minRerank = opts?.minRerankScore ?? 0.35;

  const queryTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !CONFIDENCE_STOPWORDS.has(t));

  const accepted: T[] = [];
  for (const c of candidates) {
    const hasScores =
      c.denseSimilarity != null ||
      c.rerankScore != null ||
      c.lexicalScore != null ||
      c.rrfScore != null;

    // Backward-compatible: if candidate came from a source without numeric scores (e.g. CAG), keep it
    if (!hasScores) {
      accepted.push(c);
      continue;
    }

    if (typeof c.rerankScore === 'number') {
      if (c.rerankScore >= minRerank) {
        accepted.push(c);
      }
      continue;
    }

    if (typeof c.denseSimilarity === 'number') {
      if (c.denseSimilarity >= minDense) {
        accepted.push(c);
      }
      continue;
    }

    // Lexical-only candidate (no dense match above threshold): require meaningful intent-token overlap
    const hay = `${c.heading || ''} ${c.content}`.toLowerCase();
    const matchedTokens = queryTokens.filter((tok) => hay.includes(tok));
    const requiredOverlap = queryTokens.length >= 2 ? 2 : 1;
    if (queryTokens.length > 0 && matchedTokens.length >= requiredOverlap) {
      accepted.push(c);
    }
  }

  return {
    accepted,
    confident: accepted.length > 0,
    reason: accepted.length > 0 ? 'evidence_verified' : 'low_confidence_filtered',
  };
}
