import { forbidden } from "./errors.js";

/** The roles of the Factory design (Settings, People). An organization owner signs in as `admin`. */
export const ROLES = [
  "admin",
  "tech_lead",
  "product_owner",
  "developer",
  "release_owner",
  "platform_owner",
  "viewer",
] as const;
export type Role = (typeof ROLES)[number];

/** Who is calling and for which tenant. Authentication (identity context) produces it; use cases only consume it. */
export type Principal = {
  readonly userId: string;
  readonly workspaceId: string;
  readonly roles: readonly Role[];
};

export type Permission =
  | "workspace.read"
  | "project.write"
  /** Bringing work into the factory: the people who own intake and planning, and developers. */
  | "work_item.write"
  | "governance.read"
  | "governance.control"
  /** Passing an R1 or R2 work item through a gate, one permission per gate's owner in the Factory design. */
  | "gate.intake"
  | "gate.plan"
  | "gate.accept"
  | "gate.merge"
  | "gate.release"
  /** Reading the audit log: admin and tech lead only. */
  | "audit.read"
  | "approval.decide"
  /** Deciding an R3 or R4 approval: admin and tech lead only. */
  | "approval.decide.high_risk";

const READ = ["workspace.read", "governance.read"] as const;
const DECIDE = [...READ, "approval.decide"] as const;

/**
 * Admin: everything. Tech lead: plan approval, R3 and R4. Product owner: readiness, acceptance. Developer:
 * permission prompts. Release owner: release go or no-go. Platform owner: gate and safety-control changes.
 * Viewer: read only. Which kind of decision each role owns is narrowed further when gates carry a kind.
 */
const GATES = ["gate.intake", "gate.plan", "gate.accept", "gate.merge", "gate.release"] as const;

const GRANTS: Record<Role, readonly Permission[]> = {
  admin: [
    ...DECIDE,
    "audit.read",
    "approval.decide.high_risk",
    "project.write",
    "work_item.write",
    "governance.control",
    ...GATES,
  ],
  tech_lead: [
    ...DECIDE,
    "audit.read",
    "approval.decide.high_risk",
    "work_item.write",
    "gate.plan",
    "gate.merge",
  ],
  product_owner: [...DECIDE, "work_item.write", "gate.intake", "gate.accept"],
  developer: [...DECIDE, "work_item.write"],
  release_owner: [...DECIDE, "gate.release"],
  platform_owner: [...DECIDE, "governance.control"],
  viewer: READ,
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
