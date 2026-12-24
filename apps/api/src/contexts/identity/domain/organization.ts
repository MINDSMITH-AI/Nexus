import { conflict, notFound, validation } from "../../../shared/domain/errors.js";

/** `owner` is the founder's standing (at least one must remain); the rest are the roles of the Factory design. */
export type MemberRole =
  | "owner"
  | "admin"
  | "tech_lead"
  | "product_owner"
  | "developer"
  | "release_owner"
  | "platform_owner"
  | "viewer";

export type Membership = {
  readonly userId: string;
  readonly role: MemberRole;
  readonly joinedAt: Date;
};

/**
 * The tenant's people. `id` is the workspace id: an organization is the identity face of a workspace, so a
 * session's organization is exactly the Principal's workspace. Invariants: a user is a member at most once, and
 * there is always at least one owner.
 */
export type Organization = {
  readonly id: string;
  readonly name: string;
  readonly memberships: readonly Membership[];
};

/** A new organization starts with its founder as the only owner. */
export function createOrganization(id: string, name: string, founderId: string, now: Date): Organization {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 120)
    throw validation("A name is 1 to 120 characters", { field: "name" });
  return { id, name: trimmed, memberships: [{ userId: founderId, role: "owner", joinedAt: now }] };
}

export const membershipOf = (org: Organization, userId: string): Membership | undefined =>
  org.memberships.find((m) => m.userId === userId);

const ownerCount = (memberships: readonly Membership[]): number =>
  memberships.filter((m) => m.role === "owner").length;

export function addMember(org: Organization, userId: string, role: MemberRole, now: Date): Organization {
  if (membershipOf(org, userId)) throw conflict("The user is already a member", { field: "userId" });
  return { ...org, memberships: [...org.memberships, { userId, role, joinedAt: now }] };
}

export function changeRole(org: Organization, userId: string, role: MemberRole): Organization {
  if (!membershipOf(org, userId)) throw notFound("Membership");
  const memberships = org.memberships.map((m) => (m.userId === userId ? { ...m, role } : m));
  if (ownerCount(memberships) < 1) throw conflict("An organization needs at least one owner");
  return { ...org, memberships };
}

export function removeMember(org: Organization, userId: string): Organization {
  if (!membershipOf(org, userId)) throw notFound("Membership");
  const memberships = org.memberships.filter((m) => m.userId !== userId);
  if (ownerCount(memberships) < 1) throw conflict("An organization needs at least one owner");
  return { ...org, memberships };
}
