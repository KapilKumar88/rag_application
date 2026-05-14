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

    this.validateFileSignature(file.buffer, extension);

    return {
      extension,
      mimeType: file.mimetype || 'application/octet-stream',
    };
  }

  private validateFileSignature(buffer: Buffer, extension: string): void {
    if (!this.hasValidFileSignature(buffer, extension)) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document file signature does not match the file extension',
        data: null,
      });
    }
  }

  private hasValidFileSignature(buffer: Buffer, extension: string): boolean {
    if (this.isTextExtension(extension)) {
      return true;
    }

    if (extension === '.pdf') {
      return buffer.subarray(0, 4).toString('utf8') === '%PDF';
    }

    if (this.isZipContainerExtension(extension)) {
      return buffer.subarray(0, 2).toString('utf8') === 'PK';
    }

    if (extension === '.xls') {
      return buffer
        .subarray(0, 8)
        .equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    }

    if (extension === '.png') {
      return buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }

    if (extension === '.jpg' || extension === '.jpeg') {
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );
    }

    return false;
  }

  private isTextExtension(extension: string): boolean {
    return ['.txt', '.csv', '.md'].includes(extension);
  }

  private isZipContainerExtension(extension: string): boolean {
    return ['.docx', '.xlsx', '.xlsm', '.xlsb', '.ods'].includes(extension);
  }
}
