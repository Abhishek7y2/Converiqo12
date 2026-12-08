/**
 * 2D HTML Table Grid Normalizer (inspired by RAGFlow table_html.go BuildTableData).
 * Safely resolves colspan and rowspan attributes into a dense 2D grid.
 */

export interface NormalizedTable {
  headers: string[];
  rows: string[][];
}

const MAX_SPAN = 64;

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSpanAttr(attrs: string, name: 'colspan' | 'rowspan'): number {
  const match = attrs.match(new RegExp(`${name}\\s*=\\s*["']?(\\d+)["']?`, 'i'));
  if (!match) return 1;
  const val = parseInt(match[1], 10);
  if (!Number.isFinite(val) || val < 1) return 1;
  return Math.min(val, MAX_SPAN);
}

/**
 * Extracts and normalizes all HTML <table> blocks into dense 2D tables.
 */
export function extractHtmlTables(html: string): NormalizedTable[] {
  if (!html || !html.includes('<table')) return [];

  const tables: NormalizedTable[] = [];
  const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tableRegex.exec(html)) !== null) {
    const tableBody = tableMatch[1];
    const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    const grid: string[][] = [];
    const occupied = new Set<string>();

    let rowIdx = 0;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(tableBody)) !== null) {
      const rowHtml = rowMatch[1];
      const cellRegex = /<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
      if (!grid[rowIdx]) grid[rowIdx] = [];

      let colIdx = 0;
      let cellMatch: RegExpExecArray | null;

      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        while (occupied.has(`${rowIdx}:${colIdx}`)) {
          colIdx++;
        }

        const attrs = cellMatch[2] || '';
        const text = decodeHtmlEntities(cellMatch[3] || '');
        const colspan = parseSpanAttr(attrs, 'colspan');
        const rowspan = parseSpanAttr(attrs, 'rowspan');

        for (let r = 0; r < rowspan; r++) {
          const targetRow = rowIdx + r;
          if (!grid[targetRow]) grid[targetRow] = [];
          for (let c = 0; c < colspan; c++) {
            const targetCol = colIdx + c;
            occupied.add(`${targetRow}:${targetCol}`);
            // Repeat header/span value horizontally for row-aligned RAG chunks, empty below for rowspan
            grid[targetRow][targetCol] = r === 0 ? text : text;
          }
        }
        colIdx += colspan;
      }
      rowIdx++;
    }

    if (grid.length === 0) continue;

    const maxCols = grid.reduce((max, r) => Math.max(max, r.length), 0);
    if (maxCols === 0) continue;

    const normalizedGrid = grid.map((r) => {
      const padded = [...r];
      while (padded.length < maxCols) padded.push('');
      return padded.map((cell) => cell ?? '');
    });

    const headers = normalizedGrid[0];
    const rows = normalizedGrid.slice(1).filter((r) => r.some((cell) => cell.length > 0));

    if (headers.some((h) => h.length > 0) || rows.length > 0) {
      tables.push({ headers, rows });
    }
  }

  return tables;
}

/**
 * Formats a normalized table as readable Markdown for prose/hybrid retrieval.
 */
export function formatTableAsMarkdown(table: NormalizedTable): string {
  const escapePipe = (s: string) => s.replace(/\|/g, '\\|');
  const headerLine = `| ${table.headers.map(escapePipe).join(' | ')} |`;
  const sepLine = `| ${table.headers.map(() => '---').join(' | ')} |`;
  const rowLines = table.rows.map((r) => `| ${r.map(escapePipe).join(' | ')} |`);
  return [headerLine, sepLine, ...rowLines].join('\n');
}
