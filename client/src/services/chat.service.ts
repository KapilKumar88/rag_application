import { API_ENDPOINTS } from "@/constants/api.constants";
import {
  ApiClientError,
  apiClient,
  buildApiUrl,
  buildAuthHeaders,
  clearSessionOnUnauthorized,
  parseApiErrorResponse,
} from "@/lib/api-client";
import { processChatSseStream } from "@/lib/sse-client";
import type { ApiSuccessResponse } from "@/types/api.types";
import type {
  ChatConversation,
  ChatConversationDetail,
  ChatConversationListResponse,
  ChatStreamEvent,
  CreateChatConversationPayload,
  StreamChatPayload,
  UpdateChatConversationDocumentsPayload,
} from "@/types/chat.types";

type StreamChatOptions = {
  conversationId: string;
  payload: StreamChatPayload;
  signal: AbortSignal;
  onToken: (content: string) => void;
  onThinking?: (content: string) => void;
  onMetadata?: (metadata: Extract<ChatStreamEvent, { event: "metadata" }>["data"]) => void;
  onError: (message: string) => void;
};

export const chatService = {
  listConversations(): Promise<ApiSuccessResponse<ChatConversationListResponse>> {
    return apiClient.request<ApiSuccessResponse<ChatConversationListResponse>>(
      API_ENDPOINTS.CHAT.CONVERSATIONS,
    );
  },

  createConversation(
    payload: CreateChatConversationPayload,
  ): Promise<ApiSuccessResponse<ChatConversation>> {
    return apiClient.request<ApiSuccessResponse<ChatConversation>>(
      API_ENDPOINTS.CHAT.CONVERSATIONS,
      {
        method: "POST",
        body: payload,
      },
    );
  },

  getConversation(conversationId: string): Promise<ApiSuccessResponse<ChatConversationDetail>> {
    return apiClient.request<ApiSuccessResponse<ChatConversationDetail>>(
      API_ENDPOINTS.CHAT.CONVERSATION_DETAIL(conversationId),
    );
  },

  updateConversationDocuments(
    conversationId: string,
    payload: UpdateChatConversationDocumentsPayload,
  ): Promise<ApiSuccessResponse<ChatConversation>> {
    return apiClient.request<ApiSuccessResponse<ChatConversation>>(
      API_ENDPOINTS.CHAT.CONVERSATION_DOCUMENTS(conversationId),
      {
        method: "PATCH",
        body: payload,
      },
    );
  },

  async streamChat(options: StreamChatOptions): Promise<void> {
    const response = await fetch(buildApiUrl(API_ENDPOINTS.CHAT.STREAM(options.conversationId)), {
      method: "POST",
      headers: buildAuthHeaders({
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      }),
      body: JSON.stringify(options.payload),
      signal: options.signal,
    });

    if (!response.ok) {
      clearSessionOnUnauthorized(response.status);

      const errorResponse = await parseApiErrorResponse(response);

      throw new ApiClientError({
        status: response.status,
        message: errorResponse?.message ?? "Request failed",
        response: errorResponse,
      });
    }

    if (!response.body) {
      throw new ApiClientError({
        status: response.status,
        message: "Streaming response is unavailable",
        response: null,
      });
    }

    await processChatSseStream(response.body.getReader(), options);
  },
};
