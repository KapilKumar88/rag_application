import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { users } from './users.schema';

export const documentStatusEnum = pgEnum('document_status', [
  'processing',
  'indexed',
  'failed',
]);

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    originalFileName: varchar('original_file_name', { length: 255 }).notNull(),
    storedFileName: varchar('stored_file_name', { length: 255 }).notNull(),
    storagePath: text('storage_path').notNull(),
    mimeType: varchar('mime_type', { length: 150 }).notNull(),
    extension: varchar('extension', { length: 20 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    status: documentStatusEnum('status').default('processing').notNull(),
    errorMessage: text('error_message'),
    chunkCount: integer('chunk_count').default(0).notNull(),
    vectorCount: integer('vector_count').default(0).notNull(),
    tableCount: integer('table_count').default(0).notNull(),
    embeddingModel: varchar('embedding_model', { length: 120 }),
    embeddingDimensions: integer('embedding_dimensions'),
    chunkingStrategy: varchar('chunking_strategy', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('documents_user_id_idx').on(table.userId),
    index('documents_status_idx').on(table.status),
    index('documents_created_at_idx').on(table.createdAt),
    index('documents_user_status_idx').on(table.userId, table.status),
  ],
);

export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocumentStatus = Document['status'];
