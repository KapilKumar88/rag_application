import { z } from 'zod';

export const updateConversationDocumentsSchema = z.object({
  documentIds: z.array(z.uuid()).min(1).max(20),
});

export type UpdateConversationDocumentsDto = z.infer<
  typeof updateConversationDocumentsSchema
>;
