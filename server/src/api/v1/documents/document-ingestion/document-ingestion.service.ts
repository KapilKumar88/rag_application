import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { EmbeddingService } from '../../../../services/llm/embedding.service';
import { VectorStoreService } from '../../../../services/vector/vector-store.service';
import { DocumentChunkerService } from '../chunk-document/document-chunker.service';
import { DocumentParserService } from '../parse-document/document-parser.service';
import { DocumentsRepository } from '../documents.repository';

import type { NewDocumentChunk } from '../../../../database/schemas/document-chunks.schema';
import type { NewDocumentParentSection } from '../../../../database/schemas/document-parent-sections.schema';
import type { NewDocumentTable } from '../../../../database/schemas/document-tables.schema';
import type { ChunkingResult } from '../chunk-document/document-chunker.service';

export type DocumentIngestionJob = {
  userId: string;
  documentId: string;
};

@Injectable()
export class DocumentIngestionService {
  private readonly logger = new Logger(DocumentIngestionService.name);

  constructor(
    private readonly documentsRepository: DocumentsRepository,
    private readonly parserService: DocumentParserService,
    private readonly chunkerService: DocumentChunkerService,
    private readonly vectorStoreService: VectorStoreService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async process(job: DocumentIngestionJob): Promise<void> {
    const document = await this.documentsRepository.findDocumentByIdForUser({
      userId: job.userId,
      documentId: job.documentId,
    });

    if (!document) {
      this.logger.warn(
        `Document ${job.documentId} was not found for ingestion`,
      );
      return;
    }

    try {
      await this.vectorStoreService.deleteDocumentVectors({
        userId: document.userId,
        documentId: document.id,
      });

      const parsedDocument = await this.parserService.parse({
        storagePath: document.storagePath,
        extension: document.extension,
      });
      const chunking =
        await this.chunkerService.chunkParsedDocument(parsedDocument);

      if (chunking.childChunks.length === 0) {
        throw new Error('Document does not contain extractable text');
      }

      const embeddings = await this.embeddingService.embedDocuments(
        chunking.childChunks.map((chunk) => chunk.content),
      );

      if (embeddings.vectors.length !== chunking.childChunks.length) {
        throw new Error('Embedding provider returned an invalid chunk count');
      }

      if (embeddings.vectors.some((embedding) => embedding.length === 0)) {
        throw new Error('Embedding provider returned an empty vector');
      }

      const indexedRows = this.createIndexedRows({
        userId: document.userId,
        documentId: document.id,
        fileName: document.originalFileName,
        fileType: document.extension,
        chunking,
        embeddingModel: embeddings.model,
        embeddingDimensions: embeddings.dimensions,
      });

      await this.vectorStoreService.upsertDocumentVectors(
        indexedRows.chunks.map((chunk, index) => ({
          id: chunk.qdrantPointId,
          vector: embeddings.vectors[index] ?? [],
          userId: document.userId,
          documentId: document.id,
          chunkId: chunk.id ?? chunk.qdrantPointId,
          fileName: document.originalFileName,
          fileType: document.extension,
          chunkIndex: chunk.chunkIndex,
          pageNumber: chunk.pageNumber ?? undefined,
          sectionTitle: chunk.sectionTitle ?? undefined,
          parentSectionId: chunk.parentSectionId ?? undefined,
          previousChunkId: chunk.previousChunkId ?? undefined,
          nextChunkId: chunk.nextChunkId ?? undefined,
          contentType: chunk.contentType ?? 'paragraph',
          embeddingModel: embeddings.model,
          embeddingDimensions: embeddings.dimensions,
        })),
      );

      await this.documentsRepository.replaceChunksAndMarkIndexed({
        userId: document.userId,
        documentId: document.id,
        parentSections: indexedRows.parentSections,
        chunks: indexedRows.chunks,
        tables: indexedRows.tables,
        embeddingModel: embeddings.model,
        embeddingDimensions: embeddings.dimensions,
        chunkingStrategy: 'structured-parent-child-v1',
      });
    } catch (error) {
      const message = this.toSafeErrorMessage(error);
      this.logger.error(`Document ingestion failed for ${document.id}`, error);

      await this.documentsRepository.markFailed({
        userId: document.userId,
        documentId: document.id,
        errorMessage: message,
      });
    }
  }

  private createIndexedRows(params: {
    userId: string;
    documentId: string;
    fileName: string;
    fileType: string;
    chunking: ChunkingResult;
    embeddingModel: string;
    embeddingDimensions: number;
  }): {
    parentSections: NewDocumentParentSection[];
    chunks: NewDocumentChunk[];
    tables: NewDocumentTable[];
  } {
    const parentIds = params.chunking.parentSections.map(() => randomUUID());
    const chunkIds = params.chunking.childChunks.map(() => randomUUID());
    const parentSections = params.chunking.parentSections.map(
      (section, index) => ({
        id: parentIds[index],
        userId: params.userId,
        documentId: params.documentId,
        title: section.title,
        content: section.content,
        pageStart: section.pageStart,
        pageEnd: section.pageEnd,
        tokenCount: section.tokenCount,
      }),
    );
    const chunks = params.chunking.childChunks.map((chunk, index) => {
      const chunkId = chunkIds[index] ?? randomUUID();
      const previousChunkId =
        chunk.previousChunkIndex === undefined
          ? undefined
          : chunkIds[chunk.previousChunkIndex];
      const nextChunkId =
        chunk.nextChunkIndex === undefined
          ? undefined
          : chunkIds[chunk.nextChunkIndex];

      return {
        id: chunkId,
        userId: params.userId,
        documentId: params.documentId,
        chunkIndex: index,
        content: chunk.content,
        qdrantPointId: chunkId,
        tokenCount: chunk.tokenCount,
        pageNumber: chunk.pageNumber,
        sectionTitle: chunk.sectionTitle,
        parentSectionId: parentIds[chunk.parentSectionIndex],
        previousChunkId,
        nextChunkId,
        contentType: chunk.contentType,
        fileName: params.fileName,
        fileType: params.fileType,
        embeddingModel: params.embeddingModel,
        embeddingDimensions: params.embeddingDimensions,
        sparseText: chunk.sparseText,
        metadata: {
          chunkingStrategy: 'structured-parent-child-v1',
        },
      };
    });
    const tables = params.chunking.tables.map((table) => ({
      id: randomUUID(),
      userId: params.userId,
      documentId: params.documentId,
      parentSectionId:
        table.parentSectionIndex === undefined
          ? undefined
          : parentIds[table.parentSectionIndex],
      title: table.title,
      pageNumber: table.pageNumber,
      columns: table.columns,
      rows: table.rows,
      rowCount: table.rows.length,
      textRepresentation: table.textRepresentation,
    }));

    return { parentSections, chunks, tables };
  }

  private toSafeErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message.trim()) {
      return error.message.slice(0, 500);
    }

    return 'Document ingestion failed';
  }
}
