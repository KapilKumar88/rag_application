import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import llmConfig from '../../../config/llm.config';
import { isRecord } from '../../../common/helpers';
import { RagPipelineRouterService } from '../rag/rag-pipeline/rag-pipeline-router.service';
import { ChatRepository } from './chat.repository';

import type { StreamChatDto } from './dto/stream-chat.dto';
import type { CreateConversationDto } from './dto/create-conversation.dto';
import type { UpdateConversationDocumentsDto } from './dto/update-conversation-documents.dto';
import type { ApiSuccessResponse } from '../../../types/auth-response.types';
import type {
  ChatConversationDetailResponse,
  ChatConversationListResponse,
  ChatConversationResponse,
  ChatMessageResponse,
} from '../../../types/chat-response.types';
import type { DocumentResponse } from '../../../types/document-response.types';
import type { Document } from '../../../database/schemas/documents.schema';
import type { ChatMessage } from '../../../database/schemas';
import type { ConfigType } from '@nestjs/config';
import type {
  Citation,
  ConfidenceLevel,
  RagPipelineResult,
  TokenUsage,
} from '../../../types/rag.types';

export type ChatStreamEvent =
  | {
      event: 'token';
      data: {
        content: string;
      };
    }
  | {
      event: 'thinking';
      data: {
        content: string;
      };
    }
  | {
      event: 'done';
      data: {
        message: 'Complete';
      };
    }
  | {
      event: 'metadata';
      data: {
        requestId: string;
        citations: Citation[];
        confidence: ConfidenceLevel;
        usedChunks: string[];
        tokenUsage?: TokenUsage;
      };
    }
  | {
      event: 'error';
      data: {
        message: string;
      };
    };

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly ragPipelineRouter: RagPipelineRouterService,
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
  ) {}

  async createConversation(params: {
    userId: string;
    payload: CreateConversationDto;
  }): Promise<ApiSuccessResponse<ChatConversationResponse>> {
    const documents = await this.getValidatedIndexedDocuments({
      userId: params.userId,
      documentIds: params.payload.documentIds,
    });
    const conversation = await this.chatRepository.createConversation({
      userId: params.userId,
      title: this.createConversationTitle(documents),
      documentIds: documents.map((document) => document.id),
    });

    return {
      success: true,
      message: 'Conversation created successfully',
      data: {
        id: conversation.id,
        title: conversation.title,
        documents: documents.map((document) =>
          this.toDocumentResponse(document),
        ),
        createdAt: conversation.createdAt.toISOString(),
        updatedAt: conversation.updatedAt.toISOString(),
      },
    };
  }

  async listConversations(
    userId: string,
  ): Promise<ApiSuccessResponse<ChatConversationListResponse>> {
    const conversations =
      await this.chatRepository.listConversationsForUser(userId);

    return {
      success: true,
      message: 'Conversations retrieved successfully',
      data: {
        items: conversations.map((item) => ({
          id: item.conversation.id,
          title: item.conversation.title,
          documents: item.documents.map((document) =>
            this.toDocumentResponse(document),
          ),
          createdAt: item.conversation.createdAt.toISOString(),
          updatedAt: item.conversation.updatedAt.toISOString(),
        })),
      },
    };
  }

  async getConversation(params: {
    userId: string;
    conversationId: string;
  }): Promise<ApiSuccessResponse<ChatConversationDetailResponse>> {
    const detail = await this.chatRepository.getConversationDetail(params);

    if (!detail) {
      throw this.createConversationNotFoundException();
    }

    return {
      success: true,
      message: 'Conversation retrieved successfully',
      data: {
        id: detail.conversation.id,
        title: detail.conversation.title,
        documents: detail.documents.map((document) =>
          this.toDocumentResponse(document),
        ),
        messages: detail.messages.map((message) =>
          this.toMessageResponse(message),
        ),
        createdAt: detail.conversation.createdAt.toISOString(),
        updatedAt: detail.conversation.updatedAt.toISOString(),
      },
    };
  }

  async updateConversationDocuments(params: {
    userId: string;
    conversationId: string;
    payload: UpdateConversationDocumentsDto;
  }): Promise<ApiSuccessResponse<ChatConversationResponse>> {
    const conversation = await this.chatRepository.findConversationForUser({
      userId: params.userId,
      conversationId: params.conversationId,
    });

    if (!conversation) {
      throw this.createConversationNotFoundException();
    }

    const documents = await this.getValidatedIndexedDocuments({
      userId: params.userId,
      documentIds: params.payload.documentIds,
    });

    await this.chatRepository.replaceConversationDocuments({
      userId: params.userId,
      conversationId: params.conversationId,
      documentIds: documents.map((document) => document.id),
    });

    return {
      success: true,
      message: 'Conversation documents updated successfully',
      data: {
        id: conversation.id,
        title: conversation.title,
        documents: documents.map((document) =>
          this.toDocumentResponse(document),
        ),
        createdAt: conversation.createdAt.toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  }

  async *streamChat(params: {
    userId: string;
    conversationId: string;
    payload: StreamChatDto;
    signal: AbortSignal;
  }): AsyncIterable<ChatStreamEvent> {
    try {
      const detail = await this.chatRepository.getConversationDetail({
        userId: params.userId,
        conversationId: params.conversationId,
      });

      if (!detail) {
        throw this.createConversationNotFoundException();
      }

      const documentIds = detail.documents
        .filter((document) => document.status === 'indexed')
        .map((document) => document.id);

      if (documentIds.length === 0) {
        throw new UnprocessableEntityException({
          success: false,
          message: 'At least one indexed document is required for chat',
          data: null,
        });
      }

      yield* this.createThinkingEvent(
        `Using ${documentIds.length} indexed document${documentIds.length === 1 ? '' : 's'} for this answer.`,
      );

      const userMessage = await this.chatRepository.addMessage({
        userId: params.userId,
        conversationId: params.conversationId,
        role: 'user',
        content: params.payload.message,
      });

      yield* this.createThinkingEvent(
        'Running hybrid retrieval across the selected documents.',
      );

      let result: RagPipelineResult | null = null;

      for await (const event of this.ragPipelineRouter.stream({
        userId: params.userId,
        conversationId: params.conversationId,
        documentIds,
        question: params.payload.message,
        model: params.payload.model,
        signal: params.signal,
      })) {
        if (params.signal.aborted) {
          return;
        }

        if (event.type === 'retrieval_complete') {
          yield* this.createThinkingEvent(
            `Selected ${event.usedChunks.length} grounded context chunk${event.usedChunks.length === 1 ? '' : 's'}.`,
          );
          yield* this.createThinkingEvent(
            'Generating a grounded answer with citations.',
          );
          continue;
        }

        if (event.type === 'token') {
          yield {
            event: 'token',
            data: { content: event.content },
          };
          continue;
        }

        result = event.result;
      }

      if (params.signal.aborted || !result) {
        return;
      }

      if (result.tokenUsage) {
        await this.chatRepository.updateMessageTokenUsage({
          userId: params.userId,
          messageId: userMessage.id,
          inputTokens: result.tokenUsage.promptTokens,
          outputTokens: null,
          totalTokens: null,
        });
      }

      await this.chatRepository.addMessage({
        userId: params.userId,
        conversationId: params.conversationId,
        role: 'assistant',
        content: result.answer,
        inputTokens: null,
        outputTokens: result.tokenUsage?.completionTokens ?? null,
        totalTokens: result.tokenUsage?.totalTokens ?? null,
        requestId: result.requestId,
        citations: result.citations.map((citation) => ({ ...citation })),
        confidence: result.confidence,
        usedChunkIds: result.usedChunks,
        queryIntent: result.queryIntent,
      });

      yield {
        event: 'metadata',
        data: {
          requestId: result.requestId,
          citations: result.citations,
          confidence: result.confidence,
          usedChunks: result.usedChunks,
          tokenUsage: result.tokenUsage,
        },
      };
      yield {
        event: 'done',
        data: { message: 'Complete' },
      };
    } catch (error) {
      if (params.signal.aborted) {
        return;
      }

      if (
        error instanceof NotFoundException ||
        error instanceof UnprocessableEntityException
      ) {
        yield {
          event: 'error',
          data: {
            message: this.getExceptionMessage(error),
          },
        };
        return;
      }

      this.logger.error('Failed to stream chat response', error);

      yield {
        event: 'error',
        data: {
          message:
            'Unable to generate a response right now. Please try again soon.',
        },
      };
    }
  }

  private async getValidatedIndexedDocuments(params: {
    userId: string;
    documentIds: string[];
  }): Promise<Document[]> {
    const documentIds = this.getUniqueDocumentIds(params.documentIds);
    const documents = await this.chatRepository.findDocumentsByIdsForUser({
      userId: params.userId,
      documentIds,
    });

    if (
      documents.length !== documentIds.length ||
      documents.some((document) => document.status !== 'indexed')
    ) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Only indexed documents can be used for chat',
        data: null,
      });
    }

    return documentIds
      .map((documentId) =>
        documents.find((document) => document.id === documentId),
      )
      .filter((document): document is Document => Boolean(document));
  }

  private *createThinkingEvent(content: string): Iterable<ChatStreamEvent> {
    if (!this.config.CHAT_SHOW_THINKING) {
      return;
    }

    yield {
      event: 'thinking',
      data: { content },
    };
  }

  private createConversationTitle(documents: Document[]): string | null {
    const firstDocument = documents[0];

    if (!firstDocument) {
      return null;
    }

    if (documents.length === 1) {
      return firstDocument.originalFileName.slice(0, 120);
    }

    return `${firstDocument.originalFileName} + ${documents.length - 1} more`.slice(
      0,
      120,
    );
  }

  private getUniqueDocumentIds(documentIds: string[]): string[] {
    return Array.from(new Set(documentIds));
  }

  private createConversationNotFoundException(): NotFoundException {
    return new NotFoundException({
      success: false,
      message: 'Conversation not found',
      data: null,
    });
  }

  private getExceptionMessage(
    error: NotFoundException | UnprocessableEntityException,
  ): string {
    const response = error.getResponse();

    if (
      typeof response === 'object' &&
      response !== null &&
      'message' in response &&
      typeof response.message === 'string'
    ) {
      return response.message;
    }

    return error.message;
  }

  private toDocumentResponse(document: Document): DocumentResponse {
    return {
      id: document.id,
      originalFileName: document.originalFileName,
      mimeType: document.mimeType,
      extension: document.extension,
      sizeBytes: document.sizeBytes,
      status: document.status,
      errorMessage: document.errorMessage,
      chunkCount: document.chunkCount,
      vectorCount: document.vectorCount,
      tableCount: document.tableCount,
      embeddingModel: document.embeddingModel,
      embeddingDimensions: document.embeddingDimensions,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };
  }

  private toMessageResponse(message: ChatMessage): ChatMessageResponse {
    return {
      id: message.id,
      conversationId: message.conversationId,
      role: message.role,
      content: message.content,
      inputTokens: message.inputTokens,
      outputTokens: message.outputTokens,
      totalTokens: message.totalTokens,
      requestId: message.requestId,
      citations: this.toCitations(message.citations),
      confidence: message.confidence,
      usedChunkIds: this.toStringArray(message.usedChunkIds),
      queryIntent: message.queryIntent,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private toCitations(value: unknown): Citation[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((item) => this.toCitation(item))
      .filter((item): item is Citation => Boolean(item));
  }

  private toCitation(value: unknown): Citation | null {
    if (!this.isCitationRecord(value)) {
      return null;
    }

    const citation: Citation = {
      documentId: value.documentId,
      chunkId: value.chunkId,
      fileName: value.fileName,
    };

    if (typeof value.sourceId === 'string') {
      citation.sourceId = value.sourceId;
    }

    if (typeof value.pageNumber === 'number') {
      citation.pageNumber = value.pageNumber;
    }

    if (typeof value.sectionTitle === 'string') {
      citation.sectionTitle = value.sectionTitle;
    }

    if (typeof value.quote === 'string') {
      citation.quote = value.quote;
    }

    return citation;
  }

  private isCitationRecord(value: unknown): value is Record<string, unknown> & {
    documentId: string;
    chunkId: string;
    fileName: string;
  } {
    return (
      isRecord(value) &&
      typeof value.documentId === 'string' &&
      typeof value.chunkId === 'string' &&
      typeof value.fileName === 'string'
    );
  }

  private toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((item): item is string => typeof item === 'string');
  }
}
