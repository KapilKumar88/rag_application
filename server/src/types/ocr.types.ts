import type { OcrProviderName } from '../config/ocr.config';

export type OcrSource =
  | 'image'
  | 'pdf_embedded_image'
  | 'docx_embedded_image'
  | 'markdown_referenced_image';

export type OcrBoundingBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type OcrBlock = {
  text: string;
  confidence?: number;
  pageNumber?: number;
  boundingBox?: OcrBoundingBox;
};

export type OcrInput = {
  buffer: Buffer;
  mimeType: string;
  source: OcrSource;
  fileName?: string;
  pageNumber?: number;
};

export type OcrResult = {
  text: string;
  provider: OcrProviderName;
  confidence?: number;
  blocks: OcrBlock[];
};

export interface OcrProvider {
  readonly name: OcrProviderName;
  isConfigured(): boolean;
  extractText(input: OcrInput): Promise<OcrResult>;
}

export const OCR_PROVIDERS = Symbol('OCR_PROVIDERS');
