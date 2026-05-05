import { DocumentIngestionService } from './document-ingestion.service';

import type { Document } from '../../../../database/schemas/documents.schema';
import type { EmbeddingProvider } from '../../../../services/llm/providers/embedding-provider';
import type { VectorStoreService } from '../../../../services/vector/vector-store.service';
import type { DocumentChunkerService } from '../chunk-document/document-chunker.service';
import type { DocumentParserService } from '../parse-document/document-parser.service';
import type { DocumentsRepository } from '../documents.repository';

function createDocument(): Document {
  const now = new Date('2026-05-05T10:00:00.000Z');

  return {
    id: '9ba5273f-f982-4f28-a25e-0f3d6cf05690',
    userId: '5f88687b-6907-4ce0-8a4c-2b56301cc9b3',
    originalFileName: 'handbook.md',
    storedFileName: 'handbook.md',
    storagePath: '/tmp/uploads/handbook.md',
    mimeType: 'text/markdown',
    extension: '.md',
    sizeBytes: 120,
    status: 'processing',
    errorMessage: null,
    chunkCount: 0,
    vectorCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

describe('DocumentIngestionService', () => {
  it('stores chunk vectors with user and document isolation payload', async () => {
    const document = createDocument();
    const repository = {
      findDocumentByIdForUser: jest.fn().mockResolvedValue(document),
      replaceChunksAndMarkIndexed: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<DocumentsRepository>;
    const parser = {
      extractText: jest.fn().mockResolvedValue('first chunk\n\nsecond chunk'),
    } as unknown as jest.Mocked<DocumentParserService>;
    const chunker = {
      split: jest.fn().mockResolvedValue(['first chunk', 'second chunk']),
    } as unknown as jest.Mocked<DocumentChunkerService>;
    const vectorStore = {
      deleteDocumentVectors: jest.fn().mockResolvedValue(undefined),
      upsertDocumentVectors: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<VectorStoreService>;
    const embeddingProvider = {
      embedDocuments: jest
        .fn()
        .mockResolvedValue([
          [0.1, 0.2],
          [0.2, 0.3],
        ]),
      embedQuery: jest.fn(),
    } as unknown as jest.Mocked<EmbeddingProvider>;
    const service = new DocumentIngestionService(
      repository,
      parser,
      chunker,
      vectorStore,
      embeddingProvider,
    );

    await service.process({
      userId: document.userId,
      documentId: document.id,
    });

    expect(vectorStore.upsertDocumentVectors).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: document.userId,
        documentId: document.id,
        fileName: document.originalFileName,
        chunkIndex: 0,
      }),
      expect.objectContaining({
        userId: document.userId,
        documentId: document.id,
        fileName: document.originalFileName,
        chunkIndex: 1,
      }),
    ]);
    expect(repository.replaceChunksAndMarkIndexed).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: document.userId,
        documentId: document.id,
      }),
    );
    expect(repository.markFailed).not.toHaveBeenCalled();
  });

  it('marks a document failed when parsing or embedding fails', async () => {
    const document = createDocument();
    const repository = {
      findDocumentByIdForUser: jest.fn().mockResolvedValue(document),
      replaceChunksAndMarkIndexed: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<DocumentsRepository>;
    const parser = {
      extractText: jest.fn().mockRejectedValue(new Error('Cannot parse file')),
    } as unknown as jest.Mocked<DocumentParserService>;
    const chunker = {
      split: jest.fn(),
    } as unknown as jest.Mocked<DocumentChunkerService>;
    const vectorStore = {
      deleteDocumentVectors: jest.fn().mockResolvedValue(undefined),
      upsertDocumentVectors: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<VectorStoreService>;
    const embeddingProvider = {
      embedDocuments: jest.fn(),
      embedQuery: jest.fn(),
    } as unknown as jest.Mocked<EmbeddingProvider>;
    const service = new DocumentIngestionService(
      repository,
      parser,
      chunker,
      vectorStore,
      embeddingProvider,
    );

    await service.process({
      userId: document.userId,
      documentId: document.id,
    });

    expect(repository.markFailed).toHaveBeenCalledWith({
      userId: document.userId,
      documentId: document.id,
      errorMessage: 'Cannot parse file',
    });
    expect(vectorStore.upsertDocumentVectors).not.toHaveBeenCalled();
  });
});
