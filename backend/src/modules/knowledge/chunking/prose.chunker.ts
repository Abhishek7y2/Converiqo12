import { DocumentFormat } from '@prisma/client';
import { Chunker, ChunkOptions, GeneratedChunk } from './chunking.types';
import { countTokens } from './tokenizer';

export class ProseChunker implements Chunker {
  private format: DocumentFormat;

  constructor(format: DocumentFormat = DocumentFormat.TXT) {
    this.format = format;
  }

  public chunk(
    text: string,
    extractedMetadata: any,
    fileName: string,
    options: ChunkOptions = {}
  ): GeneratedChunk[] {
    const maxTokens = options.maxTokensPerChunk ?? 160;
    const maxChars = Math.max(1, maxTokens * 4); // Compact chunk size for ultra-fast voice RAG.
    const overlapTokens = options.chunkOverlap ?? 25;
    const overlapChars = Math.max(0, overlapTokens * 4);
    const minChars = options.minChunkSize ?? 40;

    const chunks: GeneratedChunk[] = [];
    let currentChunkIndex = 0;

    // Check if structured sections were extracted (e.g. from Markdown or DOCX parser)
    const rawSections = extractedMetadata?.sections;
    const sections: Array<{ heading: string | null; text: string; page?: number }> = [];

    if (Array.isArray(rawSections) && rawSections.length > 0) {
      for (const s of rawSections) {
        // Extractors expose `content` and `pageNumber`; accept the older `text`/`page`
        // shape too so already-extracted documents retain their provenance.
        const sectionText = typeof s.content === 'string' ? s.content : s.text;
        if (typeof sectionText === 'string' && sectionText.trim().length > 0) {
          sections.push({
            heading: s.heading || null,
            text: sectionText.trim(),
            page: s.pageNumber || s.page || 1,
          });
        }
      }
    } else {
      // Split by Markdown headings while maintaining ancestor heading path (H1 > H2 > H3)
      const lines = text.split(/\r?\n/);
      const headingStack: Array<{ level: number; title: string }> = [];
      let currentHeading: string | null = null;
      let currentSectionText: string[] = [];

      for (const line of lines) {
        const trimmed = line.trim();
        const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);

        if (headingMatch) {
          if (currentSectionText.length > 0) {
            sections.push({
              heading: currentHeading,
              text: currentSectionText.join('\n').trim(),
              page: 1,
            });
            currentSectionText = [];
          }
          const level = headingMatch[1].length;
          const title = headingMatch[2].trim();
          while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) {
            headingStack.pop();
          }
          headingStack.push({ level, title });
          currentHeading = headingStack.map((h) => h.title).join(' > ');
        } else {
          currentSectionText.push(line);
        }
      }

      if (currentSectionText.length > 0) {
        sections.push({
          heading: currentHeading,
          text: currentSectionText.join('\n').trim(),
          page: 1,
        });
      }
    }

    if (sections.length === 0 && text.trim().length > 0) {
      sections.push({
        heading: null,
        text: text.trim(),
        page: 1,
      });
    }

    const emitChunk = (section: (typeof sections)[number], sectionIndex: number, body: string) => {
      const docName = typeof fileName === 'string' ? fileName : (fileName as any)?.fileName || '';
      const headingPrefix = section.heading
        ? `[Heading: ${section.heading}]\n`
        : docName
        ? `[Doc: ${docName}]\n`
        : '';
      const content = `${headingPrefix}${body}`.trim();
      const truncatedHeading = section.heading ? section.heading.slice(0, 255) : null;
      chunks.push({
        chunkIndex: currentChunkIndex++,
        content,
        tokenCount: countTokens(content),
        charCount: content.length,
        heading: truncatedHeading,
        pageNumber: section.page || 1,
        metadata: {
          format: this.format,
          sourceFileName: fileName,
          strategy: 'PROSE',
          sectionIndex,
        },
      });
    };

    // Now chunk each extracted section while preserving its heading/page provenance.
    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      const section = sections[sIdx];
      const sectionChunkCountBefore = chunks.length;
      const headingPrefix = section.heading ? `[Heading: ${section.heading}]\n` : '';
      const sectionContent = section.text;
      const bodyLimit = Math.max(1, maxChars - headingPrefix.length);

      // If entire section fits within maxChars, keep it as a single chunk
      if (sectionContent.length + headingPrefix.length <= maxChars) {
        if (sectionContent.length >= minChars || sections.length === 1) {
          emitChunk(section, sIdx, sectionContent);
        }
        continue;
      }

      // Greedily fit paragraphs/sentences first; split only oversized spans, preferring
      // paragraph, sentence, then whitespace boundaries. These sizes are hypotheses,
      // not token counts or a retrieval-quality guarantee.
      const atoms = sectionContent.split(/(?<=\n\n)|(?<=[.!?])\s+/).filter(Boolean);
      let buffer = '';
      const flush = () => {
        const body = buffer.trim();
        if (body.length >= minChars || chunks.length === sectionChunkCountBefore) emitChunk(section, sIdx, body);
        buffer = '';
      };

      for (const atomValue of atoms) {
        let atom = atomValue.trim();
        while (atom.length > bodyLimit) {
          if (buffer) flush();
          const window = atom.slice(0, bodyLimit);
          let cut = Math.max(window.lastIndexOf(' '), window.lastIndexOf('\n'));
          if (cut < Math.floor(bodyLimit * 0.5)) cut = bodyLimit;
          const part = atom.slice(0, cut).trim();
          if (part) emitChunk(section, sIdx, part);
          const consumed = Math.max(1, cut);
          const overlap = Math.min(overlapChars, Math.floor(bodyLimit / 4), consumed - 1);
          atom = atom.slice(consumed - overlap).trimStart();
        }

        if (!atom) continue;
        if (buffer && buffer.length + atom.length + 1 > bodyLimit) flush();
        buffer = buffer ? `${buffer} ${atom}` : atom;
      }

      if (buffer.trim()) flush();
    }

    return chunks;
  }
}
