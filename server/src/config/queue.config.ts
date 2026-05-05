import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export type QueueConfig = {
  REDIS_URL?: string;
  DOCUMENT_INGESTION_QUEUE_NAME: string;
  USE_DOCUMENT_QUEUE: boolean;
};

export default registerAs('QUEUE', (): QueueConfig => {
  const env = getValidatedEnv();

  return {
    REDIS_URL: env.REDIS_URL,
    DOCUMENT_INGESTION_QUEUE_NAME: 'document-ingestion',
    USE_DOCUMENT_QUEUE: Boolean(env.REDIS_URL),
  };
});
