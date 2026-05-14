import { SetMetadata } from '@nestjs/common';

export const rateLimitMetadataKey = 'rateLimit';

export type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(rateLimitMetadataKey, options);
