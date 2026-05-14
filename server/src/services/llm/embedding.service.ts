import { Inject, Injectable } from '@nestjs/common';

import ragConfig, { RagEmbeddingProvider } from '../../config/rag.config';
import {
  EMBEDDING_PROVIDERS,
  type EmbeddingBatchResult,
  type EmbeddingProvider,
  type EmbeddingQueryResult,
} from './providers/embedding-provider';

import type { ConfigType } from '@nestjs/config';

@Injectable()
export class EmbeddingService {
  constructor(
    @Inject(EMBEDDING_PROVIDERS)
    private readonly providers: EmbeddingProvider[],
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async embedDocuments(texts: string[]): Promise<EmbeddingBatchResult> {
    if (texts.length === 0) {
      const provider = this.getSelectedProvider();

      return {
        vectors: [],
        model: this.getConfiguredModelName(),
        dimensions: this.getConfiguredDimensions(provider),
      };
    }

    const provider = this.getConfiguredProvider();

    return provider.embedDocuments(texts);
  }

  async embedQuery(text: string): Promise<EmbeddingQueryResult> {
    const provider = this.getConfiguredProvider();

    return provider.embedQuery(text);
  }

  getConfiguredModelName(): string {
    return this.getSelectedProvider().getModelName();
  }

  getConfiguredDimensions(provider = this.getSelectedProvider()): number {
    return provider.getDimensions();
  }

  isConfigured(): boolean {
    return this.getSelectedProvider().isConfigured();
  }

  private getConfiguredProvider(): EmbeddingProvider {
    const selectedProvider = this.getSelectedProvider();

    if (!selectedProvider.isConfigured()) {
      throw new Error(
        `Embedding provider "${selectedProvider.name}" is not configured`,
      );
    }

    return selectedProvider;
  }

  private getSelectedProvider(): EmbeddingProvider {
    return this.getProviderOrThrow(this.config.RAG_EMBEDDING_PROVIDER);
  }

  private getProviderOrThrow(
    providerName: RagEmbeddingProvider,
  ): EmbeddingProvider {
    const provider = this.providers.find((item) => item.name === providerName);

    if (!provider) {
      throw new Error(`Embedding provider "${providerName}" is not registered`);
    }

    return provider;
  }

}
