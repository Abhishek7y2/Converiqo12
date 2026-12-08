import { DocumentFormat } from '@prisma/client';
import { Chunker, ChunkOptions, GeneratedChunk } from './chunking.types';
import { ProseChunker } from './prose.chunker';
import { CsvChunker } from './csv.chunker';

export * from './chunking.types';
export * from './prose.chunker';
export * from './csv.chunker';

export function getChunker(format: DocumentFormat): Chunker {
  switch (format) {
    case DocumentFormat.CSV:
      return new CsvChunker();
    case DocumentFormat.PDF:
    case DocumentFormat.DOCX:
    case DocumentFormat.MARKDOWN:
    case DocumentFormat.TXT:
    default:
      return new ProseChunker(format);
  }
}

export function generateChunks(
  format: DocumentFormat,
  text: string,
  extractedMetadata: any,
  fileName: string,
  options?: ChunkOptions
): GeneratedChunk[] {
  if (!text || text.trim().length === 0) {
    return [];
  }
  const chunker = getChunker(format);
  return chunker.chunk(text, extractedMetadata, fileName, options);
}
