import { z } from 'zod';

import { parseCsvString } from '../../common/helpers';
import { RagEmbeddingProvider } from '../rag.config';
import { LlmProvider } from '../llm.config';

const urlString = z
  .string()
  .trim()
  .min(1)
  .refine((value) => URL.canParse(value), 'Invalid URL');

const originList = z
  .string()
  .transform((value) => parseCsvString(value))
  .pipe(z.array(urlString));

const optionalUrlString = z
  .string()
  .trim()
  .optional()
  .transform((value) => value ?? undefined)
  .pipe(urlString.optional());

const extensionList = z
  .string()
  .transform((value) =>
    parseCsvString(value).map((extension) =>
      extension.startsWith('.')
        ? extension.toLowerCase()
        : `.${extension.toLowerCase()}`,
    ),
  )
  .pipe(z.array(z.string().regex(/^\.[a-z0-9]+$/)).min(1));

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_NAME: z.string().trim().min(1).default('Rag Application'),
  APP_DESCRIPTION: z
    .string()
    .trim()
    .min(1)
    .default('Baseline infrastructure for the Rag Application monorepo.'),
  CLIENT_URL: urlString.default('http://localhost:5173'),
  ALLOWED_ORIGINS: originList.default(['http://localhost:5173']),
  SWAGGER_ENABLED: z.coerce.boolean().default(true),
  DATABASE_URL: urlString,
  // LLM provider config
  LLM_PROVIDER: z.enum(LlmProvider).default(LlmProvider.OLLAMA),
  CHAT_SHOW_THINKING: z.coerce.boolean().default(false),

  // ollama config
  OLLAMA_BASE_URL: urlString.default('http://127.0.0.1:11434'),
  OLLAMA_CHAT_MODEL: z.string().trim().min(1).default('llama3.1:8b'),
  OLLAMA_EMBEDDING_MODEL: z.string().trim().min(1).default('mxbai-embed-large'),
  OLLAMA_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(600000)
    .default(120000),

  // OPEN AI config
  OPENAI_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  OPENAI_BASE_URL: urlString.default('https://api.openai.com/v1'),

  // Hugging Face config
  HUGGINGFACE_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  HUGGINGFACE_ENDPOINT_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined))
    .pipe(urlString.optional()),
  HUGGINGFACE_INFERENCE_PROVIDER: z
    .string()
    .trim()
    .min(1)
    .default('hf-inference'),
  HUGGINGFACE_EMBEDDING_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('sentence-transformers/all-MiniLM-L6-v2'),
  HUGGINGFACE_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(1).default(384),

  // redis config
  REDIS_URL: optionalUrlString,

  // qdrant config
  QDRANT_URL: urlString.default('http://127.0.0.1:6333'),
  QDRANT_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => value ?? undefined),
  QDRANT_COLLECTION: z.string().trim().min(1).default('rag_document_chunks'),

  // document processing config
  DOCUMENT_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(100).default(5),
  DOCUMENT_UPLOAD_DIR: z.string().trim().min(1).default('uploads'),
  DOCUMENT_ALLOWED_EXTENSIONS: extensionList.default([
    '.pdf',
    '.docx',
    '.txt',
    '.csv',
    '.xlsx',
    '.md',
  ]),
  DOCUMENT_CHUNK_SIZE: z.coerce.number().int().min(200).max(8000).default(1000),
  DOCUMENT_CHUNK_OVERLAP: z.coerce.number().int().min(0).max(2000).default(200),

  // RAG config
  RAG_EMBEDDING_PROVIDER: z
    .enum(RagEmbeddingProvider)
    .default(RagEmbeddingProvider.OLLAMA),
  RAG_EMBEDDING_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('text-embedding-3-large'),
  RAG_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(1).default(3072),
  RAG_FALLBACK_EMBEDDING_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('text-embedding-3-small'),
  RAG_FALLBACK_EMBEDDING_DIMENSIONS: z.coerce
    .number()
    .int()
    .min(1)
    .default(1536),
  RAG_DISTANCE_METRIC: z.literal('cosine').default('cosine'),
  RAG_SEARCH_MODE: z.literal('hybrid').default('hybrid'),
  RAG_INITIAL_TOP_K: z.coerce.number().int().min(1).max(100).default(50),
  RAG_RERANK_TOP_K: z.coerce.number().int().min(1).max(100).default(50),
  RAG_FINAL_CONTEXT_MIN: z.coerce.number().int().min(1).max(20).default(6),
  RAG_FINAL_CONTEXT_MAX: z.coerce.number().int().min(1).max(20).default(10),
  RAG_DENSE_WEIGHT: z.coerce.number().min(0).max(1).default(0.6),
  RAG_SPARSE_WEIGHT: z.coerce.number().min(0).max(1).default(0.4),
  RAG_RERANKER_PROVIDER: z.enum(['local', 'disabled']).default('local'),
  RAG_CHUNK_SIZE: z.coerce.number().int().min(200).max(2000).default(800),
  RAG_CHUNK_OVERLAP: z.coerce.number().int().min(0).max(400).default(120),
  RAG_PARENT_CHUNK_SIZE: z.coerce
    .number()
    .int()
    .min(600)
    .max(4000)
    .default(1600),
  RAG_CHILD_CHUNK_SIZE: z.coerce.number().int().min(150).max(1000).default(450),
  RAG_CONTEXT_TOKEN_BUDGET: z.coerce
    .number()
    .int()
    .min(1000)
    .max(50000)
    .default(12000),
});

export type AppEnvironment = z.infer<typeof envSchema>;

let validatedEnvironment: AppEnvironment | null = null;

export function getValidatedEnv(
  config: Record<string, unknown> = process.env,
): AppEnvironment {
  if (validatedEnvironment) {
    return validatedEnvironment;
  }

  const result = envSchema.safeParse(config);

  if (!result.success) {
    const formatted = z.treeifyError(result.error);
    throw new Error(
      `Environment validation failed:\n${JSON.stringify(formatted, null, 2)}`,
    );
  }

  validatedEnvironment = result.data;
  return validatedEnvironment;
}

export function validateEnv(config: Record<string, unknown>): AppEnvironment {
  return getValidatedEnv(config);
}
