import { registerAs } from '@nestjs/config';

import { getValidatedEnv } from './validate-env';

export type DatabaseConfig = {
  DATABASE_URL: string;
};

export default registerAs(
  'DATABASE',
  (): DatabaseConfig => ({
    DATABASE_URL: getValidatedEnv().DATABASE_URL,
  }),
);
