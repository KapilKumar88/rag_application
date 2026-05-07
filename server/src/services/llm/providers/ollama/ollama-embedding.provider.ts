import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OllamaEmbeddings } from '@langchain/ollama';

import llmConfig from '../../../../config/llm.config';
import { RagEmbeddingProvider } from '../../../../config/rag.config';
import type {
  EmbeddingBatchResult,
  EmbeddingProvider,
  EmbeddingQueryResult,
} from '../embedding-provider';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class OllamaEmbeddingProvider implements EmbeddingProvider {
  readonly name = RagEmbeddingProvider.OLLAMA;

  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.OLLAMA_BASE_URL && this.config.OLLAMA_EMBEDDING_MODEL,
    );
  }

  getModelName(): string {
    return this.config.OLLAMA_EMBEDDING_MODEL;
  }

  getDimensions(): number {
    return 0;
  }

  async embedDocuments(texts: string[]): Promise<EmbeddingBatchResult> {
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
        message:
          'The local Ollama embedding model is unavailable. Please try again soon.',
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
        message:
          'The local Ollama embedding model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }

  private createEmbeddings(): OllamaEmbeddings {
    return new OllamaEmbeddings({
      baseUrl: this.config.OLLAMA_BASE_URL,
      model: this.config.OLLAMA_EMBEDDING_MODEL,
    });
  }
}
