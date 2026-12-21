export type ErrorCode =
  | "validation_error"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "slot_unavailable"
  | "state_conflict"
  | "rate_limited"
  | "unexpected_error";

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (message = "Some details need attention.", details?: unknown) =>
  new AppError(400, "validation_error", message, details);

export const unauthenticated = (message = "Sign in to continue.") =>
  new AppError(401, "unauthenticated", message);

export const forbidden = (message = "You do not have access to this action.") =>
  new AppError(403, "forbidden", message);

export const notFound = (message = "That record could not be found.") =>
  new AppError(404, "not_found", message);

export const conflict = (message = "This action conflicts with the current state.") =>
  new AppError(409, "state_conflict", message);

export const slotUnavailable = (message = "The selected time is no longer available.") =>
  new AppError(409, "slot_unavailable", message);

export const rateLimited = (message = "Too many attempts. Please wait a moment.") =>
  new AppError(429, "rate_limited", message);
