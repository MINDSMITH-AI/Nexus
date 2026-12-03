import type { PrincipalResolver } from "../application/principal-resolver.js";
import type { Principal, Role } from "../domain/principal.js";

const ROLES: readonly Role[] = ["admin", "approver", "viewer"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** Fail closed: until the identity context exists, production authenticates nobody. */
export class DenyAllResolver implements PrincipalResolver {
  resolve(): Principal | null {
    return null;
  }
}

/**
 * Development and tests only (never wired in production): x-dev-user, x-dev-workspace (uuid) and x-dev-roles
 * (comma-separated). Replaced by the identity context's session resolver.
 */
export class DevHeaderResolver implements PrincipalResolver {
  resolve(headers: Readonly<Record<string, string | string[] | undefined>>): Principal | null {
    const userId = one(headers["x-dev-user"]);
    const workspaceId = one(headers["x-dev-workspace"]);
    if (!userId || !workspaceId || !UUID.test(workspaceId)) return null;
    const roles = (one(headers["x-dev-roles"]) ?? "")
      .split(",")
      .map((r) => r.trim())
      .filter((r): r is Role => ROLES.includes(r as Role));
    return { userId, workspaceId, roles };
  }
}
