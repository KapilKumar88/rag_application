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
import { SourceMarkerValidatorService } from '../source-marker-validator.service';

import type { GeneratedAnswer } from '../answer-generator.service';
import type { HybridRetrievalOutput } from '../hybrid-retriever.service';
import type { Document } from '../../../../database/schemas/documents.schema';
import type {
  Citation,
  ConfidenceResult,
  HybridSearchResult,
  QueryUnderstandingResult,
  RagPipelineInput,
  RagPipelineResult,
  RagStageLatencies,
  RerankedChunk,
} from '../../../../types/rag.types';
import type { ConfigType } from '@nestjs/config';

type RetrievalOutput = {
  candidates: HybridSearchResult[];
  embeddingModel: string;
};

type PreparedRagPipeline = {
  startedAt: number;
  requestId: string;
  input: RagPipelineInput;
  understanding: QueryUnderstandingResult;
  retrievalQueries: string[];
  retrieval: RetrievalOutput;
  reranked: RerankedChunk[];
  finalChunks: RerankedChunk[];
  citations: Citation[];
  stageLatencies: RagStageLatencies;
};

export type RagPipelineStreamEvent =
  | {
      type: 'retrieval_complete';
      usedChunks: string[];
    }
  | {
      type: 'token';
      content: string;
    }
  | {
      type: 'result';
      result: RagPipelineResult;
    };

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
    private readonly sourceMarkerValidator: SourceMarkerValidatorService,
    private readonly ragLogger: RagLoggerService,
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async run(input: RagPipelineInput): Promise<RagPipelineResult> {
    const prepared = await this.prepare(input);
    const generationStartedAt = Date.now();
    const generation = await this.answerGenerator.generate({
      question: input.question,
      chunks: prepared.finalChunks,
      model: input.model,
      signal: input.signal,
    });
    prepared.stageLatencies.generationMs = Date.now() - generationStartedAt;

    console.log('Generated answer:', generation);

    return this.finalize(prepared, generation);
  }

  async *stream(
    input: RagPipelineInput,
  ): AsyncIterable<RagPipelineStreamEvent> {
    const prepared = await this.prepare(input);
    const streamPrefix = this.createStreamingConfidencePrefix(prepared);
    let rawAnswer = '';
    let generationResult: GeneratedAnswer | null = null;
    const generationStartedAt = Date.now();

    yield {
      type: 'retrieval_complete',
      usedChunks: prepared.finalChunks.map((chunk) => chunk.chunkId),
    };

    if (streamPrefix) {
      yield {
        type: 'token',
        content: streamPrefix,
      };
    }

    for await (const event of this.answerGenerator.stream({
      question: input.question,
      chunks: prepared.finalChunks,
      model: input.model,
      signal: input.signal,
    })) {
      if (event.type === 'token') {
        rawAnswer = `${rawAnswer}${event.content}`;
        yield event;
        continue;
      }

      generationResult = {
        ...event.result,
        answer: `${streamPrefix}${event.result.answer}`,
      };
    }
    prepared.stageLatencies.generationMs = Date.now() - generationStartedAt;

    if (input.signal?.aborted) {
      return;
    }

    const generation = generationResult ?? {
      answer: `${streamPrefix}${rawAnswer}`.trim(),
      modelUsed: input.model ?? 'unknown',
    };
    const result = await this.finalize(prepared, generation);

    yield {
      type: 'result',
      result,
    };
  }

  private async prepare(input: RagPipelineInput): Promise<PreparedRagPipeline> {
    const startedAt = Date.now();
    const requestId = randomUUID();
    const stageLatencies: RagStageLatencies = {};
    const documentResolutionStartedAt = Date.now();
    const documents = await this.resolveDocuments(input);
    stageLatencies.documentResolutionMs =
      Date.now() - documentResolutionStartedAt;
    const documentIds = documents.map((document) => document.id);

    console.log('Resolved document IDs:', documentIds);

    const queryUnderstandingStartedAt = Date.now();
    const understanding = this.queryUnderstanding.understand(
      input.question,
      documentIds,
    );
    stageLatencies.queryUnderstandingMs =
      Date.now() - queryUnderstandingStartedAt;

    console.log('Query understanding result:', understanding);

    const queryExpansionStartedAt = Date.now();
    const retrievalQueries = this.createRetrievalQueries(
      input.question,
      understanding,
    );
    const routedDocumentIds = this.routeDocumentIdsByReference({
      documents,
      understanding,
    });
    stageLatencies.queryExpansionMs = Date.now() - queryExpansionStartedAt;

    console.log('Retrieval queries:', retrievalQueries);

    const retrievalStartedAt = Date.now();
    const retrieval = await this.retrieveCandidates({
      input,
      documentIds: routedDocumentIds,
      understanding,
      retrievalQueries,
    });
    stageLatencies.retrievalMs = Date.now() - retrievalStartedAt;

    console.log('Retrieved candidates:', retrieval.candidates);

    const rerankingStartedAt = Date.now();
    const reranked = this.reranker.rerank({
      query: understanding.rewrittenQuery ?? input.question,
      candidates: retrieval.candidates,
      topK: this.config.RAG_RERANK_TOP_K,
    });
    stageLatencies.rerankingMs = Date.now() - rerankingStartedAt;

    console.log('Reranked candidates:', reranked);

    const parentEnrichmentStartedAt = Date.now();
    const enrichedChunks = await this.parentChildRetriever.enrich({
      userId: input.userId,
      chunks: reranked.slice(0, this.config.RAG_FINAL_CONTEXT_MAX),
    });
    const finalChunks = this.applyMinimumContextGate({
      chunks: enrichedChunks,
      understanding,
    });
    stageLatencies.parentEnrichmentMs = Date.now() - parentEnrichmentStartedAt;

    console.log('Final chunks after parent-child enrichment:', finalChunks);

    const citationStartedAt = Date.now();
    const citations = this.citationService.createCitations(finalChunks);
    stageLatencies.citationMs = Date.now() - citationStartedAt;
    console.log('Citations:', citations);

    return {
      startedAt,
      requestId,
      input,
      understanding,
      retrievalQueries,
      retrieval,
      reranked,
      finalChunks,
      citations,
      stageLatencies,
    };
  }

  private async finalize(
    prepared: PreparedRagPipeline,
    generation: GeneratedAnswer,
  ): Promise<RagPipelineResult> {
    const sourceMarkerValidationStartedAt = Date.now();
    const sourceMarkerValidation = this.sourceMarkerValidator.validate({
      answer: generation.answer,
      citations: prepared.citations,
    });
    prepared.stageLatencies.sourceMarkerValidationMs =
      Date.now() - sourceMarkerValidationStartedAt;
    const confidenceStartedAt = Date.now();
    const confidence = this.confidenceService.calculate({
      queryIntent: prepared.understanding.intent,
      chunks: prepared.finalChunks,
      citations: prepared.citations,
      answer: generation.answer,
      sourceMarkerValidation,
    });
    prepared.stageLatencies.confidenceMs = Date.now() - confidenceStartedAt;

    console.log('Confidence calculation:', confidence);

    const latencyMs = Date.now() - prepared.startedAt;
    const result: RagPipelineResult = {
      requestId: prepared.requestId,
      answer: this.applyConfidencePrefix(generation.answer, confidence.level),
      citations: prepared.citations,
      confidence: confidence.level,
      usedChunks: prepared.finalChunks.map((chunk) => chunk.chunkId),
      tokenUsage: generation.tokenUsage,
      queryIntent: prepared.understanding.intent,
      rewrittenQuery: prepared.understanding.rewrittenQuery,
      generatedQueries:
        prepared.retrievalQueries.length > 1
          ? prepared.retrievalQueries.slice(1)
          : undefined,
      retrievedChunkIds: prepared.retrieval.candidates.map(
        (chunk) => chunk.chunkId,
      ),
      rerankedChunkIds: prepared.reranked.map((chunk) => chunk.chunkId),
      finalChunkIds: prepared.finalChunks.map((chunk) => chunk.chunkId),
      modelUsed: generation.modelUsed,
      embeddingModelUsed: prepared.retrieval.embeddingModel,
      latencyMs,
      stageLatencies: prepared.stageLatencies,
    };

    await this.ragLogger.logRequest({
      requestId: prepared.requestId,
      userId: prepared.input.userId,
      conversationId: prepared.input.conversationId,
      question: prepared.input.question,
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
      stageLatencies: result.stageLatencies,
      tokenUsage: result.tokenUsage,
      modelUsed: result.modelUsed,
      embeddingModelUsed: result.embeddingModelUsed,
    });

    return result;
  }

  private async resolveDocuments(input: RagPipelineInput): Promise<Document[]> {
    if (input.documentIds && input.documentIds.length > 0) {
      return this.ragRepository.findIndexedDocumentsForUser({
        userId: input.userId,
        documentIds: input.documentIds,
      });
    }

    if (input.conversationId) {
      const conversationDocumentIds =
        await this.ragRepository.findConversationDocumentIdsForUser({
          userId: input.userId,
          conversationId: input.conversationId,
        });
      return this.ragRepository.findIndexedDocumentsForUser({
        userId: input.userId,
        documentIds: conversationDocumentIds,
      });
    }

    return this.ragRepository.findIndexedDocumentsForUser({
      userId: input.userId,
    });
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

  private routeDocumentIdsByReference(params: {
    documents: Document[];
    understanding: QueryUnderstandingResult;
  }): string[] {
    const documentIds = params.documents.map((document) => document.id);
    const documentRefs = params.understanding.detectedDocumentRefs ?? [];

    if (documentRefs.length === 0) {
      return documentIds;
    }

    const normalizedRefs = new Set(
      documentRefs.map((reference) => this.normalizeDocumentName(reference)),
    );
    const matchedDocumentIds = params.documents
      .filter((document) =>
        this.documentMatchesReferences(document, normalizedRefs),
      )
      .map((document) => document.id);

    if (matchedDocumentIds.length === 0) {
      return documentIds;
    }

    return matchedDocumentIds;
  }

  private documentMatchesReferences(
    document: Document,
    normalizedRefs: Set<string>,
  ): boolean {
    return [document.originalFileName, document.storedFileName]
      .filter((name): name is string => Boolean(name))
      .map((name) => this.normalizeDocumentName(name))
      .some((name) => normalizedRefs.has(name));
  }

  private normalizeDocumentName(name: string): string {
    return name.trim().toLowerCase();
  }

  private async retrieveCandidates(params: {
    input: RagPipelineInput;
    documentIds: string[];
    understanding: QueryUnderstandingResult;
    retrievalQueries: string[];
  }): Promise<{ candidates: HybridSearchResult[]; embeddingModel: string }> {
    const retrievals = await this.runWithConcurrency(
      params.retrievalQueries,
      this.config.RAG_RETRIEVAL_CONCURRENCY,
      (query) => this.retrieveForQuery(params, query),
    );

    return this.mergeRetrievals(retrievals.flat());
  }

  private async retrieveForQuery(
    params: {
      input: RagPipelineInput;
      documentIds: string[];
      understanding: QueryUnderstandingResult;
    },
    query: string,
  ): Promise<HybridRetrievalOutput[]> {
    const baseInput = {
      query,
      userId: params.input.userId,
      documentIds: params.documentIds,
      topK: this.config.RAG_INITIAL_TOP_K,
      denseWeight: params.understanding.shouldUseKeywordBoost
        ? 0.35
        : undefined,
      sparseWeight: params.understanding.shouldUseKeywordBoost
        ? 0.65
        : undefined,
    };
    const baseRetrieval = await this.hybridRetriever.search(baseInput);

    if (!params.understanding.shouldUseTableSearch) {
      return [baseRetrieval];
    }

    const tableRetrieval = await this.hybridRetriever.search({
      ...baseInput,
      filters: { contentType: 'table' },
    });

    return [baseRetrieval, this.boostTableRetrieval(tableRetrieval)];
  }

  private async runWithConcurrency<TInput, TResult>(
    items: TInput[],
    concurrency: number,
    worker: (item: TInput) => Promise<TResult>,
  ): Promise<TResult[]> {
    const results: TResult[] = [];
    let nextIndex = 0;

    async function runWorker(): Promise<void> {
      while (nextIndex < items.length) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        results[currentIndex] = await worker(items[currentIndex]);
      }
    }

    const workerCount = Math.min(concurrency, items.length);
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    return results;
  }

  private mergeRetrievals(
    retrievals: Array<{
      results: HybridSearchResult[];
      embeddingModel: string;
    }>,
  ): { candidates: HybridSearchResult[]; embeddingModel: string } {
    const candidates = new Map<string, HybridSearchResult>();
    let embeddingModel = '';

    for (const retrieval of retrievals) {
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

  private boostTableRetrieval(
    retrieval: HybridRetrievalOutput,
  ): HybridRetrievalOutput {
    return {
      ...retrieval,
      results: retrieval.results.map((result) => ({
        ...result,
        combinedScore:
          result.combinedScore * this.config.RAG_TABLE_RESULT_BOOST,
      })),
    };
  }

  private applyMinimumContextGate(params: {
    chunks: RerankedChunk[];
    understanding: QueryUnderstandingResult;
  }): RerankedChunk[] {
    const requiredChunkCount = this.getRequiredContextChunkCount(
      params.understanding,
    );

    if (params.chunks.length >= requiredChunkCount) {
      return params.chunks;
    }

    return [];
  }

  private getRequiredContextChunkCount(
    understanding: QueryUnderstandingResult,
  ): number {
    if (
      understanding.intent === 'exact_lookup' ||
      understanding.intent === 'specific_document_question' ||
      understanding.intent === 'table_or_number_question' ||
      understanding.intent === 'code_or_api_question'
    ) {
      return 1;
    }

    return this.config.RAG_FINAL_CONTEXT_MIN;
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

  private createStreamingConfidencePrefix(
    prepared: PreparedRagPipeline,
  ): string {
    const confidence = this.calculatePreGenerationConfidence(prepared);

    if (confidence.level === 'medium') {
      return 'Based on the available documents, ';
    }

    if (confidence.level === 'low' && prepared.finalChunks.length > 0) {
      return 'The selected documents do not contain enough information to answer that confidently. ';
    }

    return '';
  }

  private calculatePreGenerationConfidence(
    prepared: PreparedRagPipeline,
  ): ConfidenceResult {
    return this.confidenceService.calculate({
      queryIntent: prepared.understanding.intent,
      chunks: prepared.finalChunks,
      citations: prepared.citations,
      answer: '',
    });
  }
}
