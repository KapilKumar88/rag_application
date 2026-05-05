export type AppConfig = {
  APP_NAME: string;
  AUTH_TOKEN_STORAGE_KEY: string;
};

const appConfig: AppConfig = Object.freeze({
  APP_NAME: import.meta.env.VITE_APP_NAME,
  AUTH_TOKEN_STORAGE_KEY: "rag-assistant-auth-token",
});

export default appConfig;
