import { z } from 'zod';

export const conversationIdSchema = z.object({
  id: z.uuid(),
});

export type ConversationIdDto = z.infer<typeof conversationIdSchema>;
