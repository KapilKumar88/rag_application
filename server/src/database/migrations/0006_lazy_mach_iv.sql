ALTER TABLE "rag_evaluation_logs" ADD COLUMN "stage_latencies" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_chunks_sparse_text_idx" ON "document_chunks" USING gin (to_tsvector('simple', coalesce("sparse_text", "content")));
