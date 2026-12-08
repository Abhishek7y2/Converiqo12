/**
 * Normalizes email address: lowercases, trims whitespace, returns null if empty.
 */
export function normalizeEmail(email?: string | null): string | null {
  if (!email) return null;
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || !cleaned.includes('@')) return null;
  return cleaned;
}

/**
 * Normalizes phone numbers to standard international E.164 format.
 * Defaults 10-digit Indian numbers to +91 country prefix.
 */
export function normalizePhone(phone?: string | null): string | null {
  if (!phone) return null;

  // Strip all non-digit characters except leading plus
  let cleaned = phone.trim().replace(/[^\d+]/g, '');

  if (!cleaned) return null;

  // If starts with 0, replace leading 0 with +91 (common in India)
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = '+91' + cleaned.slice(1);
  } else if (!cleaned.startsWith('+')) {
    // If 10 digits, prepend standard Indian country code +91
    if (cleaned.length === 10) {
      cleaned = '+91' + cleaned;
    } else {
      cleaned = '+' + cleaned;
    }
  }

  return cleaned;
}

/**
 * Checks whether an email is from a generic public webmail provider.
 */
export function isGenericEmailDomain(email?: string | null): boolean {
  if (!email) return true;
  const parts = email.split('@');
  if (parts.length < 2) return true;
  const domain = parts[1].toLowerCase();

  const genericDomains = new Set([
    'gmail.com',
    'yahoo.com',
    'hotmail.com',
    'outlook.com',
    'aol.com',
    'icloud.com',
    'mail.com',
    'zoho.com',
    'yandex.com',
    'proton.me',
    'protonmail.com',
  ]);

  return genericDomains.has(domain);
}
