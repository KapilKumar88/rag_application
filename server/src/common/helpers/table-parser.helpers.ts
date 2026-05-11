import type { ParsedTable } from '../../types/document-parser.types';

type ParsedTableOptions = {
  pageNumber?: number;
  firstRowIsHeader?: boolean;
};

export function toRecord(
  headers: string[],
  row: string[],
): Record<string, string> {
  return headers.reduce<Record<string, string>>((record, header, index) => {
    record[header] = row[index] ?? '';
    return record;
  }, {});
}

export function createTableText(
  title: string,
  headers: string[],
  rows: Array<Record<string, string>>,
): string {
  const headerText = headers.join(' | ');
  const rowText = rows
    .map((row, index) => {
      const cells = headers.map((header) => row[header] ?? '').join(' | ');

      return `Row ${index + 1}: ${cells}`;
    })
    .join('\n');

  return `${title}\nColumns: ${headerText}\n${rowText}`.trim();
}

export function createParsedTableFromRows(
  title: string,
  rows: string[][],
  options: ParsedTableOptions = {},
): ParsedTable | null {
  const normalizedRows = normalizeRows(rows);

  if (normalizedRows.length === 0) {
    return null;
  }

  const columnCount = Math.max(...normalizedRows.map((row) => row.length));

  if (columnCount === 0) {
    return null;
  }

  const firstRowIsHeader = options.firstRowIsHeader ?? true;
  const headers = firstRowIsHeader
    ? normalizeHeaders(normalizedRows[0] ?? [], columnCount)
    : createDefaultHeaders(columnCount);
  const dataRows = firstRowIsHeader ? normalizedRows.slice(1) : normalizedRows;

  if (headers.length === 0 || dataRows.length === 0) {
    return null;
  }

  const rowsAsRecords = dataRows.map((row) =>
    toRecord(headers, padRow(row, columnCount)),
  );

  return {
    title,
    pageNumber: options.pageNumber,
    columns: headers,
    rows: rowsAsRecords,
    textRepresentation: createTableText(title, headers, rowsAsRecords),
  };
}

export function decodeHtmlText(value: string): string {
  return value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&#160;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replace(/&#(\d+);/g, (_match, codePoint: string) =>
      String.fromCodePoint(Number.parseInt(codePoint, 10)),
    )
    .replace(/&#x([a-f0-9]+);/gi, (_match, codePoint: string) =>
      String.fromCodePoint(Number.parseInt(codePoint, 16)),
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRows(rows: string[][]): string[][] {
  return rows
    .map((row) => row.map((cell) => cell.trim()))
    .filter((row) => row.some((cell) => cell.length > 0));
}

function normalizeHeaders(headers: string[], columnCount: number): string[] {
  const seen = new Map<string, number>();

  return padRow(headers, columnCount).map((header, index) => {
    const fallback = `Column ${index + 1}`;
    const baseHeader = header.trim() || fallback;
    const seenCount = seen.get(baseHeader) ?? 0;

    seen.set(baseHeader, seenCount + 1);

    if (seenCount === 0) {
      return baseHeader;
    }

    return `${baseHeader} ${seenCount + 1}`;
  });
}

function createDefaultHeaders(columnCount: number): string[] {
  return Array.from(
    {
      length: columnCount,
    },
    (_value, index) => `Column ${index + 1}`,
  );
}

function padRow(row: string[], columnCount: number): string[] {
  return Array.from(
    {
      length: columnCount,
    },
    (_value, index) => row[index] ?? '',
  );
}
