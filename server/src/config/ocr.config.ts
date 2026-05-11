import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export enum OcrProviderName {
  DISABLED = 'disabled',
  PADDLE_LOCAL = 'paddle_local',
}

export type OcrConfig = {
  OCR_ENABLED: boolean;
  OCR_PROVIDER: OcrProviderName;
  OCR_SERVICE_URL: string;
  OCR_REQUEST_TIMEOUT_MS: number;
  OCR_MIN_CONFIDENCE: number;
};

export default registerAs('OCR', (): OcrConfig => {
  const env = getValidatedEnv();

  return {
    OCR_ENABLED: env.OCR_ENABLED,
    OCR_PROVIDER: env.OCR_PROVIDER as OcrProviderName,
    OCR_SERVICE_URL: env.OCR_SERVICE_URL,
    OCR_REQUEST_TIMEOUT_MS: env.OCR_REQUEST_TIMEOUT_MS,
    OCR_MIN_CONFIDENCE: env.OCR_MIN_CONFIDENCE,
  };
});
