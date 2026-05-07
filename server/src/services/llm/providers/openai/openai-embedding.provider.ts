import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OpenAIEmbeddings } from '@langchain/openai';

import ragConfig, { RagEmbeddingProvider } from '../../../../config/rag.config';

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
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config.OPENAI_API_KEY);
  }

  getModelName(): string {
    return this.config.RAG_EMBEDDING_MODEL;
  }

  getDimensions(): number {
    return this.config.RAG_EMBEDDING_DIMENSIONS;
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

      return {
        vectors,
        model: this.getModelName(),
        dimensions: vectors[0]?.length ?? this.getDimensions(),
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

      return {
        vector,
        model: this.getModelName(),
        dimensions: vector.length,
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
      apiKey: this.config.OPENAI_API_KEY,
      model: this.getModelName(),
      dimensions: this.getDimensions(),
      configuration: {
        baseURL: this.config.OPENAI_BASE_URL,
      },
    });
  }
}
