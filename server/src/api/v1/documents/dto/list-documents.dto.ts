import { z } from 'zod';

export const listDocumentsSchema = z.object({
  status: z.enum(['processing', 'indexed', 'failed']).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListDocumentsDto = z.infer<typeof listDocumentsSchema>;
