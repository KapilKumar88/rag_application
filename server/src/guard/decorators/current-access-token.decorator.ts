import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../../types/authenticated-request.types';

export const CurrentAccessToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.accessToken) {
      throw new UnauthorizedException({
        success: false,
        message: 'Authentication required',
        data: null,
      });
    }

    return request.accessToken;
  },
);
