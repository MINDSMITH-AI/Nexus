import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { PRINCIPAL_RESOLVER, type PrincipalResolver } from "../application/principal-resolver.js";
import type { Principal } from "../domain/principal.js";

export type AuthenticatedRequest = FastifyRequest & { principal?: Principal };

@Injectable()
export class PrincipalGuard implements CanActivate {
  constructor(@Inject(PRINCIPAL_RESOLVER) private readonly resolver: PrincipalResolver) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = this.resolver.resolve(request.headers);
    if (!principal) throw new UnauthorizedException("Sign in required");
    request.principal = principal;
    return true;
  }
}
