import { Inject, Injectable } from "@nestjs/common";
import type { PrincipalResolver } from "../../../shared/application/principal-resolver.js";
import { DomainError } from "../../../shared/domain/errors.js";
import type { Principal } from "../../../shared/domain/principal.js";
import { GetCurrentPrincipalUseCase } from "../application/session.use-cases.js";
import { readCookie, SESSION_COOKIE } from "./session-cookie.js";

type Headers = Readonly<Record<string, string | string[] | undefined>>;

/** Resolves the principal from the session cookie. A missing, expired or revoked session is "not authenticated". */
@Injectable()
export class SessionPrincipalResolver implements PrincipalResolver {
  constructor(@Inject(GetCurrentPrincipalUseCase) private readonly current: GetCurrentPrincipalUseCase) {}

  async resolve(headers: Headers): Promise<Principal | null> {
    const token = readCookie(headers["cookie"], SESSION_COOKIE);
    if (!token) return null;
    try {
      return (await this.current.execute(token)).principal;
    } catch (e) {
      if (e instanceof DomainError && e.kind === "unauthenticated") return null;
      throw e;
    }
  }
}

/** Tries each resolver in order; the first that knows the caller wins. */
export class FirstMatchResolver implements PrincipalResolver {
  constructor(private readonly resolvers: readonly PrincipalResolver[]) {}

  async resolve(headers: Headers): Promise<Principal | null> {
    for (const r of this.resolvers) {
      const principal = await r.resolve(headers);
      if (principal) return principal;
    }
    return null;
  }
}
