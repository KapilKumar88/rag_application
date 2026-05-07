import { Inject, Injectable, Logger } from '@nestjs/common';

import ragConfig, { RagRerankerProvider } from '../../../config/rag.config';

import type { RerankInput, RerankedChunk } from '../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class RerankerService {
  private readonly logger = new Logger(RerankerService.name);

  constructor(
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  rerank(input: RerankInput): RerankedChunk[] {
    try {
      if (this.config.RAG_RERANKER_PROVIDER === RagRerankerProvider.DISABLED) {
        return this.fallback(input);
      }

      const queryTerms = this.toTerms(input.query);

      return input.candidates
        .map((candidate) => {
          const rerankScore = this.calculateLexicalScore(
            queryTerms,
            candidate.text,
          );

          return {
            ...candidate,
            rerankScore,
            finalScore: candidate.combinedScore * 0.5 + rerankScore * 0.5,
          };
        })
        .sort((left, right) => right.finalScore - left.finalScore)
        .slice(0, input.topK);
    } catch (error) {
      this.logger.warn(
        `Reranker failed, using retrieval score fallback`,
        error,
      );
      return this.fallback(input);
    }
  }

  private fallback(input: RerankInput): RerankedChunk[] {
    return input.candidates
      .map((candidate) => ({
        ...candidate,
        finalScore: candidate.combinedScore,
      }))
      .sort((left, right) => right.finalScore - left.finalScore)
      .slice(0, input.topK);
  }

  private calculateLexicalScore(queryTerms: string[], text: string): number {
    if (queryTerms.length === 0) {
      return 0;
    }

    const textTerms = new Set(this.toTerms(text));
    const matches = queryTerms.filter((term) => textTerms.has(term));

    return matches.length / queryTerms.length;
  }

  private toTerms(value: string): string[] {
    return value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((term) => term.length > 2);
  }
}
