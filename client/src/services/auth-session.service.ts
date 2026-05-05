import appConfig from "@/config/app.config";
import type { AuthData } from "@/types/auth.types";

export const authSessionService = {
  save(authData: AuthData): void {
    globalThis.localStorage.setItem(appConfig.AUTH_TOKEN_STORAGE_KEY, JSON.stringify(authData));
  },

  clear(): void {
    globalThis.localStorage.removeItem(appConfig.AUTH_TOKEN_STORAGE_KEY);
  },
};
