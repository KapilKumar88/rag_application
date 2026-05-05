import { SetMetadata } from '@nestjs/common';

export const publicRouteMetadataKey = 'isPublicRoute';

export const Public = () => SetMetadata(publicRouteMetadataKey, true);
