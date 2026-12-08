import { prisma } from '../../config/database';
import {
  AppError,
  BadRequestError,
  NotFoundError,
} from '../../utils/errors';
import { normalizePhone } from '../crm/leads/lead.normalization';
import {
  CreateCampaignDraftInput,
  ListCampaignsQuery,
} from './whatsapp.schema';
import { AudienceValidationResult, RecipientInput } from './whatsapp.types';
import { WhatsAppRecipientStatus } from '@prisma/client';

export const META_RATE_CARD_INR = {
  MARKETING: 0.88,
  UTILITY: 0.15,
  AUTHENTICATION: 0.15,
} as const;

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CSV_COLUMNS = 50;
export const MAX_CSV_CELL_LENGTH = 1000;
export const MAX_CSV_ROWS = 10000;

/**
 * Splits CSV content into rows and fields adhering to RFC-4180.
 * Handles quoted fields, embedded commas, newlines, and escaped double quotes ("").
 * Enforces byte size limits, field length limits, column count limits, and detects unterminated quotes.
 */
export function parseCsvRows(csvContent: string): string[][] {
  if (Buffer.byteLength(csvContent, 'utf8') > MAX_CSV_BYTES) {
    throw new BadRequestError('Audience CSV file exceeds maximum size limit of 5MB');
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let i = 0;
  const len = csvContent.length;

  while (i < len) {
    const char = csvContent[i];

    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < len && csvContent[i + 1] === '"') {
          // Escaped quote: "" -> "
          if (currentField.length >= MAX_CSV_CELL_LENGTH) {
            throw new BadRequestError(
              `Malformed CSV: Field exceeds maximum allowed length of ${MAX_CSV_CELL_LENGTH} characters at row ${rows.length + 1}`
            );
          }
          currentField += '"';
          i += 2;
          continue;
        } else {
          // Closing quote
          inQuotes = false;
          i++;
          continue;
        }
      } else {
        if (currentField.length >= MAX_CSV_CELL_LENGTH) {
          throw new BadRequestError(
            `Malformed CSV: Field exceeds maximum allowed length of ${MAX_CSV_CELL_LENGTH} characters at row ${rows.length + 1}`
          );
        }
        currentField += char;
        i++;
        continue;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
        i++;
        continue;
      } else if (char === ',') {
        if (currentRow.length >= MAX_CSV_COLUMNS) {
          throw new BadRequestError(
            `Malformed CSV: Exceeded maximum allowed columns (${MAX_CSV_COLUMNS}) at row ${rows.length + 1}`
          );
        }
        currentRow.push(currentField);
        currentField = '';
        i++;
        continue;
      } else if (char === '\r') {
        if (i + 1 < len && csvContent[i + 1] === '\n') {
          i++;
        }
        if (currentRow.length >= MAX_CSV_COLUMNS) {
          throw new BadRequestError(
            `Malformed CSV: Exceeded maximum allowed columns (${MAX_CSV_COLUMNS}) at row ${rows.length + 1}`
          );
        }
        currentRow.push(currentField);
        currentField = '';
        if (currentRow.some((f) => f.trim().length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        i++;
        continue;
      } else if (char === '\n') {
        if (currentRow.length >= MAX_CSV_COLUMNS) {
          throw new BadRequestError(
            `Malformed CSV: Exceeded maximum allowed columns (${MAX_CSV_COLUMNS}) at row ${rows.length + 1}`
          );
        }
        currentRow.push(currentField);
        currentField = '';
        if (currentRow.some((f) => f.trim().length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        i++;
        continue;
      } else {
        if (currentField.length >= MAX_CSV_CELL_LENGTH) {
          throw new BadRequestError(
            `Malformed CSV: Field exceeds maximum allowed length of ${MAX_CSV_CELL_LENGTH} characters at row ${rows.length + 1}`
          );
        }
        currentField += char;
        i++;
        continue;
      }
    }
  }

  // If input ends while still in quotes, it's malformed / unterminated quote
  if (inQuotes) {
    throw new BadRequestError('Malformed CSV: Unterminated quote in CSV content');
  }

  if (currentRow.length >= MAX_CSV_COLUMNS) {
    throw new BadRequestError(
      `Malformed CSV: Exceeded maximum allowed columns (${MAX_CSV_COLUMNS}) at row ${rows.length + 1}`
    );
  }
  currentRow.push(currentField);
  if (currentRow.some((f) => f.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Formula Injection (CSV Injection) Prevention:
 * Any cell value starting with '=', '+', '-', '@', '\t', '\r', '\n', or '|' can trigger formula
 * execution or pipe command execution in spreadsheet applications (MS Excel, LibreOffice Calc, Google Sheets).
 * Prepending a single quote (') neutralizes formula execution.
 */
export function sanitizeFormulaInjection(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (str.length === 0) {
    return '';
  }

  // Check raw first char for control characters and formula triggers
  const firstRaw = str[0];
  if (
    firstRaw === '\t' ||
    firstRaw === '\r' ||
    firstRaw === '\n' ||
    firstRaw === '=' ||
    firstRaw === '+' ||
    firstRaw === '-' ||
    firstRaw === '@' ||
    firstRaw === '|'
  ) {
    return "'" + str;
  }

  // Check if leading whitespace hides a formula trigger
  const trimmed = str.trimStart();
  if (trimmed.length > 0) {
    const firstTrimmed = trimmed[0];
    if (
      firstTrimmed === '=' ||
      firstTrimmed === '+' ||
      firstTrimmed === '-' ||
      firstTrimmed === '@' ||
      firstTrimmed === '\t' ||
      firstTrimmed === '\r' ||
      firstTrimmed === '\n' ||
      firstTrimmed === '|'
    ) {
      return "'" + str;
    }
  }

  return str;
}

/**
 * Escapes a cell for RFC-4180 CSV output after applying formula injection sanitization.
 */
export function escapeCsvCell(value: string | null | undefined): string {
  const sanitized = sanitizeFormulaInjection(value);
  if (
    sanitized.includes('"') ||
    sanitized.includes(',') ||
    sanitized.includes('\n') ||
    sanitized.includes('\r')
  ) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

/**
 * Verifies whether a recipient possesses valid, verifiable marketing consent.
 * Under DPDP / GDPR and Meta WhatsApp Business policy:
 * - A mere user-supplied CSV boolean (`consent=true`, `1`, `yes`) without verifiable evidence is INSUFFICIENT.
 * - Consent evidence must represent:
 *   1. Purpose covering 'MARKETING' or 'ALL'.
 *   2. Valid documented capture source (e.g., 'WEB_FORM', 'CHECKOUT', 'CONTRACT').
 *   3. Timestamp of consent (optInAt) in the past/present, not in the future.
 *   4. Must not be revoked or withdrawn (isWithdrawn !== true).
 */
export function verifyMarketingConsent(r: RecipientInput): { isValid: boolean; reason?: string } {
  if (!r.consentEvidence) {
    return {
      isValid: false,
      reason:
        'Missing verifiable consent evidence: marketing campaigns require verified consent source, purpose, and timestamp (CSV boolean alone is insufficient)',
    };
  }

  const { purpose, source, optInAt, isWithdrawn } = r.consentEvidence;

  if (isWithdrawn) {
    return {
      isValid: false,
      reason: 'Marketing consent has been revoked or withdrawn by recipient',
    };
  }

  if (purpose !== 'MARKETING' && purpose !== 'ALL') {
    return {
      isValid: false,
      reason: `Consent purpose "${purpose}" does not authorize MARKETING communications`,
    };
  }

  if (!source || !source.trim()) {
    return {
      isValid: false,
      reason: 'Missing verifiable consent capture source (e.g. WEB_FORM, CHECKOUT, CONTRACT)',
    };
  }

  const optInDate = new Date(optInAt);
  if (isNaN(optInDate.getTime())) {
    return {
      isValid: false,
      reason: 'Invalid consent timestamp format',
    };
  }

  if (optInDate.getTime() > Date.now() + 60000) {
    return {
      isValid: false,
      reason: 'Consent timestamp cannot be in the future',
    };
  }

  return { isValid: true };
}

export class WhatsAppCampaignService {
  /**
   * Creates a draft broadcast campaign.
   */
  public async createCampaignDraft(
    tenantId: string,
    input: CreateCampaignDraftInput,
    createdById?: string
  ) {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id: input.templateId, tenantId },
    });

    if (!template) {
      throw new NotFoundError('Selected WhatsApp template not found in this tenant');
    }

    const campaign = await prisma.whatsAppCampaign.create({
      data: {
        tenantId,
        name: input.name,
        templateId: input.templateId,
        status: 'DRAFT',
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        createdById: createdById || null,
      },
      include: {
        template: {
          select: {
            id: true,
            name: true,
            category: true,
            language: true,
            status: true,
          },
        },
      },
    });

    return campaign;
  }

  /**
   * Validates audience recipients for a campaign:
   * 1. Normalizes phone numbers to standard E.164.
   * 2. Detects duplicates within the upload batch.
   * 3. Checks tenant-level opt-out suppression list.
   * 4. Enforces marketing consent (mandatory for MARKETING category templates).
   * 5. Correlates with existing CRM Leads / Contacts.
   * 6. Computes estimated cost preview (without debiting wallet!).
   */
  public async validateAudience(
    tenantId: string,
    campaignId: string,
    recipients: RecipientInput[]
  ): Promise<AudienceValidationResult> {
    const campaign = await prisma.whatsAppCampaign.findFirst({
      where: { id: campaignId, tenantId },
      include: { template: true },
    });

    if (!campaign) {
      throw new NotFoundError('WhatsApp campaign not found');
    }

    if (campaign.status !== 'DRAFT' && campaign.status !== 'VALIDATED') {
      throw new BadRequestError(
        `Audience can only be validated for campaigns in DRAFT or VALIDATED status. Current: ${campaign.status}`
      );
    }

    // Step 1: Pre-normalize all phone numbers
    const normalizedRecipients = recipients.map((r) => {
      const norm = normalizePhone(r.rawPhone);
      return {
        ...r,
        normalizedPhone: norm,
      };
    });

    const validPhones = normalizedRecipients
      .map((r) => r.normalizedPhone)
      .filter((p): p is string => !!p);

    // Step 2: Fetch suppression list entries for this tenant matching any phone in batch
    const suppressions = await prisma.whatsAppSuppression.findMany({
      where: {
        tenantId,
        normalizedPhone: { in: validPhones },
      },
      select: { normalizedPhone: true },
    });
    const suppressedSet = new Set(suppressions.map((s) => s.normalizedPhone));

    // Step 3: Fetch existing CRM contacts and leads for correlation
    const [contacts, leads] = await Promise.all([
      prisma.contact.findMany({
        where: {
          tenantId,
          normalizedPhone: { in: validPhones },
        },
        select: { id: true, normalizedPhone: true },
      }),
      prisma.lead.findMany({
        where: {
          tenantId,
          normalizedPhone: { in: validPhones },
        },
        select: { id: true, normalizedPhone: true },
      }),
    ]);

    const contactMap = new Map<string, string>();
    contacts.forEach((c) => {
      if (c.normalizedPhone) contactMap.set(c.normalizedPhone, c.id);
    });

    const leadMap = new Map<string, string>();
    leads.forEach((l) => {
      if (l.normalizedPhone) leadMap.set(l.normalizedPhone, l.id);
    });

    // Step 4: Validate each recipient against business rules
    const seenPhonesInBatch = new Set<string>();
    const evaluatedRecipients: Array<{
      tenantId: string;
      campaignId: string;
      rawPhone: string;
      normalizedPhone: string | null;
      customerName: string | null;
      contactId: string | null;
      leadId: string | null;
      hasMarketingConsent: boolean;
      consentEvidenceJson: string | null;
      status: WhatsAppRecipientStatus;
      validationError: string | null;
      variablesJson: string | null;
    }> = [];

    let validCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;
    let suppressedCount = 0;

    const isMarketing = campaign.template.category === 'MARKETING';

    for (const r of normalizedRecipients) {
      const norm = r.normalizedPhone;
      let status: WhatsAppRecipientStatus = 'VALID';
      let validationError: string | null = null;
      let hasVerifiedConsent = false;

      // 4a. Check phone validity
      if (!norm || norm.replace(/\D/g, '').length < 10 || norm.replace(/\D/g, '').length > 15) {
        status = 'INVALID_PHONE';
        validationError = 'Invalid phone number format';
        invalidCount++;
      }
      // 4b. Check duplicate in batch
      else if (seenPhonesInBatch.has(norm)) {
        status = 'DUPLICATE';
        validationError = 'Duplicate phone number in batch';
        duplicateCount++;
      }
      // 4c. Check suppression list (Opt-Out takes absolute precedence)
      else if (suppressedSet.has(norm)) {
        status = 'OPTED_OUT';
        validationError = 'Phone number is on suppression list (opted out)';
        suppressedCount++;
        seenPhonesInBatch.add(norm);
      }
      // 4d. Check verifiable marketing consent for marketing campaigns
      else if (isMarketing) {
        const consentCheck = verifyMarketingConsent(r);
        if (!consentCheck.isValid) {
          status = 'SUPPRESSED_NO_CONSENT';
          validationError = consentCheck.reason || 'Missing verifiable marketing consent';
          suppressedCount++;
          seenPhonesInBatch.add(norm);
        } else {
          status = 'VALID';
          hasVerifiedConsent = true;
          validCount++;
          seenPhonesInBatch.add(norm);
        }
      }
      // 4e. Valid non-marketing recipient (UTILITY or AUTHENTICATION)
      else {
        status = 'VALID';
        hasVerifiedConsent = !!r.hasMarketingConsent;
        validCount++;
        seenPhonesInBatch.add(norm);
      }

      evaluatedRecipients.push({
        tenantId,
        campaignId,
        rawPhone: r.rawPhone,
        normalizedPhone: norm || null,
        customerName: r.customerName || null,
        contactId: norm ? contactMap.get(norm) || null : null,
        leadId: norm ? leadMap.get(norm) || null : null,
        hasMarketingConsent: hasVerifiedConsent,
        consentEvidenceJson: r.consentEvidence ? JSON.stringify(r.consentEvidence) : null,
        status,
        validationError,
        variablesJson: r.variables ? JSON.stringify(r.variables) : null,
      });
    }

    // Step 5: Cost calculation (Preview only - NO wallet debit)
    const ratePerRecipient =
      campaign.template.category === 'MARKETING'
        ? META_RATE_CARD_INR.MARKETING
        : META_RATE_CARD_INR.UTILITY;
    const estimatedCostInr = Number((validCount * ratePerRecipient).toFixed(4));

    // Step 6: Atomic database update
    await prisma.$transaction([
      prisma.whatsAppCampaignRecipient.deleteMany({
        where: { campaignId, tenantId },
      }),
      prisma.whatsAppCampaignRecipient.createMany({
        data: evaluatedRecipients,
      }),
      prisma.whatsAppCampaign.update({
        where: { id: campaignId },
        data: {
          status: 'VALIDATED',
          totalRecipients: recipients.length,
          validRecipients: validCount,
          duplicateRecipients: duplicateCount,
          invalidRecipients: invalidCount,
          suppressedRecipients: suppressedCount,
          estimatedCostInr,
        },
      }),
    ]);

    return {
      campaignId,
      status: 'VALIDATED',
      totalRecipients: recipients.length,
      validRecipients: validCount,
      duplicateRecipients: duplicateCount,
      invalidRecipients: invalidCount,
      suppressedRecipients: suppressedCount,
      estimatedCostInr,
      ratePerRecipientInr: ratePerRecipient,
      isEstimated: true,
      rateSource: 'Meta India Rate Card (v21.0, November 2026 - unverified estimate)',
      pricingDisclaimer:
        'Non-binding estimated preview based on Meta India rate card (November 2026). Actual charges subject to wallet ledger hold approval, template category classification, and Meta delivery confirmation.',
    };
  }

  /**
   * Parses audience CSV string into RecipientInput array according to RFC-4180 rules.
   * Maps header variants (e.g. phone, mobile, rawPhone, telephone) and customer name / consent / variables.
   * Enforces maxRows limit (default 10,000).
   */
  public parseAudienceCsv(csvContent: string, maxRows = 10000): RecipientInput[] {
    if (!csvContent || !csvContent.trim()) {
      throw new BadRequestError('Uploaded CSV file is empty');
    }

    const rows = parseCsvRows(csvContent);
    if (rows.length === 0) {
      throw new BadRequestError('Uploaded CSV file contains no data rows');
    }

    const headers = rows[0].map((h) => h.trim());
    const dataRows = rows.slice(1);

    if (dataRows.length > maxRows) {
      throw new BadRequestError(
        `Audience CSV exceeds maximum limit of ${maxRows} rows (received ${dataRows.length})`
      );
    }

    // Find header indices
    const phoneIdx = headers.findIndex((h) =>
      /(^|_)(phone|mobile|rawphone|telephone|phonenumber|number)($|_)/i.test(h)
    );

    if (phoneIdx === -1) {
      throw new BadRequestError(
        'Audience CSV must contain a "phone" or "mobile" column header'
      );
    }

    const nameIdx = headers.findIndex((h) =>
      /(^|_)(name|customer|customername|fullname)($|_)/i.test(h)
    );

    const consentIdx = headers.findIndex((h) =>
      /(^|_)(consent|marketingconsent|hasmarketingconsent|optin)($|_)/i.test(h)
    );

    const consentSourceIdx = headers.findIndex((h) =>
      /(^|_)(consent_source|consentsource|consent_origin|source)($|_)/i.test(h)
    );

    const consentPurposeIdx = headers.findIndex((h) =>
      /(^|_)(consent_purpose|consentpurpose|purpose)($|_)/i.test(h)
    );

    const consentTimeIdx = headers.findIndex((h) =>
      /(^|_)(consent_timestamp|consenttimestamp|consent_date|optin_at|optin_date)($|_)/i.test(h)
    );

    const consentWithdrawnIdx = headers.findIndex((h) =>
      /(^|_)(consent_withdrawn|consentwithdrawn|withdrawn|revoked)($|_)/i.test(h)
    );

    // Variable columns (e.g. {{1}}, var1, param1, custom column names)
    const knownIndices = new Set([
      phoneIdx,
      nameIdx,
      consentIdx,
      consentSourceIdx,
      consentPurposeIdx,
      consentTimeIdx,
      consentWithdrawnIdx,
    ]);

    const varIndices: Array<{ idx: number; key: string }> = [];
    headers.forEach((h, idx) => {
      if (!knownIndices.has(idx)) {
        const braceMatch = h.match(/\{\{(\w+)\}\}/);
        const key = braceMatch ? braceMatch[1] : h;
        varIndices.push({ idx, key });
      }
    });

    const recipients: RecipientInput[] = [];

    for (const row of dataRows) {
      // Skip empty rows
      if (row.every((cell) => !cell || !cell.trim())) {
        continue;
      }

      const rawPhone = row[phoneIdx]?.trim() || '';
      const customerName = nameIdx !== -1 ? row[nameIdx]?.trim() || undefined : undefined;

      let hasMarketingConsent = false;
      if (consentIdx !== -1) {
        const val = row[consentIdx]?.trim().toLowerCase();
        hasMarketingConsent = val === 'true' || val === '1' || val === 'yes' || val === 'y';
      }

      // Parse structured consent evidence if columns are present
      let consentEvidence: any = undefined;
      if (consentSourceIdx !== -1 || consentTimeIdx !== -1) {
        const source = consentSourceIdx !== -1 ? row[consentSourceIdx]?.trim() : '';
        const optInAt = consentTimeIdx !== -1 ? row[consentTimeIdx]?.trim() : '';
        const rawPurpose = consentPurposeIdx !== -1 ? row[consentPurposeIdx]?.trim().toUpperCase() : 'MARKETING';
        const purpose = ['MARKETING', 'UTILITY', 'AUTHENTICATION', 'ALL'].includes(rawPurpose)
          ? rawPurpose
          : 'MARKETING';
        const withdrawnVal = consentWithdrawnIdx !== -1 ? row[consentWithdrawnIdx]?.trim().toLowerCase() : undefined;
        const isWithdrawn = withdrawnVal === 'true' || withdrawnVal === '1' || withdrawnVal === 'yes';

        if (source || optInAt) {
          consentEvidence = {
            purpose,
            source: source || '',
            optInAt: optInAt || '',
            isWithdrawn,
          };
        }
      }

      const variables: Record<string, string> = {};
      for (const { idx, key } of varIndices) {
        const val = row[idx]?.trim();
        if (val) {
          variables[key] = val;
        }
      }

      recipients.push({
        rawPhone,
        customerName: customerName || undefined,
        hasMarketingConsent,
        consentEvidence,
        variables: Object.keys(variables).length > 0 ? variables : undefined,
      });
    }

    if (recipients.length === 0) {
      throw new BadRequestError('Audience CSV contains no non-empty recipient records');
    }

    return recipients;
  }

  /**
   * Validates audience directly from raw CSV content.
   */
  public async validateAudienceCsv(
    tenantId: string,
    campaignId: string,
    csvContent: string,
    maxRows = 10000
  ): Promise<AudienceValidationResult> {
    const recipients = this.parseAudienceCsv(csvContent, maxRows);
    return this.validateAudience(tenantId, campaignId, recipients);
  }

  /**
   * Lists campaigns for a tenant.
   */
  public async listCampaigns(tenantId: string, query: ListCampaignsQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const [total, campaigns] = await Promise.all([
      prisma.whatsAppCampaign.count({ where }),
      prisma.whatsAppCampaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          template: {
            select: {
              id: true,
              name: true,
              category: true,
              language: true,
              status: true,
            },
          },
        },
      }),
    ]);

    return {
      campaigns,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves single campaign detail with recipient statistics.
   */
  public async getCampaign(tenantId: string, id: string) {
    const campaign = await prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId },
      include: {
        template: true,
        recipients: {
          take: 50,
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundError('WhatsApp campaign not found');
    }

    return campaign;
  }

  /**
   * Exports rejected campaign recipients as an RFC-4180 CSV with Formula Injection sanitization.
   */
  public async exportRejectedRecipientsCsv(tenantId: string, campaignId: string): Promise<string> {
    const campaign = await prisma.whatsAppCampaign.findFirst({
      where: { id: campaignId, tenantId },
    });

    if (!campaign) {
      throw new NotFoundError('WhatsApp campaign not found');
    }

    const rejectedRecipients = await prisma.whatsAppCampaignRecipient.findMany({
      where: {
        campaignId,
        tenantId,
        status: { not: 'VALID' },
      },
      orderBy: { createdAt: 'asc' },
    });

    const header = ['Phone', 'Customer Name', 'Status', 'Rejection Reason', 'Marketing Consent'];
    const lines: string[] = [header.map(escapeCsvCell).join(',')];

    for (const r of rejectedRecipients) {
      const row = [
        r.rawPhone || '',
        r.customerName || '',
        r.status,
        r.validationError || '',
        r.hasMarketingConsent ? 'Yes' : 'No',
      ];
      lines.push(row.map(escapeCsvCell).join(','));
    }

    return lines.join('\r\n');
  }

  /**
   * Live dispatch of a validated campaign.
   * Gated: fails closed because BullMQ / Redis durable queue is absent.
   * Enforces pre-dispatch suppression rechecking before queue handoff.
   */
  public async dispatchCampaign(tenantId: string, id: string) {
    const campaign = await prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId },
      include: { template: true },
    });

    if (!campaign) {
      throw new NotFoundError('WhatsApp campaign not found');
    }

    // Pre-dispatch security gate: Re-verify active suppressions against current tenant suppression list
    const validRecipients = await prisma.whatsAppCampaignRecipient.findMany({
      where: { campaignId: id, tenantId, status: 'VALID' },
      select: { id: true, normalizedPhone: true },
    });

    const phones = validRecipients
      .map((r) => r.normalizedPhone)
      .filter((p): p is string => !!p);

    if (phones.length > 0) {
      const activeSuppressions = await prisma.whatsAppSuppression.findMany({
        where: { tenantId, normalizedPhone: { in: phones } },
        select: { normalizedPhone: true },
      });
      if (activeSuppressions.length > 0) {
        const newlySuppressedSet = new Set(activeSuppressions.map((s) => s.normalizedPhone));
        const newlyOptedOutIds = validRecipients
          .filter((r) => r.normalizedPhone && newlySuppressedSet.has(r.normalizedPhone))
          .map((r) => r.id);
        if (newlyOptedOutIds.length > 0) {
          await prisma.whatsAppCampaignRecipient.updateMany({
            where: { id: { in: newlyOptedOutIds } },
            data: {
              status: 'OPTED_OUT',
              validationError: 'Phone number was added to suppression list prior to dispatch',
            },
          });
        }
      }
    }

    throw new AppError(
      'Campaign dispatch is unavailable: BullMQ/Redis durable queue and rate-limiting infrastructure are not configured in this checkout',
      503,
      'DISPATCH_QUEUE_UNAVAILABLE',
      {
        missingDependency: 'BULLMQ_REDIS_QUEUE',
        task: 'TSK-WA-05',
        campaignId: id,
        reason:
          'Asynchronous rate-limited queue worker required to prevent Meta API throttling and ensure atomic wallet reservation',
      }
    );
  }

  /**
   * Adds a phone number to tenant opt-out suppression list.
   */
  public async addSuppression(tenantId: string, rawPhone: string, reason: string = 'OPT_OUT') {
    const normalizedPhone = normalizePhone(rawPhone);
    if (!normalizedPhone) {
      throw new BadRequestError('Invalid phone number format');
    }

    return await prisma.whatsAppSuppression.upsert({
      where: {
        tenantId_normalizedPhone: {
          tenantId,
          normalizedPhone,
        },
      },
      create: {
        tenantId,
        normalizedPhone,
        reason,
      },
      update: {
        reason,
      },
    });
  }

  /**
   * Removes a phone number from tenant suppression list.
   */
  public async removeSuppression(tenantId: string, rawPhone: string) {
    const normalizedPhone = normalizePhone(rawPhone);
    if (!normalizedPhone) {
      throw new BadRequestError('Invalid phone number format');
    }

    const existing = await prisma.whatsAppSuppression.findFirst({
      where: { tenantId, normalizedPhone },
    });

    if (!existing) {
      throw new NotFoundError('Suppression entry not found');
    }

    await prisma.whatsAppSuppression.delete({
      where: { id: existing.id },
    });

    return { success: true, normalizedPhone };
  }

  /**
   * Lists suppressions for tenant.
   */
  public async listSuppressions(tenantId: string, page: number = 1, limit: number = 50) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      prisma.whatsAppSuppression.count({ where: { tenantId } }),
      prisma.whatsAppSuppression.findMany({
        where: { tenantId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      suppressions: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

export const whatsAppCampaignService = new WhatsAppCampaignService();
