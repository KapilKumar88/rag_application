import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

type NODE_ENV = 'development' | 'production' | 'test';

export type AppConfig = {
  NODE_ENV: NODE_ENV;
  PORT: number;
  API_PREFIX: string;
  API_VERSION: string;
  APP_NAME: string;
  APP_DESCRIPTION?: string;
  CLIENT_URL: string;
  ALLOWED_ORIGINS: string[];
  SWAGGER_ENABLED: boolean;
  IS_PRODUCTION: boolean;
  IS_DEVELOPMENT: boolean;
};

export default registerAs('APP', (): AppConfig => {
  const env = getValidatedEnv();

  return {
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    API_PREFIX: 'api',
    API_VERSION: '1',
    APP_NAME: env.APP_NAME,
    APP_DESCRIPTION: env.APP_DESCRIPTION,
    CLIENT_URL: env.CLIENT_URL,
    ALLOWED_ORIGINS: env.ALLOWED_ORIGINS,
    SWAGGER_ENABLED: env.SWAGGER_ENABLED,
    IS_PRODUCTION: env.NODE_ENV === 'production',
    IS_DEVELOPMENT: env.NODE_ENV === 'development',
  };
});
