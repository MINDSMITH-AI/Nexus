import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { ApiError, ErrorCode } from "@nexus/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";
import { DomainError, type DomainErrorKind } from "../domain/errors.js";

const KIND_STATUS: Record<DomainErrorKind, number> = {
  validation: 400,
  not_found: 404,
  conflict: 409,
  forbidden: 403,
  policy: 409,
  unauthenticated: 401,
  rate_limited: 429,
};

const BY_STATUS: Record<number, ErrorCode> = {
  400: "VALIDATION_FAILED",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "RATE_LIMITED",
};

const KNOWN_CODES = new Set<string>([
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

/** One error shape for every failure; unexpected errors never leak their message. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(err: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest>();

    let status = 500;
    let code: ErrorCode = "INTERNAL";
    let message = "Internal server error";
    let details: unknown;

    if (err instanceof DomainError) {
      status = KIND_STATUS[err.kind];
      code = KNOWN_CODES.has(err.code) ? (err.code as ErrorCode) : (BY_STATUS[status] ?? "INTERNAL");
      message = err.message;
      details = err.details;
    } else if (err instanceof HttpException) {
      status = err.getStatus();
      code = BY_STATUS[status] ?? "INTERNAL";
      const response = err.getResponse();
      message = status >= 500 ? "Internal server error" : err.message;
      if (typeof response === "object" && "details" in response) details = response.details;
    }

    const body: ApiError = {
      error: { code, message, ...(details === undefined ? {} : { details }) },
      requestId: request.id,
    };
    void reply.code(status).send(body);
  }
}
