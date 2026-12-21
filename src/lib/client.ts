export interface ApiErrorPayload {
  code: string;
  message: string;
  correlationId?: string;
  details?: Record<string, string[]>;
}

export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, headers, ...rest } = init;
  const response = await fetch(path, {
    ...rest,
    headers: {
      ...(json === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = payload?.error as ApiErrorPayload | undefined;
    throw new ApiRequestError(
      response.status,
      error ?? {
        code: "unexpected_error",
        message: "Something went wrong. Please try again.",
      },
    );
  }

  return payload as T;
}

export async function apiPost<T>(path: string, json?: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "POST", json });
}

export async function apiPatch<T>(path: string, json?: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "PATCH", json });
}

export async function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "DELETE" });
}
