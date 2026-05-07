import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  InferenceClient,
  type FeatureExtractionOutput,
  type InferenceProviderOrPolicy,
} from '@huggingface/inference';

import ragConfig, { RagEmbeddingProvider } from '../../../../config/rag.config';

import type {
  EmbeddingBatchResult,
  EmbeddingProvider,
  EmbeddingQueryResult,
} from '../embedding-provider';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class HuggingFaceEmbeddingProvider implements EmbeddingProvider {
  readonly name = RagEmbeddingProvider.HUGGINGFACE;

  constructor(
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config.HUGGINGFACE_EMBEDDING_MODEL);
  }

  getModelName(): string {
    return this.config.HUGGINGFACE_EMBEDDING_MODEL;
  }

  getDimensions(): number {
    return this.config.HUGGINGFACE_EMBEDDING_DIMENSIONS;
  }

  async embedDocuments(texts: string[]): Promise<EmbeddingBatchResult> {
    if (texts.length === 0) {
      return {
        vectors: [],
        model: this.getModelName(),
        dimensions: this.getDimensions(),
      };
    }

    try {
      const output = await this.createClient().featureExtraction({
        model: this.getModelName(),
        inputs: texts,
        provider: this.config
          .HUGGINGFACE_INFERENCE_PROVIDER as InferenceProviderOrPolicy,
      });
      const vectors = this.normalizeOutput(output, texts.length);

      if (vectors.length !== texts.length) {
        throw new Error('Hugging Face returned an invalid embedding count');
      }

      return {
        vectors,
        model: this.getModelName(),
        dimensions: vectors[0]?.length ?? this.getDimensions(),
      };
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Hugging Face embedding provider is unavailable',
        data: null,
      });
    }
  }

  async embedQuery(text: string): Promise<EmbeddingQueryResult> {
    try {
      const output = await this.createClient().featureExtraction({
        model: this.getModelName(),
        inputs: text,
        provider: this.config
          .HUGGINGFACE_INFERENCE_PROVIDER as InferenceProviderOrPolicy,
      });
      const vector = this.normalizeSingleEmbedding(output);

      if (vector.length === 0) {
        throw new Error('Hugging Face returned an empty embedding');
      }

      return {
        vector,
        model: this.getModelName(),
        dimensions: vector.length,
      };
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Hugging Face embedding provider is unavailable',
        data: null,
      });
    }
  }

  private createClient(): InferenceClient {
    if (this.config.HUGGINGFACE_ENDPOINT_URL) {
      return new InferenceClient(this.config.HUGGINGFACE_API_KEY, {
        endpointUrl: this.config.HUGGINGFACE_ENDPOINT_URL,
      });
    }

    return new InferenceClient(this.config.HUGGINGFACE_API_KEY);
  }

  private normalizeOutput(
    output: FeatureExtractionOutput,
    expectedCount: number,
  ): number[][] {
    const outputValue: unknown = output;

    if (expectedCount === 1) {
      return [this.normalizeSingleEmbedding(outputValue)];
    }

    if (!Array.isArray(outputValue)) {
      return [];
    }

    if (
      this.isNumberMatrix(outputValue) &&
      outputValue.length === expectedCount
    ) {
      return outputValue;
    }

    return outputValue
      .map((item) => this.normalizeSingleEmbedding(item))
      .filter((vector) => vector.length > 0);
  }

  private normalizeSingleEmbedding(value: unknown): number[] {
    if (this.isNumberVector(value)) {
      return value;
    }

    if (this.isNumberMatrix(value)) {
      return this.meanPool(value);
    }

    if (!Array.isArray(value)) {
      return [];
    }

    const nestedVectors = value
      .map((item) => this.normalizeSingleEmbedding(item))
      .filter((vector) => vector.length > 0);

    return this.meanPool(nestedVectors);
  }

  private isNumberVector(value: unknown): value is number[] {
    return (
      Array.isArray(value) &&
      value.every((item) => typeof item === 'number' && Number.isFinite(item))
    );
  }

  private isNumberMatrix(value: unknown): value is number[][] {
    return (
      Array.isArray(value) && value.every((item) => this.isNumberVector(item))
    );
  }

  private meanPool(vectors: number[][]): number[] {
    const dimension = vectors[0]?.length ?? 0;

    if (dimension === 0) {
      return [];
    }

    const validVectors = vectors.filter(
      (vector) => vector.length === dimension,
    );

    if (validVectors.length === 0) {
      return [];
    }

    return Array.from({ length: dimension }, (_, index) => {
      const total = validVectors.reduce(
        (sum, vector) => sum + vector[index],
        0,
      );

      return total / validVectors.length;
    });
  }
}
