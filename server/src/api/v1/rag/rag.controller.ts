import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ApiCommonErrorResponses } from '../../../common/swagger/common-api-responses.decorator';
import {
  apiErrorResponseSchema,
  apiSuccessResponseSchema,
} from '../../../common/swagger/api-response-schemas';
import { CurrentUser } from '../../../guard/decorators/current-user.decorator';
import { askRagSchema, type AskRagDto } from './dto/ask-rag.dto';
import { ragFeedbackSchema, type RagFeedbackDto } from './dto/rag-feedback.dto';
import { RagService } from './rag.service';

import type { AuthUserResponse } from '../../../types/auth-response.types';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

const citationSchema: SchemaObject = {
  type: 'object',
  required: ['documentId', 'chunkId', 'fileName'],
  properties: {
    documentId: { type: 'string', format: 'uuid' },
    chunkId: { type: 'string', format: 'uuid' },
    fileName: { type: 'string', example: 'policy.pdf' },
    pageNumber: { type: 'number', nullable: true, example: 12 },
    sectionTitle: { type: 'string', nullable: true, example: 'Refund Policy' },
    quote: { type: 'string', nullable: true, example: 'Refunds are...' },
  },
};

const tokenUsageSchema: SchemaObject = {
  type: 'object',
  required: ['promptTokens', 'completionTokens', 'totalTokens'],
  properties: {
    promptTokens: { type: 'number', example: 1000 },
    completionTokens: { type: 'number', example: 300 },
    totalTokens: { type: 'number', example: 1300 },
  },
};

const ragAnswerSchema: SchemaObject = {
  type: 'object',
  required: ['requestId', 'answer', 'citations', 'confidence', 'usedChunks'],
  properties: {
    requestId: { type: 'string', format: 'uuid' },
    answer: { type: 'string', example: 'Based on the available documents...' },
    citations: { type: 'array', items: citationSchema },
    confidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      example: 'high',
    },
    usedChunks: {
      type: 'array',
      items: { type: 'string', format: 'uuid' },
    },
    tokenUsage: tokenUsageSchema,
  },
};

@ApiTags('RAG')
@ApiBearerAuth()
@Controller({ path: 'rag', version: '1' })
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('ask')
  @ApiOperation({ summary: 'Ask a grounded RAG question' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['question'],
      properties: {
        question: {
          type: 'string',
          minLength: 1,
          maxLength: 8000,
          example: 'What is the refund policy?',
        },
        documentIds: {
          type: 'array',
          maxItems: 20,
          items: { type: 'string', format: 'uuid' },
        },
        conversationId: { type: 'string', format: 'uuid' },
        model: { type: 'string', example: 'llama3.1:8b' },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'RAG answer generated successfully',
    schema: apiSuccessResponseSchema({
      message: 'RAG answer generated successfully',
      dataSchema: ragAnswerSchema,
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.CREATED)
  ask(
    @CurrentUser() user: AuthUserResponse,
    @Body(new ZodValidationPipe(askRagSchema)) payload: AskRagDto,
  ) {
    return this.ragService.ask({
      userId: user.id,
      payload,
    });
  }

  @Post('feedback')
  @ApiOperation({ summary: 'Save feedback for a RAG answer' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['requestId', 'feedback'],
      properties: {
        requestId: { type: 'string', format: 'uuid' },
        feedback: {
          type: 'string',
          enum: ['positive', 'negative', 'neutral'],
          example: 'positive',
        },
        comment: { type: 'string', maxLength: 1000 },
      },
    },
  })
  @ApiOkResponse({
    description: 'RAG feedback saved successfully',
    schema: apiSuccessResponseSchema({
      message: 'RAG feedback saved successfully',
      dataSchema: { nullable: true, example: null },
    }),
  })
  @ApiNotFoundResponse({
    description: 'RAG request log not found',
    schema: apiErrorResponseSchema({ message: 'RAG request log not found' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.OK)
  feedback(
    @CurrentUser() user: AuthUserResponse,
    @Body(new ZodValidationPipe(ragFeedbackSchema)) payload: RagFeedbackDto,
  ) {
    return this.ragService.feedback({
      userId: user.id,
      payload,
    });
  }
}
