import apiConfig from "@/config/api.config";
import { authSessionService } from "@/services/auth-session.service";
import type { ApiErrorResponse } from "@/types/api.types";

export class ApiClientError extends Error {
  readonly status: number;
  readonly response: ApiErrorResponse | null;

  constructor(params: { message: string; status: number; response: ApiErrorResponse | null }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.response = params.response;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

function buildUrl(path: string): string {
  const normalizedBaseUrl = apiConfig.API_BASE_URL.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${normalizedBaseUrl}${normalizedPath}`;
}

async function parseJsonResponse<TResponse>(response: Response): Promise<TResponse> {
  const contentType = response.headers.get("content-type");

  if (!contentType?.includes("application/json")) {
    return null as TResponse;
  }

  return (await response.json()) as TResponse;
}

export const apiClient = {
  async request<TResponse>(path: string, options: RequestOptions = {}): Promise<TResponse> {
    const accessToken = authSessionService.getAccessToken();
    const response = await fetch(buildUrl(path), {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
    const responseBody = await parseJsonResponse<TResponse | ApiErrorResponse>(response);

    if (!response.ok) {
      if (response.status === 401) {
        authSessionService.clear();
      }

      const errorResponse =
        typeof responseBody === "object" && responseBody !== null
          ? (responseBody as ApiErrorResponse)
          : null;

      throw new ApiClientError({
        status: response.status,
        message: errorResponse?.message ?? "Request failed",
        response: errorResponse,
      });
    }

    return responseBody as TResponse;
  },
};
