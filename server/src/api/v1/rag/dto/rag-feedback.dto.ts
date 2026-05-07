import { z } from 'zod';

export const ragFeedbackSchema = z.object({
  requestId: z.uuid(),
  feedback: z.enum(['positive', 'negative', 'neutral']),
  comment: z.string().trim().max(1000).optional(),
});

export type RagFeedbackDto = z.infer<typeof ragFeedbackSchema>;
