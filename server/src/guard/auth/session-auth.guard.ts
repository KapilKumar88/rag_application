import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AuthService } from '../../api/v1/auth/auth.service';
import { publicRouteMetadataKey } from '../decorators/public.decorator';

import type { AuthenticatedRequest } from '../../types/authenticated-request.types';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublicRoute = this.reflector.getAllAndOverride<boolean>(
      publicRouteMetadataKey,
      [context.getHandler(), context.getClass()],
    );

    if (isPublicRoute) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const accessToken = this.extractBearerToken(request.headers.authorization);

    if (!accessToken) {
      throw this.createUnauthorizedException();
    }

    const user = await this.authService.validateSessionToken(accessToken);

    if (!user) {
      throw this.createUnauthorizedException();
    }

    request.accessToken = accessToken;
    request.user = user;

    return true;
  }

  private extractBearerToken(
    authorizationHeader: string | undefined,
  ): string | null {
    if (!authorizationHeader) {
      return null;
    }

    const [scheme, token] = authorizationHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return null;
    }

    return token;
  }

  private createUnauthorizedException(): UnauthorizedException {
    return new UnauthorizedException({
      success: false,
      message: 'Authentication required',
      data: null,
    });
  }
}
