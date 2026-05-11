import { Injectable } from '@nestjs/common';
import * as XLSX from 'xlsx';

import { createParsedDocument } from '../../../../common/helpers/document-parser.helpers';
import {
  createTableText,
  toRecord,
} from '../../../../common/helpers/table-parser.helpers';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
  ParsedTable,
} from '../../../../types/document-parser.types';

const SUPPORTED_SPREADSHEET_EXTENSIONS = [
  '.xlsx',
  '.xls',
  '.xlsm',
  '.xlsb',
  '.ods',
] as const;

type SpreadsheetExtension = (typeof SUPPORTED_SPREADSHEET_EXTENSIONS)[number];
type SpreadsheetCellValue = string | number | boolean | Date | null | undefined;
type SpreadsheetRow = SpreadsheetCellValue[];

@Injectable()
export class XlsxParseService implements DocumentFileParser {
  canParse(extension: string): boolean {
    return SUPPORTED_SPREADSHEET_EXTENSIONS.includes(
      extension as SpreadsheetExtension,
    );
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const tables = this.extractTables(input.buffer);
    const text = tables.map((table) => table.textRepresentation).join('\n\n');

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

  private extractTables(buffer: Buffer): ParsedTable[] {
    const workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: true,
    });

    return workbook.SheetNames.map((sheetName, index) =>
      this.parseWorksheet(workbook, sheetName, index + 1),
    ).filter((table): table is ParsedTable => Boolean(table));
  }

  private parseWorksheet(
    workbook: XLSX.WorkBook,
    sheetName: string,
    sheetNumber: number,
  ): ParsedTable | null {
    const worksheet = workbook.Sheets[sheetName];

    if (!worksheet) {
      return null;
    }

    const rows = XLSX.utils
      .sheet_to_json<SpreadsheetRow>(worksheet, {
        header: 1,
        blankrows: false,
        defval: '',
        raw: false,
      })
      .map((row) => row.map((value) => this.formatCellValue(value)))
      .filter((row) => row.some((value) => value.length > 0));

    const headers =
      rows[0]?.map((value, index) => value || `Column ${index + 1}`) ?? [];

    if (headers.length === 0 || rows.length < 2) {
      return null;
    }

    const records = rows.slice(1).map((row) => toRecord(headers, row));
    const title = sheetName.trim() || `Sheet ${sheetNumber}`;

    return {
      title,
      columns: headers,
      rows: records,
      textRepresentation: createTableText(title, headers, records),
    };
  }

  private formatCellValue(value: SpreadsheetCellValue): string {
    if (value === null || value === undefined) {
      return '';
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    return String(value).trim();
  }
}
