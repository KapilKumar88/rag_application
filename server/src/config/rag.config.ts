import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export enum RagEmbeddingProvider {
  ANTHROPIC = 'anthropic',
  DEEPSEEK = 'deepseek',
  HUGGINGFACE = 'huggingface',
  OPENAI = 'openai',
  OLLAMA = 'ollama',
  QWEN = 'qwen',
}

export enum RagRerankerProvider {
  LOCAL = 'local',
  DISABLED = 'disabled',
}

export type RagConfig = {
  RAG_EMBEDDING_PROVIDER: RagEmbeddingProvider;

  HUGGINGFACE_EMBEDDING_MODEL: string;

  OLLAMA_EMBEDDING_MODEL: string;

  OPENAI_EMBEDDING_MODEL: string;

  RAG_DISTANCE_METRIC: 'cosine';
  RAG_SEARCH_MODE: 'hybrid';
  RAG_INITIAL_TOP_K: number;
  RAG_RETRIEVAL_CONCURRENCY: number;
  RAG_RERANK_TOP_K: number;
  RAG_FINAL_CONTEXT_MIN: number;
  RAG_FINAL_CONTEXT_MAX: number;
  RAG_DENSE_WEIGHT: number;
  RAG_SPARSE_WEIGHT: number;
  RAG_RRF_K: number;
  RAG_TABLE_RESULT_BOOST: number;
  RAG_RERANKER_PROVIDER: RagRerankerProvider;
  RAG_CHUNK_SIZE: number;
  RAG_CHUNK_OVERLAP: number;
  RAG_PARENT_CHUNK_SIZE: number;
  RAG_CHILD_CHUNK_SIZE: number;
  RAG_CONTEXT_TOKEN_BUDGET: number;
};

export default registerAs('RAG', (): RagConfig => {
  const env = getValidatedEnv();

  return {
    RAG_EMBEDDING_PROVIDER: env.RAG_EMBEDDING_PROVIDER as RagEmbeddingProvider,

    HUGGINGFACE_EMBEDDING_MODEL: env.HUGGINGFACE_EMBEDDING_MODEL ?? '',

    OLLAMA_EMBEDDING_MODEL: env.OLLAMA_EMBEDDING_MODEL ?? '',

    OPENAI_EMBEDDING_MODEL: env.OPENAI_EMBEDDING_MODEL ?? '',

    RAG_DISTANCE_METRIC: env.RAG_DISTANCE_METRIC,
    RAG_SEARCH_MODE: env.RAG_SEARCH_MODE,
    RAG_INITIAL_TOP_K: env.RAG_INITIAL_TOP_K,
    RAG_RETRIEVAL_CONCURRENCY: env.RAG_RETRIEVAL_CONCURRENCY,
    RAG_RERANK_TOP_K: env.RAG_RERANK_TOP_K,
    RAG_FINAL_CONTEXT_MIN: env.RAG_FINAL_CONTEXT_MIN,
    RAG_FINAL_CONTEXT_MAX: env.RAG_FINAL_CONTEXT_MAX,
    RAG_DENSE_WEIGHT: env.RAG_DENSE_WEIGHT,
    RAG_SPARSE_WEIGHT: env.RAG_SPARSE_WEIGHT,
    RAG_RRF_K: env.RAG_RRF_K,
    RAG_TABLE_RESULT_BOOST: env.RAG_TABLE_RESULT_BOOST,
    RAG_RERANKER_PROVIDER: env.RAG_RERANKER_PROVIDER as RagRerankerProvider,
    RAG_CHUNK_SIZE: env.RAG_CHUNK_SIZE,
    RAG_CHUNK_OVERLAP: env.RAG_CHUNK_OVERLAP,
    RAG_PARENT_CHUNK_SIZE: env.RAG_PARENT_CHUNK_SIZE,
    RAG_CHILD_CHUNK_SIZE: env.RAG_CHILD_CHUNK_SIZE,
    RAG_CONTEXT_TOKEN_BUDGET: env.RAG_CONTEXT_TOKEN_BUDGET,
  };
});
