import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export type VectorConfig = {
  QDRANT_URL: string;
  QDRANT_API_KEY?: string;
  QDRANT_COLLECTION: string;
  QDRANT_VECTOR_SIZE: number;
};

export default registerAs('VECTOR', (): VectorConfig => {
  const env = getValidatedEnv();

  return {
    QDRANT_URL: env.QDRANT_URL,
    QDRANT_API_KEY: env.QDRANT_API_KEY,
    QDRANT_COLLECTION: env.QDRANT_COLLECTION,
    QDRANT_VECTOR_SIZE: env.QDRANT_VECTOR_SIZE,
  };
});
