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
      rrfK: this.config.RAG_RRF_K,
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
    rrfK: number;
  }): HybridSearchResult[] {
    const byChunkId = new Map<string, HybridSearchResult>();
    const denseScoreByChunkId = new Map(
      params.denseMatches.map((match) => [match.chunkId, match.score]),
    );
    const denseRankByChunkId = new Map(
      params.denseMatches.map((match, index) => [match.chunkId, index + 1]),
    );
    const sparseRankByChunkId = new Map(
      params.sparseRows.map((row, index) => [row.id, index + 1]),
    );

    for (const row of params.denseRows) {
      const denseScore = denseScoreByChunkId.get(row.id);
      const denseRank = denseRankByChunkId.get(row.id);
      const sparseRank = sparseRankByChunkId.get(row.id);

      byChunkId.set(row.id, {
        chunkId: row.id,
        documentId: row.documentId,
        text: row.content,
        metadata: this.toMetadata(row),
        denseScore,
        combinedScore: this.calculateReciprocalRankScore({
          denseRank,
          sparseRank,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
          rrfK: params.rrfK,
        }),
      });
    }

    for (const row of params.sparseRows) {
      const existing = byChunkId.get(row.id);
      const sparseScore = row.sparseScore ?? 0;
      const denseRank = denseRankByChunkId.get(row.id);
      const sparseRank = sparseRankByChunkId.get(row.id);

      if (existing) {
        existing.sparseScore = sparseScore;
        existing.combinedScore = this.calculateReciprocalRankScore({
          denseRank,
          sparseRank,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
          rrfK: params.rrfK,
        });
        continue;
      }

      byChunkId.set(row.id, {
        chunkId: row.id,
        documentId: row.documentId,
        text: row.content,
        metadata: this.toMetadata(row),
        sparseScore,
        combinedScore: this.calculateReciprocalRankScore({
          denseRank,
          sparseRank,
          denseWeight: params.denseWeight,
          sparseWeight: params.sparseWeight,
          rrfK: params.rrfK,
        }),
      });
    }

    return Array.from(byChunkId.values()).sort(
      (left, right) => right.combinedScore - left.combinedScore,
    );
  }

  private calculateReciprocalRankScore(params: {
    denseRank?: number;
    sparseRank?: number;
    denseWeight: number;
    sparseWeight: number;
    rrfK: number;
  }): number {
    const denseScore = this.calculateWeightedRankScore({
      rank: params.denseRank,
      weight: params.denseWeight,
      rrfK: params.rrfK,
    });
    const sparseScore = this.calculateWeightedRankScore({
      rank: params.sparseRank,
      weight: params.sparseWeight,
      rrfK: params.rrfK,
    });
    const maxScore =
      (params.denseWeight + params.sparseWeight) / (params.rrfK + 1);

    if (maxScore === 0) {
      return 0;
    }

    return (denseScore + sparseScore) / maxScore;
  }

  private calculateWeightedRankScore(params: {
    rank?: number;
    weight: number;
    rrfK: number;
  }): number {
    if (!params.rank) {
      return 0;
    }

    return params.weight / (params.rrfK + params.rank);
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
