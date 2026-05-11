import { Module } from '@nestjs/common';

import { LocalPaddleOcrProvider } from './providers/local-paddle-ocr.provider';
import { OcrService } from './ocr.service';
import { OCR_PROVIDERS } from '../../types/ocr.types';

@Module({
  providers: [
    LocalPaddleOcrProvider,
    {
      provide: OCR_PROVIDERS,
      inject: [LocalPaddleOcrProvider],
      useFactory: (localPaddleProvider: LocalPaddleOcrProvider) => [
        localPaddleProvider,
      ],
    },
    OcrService,
  ],
  exports: [OcrService, OCR_PROVIDERS],
})
export class OcrModule {}
