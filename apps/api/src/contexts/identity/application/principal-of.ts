import type { Principal, Role } from "../../../shared/domain/principal.js";
import type { MemberRole } from "../domain/organization.js";

/** Owners hold the admin role; there is no extra permission an owner needs that an admin lacks. */
const roleOf = (role: MemberRole): Role => (role === "owner" ? "admin" : role);

export const principalOf = (userId: string, workspaceId: string, role: MemberRole): Principal => ({
  userId,
  workspaceId,
  roles: [roleOf(role)],
});
