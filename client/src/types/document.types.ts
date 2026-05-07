export type DocumentStatus = "processing" | "indexed" | "failed";

export type DocumentItem = {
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

export type DocumentListQuery = {
  status?: DocumentStatus;
  search?: string;
  page?: number;
  limit?: number;
};

export type DocumentListResponse = {
  items: DocumentItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
