import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

@Injectable()
export class DocumentParserService {
  async extractText(params: {
    storagePath: string;
    extension: string;
  }): Promise<string> {
    const buffer = await readFile(params.storagePath);
    const text = await this.extractTextFromBuffer(buffer, params.extension);
    const trimmedText = text.trim();

    if (!trimmedText) {
      throw new UnprocessableEntityException({
        success: false,
        message: 'Document does not contain extractable text',
        data: null,
      });
    }

    return trimmedText;
  }

  private async extractTextFromBuffer(
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    if (extension === '.pdf') {
      const parser = new PDFParse({ data: buffer });

      try {
        const result = await parser.getText();
        return result.text;
      } finally {
        await parser.destroy();
      }
    }

    if (extension === '.docx') {
      const result = await mammoth.extractRawText({ buffer });

      return result.value;
    }

    if (['.txt', '.csv', '.md'].includes(extension)) {
      return buffer.toString('utf8');
    }

    throw new UnprocessableEntityException({
      success: false,
      message: 'Document file type is not supported',
      data: null,
    });
  }
}
