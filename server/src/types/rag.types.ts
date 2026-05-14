export type ChunkContentType =
  | 'paragraph'
  | 'table'
  | 'image_ocr'
  | 'code'
  | 'heading'
  | 'list';

export type QueryIntent =
  | 'semantic_question'
  | 'exact_lookup'
  | 'summary'
  | 'comparison'
  | 'multi_document_question'
  | 'specific_document_question'
  | 'table_or_number_question'
  | 'code_or_api_question';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type RagFeedbackValue = 'positive' | 'negative' | 'neutral';

export type ChunkMetadata = {
  chunkId: string;
  documentId: string;
  userId: string;
  fileName: string;
  fileType: string;
  pageNumber?: number;
  sectionTitle?: string;
  documentType?: string;
  contentType: ChunkContentType;
  language?: string;
  createdAt: string;
  updatedAt?: string;
  parentSectionId?: string;
  previousChunkId?: string;
  nextChunkId?: string;
};

export type HybridSearchInput = {
  query: string;
  userId: string;
  documentIds?: string[];
  filters?: RagSearchFilters;
  topK?: number;
  denseWeight?: number;
  sparseWeight?: number;
};

export type RagSearchFilters = {
  fileType?: string;
  language?: string;
  contentType?: ChunkContentType;
  folderId?: string;
  projectId?: string;
  createdAfter?: string;
  createdBefore?: string;
};

export type HybridSearchResult = {
  chunkId: string;
  documentId: string;
  text: string;
  metadata: ChunkMetadata;
  denseScore?: number;
  sparseScore?: number;
  combinedScore: number;
};

export type RerankInput = {
  query: string;
  candidates: HybridSearchResult[];
  topK: number;
};

export type RerankedChunk = HybridSearchResult & {
  rerankScore?: number;
  finalScore: number;
};

export type QueryUnderstandingResult = {
  intent: QueryIntent;
  rewrittenQuery?: string;
  shouldUseMultiQuery: boolean;
  shouldUseKeywordBoost: boolean;
  shouldUseTableSearch: boolean;
  shouldUseDocumentLevelRetrieval: boolean;
  detectedDocumentRefs?: string[];
  detectedExactTerms?: string[];
};

export type Citation = {
  sourceId?: string;
  documentId: string;
  chunkId: string;
  fileName: string;
  pageNumber?: number;
  sectionTitle?: string;
  quote?: string;
};

export type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type RagStageLatencies = {
  documentResolutionMs?: number;
  queryUnderstandingMs?: number;
  queryExpansionMs?: number;
  retrievalMs?: number;
  rerankingMs?: number;
  parentEnrichmentMs?: number;
  citationMs?: number;
  generationMs?: number;
  sourceMarkerValidationMs?: number;
  confidenceMs?: number;
};

export type RagAnswer = {
  requestId: string;
  answer: string;
  citations: Citation[];
  confidence: ConfidenceLevel;
  usedChunks: string[];
  tokenUsage?: TokenUsage;
};

export type ConfidenceInput = {
  queryIntent: QueryIntent;
  chunks: RerankedChunk[];
  citations: Citation[];
  answer: string;
  sourceMarkerValidation?: SourceMarkerValidationResult;
};

export type ConfidenceResult = {
  level: ConfidenceLevel;
  score: number;
  reasons: string[];
};

export type SourceMarkerValidationResult = {
  valid: boolean;
  referencedSourceIds: string[];
  invalidSourceIds: string[];
  uncitedSentenceCount: number;
  reasons: string[];
};

export type RagPipelineInput = {
  question: string;
  userId: string;
  documentIds?: string[];
  conversationId?: string;
  model?: string;
  signal?: AbortSignal;
};

export type RagPipelineResult = RagAnswer & {
  queryIntent: QueryIntent;
  rewrittenQuery?: string;
  generatedQueries?: string[];
  retrievedChunkIds: string[];
  rerankedChunkIds: string[];
  finalChunkIds: string[];
  modelUsed: string;
  embeddingModelUsed: string;
  latencyMs: number;
  stageLatencies: RagStageLatencies;
};
