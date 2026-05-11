import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { readFile } from 'node:fs/promises';

import { CsvParseService } from './csv-parse.service';
import { DocxParseService } from './docx-parse.service';
import { ImageParseService } from './image-parse.service';
import { MdParseService } from './md-parse.service';
import { PdfParseService } from './pdf-parse.service';
import { TextParseService } from './text-parse.service';
import { XlsxParseService } from './xlsx-parse.service';

import type {
  DocumentFileParser,
  ParsedDocument,
} from '../../../../types/document-parser.types';

@Injectable()
export class DocumentParserService {
  private readonly parsers: DocumentFileParser[];

  constructor(
    pdfParseService: PdfParseService,
    docxParseService: DocxParseService,
    mdParseService: MdParseService,
    textParseService: TextParseService,
    csvParseService: CsvParseService,
    xlsxParseService: XlsxParseService,
    imageParseService: ImageParseService,
  ) {
    this.parsers = [
      pdfParseService,
      docxParseService,
      mdParseService,
      textParseService,
      csvParseService,
      xlsxParseService,
      imageParseService,
    ];
  }

  async parse(params: {
    storagePath: string;
    extension: string;
  }): Promise<ParsedDocument> {
    const extension = params.extension.toLowerCase();
    const parser = this.getParser(extension);
    const buffer = await readFile(params.storagePath);
    const parsedDocument = await parser.parse({
      buffer,
      storagePath: params.storagePath,
      extension,
    });

    if (!this.hasExtractableContent(parsedDocument)) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document does not contain extractable text or image metadata',
        data: null,
      });
    }

    return parsedDocument;
  }

  private getParser(extension: string): DocumentFileParser {
    const parser = this.parsers.find((candidate) =>
      candidate.canParse(extension),
    );

    if (!parser) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document file type is not supported',
        data: null,
      });
    }

    return parser;
  }

  private hasExtractableContent(document: ParsedDocument): boolean {
    return (
      document.text.trim().length > 0 ||
      document.sections.some((section) => section.text.trim().length > 0) ||
      document.tables.length > 0 ||
      document.images.length > 0
    );
  }
}
