export type ApiConfig = {
  API_BASE_URL: string;
  TIME_OUT_MS: number;
};

const apiConfig: ApiConfig = Object.freeze({
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  TIME_OUT_MS: 30_000,
});

export default apiConfig;
