import type { DocumentItem } from "./document.types";

export type ChatRole = "user" | "assistant";

export type QueryIntent =
  | "semantic_question"
  | "exact_lookup"
  | "summary"
  | "comparison"
  | "multi_document_question"
  | "specific_document_question"
  | "table_or_number_question"
  | "code_or_api_question";

export type ConfidenceLevel = "high" | "medium" | "low";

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

export type ChatMessage = {
  id: string;
  conversationId?: string;
  role: ChatRole;
  content: string;
  thinking?: string[];
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  requestId?: string | null;
  citations?: Citation[];
  confidence?: ConfidenceLevel | null;
  usedChunkIds?: string[];
  queryIntent?: QueryIntent | null;
  sources?: string[];
  createdAt?: string;
};

export type ChatConversation = {
  id: string;
  title: string | null;
  documents: DocumentItem[];
  createdAt: string;
  updatedAt: string;
};

export type ChatConversationDetail = ChatConversation & {
  messages: ChatMessage[];
};

export type ChatConversationListResponse = {
  items: ChatConversation[];
};

export type StreamChatPayload = {
  message: string;
  model?: string;
};

export type RagAskPayload = {
  question: string;
  documentIds?: string[];
  conversationId?: string;
  model?: string;
};

export type RagAnswer = {
  requestId: string;
  answer: string;
  citations: Citation[];
  confidence: ConfidenceLevel;
  usedChunks: string[];
  tokenUsage?: TokenUsage;
  stageLatencies: RagStageLatencies;
};

export type RagFeedbackPayload = {
  requestId: string;
  feedback: "positive" | "negative" | "neutral";
  comment?: string;
};

export type CreateChatConversationPayload = {
  documentIds: string[];
};

export type UpdateChatConversationDocumentsPayload = {
  documentIds: string[];
};

export type ChatStreamTokenEvent = {
  event: "token";
  data: {
    content: string;
  };
};

export type ChatStreamThinkingEvent = {
  event: "thinking";
  data: {
    content: string;
  };
};

export type ChatStreamDoneEvent = {
  event: "done";
  data: {
    message: "Complete";
  };
};

export type ChatStreamMetadataEvent = {
  event: "metadata";
  data: {
    requestId: string;
    citations: Citation[];
    confidence: ConfidenceLevel;
    usedChunks: string[];
    tokenUsage?: TokenUsage;
  };
};

export type ChatStreamErrorEvent = {
  event: "error";
  data: {
    message: string;
  };
};

export type ChatStreamEvent =
  | ChatStreamTokenEvent
  | ChatStreamThinkingEvent
  | ChatStreamMetadataEvent
  | ChatStreamDoneEvent
  | ChatStreamErrorEvent;
