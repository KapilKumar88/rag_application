import { registerAs } from '@nestjs/config';
import { resolve } from 'node:path';

import { getValidatedEnv } from './validate-env';

export type DocumentsConfig = {
  DOCUMENT_MAX_UPLOAD_BYTES: number;
  DOCUMENT_MAX_UPLOAD_MB: number;
  DOCUMENT_UPLOAD_DIR: string;
  DOCUMENT_ALLOWED_EXTENSIONS: string[];
  DOCUMENT_CHUNK_SIZE: number;
  DOCUMENT_CHUNK_OVERLAP: number;
};

export default registerAs('DOCUMENTS', (): DocumentsConfig => {
  const env = getValidatedEnv();

  return {
    DOCUMENT_MAX_UPLOAD_BYTES: env.DOCUMENT_MAX_UPLOAD_MB * 1024 * 1024,
    DOCUMENT_MAX_UPLOAD_MB: env.DOCUMENT_MAX_UPLOAD_MB,
    DOCUMENT_UPLOAD_DIR: resolve(env.DOCUMENT_UPLOAD_DIR),
    DOCUMENT_ALLOWED_EXTENSIONS: env.DOCUMENT_ALLOWED_EXTENSIONS,
    DOCUMENT_CHUNK_SIZE: env.DOCUMENT_CHUNK_SIZE,
    DOCUMENT_CHUNK_OVERLAP: env.DOCUMENT_CHUNK_OVERLAP,
  };
});
