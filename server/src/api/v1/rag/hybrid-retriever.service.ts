import { Inject, Injectable } from '@nestjs/common';

import ragConfig from '../../../config/rag.config';
import { DenseRetrieverService } from './dense-retriever.service';
import { RagRepository, type RagChunkRecord } from './rag.repository';
import { SparseRetrieverService } from './sparse-retriever.service';

import type {
  ChunkMetadata,
  HybridSearchInput,
  HybridSearchResult,
} from '../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';
import type { VectorSearchResult } from '../../../services/vector/vector-store.service';

export type HybridRetrievalOutput = {
  results: HybridSearchResult[];
  embeddingModel: string;
};

@Injectable()
export class HybridRetrieverService {
  constructor(
    private readonly denseRetriever: DenseRetrieverService,
    private readonly sparseRetriever: SparseRetrieverService,
    private readonly ragRepository: RagRepository,
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async search(input: HybridSearchInput): Promise<HybridRetrievalOutput> {
    const topK = input.topK ?? this.config.RAG_INITIAL_TOP_K;
    const denseWeight = input.denseWeight ?? this.config.RAG_DENSE_WEIGHT;
    const sparseWeight = input.sparseWeight ?? this.config.RAG_SPARSE_WEIGHT;
    const documentIds = input.documentIds ?? [];
    const contentType = input.filters?.contentType;
    const [denseResult, sparseRows] = await Promise.all([
      this.denseRetriever.search({
        query: input.query,
        userId: input.userId,
        documentIds,
        topK,
        contentType,
      }),
      this.sparseRetriever.search({
        query: input.query,
        userId: input.userId,
        documentIds,
        topK,
        contentType,
      }),
    ]);
    const denseChunkIds = denseResult.matches.map((match) => match.chunkId);
    const denseRows = await this.ragRepository.findChunksByIdsForUser({
      userId: input.userId,
      chunkIds: denseChunkIds,
    });
    const merged = this.mergeResults({
      denseMatches: denseResult.matches,
      denseRows,
      sparseRows,
      denseWeight,
      sparseWeight,
    });

    return {
      results: merged.slice(0, topK),
      embeddingModel: denseResult.embeddingModel,
    };
  }

  private mergeResults(params: {
    denseMatches: VectorSearchResult[];
    denseRows: RagChunkRecord[];
    sparseRows: RagChunkRecord[];
    denseWeight: number;
    sparseWeight: number;
  }): HybridSearchResult[] {
    const byChunkId = new Map<string, HybridSearchResult>();
    const denseScoreByChunkId = new Map(
      params.denseMatches.map((match) => [match.chunkId, match.score]),
    );

    for (const row of params.denseRows) {
      const denseScore = denseScoreByChunkId.get(row.id);

      byChunkId.set(row.id, {
        chunkId: row.id,
        documentId: row.documentId,
        text: row.content,
        metadata: this.toMetadata(row),
        denseScore,
        combinedScore: this.calculateCombinedScore({
          denseScore,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
        }),
      });
    }

    for (const row of params.sparseRows) {
      const existing = byChunkId.get(row.id);
      const sparseScore = row.sparseScore ?? 0;

      if (existing) {
        existing.sparseScore = sparseScore;
        existing.combinedScore = this.calculateCombinedScore({
          denseScore: existing.denseScore,
          sparseScore,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
        });
        continue;
      }

      byChunkId.set(row.id, {
        chunkId: row.id,
        documentId: row.documentId,
        text: row.content,
        metadata: this.toMetadata(row),
        sparseScore,
        combinedScore: this.calculateCombinedScore({
          sparseScore,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
        }),
      });
    }

    return Array.from(byChunkId.values()).sort(
      (left, right) => right.combinedScore - left.combinedScore,
    );
  }

  private calculateCombinedScore(params: {
    denseScore?: number;
    sparseScore?: number;
    denseWeight: number;
    sparseWeight: number;
  }): number {
    const denseScore = params.denseScore ?? 0;
    const sparseScore = params.sparseScore ?? 0;

    return denseScore * params.denseWeight + sparseScore * params.sparseWeight;
  }

  private toMetadata(row: RagChunkRecord): ChunkMetadata {
    return {
      chunkId: row.id,
      documentId: row.documentId,
      userId: row.userId,
      fileName: row.fileName,
      fileType: row.fileType,
      pageNumber: row.pageNumber ?? undefined,
      sectionTitle: row.sectionTitle ?? undefined,
      documentType: row.documentType ?? undefined,
      contentType: row.contentType,
      language: row.language ?? undefined,
      createdAt: row.createdAt.toISOString(),
      parentSectionId: row.parentSectionId ?? undefined,
      previousChunkId: row.previousChunkId ?? undefined,
      nextChunkId: row.nextChunkId ?? undefined,
    };
  }
}
