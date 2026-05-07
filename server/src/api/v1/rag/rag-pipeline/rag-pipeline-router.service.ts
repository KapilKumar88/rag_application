import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import ragConfig from '../../../../config/rag.config';
import { AnswerGeneratorService } from '../answer-generator.service';
import { CitationService } from '../citation.service';
import { ConfidenceService } from '../confidence.service';
import { HybridRetrieverService } from '../hybrid-retriever.service';
import { ParentChildRetrieverService } from '../parent-child-retriever.service';
import { QueryExpansionService } from '../query-expansion.service';
import { QueryUnderstandingService } from '../query-understanding.service';
import { RagLoggerService } from '../rag-logger.service';
import { RagRepository } from '../rag.repository';
import { RerankerService } from '../reranker.service';

import type {
  HybridSearchResult,
  QueryUnderstandingResult,
  RagPipelineInput,
  RagPipelineResult,
} from '../../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class RagPipelineRouterService {
  constructor(
    private readonly ragRepository: RagRepository,
    private readonly queryUnderstanding: QueryUnderstandingService,
    private readonly queryExpansion: QueryExpansionService,
    private readonly hybridRetriever: HybridRetrieverService,
    private readonly reranker: RerankerService,
    private readonly parentChildRetriever: ParentChildRetrieverService,
    private readonly answerGenerator: AnswerGeneratorService,
    private readonly citationService: CitationService,
    private readonly confidenceService: ConfidenceService,
    private readonly ragLogger: RagLoggerService,
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async run(input: RagPipelineInput): Promise<RagPipelineResult> {
    const startedAt = Date.now();
    const requestId = randomUUID();
    const documentIds = await this.resolveDocumentIds(input);
    const understanding = this.queryUnderstanding.understand(
      input.question,
      documentIds,
    );
    const retrievalQueries = this.createRetrievalQueries(
      input.question,
      understanding,
    );
    const retrieval = await this.retrieveCandidates({
      input,
      documentIds,
      understanding,
      retrievalQueries,
    });
    const reranked = this.reranker.rerank({
      query: understanding.rewrittenQuery ?? input.question,
      candidates: retrieval.candidates,
      topK: this.config.RAG_RERANK_TOP_K,
    });
    const finalChunks = await this.parentChildRetriever.enrich({
      userId: input.userId,
      chunks: reranked.slice(0, this.config.RAG_FINAL_CONTEXT_MAX),
    });
    const generation = await this.answerGenerator.generate({
      question: input.question,
      chunks: finalChunks,
      model: input.model,
    });
    const citations = this.citationService.createCitations(finalChunks);
    const confidence = this.confidenceService.calculate({
      queryIntent: understanding.intent,
      chunks: finalChunks,
      citations,
      answer: generation.answer,
    });
    const latencyMs = Date.now() - startedAt;
    const result: RagPipelineResult = {
      requestId,
      answer: this.applyConfidencePrefix(generation.answer, confidence.level),
      citations,
      confidence: confidence.level,
      usedChunks: finalChunks.map((chunk) => chunk.chunkId),
      tokenUsage: generation.tokenUsage,
      queryIntent: understanding.intent,
      rewrittenQuery: understanding.rewrittenQuery,
      generatedQueries:
        retrievalQueries.length > 1 ? retrievalQueries.slice(1) : undefined,
      retrievedChunkIds: retrieval.candidates.map((chunk) => chunk.chunkId),
      rerankedChunkIds: reranked.map((chunk) => chunk.chunkId),
      finalChunkIds: finalChunks.map((chunk) => chunk.chunkId),
      modelUsed: generation.modelUsed,
      embeddingModelUsed: retrieval.embeddingModel,
      latencyMs,
    };

    await this.ragLogger.logRequest({
      requestId,
      userId: input.userId,
      conversationId: input.conversationId,
      question: input.question,
      queryIntent: result.queryIntent,
      rewrittenQuery: result.rewrittenQuery,
      generatedQueries: result.generatedQueries,
      retrievedChunkIds: result.retrievedChunkIds,
      rerankedChunkIds: result.rerankedChunkIds,
      finalChunkIds: result.finalChunkIds,
      answer: result.answer,
      citations: result.citations,
      confidence: result.confidence,
      confidenceScore: confidence.score,
      latencyMs,
      tokenUsage: result.tokenUsage,
      modelUsed: result.modelUsed,
      embeddingModelUsed: result.embeddingModelUsed,
    });

    return result;
  }

  private async resolveDocumentIds(input: RagPipelineInput): Promise<string[]> {
    if (input.documentIds && input.documentIds.length > 0) {
      const documents = await this.ragRepository.findIndexedDocumentsForUser({
        userId: input.userId,
        documentIds: input.documentIds,
      });

      return documents.map((document) => document.id);
    }

    if (input.conversationId) {
      const conversationDocumentIds =
        await this.ragRepository.findConversationDocumentIdsForUser({
          userId: input.userId,
          conversationId: input.conversationId,
        });
      const documents = await this.ragRepository.findIndexedDocumentsForUser({
        userId: input.userId,
        documentIds: conversationDocumentIds,
      });

      return documents.map((document) => document.id);
    }

    const documents = await this.ragRepository.findIndexedDocumentsForUser({
      userId: input.userId,
    });

    return documents.map((document) => document.id);
  }

  private createRetrievalQueries(
    question: string,
    understanding: QueryUnderstandingResult,
  ): string[] {
    if (!understanding.shouldUseMultiQuery) {
      return [understanding.rewrittenQuery ?? question];
    }

    return this.queryExpansion.expand(question);
  }

  private async retrieveCandidates(params: {
    input: RagPipelineInput;
    documentIds: string[];
    understanding: QueryUnderstandingResult;
    retrievalQueries: string[];
  }): Promise<{ candidates: HybridSearchResult[]; embeddingModel: string }> {
    const candidates = new Map<string, HybridSearchResult>();
    let embeddingModel = '';

    for (const query of params.retrievalQueries) {
      const retrieval = await this.hybridRetriever.search({
        query,
        userId: params.input.userId,
        documentIds: params.documentIds,
        topK: this.config.RAG_INITIAL_TOP_K,
        filters: params.understanding.shouldUseTableSearch
          ? { contentType: 'table' }
          : undefined,
        denseWeight: params.understanding.shouldUseKeywordBoost
          ? 0.35
          : undefined,
        sparseWeight: params.understanding.shouldUseKeywordBoost
          ? 0.65
          : undefined,
      });

      embeddingModel = retrieval.embeddingModel || embeddingModel;

      for (const result of retrieval.results) {
        const existing = candidates.get(result.chunkId);

        if (!existing || result.combinedScore > existing.combinedScore) {
          candidates.set(result.chunkId, result);
        }
      }
    }

    return {
      candidates: Array.from(candidates.values()).sort(
        (left, right) => right.combinedScore - left.combinedScore,
      ),
      embeddingModel,
    };
  }

  private applyConfidencePrefix(answer: string, level: string): string {
    if (
      level === 'medium' &&
      !/^based on the available documents/i.test(answer)
    ) {
      return `Based on the available documents, ${answer}`;
    }

    if (
      level === 'low' &&
      !/not contain enough information|insufficient/i.test(answer)
    ) {
      return `The selected documents do not contain enough information to answer that confidently. ${answer}`;
    }

    return answer;
  }
}
