import { HybridRetrieverService } from './hybrid-retriever.service';

import type ragConfig from '../../../config/rag.config';
import type { ConfigType } from '@nestjs/config';
import type { DenseRetrieverService } from './dense-retriever.service';
import type { RagChunkRecord, RagRepository } from './rag.repository';
import type { SparseRetrieverService } from './sparse-retriever.service';
import type { ChunkContentType } from '../../../types/rag.types';
import type { VectorSearchResult } from '../../../services/vector/vector-store.service';

type MockedDenseRetriever = Pick<DenseRetrieverService, 'search'>;
type MockedSparseRetriever = Pick<SparseRetrieverService, 'search'>;
type MockedRagRepository = Pick<RagRepository, 'findChunksByIdsForUser'>;

const userId = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';

function createConfig(): ConfigType<typeof ragConfig> {
  return {
    RAG_EMBEDDING_PROVIDER: 'openai',
    HUGGINGFACE_EMBEDDING_MODEL: '',
    OLLAMA_EMBEDDING_MODEL: '',
    OPENAI_EMBEDDING_MODEL: 'text-embedding-3-large',
    RAG_DISTANCE_METRIC: 'cosine',
    RAG_SEARCH_MODE: 'hybrid',
    RAG_INITIAL_TOP_K: 10,
    RAG_RETRIEVAL_CONCURRENCY: 3,
    RAG_RERANK_TOP_K: 10,
    RAG_FINAL_CONTEXT_MIN: 1,
    RAG_FINAL_CONTEXT_MAX: 5,
    RAG_DENSE_WEIGHT: 0.6,
    RAG_SPARSE_WEIGHT: 0.4,
    RAG_RRF_K: 60,
    RAG_RERANKER_PROVIDER: 'local',
    RAG_CHUNK_SIZE: 800,
    RAG_CHUNK_OVERLAP: 120,
    RAG_PARENT_CHUNK_SIZE: 1600,
    RAG_CHILD_CHUNK_SIZE: 450,
    RAG_CONTEXT_TOKEN_BUDGET: 12000,
  } as ConfigType<typeof ragConfig>;
}

function createChunkRecord(params: {
  id: string;
  content?: string;
  contentType?: ChunkContentType;
  sparseScore?: number;
}): RagChunkRecord {
  return {
    id: params.id,
    documentId,
    userId,
    chunkIndex: 0,
    content: params.content ?? `Content for ${params.id}`,
    tokenCount: 20,
    pageNumber: null,
    sectionTitle: null,
    parentSectionId: null,
    previousChunkId: null,
    nextChunkId: null,
    contentType: params.contentType ?? 'paragraph',
    language: null,
    fileName: 'handbook.pdf',
    fileType: '.pdf',
    documentType: null,
    embeddingModel: 'text-embedding-3-large',
    embeddingDimensions: 3072,
    sparseText: null,
    createdAt: new Date('2026-05-13T00:00:00.000Z'),
    sparseScore: params.sparseScore,
  };
}

function createDenseMatch(chunkId: string, score: number): VectorSearchResult {
  return {
    userId,
    documentId,
    chunkId,
    fileName: 'handbook.pdf',
    fileType: '.pdf',
    chunkIndex: 0,
    contentType: 'paragraph',
    embeddingModel: 'text-embedding-3-large',
    embeddingDimensions: 3072,
    score,
  };
}

function createService(params: {
  denseMatches: VectorSearchResult[];
  denseRows: RagChunkRecord[];
  sparseRows: RagChunkRecord[];
}) {
  const denseRetriever: jest.Mocked<MockedDenseRetriever> = {
    search: jest.fn().mockResolvedValue({
      matches: params.denseMatches,
      embeddingModel: 'text-embedding-3-large',
    }),
  };
  const sparseRetriever: jest.Mocked<MockedSparseRetriever> = {
    search: jest.fn().mockResolvedValue(params.sparseRows),
  };
  const ragRepository: jest.Mocked<MockedRagRepository> = {
    findChunksByIdsForUser: jest.fn().mockResolvedValue(params.denseRows),
  };
  const service = new HybridRetrieverService(
    denseRetriever as unknown as DenseRetrieverService,
    sparseRetriever as unknown as SparseRetrieverService,
    ragRepository as unknown as RagRepository,
    createConfig(),
  );

  return {
    denseRetriever,
    ragRepository,
    service,
    sparseRetriever,
  };
}

describe('HybridRetrieverService', () => {
  it('uses weighted reciprocal rank fusion instead of raw sparse score scale', async () => {
    const { service } = createService({
      denseMatches: [
        createDenseMatch('dense-favored', 0.9),
        createDenseMatch('sparse-favored', 0.1),
      ],
      denseRows: [
        createChunkRecord({ id: 'dense-favored' }),
        createChunkRecord({ id: 'sparse-favored' }),
      ],
      sparseRows: [
        createChunkRecord({ id: 'sparse-favored', sparseScore: 100 }),
        createChunkRecord({ id: 'dense-favored', sparseScore: 1 }),
      ],
    });

    const output = await service.search({
      query: 'onboarding',
      userId,
      documentIds: [documentId],
      topK: 10,
    });

    expect(output.results.map((result) => result.chunkId)).toEqual([
      'dense-favored',
      'sparse-favored',
    ]);
    expect(output.results[0]?.denseScore).toBe(0.9);
    expect(output.results[0]?.sparseScore).toBe(1);
    expect(output.results[1]?.sparseScore).toBe(100);
  });

  it('keeps dense-only and sparse-only candidates in fused results', async () => {
    const { service } = createService({
      denseMatches: [createDenseMatch('dense-only', 0.8)],
      denseRows: [createChunkRecord({ id: 'dense-only' })],
      sparseRows: [createChunkRecord({ id: 'sparse-only', sparseScore: 5 })],
    });

    const output = await service.search({
      query: 'policy',
      userId,
      documentIds: [documentId],
      topK: 10,
    });

    expect(output.results.map((result) => result.chunkId).sort()).toEqual([
      'dense-only',
      'sparse-only',
    ]);
    expect(
      output.results.find((result) => result.chunkId === 'dense-only')
        ?.denseScore,
    ).toBe(0.8);
    expect(
      output.results.find((result) => result.chunkId === 'sparse-only')
        ?.sparseScore,
    ).toBe(5);
  });
});
