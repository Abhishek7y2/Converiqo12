/**
 * Maps provider / Meta delivery errors to enterprise, user-facing copy.
 * Table cells use `short`; drawers/tooltips use `detail`.
 */

export type DeliveryMessageView = {
  short: string;
  detail: string;
  code?: string;
  title: string;
};

const TABLE_SHORT_MAX = 80;

type MetaCodeEntry = {
  title: string;
  short: string;
  detail: string;
};

const META_CODE_MAP: Record<string, MetaCodeEntry> = {
  '131049': {
    title: 'Marketing limit reached',
    short: 'Marketing limit reached - try again in ~24h',
    detail:
      'This recipient hit WhatsApp’s per-user MARKETING limit (counts across all businesses). Your template was accepted, but Meta dropped delivery. Wait ~24h, ask the user to message you first (opens a 24h window), or use a UTILITY template for transactional content.',
  },
  '131026': {
    title: 'Message undeliverable',
    short: 'Message could not be delivered to this number',
    detail:
      'WhatsApp could not deliver this message to the recipient’s device. Confirm the number is on WhatsApp and try again later.',
  },
  '131047': {
    title: 'Re-engagement required',
    short: 'Re-engagement required — recipient must message first',
    detail:
      'Meta requires the recipient to message your business first before more marketing messages can be delivered. Wait for an inbound reply, then retry.',
  },
  '131048': {
    title: 'Throughput / spam limit',
    short: 'Send rate limited by Meta — retry shortly',
    detail:
      'Meta temporarily limited sends due to throughput or spam-rate safeguards. Wait a short period and retry with a smaller batch if needed.',
  },
  '130429': {
    title: 'Rate limited',
    short: 'Rate limited — retry in a few minutes',
    detail:
      'WhatsApp rate-limited this send. Wait a few minutes and retry. Reduce concurrent sends if this continues.',
  },
  '131051': {
    title: 'Unsupported message',
    short: 'Message type not supported for this recipient',
    detail:
      'WhatsApp rejected this message type for the recipient. Check the template category and content, then retry.',
  },
  '132000': {
    title: 'Template parameter mismatch',
    short: 'Template variables do not match Meta’s template',
    detail:
      'The template parameters sent do not match the approved Meta template. Fix variable mapping and retry.',
  },
  '132001': {
    title: 'Template not found',
    short: 'Approved WhatsApp template not found',
    detail:
      'The WhatsApp template was not found or is not approved for this WABA. Verify the template name and language.',
  },
  '133010': {
    title: 'Account restricted',
    short: 'WhatsApp business account is restricted',
    detail:
      'The WhatsApp Business account appears restricted or locked. Resolve the account status in Meta Business Manager before retrying.',
  },
};

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Remove tip/spam guidance notes that are not true delivery failures. */
export function isProviderTipNote(note?: string | null): boolean {
  const n = String(note || '').toLowerCase();
  if (!n) return false;
  return (
    n.includes('spam') ||
    n.includes('promotions') ||
    n.includes('gmail smtp') ||
    n.includes('accepted by amazon ses') ||
    n.includes('accepted by your configured smtp') ||
    n.includes('configuration set events')
  );
}

export function sanitizeDeliveryText(raw?: string | null): string {
  if (!raw) return '';
  return stripHtml(String(raw));
}

export function pickRecipientStatusNote(
  ...candidates: Array<string | null | undefined>
): string | undefined {
  for (const c of candidates) {
    const s = sanitizeDeliveryText(c);
    if (!s || isProviderTipNote(s)) continue;
    return s;
  }
  return undefined;
}

function detectCodeFromText(text: string): string | undefined {
  const m = text.match(/\b(13\d{4}|130429)\b/);
  if (m?.[1]) return m[1];
  // Legacy long Meta copy without an explicit code prefix
  if (/per-user\s+marketing\s+limit|marketing\s+limit\s+reached/i.test(text)) {
    return '131049';
  }
  return undefined;
}

function truncate(text: string, max = TABLE_SHORT_MAX): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Build short + detail delivery messaging for table cells and drawers.
 */
export function formatCampaignDeliveryMessage(opts: {
  errorCode?: string | number | null;
  notes?: Array<string | null | undefined>;
}): DeliveryMessageView | null {
  const rawNote = pickRecipientStatusNote(...(opts.notes || []));
  const codeFromProp =
    opts.errorCode != null && String(opts.errorCode).trim() !== ''
      ? String(opts.errorCode).trim()
      : undefined;
  const code = codeFromProp || (rawNote ? detectCodeFromText(rawNote) : undefined);
  const mapped = code ? META_CODE_MAP[code] : undefined;

  if (mapped) {
    return {
      code,
      title: mapped.title,
      short: mapped.short,
      detail: mapped.detail,
    };
  }

  if (!rawNote && !code) return null;

  const cleaned = rawNote || (code ? `Delivery error ${code}` : '');
  return {
    code,
    title: code ? `Error ${code}` : 'Delivery note',
    short: truncate(cleaned),
    detail: cleaned,
  };
}

/** Convenience for table cells — always returns a display string or empty. */
export function friendlyDeliveryNoteShort(opts: {
  errorCode?: string | number | null;
  notes?: Array<string | null | undefined>;
}): string {
  return formatCampaignDeliveryMessage(opts)?.short || '';
}
