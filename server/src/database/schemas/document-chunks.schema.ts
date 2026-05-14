import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

import { documentParentSections } from './document-parent-sections.schema';
import { documents } from './documents.schema';
import { users } from './users.schema';

export const chunkContentTypeEnum = pgEnum('chunk_content_type', [
  'paragraph',
  'table',
  'image_ocr',
  'code',
  'heading',
  'list',
]);

export const documentChunks = pgTable(
  'document_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    chunkIndex: integer('chunk_index').notNull(),
    content: text('content').notNull(),
    qdrantPointId: uuid('qdrant_point_id').notNull(),
    tokenCount: integer('token_count').default(0).notNull(),
    pageNumber: integer('page_number'),
    sectionTitle: varchar('section_title', { length: 255 }),
    parentSectionId: uuid('parent_section_id').references(
      () => documentParentSections.id,
      { onDelete: 'set null' },
    ),
    previousChunkId: uuid('previous_chunk_id'),
    nextChunkId: uuid('next_chunk_id'),
    contentType: chunkContentTypeEnum('content_type')
      .default('paragraph')
      .notNull(),
    language: varchar('language', { length: 40 }),
    fileName: varchar('file_name', { length: 255 }).notNull().default(''),
    fileType: varchar('file_type', { length: 40 }).notNull().default(''),
    documentType: varchar('document_type', { length: 80 }),
    embeddingModel: varchar('embedding_model', { length: 120 }),
    embeddingDimensions: integer('embedding_dimensions'),
    sparseText: text('sparse_text'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('document_chunks_document_id_idx').on(table.documentId),
    index('document_chunks_user_id_idx').on(table.userId),
    index('document_chunks_user_document_idx').on(
      table.userId,
      table.documentId,
    ),
    index('document_chunks_parent_section_idx').on(table.parentSectionId),
    index('document_chunks_content_type_idx').on(table.contentType),
    index('document_chunks_sparse_text_idx').using(
      'gin',
      sql`to_tsvector('simple', coalesce(${table.sparseText}, ${table.content}))`,
    ),
  ],
);

export type DocumentChunk = typeof documentChunks.$inferSelect;
export type NewDocumentChunk = typeof documentChunks.$inferInsert;
export type ChunkContentType = DocumentChunk['contentType'];
