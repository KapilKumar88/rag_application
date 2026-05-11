import { Injectable } from '@nestjs/common';
import { basename } from 'node:path';

import {
  createImageText,
  createParsedDocument,
  detectImageDimensions,
  detectImageMimeType,
  hashBuffer,
} from '../../../../common/helpers/document-parser.helpers';
import { OcrService } from '../../../../services/ocr/ocr.service';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
  ParsedImage,
} from '../../../../types/document-parser.types';

@Injectable()
export class ImageParseService implements DocumentFileParser {
  constructor(private readonly ocrService: OcrService) {}

  canParse(extension: string): boolean {
    return ['.png', '.jpg', '.jpeg'].includes(extension);
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const dimensions = detectImageDimensions(input.buffer);
    const mimeType = detectImageMimeType(input.extension);
    const fileName = basename(input.storagePath);
    const ocrResult = await this.ocrService.extractText({
      buffer: input.buffer,
      mimeType,
      source: 'image',
      fileName,
    });
    const imageWithoutText: Omit<ParsedImage, 'textRepresentation'> = {
      source: 'file',
      index: 1,
      fileName,
      mimeType,
      extension: input.extension,
      width: dimensions.width,
      height: dimensions.height,
      byteLength: input.buffer.length,
      contentHash: hashBuffer(input.buffer),
    };
    const image = {
      ...imageWithoutText,
      textRepresentation: createImageText(imageWithoutText, ocrResult.text),
    };

    return createParsedDocument({
      text: image.textRepresentation,
      sections: [],
      images: [image],
    });
  }
}
