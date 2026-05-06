import apiConfig from "@/config/api.config";
import { isRecord } from "@/helpers";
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

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function buildRequestInit(options: RequestOptions): RequestInit {
  const isFormData = isFormDataBody(options.body);

  return {
    method: options.method ?? "GET",
    headers: buildAuthHeaders(isFormData ? {} : { "Content-Type": "application/json" }),
    body:
      options.body === undefined
        ? undefined
        : isFormData
          ? options.body
          : JSON.stringify(options.body),
    signal: options.signal,
  };
}

export function buildApiUrl(path: string): string {
  const normalizedBaseUrl = apiConfig.API_BASE_URL.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${normalizedBaseUrl}${normalizedPath}`;
}

export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return (
    isRecord(value) &&
    value.success === false &&
    typeof value.message === "string" &&
    "data" in value
  );
}

export function buildAuthHeaders(headers: HeadersInit = {}): HeadersInit {
  const accessToken = authSessionService.getAccessToken();

  return {
    ...headers,
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

async function parseJsonResponse<TResponse>(response: Response): Promise<TResponse> {
  const contentType = response.headers.get("content-type");

  if (!contentType?.includes("application/json")) {
    return null as TResponse;
  }

  return (await response.json()) as TResponse;
}

export async function parseApiErrorResponse(response: Response): Promise<ApiErrorResponse | null> {
  const responseBody = await parseJsonResponse<unknown>(response);

  return isApiErrorResponse(responseBody) ? responseBody : null;
}

export function clearSessionOnUnauthorized(status: number): void {
  if (status === 401) {
    authSessionService.clear();
  }
}

export const apiClient = {
  async request<TResponse>(path: string, options: RequestOptions = {}): Promise<TResponse> {
    const response = await fetch(buildApiUrl(path), buildRequestInit(options));
    const responseBody = await parseJsonResponse<TResponse | ApiErrorResponse>(response);

    if (!response.ok) {
      clearSessionOnUnauthorized(response.status);

      const errorResponse = isApiErrorResponse(responseBody) ? responseBody : null;

      throw new ApiClientError({
        status: response.status,
        message: errorResponse?.message ?? "Request failed",
        response: errorResponse,
      });
    }

    return responseBody as TResponse;
  },
};
