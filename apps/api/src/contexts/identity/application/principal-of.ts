import type { Principal, Role } from "../../../shared/domain/principal.js";
import type { MemberRole } from "../domain/organization.js";

/** Owners hold the admin role; there is no extra permission an owner needs that an admin lacks. */
const ROLE_OF: Record<MemberRole, Role> = {
  owner: "admin",
  admin: "admin",
  approver: "approver",
  viewer: "viewer",
};

export const principalOf = (userId: string, workspaceId: string, role: MemberRole): Principal => ({
  userId,
  workspaceId,
  roles: [ROLE_OF[role]],
});
