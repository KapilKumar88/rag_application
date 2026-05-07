CREATE TYPE "public"."query_intent" AS ENUM('semantic_question', 'exact_lookup', 'summary', 'comparison', 'multi_document_question', 'specific_document_question', 'table_or_number_question', 'code_or_api_question');--> statement-breakpoint
CREATE TYPE "public"."confidence_level" AS ENUM('high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "public"."rag_feedback" AS ENUM('positive', 'negative', 'neutral');--> statement-breakpoint
CREATE TYPE "public"."chunk_content_type" AS ENUM('paragraph', 'table', 'image_ocr', 'code', 'heading', 'list');--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "table_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "embedding_model" varchar(120);--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "embedding_dimensions" integer;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "chunking_strategy" varchar(120);--> statement-breakpoint
CREATE TABLE "document_parent_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(255),
	"content" text NOT NULL,
	"page_start" integer,
	"page_end" integer,
	"token_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_tables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_section_id" uuid,
	"title" varchar(255),
	"page_number" integer,
	"columns" jsonb,
	"rows" jsonb,
	"row_count" integer DEFAULT 0 NOT NULL,
	"text_representation" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "page_number" integer;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "section_title" varchar(255);--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "parent_section_id" uuid;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "previous_chunk_id" uuid;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "next_chunk_id" uuid;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "content_type" "chunk_content_type" DEFAULT 'paragraph' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "language" varchar(40);--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "file_name" varchar(255) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "file_type" varchar(40) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "document_type" varchar(80);--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "embedding_model" varchar(120);--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "embedding_dimensions" integer;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "sparse_text" text;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD COLUMN "metadata" jsonb;--> statement-breakpoint
CREATE TABLE "rag_evaluation_logs" (
	"request_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"conversation_id" uuid,
	"question" text NOT NULL,
	"query_intent" "query_intent" NOT NULL,
	"rewritten_query" text,
	"generated_queries" jsonb,
	"retrieved_chunk_ids" jsonb NOT NULL,
	"reranked_chunk_ids" jsonb NOT NULL,
	"final_chunk_ids" jsonb NOT NULL,
	"answer" text NOT NULL,
	"citations" jsonb NOT NULL,
	"confidence" "confidence_level" NOT NULL,
	"confidence_score" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"token_usage" jsonb,
	"model_used" varchar(120) NOT NULL,
	"embedding_model_used" varchar(120) NOT NULL,
	"user_feedback" "rag_feedback",
	"user_feedback_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "citations" jsonb;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "confidence" "confidence_level";--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "used_chunk_ids" jsonb;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "query_intent" "query_intent";--> statement-breakpoint
ALTER TABLE "document_parent_sections" ADD CONSTRAINT "document_parent_sections_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_parent_sections" ADD CONSTRAINT "document_parent_sections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_tables" ADD CONSTRAINT "document_tables_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_tables" ADD CONSTRAINT "document_tables_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_parent_section_id_document_parent_sections_id_fk" FOREIGN KEY ("parent_section_id") REFERENCES "public"."document_parent_sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rag_evaluation_logs" ADD CONSTRAINT "rag_evaluation_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_parent_sections_document_id_idx" ON "document_parent_sections" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "document_parent_sections_user_id_idx" ON "document_parent_sections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "document_parent_sections_user_document_idx" ON "document_parent_sections" USING btree ("user_id","document_id");--> statement-breakpoint
CREATE INDEX "document_tables_document_id_idx" ON "document_tables" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "document_tables_user_id_idx" ON "document_tables" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "document_tables_user_document_idx" ON "document_tables" USING btree ("user_id","document_id");--> statement-breakpoint
CREATE INDEX "document_chunks_parent_section_idx" ON "document_chunks" USING btree ("parent_section_id");--> statement-breakpoint
CREATE INDEX "document_chunks_content_type_idx" ON "document_chunks" USING btree ("content_type");--> statement-breakpoint
CREATE INDEX "document_chunks_sparse_text_idx" ON "document_chunks" USING gin (to_tsvector('simple', coalesce("sparse_text", "content")));--> statement-breakpoint
CREATE INDEX "rag_evaluation_logs_user_id_idx" ON "rag_evaluation_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "rag_evaluation_logs_created_at_idx" ON "rag_evaluation_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "rag_evaluation_logs_user_created_at_idx" ON "rag_evaluation_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_messages_request_id_idx" ON "chat_messages" USING btree ("request_id");
