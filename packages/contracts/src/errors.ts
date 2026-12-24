import { z } from "zod";

export const ErrorCode = z.enum([
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "EMERGENCY_STOP",
  "BUDGET_EXHAUSTED",
  "RATE_LIMITED",
  "INVALID_CREDENTIALS",
  "SESSION_EXPIRED",
  "INTERNAL",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

/** Every non-2xx response. `requestId` is the correlation id. */
export const ApiError = z.strictObject({
  error: z.strictObject({ code: ErrorCode, message: z.string(), details: z.unknown().optional() }),
  requestId: z.string(),
});
export type ApiError = z.infer<typeof ApiError>;
