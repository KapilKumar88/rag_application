import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { z } from 'zod';

import ocrConfig, { OcrProviderName } from '../../../config/ocr.config';

import type { ConfigType } from '@nestjs/config';
import type {
  OcrBlock,
  OcrInput,
  OcrProvider,
  OcrResult,
} from '../../../types/ocr.types';

const ocrBlockSchema = z.object({
  text: z.string(),
  confidence: z.number().min(0).max(1).nullable().optional(),
  pageNumber: z.number().int().positive().nullable().optional(),
  boundingBox: z
    .object({
      left: z.number(),
      top: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .optional(),
});

const ocrResponseSchema = z.object({
  text: z.string(),
  confidence: z.number().min(0).max(1).optional(),
  blocks: z.array(ocrBlockSchema).default([]),
});

@Injectable()
export class LocalPaddleOcrProvider implements OcrProvider {
  readonly name = OcrProviderName.PADDLE_LOCAL;

  constructor(
    @Inject(ocrConfig.KEY)
    private readonly config: ConfigType<typeof ocrConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config.OCR_SERVICE_URL);
  }

  async extractText(input: OcrInput): Promise<OcrResult> {
    const response = await this.postToOcrService(input);
    const parsedResponse = ocrResponseSchema.safeParse(response);

    if (!parsedResponse.success) {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Local OCR service returned an invalid response',
        data: null,
      });
    }

    return {
      text: parsedResponse.data.text,
      confidence: parsedResponse.data.confidence,
      blocks: parsedResponse.data.blocks.map((block) =>
        this.normalizeBlock(block),
      ),
      provider: this.name,
    };
  }

  private normalizeBlock(block: z.infer<typeof ocrBlockSchema>): OcrBlock {
    return {
      text: block.text,
      confidence: block.confidence ?? undefined,
      pageNumber: block.pageNumber ?? undefined,
      boundingBox: block.boundingBox,
    };
  }

  private async postToOcrService(input: OcrInput): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.OCR_REQUEST_TIMEOUT_MS,
    );

    try {
      const formData = new FormData();
      const fileName = input.fileName ?? 'image';
      const arrayBuffer = input.buffer.buffer.slice(
        input.buffer.byteOffset,
        input.buffer.byteOffset + input.buffer.byteLength,
      ) as ArrayBuffer;

      formData.append(
        'file',
        new Blob([arrayBuffer], { type: input.mimeType }),
        fileName,
      );
      formData.append('mimeType', input.mimeType);
      formData.append('source', input.source);

      if (input.pageNumber !== undefined) {
        formData.append('pageNumber', input.pageNumber.toString());
      }

      const response = await fetch(this.getEndpointUrl(), {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Local OCR service returned HTTP ${response.status}`);
      }

      return response.json();
    } catch (error) {
      throw new ServiceUnavailableException({
        success: false,
        message: this.toServiceErrorMessage(error),
        data: null,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  private getEndpointUrl(): string {
    return new URL('/ocr', this.config.OCR_SERVICE_URL).toString();
  }

  private toServiceErrorMessage(error: unknown): string {
    if (error instanceof Error && error.name === 'AbortError') {
      return 'Local OCR service request timed out';
    }

    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }

    return 'Local OCR service is unavailable';
  }
}
