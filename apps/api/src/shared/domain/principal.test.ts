import { describe, expect, it } from "vitest";
import { authorize, can, ROLES, type Permission, type Principal, type Role } from "./principal.js";

const as = (...roles: Role[]): Principal => ({ userId: "u", workspaceId: "w", roles });

/** The whole matrix, written out: a change to a grant must change this table too. */
const MAY: Record<Role, Permission[]> = {
  admin: [
    "workspace.read",
    "governance.read",
    "approval.decide",
    "approval.decide.high_risk",
    "project.write",
    "work_item.write",
    "governance.control",
    "audit.read",
    "gate.intake",
    "gate.plan",
    "gate.accept",
    "gate.merge",
    "gate.release",
  ],
  tech_lead: [
    "workspace.read",
    "governance.read",
    "approval.decide",
    "approval.decide.high_risk",
    "work_item.write",
    "audit.read",
    "gate.plan",
    "gate.merge",
  ],
  product_owner: [
    "workspace.read",
    "governance.read",
    "approval.decide",
    "work_item.write",
    "gate.intake",
    "gate.accept",
  ],
  developer: ["workspace.read", "governance.read", "approval.decide", "work_item.write"],
  release_owner: ["workspace.read", "governance.read", "approval.decide", "gate.release"],
  platform_owner: ["workspace.read", "governance.read", "approval.decide", "governance.control"],
  viewer: ["workspace.read", "governance.read"],
};
const ALL = MAY.admin;

describe("role permissions", () => {
  for (const role of ROLES)
    for (const permission of ALL) {
      const allowed = MAY[role].includes(permission);
      it(`${role} ${allowed ? "may" : "may not"} ${permission}`, () => {
        expect(can(as(role), permission)).toBe(allowed);
        if (allowed) authorize(as(role), permission);
        else
          expect(() => {
            authorize(as(role), permission);
          }).toThrow();
      });
    }

  it("no roles means no access, and several roles add up", () => {
    expect(can(as(), "workspace.read")).toBe(false);
    expect(can(as("viewer", "platform_owner"), "governance.control")).toBe(true);
    expect(can(as("viewer", "developer"), "approval.decide.high_risk")).toBe(false);
  });
});
