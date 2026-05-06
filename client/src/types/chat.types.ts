import type { DocumentItem } from "./document.types";

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  conversationId?: string;
  role: ChatRole;
  content: string;
  thinking?: string[];
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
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

export type ChatStreamErrorEvent = {
  event: "error";
  data: {
    message: string;
  };
};

export type ChatStreamEvent =
  | ChatStreamTokenEvent
  | ChatStreamThinkingEvent
  | ChatStreamDoneEvent
  | ChatStreamErrorEvent;
