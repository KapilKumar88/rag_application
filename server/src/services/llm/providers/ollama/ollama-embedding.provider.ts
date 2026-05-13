import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OllamaEmbeddings } from '@langchain/ollama';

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
export class OllamaEmbeddingProvider implements EmbeddingProvider {
  readonly name = RagEmbeddingProvider.OLLAMA;

  constructor(
    @Inject(llmConfig.KEY)
    private readonly llmConfiguration: ConfigType<typeof llmConfig>,
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
    @Inject(vectorConfig.KEY)
    private readonly vectorConfiguration: ConfigType<typeof vectorConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.llmConfiguration.OLLAMA_BASE_URL &&
      this.config.OLLAMA_EMBEDDING_MODEL,
    );
  }

  getModelName(): string {
    return this.config.OLLAMA_EMBEDDING_MODEL;
  }

  getDimensions(): number {
    return this.vectorConfiguration.QDRANT_VECTOR_SIZE;
  }

  async embedDocuments(texts: string[]): Promise<EmbeddingBatchResult> {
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
        message:
          'The local Ollama embedding model is unavailable. Please try again soon.',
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
        message:
          'The local Ollama embedding model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }

  private createEmbeddings(): OllamaEmbeddings {
    return new OllamaEmbeddings({
      baseUrl: this.llmConfiguration.OLLAMA_BASE_URL,
      model: this.config.OLLAMA_EMBEDDING_MODEL,
      dimensions: this.getDimensions(),
    });
  }

  private validateVectorDimensions(vectors: number[][]): void {
    const expectedDimensions = this.getDimensions();
    const hasInvalidVector = vectors.some(
      (vector) => vector.length !== expectedDimensions,
    );

    if (hasInvalidVector) {
      throw new Error(
        `Ollama embedding dimensions do not match QDRANT_VECTOR_SIZE=${expectedDimensions}`,
      );
    }
  }
}
