import { describe, it, expect, vi } from 'vitest';
import {
  extractHtmlTables,
  formatTableAsMarkdown,
} from '../src/modules/knowledge/extractors/table-normalizer';
import { isGarbledOrEmptyPage, PdfExtractor } from '../src/modules/knowledge/extractors/pdf.extractor';
import { OcrAdapter } from '../src/modules/knowledge/extractors/ocr.adapter';

vi.mock('pdf-parse/lib/pdf-parse.js', () => ({
  default: vi.fn(async () => ({
    numpages: 2,
    text: 'This is clean page one with plenty of readable enterprise text.\f   ',
    info: { Title: 'Mixed PDF' },
  })),
}));

describe('Stage 2: Document Parsing — Table Normalizer & Per-Page OCR Fallback', () => {
  describe('1. 2D HTML Table Normalizer', () => {
    it('1.1 Normalizes colspan and rowspan into a dense 2D grid and formats Markdown', () => {
      const html = `
        <table>
          <tr><th>Plan</th><th colspan="2">Pricing</th></tr>
          <tr><td rowspan="2">Enterprise</td><td>Monthly</td><td>$99</td></tr>
          <tr><td>Annual</td><td>$990</td></tr>
        </table>
      `;
      const tables = extractHtmlTables(html);
      expect(tables).toHaveLength(1);
      expect(tables[0].headers).toEqual(['Plan', 'Pricing', 'Pricing']);
      expect(tables[0].rows).toEqual([
        ['Enterprise', 'Monthly', '$99'],
        ['Enterprise', 'Annual', '$990'],
      ]);

      const md = formatTableAsMarkdown(tables[0]);
      expect(md).toContain('| Plan | Pricing | Pricing |');
      expect(md).toContain('| Enterprise | Monthly | $99 |');
      expect(md).toContain('| Enterprise | Annual | $990 |');
    });

    it('1.2 Returns empty array when no tables exist', () => {
      expect(extractHtmlTables('<p>No tables here</p>')).toEqual([]);
    });
  });

  describe('2. Per-Page PDF OCR Fallback', () => {
    it('2.1 Detects garbled or empty pages accurately', () => {
      expect(isGarbledOrEmptyPage('')).toBe(true);
      expect(isGarbledOrEmptyPage('   \n  ')).toBe(true);
      expect(isGarbledOrEmptyPage('\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD\uFFFD\uFFFDabc')).toBe(true);
      expect(
        isGarbledOrEmptyPage('This page has normal readable text exceeding thirty non-space characters.')
      ).toBe(false);
    });

    it('2.2 Runs OCR only on dirty/empty pages and leaves clean pages untouched', async () => {
      const ocrSpy = vi.fn(async (_buf: Buffer, pageNumber: number) =>
        pageNumber === 2 ? 'Scanned Page 2 OCR Content: Refund Policy 30 Days.' : ''
      );
      const mockOcr: OcrAdapter = {
        isEnabled: () => true,
        extractTextFromPdfPage: ocrSpy,
      };

      const extractor = new PdfExtractor(mockOcr);
      const fakePdfBuffer = Buffer.from('%PDF-1.4\n%fake-pdf-body');
      const result = await extractor.extract(fakePdfBuffer, 'mixed.pdf');

      expect(ocrSpy).toHaveBeenCalledTimes(1);
      expect(ocrSpy).toHaveBeenCalledWith(fakePdfBuffer, 2);
      expect(result.metadata.ocrPagesApplied).toEqual([2]);
      expect(result.sections).toHaveLength(2);
      expect(result.sections[0].pageNumber).toBe(1);
      expect(result.sections[1].pageNumber).toBe(2);
      expect(result.sections[1].content).toContain('Refund Policy 30 Days');
    });

    it('2.3 Degrades gracefully when OCR fails on a dirty page', async () => {
      const failingOcr: OcrAdapter = {
        isEnabled: () => true,
        extractTextFromPdfPage: async () => {
          throw new Error('OCR API timeout');
        },
      };

      const extractor = new PdfExtractor(failingOcr);
      const fakePdfBuffer = Buffer.from('%PDF-1.4\n%fake-pdf-body');
      const result = await extractor.extract(fakePdfBuffer, 'mixed.pdf');

      expect(result.metadata.ocrPagesApplied).toEqual([]);
      expect(result.sections).toHaveLength(1);
      expect(result.sections[0].pageNumber).toBe(1);
    });
  });
});
