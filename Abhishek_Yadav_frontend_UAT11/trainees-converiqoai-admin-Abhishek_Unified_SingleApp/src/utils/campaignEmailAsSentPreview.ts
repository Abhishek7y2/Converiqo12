/**
 * Mirrors backend send-path transforms so Inbox Preview matches what recipients get:
 * render_merge_fields → ensure_website_cta → email document shell
 * (see email_ses_client.py / email_html_guardrails.py — no brand wrap, no tracking pixels in preview).
 */

export type EmailMergeContext = {
  name?: string;
  email?: string;
  company?: string;
  company_name?: string;
  industry?: string;
  phone?: string;
  interest?: string;
  link?: string;
  website_link?: string;
};

const ALLOWED_FORMATTING_TAGS =
  'b|strong|i|em|u|s|strike|mark|small|sub|sup|br|p|ul|ol|li|blockquote|h[1-6]|a|div|span|table|thead|tbody|tr|td|th|img|hr';
const ESCAPED_FORMATTING_TAG_RE = new RegExp(
  `&lt;\\s*(/?)\\s*(${ALLOWED_FORMATTING_TAGS})([^&]*?)\\s*(/?)\\s*&gt;`,
  'gi'
);

function restoreEscapedTags(html: string): string {
  return html.replace(
    ESCAPED_FORMATTING_TAG_RE,
    (_m, close: string, tag: string, attrs: string, selfClose: string) => {
      const safeAttrs = String(attrs || '')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
      return `<${close}${tag}${safeAttrs}${selfClose}>`;
    }
  );
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeUrlValue(val: string): string {
  const s = String(val || '').trim();
  const lower = s.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '';
  }
  return escapeHtml(s);
}

/** Port of render_merge_fields_safe(..., for_html=True). */
export function renderMergeFields(
  template: string,
  context: EmailMergeContext,
  forHtml = true
): string {
  let text = template || '';
  const company = context.company_name || context.company || '';
  const link = context.website_link || context.link || '';
  const rawMap: Record<string, string> = {
    name: context.name || '',
    email: context.email || '',
    company,
    company_name: company,
    industry: context.industry || '',
    phone: context.phone || '',
    interest: context.interest || '',
    link,
    website_link: link,
  };
  for (const [key, val] of Object.entries(rawMap)) {
    const safe =
      forHtml && (key === 'link' || key === 'website_link')
        ? safeUrlValue(val)
        : forHtml
          ? escapeHtml(val)
          : String(val);
    text = text.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi'), safe);
  }
  return text;
}

/** Port of ensure_website_cta — turns [Book Your Onboarding Call] into the sent blue button. */
export function ensureWebsiteCta(htmlBody: string, websiteLink: string): string {
  let link = String(websiteLink || '').trim();
  if (!link || !htmlBody) return htmlBody;
  if (!/^https?:\/\//i.test(link)) {
    link = `https://${link.replace(/^\/+/, '')}`;
  }
  const safe = link.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const button =
    `<a href="${safe}" style="display:inline-block;background:#2563eb;color:#ffffff;` +
    `padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;` +
    `font-family:Arial,sans-serif;font-size:14px;line-height:1.2;" ` +
    `title="${safe}">Book Your Onboarding Call</a>`;
  const linkedInline =
    `<a href="${safe}" style="color:#2563eb;font-weight:600;text-decoration:underline;" ` +
    `title="${safe}">Book Your Onboarding Call</a>`;

  let updated = htmlBody;
  let n = 0;
  updated = updated.replace(/\[\s*Book Your Onboarding Call\s*\]/i, () => {
    n += 1;
    return button;
  });
  if (n === 0) {
    // Avoid replacing text already inside an <a>…</a> (send-path parity, no lookbehind).
    updated = updated.replace(/Book Your Onboarding Call/i, (match, offset, full) => {
      const before = full.slice(Math.max(0, offset - 32), offset);
      const after = full.slice(offset + match.length, offset + match.length + 48);
      if (/<\/?a\b/i.test(before) && /<\/a>/i.test(after)) return match;
      n += 1;
      return linkedInline;
    });
  }

  const hrefEscaped = link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`href=["']${hrefEscaped}["']`, 'i').test(updated)) {
    return updated;
  }
  if (
    /href=["']https?:\/\/[^"']*converiqo\.ai[^"']*["']/i.test(updated) &&
    link.toLowerCase().includes('converiqo.ai')
  ) {
    return updated;
  }

  const ctaBlock =
    `<div style="margin-top:24px;">${button}` +
    `<p style="margin:10px 0 0;font-size:12px;color:#6b7280;font-family:Arial,sans-serif;">` +
    `<a href="${safe}" style="color:#6b7280;">${escapeHtml(link)}</a></p></div>`;

  const lower = updated.toLowerCase();
  const idx = lower.lastIndexOf('</body>');
  if (idx >= 0) return updated.slice(0, idx) + ctaBlock + updated.slice(idx);
  return `${updated}${ctaBlock}`;
}

function looksLikeHtml(fragment: string): boolean {
  return /<[a-z][\s\S]*>/i.test(fragment);
}

/** Plain / rich-text bodies: preserve paragraph breaks the way clients display them. */
function normalizeBodyFragment(fragment: string): string {
  const frag = restoreEscapedTags(String(fragment || '').trim());
  if (!frag) return frag;
  if (looksLikeHtml(frag)) return frag;

  const escaped = escapeHtml(frag);
  const withBreaks = escaped
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => {
      const inner = block.trim().replace(/\n/g, '<br />');
      return inner ? `<p style="margin:0 0 12px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#181818;">${inner}</p>` : '';
    })
    .filter(Boolean)
    .join('');
  return withBreaks || `<p style="margin:0;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#181818;">${escaped}</p>`;
}

const PREVIEW_DOC_STYLES = `
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
    background: #ffffff;
    color: #181818;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 15px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
    word-wrap: break-word;
    overflow-wrap: anywhere;
  }
  body { padding: 28px 32px; box-sizing: border-box; }
  p { margin: 0 0 12px; }
  ul, ol { margin: 0 0 12px; padding-left: 1.25rem; }
  li { margin: 0 0 6px; }
  a { color: #2563eb; }
  img, table { max-width: 100% !important; height: auto !important; }
  pre, code { white-space: pre-wrap; word-break: break-word; }
`.trim();

function ensureEmailDocument(fragment: string): string {
  const frag = String(fragment || '').trim();
  if (!frag) return frag;
  if (/<html\b/i.test(frag)) {
    // Inject overflow/wrap styles into existing documents so inbox preview never overflows.
    if (/<\/head>/i.test(frag)) {
      return frag.replace(
        /<\/head>/i,
        `<style type="text/css">${PREVIEW_DOC_STYLES}</style></head>`
      );
    }
    return frag;
  }
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style type="text/css">${PREVIEW_DOC_STYLES}</style>
</head>
<body>${frag}</body>
</html>`;
}

export const DEFAULT_PREVIEW_RECIPIENT: EmailMergeContext = {
  name: 'Alex Rivera',
  email: 'alex.rivera@example.com',
  company: 'Acme Corp',
  company_name: 'Acme Corp',
  industry: 'Technology',
  phone: '+1 555 0100',
  link: 'https://converiqo.ai/preview-link',
  website_link: 'https://converiqo.ai/preview-link',
};

/**
 * Build the HTML document recipients effectively receive (minus tracking pixels).
 */
export function buildAsSentEmailPreviewHtml(options: {
  bodyHtml?: string | null;
  websiteLink?: string | null;
  recipient?: EmailMergeContext | null;
}): string {
  const websiteLink = String(options.websiteLink || '').trim();
  const recipient: EmailMergeContext = {
    ...DEFAULT_PREVIEW_RECIPIENT,
    ...(options.recipient || {}),
    link: websiteLink || options.recipient?.link || DEFAULT_PREVIEW_RECIPIENT.link,
    website_link:
      websiteLink ||
      options.recipient?.website_link ||
      DEFAULT_PREVIEW_RECIPIENT.website_link,
  };

  let html = normalizeBodyFragment(String(options.bodyHtml || ''));
  if (!html) return '';

  html = renderMergeFields(html, recipient, true);
  if (websiteLink) {
    html = ensureWebsiteCta(html, websiteLink);
  }
  return ensureEmailDocument(html);
}

export function buildAsSentSubject(
  subject?: string | null,
  recipient?: EmailMergeContext | null
): string {
  const ctx = { ...DEFAULT_PREVIEW_RECIPIENT, ...(recipient || {}) };
  return renderMergeFields(String(subject || ''), ctx, false).trim();
}
