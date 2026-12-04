import { describe, expect, it } from "vitest";
import type { DomainError } from "../../../shared/domain/errors.js";
import { addMember, changeRole, createOrganization, membershipOf, removeMember } from "./organization.js";

const now = new Date("2026-01-01T00:00:00Z");
const org = () => createOrganization("w", " Acme ", "founder", now);
const kind = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).kind;
  }
  return undefined;
};

describe("organization", () => {
  it("starts with the founder as sole owner and trims the name", () => {
    expect(org().name).toBe("Acme");
    expect(org().memberships).toEqual([{ userId: "founder", role: "owner", joinedAt: now }]);
  });
  it("rejects an empty name", () => {
    expect(kind(() => createOrganization("w", " ", "f", now))).toBe("validation");
  });
  it("keeps a user to one membership", () => {
    const o = addMember(org(), "u1", "viewer", now);
    expect(kind(() => addMember(o, "u1", "admin", now))).toBe("conflict");
    expect(kind(() => addMember(o, "founder", "admin", now))).toBe("conflict");
  });
  it("never lets the last owner be demoted or removed", () => {
    expect(kind(() => changeRole(org(), "founder", "admin"))).toBe("conflict");
    expect(kind(() => removeMember(org(), "founder"))).toBe("conflict");
  });
  it("allows owner changes while another owner remains", () => {
    const o = changeRole(addMember(org(), "u1", "admin", now), "u1", "owner");
    expect(membershipOf(removeMember(o, "founder"), "u1")?.role).toBe("owner");
  });
  it("404s on an unknown member", () => {
    expect(kind(() => changeRole(org(), "ghost", "viewer"))).toBe("not_found");
    expect(kind(() => removeMember(org(), "ghost"))).toBe("not_found");
  });
  it("does not mutate the original", () => {
    const o = org();
    addMember(o, "u1", "viewer", now);
    expect(o.memberships).toHaveLength(1);
  });
});
