import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { chatConversations } from './chat-conversations.schema';
import {
  confidenceLevelEnum,
  queryIntentEnum,
} from './rag-evaluation-logs.schema';
import { users } from './users.schema';

export const chatMessageRoleEnum = pgEnum('chat_message_role', [
  'user',
  'assistant',
]);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: chatMessageRoleEnum('role').notNull(),
    content: text('content').notNull(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    totalTokens: integer('total_tokens'),
    requestId: uuid('request_id'),
    citations: jsonb('citations').$type<Array<Record<string, unknown>>>(),
    confidence: confidenceLevelEnum('confidence'),
    usedChunkIds: jsonb('used_chunk_ids').$type<string[]>(),
    queryIntent: queryIntentEnum('query_intent'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('chat_messages_conversation_id_idx').on(table.conversationId),
    index('chat_messages_user_id_idx').on(table.userId),
    index('chat_messages_request_id_idx').on(table.requestId),
    index('chat_messages_conversation_created_at_idx').on(
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export type ChatMessage = typeof chatMessages.$inferSelect;
export type NewChatMessage = typeof chatMessages.$inferInsert;
export type ChatMessageRole = ChatMessage['role'];
