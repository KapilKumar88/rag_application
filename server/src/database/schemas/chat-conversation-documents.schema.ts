import {
  index,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { chatConversations } from './chat-conversations.schema';
import { documents } from './documents.schema';
import { users } from './users.schema';

export const chatConversationDocuments = pgTable(
  'chat_conversation_documents',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.conversationId, table.documentId],
      name: 'chat_conversation_documents_pk',
    }),
    index('chat_conversation_documents_user_id_idx').on(table.userId),
    index('chat_conversation_documents_document_id_idx').on(table.documentId),
  ],
);

export type ChatConversationDocument =
  typeof chatConversationDocuments.$inferSelect;
export type NewChatConversationDocument =
  typeof chatConversationDocuments.$inferInsert;
