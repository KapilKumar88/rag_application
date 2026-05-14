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

import { users } from './users.schema';

export const queryIntentEnum = pgEnum('query_intent', [
  'semantic_question',
  'exact_lookup',
  'summary',
  'comparison',
  'multi_document_question',
  'specific_document_question',
  'table_or_number_question',
  'code_or_api_question',
]);

export const confidenceLevelEnum = pgEnum('confidence_level', [
  'high',
  'medium',
  'low',
]);

export const ragFeedbackEnum = pgEnum('rag_feedback', [
  'positive',
  'negative',
  'neutral',
]);

export const ragEvaluationLogs = pgTable(
  'rag_evaluation_logs',
  {
    requestId: uuid('request_id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id'),
    question: text('question').notNull(),
    queryIntent: queryIntentEnum('query_intent').notNull(),
    rewrittenQuery: text('rewritten_query'),
    generatedQueries: jsonb('generated_queries').$type<string[]>(),
    retrievedChunkIds: jsonb('retrieved_chunk_ids').$type<string[]>().notNull(),
    rerankedChunkIds: jsonb('reranked_chunk_ids').$type<string[]>().notNull(),
    finalChunkIds: jsonb('final_chunk_ids').$type<string[]>().notNull(),
    answer: text('answer').notNull(),
    citations: jsonb('citations')
      .$type<Array<Record<string, unknown>>>()
      .notNull(),
    confidence: confidenceLevelEnum('confidence').notNull(),
    confidenceScore: integer('confidence_score').default(0).notNull(),
    latencyMs: integer('latency_ms').default(0).notNull(),
    stageLatencies: jsonb('stage_latencies')
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    tokenUsage: jsonb('token_usage').$type<Record<string, number>>(),
    modelUsed: varchar('model_used', { length: 120 }).notNull(),
    embeddingModelUsed: varchar('embedding_model_used', {
      length: 120,
    }).notNull(),
    userFeedback: ragFeedbackEnum('user_feedback'),
    userFeedbackComment: text('user_feedback_comment'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('rag_evaluation_logs_user_id_idx').on(table.userId),
    index('rag_evaluation_logs_created_at_idx').on(table.createdAt),
    index('rag_evaluation_logs_user_created_at_idx').on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export type RagEvaluationLog = typeof ragEvaluationLogs.$inferSelect;
export type NewRagEvaluationLog = typeof ragEvaluationLogs.$inferInsert;
