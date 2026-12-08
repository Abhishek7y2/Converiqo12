export interface ExtractedCallerIdentity {
  name?: string;
  phone?: string;
  email?: string;
  location?: string;
}

const PLACEHOLDER_NAME_RE =
  /^(?:voice\s+(?:playground\s+)?caller(?:\s*\([^)]*\))?|unknown(?:\s+caller)?|caller|customer|user|guest|prospect|outbound\s+caller)$/i;

const NON_NAME_WORDS = new Set([
  'a', 'an', 'the', 'is', 'am', 'are', 'was', 'were', 'be', 'been',
  'not', 'no', 'yes', 'ok', 'okay', 'haan', 'han', 'ji', 'bilkul',
  'calling', 'speaking', 'talking', 'looking', 'trying', 'wanting',
  'buying', 'ordering', 'asking', 'checking', 'interested', 'fine',
  'good', 'great', 'well', 'here', 'there', 'from', 'in', 'at', 'on',
  'to', 'for', 'with', 'about', 'sir', 'madam', 'maam', 'mam',
  'new', 'existing', 'hungry', 'ready', 'back', 'able', 'unable',
  'samosa', 'cake', 'cakes', 'order', 'price', 'delivery', 'pickup',
  'bol', 'raha', 'rahi', 'hoon', 'hun', 'hai', 'hain', 'mera', 'meri',
]);

export function isPlaceholderCallerName(name?: string | null): boolean {
  const trimmed = String(name || '').trim();
  if (!trimmed) return true;
  return PLACEHOLDER_NAME_RE.test(trimmed);
}

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function cleanCandidateName(raw: string): string | undefined {
  const cleaned = raw
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\b(?:hai|hoon|hun|speaking|calling|here|from|and|aur)\b.*$/i, '')
    .trim();
  if (!cleaned) return undefined;

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 3) return undefined;

  for (const w of words) {
    const low = w.toLowerCase().replace(/[^a-z]/g, '');
    if (low.length < 2 || NON_NAME_WORDS.has(low)) {
      return undefined;
    }
  }
  const formatted = toTitleCase(words.join(' '));
  if (isPlaceholderCallerName(formatted)) return undefined;
  return formatted;
}

export function extractCallerIdentityFromTexts(
  texts: Array<string | null | undefined>
): ExtractedCallerIdentity {
  const result: ExtractedCallerIdentity = {};

  for (const rawText of texts) {
    const text = String(rawText || '').trim();
    if (!text) continue;

    if (!result.name) {
      const namePatterns = [
        /\b(?:my\s+name\s+is|mera\s+naam|naam\s+hai|i\s+am|i'm|this\s+is|myself)\s+([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})/i,
        /\b([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,1})\s+bol\s+rah[ai]\s+(?:hoon|hun)\b/i,
      ];
      for (const re of namePatterns) {
        const m = text.match(re);
        if (m && m[1]) {
          const candidate = cleanCandidateName(m[1]);
          if (candidate) {
            result.name = candidate;
            break;
          }
        }
      }
    }

    if (!result.phone) {
      const inPhoneMatch = text.match(/(?:\+?91[\s-]?)?([6-9]\d{9})\b/);
      if (inPhoneMatch && inPhoneMatch[1]) {
        result.phone = `+91${inPhoneMatch[1]}`;
      } else {
        const intlMatch = text.match(/\+[1-9]\d{8,14}\b/);
        if (intlMatch) {
          result.phone = intlMatch[0];
        }
      }
    }

    if (!result.email) {
      const emailMatch = text.match(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i);
      if (emailMatch && !/@converiqo\.ai$/i.test(emailMatch[0])) {
        result.email = emailMatch[0].toLowerCase();
      }
    }

    if (!result.location) {
      const locMatch = text.match(
        /\b(okhla\s+phase\s+(?:one|two|three|1|2|3)|sector\s+\d+[a-z]?|noida|gurgaon|gurugram|delhi|new\s+delhi|mumbai|bangalore|bengaluru|pune|hyderabad|chennai|kolkata)\b/i
      );
      if (locMatch && locMatch[1]) {
        result.location = toTitleCase(locMatch[1]);
      }
    }
  }

  return result;
}
