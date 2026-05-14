import { Injectable } from '@nestjs/common';

import type {
  ConfidenceInput,
  ConfidenceResult,
} from '../../../types/rag.types';

@Injectable()
export class ConfidenceService {
  calculate(input: ConfidenceInput): ConfidenceResult {
    const topChunk = input.chunks[0];
    let score = 0;
    const reasons: string[] = [];

    if (topChunk && topChunk.finalScore >= 0.65) {
      score += 35;
      reasons.push('strong reranked context');
    }

    if (input.chunks.length >= 3) {
      score += 20;
      reasons.push('multiple supporting chunks');
    }

    if (input.citations.length > 0) {
      score += 25;
      reasons.push('citations available');
    }

    if (input.queryIntent === 'exact_lookup' && topChunk?.sparseScore) {
      score += 15;
      reasons.push('exact lookup matched keyword context');
    }

    if (/not contain enough information|insufficient/i.test(input.answer)) {
      score = Math.min(score, 35);
      reasons.push('answer reports insufficient context');
    }

    if (input.sourceMarkerValidation && !input.sourceMarkerValidation.valid) {
      score = Math.min(score, 35);
      reasons.push(...input.sourceMarkerValidation.reasons);
    }

    return {
      level: this.toLevel(score),
      score,
      reasons,
    };
  }

  private toLevel(score: number): ConfidenceResult['level'] {
    if (score >= 70) {
      return 'high';
    }

    if (score >= 40) {
      return 'medium';
    }

    return 'low';
  }
}
