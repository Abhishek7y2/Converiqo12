import { DocumentExtractor, ExtractedDocumentResult, DocumentSection } from './types';
import { ValidationError } from '../../../utils/errors';

/**
 * RFC-4180 compliant CSV parser.
 * Handles quoted fields, embedded commas, newlines, and escaped quotes ("").
 */
function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (insideQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote: "" -> "
          currentField += '"';
          i++;
        } else {
          // Closing quote
          insideQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\r') {
        if (nextChar === '\n') {
          i++;
        }
          currentRow.push(currentField);
        currentField = '';
        if (currentRow.some((f) => f.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else if (char === '\n') {
          currentRow.push(currentField);
        currentField = '';
        if (currentRow.some((f) => f.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else {
        currentField += char;
      }
    }
  }

  // Push remaining field / row
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export class CsvExtractor implements DocumentExtractor {
  public async extract(buffer: Buffer, _fileName: string): Promise<ExtractedDocumentResult> {
    // Check for null bytes (reject binary pretending to be CSV)
    if (buffer.includes(0x00)) {
      throw new ValidationError('Invalid CSV file: Contains null bytes (binary file detected)');
    }

    const content = buffer.toString('utf-8');
    const parsedRows = parseCsv(content);

    if (parsedRows.length === 0) {
      return {
        text: '',
        wordCount: 0,
        pageCount: 1,
        sections: [],
        metadata: { rowCount: 0, columnCount: 0, warning: 'Empty CSV file' },
      };
    }

    const headers = parsedRows[0];
    const dataRows = parsedRows.slice(1);

    // Format table-aware semantic representation:
    // [Row 1] Header1: Value1 | Header2: Value2 ...
    // Ensures column headers are never detached from values during any downstream consumption
    const semanticTextLines: string[] = [];
    semanticTextLines.push(`Headers: ${headers.join(' | ')}`);

    dataRows.forEach((row, rowIdx) => {
      const rowParts: string[] = [];
      headers.forEach((hdr, colIdx) => {
        const val = row[colIdx] || '';
        rowParts.push(`${hdr}: ${val}`);
      });
      semanticTextLines.push(`[Row ${rowIdx + 1}] ${rowParts.join(' | ')}`);
    });

    const fullText = semanticTextLines.join('\n');
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;
    const pageCount = Math.max(1, Math.ceil(dataRows.length / 50)); // ~50 rows per virtual page

    const sections: DocumentSection[] = [
      {
        content: fullText,
        tables: [
          {
            headers,
            rows: dataRows,
          },
        ],
      },
    ];

    return {
      text: fullText,
      wordCount,
      pageCount,
      sections,
      metadata: {
        rowCount: dataRows.length,
        columnCount: headers.length,
        headers,
      },
    };
  }
}
