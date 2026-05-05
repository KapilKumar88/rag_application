import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../../types/authenticated-request.types';
import type { AuthUserResponse } from '../../types/auth-response.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUserResponse => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw new UnauthorizedException({
        success: false,
        message: 'Authentication required',
        data: null,
      });
    }

    return request.user;
  },
);
