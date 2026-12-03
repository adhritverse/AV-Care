import type { ApiErrorEnvelope, ApiSuccessEnvelope, PaginationMeta } from "@/types/api";

const RAW_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

// Django's runserver binds IPv4 127.0.0.1 by default; connecting to `localhost` on Windows
// triggers a ~2s IPv6 (::1) SYN timeout on every non-pooled connection before falling back.
const API_BASE_URL = RAW_API_BASE_URL.replace(
  /^http:\/\/localhost(?=(?::\d+)?(?:\/|$))/i,
  "http://127.0.0.1"
);

export class ApiClientError extends Error {
  status: number;
  code: string;
  errors: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code: string = "API_ERROR",
    errors: Record<string, string[]> = {}
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const DEFAULT_GET_TIMEOUT_MS = 8_000;
const DEFAULT_MUTATION_TIMEOUT_MS = 10_000;

export interface RequestOptions extends Omit<RequestInit, "body"> {
  token?: string | null;
  params?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  timeoutMs?: number;
}

function buildUrl(path: string, params?: RequestOptions["params"]): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${cleanPath}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    });
  }
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; meta: PaginationMeta | null; message: string }> {
  const { token, params, body, headers, timeoutMs, signal, ...rest } = options;
  const method = (rest.method || "GET").toUpperCase();
  const effectiveTimeoutMs =
    timeoutMs ?? (method === "GET" || method === "HEAD" ? DEFAULT_GET_TIMEOUT_MS : DEFAULT_MUTATION_TIMEOUT_MS);

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = signal ? null : new AbortController();
  const timer =
    controller && effectiveTimeoutMs > 0
      ? setTimeout(() => controller.abort(), effectiveTimeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      ...rest,
      signal: signal ?? controller?.signal,
      headers: finalHeaders,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError" && !signal?.aborted) {
      throw new ApiClientError("Request timed out. Please try again.", 408, "REQUEST_TIMEOUT");
    }
    throw err;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }

  let parsed: ApiSuccessEnvelope<T> | ApiErrorEnvelope | null = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok || (parsed && parsed.success === false)) {
    const errBody = parsed as ApiErrorEnvelope | null;
    throw new ApiClientError(
      errBody?.message || `Request failed with status ${response.status}`,
      response.status,
      errBody?.code || "API_ERROR",
      errBody?.errors || {}
    );
  }

  const okBody = parsed as ApiSuccessEnvelope<T>;
  return {
    data: okBody.data,
    meta: okBody.meta ?? null,
    message: okBody.message || "Request completed successfully",
  };
}
