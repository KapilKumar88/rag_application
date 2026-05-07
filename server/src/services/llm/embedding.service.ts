import { Inject, Injectable, Logger } from '@nestjs/common';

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
  private readonly logger = new Logger(EmbeddingService.name);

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

    return this.runWithFallback((provider) => provider.embedDocuments(texts));
  }

  async embedQuery(text: string): Promise<EmbeddingQueryResult> {
    return this.runWithFallback((provider) => provider.embedQuery(text));
  }

  getConfiguredModelName(): string {
    return this.getSelectedProvider().getModelName();
  }

  getConfiguredDimensions(provider = this.getSelectedProvider()): number {
    return provider.getDimensions();
  }

  private async runWithFallback<T>(
    operation: (provider: EmbeddingProvider) => Promise<T>,
  ): Promise<T> {
    const selectedProvider = this.getSelectedProvider();
    const fallbackProvider = this.getFallbackProvider(selectedProvider);

    if (!selectedProvider.isConfigured()) {
      if (!fallbackProvider) {
        throw new Error(
          `Embedding provider "${selectedProvider.name}" is not configured`,
        );
      }

      this.logger.warn(
        `${selectedProvider.name} embedding provider is not configured, using ${fallbackProvider.name} fallback`,
      );

      return operation(fallbackProvider);
    }

    try {
      return await operation(selectedProvider);
    } catch (error) {
      if (!fallbackProvider) {
        throw error;
      }

      this.logger.warn(
        `${selectedProvider.name} embedding failed, using ${fallbackProvider.name} fallback: ${this.getErrorMessage(error)}`,
      );

      return operation(fallbackProvider);
    }
  }

  private getSelectedProvider(): EmbeddingProvider {
    return this.getProviderOrThrow(this.config.RAG_EMBEDDING_PROVIDER);
  }

  private getFallbackProvider(
    selectedProvider: EmbeddingProvider,
  ): EmbeddingProvider | null {
    if (selectedProvider.name === RagEmbeddingProvider.OLLAMA) {
      return null;
    }

    const fallbackProvider = this.providers.find(
      (provider) => provider.name === RagEmbeddingProvider.OLLAMA,
    );

    if (!fallbackProvider?.isConfigured()) {
      return null;
    }

    return fallbackProvider;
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

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown error';
  }
}
