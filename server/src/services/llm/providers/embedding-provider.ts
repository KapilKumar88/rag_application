import { RagEmbeddingProvider } from 'src/config/rag.config';

export const EMBEDDING_PROVIDERS = Symbol('EMBEDDING_PROVIDERS');

export type EmbeddingBatchResult = {
  vectors: number[][];
  model: string;
  dimensions: number;
};

export type EmbeddingQueryResult = {
  vector: number[];
  model: string;
  dimensions: number;
};

export interface EmbeddingProvider {
  readonly name: RagEmbeddingProvider;
  isConfigured(): boolean;
  getModelName(): string;
  getDimensions(): number;
  embedDocuments(texts: string[]): Promise<EmbeddingBatchResult>;
  embedQuery(text: string): Promise<EmbeddingQueryResult>;
}
