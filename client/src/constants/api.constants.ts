export const API_ENDPOINTS = Object.freeze({
  AUTH: {
    LOGIN: "/v1/auth/login",
    LOGOUT: "/v1/auth/logout",
    ME: "/v1/auth/me",
    REGISTER: "/v1/auth/register",
  },
  CHAT: {
    CONVERSATIONS: "/v1/chat/conversations",
    CONVERSATION_DETAIL: (conversationId: string) => `/v1/chat/conversations/${conversationId}`,
    CONVERSATION_DOCUMENTS: (conversationId: string) =>
      `/v1/chat/conversations/${conversationId}/documents`,
    STREAM: (conversationId: string) => `/v1/chat/conversations/${conversationId}/stream`,
  },
  DOCUMENTS: {
    LIST: "/v1/documents",
    UPLOAD: "/v1/documents/upload",
    DETAIL: (documentId: string) => `/v1/documents/${documentId}`,
    REINDEX: (documentId: string) => `/v1/documents/${documentId}/reindex`,
  },
  RAG: {
    ASK: "/v1/rag/ask",
    FEEDBACK: "/v1/rag/feedback",
  },
});
