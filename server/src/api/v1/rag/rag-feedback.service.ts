import { Injectable, NotFoundException } from '@nestjs/common';

import { RagRepository } from './rag.repository';

import type { RagFeedbackValue } from '../../../types/rag.types';

@Injectable()
export class RagFeedbackService {
  constructor(private readonly ragRepository: RagRepository) {}

  async updateFeedback(params: {
    requestId: string;
    userId: string;
    feedback: RagFeedbackValue;
    comment?: string;
  }): Promise<void> {
    const updated = await this.ragRepository.updateFeedback(params);

    if (!updated) {
      throw new NotFoundException({
        success: false,
        message: 'RAG request log not found',
        data: null,
      });
    }
  }
}
