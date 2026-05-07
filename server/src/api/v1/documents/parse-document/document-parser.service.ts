import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

import type { ChunkContentType } from '../../../../types/rag.types';

export type ParsedTable = {
  title?: string;
  pageNumber?: number;
  columns: string[];
  rows: Array<Record<string, string>>;
  textRepresentation: string;
};

export type ParsedDocumentSection = {
  title?: string;
  text: string;
  pageNumber?: number;
  contentType: ChunkContentType;
  table?: ParsedTable;
};

export type ParsedDocument = {
  text: string;
  sections: ParsedDocumentSection[];
  tables: ParsedTable[];
};

type ZipEntry = {
  fileName: string;
  data: Buffer;
};

@Injectable()
export class DocumentParserService {
  async extractText(params: {
    storagePath: string;
    extension: string;
  }): Promise<string> {
    const buffer = await readFile(params.storagePath);
    const text = await this.extractTextFromBuffer(buffer, params.extension);
    const trimmedText = text.trim();

    if (!trimmedText) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document does not contain extractable text',
        data: null,
      });
    }

    return trimmedText;
  }

  async parse(params: {
    storagePath: string;
    extension: string;
  }): Promise<ParsedDocument> {
    const buffer = await readFile(params.storagePath);
    const text = await this.extractTextFromBuffer(buffer, params.extension);
    const extension = params.extension.toLowerCase();
    const tables = this.extractTables(buffer, text, extension);
    const sections = this.createSections(text, tables, extension);
    const normalizedText = sections.map((section) => section.text).join('\n\n');

    if (!normalizedText.trim()) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document does not contain extractable text',
        data: null,
      });
    }

    return {
      text: normalizedText,
      sections,
      tables,
    };
  }

  private async extractTextFromBuffer(
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    if (extension === '.pdf') {
      const parser = new PDFParse({ data: buffer });

      try {
        const result = await parser.getText();
        return result.text;
      } finally {
        await parser.destroy();
      }
    }

    if (extension === '.docx') {
      const result = await mammoth.extractRawText({ buffer });

      return result.value;
    }

    if (['.txt', '.csv', '.md'].includes(extension)) {
      return buffer.toString('utf8');
    }

    if (extension === '.xlsx') {
      return this.extractTextFromXlsx(buffer);
    }

    throw new UnprocessableEntityException({
      success: false,
      message: 'Document file type is not supported',
      data: null,
    });
  }

  private createSections(
    text: string,
    tables: ParsedTable[],
    extension: string,
  ): ParsedDocumentSection[] {
    if (extension === '.csv' || extension === '.xlsx') {
      return tables.map((table) => ({
        title: table.title,
        text: table.textRepresentation,
        pageNumber: table.pageNumber,
        contentType: 'table',
        table,
      }));
    }

    const lines = text.split(/\r?\n/);
    const sections: ParsedDocumentSection[] = [];
    let currentTitle: string | undefined;
    let buffer: string[] = [];

    const flush = () => {
      const sectionText = buffer.join('\n').trim();

      if (!sectionText) {
        buffer = [];
        return;
      }

      sections.push({
        title: currentTitle,
        text: sectionText,
        contentType: this.detectContentType(sectionText),
      });
      buffer = [];
    };

    for (const line of lines) {
      const trimmedLine = line.trim();

      if (this.isHeadingLine(trimmedLine)) {
        flush();
        currentTitle = this.cleanHeading(trimmedLine);
        buffer.push(trimmedLine);
        continue;
      }

      buffer.push(line);
    }

    flush();

    for (const table of tables) {
      sections.push({
        title: table.title,
        text: table.textRepresentation,
        pageNumber: table.pageNumber,
        contentType: 'table',
        table,
      });
    }

    if (sections.length === 0) {
      return [
        {
          text,
          contentType: this.detectContentType(text),
        },
      ];
    }

    return sections;
  }

  private extractTables(
    buffer: Buffer,
    text: string,
    extension: string,
  ): ParsedTable[] {
    if (extension === '.csv') {
      return this.parseDelimitedTable(text, 'CSV Table');
    }

    if (extension === '.xlsx') {
      return this.extractTablesFromXlsx(buffer);
    }

    if (extension === '.md') {
      return this.extractMarkdownTables(text);
    }

    return [];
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

    const records = rows.slice(1).map((row) => this.toRecord(headers, row));

    return [
      {
        title,
        columns: headers,
        rows: records,
        textRepresentation: this.createTableText(title, headers, records),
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

  private extractMarkdownTables(text: string): ParsedTable[] {
    const blocks = text.split(/\n\s*\n/);

    return blocks.flatMap((block, index) => {
      const lines = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('|') && line.endsWith('|'));

      if (lines.length < 3 || !/^\|?\s*:?-{3,}:?\s*\|/.test(lines[1] ?? '')) {
        return [];
      }

      const headers = this.parseMarkdownTableLine(lines[0] ?? '');
      const records = lines
        .slice(2)
        .map((line) =>
          this.toRecord(headers, this.parseMarkdownTableLine(line)),
        );
      const title = `Markdown Table ${index + 1}`;

      return [
        {
          title,
          columns: headers,
          rows: records,
          textRepresentation: this.createTableText(title, headers, records),
        },
      ];
    });
  }

  private parseMarkdownTableLine(line: string): string[] {
    return line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  }

  private extractTextFromXlsx(buffer: Buffer): string {
    const tables = this.extractTablesFromXlsx(buffer);

    return tables.map((table) => table.textRepresentation).join('\n\n');
  }

  private extractTablesFromXlsx(buffer: Buffer): ParsedTable[] {
    const entries = this.readZipEntries(buffer);
    const sharedStrings = this.parseSharedStrings(
      entries.find((entry) => entry.fileName === 'xl/sharedStrings.xml')?.data,
    );

    return entries
      .filter((entry) => /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.fileName))
      .map((entry, index) =>
        this.parseWorksheet(
          entry.data.toString('utf8'),
          sharedStrings,
          index + 1,
        ),
      )
      .filter((table): table is ParsedTable => Boolean(table));
  }

  private readZipEntries(buffer: Buffer): ZipEntry[] {
    const entries: ZipEntry[] = [];
    let offset = 0;

    while (offset + 30 < buffer.length) {
      const signature = buffer.readUInt32LE(offset);

      if (signature !== 0x04034b50) {
        offset += 1;
        continue;
      }

      const compressionMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const fileNameLength = buffer.readUInt16LE(offset + 26);
      const extraLength = buffer.readUInt16LE(offset + 28);
      const fileNameStart = offset + 30;
      const fileNameEnd = fileNameStart + fileNameLength;
      const dataStart = fileNameEnd + extraLength;
      const dataEnd = dataStart + compressedSize;
      const fileName = buffer
        .subarray(fileNameStart, fileNameEnd)
        .toString('utf8');

      if (dataEnd > buffer.length || compressedSize === 0) {
        offset = fileNameEnd + extraLength;
        continue;
      }

      const compressedData = buffer.subarray(dataStart, dataEnd);
      const data =
        compressionMethod === 8
          ? inflateRawSync(compressedData)
          : Buffer.from(compressedData);

      entries.push({ fileName, data });
      offset = dataEnd;
    }

    return entries;
  }

  private parseSharedStrings(data: Buffer | undefined): string[] {
    if (!data) {
      return [];
    }

    const xml = data.toString('utf8');
    const matches = Array.from(xml.matchAll(/<si[\s\S]*?<\/si>/g));

    return matches.map((match) => this.extractXmlText(match[0] ?? ''));
  }

  private parseWorksheet(
    xml: string,
    sharedStrings: string[],
    sheetNumber: number,
  ): ParsedTable | null {
    const rowMatches = Array.from(xml.matchAll(/<row[^>]*>[\s\S]*?<\/row>/g));
    const rows = rowMatches
      .map((match) => this.parseWorksheetRow(match[0] ?? '', sharedStrings))
      .filter((row) => row.some((value) => value.length > 0));
    const headers =
      rows[0]?.map((value, index) => value || `Column ${index + 1}`) ?? [];

    if (headers.length === 0 || rows.length < 2) {
      return null;
    }

    const records = rows.slice(1).map((row) => this.toRecord(headers, row));
    const title = `Sheet ${sheetNumber}`;

    return {
      title,
      columns: headers,
      rows: records,
      textRepresentation: this.createTableText(title, headers, records),
    };
  }

  private parseWorksheetRow(rowXml: string, sharedStrings: string[]): string[] {
    return Array.from(rowXml.matchAll(/<c\b[^>]*>[\s\S]*?<\/c>/g)).map(
      (match) => this.parseWorksheetCell(match[0] ?? '', sharedStrings),
    );
  }

  private parseWorksheetCell(cellXml: string, sharedStrings: string[]): string {
    const valueMatch = new RegExp(/<v[^>]*>([\s\S]*?)<\/v>/).exec(cellXml);
    const inlineMatch = new RegExp(/<t[^>]*>([\s\S]*?)<\/t>/).exec(cellXml);
    const typeMatch = new RegExp(/\bt="([^"]+)"/).exec(cellXml);
    const value = this.decodeXml(valueMatch?.[1] ?? inlineMatch?.[1] ?? '');

    if (typeMatch?.[1] === 's') {
      const sharedStringIndex = Number.parseInt(value, 10);

      return sharedStrings[sharedStringIndex] ?? '';
    }

    return value;
  }

  private extractXmlText(xml: string): string {
    return Array.from(xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g))
      .map((match) => this.decodeXml(match[1] ?? ''))
      .join('');
  }

  private decodeXml(value: string): string {
    return value
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&apos;', "'")
      .trim();
  }

  private toRecord(headers: string[], row: string[]): Record<string, string> {
    return headers.reduce<Record<string, string>>((record, header, index) => {
      record[header] = row[index] ?? '';
      return record;
    }, {});
  }

  private createTableText(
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

  private isHeadingLine(line: string): boolean {
    if (!line) {
      return false;
    }

    if (/^#{1,6}\s+\S/.test(line)) {
      return true;
    }

    return (
      line.length <= 120 &&
      /^(section|chapter|article|\d+(\.\d+)*)\b/i.test(line)
    );
  }

  private cleanHeading(line: string): string {
    return line
      .replace(/^#{1,6}\s+/, '')
      .trim()
      .slice(0, 255);
  }

  private detectContentType(text: string): ChunkContentType {
    const trimmedText = text.trim();

    if (
      /```|^\s*(import|export|function|class|const|let|var)\b/m.test(
        trimmedText,
      )
    ) {
      return 'code';
    }

    if (/^(\s*[-*]|\s*\d+\.)\s+/m.test(trimmedText)) {
      return 'list';
    }

    if (this.isHeadingLine(trimmedText) && !trimmedText.includes('\n')) {
      return 'heading';
    }

    return 'paragraph';
  }
}
