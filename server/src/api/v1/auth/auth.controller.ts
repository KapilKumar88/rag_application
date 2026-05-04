import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ApiCommonErrorResponses } from '../../../common/swagger/common-api-responses.decorator';
import {
  apiErrorResponseSchema,
  apiSuccessResponseSchema,
} from '../../../common/swagger/api-response-schemas';
import { AuthService } from './auth.service';
import { loginSchema } from './dto/login.dto';
import { registerSchema } from './dto/register.dto';

import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

const authResponseDataSchema: SchemaObject = {
  type: 'object',
  required: ['user', 'token'],
  properties: {
    user: {
      type: 'object',
      required: ['id', 'name', 'email', 'isEmailVerified', 'createdAt'],
      properties: {
        id: {
          type: 'string',
          format: 'uuid',
          example: '710b175f-9660-4c40-b9d8-b2a9c7b57623',
        },
        name: {
          type: 'string',
          example: 'Test User',
        },
        email: {
          type: 'string',
          format: 'email',
          example: 'test@example.com',
        },
        isEmailVerified: {
          type: 'boolean',
          example: false,
        },
        createdAt: {
          type: 'string',
          format: 'date-time',
          example: '2026-05-04T10:00:00.000Z',
        },
      },
    },
    token: {
      type: 'object',
      required: ['accessToken', 'expiresAt'],
      properties: {
        accessToken: {
          type: 'string',
          example: 'Zc8V8MUpw2Ip2cjUn67jV2B7WF35JD8ck5WBxQb57b0',
        },
        expiresAt: {
          type: 'string',
          format: 'date-time',
          example: '2026-05-11T10:00:00.000Z',
        },
      },
    },
  },
};

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a user account' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'email', 'password'],
      properties: {
        name: { type: 'string', minLength: 2, maxLength: 120 },
        email: { type: 'string', format: 'email', maxLength: 320 },
        password: {
          type: 'string',
          minLength: 8,
          maxLength: 128,
          format: 'password',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Registration successful',
    schema: apiSuccessResponseSchema({
      message: 'Registration successful',
      dataSchema: authResponseDataSchema,
    }),
  })
  @ApiConflictResponse({
    description: 'Email is already registered',
    schema: apiErrorResponseSchema({
      message: 'Email is already registered',
    }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.CREATED)
  register(@Body(new ZodValidationPipe(registerSchema)) payload: RegisterDto) {
    return this.authService.register(payload);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', format: 'email', maxLength: 320 },
        password: {
          type: 'string',
          maxLength: 128,
          format: 'password',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Login successful',
    schema: apiSuccessResponseSchema({
      message: 'Login successful',
      dataSchema: authResponseDataSchema,
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid email or password',
    schema: apiErrorResponseSchema({
      message: 'Invalid email or password',
    }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.OK)
  login(@Body(new ZodValidationPipe(loginSchema)) payload: LoginDto) {
    return this.authService.login(payload);
  }
}
