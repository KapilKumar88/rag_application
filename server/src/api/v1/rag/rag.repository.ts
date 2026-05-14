import { Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';

import {
  chatConversationDocuments,
  documentChunks,
  documentParentSections,
  documents,
  ragEvaluationLogs,
} from '../../../database/schemas';
import { DatabaseService } from '../../../services/database/database.service';

import type {
  ChunkContentType,
  Citation,
  ConfidenceLevel,
  QueryIntent,
  RagFeedbackValue,
  RagStageLatencies,
  TokenUsage,
} from '../../../types/rag.types';
import type { Document } from '../../../database/schemas/documents.schema';
import type { DocumentChunk } from '../../../database/schemas/document-chunks.schema';
import type { DocumentParentSection } from '../../../database/schemas/document-parent-sections.schema';

export type RagChunkRecord = {
  id: string;
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  pageNumber: number | null;
  sectionTitle: string | null;
  parentSectionId: string | null;
  previousChunkId: string | null;
  nextChunkId: string | null;
  contentType: ChunkContentType;
  language: string | null;
  fileName: string;
  fileType: string;
  documentType: string | null;
  embeddingModel: string | null;
  embeddingDimensions: number | null;
  sparseText: string | null;
  createdAt: Date;
  sparseScore?: number;
};

export type RagLogInput = {
  requestId: string;
  userId: string;
  conversationId?: string;
  question: string;
  queryIntent: QueryIntent;
  rewrittenQuery?: string;
  generatedQueries?: string[];
  retrievedChunkIds: string[];
  rerankedChunkIds: string[];
  finalChunkIds: string[];
  answer: string;
  citations: Citation[];
  confidence: ConfidenceLevel;
  confidenceScore: number;
  latencyMs: number;
  stageLatencies: RagStageLatencies;
  tokenUsage?: TokenUsage;
  modelUsed: string;
  embeddingModelUsed: string;
};

@Injectable()
export class RagRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findIndexedDocumentsForUser(params: {
    userId: string;
    documentIds?: string[];
  }): Promise<Document[]> {
    const conditions = [
      eq(documents.userId, params.userId),
      eq(documents.status, 'indexed'),
      params.documentIds && params.documentIds.length > 0
        ? inArray(documents.id, params.documentIds)
        : undefined,
    ].filter((condition) => Boolean(condition));

    return this.databaseService.instance
      .select()
      .from(documents)
      .where(and(...conditions));
  }

  async findConversationDocumentIdsForUser(params: {
    userId: string;
    conversationId: string;
  }): Promise<string[]> {
    const rows = await this.databaseService.instance
      .select({ documentId: chatConversationDocuments.documentId })
      .from(chatConversationDocuments)
      .where(
        and(
          eq(chatConversationDocuments.userId, params.userId),
          eq(chatConversationDocuments.conversationId, params.conversationId),
        ),
      );

    return rows.map((row) => row.documentId);
  }

  async findChunksByIdsForUser(params: {
    userId: string;
    chunkIds: string[];
  }): Promise<RagChunkRecord[]> {
    if (params.chunkIds.length === 0) {
      return [];
    }

    const rows = await this.databaseService.instance
      .select()
      .from(documentChunks)
      .where(
        and(
          eq(documentChunks.userId, params.userId),
          inArray(documentChunks.id, params.chunkIds),
        ),
      );

    return rows.map((row) => this.toChunkRecord(row));
  }

  async searchSparseChunks(params: {
    userId: string;
    documentIds: string[];
    query: string;
    limit: number;
    contentType?: ChunkContentType;
  }): Promise<RagChunkRecord[]> {
    if (params.documentIds.length === 0 || !params.query.trim()) {
      return [];
    }

    const tsQuery = sql`websearch_to_tsquery('simple', ${params.query})`;
    const textVector = sql`to_tsvector('simple', coalesce(${documentChunks.sparseText}, ${documentChunks.content}))`;
    const score = sql<number>`ts_rank_cd(${textVector}, ${tsQuery})`;
    const conditions = [
      eq(documentChunks.userId, params.userId),
      inArray(documentChunks.documentId, params.documentIds),
      sql`${textVector} @@ ${tsQuery}`,
      params.contentType
        ? eq(documentChunks.contentType, params.contentType)
        : undefined,
    ].filter((condition) => Boolean(condition));

    const rows = await this.databaseService.instance
      .select({
        chunk: documentChunks,
        score,
      })
      .from(documentChunks)
      .where(and(...conditions))
      .orderBy(desc(score))
      .limit(params.limit);

    return rows.map((row) => ({
      ...this.toChunkRecord(row.chunk),
      sparseScore: row.score,
    }));
  }

  async findParentSectionsByIdsForUser(params: {
    userId: string;
    parentSectionIds: string[];
  }): Promise<DocumentParentSection[]> {
    if (params.parentSectionIds.length === 0) {
      return [];
    }

    return this.databaseService.instance
      .select()
      .from(documentParentSections)
      .where(
        and(
          eq(documentParentSections.userId, params.userId),
          inArray(documentParentSections.id, params.parentSectionIds),
        ),
      );
  }

  async createEvaluationLog(params: RagLogInput): Promise<void> {
    await this.databaseService.instance.insert(ragEvaluationLogs).values({
      requestId: params.requestId,
      userId: params.userId,
      conversationId: params.conversationId,
      question: params.question,
      queryIntent: params.queryIntent,
      rewrittenQuery: params.rewrittenQuery,
      generatedQueries: params.generatedQueries,
      retrievedChunkIds: params.retrievedChunkIds,
      rerankedChunkIds: params.rerankedChunkIds,
      finalChunkIds: params.finalChunkIds,
      answer: params.answer,
      citations: params.citations.map((citation) => ({ ...citation })),
      confidence: params.confidence,
      confidenceScore: params.confidenceScore,
      latencyMs: params.latencyMs,
      stageLatencies: params.stageLatencies,
      tokenUsage: params.tokenUsage
        ? {
            promptTokens: params.tokenUsage.promptTokens,
            completionTokens: params.tokenUsage.completionTokens,
            totalTokens: params.tokenUsage.totalTokens,
          }
        : undefined,
      modelUsed: params.modelUsed,
      embeddingModelUsed: params.embeddingModelUsed,
    });
  }

  async updateFeedback(params: {
    requestId: string;
    userId: string;
    feedback: RagFeedbackValue;
    comment?: string;
  }): Promise<boolean> {
    const rows = await this.databaseService.instance
      .update(ragEvaluationLogs)
      .set({
        userFeedback: params.feedback,
        userFeedbackComment: params.comment,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(ragEvaluationLogs.requestId, params.requestId),
          eq(ragEvaluationLogs.userId, params.userId),
        ),
      )
      .returning({ requestId: ragEvaluationLogs.requestId });

    return rows.length > 0;
  }

  private toChunkRecord(row: DocumentChunk): RagChunkRecord {
    return {
      id: row.id,
      documentId: row.documentId,
      userId: row.userId,
      chunkIndex: row.chunkIndex,
      content: row.content,
      tokenCount: row.tokenCount,
      pageNumber: row.pageNumber,
      sectionTitle: row.sectionTitle,
      parentSectionId: row.parentSectionId,
      previousChunkId: row.previousChunkId,
      nextChunkId: row.nextChunkId,
      contentType: row.contentType,
      language: row.language,
      fileName: row.fileName,
      fileType: row.fileType,
      documentType: row.documentType,
      embeddingModel: row.embeddingModel,
      embeddingDimensions: row.embeddingDimensions,
      sparseText: row.sparseText,
      createdAt: row.createdAt,
    };
  }
}
