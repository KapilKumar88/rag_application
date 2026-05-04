import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email().max(320).toLowerCase(),
  password: z.string().min(1).max(128),
});

export type LoginDto = z.infer<typeof loginSchema>;
