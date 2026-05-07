import { Injectable } from '@nestjs/common';
import { and, count, desc, eq, ilike } from 'drizzle-orm';

import { documentChunks } from '../../../database/schemas/document-chunks.schema';
import { documentParentSections } from '../../../database/schemas/document-parent-sections.schema';
import { documentTables } from '../../../database/schemas/document-tables.schema';
import { documents } from '../../../database/schemas/documents.schema';
import { DatabaseService } from '../../../services/database/database.service';

import type {
  Document,
  DocumentStatus,
  NewDocument,
} from '../../../database/schemas/documents.schema';
import type { NewDocumentChunk } from '../../../database/schemas/document-chunks.schema';
import type { NewDocumentParentSection } from '../../../database/schemas/document-parent-sections.schema';
import type { NewDocumentTable } from '../../../database/schemas/document-tables.schema';

export type ListDocumentsParams = {
  userId: string;
  status?: DocumentStatus;
  search?: string;
  page: number;
  limit: number;
};

export type ListDocumentsResult = {
  items: Document[];
  total: number;
};

@Injectable()
export class DocumentsRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async createDocument(document: NewDocument): Promise<Document> {
    const [createdDocument] = await this.databaseService.instance
      .insert(documents)
      .values(document)
      .returning();

    return createdDocument;
  }

  async listDocuments(
    params: ListDocumentsParams,
  ): Promise<ListDocumentsResult> {
    const conditions = [
      eq(documents.userId, params.userId),
      params.status ? eq(documents.status, params.status) : undefined,
      params.search
        ? ilike(documents.originalFileName, `%${params.search}%`)
        : undefined,
    ].filter((condition) => Boolean(condition));
    const whereClause = and(...conditions);
    const offset = (params.page - 1) * params.limit;

    const [items, totalRows] = await Promise.all([
      this.databaseService.instance
        .select()
        .from(documents)
        .where(whereClause)
        .orderBy(desc(documents.createdAt))
        .limit(params.limit)
        .offset(offset),
      this.databaseService.instance
        .select({ value: count() })
        .from(documents)
        .where(whereClause),
    ]);

    return {
      items,
      total: totalRows[0]?.value ?? 0,
    };
  }

  async findDocumentByIdForUser(params: {
    userId: string;
    documentId: string;
  }): Promise<Document | null> {
    const [document] = await this.databaseService.instance
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.id, params.documentId),
          eq(documents.userId, params.userId),
        ),
      )
      .limit(1);

    return document ?? null;
  }

  async markProcessing(params: {
    userId: string;
    documentId: string;
  }): Promise<void> {
    await this.databaseService.instance.transaction(async (transaction) => {
      await transaction
        .delete(documentChunks)
        .where(
          and(
            eq(documentChunks.documentId, params.documentId),
            eq(documentChunks.userId, params.userId),
          ),
        );

      await transaction
        .delete(documentTables)
        .where(
          and(
            eq(documentTables.documentId, params.documentId),
            eq(documentTables.userId, params.userId),
          ),
        );

      await transaction
        .delete(documentParentSections)
        .where(
          and(
            eq(documentParentSections.documentId, params.documentId),
            eq(documentParentSections.userId, params.userId),
          ),
        );

      await transaction
        .update(documents)
        .set({
          status: 'processing',
          errorMessage: null,
          chunkCount: 0,
          vectorCount: 0,
          tableCount: 0,
          embeddingModel: null,
          embeddingDimensions: null,
          chunkingStrategy: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(documents.id, params.documentId),
            eq(documents.userId, params.userId),
          ),
        );
    });
  }

  async replaceChunksAndMarkIndexed(params: {
    userId: string;
    documentId: string;
    parentSections: NewDocumentParentSection[];
    chunks: NewDocumentChunk[];
    tables: NewDocumentTable[];
    embeddingModel: string;
    embeddingDimensions: number;
    chunkingStrategy: string;
  }): Promise<void> {
    await this.databaseService.instance.transaction(async (transaction) => {
      await transaction
        .delete(documentChunks)
        .where(
          and(
            eq(documentChunks.documentId, params.documentId),
            eq(documentChunks.userId, params.userId),
          ),
        );

      await transaction
        .delete(documentTables)
        .where(
          and(
            eq(documentTables.documentId, params.documentId),
            eq(documentTables.userId, params.userId),
          ),
        );

      await transaction
        .delete(documentParentSections)
        .where(
          and(
            eq(documentParentSections.documentId, params.documentId),
            eq(documentParentSections.userId, params.userId),
          ),
        );

      if (params.parentSections.length > 0) {
        await transaction
          .insert(documentParentSections)
          .values(params.parentSections);
      }

      if (params.chunks.length > 0) {
        await transaction.insert(documentChunks).values(params.chunks);
      }

      if (params.tables.length > 0) {
        await transaction.insert(documentTables).values(params.tables);
      }

      await transaction
        .update(documents)
        .set({
          status: 'indexed',
          errorMessage: null,
          chunkCount: params.chunks.length,
          vectorCount: params.chunks.length,
          tableCount: params.tables.length,
          embeddingModel: params.embeddingModel,
          embeddingDimensions: params.embeddingDimensions,
          chunkingStrategy: params.chunkingStrategy,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(documents.id, params.documentId),
            eq(documents.userId, params.userId),
          ),
        );
    });
  }

  async markFailed(params: {
    userId: string;
    documentId: string;
    errorMessage: string;
  }): Promise<void> {
    await this.databaseService.instance
      .update(documents)
      .set({
        status: 'failed',
        errorMessage: params.errorMessage,
        chunkCount: 0,
        vectorCount: 0,
        tableCount: 0,
        embeddingModel: null,
        embeddingDimensions: null,
        chunkingStrategy: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(documents.id, params.documentId),
          eq(documents.userId, params.userId),
        ),
      );
  }

  async deleteDocumentForUser(params: {
    userId: string;
    documentId: string;
  }): Promise<Document | null> {
    const [deletedDocument] = await this.databaseService.instance
      .delete(documents)
      .where(
        and(
          eq(documents.id, params.documentId),
          eq(documents.userId, params.userId),
        ),
      )
      .returning();

    return deletedDocument ?? null;
  }
}
