import { API_ENDPOINTS } from "@/constants/api.constants";
import {
  ApiClientError,
  buildApiUrl,
  buildAuthHeaders,
  clearSessionOnUnauthorized,
  parseApiErrorResponse,
} from "@/lib/api-client";
import { processChatSseStream } from "@/lib/sse-client";
import type { StreamChatPayload } from "@/types/chat.types";

type StreamChatOptions = {
  payload: StreamChatPayload;
  signal: AbortSignal;
  onToken: (content: string) => void;
  onError: (message: string) => void;
};

export const chatService = {
  async streamChat(options: StreamChatOptions): Promise<void> {
    const response = await fetch(buildApiUrl(API_ENDPOINTS.CHAT.STREAM), {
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
