import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ApiCommonErrorResponses } from '../../../common/swagger/common-api-responses.decorator';
import {
  apiErrorResponseSchema,
  apiSuccessResponseSchema,
} from '../../../common/swagger/api-response-schemas';
import { CurrentUser } from '../../../guard/decorators/current-user.decorator';
import { RateLimit } from '../../../guard/rate-limit/rate-limit.decorator';
import { ChatService } from './chat.service';
import {
  conversationIdSchema,
  type ConversationIdDto,
} from './dto/conversation-id.dto';
import {
  createConversationSchema,
  type CreateConversationDto,
} from './dto/create-conversation.dto';
import { streamChatSchema, type StreamChatDto } from './dto/stream-chat.dto';
import {
  updateConversationDocumentsSchema,
  type UpdateConversationDocumentsDto,
} from './dto/update-conversation-documents.dto';

import type { AuthUserResponse } from '../../../types/auth-response.types';
import type { ChatStreamEvent } from './chat.service';
import type { Request, Response } from 'express';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

const documentResponseSchema: SchemaObject = {
  type: 'object',
  required: [
    'id',
    'originalFileName',
    'mimeType',
    'extension',
    'sizeBytes',
    'status',
    'errorMessage',
    'chunkCount',
    'vectorCount',
    'tableCount',
    'embeddingModel',
    'embeddingDimensions',
    'createdAt',
    'updatedAt',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    originalFileName: { type: 'string', example: 'handbook.pdf' },
    mimeType: { type: 'string', example: 'application/pdf' },
    extension: { type: 'string', example: '.pdf' },
    sizeBytes: { type: 'number', example: 1048576 },
    status: {
      type: 'string',
      enum: ['processing', 'indexed', 'failed'],
      example: 'indexed',
    },
    errorMessage: { type: 'string', nullable: true, example: null },
    chunkCount: { type: 'number', example: 12 },
    vectorCount: { type: 'number', example: 12 },
    tableCount: { type: 'number', example: 1 },
    embeddingModel: {
      type: 'string',
      nullable: true,
      example: 'text-embedding-3-large',
    },
    embeddingDimensions: { type: 'number', nullable: true, example: 3072 },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const chatMessageResponseSchema: SchemaObject = {
  type: 'object',
  required: [
    'id',
    'conversationId',
    'role',
    'content',
    'inputTokens',
    'outputTokens',
    'totalTokens',
    'requestId',
    'citations',
    'confidence',
    'usedChunkIds',
    'queryIntent',
    'createdAt',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    conversationId: { type: 'string', format: 'uuid' },
    role: { type: 'string', enum: ['user', 'assistant'], example: 'user' },
    content: { type: 'string', example: 'What does this document say?' },
    inputTokens: { type: 'number', nullable: true, example: 1709 },
    outputTokens: { type: 'number', nullable: true, example: 593 },
    totalTokens: { type: 'number', nullable: true, example: 2302 },
    requestId: { type: 'string', format: 'uuid', nullable: true },
    citations: { type: 'array', items: { type: 'object' } },
    confidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      nullable: true,
    },
    usedChunkIds: {
      type: 'array',
      items: { type: 'string', format: 'uuid' },
    },
    queryIntent: {
      type: 'string',
      enum: [
        'semantic_question',
        'exact_lookup',
        'summary',
        'comparison',
        'multi_document_question',
        'specific_document_question',
        'table_or_number_question',
        'code_or_api_question',
      ],
      nullable: true,
    },
    createdAt: { type: 'string', format: 'date-time' },
  },
};

const chatConversationResponseSchema: SchemaObject = {
  type: 'object',
  required: ['id', 'title', 'documents', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    title: { type: 'string', nullable: true, example: 'handbook.pdf' },
    documents: { type: 'array', items: documentResponseSchema },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const chatConversationDetailResponseSchema: SchemaObject = {
  ...chatConversationResponseSchema,
  required: ['id', 'title', 'documents', 'messages', 'createdAt', 'updatedAt'],
  properties: {
    ...chatConversationResponseSchema.properties,
    messages: { type: 'array', items: chatMessageResponseSchema },
  },
};

@ApiTags('Chat')
@ApiBearerAuth()
@Controller({ path: 'chat', version: '1' })
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations')
  @ApiOperation({ summary: 'Create a document-bound chat conversation' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['documentIds'],
      properties: {
        documentIds: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: { type: 'string', format: 'uuid' },
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Conversation created successfully',
    schema: apiSuccessResponseSchema({
      message: 'Conversation created successfully',
      dataSchema: chatConversationResponseSchema,
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiUnprocessableEntityResponse({
    description: 'Only indexed documents can be used for chat',
    schema: apiErrorResponseSchema({
      message: 'Only indexed documents can be used for chat',
    }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.CREATED)
  createConversation(
    @CurrentUser() user: AuthUserResponse,
    @Body(new ZodValidationPipe(createConversationSchema))
    payload: CreateConversationDto,
  ) {
    return this.chatService.createConversation({
      userId: user.id,
      payload,
    });
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List document-bound chat conversations' })
  @ApiOkResponse({
    description: 'Conversations retrieved successfully',
    schema: apiSuccessResponseSchema({
      message: 'Conversations retrieved successfully',
      dataSchema: {
        type: 'object',
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            items: chatConversationResponseSchema,
          },
        },
      },
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiCommonErrorResponses()
  listConversations(@CurrentUser() user: AuthUserResponse) {
    return this.chatService.listConversations(user.id);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get one document-bound chat conversation' })
  @ApiOkResponse({
    description: 'Conversation retrieved successfully',
    schema: apiSuccessResponseSchema({
      message: 'Conversation retrieved successfully',
      dataSchema: chatConversationDetailResponseSchema,
    }),
  })
  @ApiNotFoundResponse({
    description: 'Conversation not found',
    schema: apiErrorResponseSchema({ message: 'Conversation not found' }),
  })
  @ApiCommonErrorResponses()
  getConversation(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(conversationIdSchema))
    params: ConversationIdDto,
  ) {
    return this.chatService.getConversation({
      userId: user.id,
      conversationId: params.id,
    });
  }

  @Patch('conversations/:id/documents')
  @ApiOperation({ summary: 'Replace documents attached to a conversation' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['documentIds'],
      properties: {
        documentIds: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: { type: 'string', format: 'uuid' },
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Conversation documents updated successfully',
    schema: apiSuccessResponseSchema({
      message: 'Conversation documents updated successfully',
      dataSchema: chatConversationResponseSchema,
    }),
  })
  @ApiNotFoundResponse({
    description: 'Conversation not found',
    schema: apiErrorResponseSchema({ message: 'Conversation not found' }),
  })
  @ApiUnprocessableEntityResponse({
    description: 'Only indexed documents can be used for chat',
    schema: apiErrorResponseSchema({
      message: 'Only indexed documents can be used for chat',
    }),
  })
  @ApiCommonErrorResponses()
  updateConversationDocuments(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(conversationIdSchema))
    params: ConversationIdDto,
    @Body(new ZodValidationPipe(updateConversationDocumentsSchema))
    payload: UpdateConversationDocumentsDto,
  ) {
    return this.chatService.updateConversationDocuments({
      userId: user.id,
      conversationId: params.id,
      payload,
    });
  }

  @Post('conversations/:id/stream')
  @RateLimit({ key: 'chat-stream', limit: 20, windowMs: 5 * 60 * 1000 })
  @ApiOperation({ summary: 'Stream a document-grounded chat response' })
  @ApiProduces('text/event-stream')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['message'],
      properties: {
        message: {
          type: 'string',
          minLength: 1,
          maxLength: 8000,
          example: 'Summarize the selected documents.',
        },
        model: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          example: 'llama3.1:8b',
        },
      },
    },
  })
  @ApiOkResponse({
    description:
      'Server-sent event stream. Events: thinking, token, metadata, done, error. Thinking events are sent only when enabled by server config.',
    content: {
      'text/event-stream': {
        schema: {
          type: 'string',
          example:
            'event: thinking\\ndata: {"content":"Running hybrid retrieval across the selected documents."}\\n\\nevent: token\\ndata: {"content":"Hello"}\\n\\nevent: metadata\\ndata: {"requestId":"00000000-0000-0000-0000-000000000000","citations":[],"confidence":"low","usedChunks":[]}\\n\\nevent: done\\ndata: {"message":"Complete"}\\n\\n',
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'Conversation not found',
    schema: apiErrorResponseSchema({ message: 'Conversation not found' }),
  })
  @ApiUnprocessableEntityResponse({
    description: 'At least one indexed document is required for chat',
    schema: apiErrorResponseSchema({
      message: 'At least one indexed document is required for chat',
    }),
  })
  @ApiTooManyRequestsResponse({
    description: 'Chat stream rate limit exceeded',
    schema: apiErrorResponseSchema({ message: 'Rate limit exceeded' }),
  })
  @ApiCommonErrorResponses()
  @Header('Content-Type', 'text/event-stream')
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('Connection', 'keep-alive')
  @HttpCode(HttpStatus.OK)
  async stream(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(conversationIdSchema))
    params: ConversationIdDto,
    @Body(new ZodValidationPipe(streamChatSchema)) payload: StreamChatDto,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const abortController = new AbortController();
    const abortStream = () => abortController.abort();

    request.on('close', abortStream);
    response.flushHeaders();

    try {
      for await (const event of this.chatService.streamChat({
        userId: user.id,
        conversationId: params.id,
        payload,
        signal: abortController.signal,
      })) {
        if (abortController.signal.aborted) {
          break;
        }

        response.write(this.serializeSseEvent(event));
      }
    } finally {
      request.off('close', abortStream);
      response.end();
    }
  }

  private serializeSseEvent(event: ChatStreamEvent): string {
    return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
  }
}
