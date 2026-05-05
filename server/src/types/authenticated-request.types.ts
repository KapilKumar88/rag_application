import type { Request } from 'express';
import type { AuthUserResponse } from './auth-response.types';

export interface AuthenticatedRequest extends Request {
  user?: AuthUserResponse;
}
