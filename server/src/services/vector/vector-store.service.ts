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
