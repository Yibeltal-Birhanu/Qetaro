import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { AppError, validationError } from "@/lib/errors";

export function correlationIdFrom(request: Request): string {
  const provided = request.headers.get("x-correlation-id");
  if (provided && /^[\w.-]{1,80}$/.test(provided)) return provided;
  return randomUUID();
}

export function apiJson(
  request: Request,
  data: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): NextResponse {
  return NextResponse.json(data, {
    status: init.status ?? 200,
    headers: {
      "x-correlation-id": correlationIdFrom(request),
      "cache-control": "no-store",
      ...init.headers,
    },
  });
}

export function apiError(request: Request, error: unknown): NextResponse {
  const correlationId = correlationIdFrom(request);

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          correlationId,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
      {
        status: error.status,
        headers: {
          "x-correlation-id": correlationId,
          "cache-control": "no-store",
        },
      },
    );
  }

  console.error(`[${correlationId}] unhandled API error`, error);

  return NextResponse.json(
    {
      error: {
        code: "unexpected_error",
        message: "Something went wrong on our side. Please try again.",
        correlationId,
      },
    },
    {
      status: 500,
      headers: { "x-correlation-id": correlationId, "cache-control": "no-store" },
    },
  );
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw validationError("Send the request as JSON.");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw validationError("Some details need attention.", parsed.error.flatten().fieldErrors);
  }
  return parsed.data;
}

export function parseQuery<T>(url: string, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(url).searchParams.entries());
  const parsed = schema.safeParse(params);
  if (!parsed.success) {
    throw validationError("Some filters are invalid.", parsed.error.flatten().fieldErrors);
  }
  return parsed.data;
}
