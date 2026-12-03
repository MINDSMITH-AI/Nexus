import { createParamDecorator, type ExecutionContext, UnauthorizedException } from "@nestjs/common";
import type { CallContext } from "../domain/principal.js";
import type { AuthenticatedRequest } from "./principal.guard.js";

/** The caller and the correlation id (the request id) for a use case. Requires PrincipalGuard. */
export const CurrentCall = createParamDecorator((_data: unknown, context: ExecutionContext): CallContext => {
  const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!request.principal) throw new UnauthorizedException("Sign in required");
  return { principal: request.principal, correlationId: request.id };
});
