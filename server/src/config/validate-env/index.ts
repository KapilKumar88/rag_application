import { z } from 'zod';

const urlString = z
  .string()
  .trim()
  .min(1)
  .refine((value) => URL.canParse(value), 'Invalid URL');

const parseCsvString = (value: string | null | undefined): string[] => {
  if (typeof value !== 'string' || value.length === 0) {
    return [];
  }

  const parsedItems: string[] = [];

  for (const item of value.split(',')) {
    if (typeof item !== 'string') {
      continue;
    }

    const trimmedItem = item.trim();

    if (trimmedItem.length > 0) {
      parsedItems.push(trimmedItem);
    }
  }

  return parsedItems;
};

const csvString = z.string().transform((value) => parseCsvString(value));

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_NAME: z.string().trim().min(1).default('Personal Finance Tracker API'),
  APP_DESCRIPTION: z
    .string()
    .trim()
    .min(1)
    .default(
      'Baseline infrastructure for the Personal Finance Tracker monorepo.',
    ),
  CLIENT_URL: urlString.default('http://localhost:5173'),
  ALLOWED_ORIGINS: csvString.default(['http://localhost:5173']),
  SWAGGER_ENABLED: z.coerce.boolean().default(true),
  DATABASE_URL: urlString,
});

export type AppEnvironment = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnvironment {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const formatted = z.treeifyError(result.error);
    throw new Error(
      `Environment validation failed:\n${JSON.stringify(formatted, null, 2)}`,
    );
  }
  return result.data;
}
