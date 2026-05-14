import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import {
  rateLimitMetadataKey,
  type RateLimitOptions,
} from './rate-limit.decorator';

import type { AuthenticatedRequest } from '../../types/authenticated-request.types';

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(
      rateLimitMetadataKey,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const bucketKey = this.createBucketKey(request, options);
    const now = Date.now();
    const bucket = this.getBucket(bucketKey, options, now);

    if (bucket.count >= options.limit) {
      throw new HttpException(
        {
          success: false,
          message: 'Rate limit exceeded. Please try again later.',
          data: {
            retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    bucket.count += 1;
    this.cleanupExpiredBuckets(now);

    return true;
  }

  private createBucketKey(
    request: AuthenticatedRequest,
    options: RateLimitOptions,
  ): string {
    const principal = request.user?.id ?? this.getClientIp(request);

    return `${options.key}:${principal}`;
  }

  private getClientIp(request: AuthenticatedRequest): string {
    const forwardedFor = request.headers['x-forwarded-for'];

    if (typeof forwardedFor === 'string') {
      return forwardedFor.split(',')[0]?.trim() || 'unknown';
    }

    if (Array.isArray(forwardedFor)) {
      return forwardedFor[0]?.split(',')[0]?.trim() || 'unknown';
    }

    return request.ip || 'unknown';
  }

  private getBucket(
    key: string,
    options: RateLimitOptions,
    now: number,
  ): RateLimitBucket {
    const existingBucket = this.buckets.get(key);

    if (existingBucket && existingBucket.resetAt > now) {
      return existingBucket;
    }

    const bucket = {
      count: 0,
      resetAt: now + options.windowMs,
    };
    this.buckets.set(key, bucket);

    return bucket;
  }

  private cleanupExpiredBuckets(now: number): void {
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }
}
