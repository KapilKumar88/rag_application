import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import {
  apiErrorResponseSchema,
  validationErrorDataSchema,
} from './api-response-schemas';

export function ApiCommonErrorResponses(): MethodDecorator {
  return applyDecorators(
    ApiBadRequestResponse({
      description: 'Malformed request format',
      schema: apiErrorResponseSchema({
        message: 'Malformed request format',
      }),
    }),
    ApiUnprocessableEntityResponse({
      description: 'Validation failed',
      schema: apiErrorResponseSchema({
        message: 'Validation failed',
        dataSchema: validationErrorDataSchema,
      }),
    }),
    ApiInternalServerErrorResponse({
      description: 'Unhandled server error',
      schema: apiErrorResponseSchema({
        message: 'Internal server error',
      }),
    }),
  );
}
