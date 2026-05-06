import { z } from 'zod';

export const createConversationSchema = z.object({
  documentIds: z.array(z.uuid()).min(1).max(20),
});

export type CreateConversationDto = z.infer<typeof createConversationSchema>;
