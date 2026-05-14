import { QdrantClient } from '@qdrant/js-client-rest';

import { VectorStoreService, type VectorPoint } from './vector-store.service';

import type vectorConfig from '../../config/vector.config';
import type { ConfigType } from '@nestjs/config';

type MockQdrantClient = {
  collectionExists: jest.Mock;
  createCollection: jest.Mock;
  getCollection: jest.Mock;
  createPayloadIndex: jest.Mock;
  upsert: jest.Mock;
};

const mockQdrantClient: MockQdrantClient = {
  collectionExists: jest.fn(),
  createCollection: jest.fn(),
  getCollection: jest.fn(),
  createPayloadIndex: jest.fn(),
  upsert: jest.fn(),
};

jest.mock('@qdrant/js-client-rest', () => ({
  QdrantClient: jest.fn(() => mockQdrantClient),
}));

function createConfig(): ConfigType<typeof vectorConfig> {
  return {
    QDRANT_URL: 'http://127.0.0.1:6333',
    QDRANT_API_KEY: undefined,
    QDRANT_COLLECTION: 'rag_document_chunks',
    QDRANT_VECTOR_SIZE: 3,
  };
}

function createPoint(): VectorPoint {
  return {
    id: 'point-1',
    userId: '11111111-1111-4111-8111-111111111111',
    documentId: '22222222-2222-4222-8222-222222222222',
    chunkId: '33333333-3333-4333-8333-333333333333',
    fileName: 'handbook.pdf',
    fileType: '.pdf',
    chunkIndex: 0,
    contentType: 'paragraph',
    embeddingModel: 'text-embedding-3-large',
    embeddingDimensions: 3,
    vector: [0.1, 0.2, 0.3],
  };
}

describe('VectorStoreService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a missing collection and required payload indexes before upsert', async () => {
    mockQdrantClient.collectionExists.mockResolvedValue({ exists: false });
    mockQdrantClient.createCollection.mockResolvedValue({
      status: 'completed',
    });
    mockQdrantClient.getCollection.mockResolvedValue({ payload_schema: {} });
    mockQdrantClient.createPayloadIndex.mockResolvedValue({
      status: 'completed',
    });
    mockQdrantClient.upsert.mockResolvedValue({ status: 'completed' });

    const service = new VectorStoreService(createConfig());

    await service.upsertDocumentVectors([createPoint()]);

    expect(QdrantClient).toHaveBeenCalledWith({
      url: 'http://127.0.0.1:6333',
      apiKey: undefined,
    });
    expect(mockQdrantClient.createCollection).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        vectors: {
          size: 3,
          distance: 'Cosine',
        },
      },
    );
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledTimes(4);
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'userId',
        field_schema: 'keyword',
      },
    );
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'documentId',
        field_schema: 'keyword',
      },
    );
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'contentType',
        field_schema: 'keyword',
      },
    );
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'embeddingModel',
        field_schema: 'keyword',
      },
    );
    expect(mockQdrantClient.upsert).toHaveBeenCalledTimes(1);
  });

  it('skips existing payload indexes on existing collections', async () => {
    mockQdrantClient.collectionExists.mockResolvedValue({ exists: true });
    mockQdrantClient.getCollection.mockResolvedValue({
      payload_schema: {
        userId: { data_type: 'keyword', points: 1 },
        documentId: { data_type: 'keyword', points: 1 },
      },
    });
    mockQdrantClient.createPayloadIndex.mockResolvedValue({
      status: 'completed',
    });
    mockQdrantClient.upsert.mockResolvedValue({ status: 'completed' });

    const service = new VectorStoreService(createConfig());

    await service.upsertDocumentVectors([createPoint()]);

    expect(mockQdrantClient.createCollection).not.toHaveBeenCalled();
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledTimes(2);
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'contentType',
        field_schema: 'keyword',
      },
    );
    expect(mockQdrantClient.createPayloadIndex).toHaveBeenCalledWith(
      'rag_document_chunks',
      {
        wait: true,
        field_name: 'embeddingModel',
        field_schema: 'keyword',
      },
    );
  });
});
