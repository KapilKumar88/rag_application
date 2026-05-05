import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import {
  EMBEDDING_PROVIDER,
  type EmbeddingProvider,
} from '../../../../services/llm/providers/embedding-provider';
import { VectorStoreService } from '../../../../services/vector/vector-store.service';
import { DocumentChunkerService } from '../chunk-document/document-chunker.service';
import { DocumentParserService } from '../parse-document/document-parser.service';
import { DocumentsRepository } from '../documents.repository';

import type { NewDocumentChunk } from '../../../../database/schemas/document-chunks.schema';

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
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddingProvider: EmbeddingProvider,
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

      const text = await this.parserService.extractText({
        storagePath: document.storagePath,
        extension: document.extension,
      });
      const chunks = await this.chunkerService.split(text);

      if (!chunks || chunks.length === 0) {
        throw new Error('Document does not contain extractable text');
      }

      const embeddings = await this.embeddingProvider.embedDocuments(chunks);

      if (embeddings.length !== chunks.length) {
        throw new Error('Embedding provider returned an invalid chunk count');
      }

      if (embeddings.some((embedding) => embedding.length === 0)) {
        throw new Error('Embedding provider returned an empty vector');
      }

      const chunkRows = this.createChunkRows({
        userId: document.userId,
        documentId: document.id,
        chunks,
      });

      await this.vectorStoreService.upsertDocumentVectors(
        chunkRows.map((chunk, index) => ({
          id: chunk.qdrantPointId,
          vector: embeddings[index] ?? [],
          userId: document.userId,
          documentId: document.id,
          chunkId: chunk.id ?? chunk.qdrantPointId,
          fileName: document.originalFileName,
          chunkIndex: chunk.chunkIndex,
        })),
      );

      await this.documentsRepository.replaceChunksAndMarkIndexed({
        userId: document.userId,
        documentId: document.id,
        chunks: chunkRows,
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

  private createChunkRows(params: {
    userId: string;
    documentId: string;
    chunks: string[];
  }): NewDocumentChunk[] {
    return params.chunks.map((content, index) => {
      const chunkId = randomUUID();

      return {
        id: chunkId,
        userId: params.userId,
        documentId: params.documentId,
        chunkIndex: index,
        content,
        qdrantPointId: chunkId,
        tokenCount: this.estimateTokenCount(content),
      };
    });
  }

  private estimateTokenCount(content: string): number {
    return Math.ceil(content.length / 4);
  }

  private toSafeErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message.trim()) {
      return error.message.slice(0, 500);
    }

    return 'Document ingestion failed';
  }
}
