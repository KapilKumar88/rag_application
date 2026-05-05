import {
  BadRequestException,
  Inject,
  Injectable,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { extname } from 'node:path';

import documentsConfig from '../../../../config/documents.config';

import type { ConfigType } from '@nestjs/config';
import type { UploadedDocumentFile } from '../../../../types/uploaded-file.types';

@Injectable()
export class DocumentFileValidator {
  constructor(
    @Inject(documentsConfig.KEY)
    private readonly config: ConfigType<typeof documentsConfig>,
  ) {}

  validate(file: UploadedDocumentFile | undefined): {
    extension: string;
    mimeType: string;
  } {
    if (!file) {
      throw new BadRequestException({
        success: false,
        message: 'Document file is required',
        data: null,
      });
    }

    if (file?.size <= 0 || file?.buffer.length <= 0) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document file is empty',
        data: null,
      });
    }

    if (file.size > this.config.DOCUMENT_MAX_UPLOAD_BYTES) {
      throw new PayloadTooLargeException({
        success: false,
        message: `Document file must be ${this.config.DOCUMENT_MAX_UPLOAD_MB} MB or smaller`,
        data: null,
      });
    }

    const extension = extname(file.originalname).toLowerCase();

    if (!this.config.DOCUMENT_ALLOWED_EXTENSIONS.includes(extension)) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document file type is not supported',
        data: null,
      });
    }

    return {
      extension,
      mimeType: file.mimetype || 'application/octet-stream',
    };
  }
}
