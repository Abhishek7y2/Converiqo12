import { LayeredCacheStore } from '../voice/session/cache-store';

export type ShadowIntent = 'ORDER' | 'INQUIRY' | 'SUPPORT' | 'GENERAL';
export type ShadowInventoryStatus =
  | 'unverified'
  | 'available'
  | 'insufficient'
  | 'unavailable'
  | 'pending_verification';

export interface ShadowCartItem {
  itemKey: string;
  productId?: string | null;
  productName?: string | null;
  quantity: number | null;
  unit?: string | null;
  verifiedUnitPrice?: number | null;
  availableQty?: number | null;
  inventoryStatus: ShadowInventoryStatus;
}

export interface DeliveryAddressDraft {
  rawAddress?: string;
  locality?: string;
  pincode?: string;
  houseNumber?: string;
  street?: string;
  landmark?: string;
  captured: boolean;
  complete: boolean;
  pincodeUncertain?: boolean;
  serviceabilityVerified?: boolean;
}

export interface PendingPriceQuery {
  itemQuery: string;
  resolved: boolean;
  productId?: string | null;
  productName?: string | null;
  unitPrice?: number | null;
  status: 'pending' | 'resolved' | 'unavailable' | 'ambiguous';
}

export interface ShadowCallState {
  intent: ShadowIntent;
  preferredLanguage: 'hindi' | 'english' | null;
  dietaryPreference: 'VEG' | 'NON_VEG' | null;
  items: string[];
  cart: ShadowCartItem[];
  activeItemKey?: string | null;
  productId?: string | null;
  productName?: string | null;
  quantity: string | null;
  quantityAmount?: number | null;
  quantityUnit?: string | null;
  deliveryMode?: 'delivery' | 'pickup' | 'dine-in' | null;
  address: string | null;
  addressComplete?: boolean;
  awaitingSlot?: 'deliveryAddress' | null;
  awaitingSlotTurnId?: string | null;
  addressDraft?: DeliveryAddressDraft | null;
  pendingPriceQuery?: PendingPriceQuery | null;
  inventoryStatus?: ShadowInventoryStatus;
  inventoryAvailableQty?: number | null;
  verifiedUnitPrice?: number | null;
  confirmed: boolean;
  idempotencyKey?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
  orderTotalAmount?: number | null;
  orderStatus?: 'collecting' | 'awaiting_confirmation' | 'committed' | 'declined' | 'failed';
  orderAttemptSeq?: number;
  turnCount: number;
  consecutiveRepeats: number;
  rollingSummary: string;
  lastAssistantReply: string;
  updatedAt: number;
}

const SHADOW_TTL_MS = 60 * 60 * 1000; // 1 hour

const ITEM_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bsamos[ae]s?\b|समोस[ाे]/i, label: 'Samosa' },
  { pattern: /\bchapat[iy]s?\b|चपाती/i, label: 'Chapati' },
  { pattern: /\bbread\b|ब्रेड/i, label: 'Bread' },
  { pattern: /\bpakora\b|\bpakode\b|पकोड़[ाे]/i, label: 'Pakora' },
  { pattern: /\bkachori\b|कचौरी/i, label: 'Kachori' },
  { pattern: /\bjalebi\b|जलेबी/i, label: 'Jalebi' },
  { pattern: /\bchole\s*bhature\b|छोले\s*भटूरे/i, label: 'Chole Bhature' },
  { pattern: /\bdal\s*chawal\b|दाल\s*चावल/i, label: 'Dal Chawal' },
  { pattern: /\bdal\s*tadka\b|दाल\s*तड़का/i, label: 'Dal Tadka' },
  { pattern: /\bdal\s*makhani\b|दाल\s*मखनी/i, label: 'Dal Makhani' },
  { pattern: /\bdal\s*fry\b|दाल\s*फ्राई/i, label: 'Dal Fry' },
  { pattern: /\brajma\s*chawal\b|राजमा\s*चावल/i, label: 'Rajma Chawal' },
  { pattern: /\bkadhi\s*chawal\b|कढ़ी\s*चावल/i, label: 'Kadhi Chawal' },
  { pattern: /\bjeera\s*rice\b|जीरा\s*राइस/i, label: 'Jeera Rice' },
  { pattern: /\bfried\s*rice\b|फ्राइड\s*राइस/i, label: 'Fried Rice' },
  { pattern: /\bidli\s*sambar\b|\bidli\b|इडली/i, label: 'Idli Sambar' },
  { pattern: /\bmasala\s*dosa\b|\bdosa\b|डोसा/i, label: 'Masala Dosa' },
  { pattern: /\bbutter\s*naan\b|\bnaan\b|नान/i, label: 'Naan' },
  { pattern: /\broti\b|रोटी/i, label: 'Roti' },
  { pattern: /\bparatha\b|पराठा/i, label: 'Paratha' },
  { pattern: /\bpoori\b|पूरी/i, label: 'Poori' },
  { pattern: /\bbiryani\b|बिरयानी/i, label: 'Biryani' },
  { pattern: /\bchicken\s*curry\b|चिकन\s*करी/i, label: 'Chicken Curry' },
  { pattern: /\bmutton\s*rogan\s*josh\b|मटन/i, label: 'Mutton Rogan Josh' },
  { pattern: /\bpaneer\b|पनीर/i, label: 'Paneer' },
  { pattern: /\bthali\b|थाली/i, label: 'Thali' },
  { pattern: /\bchai\b|\btea\b|चाय/i, label: 'Tea' },
  { pattern: /\bcoffee\b|कॉफी/i, label: 'Coffee' },
  { pattern: /\blassi\b|लस्सी/i, label: 'Lassi' },
];

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const WORD_NUMBERS: Record<string, number> = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, four: 4,
  paanch: 5, five: 5, chhah: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8,
  nau: 9, nine: 9, das: 10, ten: 10, bees: 20, twenty: 20, pachaas: 50, fifty: 50,
  sau: 100, hundred: 100,
};

export function normalizeDigits(text: string): string {
  return (text || '').replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Extracts exact numeric quantity and optional unit without ever mutating
 * piece counts into plate counts.
 */
export function parseQuantityFromUtterance(
  text: string
): { amount: number; unit: string | null; raw: string } | null {
  const norm = normalizeDigits(text);
  // Skip 6-digit PINs/phones, address numbers ("Phase 1", "Sector 62"), Hindi verb "kar do", and negated quantities ("200 nahi")
  const cleaned = norm
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/\b(?:phase|sector|block|flat|house|floor|plot|shop|gali|lane|street|road|marg|wing|building|tower|apt|apartment|no\.?)\s*[-:#.]?\s*\d{1,5}\b/gi, ' ')
    .replace(/\b(?:kar|karde|bhej|de|le|bata|rakh)\s+do\b/gi, ' ')
    .replace(/\b(?:what|how|why|when|where|which)\s+do\b|\bdo\s+(?:you|we|they|i|not)\b/gi, ' ')
    .replace(/\b\d{1,5}\s+(?:nahi|nhi|mat|cancel)\b/gi, ' ')
    .replace(/\b(?:not|instead\s+of)\s+\d{1,5}\b/gi, ' ');
  const re =
    /\b(\d{1,5}|ek|one|do|two|teen|three|char|four|paanch|five|chhah|six|saat|seven|aath|eight|nau|nine|das|ten|bees|twenty|pachaas|fifty|sau|hundred)\s*(plate|plates|piece|pieces|pc|pcs|kg|kilogram|gram|grams|g|packet|packets|box|boxes|half|full)?\b/gi;
  const matches = Array.from(cleaned.matchAll(re));
  if (matches.length === 0) return null;
  const m = matches[matches.length - 1];
  const numToken = m[1].toLowerCase();
  const amount = /^\d+$/.test(numToken) ? Number(numToken) : WORD_NUMBERS[numToken];
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = m[2] ? m[2].toLowerCase() : null;
  return { amount, unit, raw: m[0].trim() };
}

const ADDRESS_LOCALITY_ONLY_RE =
  /\b(sector|phase|block|street|road|lane|flat|house|floor|plot|shop|gali|colony|enclave|vihar|nagar|noida|delhi|okhla|gurgaon|gurugram|saket|dwarka|rohini|lajpat|karol\s+bagh|connaught|indiranagar|koramangala|pin)\b/i;

/**
 * Distinguishes a bare locality (e.g. "Okhla Phase 1") from a complete delivery address
 * containing a building/house/flat/plot/shop number or street + landmark / PIN.
 */
export function isCompleteDeliveryAddress(text: string): boolean {
  const trimmed = normalizeDigits(text || '').trim();
  if (!trimmed || trimmed.length < 8) return false;
  const hasSpecificPremise =
    /\b(?:house|flat|plot|shop|building|tower|apt|apartment|h\.?\s*no\.?|bldg|gate|floor)\s*[-:#.]?\s*[a-z0-9-]+/i.test(
      trimmed
    ) ||
    /\b[a-z]-?\d{1,4}(?:\/\d{1,4})?\b/i.test(trimmed) ||
    /\b\d{1,4}\s*\/\s*\d{1,4}\b/.test(trimmed);
  const hasStreetOrLandmark = /\b(street|road|marg|gali|lane|near|opposite|opp\.?|behind|beside)\b/i.test(
    trimmed
  );
  const hasPin = /\b\d{6}\b/.test(trimmed);
  return (hasSpecificPremise && ADDRESS_LOCALITY_ONLY_RE.test(trimmed)) || (hasSpecificPremise && hasPin) || (hasStreetOrLandmark && hasPin);
}

const SPOKEN_DIGIT_WORDS: Record<string, string> = {
  zero: '0', oh: '0', shunya: '0',
  ek: '1', one: '1',
  do: '2', two: '2',
  teen: '3', three: '3',
  char: '4', chaar: '4', four: '4',
  paanch: '5', panch: '5', five: '5',
  chhah: '6', chhe: '6', six: '6',
  saat: '7', seven: '7',
  aath: '8', eight: '8',
  nau: '9', nine: '9',
};

const SPOKEN_TWO_DIGIT_WORDS: Record<string, string> = {
  das: '10', ten: '10',
  gyarah: '11', gyarahh: '11', eleven: '11',
  barah: '12', twelve: '12',
  terah: '13', thirteen: '13',
  chaudah: '14', fourteen: '14',
  pandrah: '15', fifteen: '15',
  solah: '16', sixteen: '16',
  satrah: '17', seventeen: '17',
  atharah: '18', eighteen: '18',
  unnis: '19', nineteen: '19',
  bees: '20', twenty: '20',
  tees: '30', thirty: '30',
  chalis: '40', forty: '40',
  pachaas: '50', fifty: '50',
  saath: '60', sixty: '60',
  sattar: '70', seventy: '70',
  assi: '80', eighty: '80',
  nabbe: '90', ninety: '90',
};

/**
 * Conservative Indian 6-digit pincode extractor supporting ASCII, Devanagari,
 * and unambiguous spoken Hindi/Hinglish sequences (e.g. "gyarah double zero bees" -> "110020").
 */
export function extractIndianPincode(text: string): { pincode: string | null; uncertain: boolean } {
  const norm = normalizeDigits(text || '').trim();
  if (!norm) return { pincode: null, uncertain: false };

  const directMatch = norm.match(/\b([1-9]\d{5})\b/);
  if (directMatch) {
    return { pincode: directMatch[1], uncertain: false };
  }

  // Reject ambiguous multi-unit scale words like lakh/crore/thousand in pincode context
  const hasScaleWord = /\b(lakh|lac|crore|hazaar|hazar|thousand)\b/i.test(norm);
  const tokens = norm
    .toLowerCase()
    .replace(/[,.;!?]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let digits = '';
  let usedSpokenToken = false;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if ((tok === 'double' || tok === 'triple') && i + 1 < tokens.length) {
      const nextTok = tokens[i + 1];
      const d = SPOKEN_DIGIT_WORDS[nextTok] ?? (/^\d$/.test(nextTok) ? nextTok : '');
      if (d) {
        digits += tok === 'double' ? d.repeat(2) : d.repeat(3);
        usedSpokenToken = true;
        i += 1;
        continue;
      }
    }
    if (/^\d+$/.test(tok)) {
      // Ignore small premise/phase numbers like "Phase 1" when followed by other address words
      const prevTok = i > 0 ? tokens[i - 1] : '';
      if (/^(phase|sector|block|flat|house|floor|plot|shop|gali|street|no)$/.test(prevTok)) {
        continue;
      }
      digits += tok;
      continue;
    }
    if (SPOKEN_DIGIT_WORDS[tok]) {
      digits += SPOKEN_DIGIT_WORDS[tok];
      usedSpokenToken = true;
    } else if (SPOKEN_TWO_DIGIT_WORDS[tok]) {
      digits += SPOKEN_TWO_DIGIT_WORDS[tok];
      usedSpokenToken = true;
    }
  }

  if (!hasScaleWord && /^[1-9]\d{5}$/.test(digits)) {
    return { pincode: digits, uncertain: false };
  }
  const hasPinCue = /\b(pin|pincode|pin\s*code|postal|zip)\b/i.test(norm) || usedSpokenToken;
  if (hasPinCue && (digits.length > 0 || hasScaleWord)) {
    return { pincode: null, uncertain: true };
  }
  return { pincode: null, uncertain: false };
}

export function isAssistantRequestingAddress(assistantReply: string): boolean {
  const text = String(assistantReply || '').trim();
  if (!text) return false;
  return /\b(delivery\s+(?:ka\s+)?address|apna\s+(?:delivery\s+)?address|address\s+bata|pata\s+bata|pincode\s+bata|house\s+(?:ya\s+flat\s+)?number|flat\s+number|building\s+name|street\s+or\s+house)\b|डिलीवरी\s*(?:के\s*लिए\s*)?(?:अपना\s*)?पता|एड्रेस\s*बता/i.test(
    text
  );
}

export function isCallerAddressIntentChange(utterance: string): boolean {
  const norm = normalizeDigits(utterance || '').trim();
  if (!norm) return false;
  const hasAddressCue =
    ADDRESS_LOCALITY_ONLY_RE.test(norm) ||
    /\b\d{6}\b/.test(norm) ||
    /\b(?:house|flat|plot|shop|building|tower|apt|apartment|h\.?\s*no\.?|bldg|street|road|marg|gali|lane|near|opposite|opp|behind|beside)\b/i.test(
      norm
    ) ||
    Boolean(extractIndianPincode(norm).pincode);
  if (hasAddressCue) return false;

  return /\b(cancel|menu|options?|price|rate|kitne|daam|cost|how\s+much|change\s+order|human|agent|executive|callback|call\s+back|nahi\s+chahiye|mat\s+bhejo)\b/i.test(
    norm
  );
}

export function parseDeliveryAddressDraft(
  rawText: string,
  prevDraft?: DeliveryAddressDraft | null
): DeliveryAddressDraft {
  const normalized = normalizeDigits(rawText || '').trim();
  const pinRes = extractIndianPincode(rawText);

  const houseMatch = normalized.match(
    /\b((?:(?:house|flat|plot|shop|building|tower|apt|apartment|bldg|floor)\s*(?:no\.?|number)?|h\.?\s*no\.?)\s*[-:#.]?\s*[a-z0-9/-]+|[a-z]-\d{1,4}(?:\/\d{1,4})?|\d{1,4}\/\d{1,4})\b/i
  );
  const streetMatch = normalized.match(
    /\b((?:street|road|marg|gali|lane)\s*[-:#.]?\s*[a-z0-9\s-]{1,30})/i
  );
  const landmarkMatch = normalized.match(
    /\b((?:near|opposite|opp\.?|behind|beside)\s+[a-z0-9\s-]{2,35})/i
  );

  // Strip pincode and premise/street fragments to isolate locality when present
  const strippedLocality = normalized
    .replace(/\b[1-9]\d{5}\b/g, ' ')
    .replace(/\b(?:mera\s+address\s+hai|my\s+address\s+is|address\s+is|ji\s+bilkul|ji)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
    .trim();

  const AREA_LOCALITY_RE =
    /\b(sector|phase|block|colony|enclave|vihar|nagar|noida|delhi|okhla|gurgaon|gurugram|saket|dwarka|rohini|lajpat|karol\s+bagh|connaught|indiranagar|koramangala)\b/i;

  const locality =
    (AREA_LOCALITY_RE.test(normalized)
      ? strippedLocality
      : !prevDraft?.locality && ADDRESS_LOCALITY_ONLY_RE.test(normalized)
        ? strippedLocality
        : '') ||
    prevDraft?.locality ||
    undefined;
  const houseNumber = houseMatch?.[1]?.trim() || prevDraft?.houseNumber || undefined;
  const street = streetMatch?.[1]?.trim() || prevDraft?.street || undefined;
  const landmark = landmarkMatch?.[1]?.trim() || prevDraft?.landmark || undefined;
  const pincode = pinRes.pincode || prevDraft?.pincode || undefined;

  const prevRaw = prevDraft?.rawAddress?.trim() || '';
  const mergedRaw =
    prevRaw && normalized && !prevRaw.toLowerCase().includes(normalized.toLowerCase())
      ? `${prevRaw}, ${normalized}`
      : normalized || prevRaw;
  const rawAddress = mergedRaw ? mergedRaw.slice(0, 180) : undefined;

  const completeCheckInput = [houseNumber, street, landmark, locality, pincode, rawAddress]
    .filter(Boolean)
    .join(', ');
  const complete = Boolean(completeCheckInput && isCompleteDeliveryAddress(completeCheckInput));
  const captured = Boolean(rawAddress || locality || pincode || houseNumber || street || landmark);

  return {
    ...(rawAddress ? { rawAddress } : {}),
    ...(locality ? { locality } : {}),
    ...(pincode ? { pincode } : {}),
    ...(houseNumber ? { houseNumber } : {}),
    ...(street ? { street } : {}),
    ...(landmark ? { landmark } : {}),
    captured,
    complete,
    pincodeUncertain: pinRes.uncertain && !pincode,
    serviceabilityVerified: false,
  };
}

/**
 * Enterprise Shadow Memory Service (Talker + Slow-Thinker / Sidecar Memory pattern).
 * Maintains compact structured call state (<call_state>) in L1 memory + L2 Redis
 * without blocking the foreground voice turn.
 */
export class ShadowMemoryService {
  private readonly store = new LayeredCacheStore<ShadowCallState>({
    namespace: 'voice_shadow',
    maxL1Entries: 2000,
  });

  private makeKey(tenantId: string | null | undefined, sessionKey: string): string {
    return `${tenantId || 'default'}:${sessionKey}`;
  }

  public async getState(
    tenantId: string | null | undefined,
    sessionKey?: string | null
  ): Promise<ShadowCallState | null> {
    if (!sessionKey) return null;
    return this.store.get(this.makeKey(tenantId, sessionKey));
  }

  public formatPromptBlock(state: ShadowCallState | null): string {
    if (!state || state.turnCount === 0) return '';
    const lines = [
      '<call_state>',
      `intent: ${state.intent}`,
      ...(state.preferredLanguage ? [`language: ${state.preferredLanguage}`] : []),
      `dietary: ${state.dietaryPreference || 'unspecified'}`,
      `items: ${state.items.length > 0 ? state.items.join(', ') : 'none'}`,
      ...(state.cart && state.cart.length > 0
        ? [
            `cart: ${state.cart
              .map(
                (c) =>
                  `${c.productName || c.itemKey} x${c.quantity ?? '?'} ${c.unit || ''} @₹${c.verifiedUnitPrice ?? '?'} [${c.inventoryStatus}]`
              )
              .join(' | ')}`,
          ]
        : []),
      ...(state.productId ? [`productId: ${state.productId}`] : []),
      `quantity: ${state.quantity || 'unspecified'}`,
      ...(state.quantityAmount ? [`quantityAmount: ${state.quantityAmount}`] : []),
      ...(state.quantityUnit ? [`quantityUnit: ${state.quantityUnit}`] : []),
      `deliveryMode: ${state.deliveryMode || 'unspecified'}`,
      `address: ${state.address || 'pending'}`,
      `addressComplete: ${Boolean(state.addressComplete)}`,
      ...(state.awaitingSlot ? [`awaitingSlot: ${state.awaitingSlot}`] : []),
      ...(state.addressDraft?.locality ? [`addressLocality: ${state.addressDraft.locality}`] : []),
      ...(state.addressDraft?.pincode ? [`addressPincode: ${state.addressDraft.pincode}`] : []),
      ...(state.addressDraft?.houseNumber ? [`addressHouseNumber: ${state.addressDraft.houseNumber}`] : []),
      ...(state.addressDraft?.pincodeUncertain ? [`addressPincodeUncertain: true`] : []),
      ...(state.pendingPriceQuery
        ? [
            `pendingPriceQuery: ${state.pendingPriceQuery.itemQuery} [status=${state.pendingPriceQuery.status}, resolved=${state.pendingPriceQuery.resolved}, price=${state.pendingPriceQuery.unitPrice ?? 'unavailable'}]`,
          ]
        : []),
      `inventoryStatus: ${state.inventoryStatus || 'unverified'}`,
      ...(state.inventoryAvailableQty !== null && state.inventoryAvailableQty !== undefined
        ? [`inventoryAvailableQty: ${state.inventoryAvailableQty}`]
        : []),
      ...(state.verifiedUnitPrice !== null && state.verifiedUnitPrice !== undefined
        ? [`verifiedUnitPrice: ${state.verifiedUnitPrice}`]
        : []),
      `confirmed: ${state.confirmed}`,
      ...(state.orderStatus ? [`orderStatus: ${state.orderStatus}`] : []),
      ...(state.orderNumber ? [`orderNumber: ${state.orderNumber}`] : []),
      `turnCount: ${state.turnCount}`,
      ...(state.rollingSummary ? [`summary: ${state.rollingSummary}`] : []),
      '</call_state>',
    ];
    return lines.join('\n');
  }

  public async getPromptBlock(
    tenantId: string | null | undefined,
    sessionKey?: string | null
  ): Promise<string> {
    const state = await this.getState(tenantId, sessionKey);
    return this.formatPromptBlock(state);
  }

  /**
   * Non-blocking background shadow update: extracts structured slots (intent, dietary,
   * items, quantity, deliveryMode, address completeness, inventory status, confirmation)
   * and maintains a compact rolling summary.
   */
  public async updateShadowAsync(params: {
    tenantId: string | null | undefined;
    sessionKey?: string | null;
    userMessage: string;
    assistantReply: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    detectedLanguage?: 'hindi' | 'english';
    skipRepeatAndTurn?: boolean;
    extraItemLabels?: string[];
    inventoryResult?: {
      itemKey?: string;
      status: ShadowInventoryStatus;
      productId?: string | null;
      productName?: string | null;
      availableQty?: number | null;
      unitPrice?: number | null;
      unit?: string | null;
    };
  }): Promise<ShadowCallState | null> {
    if (!params.sessionKey) return null;
    const key = this.makeKey(params.tenantId, params.sessionKey);
    const prev = (await this.store.get(key)) || {
      intent: 'GENERAL' as ShadowIntent,
      preferredLanguage: null,
      dietaryPreference: null,
      items: [],
      cart: [],
      activeItemKey: null,
      productId: null,
      productName: null,
      quantity: null,
      quantityAmount: null,
      quantityUnit: null,
      deliveryMode: null,
      address: null,
      addressComplete: false,
      inventoryStatus: 'unverified' as ShadowInventoryStatus,
      inventoryAvailableQty: null,
      verifiedUnitPrice: null,
      confirmed: false,
      idempotencyKey: null,
      orderId: null,
      orderNumber: null,
      orderTotalAmount: null,
      orderStatus: 'collecting' as const,
      orderAttemptSeq: 1,
      turnCount: 0,
      consecutiveRepeats: 0,
      rollingSummary: '',
      lastAssistantReply: '',
      updatedAt: Date.now(),
    };

    const msg = (params.userMessage || '').trim();
    const normPrev = prev.lastAssistantReply.trim().toLowerCase();
    const normCur = params.assistantReply.slice(0, 220).trim().toLowerCase();
    const isRepeat = !params.skipRepeatAndTurn && Boolean(normPrev && normCur && normPrev === normCur);
    const next: ShadowCallState = {
      ...prev,
      items: [...prev.items],
      cart: (prev.cart || []).map((c) => ({ ...c })),
      turnCount: params.skipRepeatAndTurn ? prev.turnCount : prev.turnCount + 1,
      consecutiveRepeats: params.skipRepeatAndTurn
        ? prev.consecutiveRepeats || 0
        : isRepeat
          ? (prev.consecutiveRepeats || 0) + 1
          : 0,
      lastAssistantReply: params.skipRepeatAndTurn
        ? prev.lastAssistantReply
        : params.assistantReply.slice(0, 220),
      updatedAt: Date.now(),
    };

    // 0. Language switching (Hindi/Hinglish/English per turn + explicit override)
    if (
      /\b(speak\s+in\s+english|english\s+only|talk\s+in\s+english|in\s+english\s+please)\b/i.test(
        msg
      ) ||
      params.detectedLanguage === 'english'
    ) {
      next.preferredLanguage = 'english';
    } else if (
      params.detectedLanguage === 'hindi' ||
      /[\u0900-\u097F]/.test(msg)
    ) {
      next.preferredLanguage = 'hindi';
    } else if (!next.preferredLanguage && params.detectedLanguage) {
      next.preferredLanguage = params.detectedLanguage;
    }

    // 1. Intent extraction
    if (/\b(order|mangwana|chahiye|place|book|khana\s*hai)\b|ओर्डर|ऑर्डर|मंगवाना|चाहिए/i.test(msg)) {
      next.intent = 'ORDER';
    } else if (/\b(cancel|refund|complaint|issue|problem|late)\b/i.test(msg)) {
      next.intent = 'SUPPORT';
    } else if (/\b(menu|options|price|rate|timing|services|kya\s+hai|batao)\b|मेनू|क्या\s*है/i.test(msg)) {
      if (next.intent === 'GENERAL') next.intent = 'INQUIRY';
    }

    // 2. Dietary preference
    if (/\bnon[-\s]?veg\b|नॉन[-\s]?वेज/i.test(msg)) {
      next.dietaryPreference = 'NON_VEG';
    } else if (/\bveg\b|वेज|शाकाहारी/i.test(msg)) {
      next.dietaryPreference = 'VEG';
    }

    // 3 & 4. Multi-item cart extraction, quantity update, item removal & active-item switching
    const matchedEntries: Array<{ label: string; index: number; end: number }> = [];
    for (const entry of ITEM_PATTERNS) {
      const m = entry.pattern.exec(msg);
      if (m) {
        matchedEntries.push({
          label: entry.label,
          index: m.index,
          end: m.index + m[0].length,
        });
      }
    }
    if (params.extraItemLabels && params.extraItemLabels.length > 0) {
      const lowerMsg = msg.toLowerCase();
      for (const label of params.extraItemLabels) {
        if (matchedEntries.some((e) => e.label.toLowerCase() === label.toLowerCase())) continue;
        const idx = lowerMsg.indexOf(label.toLowerCase());
        if (idx >= 0) {
          // Remove shorter overlapping generic pattern matches (e.g. "Thali" inside "Chicken Thali")
          for (let j = matchedEntries.length - 1; j >= 0; j--) {
            const existing = matchedEntries[j];
            if (
              existing.index >= idx &&
              existing.end <= idx + label.length &&
              existing.label.length < label.length
            ) {
              matchedEntries.splice(j, 1);
            }
          }
          matchedEntries.push({ label, index: idx, end: idx + label.length });
        }
      }
    }
    matchedEntries.sort((a, b) => a.index - b.index);

    const isItemRemoval =
      matchedEntries.length > 0 &&
      (/\b(remove|drop|delete|skip)\b|हटा\s*दो|निकाल\s*दो|\bhata\s*do\b|\bnikal\s*do\b|\bmat\s*bhejo\b/i.test(
        msg
      ) ||
        /\bcancel\s+(?!the\s+order|my\s+order|order\b)/i.test(msg));

    if (isItemRemoval) {
      const removeSet = new Set(matchedEntries.map((m) => m.label));
      next.cart = next.cart.filter((c) => !removeSet.has(c.itemKey));
      next.confirmed = false;
      if (next.orderStatus !== 'committed') {
        next.orderStatus = 'collecting';
      }
      if (next.activeItemKey && removeSet.has(next.activeItemKey)) {
        next.activeItemKey = next.cart[next.cart.length - 1]?.itemKey ?? null;
      }
    } else if (matchedEntries.length >= 2) {
      let prevBoundary = 0;
      for (const m of matchedEntries) {
        const clause = msg.slice(prevBoundary, m.end);
        prevBoundary = m.end;
        const clauseQty = parseQuantityFromUtterance(clause);
        let existing = next.cart.find((c) => c.itemKey === m.label);
        if (!existing) {
          existing = {
            itemKey: m.label,
            quantity: clauseQty?.amount ?? null,
            unit: clauseQty?.unit ?? null,
            inventoryStatus: 'unverified',
          };
          next.cart.push(existing);
        } else if (clauseQty) {
          if (existing.quantity !== clauseQty.amount) {
            existing.inventoryStatus = 'unverified';
            next.confirmed = false;
          }
          existing.quantity = clauseQty.amount;
          if (clauseQty.unit) existing.unit = clauseQty.unit;
        }
        next.activeItemKey = m.label;
      }
    } else if (matchedEntries.length === 1) {
      const targetLabel = matchedEntries[0].label;
      const parsedQty = parseQuantityFromUtterance(msg);
      let existing = next.cart.find((c) => c.itemKey === targetLabel);
      if (!existing) {
        existing = {
          itemKey: targetLabel,
          quantity: parsedQty?.amount ?? null,
          unit: parsedQty?.unit ?? null,
          inventoryStatus: 'unverified',
        };
        next.cart.push(existing);
      } else if (parsedQty) {
        if (existing.quantity !== parsedQty.amount) {
          existing.inventoryStatus = 'unverified';
          next.confirmed = false;
        }
        existing.quantity = parsedQty.amount;
        if (parsedQty.unit) existing.unit = parsedQty.unit;
      }
      next.activeItemKey = targetLabel;
    } else {
      const parsedQty = parseQuantityFromUtterance(msg);
      if (parsedQty && (next.intent === 'ORDER' || next.cart.length > 0)) {
        const active =
          next.cart.find((c) => c.itemKey === next.activeItemKey) ??
          next.cart[next.cart.length - 1];
        if (active) {
          if (active.quantity !== parsedQty.amount) {
            active.inventoryStatus = 'unverified';
            next.confirmed = false;
          }
          active.quantity = parsedQty.amount;
          if (parsedQty.unit) active.unit = parsedQty.unit;
        }
        next.quantity = parsedQty.raw;
        next.quantityAmount = parsedQty.amount;
        if (parsedQty.unit) next.quantityUnit = parsedQty.unit;
      }
    }

    if (next.cart.length > 8) {
      next.cart = next.cart.slice(-8);
    }
    next.items = next.cart.map((c) => c.itemKey);

    // 4b. Delivery / pickup mode
    if (/\b(pickup|pick\s*up|takeaway|take\s*away|self\s*pickup)\b|पिकअप/i.test(msg)) {
      next.deliveryMode = 'pickup';
    } else if (/\b(dine[-\s]?in)\b/i.test(msg)) {
      next.deliveryMode = 'dine-in';
    } else if (/\b(deliver|delivery|home\s+delivery|bhej)\b|डिलीवरी/i.test(msg)) {
      next.deliveryMode = 'delivery';
    }

    // 5. Address extraction & completeness validation (locality alone != complete address)
    const awaitingAddr = prev?.awaitingSlot === 'deliveryAddress';
    const intentChanged = awaitingAddr && isCallerAddressIntentChange(msg);
    const parsedPin = extractIndianPincode(msg);
    if (
      (awaitingAddr && !intentChanged) ||
      ADDRESS_LOCALITY_ONLY_RE.test(msg) ||
      /\b\d{6}\b/.test(normalizeDigits(msg)) ||
      Boolean(parsedPin.pincode) ||
      isCompleteDeliveryAddress(msg)
    ) {
      const mergedDraft = parseDeliveryAddressDraft(msg, prev?.addressDraft);
      next.addressDraft = mergedDraft;
      next.address = (mergedDraft.rawAddress || msg).slice(0, 180);
      next.addressComplete = mergedDraft.complete;
      next.awaitingSlot = mergedDraft.complete ? null : 'deliveryAddress';
      if (!next.deliveryMode) {
        next.deliveryMode = 'delivery';
      }
    } else if (intentChanged) {
      next.awaitingSlot = null;
      next.awaitingSlotTurnId = null;
    }

    // 5b. Inventory verification status update if provided
    if (params.inventoryResult) {
      const targetKey =
        params.inventoryResult.itemKey ||
        next.activeItemKey ||
        next.cart[next.cart.length - 1]?.itemKey;
      const cartItem = next.cart.find((c) => c.itemKey === targetKey);
      if (cartItem) {
        cartItem.inventoryStatus = params.inventoryResult.status;
        if (params.inventoryResult.productId !== undefined) {
          cartItem.productId = params.inventoryResult.productId;
        }
        if (params.inventoryResult.productName !== undefined) {
          cartItem.productName = params.inventoryResult.productName;
        }
        if (params.inventoryResult.availableQty !== undefined) {
          cartItem.availableQty = params.inventoryResult.availableQty;
        }
        if (params.inventoryResult.unitPrice !== undefined) {
          cartItem.verifiedUnitPrice = params.inventoryResult.unitPrice;
        }
        if (params.inventoryResult.unit && !cartItem.unit) {
          cartItem.unit = params.inventoryResult.unit;
        }
      }
      next.inventoryStatus = params.inventoryResult.status;
      if (params.inventoryResult.productId !== undefined) {
        next.productId = params.inventoryResult.productId;
      }
      if (params.inventoryResult.productName !== undefined) {
        next.productName = params.inventoryResult.productName;
      }
      if (params.inventoryResult.availableQty !== undefined) {
        next.inventoryAvailableQty = params.inventoryResult.availableQty;
      }
      if (params.inventoryResult.unitPrice !== undefined) {
        next.verifiedUnitPrice = params.inventoryResult.unitPrice;
      }
      if (params.inventoryResult.unit && !next.quantityUnit) {
        next.quantityUnit = params.inventoryResult.unit;
      }
    }

    // Recompute active scalar fields & aggregate inventoryStatus from cart
    const activeCartItem =
      next.cart.find((c) => c.itemKey === next.activeItemKey) ??
      next.cart[next.cart.length - 1] ??
      null;
    if (activeCartItem) {
      next.productId = activeCartItem.productId ?? null;
      next.productName = activeCartItem.productName ?? activeCartItem.itemKey;
      next.quantityAmount = activeCartItem.quantity;
      next.quantity =
        activeCartItem.quantity !== null
          ? `${activeCartItem.quantity}${activeCartItem.unit ? ` ${activeCartItem.unit}` : ''}`
          : null;
      next.quantityUnit = activeCartItem.unit ?? null;
      next.verifiedUnitPrice = activeCartItem.verifiedUnitPrice ?? null;
      next.inventoryAvailableQty = activeCartItem.availableQty ?? null;
      if (next.cart.some((c) => c.inventoryStatus === 'insufficient')) {
        next.inventoryStatus = 'insufficient';
      } else if (next.cart.some((c) => c.inventoryStatus === 'unavailable')) {
        next.inventoryStatus = 'unavailable';
      } else if (next.cart.some((c) => c.inventoryStatus === 'pending_verification')) {
        next.inventoryStatus = 'pending_verification';
      } else if (next.cart.every((c) => c.quantity && c.quantity > 0 && c.inventoryStatus === 'available')) {
        next.inventoryStatus = 'available';
      } else {
        next.inventoryStatus = 'unverified';
      }
    } else if (next.cart.length === 0) {
      next.productId = null;
      next.productName = null;
      next.quantityAmount = null;
      next.quantity = null;
      next.quantityUnit = null;
      next.verifiedUnitPrice = null;
      next.inventoryAvailableQty = null;
      next.inventoryStatus = 'unverified';
    }

    // 6. Strict confirmation & decline gate:
    // Never treat generic affirmative ("जी बिल्कुल") as confirmation when quantity,
    // complete address (for delivery), or verified inventory is missing.
    const explicitDeclineRe =
      /\b(no\s+thanks?|don'?t\s+(?:place|confirm|order)|do\s+not\s+(?:place|confirm|order)|cancel\s+(?:the\s+|this\s+)?order|nahi\s*(?:karna|chahiye|order)|order\s+mat\s+kar|mat\s+karo)\b|नहीं\s*(?:चाहिए|करना|ऑर्डर)|ऑर्डर\s*मत\s*करो/i;
    const addressSatisfied =
      next.deliveryMode === 'pickup' ||
      next.deliveryMode === 'dine-in' ||
      Boolean(next.address && next.addressComplete);
    const inventorySatisfied = next.inventoryStatus === 'available';
    const explicitOrderConfirmRe =
      /\b(confirm|yes\s+confirm|place\s+(?:the\s+)?order|confirm\s+kar|order\s+place\s+kar|kar\s+do|book\s+kar\s+do)\b|हाँ\s*(?:कन्फर्म|ऑर्डर\s*कर\s*दो)|कन्फर्म\s*कर\s*दो/i;
    const genericAffirmativeOnlyRe =
      /^(ok|okay|yes|haan|han|haan\s*ji|han\s*ji|ji|ji\s+bilkul|bilkul|theek\s+hai|thik\s+hai|जी\s*बिल्कुल|बिल्कुल|जी\s*हाँ|ठीक\s*है)[!?.\s]*$/i;

    if (explicitDeclineRe.test(msg) && next.orderStatus !== 'committed') {
      next.confirmed = false;
      next.orderStatus = 'declined';
    } else if (
      next.items.length > 0 &&
      next.quantityAmount !== null &&
      next.quantityAmount !== undefined &&
      next.quantityAmount > 0 &&
      addressSatisfied &&
      inventorySatisfied &&
      (explicitOrderConfirmRe.test(msg) ||
        (genericAffirmativeOnlyRe.test(msg) &&
          /confirm|कन्फर्म|place\s+(?:the\s+)?order/i.test(prev.lastAssistantReply || '')))
    ) {
      next.confirmed = true;
      if (next.orderStatus !== 'committed') {
        next.orderStatus = 'awaiting_confirmation';
      }
    } else if (
      next.items.length > 0 &&
      next.quantityAmount !== null &&
      next.quantityAmount !== undefined &&
      next.quantityAmount > 0 &&
      addressSatisfied &&
      inventorySatisfied &&
      next.orderStatus !== 'committed'
    ) {
      next.orderStatus = 'awaiting_confirmation';
    }

    // 7. Rolling summary compression (keeps <= 260 chars)
    const summaryParts: string[] = [];
    if (next.intent !== 'GENERAL') summaryParts.push(`Intent=${next.intent}`);
    if (next.dietaryPreference) summaryParts.push(`Diet=${next.dietaryPreference}`);
    if (next.items.length > 0) summaryParts.push(`Items=[${next.items.join(', ')}]`);
    if (next.quantity) summaryParts.push(`Qty=${next.quantity}`);
    if (next.deliveryMode) summaryParts.push(`Mode=${next.deliveryMode}`);
    if (next.address) summaryParts.push(`Addr="${next.address.slice(0, 60)}"(${next.addressComplete ? 'full' : 'partial'})`);
    if (next.inventoryStatus && next.inventoryStatus !== 'unverified') {
      summaryParts.push(`Inv=${next.inventoryStatus}`);
    }
    if (params.history && params.history.length > 4) {
      const oldestUser = params.history[0]?.content?.trim().slice(0, 60);
      if (oldestUser) summaryParts.push(`Earlier="${oldestUser}"`);
    }
    next.rollingSummary = summaryParts.join('; ').slice(0, 260);

    await this.store.set(key, next, SHADOW_TTL_MS);
    return next;
  }

  public async captureAddressSlotTurn(params: {
    tenantId: string | null | undefined;
    sessionKey?: string | null;
    rawUtterance: string;
  }): Promise<{ state: ShadowCallState; draft: DeliveryAddressDraft; intentChanged: boolean } | null> {
    if (!params.sessionKey) return null;
    const key = this.makeKey(params.tenantId, params.sessionKey);
    const prev = await this.store.get(key);
    const base: ShadowCallState = prev ?? {
      intent: 'ORDER',
      preferredLanguage: null,
      dietaryPreference: null,
      items: [],
      cart: [],
      quantity: null,
      deliveryMode: 'delivery',
      address: null,
      addressComplete: false,
      awaitingSlot: 'deliveryAddress',
      awaitingSlotTurnId: null,
      addressDraft: null,
      inventoryStatus: 'unverified',
      confirmed: false,
      orderStatus: 'collecting',
      turnCount: 0,
      consecutiveRepeats: 0,
      rollingSummary: '',
      lastAssistantReply: '',
      updatedAt: Date.now(),
    };

    if (isCallerAddressIntentChange(params.rawUtterance)) {
      const nextState: ShadowCallState = {
        ...base,
        awaitingSlot: null,
        awaitingSlotTurnId: null,
        updatedAt: Date.now(),
      };
      await this.store.set(key, nextState, SHADOW_TTL_MS);
      return {
        state: nextState,
        draft: base.addressDraft || { captured: false, complete: false, serviceabilityVerified: false },
        intentChanged: true,
      };
    }

    const draft = parseDeliveryAddressDraft(params.rawUtterance, base.addressDraft);
    const nextState: ShadowCallState = {
      ...base,
      intent: base.intent === 'GENERAL' ? 'ORDER' : base.intent,
      deliveryMode: base.deliveryMode || 'delivery',
      address: (draft.rawAddress || params.rawUtterance).slice(0, 180),
      addressComplete: draft.complete,
      addressDraft: draft,
      awaitingSlot: draft.complete ? null : 'deliveryAddress',
      turnCount: Math.max(1, base.turnCount),
      updatedAt: Date.now(),
    };
    await this.store.set(key, nextState, SHADOW_TTL_MS);
    return { state: nextState, draft, intentChanged: false };
  }

  public async recordPriceLookupState(params: {
    tenantId: string | null | undefined;
    sessionKey?: string | null;
    itemQuery: string;
    status: 'OK' | 'PRICE_UNAVAILABLE' | 'AMBIGUOUS' | 'NOT_FOUND';
    productId?: string | null;
    productName?: string | null;
    unitPrice: number | null;
  }): Promise<ShadowCallState | null> {
    if (!params.sessionKey) return null;
    const key = this.makeKey(params.tenantId, params.sessionKey);
    const prev = await this.store.get(key);
    const base: ShadowCallState = prev ?? {
      intent: 'INQUIRY',
      preferredLanguage: null,
      dietaryPreference: null,
      items: [],
      cart: [],
      quantity: null,
      deliveryMode: null,
      address: null,
      addressComplete: false,
      awaitingSlot: null,
      awaitingSlotTurnId: null,
      addressDraft: null,
      pendingPriceQuery: null,
      inventoryStatus: 'unverified',
      confirmed: false,
      orderStatus: 'collecting',
      turnCount: 0,
      consecutiveRepeats: 0,
      rollingSummary: '',
      lastAssistantReply: '',
      updatedAt: Date.now(),
    };

    const resolved =
      params.status === 'OK' &&
      params.unitPrice !== null &&
      Number.isFinite(params.unitPrice) &&
      params.unitPrice > 0;

    const pendingPriceQuery: PendingPriceQuery = {
      itemQuery: params.itemQuery.slice(0, 80),
      resolved,
      productId: params.productId ?? null,
      productName: params.productName ?? null,
      unitPrice: resolved ? params.unitPrice : null,
      status: resolved
        ? 'resolved'
        : params.status === 'AMBIGUOUS'
          ? 'ambiguous'
          : 'unavailable',
    };

    const updatedCart = (base.cart || []).map((c) => {
      if (
        params.productName &&
        (c.productName?.toLowerCase() === params.productName.toLowerCase() ||
          c.itemKey.toLowerCase() === params.productName.toLowerCase())
      ) {
        return {
          ...c,
          productId: params.productId ?? c.productId,
          productName: params.productName,
          verifiedUnitPrice: resolved ? params.unitPrice : null,
        };
      }
      return c;
    });

    const next: ShadowCallState = {
      ...base,
      pendingPriceQuery,
      cart: updatedCart,
      // Never allow address collection while explicit price question is unresolved
      awaitingSlot: !resolved && base.awaitingSlot === 'deliveryAddress' ? null : base.awaitingSlot,
      updatedAt: Date.now(),
    };
    await this.store.set(key, next, SHADOW_TTL_MS);
    return next;
  }

  public async recordAssistantTurn(
    tenantId: string | null | undefined,
    sessionKey: string | null | undefined,
    assistantReply: string,
    turnId?: string | null
  ): Promise<void> {
    if (!sessionKey) return;
    const key = this.makeKey(tenantId, sessionKey);
    const prev = await this.store.get(key);
    const base: ShadowCallState = prev ?? {
      intent: 'GENERAL',
      preferredLanguage: null,
      dietaryPreference: null,
      items: [],
      cart: [],
      quantity: null,
      deliveryMode: null,
      address: null,
      addressComplete: false,
      awaitingSlot: null,
      awaitingSlotTurnId: null,
      addressDraft: null,
      inventoryStatus: 'unverified',
      confirmed: false,
      orderStatus: 'collecting',
      turnCount: 0,
      consecutiveRepeats: 0,
      rollingSummary: '',
      lastAssistantReply: '',
      updatedAt: Date.now(),
    };
    const normPrev = base.lastAssistantReply.trim().toLowerCase();
    const normCur = assistantReply.slice(0, 220).trim().toLowerCase();
    const isRepeat = Boolean(normPrev && normCur && normPrev === normCur);
    const requestedAddress = isAssistantRequestingAddress(assistantReply);
    const awaitingSlot: 'deliveryAddress' | null = requestedAddress
      ? 'deliveryAddress'
      : base.awaitingSlot === 'deliveryAddress' && !base.addressComplete
        ? 'deliveryAddress'
        : null;
    await this.store.set(
      key,
      {
        ...base,
        turnCount: base.turnCount + 1,
        consecutiveRepeats: isRepeat ? (base.consecutiveRepeats || 0) + 1 : 0,
        lastAssistantReply: assistantReply.slice(0, 220),
        awaitingSlot,
        awaitingSlotTurnId: requestedAddress ? (turnId || `turn-${base.turnCount + 1}`) : base.awaitingSlotTurnId ?? null,
        updatedAt: Date.now(),
      },
      SHADOW_TTL_MS
    );
  }

  public async recordOrderOutcome(params: {
    tenantId: string | null | undefined;
    sessionKey?: string | null;
    idempotencyKey: string;
    orderStatus: 'committed' | 'failed';
    orderId?: string | null;
    orderNumber?: string | null;
    orderTotalAmount?: number | null;
  }): Promise<ShadowCallState | null> {
    if (!params.sessionKey) return null;
    const key = this.makeKey(params.tenantId, params.sessionKey);
    const state = await this.store.get(key);
    if (!state) return null;
    const next: ShadowCallState = {
      ...state,
      idempotencyKey: params.orderStatus === 'committed' ? params.idempotencyKey : null,
      orderStatus: params.orderStatus,
      orderId: params.orderId ?? state.orderId ?? null,
      orderNumber: params.orderNumber ?? state.orderNumber ?? null,
      orderTotalAmount: params.orderTotalAmount ?? state.orderTotalAmount ?? null,
      orderAttemptSeq:
        params.orderStatus === 'failed'
          ? (state.orderAttemptSeq || 1) + 1
          : (state.orderAttemptSeq || 1),
      confirmed: params.orderStatus === 'committed',
      updatedAt: Date.now(),
    };
    await this.store.set(key, next, SHADOW_TTL_MS);
    return next;
  }

  public async isRepetitionLoop(
    tenantId: string | null | undefined,
    sessionKey?: string | null
  ): Promise<boolean> {
    const state = await this.getState(tenantId, sessionKey);
    return Boolean(state && state.consecutiveRepeats >= 2);
  }

  public async clearSession(
    tenantId: string | null | undefined,
    sessionKey?: string | null
  ): Promise<void> {
    if (!sessionKey) return;
    await this.store.del(this.makeKey(tenantId, sessionKey));
  }
}

export const shadowMemoryService = new ShadowMemoryService();
