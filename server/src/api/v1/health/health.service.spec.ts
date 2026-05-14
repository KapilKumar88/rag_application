import { HealthService } from './health.service';

import { LlmProvider } from '../../../config/llm.config';

import type { DocumentIngestionQueueService } from '../documents/document-ingestion/document-ingestion-queue.service';
import type { DatabaseService } from '../../../services/database/database.service';
import type { EmbeddingService } from '../../../services/llm/embedding.service';
import type { ChatLlmProvider } from '../../../services/llm/providers/chat-llm-provider';
import type { VectorStoreService } from '../../../services/vector/vector-store.service';

type MockedDatabaseService = Pick<DatabaseService, 'healthCheck'>;
type MockedDocumentIngestionQueueService = Pick<
  DocumentIngestionQueueService,
  'healthCheck'
>;
type MockedEmbeddingService = Pick<EmbeddingService, 'isConfigured'>;
type MockedChatLlmProvider = Pick<ChatLlmProvider, 'isConfigured' | 'name'>;
type MockedVectorStoreService = Pick<VectorStoreService, 'healthCheck'>;

function createService(params: {
  databaseError?: Error;
  redisMessage?: string;
  llmConfigured?: boolean;
  embeddingConfigured?: boolean;
  vectorError?: Error;
}) {
  const databaseService: jest.Mocked<MockedDatabaseService> = {
    healthCheck: params.databaseError
      ? jest.fn().mockRejectedValue(params.databaseError)
      : jest.fn().mockResolvedValue(undefined),
  };
  const vectorStoreService: jest.Mocked<MockedVectorStoreService> = {
    healthCheck: params.vectorError
      ? jest.fn().mockRejectedValue(params.vectorError)
      : jest.fn().mockResolvedValue(undefined),
  };
  const documentIngestionQueueService: jest.Mocked<MockedDocumentIngestionQueueService> =
    {
      healthCheck: jest.fn().mockResolvedValue(params.redisMessage),
    };
  const embeddingService: jest.Mocked<MockedEmbeddingService> = {
    isConfigured: jest.fn().mockReturnValue(params.embeddingConfigured ?? true),
  };
  const chatLlmProvider: jest.Mocked<MockedChatLlmProvider> = {
    name: LlmProvider.OLLAMA,
    isConfigured: jest.fn().mockReturnValue(params.llmConfigured ?? true),
  };
  const service = new HealthService(
    databaseService as unknown as DatabaseService,
    documentIngestionQueueService as unknown as DocumentIngestionQueueService,
    embeddingService as unknown as EmbeddingService,
    chatLlmProvider as unknown as ChatLlmProvider,
    vectorStoreService as unknown as VectorStoreService,
  );

  return {
    databaseService,
    documentIngestionQueueService,
    embeddingService,
    service,
    vectorStoreService,
  };
}

describe('HealthService', () => {
  it('returns ok when database and qdrant checks pass', async () => {
    const { databaseService, service, vectorStoreService } = createService({});

    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.checks.map((check) => check.name)).toEqual([
      'database',
      'qdrant',
      'redis',
      'llm',
      'embedding',
    ]);
    expect(result.checks.every((check) => check.status === 'ok')).toBe(true);
    expect(databaseService.healthCheck).toHaveBeenCalledTimes(1);
    expect(vectorStoreService.healthCheck).toHaveBeenCalledTimes(1);
  });

  it('returns ok with a redis inline fallback message when redis is disabled', async () => {
    const { service } = createService({
      redisMessage: 'Redis not configured; document ingestion uses inline fallback',
    });

    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'redis',
          status: 'ok',
          message: 'Redis not configured; document ingestion uses inline fallback',
        }),
      ]),
    );
  });

  it('returns degraded when one dependency check fails', async () => {
    const { service } = createService({
      vectorError: new Error('Qdrant unavailable'),
    });

    const result = await service.check();

    expect(result.status).toBe('degraded');
    expect(result.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'qdrant',
          status: 'degraded',
          message: 'Qdrant unavailable',
        }),
      ]),
    );
  });

  it('returns degraded when selected llm provider is not configured', async () => {
    const { service } = createService({
      llmConfigured: false,
    });

    const result = await service.check();

    expect(result.status).toBe('degraded');
    expect(result.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'llm',
          status: 'degraded',
          message: 'LLM provider "ollama" is not configured',
        }),
      ]),
    );
  });
});
