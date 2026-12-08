import mammoth from 'mammoth';
import { DocumentExtractor, ExtractedDocumentResult, DocumentSection } from './types';
import { ValidationError } from '../../../utils/errors';
import { extractHtmlTables, formatTableAsMarkdown } from './table-normalizer';

// Max allowed uncompressed extracted text length to protect against zip decompression bombs (e.g., 50MB)
const MAX_UNCOMPRESSED_TEXT_CHARS = 50 * 1024 * 1024;

export class DocxExtractor implements DocumentExtractor {
  public async extract(buffer: Buffer, _fileName: string): Promise<ExtractedDocumentResult> {
    // Validate DOCX magic bytes: standard ZIP header PK\x03\x04 (0x50 0x4B 0x03 0x04)
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x50 ||
      buffer[1] !== 0x4b ||
      buffer[2] !== 0x03 ||
      buffer[3] !== 0x04
    ) {
      throw new ValidationError('Invalid DOCX file: Missing PK archive signature');
    }

    try {
      const result = await mammoth.extractRawText({ buffer });
      const rawText = result.value || '';

      if (rawText.length > MAX_UNCOMPRESSED_TEXT_CHARS) {
        throw new ValidationError('Decompression bomb detected: Extracted DOCX text exceeds allowed limit');
      }

      // Split into sections by paragraphs (double newlines)
      const rawParagraphs = rawText.split(/\n\s*\n/);
      const sections: DocumentSection[] = [];

      rawParagraphs.forEach((para) => {
        const trimmed = para.trim();
        if (trimmed.length > 0) {
          sections.push({
            content: trimmed,
          });
        }
      });

      // Extract structured tables via HTML conversion (gracefully degrades if HTML fails)
      let extractedTableCount = 0;
      let markdownTablesText = '';
      let nonTableHtmlText = '';
      try {
        const htmlResult = await mammoth.convertToHtml({
          buffer,
          ...(mammoth.images?.imgElement
            ? { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) }
            : {}),
        } as Parameters<typeof mammoth.convertToHtml>[0]);
        const html = htmlResult.value || '';
        const tables = extractHtmlTables(html);
        if (tables.length > 0) {
          extractedTableCount = tables.length;
          markdownTablesText = tables.map(formatTableAsMarkdown).join('\n\n');
          // Strip <table> blocks from HTML to avoid duplicating table cell text alongside Markdown tables
          nonTableHtmlText = html
            .replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, '\n\n')
            .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          sections.push({
            heading: 'Extracted Tables',
            content: markdownTablesText,
            tables,
          });
        }
      } catch {
        // Non-fatal: keep raw text extraction intact
      }

      const baseText = extractedTableCount > 0 && nonTableHtmlText ? nonTableHtmlText : rawText.trim();
      const finalText = markdownTablesText
        ? `${baseText}\n\n${markdownTablesText}`.trim()
        : baseText;

      const wordCount = finalText.length > 0
        ? finalText.split(/\s+/).filter(Boolean).length
        : 0;

      // Approximate page count: standard 500 words/page
      const estimatedPages = Math.max(1, Math.ceil(wordCount / 500));

      const metadata: Record<string, any> = {
        messages: result.messages || [],
        estimatedPages,
        extractedTableCount,
      };

      if (wordCount === 0) {
        metadata.warning = 'No extractable text found in DOCX file.';
      }

      return {
        text: finalText,
        wordCount,
        pageCount: estimatedPages,
        sections,
        metadata,
      };
    } catch (err: any) {
      if (err instanceof ValidationError) throw err;
      throw new ValidationError(`Failed to extract text from DOCX: ${err.message || 'Corrupted or unreadable DOCX'}`);
    }
  }
}
