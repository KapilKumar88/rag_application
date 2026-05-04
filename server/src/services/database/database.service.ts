import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { NodePgDatabase, drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import databaseConfig from '../../config/database.config';
import * as schema from '../../database/schemas';

import type { ConfigType } from '@nestjs/config';

type DatabaseSchema = typeof schema;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly db: NodePgDatabase<DatabaseSchema>;

  constructor(
    @Inject(databaseConfig.KEY)
    private readonly config: ConfigType<typeof databaseConfig>,
  ) {
    this.pool = new Pool({
      connectionString: this.config.DATABASE_URL,
    });
    this.db = drizzle(this.pool, { schema });
  }

  get instance(): NodePgDatabase<DatabaseSchema> {
    return this.db;
  }

  async healthCheck(): Promise<void> {
    await this.db.execute(sql`select 1`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
