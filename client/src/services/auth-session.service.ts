import appConfig from "@/config/app.config";
import type { AuthData } from "@/types/auth.types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAuthData(value: unknown): value is AuthData {
  if (!isRecord(value) || !isRecord(value.user) || !isRecord(value.token)) {
    return false;
  }

  return (
    typeof value.user.id === "string" &&
    typeof value.user.name === "string" &&
    typeof value.user.email === "string" &&
    typeof value.user.isEmailVerified === "boolean" &&
    typeof value.user.createdAt === "string" &&
    typeof value.token.accessToken === "string" &&
    typeof value.token.expiresAt === "string"
  );
}

export const authSessionService = {
  save(authData: AuthData): void {
    globalThis.localStorage.setItem(appConfig.AUTH_TOKEN_STORAGE_KEY, JSON.stringify(authData));
  },

  get(): AuthData | null {
    const storedAuthData = globalThis.localStorage.getItem(appConfig.AUTH_TOKEN_STORAGE_KEY);

    if (!storedAuthData) {
      return null;
    }

    try {
      const parsedAuthData: unknown = JSON.parse(storedAuthData);

      if (!isAuthData(parsedAuthData)) {
        this.clear();
        return null;
      }

      const expiresAtTime = Date.parse(parsedAuthData.token.expiresAt);

      if (!Number.isFinite(expiresAtTime) || expiresAtTime <= Date.now()) {
        this.clear();
        return null;
      }

      return parsedAuthData;
    } catch {
      this.clear();
      return null;
    }
  },

  getAccessToken(): string | null {
    return this.get()?.token.accessToken ?? null;
  },

  isAuthenticated(): boolean {
    return this.get() !== null;
  },

  clear(): void {
    globalThis.localStorage.removeItem(appConfig.AUTH_TOKEN_STORAGE_KEY);
  },
};
