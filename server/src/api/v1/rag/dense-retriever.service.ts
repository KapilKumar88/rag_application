import { Injectable } from '@nestjs/common';

import { EmbeddingService } from '../../../services/llm/embedding.service';
import { VectorStoreService } from '../../../services/vector/vector-store.service';

import type { ChunkContentType } from '../../../types/rag.types';
import type { VectorSearchResult } from '../../../services/vector/vector-store.service';

export type DenseRetrievalResult = {
  matches: VectorSearchResult[];
  embeddingModel: string;
};

@Injectable()
export class DenseRetrieverService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStoreService: VectorStoreService,
  ) {}

  async search(params: {
    query: string;
    userId: string;
    documentIds: string[];
    topK: number;
    contentType?: ChunkContentType;
  }): Promise<DenseRetrievalResult> {
    const embedding = await this.embeddingService.embedQuery(params.query);
    const matches = await this.vectorStoreService.searchSimilarChunks({
      userId: params.userId,
      documentIds: params.documentIds,
      vector: embedding.vector,
      limit: params.topK,
      contentType: params.contentType,
    });

    return {
      matches,
      embeddingModel: embedding.model,
    };
  }
}
