import { Injectable } from '@nestjs/common';

import { createParsedDocument } from '../../../../common/helpers/document-parser.helpers';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
  ParsedTable,
} from '../../../../types/document-parser.types';
import {
  createTableText,
  toRecord,
} from '../../../../common/helpers/table-parser.helpers';

@Injectable()
export class CsvParseService implements DocumentFileParser {
  canParse(extension: string): boolean {
    return extension === '.csv';
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const text = input.buffer.toString('utf8');
    const tables = this.parseDelimitedTable(text, 'CSV Table');

    return createParsedDocument({
      text,
      sections: tables.map((table) => ({
        title: table.title,
        text: table.textRepresentation,
        pageNumber: table.pageNumber,
        contentType: 'table',
        table,
      })),
      tables,
    });
  }

  private parseDelimitedTable(text: string, title: string): ParsedTable[] {
    const rows = text
      .split(/\r?\n/)
      .map((line) => this.parseDelimitedLine(line))
      .filter((row) => row.some((value) => value.trim().length > 0));
    const headers =
      rows[0]?.map((value, index) => value.trim() || `Column ${index + 1}`) ??
      [];

    if (headers.length === 0 || rows.length < 2) {
      return [];
    }

    const records = rows.slice(1).map((row) => toRecord(headers, row));

    return [
      {
        title,
        columns: headers,
        rows: records,
        textRepresentation: createTableText(title, headers, records),
      },
    ];
  }

  private parseDelimitedLine(line: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (const character of line) {
      if (character === '"') {
        inQuotes = !inQuotes;
        continue;
      }

      if (character === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
        continue;
      }

      current = `${current}${character}`;
    }

    values.push(current.trim());

    return values;
  }
}
