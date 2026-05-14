import { RagPipelineRouterService } from './rag-pipeline-router.service';

import type ragConfig from '../../../../config/rag.config';
import type { ConfigType } from '@nestjs/config';
import type { AnswerGeneratorService } from '../answer-generator.service';
import type { CitationService } from '../citation.service';
import type { ConfidenceService } from '../confidence.service';
import type {
  HybridRetrievalOutput,
  HybridRetrieverService,
} from '../hybrid-retriever.service';
import type { ParentChildRetrieverService } from '../parent-child-retriever.service';
import type { QueryExpansionService } from '../query-expansion.service';
import type { QueryUnderstandingService } from '../query-understanding.service';
import type { RagLoggerService } from '../rag-logger.service';
import type { RagRepository } from '../rag.repository';
import type { RerankerService } from '../reranker.service';
import type { SourceMarkerValidatorService } from '../source-marker-validator.service';
import type {
  ChunkMetadata,
  HybridSearchInput,
  HybridSearchResult,
  QueryUnderstandingResult,
  RerankedChunk,
} from '../../../../types/rag.types';

type MockedRagRepository = Pick<
  RagRepository,
  'findIndexedDocumentsForUser' | 'findConversationDocumentIdsForUser'
>;
type MockedQueryUnderstanding = Pick<QueryUnderstandingService, 'understand'>;
type MockedQueryExpansion = Pick<QueryExpansionService, 'expand'>;
type MockedHybridRetriever = Pick<HybridRetrieverService, 'search'>;
type MockedReranker = Pick<RerankerService, 'rerank'>;
type MockedParentChildRetriever = Pick<ParentChildRetrieverService, 'enrich'>;
type MockedAnswerGenerator = Pick<AnswerGeneratorService, 'generate'>;
type MockedCitationService = Pick<CitationService, 'createCitations'>;
type MockedConfidenceService = Pick<ConfidenceService, 'calculate'>;
type MockedSourceMarkerValidator = Pick<SourceMarkerValidatorService, 'validate'>;
type MockedRagLogger = Pick<RagLoggerService, 'logRequest'>;

const userId = '11111111-1111-4111-8111-111111111111';
const documentId = '22222222-2222-4222-8222-222222222222';
const secondDocumentId = '33333333-3333-4333-8333-333333333333';

const understanding: QueryUnderstandingResult = {
  intent: 'semantic_question',
  shouldUseMultiQuery: true,
  shouldUseKeywordBoost: false,
  shouldUseTableSearch: false,
  shouldUseDocumentLevelRetrieval: false,
};

function createConfig(
  overrides: Partial<ConfigType<typeof ragConfig>> = {},
): ConfigType<typeof ragConfig> {
  return {
    RAG_EMBEDDING_PROVIDER: 'openai',
    HUGGINGFACE_EMBEDDING_MODEL: '',
    OLLAMA_EMBEDDING_MODEL: '',
    OPENAI_EMBEDDING_MODEL: 'text-embedding-3-large',
    RAG_DISTANCE_METRIC: 'cosine',
    RAG_SEARCH_MODE: 'hybrid',
    RAG_INITIAL_TOP_K: 10,
    RAG_RETRIEVAL_CONCURRENCY: 2,
    RAG_RERANK_TOP_K: 10,
    RAG_FINAL_CONTEXT_MIN: 1,
    RAG_FINAL_CONTEXT_MAX: 5,
    RAG_DENSE_WEIGHT: 0.6,
    RAG_SPARSE_WEIGHT: 0.4,
    RAG_RRF_K: 60,
    RAG_TABLE_RESULT_BOOST: 1.15,
    RAG_RERANKER_PROVIDER: 'local',
    RAG_CHUNK_SIZE: 800,
    RAG_CHUNK_OVERLAP: 120,
    RAG_PARENT_CHUNK_SIZE: 1600,
    RAG_CHILD_CHUNK_SIZE: 450,
    RAG_CONTEXT_TOKEN_BUDGET: 12000,
    ...overrides,
  } as ConfigType<typeof ragConfig>;
}

function createMetadata(
  chunkId: string,
  contentType: ChunkMetadata['contentType'] = 'paragraph',
): ChunkMetadata {
  return {
    chunkId,
    documentId,
    userId,
    fileName: 'handbook.pdf',
    fileType: '.pdf',
    contentType,
    createdAt: '2026-05-13T00:00:00.000Z',
  };
}

function createCandidate(
  query: string,
  score: number,
  contentType: ChunkMetadata['contentType'] = 'paragraph',
): HybridSearchResult {
  const chunkId = `chunk-${query}`;

  return {
    chunkId,
    documentId,
    text: `Result for ${query}`,
    metadata: createMetadata(chunkId, contentType),
    denseScore: score,
    combinedScore: score,
  };
}

function createService(
  hybridSearch: (input: HybridSearchInput) => Promise<HybridRetrievalOutput>,
  understandingOverride: Partial<QueryUnderstandingResult> = {},
  configOverrides: Partial<ConfigType<typeof ragConfig>> = {},
  documents: Array<{
    id: string;
    originalFileName: string;
    storedFileName: string;
  }> = [
    {
      id: documentId,
      originalFileName: 'handbook.pdf',
      storedFileName: 'stored-handbook.pdf',
    },
  ],
) {
  const ragRepository: jest.Mocked<MockedRagRepository> = {
    findIndexedDocumentsForUser: jest.fn().mockResolvedValue(documents),
    findConversationDocumentIdsForUser: jest.fn(),
  };
  const queryUnderstanding: jest.Mocked<MockedQueryUnderstanding> = {
    understand: jest
      .fn()
      .mockReturnValue({ ...understanding, ...understandingOverride }),
  };
  const queryExpansion: jest.Mocked<MockedQueryExpansion> = {
    expand: jest.fn().mockReturnValue(['q1', 'q2', 'q3', 'q4', 'q5']),
  };
  const hybridRetriever: jest.Mocked<MockedHybridRetriever> = {
    search: jest.fn(hybridSearch),
  };
  const reranker: jest.Mocked<MockedReranker> = {
    rerank: jest.fn(({ candidates }) =>
      candidates.map((candidate) => ({
        ...candidate,
        finalScore: candidate.combinedScore,
      })),
    ),
  };
  const parentChildRetriever: jest.Mocked<MockedParentChildRetriever> = {
    enrich: jest.fn(({ chunks }) => Promise.resolve(chunks as RerankedChunk[])),
  };
  const answerGenerator: jest.Mocked<MockedAnswerGenerator> = {
    generate: jest.fn().mockResolvedValue({
      answer: 'The answer is grounded.',
      modelUsed: 'gpt-4.1-mini',
      tokenUsage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
    }),
  };
  const citationService: jest.Mocked<MockedCitationService> = {
    createCitations: jest.fn().mockReturnValue([
      {
        documentId,
        chunkId: 'chunk-q1',
        fileName: 'handbook.pdf',
        quote: 'Result for q1',
      },
    ]),
  };
  const confidenceService: jest.Mocked<MockedConfidenceService> = {
    calculate: jest.fn().mockReturnValue({
      level: 'high',
      score: 0.9,
      reasons: ['strong context'],
    }),
  };
  const sourceMarkerValidator: jest.Mocked<MockedSourceMarkerValidator> = {
    validate: jest.fn().mockReturnValue({
      valid: true,
      referencedSourceIds: ['S1'],
      invalidSourceIds: [],
      uncitedSentenceCount: 0,
      reasons: [],
    }),
  };
  const ragLogger: jest.Mocked<MockedRagLogger> = {
    logRequest: jest.fn().mockResolvedValue(undefined),
  };

  const service = new RagPipelineRouterService(
    ragRepository as unknown as RagRepository,
    queryUnderstanding as unknown as QueryUnderstandingService,
    queryExpansion as unknown as QueryExpansionService,
    hybridRetriever as unknown as HybridRetrieverService,
    reranker as unknown as RerankerService,
    parentChildRetriever as unknown as ParentChildRetrieverService,
    answerGenerator as unknown as AnswerGeneratorService,
    citationService as unknown as CitationService,
    confidenceService as unknown as ConfidenceService,
    sourceMarkerValidator as unknown as SourceMarkerValidatorService,
    ragLogger as unknown as RagLoggerService,
    createConfig(configOverrides),
  );

  return {
    answerGenerator,
    confidenceService,
    hybridRetriever,
    ragLogger,
    service,
    sourceMarkerValidator,
  };
}

describe('RagPipelineRouterService', () => {
  let consoleLogSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleLogSpy = jest
      .spyOn(console, 'log')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
  });

  it('runs expanded retrieval queries concurrently with a configured cap', async () => {
    let activeSearches = 0;
    let maxActiveSearches = 0;
    const startedQueries: string[] = [];

    const { hybridRetriever, ragLogger, service } = createService(async (input) => {
      activeSearches += 1;
      maxActiveSearches = Math.max(maxActiveSearches, activeSearches);
      startedQueries.push(input.query);

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10);
      });

      activeSearches -= 1;

      return {
        embeddingModel: 'text-embedding-3-large',
        results: [createCandidate(input.query, 1)],
      };
    });

    const result = await service.run({
      question: 'Compare the onboarding and setup sections',
      userId,
      documentIds: [documentId],
    });

    expect(hybridRetriever.search).toHaveBeenCalledTimes(5);
    expect(maxActiveSearches).toBe(2);
    expect(startedQueries).toEqual(['q1', 'q2', 'q3', 'q4', 'q5']);
    expect(result.generatedQueries).toEqual(['q2', 'q3', 'q4', 'q5']);
    expect(result.retrievedChunkIds).toHaveLength(5);
    expect(result.stageLatencies).toEqual(
      expect.objectContaining({
        documentResolutionMs: expect.any(Number),
        queryUnderstandingMs: expect.any(Number),
        queryExpansionMs: expect.any(Number),
        retrievalMs: expect.any(Number),
        rerankingMs: expect.any(Number),
        parentEnrichmentMs: expect.any(Number),
        citationMs: expect.any(Number),
        generationMs: expect.any(Number),
        sourceMarkerValidationMs: expect.any(Number),
        confidenceMs: expect.any(Number),
      }),
    );
    expect(ragLogger.logRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        stageLatencies: result.stageLatencies,
      }),
    );
  });

  it('keeps paragraph evidence while boosting table hits for table questions', async () => {
    const { hybridRetriever, service } = createService(
      async (input) => {
        if (input.filters?.contentType === 'table') {
          return {
            embeddingModel: 'text-embedding-3-large',
            results: [createCandidate(`${input.query}-table`, 0.8, 'table')],
          };
        }

        return {
          embeddingModel: 'text-embedding-3-large',
          results: [
            createCandidate(`${input.query}-paragraph`, 0.9, 'paragraph'),
          ],
        };
      },
      {
        shouldUseMultiQuery: false,
        shouldUseTableSearch: true,
      },
    );

    const result = await service.run({
      question: 'What was the Q4 revenue?',
      userId,
      documentIds: [documentId],
    });

    expect(hybridRetriever.search).toHaveBeenCalledTimes(2);
    expect(hybridRetriever.search).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        query: 'What was the Q4 revenue?',
      }),
    );
    expect(hybridRetriever.search.mock.calls[0]?.[0].filters).toBeUndefined();
    expect(hybridRetriever.search).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        query: 'What was the Q4 revenue?',
        filters: { contentType: 'table' },
      }),
    );
    expect(result.retrievedChunkIds).toEqual([
      'chunk-What was the Q4 revenue?-table',
      'chunk-What was the Q4 revenue?-paragraph',
    ]);
  });

  it('returns insufficient context when broad questions miss the final context minimum', async () => {
    const { answerGenerator, service } = createService(
      async (input) => ({
        embeddingModel: 'text-embedding-3-large',
        results: [createCandidate(input.query, 0.9)],
      }),
      {
        shouldUseMultiQuery: false,
        intent: 'semantic_question',
      },
      {
        RAG_FINAL_CONTEXT_MIN: 3,
      },
    );

    const result = await service.run({
      question: 'Explain onboarding process',
      userId,
      documentIds: [documentId],
    });

    expect(answerGenerator.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        chunks: [],
      }),
    );
    expect(result.usedChunks).toEqual([]);
    expect(result.finalChunkIds).toEqual([]);
    expect(result.retrievedChunkIds).toEqual([
      'chunk-Explain onboarding process',
    ]);
  });

  it('routes retrieval to detected document references when file name matches', async () => {
    const { hybridRetriever, service } = createService(
      async (input) => ({
        embeddingModel: 'text-embedding-3-large',
        results: [createCandidate(input.query, 0.9)],
      }),
      {
        shouldUseMultiQuery: false,
        detectedDocumentRefs: ['invoice.pdf'],
      },
      {},
      [
        {
          id: documentId,
          originalFileName: 'handbook.pdf',
          storedFileName: 'stored-handbook.pdf',
        },
        {
          id: secondDocumentId,
          originalFileName: 'invoice.pdf',
          storedFileName: 'stored-invoice.pdf',
        },
      ],
    );

    await service.run({
      question: 'What does invoice.pdf say about GST?',
      userId,
      documentIds: [documentId, secondDocumentId],
    });

    expect(hybridRetriever.search).toHaveBeenCalledWith(
      expect.objectContaining({
        documentIds: [secondDocumentId],
      }),
    );
  });

  it('passes source marker validation into confidence calculation', async () => {
    const { confidenceService, service, sourceMarkerValidator } = createService(
      async (input) => ({
        embeddingModel: 'text-embedding-3-large',
        results: [createCandidate(input.query, 0.9)],
      }),
      {
        shouldUseMultiQuery: false,
      },
    );
    sourceMarkerValidator.validate.mockReturnValue({
      valid: false,
      referencedSourceIds: [],
      invalidSourceIds: [],
      uncitedSentenceCount: 1,
      reasons: ['answer has no source markers'],
    });

    await service.run({
      question: 'What is covered?',
      userId,
      documentIds: [documentId],
    });

    expect(sourceMarkerValidator.validate).toHaveBeenCalledWith({
      answer: 'The answer is grounded.',
      citations: expect.any(Array),
    });
    expect(confidenceService.calculate).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceMarkerValidation: expect.objectContaining({
          valid: false,
        }),
      }),
    );
  });
});
