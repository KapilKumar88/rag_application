import type { ChunkContentType } from './rag.types';

export type ParsedImageSource = 'file' | 'pdf' | 'markdown' | 'docx';

export type ParsedImage = {
  source: ParsedImageSource;
  index: number;
  fileName?: string;
  mimeType?: string;
  extension?: string;
  width?: number;
  height?: number;
  pageNumber?: number;
  altText?: string;
  reference?: string;
  byteLength?: number;
  contentHash?: string;
  textRepresentation: string;
};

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
  image?: ParsedImage;
};

export type ParsedDocument = {
  text: string;
  sections: ParsedDocumentSection[];
  tables: ParsedTable[];
  images: ParsedImage[];
};

export type DocumentParseInput = {
  buffer: Buffer;
  storagePath: string;
  extension: string;
};

export interface DocumentFileParser {
  canParse(extension: string): boolean;
  parse(input: DocumentParseInput): Promise<ParsedDocument>;
}
