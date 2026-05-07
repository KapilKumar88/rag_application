import { Inject, Injectable } from '@nestjs/common';

import ragConfig from '../../../config/rag.config';
import { RagRepository } from './rag.repository';

import type { RerankedChunk } from '../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class ParentChildRetrieverService {
  constructor(
    private readonly ragRepository: RagRepository,
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async enrich(params: {
    userId: string;
    chunks: RerankedChunk[];
  }): Promise<RerankedChunk[]> {
    const parentIds = Array.from(
      new Set(
        params.chunks
          .map((chunk) => chunk.metadata.parentSectionId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const parents = await this.ragRepository.findParentSectionsByIdsForUser({
      userId: params.userId,
      parentSectionIds: parentIds,
    });
    const usedParents = new Set<string>();
    let tokenBudget = this.config.RAG_CONTEXT_TOKEN_BUDGET;

    return params.chunks.map((chunk) => {
      const parentId = chunk.metadata.parentSectionId;
      const parent = parents.find((section) => section.id === parentId);

      if (
        !parent ||
        usedParents.has(parent.id) ||
        parent.tokenCount <= 0 ||
        parent.tokenCount > tokenBudget
      ) {
        tokenBudget -= this.estimateTokenCount(chunk.text);
        return chunk;
      }

      usedParents.add(parent.id);
      tokenBudget -= parent.tokenCount;

      return {
        ...chunk,
        text: parent.content,
        metadata: {
          ...chunk.metadata,
          sectionTitle: parent.title ?? chunk.metadata.sectionTitle,
          pageNumber: parent.pageStart ?? chunk.metadata.pageNumber,
        },
      };
    });
  }

  private estimateTokenCount(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
