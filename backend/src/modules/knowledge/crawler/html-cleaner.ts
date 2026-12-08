import crypto from 'crypto';

export interface CleanedPageData {
  title: string;
  canonicalUrl: string | null;
  cleanedText: string;
  contentHash: string;
  discoveredLinks: string[];
}

export class HtmlCleaner {
  /**
   * Cleans raw HTML, removes boilerplates (nav, headers, footers, cookie banners),
   * extracts readable text, resolves outgoing links, and computes a SHA-256 hash.
   */
  public clean(html: string, pageUrl: string): CleanedPageData {
    if (!html || typeof html !== 'string') {
      return {
        title: '',
        canonicalUrl: pageUrl,
        cleanedText: '',
        contentHash: crypto.createHash('sha256').update('').digest('hex'),
        discoveredLinks: [],
      };
    }

    // 1. Extract Title
    let title = '';
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      title = this.decodeHtmlEntities(titleMatch[1].trim());
    }

    // 2. Extract Canonical Link
    let canonicalUrl: string | null = null;
    const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
    if (canonicalMatch && canonicalMatch[1]) {
      try {
        canonicalUrl = new URL(canonicalMatch[1], pageUrl).toString();
      } catch {
        canonicalUrl = null;
      }
    }

    // 3. Extract all outgoing <a> links before stripping
    const discoveredLinks: string[] = [];
    const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
    let linkMatch: RegExpExecArray | null;

    while ((linkMatch = linkRegex.exec(html)) !== null) {
      const rawHref = linkMatch[1]?.trim();
      if (rawHref && !rawHref.startsWith('#') && !rawHref.startsWith('javascript:') && !rawHref.startsWith('mailto:') && !rawHref.startsWith('tel:')) {
        try {
          const resolved = new URL(rawHref, pageUrl);
          resolved.hash = ''; // Remove fragment
          if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
            discoveredLinks.push(resolved.toString());
          }
        } catch {
          // Ignore unparseable link
        }
      }
    }

    // 4. Strip HTML comments, hidden elements, scripts, styles, noscript, svg, iframe
    let workingHtml = html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[a-z0-9]+\b[^>]*(?:style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\s|;|"|')|font-size\s*:\s*0(?:px|em|rem)?\b)[^"']*["']|\bhidden\b|aria-hidden\s*=\s*["']true["'])[^>]*>[\s\S]*?<\/[a-z0-9]+>/gi, ' ')
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, ' ')
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, ' ');

    // 5. Strip navigation, header, footer, aside, and common cookie banner blocks
    workingHtml = workingHtml
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')
      .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, ' ')
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
      .replace(/<aside\b[^<]*(?:(?!<\/aside>)<[^<]*)*<\/aside>/gi, ' ')
      .replace(/<div[^>]+(?:class|id)=["'][^"']*(?:cookie|consent|gdpr|banner)[^"']*["'][^<]*(?:(?!<\/div>)<[^<]*)*<\/div>/gi, ' ');

    // 6. Convert Headings and Paragraphs to line breaks
    workingHtml = workingHtml
      .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n\n# $1\n\n')
      .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n')
      .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n')
      .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n\n#### $1\n\n')
      .replace(/<h5[^>]*>([\s\S]*?)<\/h5>/gi, '\n\n##### $1\n\n')
      .replace(/<h6[^>]*>([\s\S]*?)<\/h6>/gi, '\n\n###### $1\n\n')
      .replace(/<p[^>]*>/gi, '\n\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/li>/gi, '')
      .replace(/<tr[^>]*>/gi, '\n')
      .replace(/<\/tr>/gi, '')
      .replace(/<td[^>]*>/gi, ' | ')
      .replace(/<th[^>]*>/gi, ' | ');

    // 7. Strip all remaining HTML tags
    let plainText = workingHtml.replace(/<[^>]+>/g, ' ');

    // 8. Decode HTML entities and clean whitespace
    plainText = this.decodeHtmlEntities(plainText);

    const cleanLines = plainText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const cleanedText = cleanLines.join('\n\n');

    // 9. Compute stable SHA-256 content hash
    const contentHash = crypto.createHash('sha256').update(cleanedText).digest('hex');

    return {
      title: title || (cleanLines[0]?.slice(0, 80) ?? 'Untitled Page'),
      canonicalUrl: canonicalUrl || pageUrl,
      cleanedText,
      contentHash,
      discoveredLinks: Array.from(new Set(discoveredLinks)),
    };
  }

  private decodeHtmlEntities(str: string): string {
    return str
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
  }
}

export const htmlCleaner = new HtmlCleaner();
