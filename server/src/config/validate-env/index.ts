import { z } from 'zod';

import { parseCsvString } from '../../common/helpers';

const llmProviderValues = ['ollama', 'openai', 'huggingface'] as const;
const ragEmbeddingProviderValues = [
  'anthropic',
  'deepseek',
  'huggingface',
  'openai',
  'ollama',
  'qwen',
] as const;
const ocrProviderValues = ['disabled', 'paddle_local'] as const;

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

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const optionalPositiveInteger = z.coerce.number().int().min(1).optional();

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

type ProviderValidationEnv = {
  LLM_PROVIDER: (typeof llmProviderValues)[number];
  RAG_EMBEDDING_PROVIDER: (typeof ragEmbeddingProviderValues)[number];
  OLLAMA_BASE_URL: string;
  OLLAMA_CHAT_MODEL?: string;
  OLLAMA_EMBEDDING_MODEL?: string;
  OLLAMA_EMBEDDING_DIMENSIONS?: number;
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL: string;
  OPENAI_CHAT_MODEL?: string;
  OPENAI_EMBEDDING_MODEL?: string;
  OPENAI_EMBEDDING_DIMENSIONS?: number;
  HUGGINGFACE_API_KEY?: string;
  HUGGINGFACE_ENDPOINT_URL?: string;
  HUGGINGFACE_INFERENCE_PROVIDER: string;
  HUGGINGFACE_CHAT_MODEL?: string;
  HUGGINGFACE_EMBEDDING_MODEL?: string;
  HUGGINGFACE_EMBEDDING_DIMENSIONS?: number;
};

function requireLlmProviderConfig(
  env: ProviderValidationEnv,
  context: z.RefinementCtx,
): void {
  if (env.LLM_PROVIDER === 'ollama') {
    requireField(env.OLLAMA_BASE_URL, ['OLLAMA_BASE_URL'], context);
    requireField(env.OLLAMA_CHAT_MODEL, ['OLLAMA_CHAT_MODEL'], context);
    return;
  }

  if (env.LLM_PROVIDER === 'openai') {
    requireField(env.OPENAI_API_KEY, ['OPENAI_API_KEY'], context);
    requireField(env.OPENAI_BASE_URL, ['OPENAI_BASE_URL'], context);
    requireField(env.OPENAI_CHAT_MODEL, ['OPENAI_CHAT_MODEL'], context);
    return;
  }

  requireField(env.HUGGINGFACE_API_KEY, ['HUGGINGFACE_API_KEY'], context);
  requireField(
    env.HUGGINGFACE_INFERENCE_PROVIDER,
    ['HUGGINGFACE_INFERENCE_PROVIDER'],
    context,
  );
  requireField(env.HUGGINGFACE_CHAT_MODEL, ['HUGGINGFACE_CHAT_MODEL'], context);
}

function requireRagEmbeddingProviderConfig(
  env: ProviderValidationEnv,
  context: z.RefinementCtx,
): void {
  if (env.RAG_EMBEDDING_PROVIDER === 'ollama') {
    requireField(env.OLLAMA_BASE_URL, ['OLLAMA_BASE_URL'], context);
    requireField(
      env.OLLAMA_EMBEDDING_MODEL,
      ['OLLAMA_EMBEDDING_MODEL'],
      context,
    );
    requireField(
      env.OLLAMA_EMBEDDING_DIMENSIONS,
      ['OLLAMA_EMBEDDING_DIMENSIONS'],
      context,
    );
    return;
  }

  if (env.RAG_EMBEDDING_PROVIDER === 'openai') {
    requireField(env.OPENAI_API_KEY, ['OPENAI_API_KEY'], context);
    requireField(env.OPENAI_BASE_URL, ['OPENAI_BASE_URL'], context);
    requireField(
      env.OPENAI_EMBEDDING_MODEL,
      ['OPENAI_EMBEDDING_MODEL'],
      context,
    );
    requireField(
      env.OPENAI_EMBEDDING_DIMENSIONS,
      ['OPENAI_EMBEDDING_DIMENSIONS'],
      context,
    );
    return;
  }

  if (env.RAG_EMBEDDING_PROVIDER === 'huggingface') {
    requireField(env.HUGGINGFACE_API_KEY, ['HUGGINGFACE_API_KEY'], context);
    requireField(
      env.HUGGINGFACE_INFERENCE_PROVIDER,
      ['HUGGINGFACE_INFERENCE_PROVIDER'],
      context,
    );
    requireField(
      env.HUGGINGFACE_EMBEDDING_MODEL,
      ['HUGGINGFACE_EMBEDDING_MODEL'],
      context,
    );
    requireField(
      env.HUGGINGFACE_EMBEDDING_DIMENSIONS,
      ['HUGGINGFACE_EMBEDDING_DIMENSIONS'],
      context,
    );
    return;
  }

  context.addIssue({
    code: 'custom',
    message: `RAG_EMBEDDING_PROVIDER=${env.RAG_EMBEDDING_PROVIDER} is not implemented. Use "ollama", "openai", or "huggingface".`,
    path: ['RAG_EMBEDDING_PROVIDER'],
  });
}

function requireField(
  value: string | number | undefined,
  path: string[],
  context: z.RefinementCtx,
): void {
  if (typeof value === 'string' && value.trim().length > 0) {
    return;
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return;
  }

  context.addIssue({
    code: 'custom',
    message: `${path[0]} is required for the selected provider`,
    path,
  });
}

export const envSchema = z
  .object({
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

    // database
    DATABASE_URL: urlString,

    // LLM provider config
    LLM_PROVIDER: z.enum(llmProviderValues).default('ollama'),
    RAG_EMBEDDING_PROVIDER: z
      .enum(ragEmbeddingProviderValues)
      .default('ollama'),
    CHAT_SHOW_THINKING: z.coerce.boolean().default(false),

    // ollama config
    OLLAMA_API_KEY: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    OLLAMA_BASE_URL: urlString.default('http://127.0.0.1:11434'),
    OLLAMA_CHAT_MODEL: optionalTrimmedString,
    OLLAMA_EMBEDDING_MODEL: optionalTrimmedString,
    OLLAMA_EMBEDDING_DIMENSIONS: optionalPositiveInteger,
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
    OPENAI_CHAT_MODEL: optionalTrimmedString,
    OPENAI_EMBEDDING_MODEL: optionalTrimmedString,
    OPENAI_EMBEDDING_DIMENSIONS: optionalPositiveInteger,
    OPENAI_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(600000)
      .default(120000),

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
    HUGGINGFACE_CHAT_MODEL: optionalTrimmedString,
    HUGGINGFACE_EMBEDDING_MODEL: optionalTrimmedString,
    HUGGINGFACE_EMBEDDING_DIMENSIONS: optionalPositiveInteger,
    HUGGINGFACE_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(600000)
      .default(120000),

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
      '.xls',
      '.xlsm',
      '.xlsb',
      '.ods',
      '.md',
      '.png',
      '.jpg',
      '.jpeg',
    ]),
    DOCUMENT_CHUNK_SIZE: z.coerce
      .number()
      .int()
      .min(200)
      .max(8000)
      .default(1000),
    DOCUMENT_CHUNK_OVERLAP: z.coerce
      .number()
      .int()
      .min(0)
      .max(2000)
      .default(200),

    // OCR config
    OCR_ENABLED: z.coerce.boolean().default(false),
    OCR_PROVIDER: z.enum(ocrProviderValues).default('disabled'),
    OCR_SERVICE_URL: urlString.default('http://127.0.0.1:8010'),
    OCR_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(600000)
      .default(120000),
    OCR_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).default(0.5),

    // RAG config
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
    RAG_CHILD_CHUNK_SIZE: z.coerce
      .number()
      .int()
      .min(150)
      .max(1000)
      .default(450),
    RAG_CONTEXT_TOKEN_BUDGET: z.coerce
      .number()
      .int()
      .min(1000)
      .max(50000)
      .default(12000),
  })
  .superRefine((env, context) => {
    requireLlmProviderConfig(env, context);
    requireRagEmbeddingProviderConfig(env, context);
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
