export class SitemapParser {
  /**
   * Safely extracts URLs from XML sitemaps and sitemap index files without requiring heavy native dependencies.
   */
  public parse(xmlContent: string): { urls: string[]; isIndex: boolean } {
    if (!xmlContent || typeof xmlContent !== 'string') {
      return { urls: [], isIndex: false };
    }

    const isIndex = xmlContent.includes('<sitemapindex') || xmlContent.includes('<sitemap>');
    const urls: string[] = [];

    // Extract all <loc>...</loc> tags
    const locRegex = /<loc>(.*?)<\/loc>/gi;
    let match: RegExpExecArray | null;

    while ((match = locRegex.exec(xmlContent)) !== null) {
      const rawUrl = match[1]?.trim();
      if (rawUrl) {
        // Unescape standard XML entities
        const cleanUrl = rawUrl
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'");

        try {
          const parsed = new URL(cleanUrl);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            urls.push(parsed.toString());
          }
        } catch {
          // Skip invalid URL
        }
      }
    }

    return {
      urls: Array.from(new Set(urls)),
      isIndex,
    };
  }
}

export const sitemapParser = new SitemapParser();
