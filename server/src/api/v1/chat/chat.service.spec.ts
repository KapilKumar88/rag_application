import { Logger, UnprocessableEntityException } from '@nestjs/common';

import { ChatService, type ChatStreamEvent } from './chat.service';

import type { ChatRepository } from './chat.repository';
import type { Document } from '../../../database/schemas/documents.schema';
import type { ChatConversation, ChatMessage } from '../../../database/schemas';
import type llmConfig from '../../../config/llm.config';
import type { ConfigType } from '@nestjs/config';
import type {
  RagPipelineRouterService,
  RagPipelineStreamEvent,
} from '../rag/rag-pipeline/rag-pipeline-router.service';
import type { RagPipelineResult } from '../../../types/rag.types';

type MockedChatRepository = Pick<
  ChatRepository,
  | 'addMessage'
  | 'createConversation'
  | 'findConversationForUser'
  | 'findDocumentsByIdsForUser'
  | 'getConversationDetail'
  | 'listConversationsForUser'
  | 'replaceConversationDocuments'
  | 'updateMessageTokenUsage'
>;

type MockedRagPipelineRouter = Pick<RagPipelineRouterService, 'run' | 'stream'>;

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
  tableCount: 0,
  embeddingModel: 'text-embedding-3-large',
  embeddingDimensions: 3072,
  chunkingStrategy: 'structured-parent-child-v1',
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
  requestId: null,
  citations: null,
  confidence: null,
  usedChunkIds: null,
  queryIntent: null,
  createdAt: now,
};

const assistantMessage: ChatMessage = {
  ...userMessage,
  id: '55555555-5555-4555-8555-555555555555',
  role: 'assistant',
  content: 'The handbook covers onboarding.',
};

function createRagResult(
  overrides: Partial<RagPipelineResult> = {},
): RagPipelineResult {
  return {
    requestId: '77777777-7777-4777-8777-777777777777',
    answer: 'The handbook covers onboarding.',
    citations: [
      {
        documentId: indexedDocument.id,
        chunkId: '66666666-6666-4666-8666-666666666666',
        fileName: indexedDocument.originalFileName,
        quote: 'The handbook covers onboarding.',
      },
    ],
    confidence: 'high',
    usedChunks: ['66666666-6666-4666-8666-666666666666'],
    tokenUsage: undefined,
    queryIntent: 'semantic_question',
    rewrittenQuery: undefined,
    generatedQueries: undefined,
    retrievedChunkIds: ['66666666-6666-4666-8666-666666666666'],
    rerankedChunkIds: ['66666666-6666-4666-8666-666666666666'],
    finalChunkIds: ['66666666-6666-4666-8666-666666666666'],
    modelUsed: 'llama3.1:8b',
    embeddingModelUsed: 'text-embedding-3-large',
    latencyMs: 100,
    stageLatencies: {},
    ...overrides,
  };
}

async function* createRagStream(
  result: RagPipelineResult,
  tokens: string[] = [result.answer],
): AsyncIterable<RagPipelineStreamEvent> {
  yield {
    type: 'retrieval_complete',
    usedChunks: result.usedChunks,
  };

  for (const token of tokens) {
    yield {
      type: 'token',
      content: token,
    };
  }

  yield {
    type: 'result',
    result,
  };
}

function createService(
  configOverrides: Partial<ConfigType<typeof llmConfig>> = {},
) {
  const repository: jest.Mocked<MockedChatRepository> = {
    addMessage: jest.fn(),
    createConversation: jest.fn(),
    findConversationForUser: jest.fn(),
    findDocumentsByIdsForUser: jest.fn(),
    getConversationDetail: jest.fn(),
    listConversationsForUser: jest.fn(),
    replaceConversationDocuments: jest.fn(),
    updateMessageTokenUsage: jest.fn(),
  };
  const ragPipelineRouter: jest.Mocked<MockedRagPipelineRouter> = {
    run: jest.fn(),
    stream: jest.fn(),
  };
  const service = new ChatService(
    repository as unknown as ChatRepository,
    ragPipelineRouter as unknown as RagPipelineRouterService,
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
    ragPipelineRouter,
    repository,
    service,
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

  it('streams a low-confidence answer when RAG has insufficient context', async () => {
    const { ragPipelineRouter, repository, service } = createService();
    const insufficientAnswer =
      'The selected documents do not contain enough information to answer that question.';

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce({
        ...assistantMessage,
        content: insufficientAnswer,
        confidence: 'low',
      });
    const ragResult = createRagResult({
      answer: insufficientAnswer,
      citations: [],
      confidence: 'low',
      usedChunks: [],
      retrievedChunkIds: [],
      rerankedChunkIds: [],
      finalChunkIds: [],
    });
    ragPipelineRouter.stream.mockImplementation(() =>
      createRagStream(ragResult),
    );

    const events = await collectEvents(service);

    expect(repository.addMessage).toHaveBeenCalledTimes(2);
    expect(events).toEqual([
      {
        event: 'token',
        data: { content: insufficientAnswer },
      },
      {
        event: 'metadata',
        data: {
          requestId: '77777777-7777-4777-8777-777777777777',
          citations: [],
          confidence: 'low',
          usedChunks: [],
          tokenUsage: undefined,
        },
      },
      {
        event: 'done',
        data: { message: 'Complete' },
      },
    ]);
  });

  it('streams RAG answer metadata and stores the assistant message', async () => {
    const { ragPipelineRouter, repository, service } = createService();

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce(assistantMessage);
    ragPipelineRouter.stream.mockImplementation(() =>
      createRagStream(createRagResult(), [
        'The handbook ',
        'covers onboarding.',
      ]),
    );

    const events = await collectEvents(service);

    expect(ragPipelineRouter.stream).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: indexedDocument.userId,
        conversationId: conversation.id,
        documentIds: [indexedDocument.id],
        question: 'What is covered?',
        signal: expect.any(AbortSignal),
      }),
    );
    expect(repository.addMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        role: 'assistant',
        content: 'The handbook covers onboarding.',
        requestId: '77777777-7777-4777-8777-777777777777',
        confidence: 'high',
        usedChunkIds: ['66666666-6666-4666-8666-666666666666'],
        queryIntent: 'semantic_question',
      }),
    );
    expect(events).toEqual([
      { event: 'token', data: { content: 'The handbook ' } },
      { event: 'token', data: { content: 'covers onboarding.' } },
      {
        event: 'metadata',
        data: {
          requestId: '77777777-7777-4777-8777-777777777777',
          citations: [
            {
              documentId: indexedDocument.id,
              chunkId: '66666666-6666-4666-8666-666666666666',
              fileName: indexedDocument.originalFileName,
              quote: 'The handbook covers onboarding.',
            },
          ],
          confidence: 'high',
          usedChunks: ['66666666-6666-4666-8666-666666666666'],
          tokenUsage: undefined,
        },
      },
      { event: 'done', data: { message: 'Complete' } },
    ]);
  });

  it('streams thinking events when enabled by server config', async () => {
    const { ragPipelineRouter, repository, service } = createService({
      CHAT_SHOW_THINKING: true,
    });

    repository.getConversationDetail.mockResolvedValue({
      conversation,
      documents: [indexedDocument],
      messages: [],
    });
    repository.addMessage
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce(assistantMessage);
    ragPipelineRouter.stream.mockImplementation(() =>
      createRagStream(createRagResult()),
    );

    const events = await collectEvents(service);

    expect(events.some((event) => event.event === 'thinking')).toBe(true);
    expect(events).toContainEqual({
      event: 'thinking',
      data: {
        content: 'Running hybrid retrieval across the selected documents.',
      },
    });
  });

  it('stores prompt and response token usage from the RAG result', async () => {
    const { ragPipelineRouter, repository, service } = createService();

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
    const ragResult = createRagResult({
      tokenUsage: {
        promptTokens: 1709,
        completionTokens: 593,
        totalTokens: 2302,
      },
    });
    ragPipelineRouter.stream.mockImplementation(() =>
      createRagStream(ragResult),
    );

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
