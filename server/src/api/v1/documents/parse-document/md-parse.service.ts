import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, relative, resolve } from 'node:path';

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
  ParsedTable,
} from '../../../../types/document-parser.types';
import {
  createTableText,
  toRecord,
} from '../../../../common/helpers/table-parser.helpers';

type MarkdownImageMatch = {
  altText?: string;
  reference: string;
};

type MarkdownImageData = {
  buffer?: Buffer;
  mimeType?: string;
  extension?: string;
};

@Injectable()
export class MdParseService implements DocumentFileParser {
  constructor(private readonly ocrService: OcrService) {}

  canParse(extension: string): boolean {
    return extension === '.md';
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    const text = input.buffer.toString('utf8');
    const tables = this.extractMarkdownTables(text);
    const images = await this.extractImages(text, input.storagePath);

    return createParsedDocument({
      text,
      tables,
      images,
    });
  }

  private async extractImages(
    text: string,
    storagePath: string,
  ): Promise<ParsedImage[]> {
    const referenceDefinitions = this.extractReferenceDefinitions(text);
    const matches = this.extractImageMatches(text, referenceDefinitions);

    return Promise.all(
      matches.map(async (match, index) => {
        const imageData = await this.resolveImageData(
          storagePath,
          match.reference,
        );
        const dimensions = imageData.buffer
          ? detectImageDimensions(imageData.buffer)
          : { width: undefined, height: undefined };
        const ocrResult =
          imageData.buffer && imageData.mimeType
            ? await this.ocrService.tryExtractText({
                buffer: imageData.buffer,
                mimeType: imageData.mimeType,
                source: 'markdown_referenced_image',
                fileName: match.reference,
              })
            : undefined;
        const imageWithoutText: Omit<ParsedImage, 'textRepresentation'> = {
          source: 'markdown',
          index: index + 1,
          altText: match.altText,
          reference: match.reference,
          mimeType: imageData.mimeType,
          extension: imageData.extension,
          width: dimensions.width,
          height: dimensions.height,
          byteLength: imageData.buffer?.length,
          contentHash: imageData.buffer
            ? hashBuffer(imageData.buffer)
            : undefined,
        };

        return {
          ...imageWithoutText,
          textRepresentation: createImageText(
            imageWithoutText,
            ocrResult?.text,
          ),
        };
      }),
    );
  }

  private extractImageMatches(
    text: string,
    referenceDefinitions: Map<string, string>,
  ): MarkdownImageMatch[] {
    const inlineImagePattern = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    const referenceImagePattern = /!\[([^\]]*)\]\[([^\]]+)\]/g;
    const inlineMatches: MarkdownImageMatch[] = Array.from(
      text.matchAll(inlineImagePattern),
    ).map((match) => ({
      altText: match[1]?.trim() || undefined,
      reference: match[2]?.trim() ?? '',
    }));
    const referenceMatches: MarkdownImageMatch[] = [];

    for (const match of text.matchAll(referenceImagePattern)) {
      const referenceId = match[2]?.trim().toLowerCase() ?? '';
      const reference = referenceDefinitions.get(referenceId);

      if (!reference) {
        continue;
      }

      referenceMatches.push({
        altText: match[1]?.trim() || undefined,
        reference,
      });
    }

    return [...inlineMatches, ...referenceMatches].filter(
      (match) => match.reference.length > 0,
    );
  }

  private extractReferenceDefinitions(text: string): Map<string, string> {
    const definitions = new Map<string, string>();
    const definitionPattern = /^\s*\[([^\]]+)\]:\s*<?([^>\s]+)>?/gm;

    for (const match of text.matchAll(definitionPattern)) {
      const key = match[1]?.trim().toLowerCase();
      const value = match[2]?.trim();

      if (key && value) {
        definitions.set(key, value);
      }
    }

    return definitions;
  }

  private async resolveImageData(
    markdownPath: string,
    reference: string,
  ): Promise<MarkdownImageData> {
    const dataUriImage = this.decodeDataUriImage(reference);

    if (dataUriImage.buffer) {
      return dataUriImage;
    }

    const extension = extname(reference).toLowerCase();

    if (!this.isSupportedImageExtension(extension)) {
      return {};
    }

    const buffer = await this.readLocalReferencedImage(markdownPath, reference);

    if (!buffer) {
      return {
        extension,
        mimeType: detectImageMimeType(extension),
      };
    }

    return {
      buffer,
      extension,
      mimeType: detectImageMimeType(extension),
    };
  }

  private decodeDataUriImage(reference: string): MarkdownImageData {
    const dataUriMatch = /^data:(image\/(?:png|jpe?g));base64,(.+)$/i.exec(
      reference,
    );

    if (!dataUriMatch) {
      return {};
    }

    const mimeType = dataUriMatch[1]?.toLowerCase();
    const base64Content = dataUriMatch[2];

    if (!mimeType || !base64Content) {
      return {};
    }

    return {
      buffer: Buffer.from(base64Content, 'base64'),
      mimeType,
      extension: mimeType === 'image/png' ? '.png' : '.jpg',
    };
  }

  private async readLocalReferencedImage(
    markdownPath: string,
    reference: string,
  ): Promise<Buffer | undefined> {
    if (URL.canParse(reference) || reference.startsWith('#')) {
      return undefined;
    }

    const extension = extname(reference).toLowerCase();

    if (!this.isSupportedImageExtension(extension)) {
      return undefined;
    }

    const markdownDirectory = dirname(markdownPath);
    const resolvedPath = isAbsolute(reference)
      ? reference
      : resolve(markdownDirectory, reference);
    const relativePath = relative(markdownDirectory, resolvedPath);

    if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
      return undefined;
    }

    try {
      return await readFile(resolvedPath);
    } catch {
      return undefined;
    }
  }

  private isSupportedImageExtension(extension: string): boolean {
    return ['.png', '.jpg', '.jpeg'].includes(extension);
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
        .map((line) => toRecord(headers, this.parseMarkdownTableLine(line)));
      const title = `Markdown Table ${index + 1}`;

      return [
        {
          title,
          columns: headers,
          rows: records,
          textRepresentation: createTableText(title, headers, records),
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
}
