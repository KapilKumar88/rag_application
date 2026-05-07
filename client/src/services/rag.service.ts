import { API_ENDPOINTS } from "@/constants/api.constants";
import { apiClient } from "@/lib/api-client";

import type { ApiSuccessResponse } from "@/types/api.types";
import type { RagAnswer, RagAskPayload, RagFeedbackPayload } from "@/types/chat.types";

export const ragService = {
  ask(payload: RagAskPayload): Promise<ApiSuccessResponse<RagAnswer>> {
    return apiClient.request<ApiSuccessResponse<RagAnswer>>(API_ENDPOINTS.RAG.ASK, {
      method: "POST",
      body: payload,
    });
  },

  feedback(payload: RagFeedbackPayload): Promise<ApiSuccessResponse<null>> {
    return apiClient.request<ApiSuccessResponse<null>>(API_ENDPOINTS.RAG.FEEDBACK, {
      method: "POST",
      body: payload,
    });
  },
};
