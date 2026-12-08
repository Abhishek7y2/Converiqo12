// @ts-expect-error pdf-parse lacks direct subpath types
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { DocumentExtractor, ExtractedDocumentResult, DocumentSection } from './types';
import { ValidationError } from '../../../utils/errors';
import { OcrAdapter, defaultOcrAdapter } from './ocr.adapter';

const MIN_CLEAN_PAGE_CHARS = 30;

/**
 * Detects scanned/empty or garbled PDF pages (inspired by RAGFlow IsGarbledPage).
 */
export function isGarbledOrEmptyPage(pageText: string): boolean {
  const compact = pageText.replace(/\s+/g, '');
  if (compact.length < MIN_CLEAN_PAGE_CHARS) return true;
  const replacementOrControl = (compact.match(/[\uFFFD\u0000-\u0008\u000E-\u001F]/g) || []).length;
  return replacementOrControl / compact.length > 0.3;
}

export class PdfExtractor implements DocumentExtractor {
  private readonly ocr: OcrAdapter;

  constructor(customOcr?: OcrAdapter) {
    this.ocr = customOcr ?? defaultOcrAdapter;
  }

  public async extract(buffer: Buffer, _fileName: string): Promise<ExtractedDocumentResult> {
    // Validate PDF magic bytes: %PDF- (0x25 0x50 0x44 0x46 0x2D)
    if (buffer.length < 5 || buffer.toString('utf-8', 0, 5) !== '%PDF-') {
      throw new ValidationError('Invalid PDF file: Missing %PDF- file signature');
    }

    try {
      const data = await pdfParse(buffer);
      const rawText = data.text || '';
      const numPages = Math.max(1, data.numpages || 1);

      // Split text on form feed (\f) which indicates PDF page breaks
      const rawPages = rawText.split('\f');
      // Normalize page array to numPages so empty scanned pages still get evaluated
      const pages: string[] = Array.from({ length: numPages }, (_, i) => (rawPages[i] || '').trim());
      const ocrPagesApplied: number[] = [];

      if (this.ocr.isEnabled()) {
        for (let i = 0; i < pages.length; i++) {
          if (isGarbledOrEmptyPage(pages[i])) {
            try {
              const ocrText = (await this.ocr.extractTextFromPdfPage(buffer, i + 1)).trim();
              if (ocrText.length > 0) {
                pages[i] = ocrText;
                ocrPagesApplied.push(i + 1);
              }
            } catch {
              // Recoverable per-page OCR policy: degrade gracefully without aborting document
            }
          }
        }
      }

      const sections: DocumentSection[] = [];
      pages.forEach((pageContent, idx) => {
        if (pageContent.length > 0) {
          sections.push({
            pageNumber: idx + 1,
            content: pageContent,
          });
        }
      });

      const finalText = sections.map((s) => s.content).join('\n\n').trim();
      const wordCount = finalText.length > 0
        ? finalText.split(/\s+/).filter(Boolean).length
        : 0;

      const metadata: Record<string, any> = {
        pdfInfo: data.info || {},
        pageCount: numPages,
        ocrPagesApplied,
      };

      if (wordCount === 0) {
        metadata.warning = 'No extractable text found. Document may be scanned/image-only.';
      }

      return {
        text: finalText,
        wordCount,
        pageCount: numPages,
        sections,
        metadata,
      };
    } catch (err: any) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError(`Failed to extract text from PDF: ${err.message || 'Corrupted or password-protected PDF'}`);
    }
  }
}
