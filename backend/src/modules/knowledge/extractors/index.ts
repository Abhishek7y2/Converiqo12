import path from 'path';
import { DocumentFormat } from '@prisma/client';
import { DocumentExtractor } from './types';
import { PdfExtractor } from './pdf.extractor';
import { DocxExtractor } from './docx.extractor';
import { CsvExtractor } from './csv.extractor';
import { TextExtractor } from './text.extractor';
import { ValidationError } from '../../../utils/errors';

export * from './types';
export * from './pdf.extractor';
export * from './docx.extractor';
export * from './csv.extractor';
export * from './text.extractor';

export interface ValidatedFileInfo {
  format: DocumentFormat;
  mimeType: string;
}

export function sniffAndValidateFormat(buffer: Buffer, originalFileName: string): ValidatedFileInfo {
  const ext = path.extname(originalFileName).toLowerCase();

  switch (ext) {
    case '.pdf': {
      // Magic bytes: %PDF- (0x25 0x50 0x44 0x46 0x2D)
      if (buffer.length < 5 || buffer.toString('utf-8', 0, 5) !== '%PDF-') {
        throw new ValidationError('File extension is .pdf but content is missing valid %PDF- signature');
      }
      return { format: DocumentFormat.PDF, mimeType: 'application/pdf' };
    }

    case '.docx': {
      // Magic bytes: PK\x03\x04 (0x50 0x4B 0x03 0x04)
      if (
        buffer.length < 4 ||
        buffer[0] !== 0x50 ||
        buffer[1] !== 0x4b ||
        buffer[2] !== 0x03 ||
        buffer[3] !== 0x04
      ) {
        throw new ValidationError('File extension is .docx but content is missing valid PK archive signature');
      }
      return {
        format: DocumentFormat.DOCX,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
    }

    case '.csv': {
      if (buffer.includes(0x00)) {
        throw new ValidationError('File extension is .csv but content contains binary null bytes');
      }
      return { format: DocumentFormat.CSV, mimeType: 'text/csv' };
    }

    case '.txt': {
      if (buffer.includes(0x00)) {
        throw new ValidationError('File extension is .txt but content contains binary null bytes');
      }
      return { format: DocumentFormat.TXT, mimeType: 'text/plain' };
    }

    case '.md':
    case '.markdown': {
      if (buffer.includes(0x00)) {
        throw new ValidationError('File extension is markdown but content contains binary null bytes');
      }
      return { format: DocumentFormat.MARKDOWN, mimeType: 'text/markdown' };
    }

    default:
      throw new ValidationError(
        `Unsupported file extension "${ext}". Allowed formats are: .pdf, .docx, .csv, .txt, .md, .markdown`
      );
  }
}

export function getExtractor(format: DocumentFormat): DocumentExtractor {
  switch (format) {
    case DocumentFormat.PDF:
      return new PdfExtractor();
    case DocumentFormat.DOCX:
      return new DocxExtractor();
    case DocumentFormat.CSV:
      return new CsvExtractor();
    case DocumentFormat.TXT:
      return new TextExtractor(false);
    case DocumentFormat.MARKDOWN:
      return new TextExtractor(true);
    default:
      throw new ValidationError(`No extractor available for format ${format}`);
  }
}
