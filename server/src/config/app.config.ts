import { registerAs } from '@nestjs/config';

function parseAllowedOrigins(value: string | undefined): string[] {
  if (typeof value !== 'string' || value.length === 0) {
    return ['http://localhost:5173'];
  }

  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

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

export default registerAs(
  'APP',
  (): AppConfig => ({
    NODE_ENV: (process.env.NODE_ENV as NODE_ENV) || 'development',
    PORT: Number(process.env.PORT ?? 3000),
    API_PREFIX: 'api',
    API_VERSION: '1',
    APP_NAME: process.env.APP_NAME ?? 'Rag Application',
    APP_DESCRIPTION: process.env.APP_DESCRIPTION,
    CLIENT_URL: process.env.CLIENT_URL ?? 'http://localhost:5173',
    ALLOWED_ORIGINS: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
    SWAGGER_ENABLED: (process.env.SWAGGER_ENABLED ?? 'true') === 'true',
    IS_PRODUCTION: process.env.NODE_ENV === 'production',
    IS_DEVELOPMENT: process.env.NODE_ENV === 'development',
  }),
);
