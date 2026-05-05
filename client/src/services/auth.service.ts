import { API_ENDPOINTS } from "@/constants/api.constants";
import { apiClient } from "@/lib/api-client";

import type { AuthResponse, LoginPayload, RegisterPayload, AuthUser } from "@/types/auth.types";
import type { ApiSuccessResponse } from "@/types/api.types";

export const authService = {
  getCurrentUser(): Promise<ApiSuccessResponse<AuthUser>> {
    return apiClient.request<ApiSuccessResponse<AuthUser>>(API_ENDPOINTS.AUTH.ME);
  },

  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiClient.request<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
      method: "POST",
      body: payload,
    });
  },

  logout(): Promise<ApiSuccessResponse<null>> {
    return apiClient.request<ApiSuccessResponse<null>>(API_ENDPOINTS.AUTH.LOGOUT, {
      method: "POST",
    });
  },

  register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiClient.request<AuthResponse>(API_ENDPOINTS.AUTH.REGISTER, {
      method: "POST",
      body: payload,
    });
  },
};
