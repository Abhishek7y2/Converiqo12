import { DocumentFormat } from '@prisma/client';
import { Chunker, ChunkOptions, GeneratedChunk } from './chunking.types';

type CsvTable = { headers: string[]; rows: string[][] };

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const next = text[index + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && next === '\n') index++;
      row.push(field);
      field = '';
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.length > 0)) rows.push(row);
  }
  return rows;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function getTables(text: string, extractedMetadata: any): CsvTable[] {
  const tables = Array.isArray(extractedMetadata?.sections)
    ? extractedMetadata.sections.flatMap((section: any) => (Array.isArray(section?.tables) ? section.tables : []))
    : [];
  const validTables = tables.filter(
    (table: any) =>
      Array.isArray(table?.headers) &&
      table.headers.length > 0 &&
      Array.isArray(table?.rows) &&
      table.rows.every((row: unknown) => Array.isArray(row))
  );

  if (validTables.length > 0) {
    return validTables.map((table: any) => ({
      headers: table.headers.map((value: unknown) => String(value ?? '')),
      rows: table.rows.map((row: unknown[]) => table.headers.map((_: unknown, index: number) => String(row[index] ?? ''))),
    }));
  }

  const parsed = parseCsv(text);
  if (parsed.length === 0) return [];
  const headers = parsed[0];
  return [{ headers, rows: parsed.slice(1).map((row) => headers.map((_, index) => row[index] ?? '')) }];
}

export class CsvChunker implements Chunker {
  public chunk(
    text: string,
    extractedMetadata: any,
    fileName: string,
    options: ChunkOptions = {}
  ): GeneratedChunk[] {
    const maxChars = Math.max(1, (options.maxTokensPerChunk ?? 500) * 4);
    const tables = getTables(text, extractedMetadata);
    const chunks: GeneratedChunk[] = [];

    tables.forEach((table, tableIndex) => {
      const headerLine = table.headers.map(csvCell).join(',');
      let rowBatch: string[] = [];
      let batchStart = 0;
      let batchChars = headerLine.length + 1;

      const emit = () => {
        const content = rowBatch.length > 0 ? `${headerLine}\n${rowBatch.join('\n')}` : headerLine;
        const startRow = rowBatch.length > 0 ? batchStart + 1 : 0;
        const endRow = rowBatch.length > 0 ? batchStart + rowBatch.length : 0;
        chunks.push({
          chunkIndex: chunks.length,
          content,
          tokenCount: Math.ceil(content.length / 4),
          charCount: content.length,
          heading: rowBatch.length > 0
            ? `CSV Data Rows ${startRow}-${endRow} (${table.headers.join(', ')})`
            : `CSV Headers (${table.headers.length} columns)`,
          pageNumber: 1,
          metadata: {
            format: DocumentFormat.CSV,
            sourceFileName: fileName,
            strategy: 'TABLE',
            tableIndex,
            headers: table.headers,
            startRow,
            endRow,
            totalRows: table.rows.length,
          },
        });
        rowBatch = [];
        batchChars = headerLine.length + 1;
      };

      table.rows.forEach((row, rowIndex) => {
        const serializedRow = table.headers.map((_, index) => csvCell(row[index] ?? '')).join(',');
        const addedChars = serializedRow.length + 1;
        // A complete row is indivisible, even if it is larger than the target size.
        if (rowBatch.length > 0 && batchChars + addedChars > maxChars) emit();
        if (rowBatch.length === 0) batchStart = rowIndex;
        rowBatch.push(serializedRow);
        batchChars += addedChars;
      });

      if (rowBatch.length > 0 || table.rows.length === 0) emit();
    });

    return chunks;
  }
}
