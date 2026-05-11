import { createHash } from 'node:crypto';

import type {
  ParsedDocument,
  ParsedDocumentSection,
  ParsedImage,
  ParsedTable,
} from '../../types/document-parser.types';
import type { ChunkContentType } from '../../types/rag.types';

export function createParsedDocument(params: {
  text: string;
  sections?: ParsedDocumentSection[];
  tables?: ParsedTable[];
  images?: ParsedImage[];
}): ParsedDocument {
  const imageSections = (params.images ?? []).map((image) => ({
    title: `Image ${image.index}`,
    text: image.textRepresentation,
    pageNumber: image.pageNumber,
    contentType: 'image_ocr' as const,
    image,
  }));
  const sections =
    params.sections !== undefined
      ? [...params.sections, ...imageSections]
      : [...createSections(params.text, params.tables ?? []), ...imageSections];
  const normalizedText = sections
    .map((section) => section.text)
    .filter((text) => text.trim().length > 0)
    .join('\n\n');

  return {
    text: normalizedText,
    sections,
    tables: params.tables ?? [],
    images: params.images ?? [],
  };
}

export function createSections(
  text: string,
  tables: ParsedTable[] = [],
): ParsedDocumentSection[] {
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
      contentType: detectContentType(sectionText),
    });
    buffer = [];
  };

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (isHeadingLine(trimmedLine)) {
      flush();
      currentTitle = cleanHeading(trimmedLine);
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

  if (sections.length === 0 && text.trim()) {
    return [
      {
        text,
        contentType: detectContentType(text),
      },
    ];
  }

  return sections;
}

export function createImageText(
  image: Omit<ParsedImage, 'textRepresentation'>,
  ocrText?: string,
): string {
  if (ocrText?.trim()) {
    return ocrText.trim();
  }

  const details = [
    image.mimeType ? `mime type ${image.mimeType}` : undefined,
    image.width && image.height
      ? `dimensions ${image.width}x${image.height}`
      : undefined,
    image.byteLength ? `size ${image.byteLength} bytes` : undefined,
    image.pageNumber ? `page ${image.pageNumber}` : undefined,
    image.altText ? `alt text: ${image.altText}` : undefined,
    image.reference ? `reference: ${image.reference}` : undefined,
  ].filter((value): value is string => Boolean(value));

  return `Image ${image.index}: no OCR text detected; metadata only. ${details.join('; ')}`.trim();
}

export function hashBuffer(buffer: Buffer | Uint8Array): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export function detectImageMimeType(extension: string): string {
  if (extension === '.png') {
    return 'image/png';
  }

  return 'image/jpeg';
}

export function detectImageMimeTypeFromBuffer(buffer: Buffer): string {
  const pngSignature = '89504e470d0a1a0a';

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).toString('hex') === pngSignature
  ) {
    return 'image/png';
  }

  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    return 'image/jpeg';
  }

  return 'application/octet-stream';
}

export function detectImageDimensions(buffer: Buffer): {
  width?: number;
  height?: number;
} {
  const pngDimensions = detectPngDimensions(buffer);

  if (pngDimensions.width && pngDimensions.height) {
    return pngDimensions;
  }

  return detectJpegDimensions(buffer);
}

function detectPngDimensions(buffer: Buffer): {
  width?: number;
  height?: number;
} {
  const pngSignature = '89504e470d0a1a0a';

  if (
    buffer.length < 24 ||
    buffer.subarray(0, 8).toString('hex') !== pngSignature
  ) {
    return {};
  }

  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function detectJpegDimensions(buffer: Buffer): {
  width?: number;
  height?: number;
} {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return {};
  }

  let offset = 2;

  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = buffer[offset + 1];
    const segmentLength = buffer.readUInt16BE(offset + 2);

    if (isJpegStartOfFrame(marker)) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }

    if (segmentLength < 2) {
      return {};
    }

    offset += 2 + segmentLength;
  }

  return {};
}

function isJpegStartOfFrame(marker: number | undefined): boolean {
  return (
    marker !== undefined &&
    marker >= 0xc0 &&
    marker <= 0xcf &&
    ![0xc4, 0xc8, 0xcc].includes(marker)
  );
}

function isHeadingLine(line: string): boolean {
  if (!line) {
    return false;
  }

  if (/^#{1,6}\s+\S/.test(line)) {
    return true;
  }

  return (
    line.length <= 120 && /^(section|chapter|article|\d+(\.\d+)*)\b/i.test(line)
  );
}

function cleanHeading(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .trim()
    .slice(0, 255);
}

function detectContentType(text: string): ChunkContentType {
  const trimmedText = text.trim();

  if (
    /```|^\s*(import|export|function|class|const|let|var)\b/m.test(trimmedText)
  ) {
    return 'code';
  }

  if (/^(\s*[-*]|\s*\d+\.)\s+/m.test(trimmedText)) {
    return 'list';
  }

  if (isHeadingLine(trimmedText) && !trimmedText.includes('\n')) {
    return 'heading';
  }

  return 'paragraph';
}
