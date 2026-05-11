import { Logger } from '@nestjs/common';

import { DocumentIngestionService } from './document-ingestion.service';

import type { Document } from '../../../../database/schemas/documents.schema';
import type { EmbeddingService } from '../../../../services/llm/embedding.service';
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
    tableCount: 0,
    embeddingModel: null,
    embeddingDimensions: null,
    chunkingStrategy: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe('DocumentIngestionService', () => {
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
  });

  it('stores chunk vectors with user and document isolation payload', async () => {
    const document = createDocument();
    const repository = {
      findDocumentByIdForUser: jest.fn().mockResolvedValue(document),
      replaceChunksAndMarkIndexed: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<DocumentsRepository>;
    const parser = {
      parse: jest.fn().mockResolvedValue({
        text: 'first chunk\n\nsecond chunk',
        sections: [
          {
            text: 'first chunk',
            contentType: 'paragraph',
          },
          {
            text: 'second chunk',
            contentType: 'paragraph',
          },
        ],
        tables: [],
        images: [],
      }),
    } as unknown as jest.Mocked<DocumentParserService>;
    const chunker = {
      chunkParsedDocument: jest.fn().mockResolvedValue({
        parentSections: [
          { content: 'first chunk', tokenCount: 3 },
          { content: 'second chunk', tokenCount: 3 },
        ],
        childChunks: [
          {
            content: 'first chunk',
            tokenCount: 3,
            parentSectionIndex: 0,
            nextChunkIndex: 1,
            contentType: 'paragraph',
            sparseText: 'first chunk',
          },
          {
            content: 'second chunk',
            tokenCount: 3,
            parentSectionIndex: 1,
            previousChunkIndex: 0,
            contentType: 'paragraph',
            sparseText: 'second chunk',
          },
        ],
        tables: [],
      }),
    } as unknown as jest.Mocked<DocumentChunkerService>;
    const vectorStore = {
      deleteDocumentVectors: jest.fn().mockResolvedValue(undefined),
      upsertDocumentVectors: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<VectorStoreService>;
    const embeddingService = {
      embedDocuments: jest.fn().mockResolvedValue({
        vectors: [
          [0.1, 0.2],
          [0.2, 0.3],
        ],
        model: 'text-embedding-3-large',
        dimensions: 3072,
      }),
    } as unknown as jest.Mocked<EmbeddingService>;
    const service = new DocumentIngestionService(
      repository,
      parser,
      chunker,
      vectorStore,
      embeddingService,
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
        fileType: document.extension,
        contentType: 'paragraph',
        embeddingModel: 'text-embedding-3-large',
        embeddingDimensions: 3072,
        chunkIndex: 0,
      }),
      expect.objectContaining({
        userId: document.userId,
        documentId: document.id,
        fileName: document.originalFileName,
        fileType: document.extension,
        contentType: 'paragraph',
        embeddingModel: 'text-embedding-3-large',
        embeddingDimensions: 3072,
        chunkIndex: 1,
      }),
    ]);
    expect(repository.replaceChunksAndMarkIndexed).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: document.userId,
        documentId: document.id,
        embeddingModel: 'text-embedding-3-large',
        embeddingDimensions: 3072,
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
      parse: jest.fn().mockRejectedValue(new Error('Cannot parse file')),
    } as unknown as jest.Mocked<DocumentParserService>;
    const chunker = {
      chunkParsedDocument: jest.fn(),
    } as unknown as jest.Mocked<DocumentChunkerService>;
    const vectorStore = {
      deleteDocumentVectors: jest.fn().mockResolvedValue(undefined),
      upsertDocumentVectors: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<VectorStoreService>;
    const embeddingService = {
      embedDocuments: jest.fn(),
    } as unknown as jest.Mocked<EmbeddingService>;
    const service = new DocumentIngestionService(
      repository,
      parser,
      chunker,
      vectorStore,
      embeddingService,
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
