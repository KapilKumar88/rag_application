import { z } from 'zod';

export const askRagSchema = z.object({
  question: z.string().trim().min(1).max(8000),
  documentIds: z.array(z.uuid()).max(20).optional(),
  conversationId: z.uuid().optional(),
  model: z.string().trim().min(1).max(120).optional(),
});

export type AskRagDto = z.infer<typeof askRagSchema>;
