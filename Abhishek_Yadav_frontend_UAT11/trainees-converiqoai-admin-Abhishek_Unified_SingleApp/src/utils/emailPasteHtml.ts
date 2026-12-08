/**
 * Convert pasted plain text (e.g. from ChatGPT) into email-safe HTML for Quill.
 * Preserves paragraph breaks, bullet lists, and line spacing.
 */

const BULLET_PREFIX = /^(?:[•\-*✅✓☑️▪▸►]|\d+[.)])\s+(.+)$/u;
const HEADER_LIKE = /^[A-Z][A-Za-z0-9\s&|,'()-]{2,80}$/;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isLikelyPlainTextOnly(html: string, plain: string): boolean {
  if (!plain?.trim()) return false;
  if (!html?.trim()) return true;
  const stripped = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const plainNorm = plain.replace(/\s+/g, ' ').trim();
  const paragraphBreaks = (plain.match(/\n\s*\n/g) || []).length;
  if (paragraphBreaks >= 1) return true;
  return stripped.length < plainNorm.length * 0.6;
}

function parseBulletLine(line: string): { ordered: boolean; text: string } | null {
  const numbered = line.match(/^(\d+)[.)]\s+(.+)$/);
  if (numbered) {
    return { ordered: true, text: numbered[2].trim() };
  }
  const bullet = line.match(BULLET_PREFIX);
  if (bullet) {
    return { ordered: false, text: (bullet[1] || line.replace(BULLET_PREFIX, '')).trim() };
  }
  return null;
}

/**
 * Convert plain text with newlines into structured HTML paragraphs and lists.
 */
export function plainTextToEmailHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return '';

  const blocks = normalized.split(/\n\s*\n/);
  const htmlParts: string[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;

    const bulletLines = lines.map(parseBulletLine);
    const allBullets = bulletLines.every((b) => b !== null);

    if (allBullets && bulletLines.length > 0) {
      const ordered = bulletLines[0]?.ordered ?? false;
      const tag = ordered ? 'ol' : 'ul';
      const items = bulletLines.map((b) => `<li>${escapeHtml(b!.text)}</li>`).join('');
      htmlParts.push(`<${tag}>${items}</${tag}>`);
      continue;
    }

    if (lines.length === 1) {
      const line = lines[0];
      if (HEADER_LIKE.test(line) && line.length < 60 && !line.endsWith('.')) {
        htmlParts.push(`<p><strong>${escapeHtml(line)}</strong></p>`);
      } else {
        htmlParts.push(`<p>${escapeHtml(line)}</p>`);
      }
      continue;
    }

    const inner = lines.map((l) => escapeHtml(l)).join('<br>');
    htmlParts.push(`<p>${inner}</p>`);
  }

  return htmlParts.join('');
}

/**
 * Sanitize pasted HTML while keeping structure useful for email bodies.
 */
export function sanitizePastedHtml(html: string): string {
  if (typeof window === 'undefined' || !html.trim()) return html;

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const allowed = new Set([
    'P',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'UL',
    'OL',
    'LI',
    'A',
    'H1',
    'H2',
    'H3',
    'H4',
    'DIV',
    'SPAN',
  ]);

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtml(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (!allowed.has(tag)) {
      return Array.from(el.childNodes).map(walk).join('');
    }

    if (tag === 'DIV') {
      const inner = Array.from(el.childNodes).map(walk).join('');
      return inner ? `<p>${inner}</p>` : '';
    }

    if (tag === 'BR') return '<br>';

    const inner = Array.from(el.childNodes).map(walk).join('');
    const lower = tag.toLowerCase();

    if (tag === 'A') {
      const href = el.getAttribute('href') || '#';
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    }

    return `<${lower}>${inner}</${lower}>`;
  };

  const body = doc.body;
  const parts: string[] = [];
  for (const child of Array.from(body.childNodes)) {
    const chunk = walk(child);
    if (chunk) parts.push(chunk);
  }

  let result = parts.join('');
  if (!result && body.textContent?.trim()) {
    result = plainTextToEmailHtml(body.textContent);
  }
  return result;
}

/**
 * Normalize pasted or AI content for the rich text editor.
 */
export function convertContentToEditorHtml(content: string): string {
  if (!content?.trim()) return '';

  const hasHtmlTags = /<[a-z][\s\S]*>/i.test(content);
  if (hasHtmlTags) {
    const sanitized = sanitizePastedHtml(content);
    if (sanitized.replace(/<[^>]+>/g, '').trim().length >= 10) {
      return sanitized;
    }
  }

  return plainTextToEmailHtml(content);
}

type PasteTargetQuill = {
  getSelection: (focus?: boolean) => { index: number; length: number } | null;
  getLength: () => number;
  clipboard: {
    dangerouslyPasteHTML(
      indexOrHtml: number | string,
      htmlOrSource?: string,
      source?: string
    ): void;
  };
};

/**
 * Handle clipboard paste for Quill — preserves ChatGPT / Word formatting.
 */
export function handleEmailEditorPaste(
  event: ClipboardEvent,
  quill: PasteTargetQuill
): boolean {
  const clipboard = event.clipboardData;
  if (!clipboard) return false;

  const plain = clipboard.getData('text/plain') || '';
  const html = clipboard.getData('text/html') || '';

  if (!plain.trim() && !html.trim()) return false;

  let converted: string;
  if (isLikelyPlainTextOnly(html, plain)) {
    converted = plainTextToEmailHtml(plain);
  } else {
    converted = sanitizePastedHtml(html);
    if (!converted.replace(/<[^>]+>/g, '').trim()) {
      converted = plainTextToEmailHtml(plain);
    }
  }

  if (!converted.trim()) return false;

  event.preventDefault();
  event.stopPropagation();

  const range = quill.getSelection(true);
  const index = range?.index ?? quill.getLength();
  quill.clipboard.dangerouslyPasteHTML(index, converted, 'user');
  return true;
}
