import { registerAs } from '@nestjs/config';

export type DatabaseConfig = {
  DATABASE_URL: string;
};

export default registerAs(
  'DATABASE',
  (): DatabaseConfig => ({
    DATABASE_URL: process.env.DATABASE_URL ?? '',
  }),
);
