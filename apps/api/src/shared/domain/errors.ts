/** Business-rule failures. Pure TypeScript; the HTTP layer maps them once (shared/http/error.filter.ts). */
export type DomainErrorKind =
  "validation" | "not_found" | "conflict" | "forbidden" | "policy" | "unauthenticated" | "rate_limited";

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    /** Machine-readable, stable: EMERGENCY_STOP, BUDGET_EXHAUSTED, … */
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const validation = (message: string, details?: Record<string, unknown>) =>
  new DomainError("validation", "VALIDATION_FAILED", message, details);
export const notFound = (what: string) => new DomainError("not_found", "NOT_FOUND", `${what} not found`);
export const conflict = (message: string, details?: Record<string, unknown>) =>
  new DomainError("conflict", "CONFLICT", message, details);
export const forbidden = (message = "You don't have permission to do this") =>
  new DomainError("forbidden", "FORBIDDEN", message);
/** A policy refusal with its own code, e.g. EMERGENCY_STOP or BUDGET_EXHAUSTED. */
export const policy = (code: string, message: string, details?: Record<string, unknown>) =>
  new DomainError("policy", code, message, details);
/** No valid credentials or session: 401. The code says why (INVALID_CREDENTIALS, SESSION_EXPIRED, UNAUTHENTICATED). */
export const unauthenticated = (code: string, message: string) =>
  new DomainError("unauthenticated", code, message);
/** Too many attempts: 429. `retryAfterSeconds` tells the caller when to come back. */
export const rateLimited = (message: string, retryAfterSeconds: number) =>
  new DomainError("rate_limited", "RATE_LIMITED", message, { retryAfterSeconds });
