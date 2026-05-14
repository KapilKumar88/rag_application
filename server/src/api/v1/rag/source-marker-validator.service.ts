import { Injectable } from '@nestjs/common';

import type {
  Citation,
  SourceMarkerValidationResult,
} from '../../../types/rag.types';

@Injectable()
export class SourceMarkerValidatorService {
  validate(params: {
    answer: string;
    citations: Citation[];
  }): SourceMarkerValidationResult {
    if (this.isInsufficientContextAnswer(params.answer)) {
      return this.createValidResult();
    }

    const allowedSourceIds = new Set(
      params.citations
        .map((citation) => citation.sourceId)
        .filter((sourceId): sourceId is string => Boolean(sourceId)),
    );
    const referencedSourceIds = this.extractSourceIds(params.answer);
    const invalidSourceIds = referencedSourceIds.filter(
      (sourceId) => !allowedSourceIds.has(sourceId),
    );
    const uncitedSentenceCount = this.countUncitedSentences(params.answer);
    const reasons: string[] = [];

    if (referencedSourceIds.length === 0 && params.citations.length > 0) {
      reasons.push('answer has no source markers');
    }

    if (invalidSourceIds.length > 0) {
      reasons.push('answer references unknown source markers');
    }

    if (uncitedSentenceCount > 0) {
      reasons.push('answer has factual sentences without source markers');
    }

    return {
      valid: reasons.length === 0,
      referencedSourceIds,
      invalidSourceIds,
      uncitedSentenceCount,
      reasons,
    };
  }

  private createValidResult(): SourceMarkerValidationResult {
    return {
      valid: true,
      referencedSourceIds: [],
      invalidSourceIds: [],
      uncitedSentenceCount: 0,
      reasons: [],
    };
  }

  private extractSourceIds(answer: string): string[] {
    const sourceIds = new Set<string>();
    const matches = answer.matchAll(/\[(S\d+)\]/gi);

    for (const match of matches) {
      const sourceId = match[1]?.toUpperCase();

      if (sourceId) {
        sourceIds.add(sourceId);
      }
    }

    return Array.from(sourceIds);
  }

  private countUncitedSentences(answer: string): number {
    return this.splitSentences(answer).filter(
      (sentence) => !/\[S\d+\]/i.test(sentence),
    ).length;
  }

  private splitSentences(answer: string): string[] {
    return (answer.match(/[^.!?\n]+[.!?]?(?:\s*\[S\d+\])*/gi) ?? [])
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0)
      .filter((sentence) => !this.isConfidencePrefix(sentence));
  }

  private isConfidencePrefix(sentence: string): boolean {
    return /^based on the available documents,?$/i.test(sentence);
  }

  private isInsufficientContextAnswer(answer: string): boolean {
    return /not contain enough information|insufficient/i.test(answer);
  }
}
