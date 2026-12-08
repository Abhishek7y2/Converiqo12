import { DocumentExtractor, ExtractedDocumentResult, DocumentSection } from './types';
import { ValidationError } from '../../../utils/errors';

export class TextExtractor implements DocumentExtractor {
  private isMarkdown: boolean;

  constructor(isMarkdown = false) {
    this.isMarkdown = isMarkdown;
  }

  public async extract(buffer: Buffer, _fileName: string): Promise<ExtractedDocumentResult> {
    // Check for null bytes (reject binary pretending to be text)
    if (buffer.includes(0x00)) {
      throw new ValidationError('Invalid text file: Contains null bytes (binary file detected)');
    }

    const content = buffer.toString('utf-8');
    const sections: DocumentSection[] = [];

    if (this.isMarkdown) {
      // Split Markdown on headings (# Heading)
      const lines = content.split('\n');
      let currentHeading = 'Introduction';
      let currentContentLines: string[] = [];

      for (const line of lines) {
        const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
        if (headingMatch) {
          if (currentContentLines.length > 0) {
            const body = currentContentLines.join('\n').trim();
            if (body.length > 0) {
              sections.push({
                heading: currentHeading,
                content: body,
              });
            }
            currentContentLines = [];
          }
          currentHeading = headingMatch[2].trim();
        } else {
          currentContentLines.push(line);
        }
      }

      if (currentContentLines.length > 0) {
        const body = currentContentLines.join('\n').trim();
        if (body.length > 0) {
          sections.push({
            heading: currentHeading,
            content: body,
          });
        }
      }
    } else {
      // Plain text: split by double newlines into paragraphs
      const paragraphs = content.split(/\n\s*\n/);
      paragraphs.forEach((p) => {
        const trimmed = p.trim();
        if (trimmed.length > 0) {
          sections.push({ content: trimmed });
        }
      });
    }

    const trimmedText = content.trim();
    const wordCount = trimmedText.length > 0 ? trimmedText.split(/\s+/).filter(Boolean).length : 0;
    const pageCount = Math.max(1, Math.ceil(wordCount / 500));

    return {
      text: trimmedText,
      wordCount,
      pageCount,
      sections: sections.length > 0 ? sections : [{ content: trimmedText }],
      metadata: {
        isMarkdown: this.isMarkdown,
        sectionCount: sections.length,
      },
    };
  }
}
