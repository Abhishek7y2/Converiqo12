import { urlSecurityValidator, SSRFValidationError } from './url-validator';

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  maxSizeBytes?: number;
  allowedRootDomain?: string;
  dnsResolver?: (host: string) => Promise<string[]>;
  fetchFn?: typeof fetch;
}

export interface SafeFetchResult {
  url: string;
  statusCode: number;
  contentType: string;
  body: string;
  redirectsFollowed: number;
}

export class SafeFetcher {
  private timeoutMs: number;
  private maxRedirects: number;
  private maxSizeBytes: number;
  private customFetch?: typeof fetch;

  constructor(optionsOrFetch?: SafeFetchOptions | typeof fetch) {
    if (typeof optionsOrFetch === 'function') {
      this.timeoutMs = 10000;
      this.maxRedirects = 5;
      this.maxSizeBytes = 5 * 1024 * 1024;
      this.customFetch = optionsOrFetch;
    } else {
      const options = optionsOrFetch || {};
      this.timeoutMs = options.timeoutMs ?? 10000;
      this.maxRedirects = options.maxRedirects ?? 5;
      this.maxSizeBytes = options.maxSizeBytes ?? 5 * 1024 * 1024; // 5 MB
      this.customFetch = options.fetchFn;
    }
  }

  public setFetchFn(fn: typeof fetch) {
    this.customFetch = fn;
  }

  /**
   * Fetches an external URL safely with SSRF protection, bounded redirects,
   * size limits, and timeout isolation.
   */
  public async fetchUrl(
    targetUrl: string,
    options: { allowedRootDomain?: string; dnsResolver?: (host: string) => Promise<string[]> } = {}
  ): Promise<SafeFetchResult> {
    let currentUrl = targetUrl;
    let redirectsFollowed = 0;
    const fetchImpl = this.customFetch || globalThis.fetch;

    while (redirectsFollowed <= this.maxRedirects) {
      // 1. Validate target URL before every network request
      await urlSecurityValidator.validateUrl(currentUrl, {
        allowedRootDomain: options.allowedRootDomain,
        dnsResolver: options.dnsResolver,
      });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await fetchImpl(currentUrl, {
          method: 'GET',
          headers: {
            'User-Agent': 'ConveriqoBot/1.0 (+https://converiqo.com/bot; RAG-Crawler)',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate',
          },
          redirect: 'manual', // Manually handle redirects so we can validate each target URL
          signal: controller.signal,
        });

        clearTimeout(timeout);

        // Check for redirects (301, 302, 303, 307, 308)
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get('location');
          if (!location) {
            throw new Error(`HTTP ${response.status} redirect without Location header.`);
          }

          redirectsFollowed++;
          if (redirectsFollowed > this.maxRedirects) {
            throw new Error(`Exceeded maximum allowed redirects (${this.maxRedirects}).`);
          }

          // Resolve relative redirect location against current URL
          currentUrl = new URL(location, currentUrl).toString();
          continue;
        }

        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        const contentLength = parseInt(response.headers.get('content-length') || '0', 10);

        if (contentLength > this.maxSizeBytes) {
          throw new Error(
            `Response size ${contentLength} bytes exceeds limit of ${this.maxSizeBytes} bytes.`
          );
        }

        let bodyText: string;
        if (response.body && typeof response.body.getReader === 'function') {
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let totalBytes = 0;
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                totalBytes += value.byteLength;
                if (totalBytes > this.maxSizeBytes) {
                  await reader.cancel().catch(() => {});
                  throw new Error(
                    `Streamed body ${totalBytes} bytes exceeds limit of ${this.maxSizeBytes} bytes.`
                  );
                }
                chunks.push(value);
              }
            }
          } finally {
            reader.releaseLock();
          }
          bodyText = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
        } else {
          bodyText = await response.text();
          const bodyBytes = Buffer.byteLength(bodyText, 'utf8');
          if (bodyBytes > this.maxSizeBytes) {
            throw new Error(
              `Extracted body ${bodyBytes} bytes exceeds limit of ${this.maxSizeBytes} bytes.`
            );
          }
        }

        return {
          url: currentUrl,
          statusCode: response.status,
          contentType,
          body: bodyText,
          redirectsFollowed,
        };
      } catch (err: any) {
        if (err.name === 'AbortError') {
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${currentUrl}`);
        }
        throw err;
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new Error(`Exceeded maximum allowed redirects (${this.maxRedirects}).`);
  }
}

export const safeFetcher = new SafeFetcher();
