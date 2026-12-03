import { forbidden } from "./errors.js";

export type Role = "admin" | "approver" | "viewer";

/** Who is calling and for which tenant. Authentication (identity context) produces it; use cases only consume it. */
export type Principal = {
  readonly userId: string;
  readonly workspaceId: string;
  readonly roles: readonly Role[];
};

export type Permission =
  "workspace.read" | "project.write" | "governance.read" | "governance.control" | "approval.decide";

const GRANTS: Record<Role, readonly Permission[]> = {
  admin: ["workspace.read", "project.write", "governance.read", "governance.control", "approval.decide"],
  approver: ["workspace.read", "governance.read", "approval.decide"],
  viewer: ["workspace.read", "governance.read"],
};

export const can = (p: Principal, permission: Permission): boolean =>
  p.roles.some((r) => GRANTS[r].includes(permission));

/** Server-side authorization for a use case. The UI hiding a button is not authorization. */
export function authorize(p: Principal, permission: Permission): void {
  if (!can(p, permission)) throw forbidden();
}

/** Where a call runs: tenant, optional project, and the id that ties its audit records together. */
export type CallContext = {
  readonly principal: Principal;
  readonly correlationId: string;
};

export const actorOf = (p: Principal): string => `user:${p.userId}`;
