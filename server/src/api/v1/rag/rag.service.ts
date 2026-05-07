import { Injectable } from '@nestjs/common';

import { RagFeedbackService } from './rag-feedback.service';
import { RagPipelineRouterService } from './rag-pipeline/rag-pipeline-router.service';

import type { AskRagDto } from './dto/ask-rag.dto';
import type { RagFeedbackDto } from './dto/rag-feedback.dto';
import type { ApiSuccessResponse } from '../../../types/auth-response.types';
import type { RagAnswer } from '../../../types/rag.types';

@Injectable()
export class RagService {
  constructor(
    private readonly pipelineRouter: RagPipelineRouterService,
    private readonly feedbackService: RagFeedbackService,
  ) {}

  async ask(params: {
    userId: string;
    payload: AskRagDto;
  }): Promise<ApiSuccessResponse<RagAnswer>> {
    const result = await this.pipelineRouter.run({
      userId: params.userId,
      question: params.payload.question,
      documentIds: params.payload.documentIds,
      conversationId: params.payload.conversationId,
      model: params.payload.model,
    });

    return {
      success: true,
      message: 'RAG answer generated successfully',
      data: {
        requestId: result.requestId,
        answer: result.answer,
        citations: result.citations,
        confidence: result.confidence,
        usedChunks: result.usedChunks,
        tokenUsage: result.tokenUsage,
      },
    };
  }

  async feedback(params: {
    userId: string;
    payload: RagFeedbackDto;
  }): Promise<ApiSuccessResponse<null>> {
    await this.feedbackService.updateFeedback({
      userId: params.userId,
      requestId: params.payload.requestId,
      feedback: params.payload.feedback,
      comment: params.payload.comment,
    });

    return {
      success: true,
      message: 'RAG feedback saved successfully',
      data: null,
    };
  }
}
