import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { DocumentFileValidator } from './document-validator/document-file.validator';
import { DocumentIngestionQueueService } from './document-ingestion/document-ingestion-queue.service';
import { DocumentStorageService } from './storage/document-storage.service';
import { DocumentsRepository } from './documents.repository';
import { VectorStoreService } from '../../../services/vector/vector-store.service';

import type { ListDocumentsDto } from './dto/list-documents.dto';
import type { ApiSuccessResponse } from '../../../types/auth-response.types';
import type {
  DocumentListResponse,
  DocumentResponse,
} from '../../../types/document-response.types';
import type { Document } from '../../../database/schemas/documents.schema';
import type { UploadedDocumentFile } from '../../../types/uploaded-file.types';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly documentsRepository: DocumentsRepository,
    private readonly fileValidator: DocumentFileValidator,
    private readonly storageService: DocumentStorageService,
    private readonly ingestionQueueService: DocumentIngestionQueueService,
    private readonly vectorStoreService: VectorStoreService,
  ) {}

  async uploadDocument(params: {
    userId: string;
    file: UploadedDocumentFile | undefined;
  }): Promise<ApiSuccessResponse<DocumentResponse>> {
    const validatedFile = this.fileValidator.validate(params.file);
    const file = params.file as UploadedDocumentFile;
    const documentId = randomUUID();

    const storedFile = await this.storageService.save({
      userId: params.userId,
      documentId,
      originalFileName: file.originalname,
      buffer: file.buffer,
    });

    try {
      const document = await this.documentsRepository.createDocument({
        id: documentId,
        userId: params.userId,
        originalFileName: file.originalname,
        storedFileName: storedFile.storedFileName,
        storagePath: storedFile.storagePath,
        mimeType: validatedFile.mimeType,
        extension: validatedFile.extension,
        sizeBytes: file.size,
        status: 'processing',
      });

      await this.ingestionQueueService.schedule({
        userId: params.userId,
        documentId: document.id,
      });

      const currentDocument =
        await this.documentsRepository.findDocumentByIdForUser({
          userId: params.userId,
          documentId: document.id,
        });

      return {
        success: true,
        message: 'Document uploaded successfully',
        data: this.toDocumentResponse(currentDocument ?? document),
      };
    } catch (error) {
      await this.storageService.deleteFile(storedFile.storagePath);
      throw error;
    }
  }

  async listDocuments(params: {
    userId: string;
    query: ListDocumentsDto;
  }): Promise<ApiSuccessResponse<DocumentListResponse>> {
    const result = await this.documentsRepository.listDocuments({
      userId: params.userId,
      status: params.query.status,
      search: params.query.search,
      page: params.query.page,
      limit: params.query.limit,
    });
    const totalPages = Math.max(
      1,
      Math.ceil(result.total / params.query.limit),
    );

    return {
      success: true,
      message: 'Documents retrieved successfully',
      data: {
        items: result.items.map((document) =>
          this.toDocumentResponse(document),
        ),
        pagination: {
          page: params.query.page,
          limit: params.query.limit,
          total: result.total,
          totalPages,
        },
      },
    };
  }

  async getDocument(params: {
    userId: string;
    documentId: string;
  }): Promise<ApiSuccessResponse<DocumentResponse>> {
    const document = await this.getDocumentOrThrow(params);

    return {
      success: true,
      message: 'Document retrieved successfully',
      data: this.toDocumentResponse(document),
    };
  }

  async reindexDocument(params: {
    userId: string;
    documentId: string;
  }): Promise<ApiSuccessResponse<DocumentResponse>> {
    const document = await this.getDocumentOrThrow(params);

    await this.documentsRepository.markProcessing(params);
    await this.ingestionQueueService.schedule(params);

    return {
      success: true,
      message: 'Document re-indexing started',
      data: this.toDocumentResponse({
        ...document,
        status: 'processing',
        errorMessage: null,
        chunkCount: 0,
        vectorCount: 0,
        tableCount: 0,
        embeddingModel: null,
        embeddingDimensions: null,
        updatedAt: new Date(),
      }),
    };
  }

  async deleteDocument(params: {
    userId: string;
    documentId: string;
  }): Promise<ApiSuccessResponse<null>> {
    const deletedDocument =
      await this.documentsRepository.deleteDocumentForUser(params);

    if (!deletedDocument) {
      throw this.createNotFoundException();
    }

    await this.vectorStoreService.deleteDocumentVectors({
      userId: params.userId,
      documentId: params.documentId,
    });
    await this.storageService.deleteFile(deletedDocument.storagePath);

    return {
      success: true,
      message: 'Document deleted successfully',
      data: null,
    };
  }

  private async getDocumentOrThrow(params: {
    userId: string;
    documentId: string;
  }): Promise<Document> {
    const document =
      await this.documentsRepository.findDocumentByIdForUser(params);

    if (!document) {
      throw this.createNotFoundException();
    }

    return document;
  }

  private createNotFoundException(): NotFoundException {
    return new NotFoundException({
      success: false,
      message: 'Document not found',
      data: null,
    });
  }

  private toDocumentResponse(document: Document): DocumentResponse {
    return {
      id: document.id,
      originalFileName: document.originalFileName,
      mimeType: document.mimeType,
      extension: document.extension,
      sizeBytes: document.sizeBytes,
      status: document.status,
      errorMessage: document.errorMessage,
      chunkCount: document.chunkCount,
      vectorCount: document.vectorCount,
      tableCount: document.tableCount,
      embeddingModel: document.embeddingModel,
      embeddingDimensions: document.embeddingDimensions,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };
  }
}
