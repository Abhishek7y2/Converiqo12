/**
 * Email-oriented HTML sanitization for marketing template preview.
 * Allows table-based layouts and inline/style tags; still blocks scripts/forms.
 */
import DOMPurify from 'dompurify';
import { escapeHtml } from '@/utils/sanitizeHtml';

const EMAIL_ALLOWED_TAGS = [
  'html',
  'head',
  'meta',
  'title',
  'style',
  'body',
  'div',
  'span',
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'sub',
  'sup',
  'small',
  'blockquote',
  'pre',
  'code',
  'center',
  'font',
];

const EMAIL_ALLOWED_ATTR = [
  'class',
  'id',
  'style',
  'align',
  'valign',
  'width',
  'height',
  'bgcolor',
  'color',
  'href',
  'title',
  'target',
  'rel',
  'name',
  'src',
  'alt',
  'border',
  'cellpadding',
  'cellspacing',
  'role',
  'colspan',
  'rowspan',
  'charset',
  'content',
  'http-equiv',
  'face',
  'size',
  'data-template-variable',
  'data-original-href',
  'data-variable',
];

/** Soft warning threshold near Gmail clipping (~102KB). */
export const EMAIL_HTML_SIZE_WARN_BYTES = 100_000;

export function sanitizeEmailHtml(html: string | null | undefined): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return escapeHtml(html);
  }
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: EMAIL_ALLOWED_TAGS,
    ALLOWED_ATTR: EMAIL_ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'base', 'link'],
    FORBID_ATTR: [
      'onerror',
      'onload',
      'onclick',
      'onmouseover',
      'onfocus',
      'onblur',
      'onchange',
      'onsubmit',
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  });
}

/** Safe placeholder link used in admin template preview to prevent relative navigation (Bug B-032). */
export const SAFE_PREVIEW_LINK_URL = 'https://converiqo.ai/preview-link';

/**
 * Transforms unresolved template variables in link destinations (e.g. href="{{link}}")
 * into a safe, non-navigating preview destination so they do not resolve against
 * the current admin template URL (/crm-email-templates/{{link}}) causing 404s.
 * Unresolved variables in link text or body copy remain fully visible.
 */
export function resolvePreviewLinks(html: string): string {
  if (!html) return '';
  return html.replace(
    /\bhref=(["'])(.*?)\1/gi,
    (match, quote, url) => {
      const trimmed = (url || '').trim();
      // Match template variables like {{link}}, {{website_link}}, {{url}}, etc.
      if (/\{\{\s*[\w_.-]+\s*\}\}/i.test(trimmed)) {
        return `href=${quote}${SAFE_PREVIEW_LINK_URL}${quote} data-template-variable=${quote}${trimmed}${quote} title=${quote}Preview link for variable: ${trimmed} (resolves dynamically at send time)${quote} target="_blank" rel="noopener noreferrer"`;
      }
      return match;
    }
  );
}

/**
 * Sanitizes email HTML for live preview inside admin iframe components.
 * Guarantees unresolved variables (such as {{link}}) are safe from breaking
 * the current admin route while keeping variables clearly visible.
 */
export function sanitizeEmailHtmlForPreview(html: string | null | undefined): string {
  if (!html) return '';
  const sanitized = sanitizeEmailHtml(html);
  return resolvePreviewLinks(sanitized);
}
