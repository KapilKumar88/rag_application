import { API_ENDPOINTS } from "@/constants/api.constants";
import { apiClient } from "@/lib/api-client";

import type { ApiSuccessResponse } from "@/types/api.types";
import type { DocumentItem, DocumentListQuery, DocumentListResponse } from "@/types/document.types";

function buildDocumentListPath(query: DocumentListQuery = {}): string {
  const params = new URLSearchParams();

  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));

  const queryString = params.toString();

  return queryString
    ? `${API_ENDPOINTS.DOCUMENTS.LIST}?${queryString}`
    : API_ENDPOINTS.DOCUMENTS.LIST;
}

export const documentService = {
  list(query?: DocumentListQuery): Promise<ApiSuccessResponse<DocumentListResponse>> {
    return apiClient.request<ApiSuccessResponse<DocumentListResponse>>(
      buildDocumentListPath(query),
    );
  },

  upload(file: File): Promise<ApiSuccessResponse<DocumentItem>> {
    const formData = new FormData();
    formData.append("file", file);

    return apiClient.request<ApiSuccessResponse<DocumentItem>>(API_ENDPOINTS.DOCUMENTS.UPLOAD, {
      method: "POST",
      body: formData,
    });
  },

  reindex(documentId: string): Promise<ApiSuccessResponse<DocumentItem>> {
    return apiClient.request<ApiSuccessResponse<DocumentItem>>(
      API_ENDPOINTS.DOCUMENTS.REINDEX(documentId),
      { method: "POST" },
    );
  },

  delete(documentId: string): Promise<ApiSuccessResponse<null>> {
    return apiClient.request<ApiSuccessResponse<null>>(API_ENDPOINTS.DOCUMENTS.DETAIL(documentId), {
      method: "DELETE",
    });
  },
};
