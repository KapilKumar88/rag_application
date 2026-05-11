import { Injectable } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

import {
  createImageText,
  createParsedDocument,
  detectImageMimeTypeFromBuffer,
  hashBuffer,
} from '../../../../common/helpers/document-parser.helpers';
import { createParsedTableFromRows } from '../../../../common/helpers/table-parser.helpers';
import { OcrService } from '../../../../services/ocr/ocr.service';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
  ParsedImage,
  ParsedTable,
} from '../../../../types/document-parser.types';
import type { TableArray } from 'pdf-parse';

type PdfEmbeddedImage = {
  data?: Uint8Array;
  name?: string;
  width?: number;
  height?: number;
};

@Injectable()
export class PdfParseService implements DocumentFileParser {
  constructor(private readonly ocrService: OcrService) {}

  canParse(extension: string): boolean {
    return extension === '.pdf';
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const [text, images, tables] = await Promise.all([
      this.extractText(input.buffer),
      this.extractImages(input.buffer),
      this.extractTables(input.buffer),
    ]);

    return createParsedDocument({
      text,
      images,
      tables,
    });
  }

  private async extractText(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  private async extractImages(buffer: Buffer): Promise<ParsedImage[]> {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getImage({
        imageThreshold: 0,
        imageDataUrl: false,
        imageBuffer: true,
      });
      let imageIndex = 0;
      const images: ParsedImage[] = [];

      for (const page of result.pages) {
        for (const image of page.images as PdfEmbeddedImage[]) {
          imageIndex += 1;

          const imageBuffer = image.data ? Buffer.from(image.data) : undefined;
          const mimeType = imageBuffer
            ? detectImageMimeTypeFromBuffer(imageBuffer)
            : undefined;
          const fileName = image.name ?? `pdf-image-${imageIndex}`;
          const ocrResult = imageBuffer
            ? await this.ocrService.tryExtractText({
                buffer: imageBuffer,
                mimeType: mimeType ?? 'application/octet-stream',
                source: 'pdf_embedded_image',
                fileName,
                pageNumber: page.pageNumber,
              })
            : undefined;

          const imageWithoutText: Omit<ParsedImage, 'textRepresentation'> = {
            source: 'pdf',
            index: imageIndex,
            fileName,
            mimeType,
            width: image.width,
            height: image.height,
            pageNumber: page.pageNumber,
            byteLength: imageBuffer?.length,
            contentHash: imageBuffer ? hashBuffer(imageBuffer) : undefined,
          };

          images.push({
            ...imageWithoutText,
            textRepresentation: createImageText(
              imageWithoutText,
              ocrResult?.text,
            ),
          });
        }
      }

      return images;
    } finally {
      await parser.destroy();
    }
  }

  private async extractTables(buffer: Buffer): Promise<ParsedTable[]> {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getTable();
      const tables: ParsedTable[] = [];

      for (const page of result.pages) {
        page.tables.forEach((table, tableIndex) => {
          const parsedTable = this.parsePdfTable(
            table,
            `Page ${page.num} Table ${tableIndex + 1}`,
            page.num,
          );

          if (parsedTable) {
            tables.push(parsedTable);
          }
        });
      }

      return tables;
    } finally {
      await parser.destroy();
    }
  }

  private parsePdfTable(
    table: TableArray,
    title: string,
    pageNumber: number,
  ): ParsedTable | null {
    return createParsedTableFromRows(title, table, {
      pageNumber,
      firstRowIsHeader: false,
    });
  }
}
