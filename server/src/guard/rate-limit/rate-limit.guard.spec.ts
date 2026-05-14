import { HttpException, HttpStatus } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard';

import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { RateLimitOptions } from './rate-limit.decorator';
import type { AuthenticatedRequest } from '../../types/authenticated-request.types';
import type { AuthUserResponse } from '../../types/auth-response.types';

type MockedReflector = Pick<Reflector, 'getAllAndOverride'>;

function createContext(request: Partial<AuthenticatedRequest>): ExecutionContext {
  return {
    getClass: () => RateLimitGuard,
    getHandler: () => createContext,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

function createGuard(options?: RateLimitOptions) {
  const reflector: jest.Mocked<MockedReflector> = {
    getAllAndOverride: jest.fn().mockReturnValue(options),
  };
  const guard = new RateLimitGuard(reflector as unknown as Reflector);

  return {
    guard,
    reflector,
  };
}

function createUser(id: string): AuthUserResponse {
  return {
    id,
    email: `${id}@example.com`,
    name: 'User',
    isEmailVerified: true,
    createdAt: '2026-05-14T00:00:00.000Z',
  };
}

describe('RateLimitGuard', () => {
  it('allows routes without rate limit metadata', () => {
    const { guard } = createGuard();

    expect(guard.canActivate(createContext({ ip: '127.0.0.1' }))).toBe(true);
  });

  it('limits requests per authenticated user and route key', () => {
    const { guard } = createGuard({
      key: 'rag-ask',
      limit: 2,
      windowMs: 60_000,
    });
    const request = {
      user: createUser('user-1'),
      headers: {},
    };

    expect(guard.canActivate(createContext(request))).toBe(true);
    expect(guard.canActivate(createContext(request))).toBe(true);
    try {
      guard.canActivate(createContext(request));
      fail('Expected rate limit error');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });

  it('separates limits by route key', () => {
    const request = {
      user: createUser('user-1'),
      headers: {},
    };
    const first = createGuard({
      key: 'rag-ask',
      limit: 1,
      windowMs: 60_000,
    }).guard;
    const second = createGuard({
      key: 'document-upload',
      limit: 1,
      windowMs: 60_000,
    }).guard;

    expect(first.canActivate(createContext(request))).toBe(true);
    expect(second.canActivate(createContext(request))).toBe(true);
  });
});
