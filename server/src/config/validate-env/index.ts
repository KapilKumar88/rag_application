import { z } from 'zod';

import { parseCsvString } from '../../common/helpers';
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

  // ollama config
  OLLAMA_BASE_URL: urlString.default('http://127.0.0.1:11434'),
  OLLAMA_CHAT_MODEL: z.string().trim().min(1).default('llama3.1:8b'),
  OLLAMA_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(600000)
    .default(120000),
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
