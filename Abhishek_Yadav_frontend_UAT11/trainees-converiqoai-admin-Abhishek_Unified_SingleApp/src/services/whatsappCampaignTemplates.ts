/**
 * Load APPROVED WhatsApp templates for CRM campaign creation.
 * Primary source: main backend `/api/v1/campaigns/whatsapp-templates`
 * (live ORBIT gateway + Mongo sync — same catalog as wa-crm / WhatsApp Integration).
 * Fallback: embedded `/wa/api/whatsapp/templates/templates`.
 */
import { whatsappApiFetch } from '@/services/whatsappBotApi';
import { BACKEND_URL, getAuthHeaders } from '@/utils/api';

export type WaTemplateButton = {
  type: string;
  text: string;
  url?: string;
  phone_number?: string;
};

export type WaTemplateOption = {
  id?: string;
  name: string;
  language: string;
  status: string;
  category?: string;
  bodyText?: string;
  headerText?: string;
  headerFormat?: 'TEXT' | 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'NONE';
  footerText?: string;
  buttons?: WaTemplateButton[];
  variableCount: number;
};

/** Lead-field merge tokens resolved per recipient at send time. */
export const WA_LEAD_MERGE_TOKENS = [
  'first_name',
  'name',
  'company',
  'company_name',
  'industry',
  'email',
  'phone',
  'interest',
  'ref_id',
  'contact_time',
] as const;

export type WaLeadMergeToken = (typeof WA_LEAD_MERGE_TOKENS)[number];

const CAMPAIGN_TPL = `${BACKEND_URL}/api/v1/campaigns/whatsapp-templates`;
const WA_TPL = '/api/whatsapp/templates/templates';

/** Known Meta template → default lead-field mapping (same spirit as Book-a-Demo cascade). */
const TEMPLATE_DEFAULT_PARAMS: Record<string, string[]> = {
  demo_form_confirmation: ['{{first_name}}', '{{ref_id}}', '{{phone}}'],
  demo_form_confirmations: ['{{first_name}}', '{{ref_id}}', '{{phone}}'],
  welcome_optin_msg: ['{{first_name}}', '{{company}}'],
  welcome_opt_in_msg: ['{{first_name}}', '{{company}}'],
  welcome_message: ['{{first_name}}', '{{company}}'],
};

/** Generic positional defaults when body text cannot be inferred ({{1}}=name, {{2}}=company). */
const POSITIONAL_FALLBACKS = [
  '{{first_name}}',
  '{{company}}',
  '{{industry}}',
  '{{ref_id}}',
  '{{phone}}',
  '{{email}}',
  '{{interest}}',
  '{{name}}',
];

function countBodyVariables(tpl: Record<string, unknown>): number {
  const components = (tpl.components || tpl.Components || []) as Array<Record<string, unknown>>;
  const body = components.find(
    (c) => String(c.type || c.Type || '').toUpperCase() === 'BODY'
  );
  const text = String(body?.text || body?.Text || tpl.bodyText || tpl.body || '');
  const matches = text.match(/\{\{\d+\}\}/g);
  if (matches?.length) {
    const nums = matches.map((m) => Number(m.replace(/\D/g, ''))).filter((n) => n > 0);
    return nums.length ? Math.max(...nums) : matches.length;
  }
  const n = Number(tpl.variable_count || tpl.param_count || tpl.variableCount || 0);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Infer a lead merge token from surrounding template body text for {{n}}.
 * Heuristics are scoped to THIS placeholder only (not sibling {{m}} in the window).
 */
function inferTokenFromBodyContext(bodyText: string | undefined, index1Based: number): string | null {
  if (!bodyText) return null;
  const needle = `{{${index1Based}}}`;
  const pos = bodyText.indexOf(needle);
  if (pos < 0) return null;

  const before = bodyText.slice(Math.max(0, pos - 48), pos).toLowerCase();
  const after = bodyText
    .slice(pos + needle.length, Math.min(bodyText.length, pos + needle.length + 32))
    .toLowerCase();
  const local = `${before}${needle}${after}`;

  // Greeting only when THIS slot is the one after hi/hello/dear/hey
  const greetingLocal = bodyText.slice(Math.max(0, pos - 20), pos + needle.length);
  if (new RegExp(`(?:^|[\\s,])(?:hi|hello|dear|hey)\\s*[,:]?\\s*\\{\\{${index1Based}\\}\\}`, 'i').test(
    ` ${greetingLocal}`
  )) {
    return '{{first_name}}';
  }

  // "welcome to {{n}}" / brand-style slots → company (common in MARKETING opt-in templates)
  if (
    /welcome\s+to\s+\*?$/.test(before.trimEnd()) ||
    /welcome\s+to/.test(before) ||
    /(?:company|organisation|organization|business|brand)\b/.test(local)
  ) {
    return '{{company}}';
  }

  if (/reference|ref(\s*id)?|order|ticket|booking/.test(local)) {
    return '{{ref_id}}';
  }
  if (/phone|mobile|whatsapp|call you|contact\s+(?:you\s+)?(?:at|on)/.test(local)) {
    return '{{phone}}';
  }
  if (/\bemail\b|\bmail\b/.test(local)) {
    return '{{email}}';
  }
  if (/interest|product|service/.test(local)) {
    return '{{interest}}';
  }
  if (/time|slot|schedule|shortly/.test(local)) {
    return '{{contact_time}}';
  }
  return null;
}

/**
 * Build default body parameter values as lead merge tokens.
 * Prefer known template maps, then body-text heuristics, then positional fallbacks.
 */
export function defaultBodyParametersForTemplate(
  template: WaTemplateOption | null | undefined
): string[] {
  if (!template || template.variableCount <= 0) return [];

  const known = TEMPLATE_DEFAULT_PARAMS[template.name.toLowerCase()];
  if (known) {
    return Array.from(
      { length: template.variableCount },
      (_, i) => known[i] || POSITIONAL_FALLBACKS[i] || '{{first_name}}'
    );
  }

  return Array.from({ length: template.variableCount }, (_, i) => {
    const inferred = inferTokenFromBodyContext(template.bodyText, i + 1);
    if (inferred) return inferred;
    return POSITIONAL_FALLBACKS[i] || '{{first_name}}';
  });
}

/** Human label for a merge token (wizard UI). */
export function mergeTokenLabel(tokenOrValue: string): string {
  const key = tokenOrValue.replace(/^\{\{|\}\}$/g, '').trim();
  const labels: Record<string, string> = {
    first_name: 'Lead first name',
    name: 'Lead full name',
    company: 'Company name',
    company_name: 'Company name',
    industry: 'Lead industry',
    email: 'Lead email',
    phone: 'Lead phone',
    interest: 'Lead interest',
    ref_id: 'Lead reference / ID',
    contact_time: 'Preferred contact time',
  };
  return labels[key] || 'Custom / literal value';
}

function normalizeTemplate(raw: Record<string, unknown>): WaTemplateOption | null {
  const name = String(raw.name || raw.template_name || '').trim();
  if (!name) return null;
  const language = String(raw.language || raw.lang || 'en').trim() || 'en';
  // Gateway / Mongo sometimes omit status on APPROVED rows — treat blank as APPROVED
  const statusRaw = String(raw.status || 'APPROVED').toUpperCase().trim();
  const status = statusRaw || 'APPROVED';
  const components = (raw.components || raw.Components || []) as Array<Record<string, unknown>>;
  const bodyComp = components.find((c) => String(c.type || c.Type || '').toUpperCase() === 'BODY');
  const headerComp = components.find((c) => String(c.type || c.Type || '').toUpperCase() === 'HEADER');
  const footerComp = components.find((c) => String(c.type || c.Type || '').toUpperCase() === 'FOOTER');
  const buttonsComp = components.find((c) => String(c.type || c.Type || '').toUpperCase() === 'BUTTONS');

  const bodyText =
    (raw.bodyText ? String(raw.bodyText) : undefined) ||
    (bodyComp?.text || bodyComp?.Text ? String(bodyComp.text || bodyComp.Text) : undefined);

  const headerFormatRaw = String(
    headerComp?.format || headerComp?.Format || 'NONE'
  )
    .toUpperCase()
    .trim();
  const headerFormat = (
    ['TEXT', 'IMAGE', 'DOCUMENT', 'VIDEO'].includes(headerFormatRaw)
      ? headerFormatRaw
      : headerComp
        ? 'TEXT'
        : 'NONE'
  ) as WaTemplateOption['headerFormat'];
  const headerText =
    headerFormat === 'TEXT'
      ? String(headerComp?.text || headerComp?.Text || '').trim() || undefined
      : undefined;

  const footerText = String(footerComp?.text || footerComp?.Text || '').trim() || undefined;

  const rawButtons = (buttonsComp?.buttons || buttonsComp?.Buttons || []) as Array<
    Record<string, unknown>
  >;
  const buttons: WaTemplateButton[] = rawButtons.flatMap((b) => {
    const text = String(b.text || b.Text || '').trim();
    if (!text) return [];
    const button: WaTemplateButton = {
      type: String(b.type || b.Type || 'QUICK_REPLY').toUpperCase(),
      text,
      url: b.url ? String(b.url) : undefined,
      phone_number:
        b.phone_number || b.phoneNumber
          ? String(b.phone_number || b.phoneNumber)
          : undefined,
    };
    return [button];
  });

  return {
    id: raw.id ? String(raw.id) : undefined,
    name,
    language,
    status,
    category: raw.category ? String(raw.category) : undefined,
    bodyText,
    headerText,
    headerFormat: headerComp ? headerFormat : 'NONE',
    footerText,
    buttons: buttons.length ? buttons : undefined,
    variableCount: countBodyVariables(raw),
  };
}

function sortTemplates(rows: WaTemplateOption[]): WaTemplateOption[] {
  return [...rows].sort((a, b) => {
    const cat = (t: WaTemplateOption) => String(t.category || '').toUpperCase();
    const rank = (t: WaTemplateOption) =>
      cat(t) === 'UTILITY' ? 0 : cat(t) === 'AUTHENTICATION' ? 1 : 2;
    const d = rank(a) - rank(b);
    return d !== 0 ? d : a.name.localeCompare(b.name);
  });
}

function parseTemplateRows(data: unknown): WaTemplateOption[] {
  const rows: Record<string, unknown>[] = Array.isArray(data)
    ? data
    : Array.isArray((data as { items?: unknown })?.items)
      ? ((data as { items: Record<string, unknown>[] }).items)
      : Array.isArray((data as { templates?: unknown })?.templates)
        ? ((data as { templates: Record<string, unknown>[] }).templates)
        : [];
  return sortTemplates(
    rows
      .map((r) => normalizeTemplate(r))
      .filter((t): t is WaTemplateOption => !!t && t.status === 'APPROVED')
  );
}

async function listFromCampaignApi(refresh: boolean): Promise<WaTemplateOption[]> {
  const qs = refresh ? '?refresh=true' : '?refresh=false';
  const res = await fetch(`${CAMPAIGN_TPL}${qs}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...getAuthHeaders(),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Failed to load templates (HTTP ${res.status})`);
  }
  return parseTemplateRows(await res.json());
}

async function listFromWaEmbed(): Promise<WaTemplateOption[]> {
  const res = await whatsappApiFetch(`${WA_TPL}?refresh=true`);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Failed to load templates (HTTP ${res.status})`);
  }
  return parseTemplateRows(await res.json());
}

export async function listApprovedWhatsAppTemplates(
  options?: { refresh?: boolean }
): Promise<WaTemplateOption[]> {
  const refresh = options?.refresh !== false;
  try {
    const rows = await listFromCampaignApi(refresh);
    if (rows.length > 0) return rows;
  } catch (primaryErr) {
    console.warn('[wa-templates] campaign API list failed, trying /wa embed', primaryErr);
  }
  return listFromWaEmbed();
}

export async function syncWhatsAppTemplatesFromMeta(): Promise<{
  seen?: number;
  upserted?: number;
  count?: number;
}> {
  try {
    const res = await fetch(`${CAMPAIGN_TPL}/sync`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...getAuthHeaders(),
      },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        count?: number;
        sync?: { seen?: number; upserted?: number };
      };
      return {
        count: data.count,
        seen: data.sync?.seen,
        upserted: data.sync?.upserted,
      };
    }
  } catch (err) {
    console.warn('[wa-templates] campaign sync failed, falling back to /wa', err);
  }

  const res = await whatsappApiFetch(`${WA_TPL}/sync`, { method: 'GET' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Template sync failed (HTTP ${res.status})`);
  }
  try {
    return (await res.json()) as { seen?: number; upserted?: number };
  } catch {
    return {};
  }
}
