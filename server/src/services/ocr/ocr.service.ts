import { Inject, Injectable, Logger } from '@nestjs/common';

import ocrConfig, { OcrProviderName } from '../../config/ocr.config';
import { OCR_PROVIDERS } from '../../types/ocr.types';

import type { ConfigType } from '@nestjs/config';
import type { OcrInput, OcrProvider, OcrResult } from '../../types/ocr.types';

@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);

  constructor(
    @Inject(OCR_PROVIDERS)
    private readonly providers: OcrProvider[],
    @Inject(ocrConfig.KEY)
    private readonly config: ConfigType<typeof ocrConfig>,
  ) {}

  isEnabled(): boolean {
    return (
      this.config.OCR_ENABLED &&
      this.config.OCR_PROVIDER !== OcrProviderName.DISABLED
    );
  }

  async extractText(input: OcrInput): Promise<OcrResult> {
    if (!this.isEnabled()) {
      return this.createEmptyResult(OcrProviderName.DISABLED);
    }

    const provider = this.getSelectedProvider();

    if (!provider.isConfigured()) {
      throw new Error(`OCR provider "${provider.name}" is not configured`);
    }

    const result = await provider.extractText(input);

    return this.filterLowConfidenceResult(result);
  }

  async tryExtractText(input: OcrInput): Promise<OcrResult> {
    try {
      return await this.extractText(input);
    } catch (error) {
      this.logger.warn(
        `OCR extraction failed for ${input.source}: ${this.getErrorMessage(error)}`,
      );

      return this.createEmptyResult(this.config.OCR_PROVIDER);
    }
  }

  private filterLowConfidenceResult(result: OcrResult): OcrResult {
    if (
      result.confidence !== undefined &&
      result.confidence < this.config.OCR_MIN_CONFIDENCE
    ) {
      return {
        ...result,
        text: '',
        blocks: [],
      };
    }

    return result;
  }

  private getSelectedProvider(): OcrProvider {
    const provider = this.providers.find(
      (item) => item.name === this.config.OCR_PROVIDER,
    );

    if (!provider) {
      throw new Error(
        `OCR provider "${this.config.OCR_PROVIDER}" is not registered`,
      );
    }

    return provider;
  }

  private createEmptyResult(provider: OcrProviderName): OcrResult {
    return {
      text: '',
      provider,
      blocks: [],
    };
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }

    return 'Unknown OCR error';
  }
}
