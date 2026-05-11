import {
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Readable } from 'node:stream';

import { DocumentFileValidator } from './document-file.validator';

import type documentsConfig from '../../../../config/documents.config';
import type { ConfigType } from '@nestjs/config';
import type { UploadedDocumentFile } from '../../../../types/uploaded-file.types';

const config: ConfigType<typeof documentsConfig> = {
  DOCUMENT_MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  DOCUMENT_MAX_UPLOAD_MB: 5,
  DOCUMENT_UPLOAD_DIR: '/tmp/uploads',
  DOCUMENT_ALLOWED_EXTENSIONS: [
    '.pdf',
    '.docx',
    '.txt',
    '.csv',
    '.xlsx',
    '.xls',
    '.xlsm',
    '.xlsb',
    '.ods',
    '.md',
    '.png',
    '.jpg',
    '.jpeg',
  ],
  DOCUMENT_CHUNK_SIZE: 1000,
  DOCUMENT_CHUNK_OVERLAP: 200,
};

function createFile(params: {
  originalname: string;
  size: number;
  buffer?: Buffer;
}): UploadedDocumentFile {
  return {
    fieldname: 'file',
    originalname: params.originalname,
    encoding: '7bit',
    mimetype: 'text/plain',
    size: params.size,
    buffer: params.buffer ?? Buffer.from('hello'),
    stream: Readable.from([]),
    destination: '',
    filename: '',
    path: '',
  };
}

describe('DocumentFileValidator', () => {
  it('rejects unsupported file extensions', () => {
    const validator = new DocumentFileValidator(config);

    expect(() =>
      validator.validate(
        createFile({
          originalname: 'malware.exe',
          size: 100,
        }),
      ),
    ).toThrow(UnprocessableEntityException);
  });

  it('rejects files over the configured size limit', () => {
    const validator = new DocumentFileValidator(config);

    expect(() =>
      validator.validate(
        createFile({
          originalname: 'large.pdf',
          size: config.DOCUMENT_MAX_UPLOAD_BYTES + 1,
        }),
      ),
    ).toThrow(PayloadTooLargeException);
  });

  it('accepts configured document extensions', () => {
    const validator = new DocumentFileValidator(config);

    const result = validator.validate(
      createFile({
        originalname: 'notes.md',
        size: 100,
      }),
    );

    expect(result).toEqual({
      extension: '.md',
      mimeType: 'text/plain',
    });
  });

  it('accepts configured spreadsheet extensions', () => {
    const validator = new DocumentFileValidator(config);

    const result = validator.validate(
      createFile({
        originalname: 'legacy-report.xls',
        size: 100,
      }),
    );

    expect(result).toEqual({
      extension: '.xls',
      mimeType: 'text/plain',
    });
  });

  it('accepts configured image extensions', () => {
    const validator = new DocumentFileValidator(config);

    const result = validator.validate(
      createFile({
        originalname: 'diagram.png',
        size: 100,
      }),
    );

    expect(result).toEqual({
      extension: '.png',
      mimeType: 'text/plain',
    });
  });
});
