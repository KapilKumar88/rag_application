import type { DocumentStatus } from '../database/schemas/documents.schema';

export type DocumentResponse = {
  id: string;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  status: DocumentStatus;
  errorMessage: string | null;
  chunkCount: number;
  vectorCount: number;
  tableCount: number;
  embeddingModel: string | null;
  embeddingDimensions: number | null;
  createdAt: string;
  updatedAt: string;
};

export type DocumentListResponse = {
  items: DocumentResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
