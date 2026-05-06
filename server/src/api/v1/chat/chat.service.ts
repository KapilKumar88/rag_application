import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import {
  CHAT_LLM_PROVIDER,
  type ChatLlmProvider,
  type ChatTokenUsage,
} from '../../../services/llm/providers/chat-llm-provider';
import {
  EMBEDDING_PROVIDER,
  type EmbeddingProvider,
} from '../../../services/llm/providers/embedding-provider';
import { VectorStoreService } from '../../../services/vector/vector-store.service';
import llmConfig from '../../../config/llm.config';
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
import type { VectorSearchResult } from '../../../services/vector/vector-store.service';
import type { ConfigType } from '@nestjs/config';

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
      event: 'error';
      data: {
        message: string;
      };
    };

type RetrievalChunk = VectorSearchResult & {
  content: string;
};

const noRelevantContextMessage =
  'The selected documents do not contain enough information to answer that question.';

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly vectorStoreService: VectorStoreService,
    @Inject(CHAT_LLM_PROVIDER)
    private readonly llmProvider: ChatLlmProvider,
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddingProvider: EmbeddingProvider,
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
        'Searching the selected documents for relevant context.',
      );

      const chunks = await this.retrieveRelevantChunks({
        userId: params.userId,
        documentIds,
        message: params.payload.message,
      });

      if (chunks.length === 0) {
        yield* this.createThinkingEvent(
          'No relevant document sections were found for this question.',
        );

        await this.chatRepository.addMessage({
          userId: params.userId,
          conversationId: params.conversationId,
          role: 'assistant',
          content: noRelevantContextMessage,
        });

        yield {
          event: 'token',
          data: { content: noRelevantContextMessage },
        };
        yield {
          event: 'done',
          data: { message: 'Complete' },
        };
        return;
      }

      yield* this.createThinkingEvent(
        `Found ${chunks.length} relevant document section${chunks.length === 1 ? '' : 's'}.`,
      );
      yield* this.createThinkingEvent(
        'Generating an answer from the retrieved document context.',
      );

      let assistantContent = '';
      let tokenUsage: ChatTokenUsage | null = null;

      for await (const event of this.llmProvider.stream({
        message: params.payload.message,
        model: params.payload.model,
        context: this.createRetrievalContext(chunks),
        signal: params.signal,
      })) {
        if (params.signal.aborted) {
          return;
        }

        if (event.type === 'usage') {
          tokenUsage = event.usage;
          continue;
        }

        assistantContent = `${assistantContent}${event.content}`;

        yield {
          event: 'token',
          data: { content: event.content },
        };
      }

      if (!params.signal.aborted) {
        const finalContent = assistantContent.trim();

        if (finalContent) {
          if (tokenUsage) {
            await this.chatRepository.updateMessageTokenUsage({
              userId: params.userId,
              messageId: userMessage.id,
              inputTokens: tokenUsage.inputTokens,
              outputTokens: null,
              totalTokens: null,
            });
          }

          await this.chatRepository.addMessage({
            userId: params.userId,
            conversationId: params.conversationId,
            role: 'assistant',
            content: finalContent,
            inputTokens: null,
            outputTokens: tokenUsage?.outputTokens ?? null,
            totalTokens: tokenUsage?.totalTokens ?? null,
          });
        }

        yield {
          event: 'done',
          data: { message: 'Complete' },
        };
      }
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

  private async retrieveRelevantChunks(params: {
    userId: string;
    documentIds: string[];
    message: string;
  }): Promise<RetrievalChunk[]> {
    const vector = await this.embeddingProvider.embedQuery(params.message);
    const matches = await this.vectorStoreService.searchSimilarChunks({
      userId: params.userId,
      documentIds: params.documentIds,
      vector,
      limit: 8,
    });
    const chunkIds = matches.map((match) => match.chunkId);
    const chunks = await this.chatRepository.findChunksByIdsForUser({
      userId: params.userId,
      chunkIds,
    });

    return matches
      .map((match) => {
        const chunk = chunks.find((item) => item.id === match.chunkId);

        if (!chunk) {
          return null;
        }

        return {
          ...match,
          content: chunk.content,
        };
      })
      .filter((chunk): chunk is RetrievalChunk => Boolean(chunk));
  }

  private createRetrievalContext(chunks: RetrievalChunk[]): string {
    return chunks
      .map((chunk, index) => {
        const sourceNumber = index + 1;

        return `[Source ${sourceNumber}: ${chunk.fileName}, chunk ${chunk.chunkIndex + 1}]
${chunk.content}`;
      })
      .join('\n\n')
      .slice(0, 12000);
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
      createdAt: message.createdAt.toISOString(),
    };
  }
}
