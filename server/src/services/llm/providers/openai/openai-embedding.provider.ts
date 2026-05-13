import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OpenAIEmbeddings } from '@langchain/openai';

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
export class OpenAiEmbeddingProvider implements EmbeddingProvider {
  readonly name = RagEmbeddingProvider.OPENAI;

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
      this.llmConfiguration.OPENAI_API_KEY &&
      this.llmConfiguration.OPENAI_BASE_URL &&
      this.config.OPENAI_EMBEDDING_MODEL,
    );
  }

  getModelName(): string {
    return this.config.OPENAI_EMBEDDING_MODEL;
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
      const vectors = await this.createEmbeddings().embedDocuments(texts);
      this.validateVectorDimensions(vectors);

      return {
        vectors,
        model: this.getModelName(),
        dimensions: this.getDimensions(),
      };
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message: 'OpenAI embedding provider is unavailable',
        data: null,
      });
    }
  }

  async embedQuery(text: string): Promise<EmbeddingQueryResult> {
    try {
      const vector = await this.createEmbeddings().embedQuery(text);
      this.validateVectorDimensions([vector]);

      return {
        vector,
        model: this.getModelName(),
        dimensions: this.getDimensions(),
      };
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message: 'OpenAI embedding provider is unavailable',
        data: null,
      });
    }
  }

  private createEmbeddings(): OpenAIEmbeddings {
    return new OpenAIEmbeddings({
      apiKey: this.llmConfiguration.OPENAI_API_KEY,
      model: this.getModelName(),
      dimensions: this.getDimensions(),
      configuration: {
        baseURL: this.llmConfiguration.OPENAI_BASE_URL,
      },
    });
  }

  private validateVectorDimensions(vectors: number[][]): void {
    const expectedDimensions = this.getDimensions();
    const hasInvalidVector = vectors.some(
      (vector) => vector.length !== expectedDimensions,
    );

    if (hasInvalidVector) {
      throw new Error(
        `OpenAI embedding dimensions do not match QDRANT_VECTOR_SIZE=${expectedDimensions}`,
      );
    }
  }
}
