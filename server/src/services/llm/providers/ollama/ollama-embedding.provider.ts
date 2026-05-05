import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OllamaEmbeddings } from '@langchain/ollama';

import llmConfig from '../../../../config/llm.config';
import type { EmbeddingProvider } from '../embedding-provider';
import type { ConfigType } from '@nestjs/config';

@Injectable()
export class OllamaEmbeddingProvider implements EmbeddingProvider {
  constructor(
    @Inject(llmConfig.KEY)
    private readonly config: ConfigType<typeof llmConfig>,
  ) {}

  async embedDocuments(texts: string[]): Promise<number[][]> {
    try {
      return await this.createEmbeddings().embedDocuments(texts);
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message:
          'The local Ollama embedding model is unavailable. Please try again soon.',
        data: null,
      });
    }
  }

  async embedQuery(text: string): Promise<number[]> {
    try {
      return await this.createEmbeddings().embedQuery(text);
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
