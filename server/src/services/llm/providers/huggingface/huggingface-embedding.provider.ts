import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InferenceClient } from '@huggingface/inference';
import { InferenceClientInputError } from '@huggingface/inference';
import type {
  FeatureExtractionOutput,
  InferenceProviderOrPolicy,
} from '@huggingface/inference';

import llmConfig from '../../../../config/llm.config';
import ragConfig, { RagEmbeddingProvider } from '../../../../config/rag.config';
import vectorConfig from '../../../../config/vector.config';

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
    @Inject(llmConfig.KEY)
    private readonly llmConfiguration: ConfigType<typeof llmConfig>,
    @Inject(vectorConfig.KEY)
    private readonly vectorConfiguration: ConfigType<typeof vectorConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.llmConfiguration.HUGGINGFACE_API_KEY &&
      this.config.HUGGINGFACE_EMBEDDING_MODEL &&
      (this.llmConfiguration.HUGGINGFACE_ENDPOINT_URL ||
        this.llmConfiguration.HUGGINGFACE_INFERENCE_PROVIDER),
    );
  }

  getModelName(): string {
    return this.config.HUGGINGFACE_EMBEDDING_MODEL;
  }

  getDimensions(): number {
    return this.vectorConfiguration.QDRANT_VECTOR_SIZE;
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
      const vectors = await this.embedTexts(texts);
      this.validateVectorDimensions(vectors);

      if (vectors.length !== texts.length) {
        throw new Error('Hugging Face returned an invalid embedding count');
      }

      return {
        vectors,
        model: this.getModelName(),
        dimensions: this.getDimensions(),
      };
    } catch (error) {
      throw new ServiceUnavailableException({
        success: false,
        message: this.createUnavailableMessage(error),
        data: null,
      });
    }
  }

  async embedQuery(text: string): Promise<EmbeddingQueryResult> {
    try {
      const [vector] = await this.embedTexts([text]);
      this.validateVectorDimensions([vector]);

      if (vector.length === 0) {
        throw new Error('Hugging Face returned an empty embedding');
      }

      return {
        vector,
        model: this.getModelName(),
        dimensions: this.getDimensions(),
      };
    } catch (error) {
      throw new ServiceUnavailableException({
        success: false,
        message: this.createUnavailableMessage(error),
        data: null,
      });
    }
  }

  private async embedTexts(texts: string[]): Promise<number[][]> {
    const output = await this.createClient().featureExtraction({
      model: this.getModelName(),
      inputs: texts.map((text) => text.replaceAll('\n', ' ')),
      dimensions: this.getDimensions(),
      // provider: this.llmConfiguration
      //   .HUGGINGFACE_INFERENCE_PROVIDER as InferenceProviderOrPolicy,
    });

    return this.normalizeFeatureExtractionOutput(output, texts.length);
  }

  private createClient(): InferenceClient {
    const client = new InferenceClient(
      this.llmConfiguration.HUGGINGFACE_API_KEY,
    );

    if (this.llmConfiguration.HUGGINGFACE_ENDPOINT_URL) {
      return client.endpoint(this.llmConfiguration.HUGGINGFACE_ENDPOINT_URL);
    }

    return client;
  }

  private normalizeFeatureExtractionOutput(
    output: FeatureExtractionOutput,
    expectedCount: number,
  ): number[][] {
    if (this.isNumberVector(output)) {
      if (expectedCount === 1) {
        return [output];
      }

      throw new Error('Hugging Face returned one vector for multiple inputs');
    }

    if (this.isNumberMatrix(output)) {
      if (output.length === expectedCount) {
        return output;
      }

      if (expectedCount === 1) {
        return [this.meanPoolTokenVectors(output)];
      }
    }

    if (
      Array.isArray(output) &&
      output.length === expectedCount &&
      output.every((item) => this.isNumberMatrix(item))
    ) {
      return output.map((item) => this.meanPoolTokenVectors(item));
    }

    throw new Error('Hugging Face returned an unsupported embedding shape');
  }

  private meanPoolTokenVectors(tokenVectors: number[][]): number[] {
    if (tokenVectors.length === 0) {
      return [];
    }

    const firstTokenVector = tokenVectors[0];
    const pooledVector = firstTokenVector.map(() => 0);

    tokenVectors.forEach((tokenVector) => {
      if (tokenVector.length !== pooledVector.length) {
        throw new Error('Hugging Face returned inconsistent token dimensions');
      }

      tokenVector.forEach((value, index) => {
        pooledVector[index] += value;
      });
    });

    return pooledVector.map((value) => value / tokenVectors.length);
  }

  private isNumberVector(value: unknown): value is number[] {
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((item) => typeof item === 'number')
    );
  }

  private isNumberMatrix(value: unknown): value is number[][] {
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((item) => this.isNumberVector(item))
    );
  }

  private createUnavailableMessage(error: unknown): string {
    if (
      error instanceof InferenceClientInputError &&
      error.message.includes('inference provider information')
    ) {
      return [
        `Hugging Face does not expose inference-provider metadata for ${this.getModelName()}.`,
        'Use a model that is deployed by a Hugging Face Inference Provider, or configure HUGGINGFACE_ENDPOINT_URL for a dedicated endpoint/self-hosted service.',
      ].join(' ');
    }

    return 'Hugging Face embedding provider is unavailable';
  }

  private validateVectorDimensions(vectors: number[][]): void {
    const expectedDimensions = this.getDimensions();
    const hasInvalidVector = vectors.some(
      (vector) => vector.length !== expectedDimensions,
    );

    if (hasInvalidVector) {
      throw new Error(
        `Hugging Face embedding dimensions do not match QDRANT_VECTOR_SIZE=${expectedDimensions}`,
      );
    }
  }
}
