import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

const nullDataSchema: SchemaObject = {
  nullable: true,
  example: null,
};

export function apiSuccessResponseSchema(params: {
  message: string;
  dataSchema: SchemaObject;
}): SchemaObject {
  return {
    type: 'object',
    required: ['success', 'message', 'data'],
    properties: {
      success: {
        type: 'boolean',
        example: true,
      },
      message: {
        type: 'string',
        example: params.message,
      },
      data: params.dataSchema,
    },
  };
}

export function apiErrorResponseSchema(params: {
  message: string;
  dataSchema?: SchemaObject;
}): SchemaObject {
  return {
    type: 'object',
    required: ['success', 'message', 'data'],
    properties: {
      success: {
        type: 'boolean',
        example: false,
      },
      message: {
        type: 'string',
        example: params.message,
      },
      data: params.dataSchema ?? nullDataSchema,
    },
  };
}

export const validationErrorDataSchema: SchemaObject = {
  type: 'object',
  additionalProperties: true,
  example: {
    errors: [],
    properties: {
      email: {
        errors: ['Invalid email address'],
      },
    },
  },
};
