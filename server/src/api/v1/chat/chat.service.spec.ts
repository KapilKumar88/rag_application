import { Logger, UnprocessableEntityException } from '@nestjs/common';

import { ChatService, type ChatStreamEvent } from './chat.service';

import type { ChatRepository } from './chat.repository';
import type {
  ChatLlmStreamEvent,
  ChatLlmProvider,
  StreamChatInput,
} from '../../../services/llm/providers/chat-llm-provider';
import type { EmbeddingProvider } from '../../../services/llm/providers/embedding-provider';
import type { VectorStoreService } from '../../../services/vector/vector-store.service';
import type { Document } from '../../../database/schemas/documents.schema';
import type { ChatConversation, ChatMessage } from '../../../database/schemas';
import type { VectorSearchResult } from '../../../services/vector/vector-store.service';
import type llmConfig from '../../../config/llm.config';
import type { ConfigType } from '@nestjs/config';

type StreamMock = (input: StreamChatInput) => AsyncIterable<ChatLlmStreamEvent>;

type MockedChatRepository = Pick<
  ChatRepository,
  | 'addMessage'
  | 'createConversation'
  | 'findChunksByIdsForUser'
  | 'findConversationForUser'
  | 'findDocumentsByIdsForUser'
  | 'getConversationDetail'
  | 'listConversationsForUser'
  | 'replaceConversationDocuments'
  | 'updateMessageTokenUsage'
>;

type MockedVectorStoreService = Pick<VectorStoreService, 'searchSimilarChunks'>;

type MockedEmbeddingProvider = Pick<EmbeddingProvider, 'embedQuery'>;

type MockedChatLlmProvider = {
  stream: jest.MockedFunction<StreamMock>;
};

const now = new Date('2026-05-06T00:00:00.000Z');

const indexedDocument: Document = {
  id: '11111111-1111-4111-8111-111111111111',
  userId: '22222222-2222-4222-8222-222222222222',
  originalFileName: 'handbook.pdf',
  storedFileName: 'stored.pdf',
  storagePath: '/tmp/stored.pdf',
  mimeType: 'application/pdf',
  extension: '.pdf',
  sizeBytes: 1024,
  status: 'indexed',
  errorMessage: null,
  chunkCount: 1,
  vectorCount: 1,
  createdAt: now,
  updatedAt: now,
};

const conversation: ChatConversation = {
  id: '33333333-3333-4333-8333-333333333333',
  userId: indexedDocument.userId,
  title: 'handbook.pdf',
  createdAt: now,
  updatedAt: now,
};

const userMessage: ChatMessage = {
  id: '44444444-4444-4444-8444-444444444444',
  userId: indexedDocument.userId,
  conversationId: conversation.id,
  role: 'user',
  content: 'What is covered?',
  inputTokens: null,
  outputTokens: null,
  totalTokens: null,
  createdAt: now,
};

const assistantMessage: ChatMessage = {
  ...userMessage,
  id: '55555555-5555-4555-8555-555555555555',
  role: 'assistant',
  content: 'The handbook covers onboarding.',
};

function createService(configOverrides: Partial<ConfigType<typeof llmConfig>> = {}) {
  const repository: jest.Mocked<MockedChatRepository> = {
    addMessage: jest.fn(),
    createConversation: jest.fn(),
    findChunksByIdsForUser: jest.fn(),
    findConversationForUser: jest.fn(),
    findDocumentsByIdsForUser: jest.fn(),
    getConversationDetail: jest.fn(),
    listConversationsForUser: jest.fn(),
    replaceConversationDocuments: jest.fn(),
    updateMessageTokenUsage: jest.fn(),
  };
  const vectorStoreService: jest.Mocked<MockedVectorStoreService> = {
    searchSimilarChunks: jest.fn(),
  };
  const embeddingProvider: jest.Mocked<MockedEmbeddingProvider> = {
    embedQuery: jest.fn(),
  };
  const llmProvider: MockedChatLlmProvider = {
    stream: jest.fn<StreamMock>(),
  };
  const service = new ChatService(
    repository as unknown as ChatRepository,
    vectorStoreService as unknown as VectorStoreService,
    llmProvider as unknown as ChatLlmProvider,
    embeddingProvider as unknown as EmbeddingProvider,
    {
      CHAT_SHOW_THINKING: false,
      LLM_PROVIDER: 'ollama',
      OLLAMA_BASE_URL: 'http://127.0.0.1:11434',
      OLLAMA_CHAT_MODEL: 'llama3.1:8b',
      OLLAMA_EMBEDDING_MODEL: 'mxbai-embed-large',
      OLLAMA_REQUEST_TIMEOUT_MS: 120000,
      LLM_TEMPERATURE: 0.2,
      ...configOverrides,
    } as ConfigType<typeof llmConfig>,
  );

  return {
    embeddingProvider,
    llmProvider,
    repository,
    service,
    vectorStoreService,
  };
}

async function collectEvents(service: ChatService) {
  const abortController = new AbortController();
  const events: ChatStreamEvent[] = [];

  for await (const event of service.streamChat({
    userId: indexedDocument.userId,
    conversationId: conversation.id,
    payload: {
      message: 'What is covered?',
      model: 'llama3.1:8b',
    },
    signal: abortController.signal,
  })) {
    events.push(event);
  }

  return events;
}

describe('ChatService', () => {
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
  });

  it('rejects creating a conversation with non-indexed documents', async () => {
    const { repository, service } = createService();

    repository.findDocumentsByIdsForUser.mockResolvedValue([
      {
        ...indexedDocument,
        status: 'processing',
      },
    ]);

    await expect(
      service.createConversation({
        userId: indexedDocument.userId,
        payload: { documentIds: [indexedDocument.id] },
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('creates a conversation with indexed documents', async () => {
    const { repository, service } = createService();

    repository.findDocumentsByIdsForUser.mockResolvedValue([indexedDocument]);
    repository.createConversation.mockResolvedValue(conversation);

    const response = await service.createConversation({
      userId: indexedDocument.userId,
      payload: { documentIds: [indexedDocument.id] },
    });

    expect(repository.createConversation).toHaveBeenCalledWith({
      userId: indexedDocument.userId,
      title: indexedDocument.originalFileName,
      documentIds: [indexedDocument.id],
    });
    expect(response.data.documents).toHaveLength(1);
  });

  it('streams a controlled answer when retrieval finds no chunks', async () => {
    const { embeddingProvider, repository, service, vectorStoreService } =
      createService();

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce({
        ...assistantMessage,
        content:
          'The selected documents do not contain enough information to answer that question.',
      });
    embeddingProvider.embedQuery.mockResolvedValue([0.1, 0.2]);
    vectorStoreService.searchSimilarChunks.mockResolvedValue([]);
    repository.findChunksByIdsForUser.mockResolvedValue([]);

    const events = await collectEvents(service);

    expect(repository.addMessage).toHaveBeenCalledTimes(2);
    expect(events).toEqual([
      {
        event: 'token',
        data: {
          content:
            'The selected documents do not contain enough information to answer that question.',
        },
      },
      {
        event: 'done',
        data: { message: 'Complete' },
      },
    ]);
  });

  it('streams grounded LLM tokens and stores the assistant message', async () => {
    const {
      embeddingProvider,
      llmProvider,
      repository,
      service,
      vectorStoreService,
    } = createService();
    const match: VectorSearchResult = {
      userId: indexedDocument.userId,
      documentId: indexedDocument.id,
      chunkId: '66666666-6666-4666-8666-666666666666',
      fileName: indexedDocument.originalFileName,
      chunkIndex: 0,
      score: 0.88,
    };

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce(assistantMessage);
    embeddingProvider.embedQuery.mockResolvedValue([0.1, 0.2]);
    vectorStoreService.searchSimilarChunks.mockResolvedValue([match]);
    repository.findChunksByIdsForUser.mockResolvedValue([
      {
        id: match.chunkId,
        documentId: indexedDocument.id,
        chunkIndex: 0,
        content: 'The handbook covers onboarding.',
      },
    ]);
    llmProvider.stream.mockImplementation(async function* () {
      yield { type: 'token', content: 'The handbook ' };
      yield { type: 'token', content: 'covers onboarding.' };
    });

    const events = await collectEvents(service);

    expect(llmProvider.stream).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.stringContaining('The handbook covers onboarding.'),
        message: 'What is covered?',
      }),
    );
    expect(repository.addMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        role: 'assistant',
        content: 'The handbook covers onboarding.',
        outputTokens: null,
        totalTokens: null,
      }),
    );
    expect(events).toEqual([
      { event: 'token', data: { content: 'The handbook ' } },
      { event: 'token', data: { content: 'covers onboarding.' } },
      { event: 'done', data: { message: 'Complete' } },
    ]);
  });

  it('streams thinking events when enabled by server config', async () => {
    const {
      embeddingProvider,
      llmProvider,
      repository,
      service,
      vectorStoreService,
    } = createService({ CHAT_SHOW_THINKING: true });
    const match: VectorSearchResult = {
      userId: indexedDocument.userId,
      documentId: indexedDocument.id,
      chunkId: '66666666-6666-4666-8666-666666666666',
      fileName: indexedDocument.originalFileName,
      chunkIndex: 0,
      score: 0.88,
    };

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce(assistantMessage);
    embeddingProvider.embedQuery.mockResolvedValue([0.1, 0.2]);
    vectorStoreService.searchSimilarChunks.mockResolvedValue([match]);
    repository.findChunksByIdsForUser.mockResolvedValue([
      {
        id: match.chunkId,
        documentId: indexedDocument.id,
        chunkIndex: 0,
        content: 'The handbook covers onboarding.',
      },
    ]);
    llmProvider.stream.mockImplementation(async function* () {
      yield { type: 'token', content: 'The handbook covers onboarding.' };
    });

    const events = await collectEvents(service);

    expect(events.some((event) => event.event === 'thinking')).toBe(true);
    expect(events).toContainEqual({
      event: 'thinking',
      data: { content: 'Searching the selected documents for relevant context.' },
    });
  });

  it('stores prompt and response token usage from the LLM stream', async () => {
    const {
      embeddingProvider,
      llmProvider,
      repository,
      service,
      vectorStoreService,
    } = createService();
    const match: VectorSearchResult = {
      userId: indexedDocument.userId,
      documentId: indexedDocument.id,
      chunkId: '66666666-6666-4666-8666-666666666666',
      fileName: indexedDocument.originalFileName,
      chunkIndex: 0,
      score: 0.88,
    };

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce({
        ...assistantMessage,
        outputTokens: 593,
        totalTokens: 2302,
      });
    embeddingProvider.embedQuery.mockResolvedValue([0.1, 0.2]);
    vectorStoreService.searchSimilarChunks.mockResolvedValue([match]);
    repository.findChunksByIdsForUser.mockResolvedValue([
      {
        id: match.chunkId,
        documentId: indexedDocument.id,
        chunkIndex: 0,
        content: 'The handbook covers onboarding.',
      },
    ]);
    llmProvider.stream.mockImplementation(async function* () {
      yield { type: 'token', content: 'The handbook covers onboarding.' };
      yield {
        type: 'usage',
        usage: {
          inputTokens: 1709,
          outputTokens: 593,
          totalTokens: 2302,
        },
      };
    });

    await collectEvents(service);

    expect(repository.updateMessageTokenUsage).toHaveBeenCalledWith({
      userId: indexedDocument.userId,
      messageId: userMessage.id,
      inputTokens: 1709,
      outputTokens: null,
      totalTokens: null,
    });
    expect(repository.addMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        role: 'assistant',
        outputTokens: 593,
        totalTokens: 2302,
      }),
    );
  });
});
