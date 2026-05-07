import { Injectable } from '@nestjs/common';

import { RagRepository } from './rag.repository';

import type { ChunkContentType } from '../../../types/rag.types';
import type { RagChunkRecord } from './rag.repository';

@Injectable()
export class SparseRetrieverService {
  constructor(private readonly ragRepository: RagRepository) {}

  search(params: {
    query: string;
    userId: string;
    documentIds: string[];
    topK: number;
    contentType?: ChunkContentType;
  }): Promise<RagChunkRecord[]> {
    return this.ragRepository.searchSparseChunks({
      userId: params.userId,
      documentIds: params.documentIds,
      query: params.query,
      limit: params.topK,
      contentType: params.contentType,
    });
  }
}
