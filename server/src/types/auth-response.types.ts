export type AuthUserResponse = {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: string;
};

export type AuthTokenResponse = {
  accessToken: string;
  expiresAt: string;
};

export type AuthResponse = {
  user: AuthUserResponse;
  token: AuthTokenResponse;
};

export type ApiSuccessResponse<TData> = {
  success: true;
  message: string;
  data: TData;
};
