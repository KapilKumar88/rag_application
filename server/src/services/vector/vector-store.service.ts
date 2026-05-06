import { Inject, Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';

import vectorConfig from '../../config/vector.config';

import type { ConfigType } from '@nestjs/config';
import type { Schemas } from '@qdrant/js-client-rest';

export type VectorPointPayload = {
  userId: string;
  documentId: string;
  chunkId: string;
  fileName: string;
  chunkIndex: number;
};

export type VectorPoint = VectorPointPayload & {
  id: string;
  vector: number[];
};

export type VectorSearchResult = VectorPointPayload & {
  score: number;
};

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

  async upsertDocumentVectors(points: VectorPoint[]): Promise<void> {
    if (points.length === 0) {
      return;
    }

    await this.ensureCollection(points[0].vector.length);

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
          chunkIndex: point.chunkIndex,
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
  }): Promise<VectorSearchResult[]> {
    if (params.documentIds.length === 0 || params.vector.length === 0) {
      return [];
    }

    try {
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

  private async ensureCollection(vectorSize: number): Promise<void> {
    const result = await this.client.collectionExists(
      this.config.QDRANT_COLLECTION,
    );

    if (result.exists) {
      return;
    }

    await this.client.createCollection(this.config.QDRANT_COLLECTION, {
      vectors: {
        size: vectorSize,
        distance: 'Cosine',
      },
    });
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
  }): Schemas['Filter'] {
    return {
      must: [
        {
          key: 'userId',
          match: { value: params.userId },
        },
        {
          key: 'documentId',
          match:
            params.documentIds.length === 1
              ? { value: params.documentIds[0] }
              : { any: params.documentIds },
        },
      ],
    };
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
    const chunkIndex = this.getPayloadNumber(payload, 'chunkIndex');

    if (
      !userId ||
      !documentId ||
      !chunkId ||
      !fileName ||
      chunkIndex === null
    ) {
      return null;
    }

    return {
      userId,
      documentId,
      chunkId,
      fileName,
      chunkIndex,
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
