import { API_ENDPOINTS } from "@/constants/api.constants";
import { apiClient } from "@/lib/api-client";

import type { AuthResponse, LoginPayload, RegisterPayload } from "@/types/auth.types";

export const authService = {
  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiClient.request<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
      method: "POST",
      body: payload,
    });
  },

  register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiClient.request<AuthResponse>(API_ENDPOINTS.AUTH.REGISTER, {
      method: "POST",
      body: payload,
    });
  },
};
