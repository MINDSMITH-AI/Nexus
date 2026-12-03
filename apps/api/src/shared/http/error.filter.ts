import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { ApiError, ErrorCode } from "@nexus/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";

const BY_STATUS: Record<number, ErrorCode> = {
  400: "VALIDATION_FAILED",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "RATE_LIMITED",
};

/** One error shape for every failure; unexpected errors never leak their message. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(err: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest>();
    const status = err instanceof HttpException ? err.getStatus() : 500;
    const response = err instanceof HttpException ? err.getResponse() : null;
    const details =
      typeof response === "object" && response !== null && "details" in response
        ? response.details
        : undefined;
    const body: ApiError = {
      error: {
        code: BY_STATUS[status] ?? "INTERNAL",
        message:
          status >= 500 ? "Internal server error" : err instanceof Error ? err.message : "Request failed",
        ...(details === undefined ? {} : { details }),
      },
      requestId: request.id,
    };
    void reply.code(status).send(body);
  }
}
