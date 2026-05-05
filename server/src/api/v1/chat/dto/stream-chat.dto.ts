import { z } from 'zod';

export const streamChatSchema = z.object({
  message: z.string().trim().min(1).max(8000),
  model: z.string().trim().min(1).max(120).optional(),
});

export type StreamChatDto = z.infer<typeof streamChatSchema>;
