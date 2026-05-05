import { Inject, Injectable } from '@nestjs/common';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

import documentsConfig from '../../../../config/documents.config';

import type { ConfigType } from '@nestjs/config';

@Injectable()
export class DocumentStorageService {
  constructor(
    @Inject(documentsConfig.KEY)
    private readonly config: ConfigType<typeof documentsConfig>,
  ) {}

  async save(params: {
    userId: string;
    documentId: string;
    originalFileName: string;
    buffer: Buffer;
  }): Promise<{ storagePath: string; storedFileName: string }> {
    const safeFileName = this.toSafeFileName(params.originalFileName);
    const documentDirectory = join(
      this.config.DOCUMENT_UPLOAD_DIR,
      params.userId,
      params.documentId,
    );
    const storagePath = join(documentDirectory, safeFileName);

    await mkdir(documentDirectory, { recursive: true });
    await writeFile(storagePath, params.buffer, { flag: 'wx' });

    return {
      storagePath,
      storedFileName: safeFileName,
    };
  }

  async deleteFile(storagePath: string): Promise<void> {
    await rm(storagePath, { force: true });
  }

  private toSafeFileName(fileName: string): string {
    const baseName = basename(fileName).replaceAll(/[^a-zA-Z0-9._-]/g, '_');

    return baseName || 'document';
  }
}
