import { Inject, Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';

import vectorConfig from '../../config/vector.config';

import type { ConfigType } from '@nestjs/config';
import type { Schemas } from '@qdrant/js-client-rest';
import type { ChunkContentType } from '../../types/rag.types';

export type VectorPointPayload = {
  userId: string;
  documentId: string;
  chunkId: string;
  fileName: string;
  fileType: string;
  chunkIndex: number;
  pageNumber?: number;
  sectionTitle?: string;
  parentSectionId?: string;
  previousChunkId?: string;
  nextChunkId?: string;
  contentType: ChunkContentType;
  embeddingModel: string;
  embeddingDimensions: number;
};

export type VectorPoint = VectorPointPayload & {
  id: string;
  vector: number[];
};

export type VectorSearchResult = VectorPointPayload & {
  score: number;
};

type PayloadIndexDefinition = {
  fieldName: keyof Pick<
    VectorPointPayload,
    'userId' | 'documentId' | 'contentType' | 'embeddingModel'
  >;
  fieldSchema: Schemas['PayloadFieldSchema'];
};

const REQUIRED_PAYLOAD_INDEXES: PayloadIndexDefinition[] = [
  { fieldName: 'userId', fieldSchema: 'keyword' },
  { fieldName: 'documentId', fieldSchema: 'keyword' },
  { fieldName: 'contentType', fieldSchema: 'keyword' },
  { fieldName: 'embeddingModel', fieldSchema: 'keyword' },
];

@Injectable()
export class VectorStoreService {
  private readonly logger = new Logger(VectorStoreService.name);
  private readonly client: QdrantClient;

  constructor(
    @Inject(vectorConfig.KEY)
    private readonly config: ConfigType<typeof vectorConfig>,
  ) {
    this.client = new QdrantClient({
      url: this.config.QDRANT_URL,
      apiKey: this.config.QDRANT_API_KEY,
    });
  }

  async healthCheck(): Promise<void> {
    await this.client.collectionExists(this.config.QDRANT_COLLECTION);
  }

  async upsertDocumentVectors(points: VectorPoint[]): Promise<void> {
    if (points.length === 0) {
      return;
    }

    this.logger.debug(`Upserting ${points.length} document vectors`);
    this.validateVectorSize(points.map((point) => point.vector));

    await this.ensureCollection();

    await this.client.upsert(this.config.QDRANT_COLLECTION, {
      wait: true,
      points: points.map((point) => ({
        id: point.id,
        vector: point.vector,
        payload: {
          userId: point.userId,
          documentId: point.documentId,
          chunkId: point.chunkId,
          fileName: point.fileName,
          fileType: point.fileType,
          chunkIndex: point.chunkIndex,
          pageNumber: point.pageNumber,
          sectionTitle: point.sectionTitle,
          parentSectionId: point.parentSectionId,
          previousChunkId: point.previousChunkId,
          nextChunkId: point.nextChunkId,
          contentType: point.contentType,
          embeddingModel: point.embeddingModel,
          embeddingDimensions: point.embeddingDimensions,
        },
      })),
    });
  }

  async deleteDocumentVectors(params: {
    userId: string;
    documentId: string;
  }): Promise<void> {
    try {
      const result = await this.client.collectionExists(
        this.config.QDRANT_COLLECTION,
      );

      if (!result.exists) {
        return;
      }

      await this.client.delete(this.config.QDRANT_COLLECTION, {
        wait: true,
        filter: this.createDocumentFilter(params),
      });
    } catch (error) {
      if (this.isNotFoundError(error)) {
        return;
      }

      this.logger.warn(
        `Unable to delete Qdrant vectors for document ${params.documentId}: ${this.getErrorMessage(error)}`,
      );
    }
  }

  async searchSimilarChunks(params: {
    userId: string;
    documentIds: string[];
    vector: number[];
    limit: number;
    contentType?: ChunkContentType;
  }): Promise<VectorSearchResult[]> {
    if (params.documentIds.length === 0 || params.vector.length === 0) {
      return [];
    }

    try {
      this.validateVectorSize([params.vector]);
      const result = await this.client.collectionExists(
        this.config.QDRANT_COLLECTION,
      );

      if (!result.exists) {
        return [];
      }

      const points = await this.client.search(this.config.QDRANT_COLLECTION, {
        vector: params.vector,
        limit: params.limit,
        filter: this.createConversationFilter(params),
        with_payload: true,
        with_vector: false,
      });

      return points
        .map((point) =>
          this.toVectorSearchResult({
            payload: point.payload,
            score: point.score,
          }),
        )
        .filter((point): point is VectorSearchResult => Boolean(point));
    } catch (error) {
      if (this.isNotFoundError(error)) {
        return [];
      }

      this.logger.warn(
        `Unable to search Qdrant vectors: ${this.getErrorMessage(error)}`,
      );
      return [];
    }
  }

  private async ensureCollection(): Promise<void> {
    const result = await this.client.collectionExists(
      this.config.QDRANT_COLLECTION,
    );

    if (!result.exists) {
      await this.client.createCollection(this.config.QDRANT_COLLECTION, {
        vectors: {
          size: this.config.QDRANT_VECTOR_SIZE,
          distance: 'Cosine',
        },
      });
    }

    await this.ensurePayloadIndexes();
  }

  private async ensurePayloadIndexes(): Promise<void> {
    const collection = await this.client.getCollection(
      this.config.QDRANT_COLLECTION,
    );
    const existingPayloadSchema = collection.payload_schema ?? {};

    for (const indexDefinition of REQUIRED_PAYLOAD_INDEXES) {
      if (existingPayloadSchema[indexDefinition.fieldName]) {
        continue;
      }

      await this.client.createPayloadIndex(this.config.QDRANT_COLLECTION, {
        wait: true,
        field_name: indexDefinition.fieldName,
        field_schema: indexDefinition.fieldSchema,
      });
    }
  }

  private validateVectorSize(vectors: number[][]): void {
    const invalidVector = vectors.find(
      (vector) => vector.length !== this.config.QDRANT_VECTOR_SIZE,
    );

    if (!invalidVector) {
      return;
    }

    throw new Error(
      `Vector size ${invalidVector.length} does not match QDRANT_VECTOR_SIZE=${this.config.QDRANT_VECTOR_SIZE}`,
    );
  }

  private createDocumentFilter(params: {
    userId: string;
    documentId: string;
  }): Schemas['Filter'] {
    return {
      must: [
        {
          key: 'userId',
          match: { value: params.userId },
        },
        {
          key: 'documentId',
          match: { value: params.documentId },
        },
      ],
    };
  }

  private createConversationFilter(params: {
    userId: string;
    documentIds: string[];
    contentType?: ChunkContentType;
  }): Schemas['Filter'] {
    const must: Schemas['Condition'][] = [
      {
        key: 'userId',
        match: { value: params.userId },
      },
      {
        key: 'documentId',
        match: this.createDocumentIdMatch(params.documentIds),
      },
    ];

    if (params.contentType) {
      must.push({
        key: 'contentType',
        match: { value: params.contentType },
      });
    }

    return {
      must,
    };
  }

  private createDocumentIdMatch(documentIds: string[]): Schemas['Match'] {
    if (documentIds.length === 1) {
      return { value: documentIds[0] };
    }

    return { any: documentIds };
  }

  private toVectorSearchResult(params: {
    payload: Record<string, unknown> | null | undefined;
    score: number;
  }): VectorSearchResult | null {
    const payload = params.payload;

    if (!payload) {
      return null;
    }

    const userId = this.getPayloadString(payload, 'userId');
    const documentId = this.getPayloadString(payload, 'documentId');
    const chunkId = this.getPayloadString(payload, 'chunkId');
    const fileName = this.getPayloadString(payload, 'fileName');
    const fileType = this.getPayloadString(payload, 'fileType');
    const chunkIndex = this.getPayloadNumber(payload, 'chunkIndex');
    const contentType = this.getPayloadContentType(payload, 'contentType');
    const embeddingModel = this.getPayloadString(payload, 'embeddingModel');
    const embeddingDimensions = this.getPayloadNumber(
      payload,
      'embeddingDimensions',
    );

    if (
      !userId ||
      !documentId ||
      !chunkId ||
      !fileName ||
      !fileType ||
      chunkIndex === null ||
      !contentType ||
      !embeddingModel ||
      embeddingDimensions === null
    ) {
      return null;
    }

    return {
      userId,
      documentId,
      chunkId,
      fileName,
      fileType,
      chunkIndex,
      pageNumber: this.getPayloadOptionalNumber(payload, 'pageNumber'),
      sectionTitle: this.getPayloadOptionalString(payload, 'sectionTitle'),
      parentSectionId: this.getPayloadOptionalString(
        payload,
        'parentSectionId',
      ),
      previousChunkId: this.getPayloadOptionalString(
        payload,
        'previousChunkId',
      ),
      nextChunkId: this.getPayloadOptionalString(payload, 'nextChunkId'),
      contentType,
      embeddingModel,
      embeddingDimensions,
      score: params.score,
    };
  }

  private getPayloadString(
    payload: Record<string, unknown>,
    key: keyof VectorPointPayload,
  ): string | null {
    const value = payload[key];

    return typeof value === 'string' ? value : null;
  }

  private getPayloadNumber(
    payload: Record<string, unknown>,
    key: keyof VectorPointPayload,
  ): number | null {
    const value = payload[key];

    return typeof value === 'number' ? value : null;
  }

  private getPayloadOptionalString(
    payload: Record<string, unknown>,
    key: keyof VectorPointPayload,
  ): string | undefined {
    return this.getPayloadString(payload, key) ?? undefined;
  }

  private getPayloadOptionalNumber(
    payload: Record<string, unknown>,
    key: keyof VectorPointPayload,
  ): number | undefined {
    return this.getPayloadNumber(payload, key) ?? undefined;
  }

  private getPayloadContentType(
    payload: Record<string, unknown>,
    key: keyof VectorPointPayload,
  ): ChunkContentType | null {
    const value = payload[key];

    if (
      value === 'paragraph' ||
      value === 'table' ||
      value === 'image_ocr' ||
      value === 'code' ||
      value === 'heading' ||
      value === 'list'
    ) {
      return value;
    }

    return null;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown error';
  }

  private isNotFoundError(error: unknown): boolean {
    return this.getErrorMessage(error).toLowerCase().includes('not found');
  }
}
