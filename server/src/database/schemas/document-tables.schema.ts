import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { documents } from './documents.schema';
import { users } from './users.schema';

export const documentTables = pgTable(
  'document_tables',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parentSectionId: uuid('parent_section_id'),
    title: varchar('title', { length: 255 }),
    pageNumber: integer('page_number'),
    columns: jsonb('columns').$type<string[]>(),
    rows: jsonb('rows').$type<Array<Record<string, string>>>(),
    rowCount: integer('row_count').default(0).notNull(),
    textRepresentation: text('text_representation').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('document_tables_document_id_idx').on(table.documentId),
    index('document_tables_user_id_idx').on(table.userId),
    index('document_tables_user_document_idx').on(
      table.userId,
      table.documentId,
    ),
  ],
);

export type DocumentTable = typeof documentTables.$inferSelect;
export type NewDocumentTable = typeof documentTables.$inferInsert;
