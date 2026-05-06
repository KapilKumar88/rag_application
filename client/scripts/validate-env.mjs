import { loadEnv } from "vite";
import { z } from "zod";

const mode = process.argv[2] ?? process.env.MODE ?? "development";
const env = {
  ...loadEnv(mode, process.cwd(), ""),
  ...process.env,
};

const urlString = z.string().trim().min(1).url();

const clientEnvSchema = z.object({
  VITE_API_BASE_URL: urlString,
  VITE_APP_NAME: z.string().trim().min(1).default("RAG Assistant"),
  VITE_DOCUMENT_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(100).default(5),
});

const result = clientEnvSchema.safeParse(env);

if (!result.success) {
  console.error(
    `Client environment validation failed for "${mode}" mode:\n${JSON.stringify(
      result.error.format(),
      null,
      2,
    )}`,
  );
  process.exit(1);
}

console.log(`Client environment validation passed for "${mode}" mode.`);
