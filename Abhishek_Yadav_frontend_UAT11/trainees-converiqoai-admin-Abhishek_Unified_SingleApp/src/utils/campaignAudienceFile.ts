/**
 * Enterprise audience file parsing for CRM campaigns (CSV / XLSX / XLS).
 * Tolerant column aliases, headerless files, Excel number / scientific notation.
 * Reachability: Name + (Email OR Phone) — same rule as Campaign Users.
 */

export type AudienceLeadRow = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  company_name?: string;
  industry?: string;
};

export type AudienceParseSuccess = {
  ok: true;
  leads: AudienceLeadRow[];
  fileName: string;
  detectedColumns: {
    phone?: string;
    name?: string;
    email?: string;
    company?: string;
    industry?: string;
  };
  /** @deprecated use skippedInvalid — kept for callers */
  skippedEmptyPhone: number;
  skippedInvalid: number;
  emptySkipped: number;
  rowIssues: string[];
  truncated: boolean;
  totalDataRows: number;
  headerless: boolean;
};

export type AudienceParseFailure = {
  ok: false;
  message: string;
};

export type AudienceParseResult = AudienceParseSuccess | AudienceParseFailure;

const PHONE_ALIASES = [
  'phone',
  'phonenumber',
  'phone_number',
  'phone no',
  'phone no.',
  'mobile',
  'mobilenumber',
  'mobile_number',
  'mobile no',
  'mobile no.',
  'cell',
  'cellphone',
  'cell_phone',
  'whatsapp',
  'whatsappnumber',
  'whatsapp_number',
  'wa',
  'wa_number',
  'wanumber',
  'contact',
  'contactnumber',
  'contact_number',
  'contact no',
  'contact no.',
  'tel',
  'telephone',
  'msisdn',
  'primaryphone',
  'primary_phone',
  'customerphone',
  'customer_phone',
  'phoneno',
  'mob',
  'ph',
];

const NAME_ALIASES = [
  'name',
  'fullname',
  'full_name',
  'fullname',
  'customer_name',
  'lead_name',
  'contact_name',
  'contactname',
  'lead',
  'customer',
  'person',
];

const EMAIL_ALIASES = ['email', 'email_address', 'emailaddress', 'mail', 'e_mail'];

const COMPANY_ALIASES = [
  'company',
  'company_name',
  'companyname',
  'organization',
  'organisation',
  'org',
  'business',
];

const INDUSTRY_ALIASES = [
  'industry',
  'sector',
  'vertical',
  'business_industry',
  'business industry',
  'industry_sector',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** After normalizePhoneValue — digits with optional 91 prefix */
const PHONE_DIGIT_OK = (digits: string) => digits.length >= 10 && digits.length <= 15;

function normalizeHeader(raw: unknown): string {
  return String(raw ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[_./\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactHeader(normalized: string): string {
  return normalized.replace(/\s+/g, '');
}

function headerMatches(normalized: string, aliases: string[]): boolean {
  const compact = compactHeader(normalized);
  for (const alias of aliases) {
    const a = normalizeHeader(alias);
    const ac = compactHeader(a);
    if (normalized === a || compact === ac) return true;
    if (normalized.includes(a) || compact.includes(ac)) return true;
  }
  return false;
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    const compact = compactHeader(h);
    for (const alias of aliases) {
      const a = normalizeHeader(alias);
      if (h === a || compact === compactHeader(a)) return i;
    }
  }
  for (let i = 0; i < headers.length; i++) {
    if (headerMatches(headers[i], aliases)) return i;
  }
  return -1;
}

/** Convert any cell (string / number / scientific notation) into a display string. */
export function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (Number.isInteger(value) || Math.abs(value - Math.round(value)) < 1e-6) {
      return String(Math.round(value));
    }
    return String(value);
  }
  const text = String(value).replace(/^\uFEFF/, '').trim();
  if (/^[+-]?\d+(\.\d+)?e[+-]?\d+$/i.test(text)) {
    const n = Number(text);
    if (Number.isFinite(n)) {
      return String(Math.round(n));
    }
  }
  return text;
}

export function digitsOnly(value: string): string {
  return String(value || '').replace(/\D+/g, '');
}

export function normalizePhoneValue(raw: unknown): string {
  const text = cellToString(raw).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  let digits = digitsOnly(text);
  if (!digits) return '';
  if (digits.length === 10) {
    digits = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  }
  if (!PHONE_DIGIT_OK(digits)) return '';
  return digits;
}

function looksLikePhone(value: unknown): boolean {
  return Boolean(normalizePhoneValue(value));
}

function looksLikeEmail(value: unknown): boolean {
  const text = cellToString(value);
  return EMAIL_REGEX.test(text);
}

function isLikelyHeaderLabel(value: unknown): boolean {
  const n = normalizeHeader(value);
  if (!n) return false;
  if (looksLikePhone(value) || looksLikeEmail(value)) return false;
  return (
    headerMatches(n, PHONE_ALIASES) ||
    headerMatches(n, NAME_ALIASES) ||
    headerMatches(n, EMAIL_ALIASES) ||
    headerMatches(n, COMPANY_ALIASES) ||
    headerMatches(n, INDUSTRY_ALIASES)
  );
}

/** True when row 1 is data rather than column titles. */
export function isHeaderlessDataRow(row: unknown[]): boolean {
  const cells = (row || []).map(cellToString).filter((c) => c.trim() !== '');
  if (cells.length === 0) return false;
  const phoneHits = cells.filter((c) => looksLikePhone(c)).length;
  const emailHits = cells.filter((c) => looksLikeEmail(c)).length;
  const labelHits = cells.filter((c) => isLikelyHeaderLabel(c)).length;
  if (labelHits > 0) return false;
  if (phoneHits >= 1) return true;
  if (emailHits >= 1) return true;
  return false;
}

function inferPhoneColumn(headers: string[], dataRows: string[][]): number {
  let bestIdx = -1;
  let bestScore = 0;
  const sample = dataRows.slice(0, 40);
  if (!sample.length) return -1;

  for (let col = 0; col < Math.max(headers.length, 1); col++) {
    let hits = 0;
    let nonEmpty = 0;
    for (const row of sample) {
      const cell = row[col] ?? '';
      if (!String(cell).trim()) continue;
      nonEmpty += 1;
      if (looksLikePhone(cell)) hits += 1;
    }
    if (nonEmpty === 0) continue;
    const score = hits / nonEmpty;
    if (score >= 0.5 && hits >= 1 && score > bestScore) {
      bestScore = score;
      bestIdx = col;
    }
  }
  return bestIdx;
}

function inferEmailColumn(dataRows: string[][], phoneIdx: number): number {
  let bestIdx = -1;
  let bestScore = 0;
  const sample = dataRows.slice(0, 40);
  const width = sample.reduce((m, r) => Math.max(m, r.length), 0);
  for (let col = 0; col < width; col++) {
    if (col === phoneIdx) continue;
    let hits = 0;
    let nonEmpty = 0;
    for (const row of sample) {
      const cell = row[col] ?? '';
      if (!String(cell).trim()) continue;
      nonEmpty += 1;
      if (looksLikeEmail(cell)) hits += 1;
    }
    if (nonEmpty === 0) continue;
    const score = hits / nonEmpty;
    if (score >= 0.5 && hits >= 1 && score > bestScore) {
      bestScore = score;
      bestIdx = col;
    }
  }
  return bestIdx;
}

function inferNameColumn(
  dataRows: string[][],
  phoneIdx: number,
  emailIdx: number
): number {
  const width = dataRows.reduce((m, r) => Math.max(m, r.length), 0);
  for (let col = 0; col < width; col++) {
    if (col === phoneIdx || col === emailIdx) continue;
    let textHits = 0;
    let nonEmpty = 0;
    for (const row of dataRows.slice(0, 20)) {
      const cell = row[col] ?? '';
      if (!String(cell).trim()) continue;
      nonEmpty += 1;
      if (!looksLikePhone(cell) && !looksLikeEmail(cell)) textHits += 1;
    }
    if (nonEmpty > 0 && textHits / nonEmpty >= 0.5) return col;
  }
  return -1;
}

function formatColumnList(headers: string[]): string {
  const labeled = headers
    .map((h, i) => (h ? `"${h}"` : `Column ${i + 1}`))
    .filter(Boolean);
  if (!labeled.length) return '(no headers detected)';
  if (labeled.length <= 8) return labeled.join(', ');
  return `${labeled.slice(0, 8).join(', ')} (+${labeled.length - 8} more)`;
}

export function buildAudienceParseError(opts: {
  reason:
    | 'unsupported'
    | 'empty_sheet'
    | 'no_data'
    | 'no_phone'
    | 'no_contact'
    | 'no_valid_rows'
    | 'read_failed';
  headers?: string[];
  fileName?: string;
  samples?: string[];
}): string {
  switch (opts.reason) {
    case 'unsupported':
      return 'Unsupported file type. Please upload a .csv, .xlsx, or .xls file.';
    case 'empty_sheet':
      return 'This spreadsheet has no sheets or is empty. Please upload a file with a header row and lead data.';
    case 'no_data':
      return 'No lead rows found. Add at least one contact with a name and email or phone, then try again.';
    case 'no_phone':
    case 'no_contact': {
      const cols = formatColumnList(opts.headers || []);
      return (
        `We could not find an email or phone column in your file. ` +
        `Detected columns: ${cols}. ` +
        `Rename columns to Name, Email, and/or Phone (Mobile / WhatsApp also work) — or use the download template.`
      );
    }
    case 'no_valid_rows': {
      const sample =
        opts.samples && opts.samples.length
          ? ` Sample values seen: ${opts.samples.map((s) => `"${s}"`).join(', ')}.`
          : '';
      return (
        `Your file was read, but no rows had a valid name with email or phone.${sample} ` +
        `Each row needs a name and at least one of: email, or Indian mobile (e.g. 9876543210).`
      );
    }
    case 'read_failed':
      return (
        `We could not read${opts.fileName ? ` “${opts.fileName}”` : ' this file'}. ` +
        'Please re-export as CSV or Excel (.xlsx) and try again. If the issue continues, download our template and paste your leads into it.'
      );
    default:
      return 'Audience file could not be processed. Please try again with the campaign template.';
  }
}

/**
 * Parse a sheet matrix (optional header row + data rows) into campaign audience leads.
 * Rule: Name required + Email OR Phone (one is enough).
 */
export function parseAudienceMatrix(
  matrix: (string | number | null | undefined)[][],
  opts: { fileName?: string; maxLeads?: number } = {}
): AudienceParseResult {
  const maxLeads = opts.maxLeads != null ? Math.max(1, opts.maxLeads) : undefined;
  const fileName = opts.fileName || 'upload';

  const nonEmpty = (matrix || []).filter(
    (row) => Array.isArray(row) && row.some((cell) => cellToString(cell).trim() !== '')
  );
  if (nonEmpty.length === 0) {
    return {
      ok: false,
      message: buildAudienceParseError({ reason: 'empty_sheet', fileName }),
    };
  }

  const headerless = isHeaderlessDataRow(nonEmpty[0] as unknown[]);
  let displayHeaders: string[] = [];
  let headers: string[] = [];
  let dataMatrix: (string | number | null | undefined)[][] = [];

  if (headerless) {
    dataMatrix = nonEmpty;
    const width = dataMatrix.reduce((m, r) => Math.max(m, r.length), 0);
    displayHeaders = Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
    headers = displayHeaders.map((h) => normalizeHeader(h));
  } else {
    if (nonEmpty.length < 2) {
      return {
        ok: false,
        message: buildAudienceParseError({ reason: 'no_data', fileName }),
      };
    }
    displayHeaders = nonEmpty[0].map((h) => cellToString(h));
    headers = displayHeaders.map(normalizeHeader);
    dataMatrix = nonEmpty.slice(1);
  }

  const dataRows = dataMatrix.map((row) => row.map((c) => cellToString(c).trim()));

  let phoneIdx = headerless ? -1 : findColumnIndex(headers, PHONE_ALIASES);
  let nameIdx = headerless ? -1 : findColumnIndex(headers, NAME_ALIASES);
  let emailIdx = headerless ? -1 : findColumnIndex(headers, EMAIL_ALIASES);
  const companyIdx = headerless ? -1 : findColumnIndex(headers, COMPANY_ALIASES);
  const industryIdx = headerless ? -1 : findColumnIndex(headers, INDUSTRY_ALIASES);

  if (nameIdx >= 0 && companyIdx >= 0 && nameIdx === companyIdx) {
    nameIdx = headers.findIndex(
      (h, i) =>
        i !== companyIdx && headerMatches(h, NAME_ALIASES) && !headerMatches(h, COMPANY_ALIASES)
    );
  }

  if (phoneIdx < 0) {
    phoneIdx = inferPhoneColumn(headers, dataRows);
  }
  if (emailIdx < 0) {
    emailIdx = inferEmailColumn(dataRows, phoneIdx);
  }
  if (nameIdx < 0) {
    nameIdx = inferNameColumn(dataRows, phoneIdx, emailIdx);
  }

  if (headerless) {
    if (nameIdx >= 0) displayHeaders[nameIdx] = 'Name';
    if (phoneIdx >= 0) displayHeaders[phoneIdx] = 'Phone';
    if (emailIdx >= 0) displayHeaders[emailIdx] = 'Email';
    if (companyIdx >= 0) displayHeaders[companyIdx] = 'Company';
    if (industryIdx >= 0) displayHeaders[industryIdx] = 'Industry';
  }

  if (phoneIdx < 0 && emailIdx < 0) {
    return {
      ok: false,
      message: buildAudienceParseError({
        reason: 'no_contact',
        headers: displayHeaders.filter(Boolean),
        fileName,
      }),
    };
  }

  const leads: AudienceLeadRow[] = [];
  const rowIssues: string[] = [];
  let skippedInvalid = 0;
  let emptySkipped = 0;
  const samples: string[] = [];
  const slice = maxLeads != null ? dataRows.slice(0, maxLeads) : dataRows;
  const truncated = maxLeads != null && dataRows.length > maxLeads;
  // Spreadsheet row numbers: headerless → row 1 is first data; else header is row 1
  const dataRowOffset = headerless ? 1 : 2;

  for (let i = 0; i < slice.length; i++) {
    const cols = slice[i];
    const sheetRow = dataRowOffset + i;
    const phoneRaw = phoneIdx >= 0 ? cols[phoneIdx] || '' : '';
    const emailRaw = emailIdx >= 0 ? (cols[emailIdx] || '').trim() : '';
    const nameRaw =
      nameIdx >= 0 && cols[nameIdx] && !looksLikePhone(cols[nameIdx]) && !looksLikeEmail(cols[nameIdx])
        ? String(cols[nameIdx]).trim()
        : '';

    if (samples.length < 3 && (phoneRaw || emailRaw || nameRaw)) {
      samples.push((nameRaw || emailRaw || phoneRaw).slice(0, 40));
    }

    if (!nameRaw && !emailRaw && !phoneRaw) {
      emptySkipped += 1;
      continue;
    }

    const phone = phoneRaw ? normalizePhoneValue(phoneRaw) : '';
    const email = emailRaw && EMAIL_REGEX.test(emailRaw) ? emailRaw.toLowerCase() : '';

    if (!nameRaw || nameRaw.length < 2) {
      const msg = `Row ${sheetRow}: Enter a full name`;
      if (rowIssues.length < 50) rowIssues.push(msg);
      skippedInvalid += 1;
      continue;
    }

    if (emailRaw && !email && !phone) {
      const msg = `Row ${sheetRow}: Enter a valid email address`;
      if (rowIssues.length < 50) rowIssues.push(msg);
      skippedInvalid += 1;
      continue;
    }

    if (phoneRaw && !phone && !email) {
      const msg = `Row ${sheetRow}: Enter a valid Indian mobile number`;
      if (rowIssues.length < 50) rowIssues.push(msg);
      skippedInvalid += 1;
      continue;
    }

    if (!email && !phone) {
      const msg = `Row ${sheetRow}: Enter an email or a phone number`;
      if (rowIssues.length < 50) rowIssues.push(msg);
      skippedInvalid += 1;
      continue;
    }

    // Reachability is explicitly Email OR Phone. Keep a row ready when one
    // channel is valid, but report and omit an invalid optional alternative.
    if (emailRaw && !email && phone && rowIssues.length < 50) {
      rowIssues.push(`Row ${sheetRow}: Invalid email ignored; valid phone retained`);
    }
    if (phoneRaw && !phone && email && rowIssues.length < 50) {
      rowIssues.push(`Row ${sheetRow}: Invalid phone ignored; valid email retained`);
    }

    leads.push({
      id: `csv-${leads.length + 1}`,
      name: nameRaw,
      phone: phone || '',
      email: email || '',
      company_name: companyIdx >= 0 ? cols[companyIdx] || '' : '',
      industry: industryIdx >= 0 ? cols[industryIdx] || '' : '',
    });
  }

  if (leads.length === 0) {
    return {
      ok: false,
      message: buildAudienceParseError({
        reason: 'no_valid_rows',
        fileName,
        samples,
      }),
    };
  }

  return {
    ok: true,
    leads,
    fileName,
    detectedColumns: {
      phone: phoneIdx >= 0 ? displayHeaders[phoneIdx] || `Column ${phoneIdx + 1}` : undefined,
      name: nameIdx >= 0 ? displayHeaders[nameIdx] : undefined,
      email: emailIdx >= 0 ? displayHeaders[emailIdx] : undefined,
      company: companyIdx >= 0 ? displayHeaders[companyIdx] : undefined,
      industry: industryIdx >= 0 ? displayHeaders[industryIdx] : undefined,
    },
    skippedEmptyPhone: skippedInvalid,
    skippedInvalid,
    emptySkipped,
    rowIssues,
    truncated,
    totalDataRows: dataRows.length,
    headerless,
  };
}
