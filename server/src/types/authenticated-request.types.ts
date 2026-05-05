import type { Request } from 'express';
import type { AuthUserResponse } from './auth-response.types';

export interface AuthenticatedRequest extends Request {
  accessToken?: string;
  user?: AuthUserResponse;
}
