import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ApiCommonErrorResponses } from '../../../common/swagger/common-api-responses.decorator';
import {
  apiErrorResponseSchema,
  apiSuccessResponseSchema,
} from '../../../common/swagger/api-response-schemas';
import { CurrentUser } from '../../../guard/decorators/current-user.decorator';
import { DocumentsService } from './documents.service';
import { documentIdSchema } from './dto/document-id.dto';
import { listDocumentsSchema } from './dto/list-documents.dto';
import { RateLimit } from '../../../guard/rate-limit/rate-limit.decorator';

import type { AuthUserResponse } from '../../../types/auth-response.types';
import type { UploadedDocumentFile } from '../../../types/uploaded-file.types';
import type { DocumentIdDto } from './dto/document-id.dto';
import type { ListDocumentsDto } from './dto/list-documents.dto';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

const documentResponseSchema: SchemaObject = {
  type: 'object',
  required: [
    'id',
    'originalFileName',
    'mimeType',
    'extension',
    'sizeBytes',
    'status',
    'errorMessage',
    'chunkCount',
    'vectorCount',
    'tableCount',
    'embeddingModel',
    'embeddingDimensions',
    'createdAt',
    'updatedAt',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    originalFileName: { type: 'string', example: 'handbook.pdf' },
    mimeType: { type: 'string', example: 'application/pdf' },
    extension: { type: 'string', example: '.pdf' },
    sizeBytes: { type: 'number', example: 1048576 },
    status: {
      type: 'string',
      enum: ['processing', 'indexed', 'failed'],
      example: 'processing',
    },
    errorMessage: { type: 'string', nullable: true, example: null },
    chunkCount: { type: 'number', example: 12 },
    vectorCount: { type: 'number', example: 12 },
    tableCount: { type: 'number', example: 1 },
    embeddingModel: {
      type: 'string',
      nullable: true,
      example: 'text-embedding-3-large',
    },
    embeddingDimensions: { type: 'number', nullable: true, example: 3072 },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

@ApiTags('Documents')
@ApiBearerAuth()
@Controller({ path: 'documents', version: '1' })
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @RateLimit({ key: 'document-upload', limit: 10, windowMs: 15 * 60 * 1000 })
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload and index a document' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Document uploaded successfully',
    schema: apiSuccessResponseSchema({
      message: 'Document uploaded successfully',
      dataSchema: documentResponseSchema,
    }),
  })
  @ApiPayloadTooLargeResponse({
    description: 'Uploaded document exceeds the configured size limit',
    schema: apiErrorResponseSchema({
      message: 'Document file must be 5 MB or smaller',
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiTooManyRequestsResponse({
    description: 'Document upload rate limit exceeded',
    schema: apiErrorResponseSchema({ message: 'Rate limit exceeded' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.CREATED)
  uploadDocument(
    @CurrentUser() user: AuthUserResponse,
    @UploadedFile() file: UploadedDocumentFile | undefined,
  ) {
    return this.documentsService.uploadDocument({
      userId: user.id,
      file,
    });
  }

  @Post('upload')
  @RateLimit({ key: 'document-upload', limit: 10, windowMs: 15 * 60 * 1000 })
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload and index a document' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Document uploaded successfully',
    schema: apiSuccessResponseSchema({
      message: 'Document uploaded successfully',
      dataSchema: documentResponseSchema,
    }),
  })
  @ApiPayloadTooLargeResponse({
    description: 'Uploaded document exceeds the configured size limit',
    schema: apiErrorResponseSchema({
      message: 'Document file must be 5 MB or smaller',
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiTooManyRequestsResponse({
    description: 'Document upload rate limit exceeded',
    schema: apiErrorResponseSchema({ message: 'Rate limit exceeded' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.CREATED)
  uploadDocumentAlias(
    @CurrentUser() user: AuthUserResponse,
    @UploadedFile() file: UploadedDocumentFile | undefined,
  ) {
    return this.documentsService.uploadDocument({
      userId: user.id,
      file,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List the authenticated user documents' })
  @ApiOkResponse({
    description: 'Documents retrieved successfully',
    schema: apiSuccessResponseSchema({
      message: 'Documents retrieved successfully',
      dataSchema: {
        type: 'object',
        required: ['items', 'pagination'],
        properties: {
          items: { type: 'array', items: documentResponseSchema },
          pagination: {
            type: 'object',
            required: ['page', 'limit', 'total', 'totalPages'],
            properties: {
              page: { type: 'number', example: 1 },
              limit: { type: 'number', example: 20 },
              total: { type: 'number', example: 1 },
              totalPages: { type: 'number', example: 1 },
            },
          },
        },
      },
    }),
  })
  @ApiUnauthorizedResponse({
    description: 'Authentication required',
    schema: apiErrorResponseSchema({ message: 'Authentication required' }),
  })
  @ApiCommonErrorResponses()
  listDocuments(
    @CurrentUser() user: AuthUserResponse,
    @Query(new ZodValidationPipe(listDocumentsSchema)) query: ListDocumentsDto,
  ) {
    return this.documentsService.listDocuments({
      userId: user.id,
      query,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one authenticated user document' })
  @ApiOkResponse({
    description: 'Document retrieved successfully',
    schema: apiSuccessResponseSchema({
      message: 'Document retrieved successfully',
      dataSchema: documentResponseSchema,
    }),
  })
  @ApiNotFoundResponse({
    description: 'Document not found',
    schema: apiErrorResponseSchema({ message: 'Document not found' }),
  })
  @ApiCommonErrorResponses()
  getDocument(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(documentIdSchema)) params: DocumentIdDto,
  ) {
    return this.documentsService.getDocument({
      userId: user.id,
      documentId: params.id,
    });
  }

  @Post(':id/reindex')
  @ApiOperation({ summary: 'Re-index one authenticated user document' })
  @ApiOkResponse({
    description: 'Document re-indexing started',
    schema: apiSuccessResponseSchema({
      message: 'Document re-indexing started',
      dataSchema: documentResponseSchema,
    }),
  })
  @ApiNotFoundResponse({
    description: 'Document not found',
    schema: apiErrorResponseSchema({ message: 'Document not found' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.OK)
  reindexDocument(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(documentIdSchema)) params: DocumentIdDto,
  ) {
    return this.documentsService.reindexDocument({
      userId: user.id,
      documentId: params.id,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete one authenticated user document' })
  @ApiOkResponse({
    description: 'Document deleted successfully',
    schema: apiSuccessResponseSchema({
      message: 'Document deleted successfully',
      dataSchema: { nullable: true, example: null },
    }),
  })
  @ApiNotFoundResponse({
    description: 'Document not found',
    schema: apiErrorResponseSchema({ message: 'Document not found' }),
  })
  @ApiCommonErrorResponses()
  @HttpCode(HttpStatus.OK)
  deleteDocument(
    @CurrentUser() user: AuthUserResponse,
    @Param(new ZodValidationPipe(documentIdSchema)) params: DocumentIdDto,
  ) {
    return this.documentsService.deleteDocument({
      userId: user.id,
      documentId: params.id,
    });
  }
}
