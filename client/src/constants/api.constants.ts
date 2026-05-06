export const API_ENDPOINTS = Object.freeze({
  AUTH: {
    LOGIN: "/v1/auth/login",
    LOGOUT: "/v1/auth/logout",
    ME: "/v1/auth/me",
    REGISTER: "/v1/auth/register",
  },
  CHAT: {
    STREAM: "/v1/chat/stream",
  },
  DOCUMENTS: {
    LIST: "/v1/documents",
    DETAIL: (documentId: string) => `/v1/documents/${documentId}`,
    REINDEX: (documentId: string) => `/v1/documents/${documentId}/reindex`,
  },
});
