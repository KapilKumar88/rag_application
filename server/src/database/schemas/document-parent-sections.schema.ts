import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { documents } from './documents.schema';
import { users } from './users.schema';

export const documentParentSections = pgTable(
  'document_parent_sections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }),
    content: text('content').notNull(),
    pageStart: integer('page_start'),
    pageEnd: integer('page_end'),
    tokenCount: integer('token_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('document_parent_sections_document_id_idx').on(table.documentId),
    index('document_parent_sections_user_id_idx').on(table.userId),
    index('document_parent_sections_user_document_idx').on(
      table.userId,
      table.documentId,
    ),
  ],
);

export type DocumentParentSection =
  typeof documentParentSections.$inferSelect;
export type NewDocumentParentSection =
  typeof documentParentSections.$inferInsert;
