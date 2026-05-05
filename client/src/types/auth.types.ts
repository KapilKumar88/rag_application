import type { ApiSuccessResponse } from "./api.types";

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: string;
};

export type AuthToken = {
  accessToken: string;
  expiresAt: string;
};

export type AuthData = {
  user: AuthUser;
  token: AuthToken;
};

export type AuthResponse = ApiSuccessResponse<AuthData>;
