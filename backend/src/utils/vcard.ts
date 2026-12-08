/**
 * Converiqo CRM - vCard Serializer (RFC 2426 / RFC 6350 compliant vCard 3.0)
 *
 * Implements safe, standards-compliant vCard serialization:
 * - Proper escaping of reserved characters (\, ;, ,, newlines).
 * - Preservation of international UTF-8 Unicode characters.
 * - HTTP header-safe filename generation.
 * - Support for single-contact and combined multi-contact vCards.
 */

export interface VCardContactInput {
  id?: string;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  organizationName?: string | null;
  role?: string | null;
  phone?: string | null;
  email?: string | null;
  businessEmail?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  website?: string | null;
  notes?: string | null;
  updatedAt?: Date | string | null;
}

/**
 * Escapes special delimiter characters in vCard text fields according to RFC 2426.
 */
export function escapeVCardText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .trim();
}

/**
 * Sanitizes a filename to ensure safe Content-Disposition attachment headers.
 */
export function sanitizeFilename(name?: string | null, fallback = 'contact'): string {
  if (!name || !name.trim()) return `${fallback}.vcf`;
  const sanitized = name
    .replace(/[^\w\s.-]/gi, '')
    .trim()
    .replace(/\s+/g, '_');
  return `${sanitized || fallback}.vcf`;
}

/**
 * Serializes a single contact record into standard vCard 3.0 format.
 */
export function serializeSingleVCard(contact: VCardContactInput): string {
  const firstName = contact.firstName || '';
  const lastName = contact.lastName || '';
  const fullName = contact.name || `${firstName} ${lastName}`.trim() || 'Contact';

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `PRODID:-//Converiqo AI//Converiqo CRM vCard Engine 1.0//EN`,
    `FN:${escapeVCardText(fullName)}`,
    `N:${escapeVCardText(lastName)};${escapeVCardText(firstName)};;;`,
  ];

  if (contact.organizationName) {
    lines.push(`ORG:${escapeVCardText(contact.organizationName)}`);
  }

  if (contact.role) {
    lines.push(`TITLE:${escapeVCardText(contact.role)}`);
  }

  const primaryPhone = contact.phone;
  if (primaryPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${primaryPhone.trim()}`);
  }

  const primaryEmail = contact.businessEmail || contact.email;
  if (primaryEmail) {
    lines.push(`EMAIL;TYPE=WORK,INTERNET:${primaryEmail.trim()}`);
  }

  if (contact.address || contact.city || contact.state || contact.country) {
    const street = escapeVCardText(contact.address);
    const locality = escapeVCardText(contact.city);
    const region = escapeVCardText(contact.state);
    const country = escapeVCardText(contact.country || 'India');
    lines.push(`ADR;TYPE=WORK:;;${street};${locality};${region};;${country}`);
  }

  if (contact.website) {
    lines.push(`URL:${escapeVCardText(contact.website)}`);
  }

  if (contact.notes) {
    lines.push(`NOTE:${escapeVCardText(contact.notes)}`);
  }

  const revDate = contact.updatedAt ? new Date(contact.updatedAt) : new Date();
  lines.push(`REV:${revDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);
  lines.push('END:VCARD');

  return lines.join('\r\n');
}

/**
 * Serializes multiple contact records into a combined vCard (.vcf) stream.
 */
export function serializeMultiVCard(contacts: VCardContactInput[]): string {
  return contacts.map(serializeSingleVCard).join('\r\n\r\n');
}
