import { Injectable } from '@nestjs/common';
import mammoth from 'mammoth';

import {
  createImageText,
  createParsedDocument,
  detectImageDimensions,
  hashBuffer,
} from '../../../../common/helpers/document-parser.helpers';
import {
  createParsedTableFromRows,
  decodeHtmlText,
} from '../../../../common/helpers/table-parser.helpers';
import { OcrService } from '../../../../services/ocr/ocr.service';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
  ParsedImage,
  ParsedTable,
} from '../../../../types/document-parser.types';

type MammothImage = {
  contentType: string;
  altText?: string;
  readAsBuffer: () => Promise<Buffer>;
};

type DocxHtmlArtifacts = {
  images: ParsedImage[];
  tables: ParsedTable[];
};

@Injectable()
export class DocxParseService implements DocumentFileParser {
  constructor(private readonly ocrService: OcrService) {}

  canParse(extension: string): boolean {
    return extension === '.docx';
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const [text, artifacts] = await Promise.all([
      this.extractText(input.buffer),
      this.extractHtmlArtifacts(input.buffer),
    ]);

    return createParsedDocument({
      text,
      images: artifacts.images,
      tables: artifacts.tables,
    });
  }

  private async extractText(buffer: Buffer): Promise<string> {
    const result = await mammoth.extractRawText({ buffer });

    return result.value;
  }

  private async extractHtmlArtifacts(
    buffer: Buffer,
  ): Promise<DocxHtmlArtifacts> {
    const images: ParsedImage[] = [];
    const result = await mammoth.convertToHtml(
      { buffer },
      {
        convertImage: mammoth.images.imgElement(async (image: MammothImage) => {
          await this.collectImage(images, image);

          return {
            src: '',
          };
        }),
      },
    );

    return {
      images,
      tables: this.extractTablesFromHtml(result.value),
    };
  }

  private async collectImage(
    images: ParsedImage[],
    image: MammothImage,
  ): Promise<void> {
    const imageBuffer = await image.readAsBuffer();
    const dimensions = detectImageDimensions(imageBuffer);
    const imageIndex = images.length + 1;
    const ocrResult = await this.ocrService.tryExtractText({
      buffer: imageBuffer,
      mimeType: image.contentType,
      source: 'docx_embedded_image',
      fileName: `docx-image-${imageIndex}`,
    });

    const imageWithoutText: Omit<ParsedImage, 'textRepresentation'> = {
      source: 'docx',
      index: imageIndex,
      mimeType: image.contentType,
      width: dimensions.width,
      height: dimensions.height,
      altText: image.altText,
      byteLength: imageBuffer.length,
      contentHash: hashBuffer(imageBuffer),
    };

    images.push({
      ...imageWithoutText,
      textRepresentation: createImageText(imageWithoutText, ocrResult.text),
    });
  }

  private extractTablesFromHtml(html: string): ParsedTable[] {
    const tableMatches = Array.from(
      html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi),
    );

    return tableMatches
      .map((match, index) =>
        this.parseHtmlTable(match[0] ?? '', `DOCX Table ${index + 1}`),
      )
      .filter((table): table is ParsedTable => Boolean(table));
  }

  private parseHtmlTable(html: string, title: string): ParsedTable | null {
    const rows = Array.from(html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)).map(
      (match) => this.parseHtmlTableRow(match[0] ?? ''),
    );

    return createParsedTableFromRows(title, rows, {
      firstRowIsHeader: true,
    });
  }

  private parseHtmlTableRow(html: string): string[] {
    return Array.from(html.matchAll(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi)).map(
      (match) => this.cleanHtmlCell(match[0] ?? ''),
    );
  }

  private cleanHtmlCell(html: string): string {
    const withoutTags = html.replace(/<[^>]+>/g, ' ');

    return decodeHtmlText(withoutTags);
  }
}
