import type { Principal } from "../domain/principal.js";

/** Turns request headers into a Principal, or null when the caller isn't authenticated. Implemented by identity. */
export interface PrincipalResolver {
  resolve(headers: Readonly<Record<string, string | string[] | undefined>>): Promise<Principal | null>;
}

export const PRINCIPAL_RESOLVER = Symbol("PRINCIPAL_RESOLVER");
