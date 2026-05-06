import type { DocumentResponse } from './document-response.types';
import type {
  ChatConversation,
  ChatMessage,
  ChatMessageRole,
} from '../database/schemas';

export type ChatMessageResponse = {
  id: string;
  conversationId: string;
  role: ChatMessageRole;
  content: string;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  createdAt: string;
};

export type ChatConversationResponse = {
  id: string;
  title: string | null;
  documents: DocumentResponse[];
  createdAt: string;
  updatedAt: string;
};

export type ChatConversationDetailResponse = ChatConversationResponse & {
  messages: ChatMessageResponse[];
};

export type ChatConversationListResponse = {
  items: ChatConversationResponse[];
};

export type ChatConversationWithDocuments = {
  conversation: ChatConversation;
  documents: DocumentResponse[];
};

export type ChatConversationDetail = ChatConversationWithDocuments & {
  messages: ChatMessage[];
};
